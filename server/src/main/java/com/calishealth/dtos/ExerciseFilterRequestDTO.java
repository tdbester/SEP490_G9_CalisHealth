package com.calishealth.dtos;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ExerciseFilterRequestDTO {
    public enum ExerciseType { HEALTH, SKILL }
    public enum ExerciseGoal { LOSE_WEIGHT, BUILD_MUSCLE, STAY_FIT }
    public enum TargetSkill { HANDSTAND, MUSCLE_UP, FRONT_LEVER, PLANCHE }

    private ExerciseType type = ExerciseType.HEALTH;
    private String search;

    /**
     * Tên level lấy động từ bảng fitness_levels (Content Manager tạo/đổi tên level trong
     * Level & Benchmark Criteria), nên không dùng enum cố định ở đây.
     */
    private String level;
    private ExerciseGoal goal;
    private TargetSkill targetSkill;
    private String targetMuscle;

    /**
     * Lọc theo dụng cụ.
     *
     * <p>ALL = không lọc, NONE = chỉ bài không cần dụng cụ nào, còn lại là mã dụng
     * cụ cụ thể (vd {@code PULL_UP_BAR}). Mã lấy từ {@link EquipmentCodes}.</p>
     */
    @Pattern(regexp = "ALL|NONE|BODYWEIGHT_ONLY|PULL_UP_BAR|DIP_BARS|PULLUP_BARS|RINGS|RESISTANCE_BAND|DUMBBELLS|BENCH",
            flags = Pattern.Flag.CASE_INSENSITIVE)
    private String equipment = "ALL";

    /**
     * Lọc theo trạng thái mở khoá của member đang xem.
     *
     * <p>ALL = không lọc, UNLOCKED = chỉ bài đã mở, LOCKED = chỉ bài còn khoá
     * (còn bài tiền kiện chưa chinh phục trong Cây bài tập).
     */
    @Pattern(regexp = "ALL|UNLOCKED|LOCKED", flags = Pattern.Flag.CASE_INSENSITIVE)
    private String lockStatus = "ALL";

    /**
     * Lọc theo cách tính điểm của bài: ALL = không lọc, REPS = đếm số lần,
     * HOLD = giữ trong bao nhiêu giây.
     */
    @Pattern(regexp = "ALL|REPS|HOLD", flags = Pattern.Flag.CASE_INSENSITIVE)
    private String category = "ALL";

    @Min(0)
    private int page = 0;

    @Min(1)
    @Max(100)
    private int size = 6;
}
