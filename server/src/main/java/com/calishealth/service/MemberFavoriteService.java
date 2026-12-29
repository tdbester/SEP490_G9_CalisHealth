package com.calishealth.service;

import com.calishealth.dtos.FavoriteItemResponseDTO;
import com.calishealth.dtos.FavoriteToggleResponseDTO;
import com.calishealth.exception.ResourceNotFoundException;
import com.calishealth.models.Exercise;
import com.calishealth.models.MemberFavorite;
import com.calishealth.models.User;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.MemberFavoriteRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Chức năng yêu thích (bookmark) cho Member trên cả bài tập lẫn workout.
 *
 * <p>Member đánh dấu sao trong thư viện rồi quay lại màn "Favorites" để tập lại.
 * Màn Favorites gom theo 4 nhóm: exercise/workout của hệ thống và của Member cung cấp.
 */
@Service
@RequiredArgsConstructor
public class MemberFavoriteService {
    private final MemberFavoriteRepository favorites;
    private final UserRepository users;
    private final ExerciseRepository exercises;
    private final WorkoutRepository workouts;
    private final ExerciseUnlockService unlockService;

    @Transactional
    public FavoriteToggleResponseDTO toggle(String memberEmail, String itemType, Long itemId) {
        User member = requireMember(memberEmail);
        MemberFavorite.ItemType type = parseItemType(itemType);

        // Chỉ cho yêu thích nội dung tồn tại và nhìn thấy được.
        if (type == MemberFavorite.ItemType.SYSTEM_EXERCISE
                || type == MemberFavorite.ItemType.MEMBER_EXERCISE) {
            requireVisibleExercise(type, itemId);
        } else {
            requireVisibleWorkout(type, itemId);
        }

        boolean nowFavorite;
        if (favorites.existsByMemberIdAndItemTypeAndItemId(member.getId(), type, itemId)) {
            favorites.deleteByMemberIdAndItemTypeAndItemId(member.getId(), type, itemId);
            nowFavorite = false;
        } else {
            MemberFavorite favorite = new MemberFavorite();
            favorite.setMemberId(member.getId());
            favorite.setItemType(type);
            favorite.setItemId(itemId);
            favorites.save(favorite);
            nowFavorite = true;
        }

        int count = countFavorites(type, itemId);
        return new FavoriteToggleResponseDTO(type.name(), itemId, nowFavorite, count);
    }

    /**
     * Số lượt yêu thích thực tế của một nội dung, đếm trực tiếp từ `member_favorites`.
     *
     * <p>Trước V83 đây là cột vật lý `save_count` bị cộng dồn theo kiểu delta, nên dễ lệch
     * với thực tế (đặc biệt với dữ liệu seed ghi số giả). V83 bỏ cột, giờ đếm lại từ
     * nguồn sự thật nên luôn khớp.
     */
    private int countFavorites(MemberFavorite.ItemType type, Long itemId) {
        return (int) favorites.countByItemTypeAndItemId(type, itemId);
    }

    @Transactional(readOnly = true)
    public List<FavoriteItemResponseDTO> list(String memberEmail) {
        User member = requireMember(memberEmail);
        List<MemberFavorite> rows = favorites.findAllByMemberId(member.getId());
        if (rows.isEmpty()) {
            return List.of();
        }

        Map<Long, Exercise> exercisesById = loadExercises(rows);
        Map<Long, WorkoutEntry> workoutsById = loadWorkouts(rows);

        // Bài hệ thống đang khoá trong Exercise Tree thì member CHƯA tập được.
        // Màn Favorites phải hiện đúng trạng thái này, nếu không member sẽ bấm
        // "Bắt đầu tập" rồi mới bị server chặn với lỗi khó hiểu.
        // Tính MỘT LẦN cho cả danh sách để tránh N+1 query.
        Set<Long> lockedExerciseIds = lockedExerciseIdsOf(member, rows, exercisesById, workoutsById);

        List<FavoriteItemResponseDTO> items = new ArrayList<>(rows.size());
        for (MemberFavorite row : rows) {
            FavoriteItemResponseDTO dto = toDto(row, exercisesById, workoutsById, lockedExerciseIds, member.getId());
            if (dto != null) {
                items.add(dto);
            }
        }
        items.sort(Comparator.comparing(FavoriteItemResponseDTO::createdAt).reversed());
        return items;
    }

