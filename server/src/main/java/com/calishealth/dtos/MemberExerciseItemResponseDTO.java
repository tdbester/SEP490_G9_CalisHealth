package com.calishealth.dtos;

public record MemberExerciseItemResponseDTO(
        Long id,
        String title,
        String level,
        String targetMuscle,
        Integer defaultSets,
        Integer defaultReps,
        Integer defaultDuration,
        String authorName,
        String authorAvatar,
        String postedTimeAgo,
        Integer saveCount,
        Boolean isSavedByCurrentMember,
        String status,
        /** Mã dụng cụ bài cần (chuẩn trong {@link EquipmentCodes}); rỗng = không cần dụng cụ. */
        String equipment,
        /**
         * Bản tiếng Việt của {@code title}; null = chưa dịch.
         *
         * <p>Phải có ở danh sách để tên hiển thị khớp với màn chi tiết.</p>
         */
        String titleVi
) {
    /** Constructor tương thích ngược — trước khi có trường equipment. */
    public MemberExerciseItemResponseDTO(
            Long id,
            String title,
            String level,
            String targetMuscle,
            Integer defaultSets,
            Integer defaultReps,
            Integer defaultDuration,
            String authorName,
            String authorAvatar,
            String postedTimeAgo,
            Integer saveCount,
            Boolean isSavedByCurrentMember,
            String status
    ) {
        this(id, title, level, targetMuscle, defaultSets, defaultReps, defaultDuration,
                authorName, authorAvatar, postedTimeAgo, saveCount, isSavedByCurrentMember, status, null, null);
    }
}
