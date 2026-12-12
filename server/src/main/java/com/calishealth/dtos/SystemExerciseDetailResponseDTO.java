package com.calishealth.dtos;

import java.util.List;

public record SystemExerciseDetailResponseDTO(
        Long id,
        String code,
        String title,
        String description,
        /**
         * Bản tiếng Việt của {@code title} / {@code description}, do content manager nhập.
         *
         * <p>Null khi chưa có bản dịch: front-end bật tiếng Việt sẽ rơi về bản tiếng Anh.
         * Bài do member tạo không có bản dịch.</p>
         */
        String titleVi,
        String descriptionVi,
        String videoUrl,
        String anatomyImageUrl,
        List<String> guideSteps,
        /**
         * Bản tiếng Việt của {@code guideSteps}; rỗng khi content manager chưa nhập.
         *
         * <p>Không sinh câu mẫu ở server: các câu bọc tiếng Anh ("Set up for …") chỉ có ở bản
         * gốc, nên khi có bản dịch thì hiển thị đúng những bước content manager đã viết.</p>
         */
        List<String> guideStepsVi,
        String targetMuscle,
        String level,
        Integer defaultSets,
        Integer defaultReps,
        Integer defaultDuration,
        /** HOLD | REPS — quyết định đo theo giây hay theo số lần. */
        String category,
        String equipment,
        String type,
        String goal,
        String targetSkill,
        /** Bài này có nằm trong cây tiến trình (progression rules) hay không. */
        Boolean hasExerciseTree,
        String movementGroup,
        List<String> previousExercises,
        List<String> nextExercises,
        ExercisePhysiologyDTO physiology,
        /**
         * Bài này đang khoá trong Exercise Tree với member đang xem hay không.
         *
         * <p>Null khi khách (guest) xem — guest không tập được nên không cần biết.
         * Member chỉ tập được bài không LOCKED.</p>
         */
        Boolean locked
) {}
