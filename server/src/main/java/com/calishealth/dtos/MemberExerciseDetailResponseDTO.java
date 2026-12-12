package com.calishealth.dtos;

import java.util.List;

public record MemberExerciseDetailResponseDTO(
        Long id,
        /** Mã bài tập — dùng để mở màn tracking AI (submit kết quả theo code). */
        String code,
        String title,
        String description,
        /** Bản tiếng Việt của tiêu đề / mô tả; null khi chưa dịch (front-end rơi về tiếng Anh). */
        String titleVi,
        String descriptionVi,
        String level,
        String targetMuscle,
        Integer defaultSets,
        Integer defaultReps,
        Integer defaultDuration,
        /** HOLD | REPS — quyết định đo theo giây hay theo số lần. */
        String category,
        String equipment,
        String videoUrl,
        /** Ảnh giải phẫu do Member/Content Manager tải lên — dùng ở màn chi tiết và màn tập. */
        String anatomyImageUrl,
        List<String> guideSteps,
        /** Bản tiếng Việt của {@code guideSteps}; rỗng khi chưa có bản dịch. */
        List<String> guideStepsVi,
        String authorName,
        String postedTimeAgo,
        Integer saveCount,
        Boolean isSavedByCurrentMember,
        String status
) {}
