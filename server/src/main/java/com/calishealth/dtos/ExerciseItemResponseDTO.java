package com.calishealth.dtos;

import com.calishealth.dtos.ExerciseFilterRequestDTO.ExerciseGoal;
import com.calishealth.dtos.ExerciseFilterRequestDTO.ExerciseType;
import com.calishealth.dtos.ExerciseFilterRequestDTO.TargetSkill;

public record ExerciseItemResponseDTO(
        Long id,
        String title,
        ExerciseType type,
        String level,
        String targetMuscle,
        Integer sets,
        Integer reps,
        Integer duration,
        String equipment,
        ExerciseGoal goal,
        TargetSkill targetSkill,
        String icon,
        /**
         * Bài đang khoá trong Exercise Tree với member đang xem hay không.
         * Null khi khách (guest) xem — guest không tập được nên không cần biết.
         */
        Boolean locked,
        /**
         * Bản tiếng Việt của {@code title}; null = chưa dịch.
         *
         * <p>Phải trả ở danh sách chứ không chỉ ở màn chi tiết: client chọn
         * {@code nameVi} khi có, nếu thiếu thì rơi về từ điển i18n và tên ở danh
         * sách lệch với tên ở màn chi tiết (cùng một bài hiện hai tên khác nhau).</p>
         */
        String titleVi
) {
    /** Constructor tương thích ngược — trước khi có {@code titleVi}. */
    public ExerciseItemResponseDTO(
            Long id,
            String title,
            ExerciseType type,
            String level,
            String targetMuscle,
            Integer sets,
            Integer reps,
            Integer duration,
            String equipment,
            ExerciseGoal goal,
            TargetSkill targetSkill,
            String icon,
            Boolean locked
    ) {
        this(id, title, type, level, targetMuscle, sets, reps, duration, equipment,
                goal, targetSkill, icon, locked, null);
    }
}
