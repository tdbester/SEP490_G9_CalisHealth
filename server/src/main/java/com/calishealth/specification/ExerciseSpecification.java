package com.calishealth.specification;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentFilter;
import com.calishealth.dtos.ExerciseFilterRequestDTO;
import com.calishealth.models.Exercise;
import jakarta.persistence.criteria.JoinType;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class ExerciseSpecification {
    private ExerciseSpecification() {}

    public static Specification<Exercise> withFilters(ExerciseFilterRequestDTO filter) {
        return (root, query, builder) -> {
            List<jakarta.persistence.criteria.Predicate> predicates = new ArrayList<>();
            var muscleGroupLink = root.join("muscleGroups", JoinType.LEFT);
            var muscleGroup = muscleGroupLink.join("muscleGroup", JoinType.LEFT);
            query.distinct(true);
            predicates.add(builder.equal(root.get("source"), "SYSTEM"));
            predicates.add(builder.isTrue(root.get("active")));
            predicates.add(builder.upper(root.get("moderationStatus")).in("ACTIVE", "ACCEPTED"));
            predicates.add(builder.equal(root.get("type"), filter.getType().name()));

            if (filter.getSearch() != null && !filter.getSearch().isBlank()) {
                String pattern = "%" + filter.getSearch().trim().toLowerCase(Locale.ROOT) + "%";
                // Tìm cả tên tiếng Việt: member gõ "chống đẩy" phải ra bài dù giao diện đang là tiếng Anh.
                predicates.add(builder.or(
                        builder.like(builder.lower(root.get("name")), pattern),
                        builder.like(builder.lower(root.get("nameVi")), pattern),
                        builder.like(builder.lower(muscleGroup.get("name")), pattern)
                ));
            }

            if (filter.getLevel() != null && !filter.getLevel().isBlank()) {
                // Level do Content Manager đặt tên trong bảng fitness_levels; so khớp không phân biệt
                // hoa thường để client gửi "beginner" hay "Beginner" đều ra kết quả.
                predicates.add(builder.equal(
                        builder.lower(root.get("difficultyLevel")),
                        filter.getLevel().trim().toLowerCase(Locale.ROOT)));
            }

            if (filter.getTargetMuscle() != null && !filter.getTargetMuscle().isBlank()) {
                String[] muscles = filter.getTargetMuscle().split(",");
                List<jakarta.persistence.criteria.Predicate> muscleMatches = new ArrayList<>();
                for (String muscle : muscles) {
                    if (!muscle.isBlank() && !muscle.equalsIgnoreCase("all")) {
                        muscleMatches.add(builder.like(
                                builder.lower(muscleGroup.get("name")),
                                "%" + muscle.trim().toLowerCase(Locale.ROOT) + "%"));
                    }
                }
                if (!muscleMatches.isEmpty()) {
                    predicates.add(builder.or(muscleMatches.toArray(jakarta.persistence.criteria.Predicate[]::new)));
                }
            }

            if (filter.getType() == ExerciseFilterRequestDTO.ExerciseType.HEALTH && filter.getGoal() != null) {
                predicates.add(builder.equal(
                        root.get("goal"),
                        Exercise.EntryGoal.valueOf(filter.getGoal().name())));
            }
            if (filter.getType() == ExerciseFilterRequestDTO.ExerciseType.SKILL && filter.getTargetSkill() != null) {
                predicates.add(builder.equal(
                        root.get("targetSkill"),
                        Exercise.EntryTargetSkill.valueOf(filter.getTargetSkill().name())));
            }

            // Lọc theo dụng cụ: bài đã chuẩn hoá về mã (V102), nên so khớp trực
            // tiếp. "NONE" = bài không cần dụng cụ nào.
            String equipment = EquipmentFilter.normalise(filter.getEquipment());
            if (EquipmentFilter.NONE.equals(equipment)) {
                predicates.add(builder.or(
                        builder.equal(root.get("equipment"), EquipmentCodes.BODYWEIGHT),
                        builder.isNull(root.get("equipment"))));
            } else if (!EquipmentFilter.ALL.equals(equipment)) {
                predicates.add(builder.equal(root.get("equipment"), equipment));
            }

            // Lọc theo cách tính điểm: REPS (đếm số lần) hay HOLD (giữ bao nhiêu giây).
            String category = filter.getCategory();
            if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category.trim())) {
                predicates.add(builder.equal(builder.upper(root.get("category")), category.trim().toUpperCase(Locale.ROOT)));
            }

            return builder.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
    }
}