    /**
     * Tập id các bài hệ thống đang khoá với member này.
     *
     * <p>Chỉ bài HỆ THỐNG mới có khái niệm khoá trong Exercise Tree — bài của
     * member tự tạo thì luôn tập được.</p>
     */
    private Set<Long> lockedExerciseIdsOf(
            User member,
            List<MemberFavorite> rows,
            Map<Long, Exercise> exercisesById,
            Map<Long, WorkoutEntry> workoutsById
    ) {
        List<Long> ids = new ArrayList<>(rows.stream()
                .filter(row -> row.getItemType() == MemberFavorite.ItemType.SYSTEM_EXERCISE)
                .map(MemberFavorite::getItemId)
                .filter(id -> exercisesById.containsKey(id))
                .toList());
        // Workout hệ thống yêu thích: bài bên trong cũng quyết định khóa ở Favorites.
        rows.stream()
                .filter(row -> row.getItemType() == MemberFavorite.ItemType.SYSTEM_WORKOUT)
                .map(MemberFavorite::getItemId)
                .map(workoutsById::get)
                .filter(java.util.Objects::nonNull)
                .filter(WorkoutEntry::isSystem)
                .flatMap(workout -> workout.getExercises().stream())
                .filter(java.util.Objects::nonNull)
                .map(item -> item.getExercise() == null ? null : item.getExercise().getId())
                .filter(java.util.Objects::nonNull)
                .forEach(ids::add);
        List<Long> systemExerciseIds = ids.stream().distinct().toList();
        if (systemExerciseIds.isEmpty()) {
            return Set.of();
        }
        return unlockService.lockedExerciseIds(systemExerciseIds, member.getId());
    }

    private Map<Long, Exercise> loadExercises(List<MemberFavorite> rows) {
        List<Long> ids = rows.stream()
                .filter(row -> isExercise(row.getItemType()))
                .map(MemberFavorite::getItemId)
                .distinct()
                .toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        return exercises.findAllById(ids).stream()
                .collect(Collectors.toMap(Exercise::getId, item -> item));
    }

    private Map<Long, WorkoutEntry> loadWorkouts(List<MemberFavorite> rows) {
        List<Long> ids = rows.stream()
                .filter(row -> !isExercise(row.getItemType()))
                .map(MemberFavorite::getItemId)
                .distinct()
                .toList();
        if (ids.isEmpty()) {
            return Map.of();
        }
        return workouts.findAllById(ids).stream()
                .collect(Collectors.toMap(WorkoutEntry::getId, item -> item));
    }

