package com.calishealth.specification;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentFilter;
import com.calishealth.models.Exercise;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class PersonalExerciseSpecification {
    private PersonalExerciseSpecification() {}

    public static Specification<Exercise> withFilters(
            Long memberId,
            Exercise.EntryStatus status,
            String search,
            String level,
            String equipmentFilter,
            String type
    ) {
        return withFilters(memberId, status, search, level, equipmentFilter, type, null, null);
    }

    public static Specification<Exercise> withFilters(
            Long memberId,
            Exercise.EntryStatus status,
            String search,
            String level,
            String equipmentFilter,
            String type,
            String category,
            String muscleGroup
    ) {
        return (root, query, builder) -> {
            List<jakarta.persistence.criteria.Predicate> predicates = new ArrayList<>();
            predicates.add(builder.equal(root.get("source"), "CUSTOM"));
            predicates.add(builder.equal(root.get("createdBy").get("id"), memberId));
            if (status == Exercise.EntryStatus.ACCEPTED) {
                predicates.add(builder.upper(root.get("moderationStatus")).in("ACTIVE", "ACCEPTED"));
            } else {
                predicates.add(builder.equal(
                        builder.upper(root.get("moderationStatus")),
                        status.name()));
            }
            if (level != null && !level.isBlank()) {
                // Level do Content Manager đặt tên trong bảng fitness_levels; so khớp không phân biệt
                // hoa thường để client gửi "beginner" hay "Beginner" đều ra kết quả.
                predicates.add(builder.equal(
                        builder.lower(root.get("difficultyLevel")),
                        level.trim().toLowerCase(Locale.ROOT)));
            }
            if (search != null && !search.isBlank()) {
                predicates.add(builder.like(
                        builder.lower(root.get("name")),
                        "%" + search.trim().toLowerCase(Locale.ROOT) + "%"));
            }
            String equipment = EquipmentFilter.normalise(equipmentFilter);
            if (EquipmentFilter.NONE.equals(equipment)) {
                predicates.add(builder.or(
                        builder.equal(root.get("equipment"), EquipmentCodes.BODYWEIGHT),
                        builder.isNull(root.get("equipment"))));
            } else if (!EquipmentFilter.ALL.equals(equipment)) {
                predicates.add(builder.equal(root.get("equipment"), equipment));
            }
            // Nhóm bài HEALTH/SKILL member tự chọn khi tạo.
            if (type != null && !type.isBlank() && !"all".equalsIgnoreCase(type)) {
                predicates.add(builder.equal(
                        builder.upper(root.get("type")),
                        type.trim().toUpperCase(Locale.ROOT)));
            }
            // Cách đếm: REPS (số lần) hoặc HOLD (giữ).
            if (category != null && !category.isBlank() && !"all".equalsIgnoreCase(category)) {
                predicates.add(builder.equal(
                        builder.upper(root.get("category")),
                        category.trim().toUpperCase(Locale.ROOT)));
            }
            // Nhóm cơ: chỉ join khi thực sự lọc, để không nhân bản dòng kết quả.
            if (muscleGroup != null && !muscleGroup.isBlank() && !"all".equalsIgnoreCase(muscleGroup)) {
                var muscleGroupLink = root.join("muscleGroups", jakarta.persistence.criteria.JoinType.LEFT);
                var muscle = muscleGroupLink.join("muscleGroup", jakarta.persistence.criteria.JoinType.LEFT);
                query.distinct(true);
                List<jakarta.persistence.criteria.Predicate> matches = new ArrayList<>();
                for (String item : muscleGroup.split(",")) {
                    if (!item.isBlank() && !item.equalsIgnoreCase("all")) {
                        matches.add(builder.like(
                                builder.lower(muscle.get("name")),
                                "%" + item.trim().toLowerCase(Locale.ROOT) + "%"));
                    }
                }
                if (!matches.isEmpty()) {
                    predicates.add(builder.or(matches.toArray(
                            jakarta.persistence.criteria.Predicate[]::new)));
                }
            }
            return builder.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
    }
}
