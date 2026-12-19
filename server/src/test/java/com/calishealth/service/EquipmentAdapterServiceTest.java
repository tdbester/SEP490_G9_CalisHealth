package com.calishealth.service;

import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.models.EquipmentSubstitution;
import com.calishealth.models.Exercise;
import com.calishealth.models.Exercise.MovementGroup;
import com.calishealth.models.ProgressionRule;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.EquipmentSubstitutionRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Test {@link EquipmentAdapterService}: 3 tầng điều chỉnh (giữ nguyên, thay từ bảng CM,
 * thay từ cây progression, gắn cờ thiếu dụng cụ).
 */
@ExtendWith(MockitoExtension.class)
class EquipmentAdapterServiceTest {

    @Mock private EquipmentSubstitutionRepository substitutions;
    @Mock private ExerciseRepository exercises;
    @Mock private ProgressionRuleRepository progressionRules;
    @Mock private ExerciseUnlockService unlockService;

    @InjectMocks private EquipmentAdapterService service;

    private Exercise pullUp;
    private Exercise bandPullUp;
    private Exercise invertedRow;

    private static Exercise exercise(long id, String code, String name, String equipment,
                                     String level, MovementGroup group, boolean active) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode(code);
        exercise.setName(name);
        exercise.setNameVi(name + " VI");
        exercise.setEquipment(equipment);
        exercise.setDifficultyLevel(level);
        exercise.setMovementGroup(group);
        exercise.setActive(active);
        return exercise;
    }

    private static WorkoutEntry workout(Exercise... items) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setCode("W-1");
        workout.setName("Pull day");
        workout.setNameVi("Ngày kéo");
        for (Exercise exercise : items) {
            WorkoutExerciseItem item = new WorkoutExerciseItem();
            item.setExercise(exercise);
            item.setSets(3);
            item.setReps(10);
            workout.getExercises().add(item);
        }
        return workout;
    }

    private static ProgressionRule edge(Exercise prerequisite, Exercise exercise) {
        ProgressionRule rule = new ProgressionRule();
        rule.setPrerequisiteExercise(prerequisite);
        rule.setExercise(exercise);
        return rule;
    }

    @BeforeEach
    void setUp() {
        pullUp = exercise(1L, "PULL_UP", "Pull up", "PULL_UP_BAR", "Intermediate", MovementGroup.PULL, true);
        bandPullUp = exercise(2L, "BAND_PULL_UP", "Band pull up", "RESISTANCE_BAND", "Beginner", MovementGroup.PULL, true);
        invertedRow = exercise(3L, "INVERTED_ROW", "Inverted row", null, "Beginner", MovementGroup.PULL, true);
    }

    @Test
    @DisplayName("adapt: workout null / không có bài -> không đổi")
    void adaptEmptyWorkout() {
        assertThat(service.adapt(null, List.of(), null).details()).isEmpty();
        assertThat(service.adapt(new WorkoutEntry(), List.of(), null).details()).isEmpty();

        WorkoutEntry withNullExercise = new WorkoutEntry();
        withNullExercise.getExercises().add(new WorkoutExerciseItem());
        assertThat(service.adapt(withNullExercise, List.of(), null).details()).isEmpty();
    }

    @Test
    @DisplayName("adapt: member có đủ dụng cụ -> giữ nguyên, không cờ")
    void adaptKeepsSatisfiedExercises() {
        AdaptationResult result = service.adapt(workout(pullUp), List.of("PULL_UP_BAR"), null);

        assertThat(result.details()).isEmpty();
        assertThat(result.exerciseCodes()).isEmpty();
        verify(substitutions, never()).findByExerciseCodeAndStatusOrderByPriorityAsc(any(), any());
    }

    @Test
    @DisplayName("adapt: bài bodyweight luôn giữ nguyên")
    void adaptKeepsBodyweight() {
        AdaptationResult result = service.adapt(workout(invertedRow), List.of(), null);

        assertThat(result.details()).isEmpty();
    }

    @Test
    @DisplayName("adapt: thiếu dụng cụ, bảng CM có bài thay thế VARIANT -> dùng bài đó")
    void adaptUsesSubstitutionTable() {
        EquipmentSubstitution row = new EquipmentSubstitution();
        row.setExerciseCode("PULL_UP");
        row.setReplacementCode("BAND_PULL_UP");
        row.setRelationType(EquipmentSubstitution.RELATION_EQUIPMENT_VARIANT);
        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc("PULL_UP", "ACTIVE"))
                .thenReturn(List.of(row));
        when(exercises.findByCode("BAND_PULL_UP")).thenReturn(Optional.of(bandPullUp));

        AdaptationResult result = service.adapt(workout(pullUp), List.of("RESISTANCE_BAND"), null);

        assertThat(result.exerciseCodes()).containsEntry("PULL_UP", "BAND_PULL_UP");
        assertThat(result.details().get("PULL_UP").adapted()).isTrue();
        assertThat(result.details().get("PULL_UP").equipmentMissing()).isFalse();
        assertThat(result.details().get("PULL_UP").adaptReason())
                .isEqualTo("Replaced with Band pull up — PULL_UP_BAR is not available");
    }

    @Test
    @DisplayName("adapt: bảng CM có EQUIPMENT_ONLY / bài inactive / bài đã dùng -> bỏ qua, rơi xuống cây")
    void adaptSkipsUnusableTableRows() {
        EquipmentSubstitution keepOriginal = new EquipmentSubstitution();
        keepOriginal.setReplacementCode("BAND_PULL_UP");
        keepOriginal.setRelationType(EquipmentSubstitution.RELATION_EQUIPMENT_ONLY);

        EquipmentSubstitution inactive = new EquipmentSubstitution();
        inactive.setReplacementCode("INACTIVE");
        inactive.setRelationType(EquipmentSubstitution.RELATION_EQUIPMENT_VARIANT);

        EquipmentSubstitution alreadyUsed = new EquipmentSubstitution();
        alreadyUsed.setReplacementCode("INVERTED_ROW");
        alreadyUsed.setRelationType(EquipmentSubstitution.RELATION_EQUIPMENT_VARIANT);

        EquipmentSubstitution missing = new EquipmentSubstitution();
        missing.setReplacementCode("MISSING");
        missing.setRelationType(EquipmentSubstitution.RELATION_EQUIPMENT_VARIANT);

        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc("PULL_UP", "ACTIVE"))
                .thenReturn(List.of(keepOriginal, inactive, alreadyUsed, missing));
        Exercise inactiveExercise = exercise(4L, "INACTIVE", "Inactive", "BODYWEIGHT_ONLY",
                "Beginner", MovementGroup.PULL, false);
        when(exercises.findByCode("INACTIVE")).thenReturn(Optional.of(inactiveExercise));
        when(exercises.findByCode("INVERTED_ROW")).thenReturn(Optional.of(invertedRow));
        when(exercises.findByCode("MISSING")).thenReturn(Optional.empty());

        // INVERTED_ROW đã có trong buổi tập nên không được dùng làm bài thay thế.
        AdaptationResult result = service.adapt(workout(pullUp, invertedRow), List.of(), null);

        assertThat(result.details()).containsOnlyKeys("PULL_UP");
        assertThat(result.details().get("PULL_UP").adapted()).isFalse();
        assertThat(result.details().get("PULL_UP").equipmentMissing()).isTrue();
    }

    @Test
    @DisplayName("adapt: không có bảng CM -> tự suy từ cây progression, ưu tiên bài bodyweight")
    void adaptFallsBackToProgressionTree() {
        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc(any(), any())).thenReturn(List.of());
        when(progressionRules.findAllByOrderByIdAsc()).thenReturn(List.of(edge(invertedRow, pullUp)));

        AdaptationResult result = service.adapt(workout(pullUp), List.of(), null);

        assertThat(result.exerciseCodes()).containsEntry("PULL_UP", "INVERTED_ROW");
        assertThat(result.details().get("PULL_UP").adapted()).isTrue();
        assertThat(result.details().get("PULL_UP").equipment()).isEqualTo("BODYWEIGHT_ONLY");
    }

    @Test
    @DisplayName("adapt: cây rỗng -> không tìm được, gắn cờ thiếu dụng cụ")
    void adaptWithoutProgressionData() {
        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc(any(), any())).thenReturn(List.of());
        when(progressionRules.findAllByOrderByIdAsc()).thenReturn(List.of());

        AdaptationResult result = service.adapt(workout(pullUp), List.of(), null);

        assertThat(result.details().get("PULL_UP").adapted()).isFalse();
        assertThat(result.details().get("PULL_UP").equipmentMissing()).isTrue();
        assertThat(result.details().get("PULL_UP").adaptReason()).isEqualTo("Missing PULL_UP_BAR");
        assertThat(result.exerciseCodes()).containsEntry("PULL_UP", "PULL_UP");
    }

    @Test
    @DisplayName("cây progression: loại ứng viên khoá, khác nhóm cơ, khó hơn, thiếu dụng cụ")
    void progressionFiltersCandidates() {
        Exercise locked = exercise(10L, "LOCKED", "Locked", null, "Beginner", MovementGroup.PULL, true);
        Exercise otherGroup = exercise(11L, "CORE_ONE", "Core one", null, "Beginner", MovementGroup.CORE, true);
        Exercise tooHard = exercise(12L, "HARDER", "Harder", null, "Advanced", MovementGroup.PULL, true);
        Exercise needsEquipment = exercise(13L, "NEEDS_EQ", "Needs eq", "RINGS", "Beginner", MovementGroup.PULL, true);
        Exercise best = exercise(14L, "BEST", "Best", null, "Beginner", MovementGroup.PULL, true);

        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc(any(), any())).thenReturn(List.of());
        when(progressionRules.findAllByOrderByIdAsc()).thenReturn(List.of(
                edge(locked, pullUp), edge(otherGroup, pullUp), edge(tooHard, pullUp),
                edge(needsEquipment, pullUp), edge(best, pullUp)));
        when(unlockService.lockedExerciseIds(any(), eq(99L))).thenReturn(Set.of(10L));

        AdaptationResult result = service.adapt(workout(pullUp), List.of(), 99L);

        assertThat(result.exerciseCodes()).containsEntry("PULL_UP", "BEST");
    }

    @Test
    @DisplayName("cây progression: cùng điểm thì sắp theo code, gần gốc trước")
    void progressionSortsCandidates() {
        Exercise far = exercise(20L, "AAA_FAR", "Far", null, "Beginner", MovementGroup.PULL, true);
        Exercise near = exercise(21L, "ZZZ_NEAR", "Near", null, "Beginner", MovementGroup.PULL, true);

        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc(any(), any())).thenReturn(List.of());
        // near là tiền kiện trực tiếp; far là tiền kiện của near (xa hơn).
        when(progressionRules.findAllByOrderByIdAsc()).thenReturn(List.of(
                edge(near, pullUp), edge(far, near)));

        AdaptationResult result = service.adapt(workout(pullUp), List.of(), null);

        assertThat(result.exerciseCodes()).containsEntry("PULL_UP", "ZZZ_NEAR");
    }

    @Test
    @DisplayName("cây progression: member có dụng cụ thì bài cần dụng cụ đó hợp lệ")
    void progressionAcceptsOwnedEquipment() {
        Exercise rings = exercise(30L, "RINGS_ROW", "Rings row", "RINGS", "Beginner", MovementGroup.PULL, true);
        Exercise none = exercise(31L, "NO_EQ", "No eq", null, "Beginner", MovementGroup.PULL, true);

        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc(any(), any())).thenReturn(List.of());
        when(progressionRules.findAllByOrderByIdAsc()).thenReturn(List.of(edge(rings, pullUp), edge(none, pullUp)));

        AdaptationResult result = service.adapt(workout(pullUp), List.of("RINGS"), null);

        // Bài bodyweight vẫn được ưu tiên hơn bài cần dụng cụ.
        assertThat(result.exerciseCodes()).containsEntry("PULL_UP", "NO_EQ");
    }

    @Test
    @DisplayName("cây progression: không gọi unlock service khi memberId null")
    void progressionWithoutMember() {
        when(substitutions.findByExerciseCodeAndStatusOrderByPriorityAsc(any(), any())).thenReturn(List.of());
        when(progressionRules.findAllByOrderByIdAsc()).thenReturn(List.of(edge(invertedRow, pullUp)));

        service.adapt(workout(pullUp), List.of(), null);

        verify(unlockService, never()).lockedExerciseIds(any(), anyLong());
    }

    @Test
    @DisplayName("levelRank: Beginner < Intermediate < Advanced < không xếp")
    void levelRanks() {
        assertThat(EquipmentAdapterService.levelRank("Beginner")).isZero();
        assertThat(EquipmentAdapterService.levelRank("Intermediate")).isEqualTo(1);
        assertThat(EquipmentAdapterService.levelRank("Advanced")).isEqualTo(2);
        assertThat(EquipmentAdapterService.levelRank("Elite")).isEqualTo(99);
        assertThat(EquipmentAdapterService.levelRank(null)).isEqualTo(99);
        assertThat(EquipmentAdapterService.levelRank(" ")).isEqualTo(99);
    }
}