    private FavoriteItemResponseDTO toDto(
            MemberFavorite row,
            Map<Long, Exercise> exercisesById,
            Map<Long, WorkoutEntry> workoutsById,
            Set<Long> lockedExerciseIds,
            Long memberId
    ) {
        if (isExercise(row.getItemType())) {
            Exercise exercise = exercisesById.get(row.getItemId());
            if (exercise == null) {
                return null;
            }
            boolean levelLocked = row.getItemType() == MemberFavorite.ItemType.SYSTEM_EXERCISE
                    && unlockService.isLevelLockedFor(memberId, exercise.getLevel());
            boolean locked = row.getItemType() == MemberFavorite.ItemType.SYSTEM_EXERCISE
                    && (lockedExerciseIds.contains(exercise.getId()) || levelLocked);
            return new FavoriteItemResponseDTO(
                    row.getId(),
                    row.getItemType().name(),
                    exercise.getId(),
                    exercise.getName(),
                    exercise.getNameVi(),
                    exercise.getLevel(),
                    exercise.getAuthor() == null ? null : exercise.getAuthor().getFullName(),
                    exercise.isSystem() ? "SYSTEM" : "CUSTOM",
                    exercise.getMuscleGroup(),
                    0,
                    0,
                    exercise.getCode(),
                    "HOLD".equalsIgnoreCase(exercise.getCategory()) ? "HOLD" : "REPS",
                    exercise.getDefaultSets(),
                    exercise.getDefaultReps(),
                    exercise.getDefaultDuration(),
                    row.getCreatedAt(),
                    locked,
                    levelLocked);
        }

        WorkoutEntry workout = workoutsById.get(row.getItemId());
        if (workout == null) {
            return null;
        }
        boolean levelLocked = workout.isSystem()
                && unlockService.isLevelLockedFor(memberId, workout.getLevel());
        Boolean locked = workout.isSystem()
                ? (levelLocked || workout.getExercises().stream()
                        .filter(java.util.Objects::nonNull)
                        .map(item -> item.getExercise() == null ? null : item.getExercise().getId())
                        .filter(java.util.Objects::nonNull)
                        .anyMatch(lockedExerciseIds::contains))
                : null;
        return new FavoriteItemResponseDTO(
                row.getId(),
                row.getItemType().name(),
                workout.getId(),
                workout.getName(),
                workout.getNameVi(),
                workout.getLevel(),
                workout.getAuthor() == null ? null : workout.getAuthor().getFullName(),
                workout.isSystem() ? "SYSTEM" : "CUSTOM",
                workout.getExercises().stream()
                        .filter(java.util.Objects::nonNull)
                        .map(item -> item.getExercise() == null ? null : item.getExercise().getMuscleGroup())
                        .filter(group -> group != null && !group.isBlank())
                        .distinct()
                        .collect(Collectors.joining(", ")),
                workout.getExercises().size(),
                workout.getEstimatedDuration() == null ? 0 : workout.getEstimatedDuration(),
                workout.getCode(),
                null,
                workout.getTotalSets(),
                null,
                null,
                row.getCreatedAt(),
                locked,
                levelLocked);
    }

    private static boolean isExercise(MemberFavorite.ItemType type) {
        return type == MemberFavorite.ItemType.SYSTEM_EXERCISE
                || type == MemberFavorite.ItemType.MEMBER_EXERCISE;
    }

    /**
     * Bài tập của hệ thống: phải tồn tại và đang hoạt động.
     * Bài tập của Member: phải tồn tại, đã được duyệt và chia sẻ cộng đồng
     * (bài cá nhân của chính member vẫn được phép yêu thích).
     */
    private void requireVisibleExercise(MemberFavorite.ItemType type, Long exerciseId) {
        Exercise exercise = exercises.findById(exerciseId)
                .orElseThrow(() -> new ResourceNotFoundException("Exercise not found"));
        if (type == MemberFavorite.ItemType.SYSTEM_EXERCISE) {
            if (!exercise.isSystem() || !exercise.isActive()) {
                throw new ResourceNotFoundException("System exercise not found");
            }
            return;
        }
        if (exercise.isSystem()) {
            throw new ResourceNotFoundException("Member exercise not found");
        }
    }

    private void requireVisibleWorkout(MemberFavorite.ItemType type, Long workoutId) {
        WorkoutEntry workout = workouts.findById(workoutId)
                .orElseThrow(() -> new ResourceNotFoundException("Workout not found"));
        if (type == MemberFavorite.ItemType.SYSTEM_WORKOUT) {
            if (!workout.isSystem() || !workout.isActive()) {
                throw new ResourceNotFoundException("System workout not found");
            }
            return;
        }
        if (workout.isSystem()) {
            throw new ResourceNotFoundException("Member workout not found");
        }
    }

    private MemberFavorite.ItemType parseItemType(String itemType) {
        if (itemType == null || itemType.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Favorite item type is required");
        }
        try {
            return MemberFavorite.ItemType.valueOf(itemType.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Favorite item type must be SYSTEM_EXERCISE, MEMBER_EXERCISE, SYSTEM_WORKOUT or MEMBER_WORKOUT");
        }
    }

    private User requireMember(String memberEmail) {
        return users.findByEmail(memberEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found"));
    }
}
