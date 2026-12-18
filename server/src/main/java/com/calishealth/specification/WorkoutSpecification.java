package com.calishealth.specification;

import com.calishealth.dtos.WorkoutFilterRequestDTO;
import com.calishealth.models.WorkoutEntry;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;

public final class WorkoutSpecification {
    private WorkoutSpecification() {}

    public static Specification<WorkoutEntry> withFilters(
            WorkoutFilterRequestDTO filter,
            Long memberId,
            boolean community
    ) {
        return (root, query, builder) -> {
            List<jakarta.persistence.criteria.Predicate> predicates = new ArrayList<>();
            predicates.add(builder.equal(root.get("source"), "CUSTOM"));
            if (community) {
                predicates.add(builder.equal(root.get("templateStatus"), "PUBLISHED"));
                predicates.add(builder.isTrue(root.get("sharedWithCommunity")));
                // Cùng quy ước với bài tập: ACCEPTED là trạng thái đã duyệt cũ,
                // so sánh không phân biệt hoa thường để dữ liệu cũ không bị ẩn.
                predicates.add(builder.upper(root.get("moderationStatus")).in("ACTIVE", "ACCEPTED"));
            } else {
                predicates.add(builder.equal(root.get("createdBy").get("id"), memberId));
            }

            if (filter.getLevel() != null && !filter.getLevel().isBlank()
                    && !"ALL".equalsIgnoreCase(filter.getLevel())) {
                predicates.add(builder.equal(
                        builder.upper(root.get("level")),
                        filter.getLevel().trim().toUpperCase(Locale.ROOT)));
            }
            if (filter.getSearch() != null && !filter.getSearch().isBlank()) {
                String pattern = "%" + filter.getSearch().trim().toLowerCase(Locale.ROOT) + "%";
                var author = root.join("createdBy", jakarta.persistence.criteria.JoinType.LEFT);
                predicates.add(builder.or(
                        builder.like(builder.lower(root.get("name")), pattern),
                        builder.like(builder.lower(author.get("fullName")), pattern)));
            }

            String length = filter.getLength() == null ? "ANY" : filter.getLength().toUpperCase(Locale.ROOT);
            switch (length) {
                case "SHORT" -> predicates.add(builder.lessThan(root.get("estimatedDuration"), 10));
                case "MEDIUM" -> predicates.add(builder.between(root.get("estimatedDuration"), 10, 20));
                case "LONG" -> predicates.add(builder.greaterThan(root.get("estimatedDuration"), 20));
                default -> {
                }
            }
            return builder.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
    }

    public static Specification<WorkoutEntry> withSystemFilters(
            WorkoutFilterRequestDTO filter,
            Collection<String> types
    ) {
        return withSystemFilters(filter, types, List.of());
    }

    /**
     * Như {@link #withSystemFilters(WorkoutFilterRequestDTO, Collection)} nhưng loại
     * trừ thêm các workout trong {@code excludedWorkoutIds}.
     *
     * <p>Dùng để ẩn workout thuộc Daily Training Plan khỏi thư viện: chúng chỉ nên
     * vào được từ kế hoạch ngày. Loại ở tầng SQL để phân trang vẫn đúng tổng số.</p>
     */
    public static Specification<WorkoutEntry> withSystemFilters(
            WorkoutFilterRequestDTO filter,
            Collection<String> types,
            Collection<Long> excludedWorkoutIds
    ) {
        return (root, query, builder) -> {
            List<jakarta.persistence.criteria.Predicate> predicates = new ArrayList<>();
            predicates.add(builder.equal(root.get("source"), "SYSTEM"));
            predicates.add(builder.equal(root.get("templateStatus"), "PUBLISHED"));
            predicates.add(builder.upper(root.get("moderationStatus")).in("ACTIVE", "ACCEPTED"));
            if (excludedWorkoutIds != null && !excludedWorkoutIds.isEmpty()) {
                predicates.add(builder.not(root.get("id").in(excludedWorkoutIds)));
            }
            // Workout FLEX hiển thị ở cả tab Health và tab Skill nên type là
            // danh sách (HEALTH) hoặc (SKILL, FLEX).
            predicates.add(root.get("type").in(types.stream()
                    .map(type -> type.toUpperCase(Locale.ROOT))
                    .toList()));

            if (filter.getLevel() != null && !filter.getLevel().isBlank()
                    && !"ALL".equalsIgnoreCase(filter.getLevel())) {
                predicates.add(builder.equal(
                        builder.upper(root.get("level")),
                        filter.getLevel().trim().toUpperCase(Locale.ROOT)));
            }
            if (filter.getSearch() != null && !filter.getSearch().isBlank()) {
                String pattern = "%" + filter.getSearch().trim().toLowerCase(Locale.ROOT) + "%";
                // Tìm cả tên tiếng Việt để member gõ tiếng Việt vẫn ra buổi tập.
                predicates.add(builder.or(
                        builder.like(builder.lower(root.get("name")), pattern),
                        builder.like(builder.lower(root.get("nameVi")), pattern)));
            }

            String length = filter.getLength() == null ? "ANY" : filter.getLength().toUpperCase(Locale.ROOT);
            switch (length) {
                case "SHORT" -> predicates.add(builder.lessThan(root.get("estimatedDuration"), 10));
                case "MEDIUM" -> predicates.add(builder.between(root.get("estimatedDuration"), 10, 20));
                case "LONG" -> predicates.add(builder.greaterThan(root.get("estimatedDuration"), 20));
                default -> {
                }
            }
            return builder.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
    }
}
