package com.calishealth.dtos;

import com.calishealth.models.Exercise;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class MemberExerciseFilterRequestDTO {
    @Pattern(regexp = "COMMUNITY|MY_SUBMISSIONS", message = "Tab must be COMMUNITY or MY_SUBMISSIONS")
    private String tab = "COMMUNITY";

    private String search;

    /**
     * Tên level lấy động từ bảng fitness_levels (Content Manager tạo/đổi tên level trong
     * Level & Benchmark Criteria), nên không dùng enum cố định ở đây.
     */
    private String level;

    private Exercise.EntryStatus status;

    /**
     * Lọc theo dụng cụ: ALL = không lọc, NONE = chỉ bài không cần dụng cụ, còn
     * lại là mã dụng cụ cụ thể (mã lấy từ {@link com.calishealth.dtos.EquipmentCodes}).
     */
    @Pattern(regexp = "ALL|NONE|BODYWEIGHT_ONLY|PULL_UP_BAR|DIP_BARS|PULLUP_BARS|RINGS|RESISTANCE_BAND|DUMBBELLS|BENCH",
            flags = Pattern.Flag.CASE_INSENSITIVE)
    private String equipment = "ALL";

    @Pattern(regexp = "NEWEST|MOST_SAVED|OLDEST", message = "sortBy must be NEWEST, OLDEST or MOST_SAVED")
    private String sortBy = "NEWEST";

    @Min(0)
    private int page = 0;

    @Min(1)
    @Max(100)
    private int size = 6;
}
