package com.calishealth.dtos;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkoutFilterRequestDTO {
    private String search;

    private String level;

    @Pattern(regexp = "SHORT|MEDIUM|LONG|ANY", flags = Pattern.Flag.CASE_INSENSITIVE)
    private String length = "ANY";

    @Pattern(regexp = "NEWEST|MOST_SAVED", flags = Pattern.Flag.CASE_INSENSITIVE)
    private String sortBy = "NEWEST";

    /**
     * Lọc theo trạng thái mở khoá của member đang xem.
     *
     * <p>ALL = không lọc, UNLOCKED = chỉ workout tập được (mọi bài trong đó
     * đã mở), LOCKED = chỉ workout còn bài đang khoá.
     */
    @Pattern(regexp = "ALL|UNLOCKED|LOCKED", flags = Pattern.Flag.CASE_INSENSITIVE)
    private String lockStatus = "ALL";

    /**
     * Lọc theo dụng cụ.
     *
     * <p>ALL = không lọc, NONE = chỉ workout không cần dụng cụ nào, còn lại là mã
     * dụng cụ cụ thể — workout khớp khi có ít nhất một bài tập dùng dụng cụ đó.</p>
     */
    @Pattern(regexp = "ALL|NONE|BODYWEIGHT_ONLY|PULL_UP_BAR|DIP_BARS|PULLUP_BARS|RINGS|RESISTANCE_BAND|DUMBBELLS|BENCH",
            flags = Pattern.Flag.CASE_INSENSITIVE)
    private String equipment = "ALL";

    /**
     * Lọc theo nhóm cơ.
     *
     * <p>Nhóm cơ của workout suy ra từ các bài tập bên trong nên phải lọc trong
     * Java (giống dụng cụ) để phân trang vẫn đúng. Null/rỗng = không lọc.</p>
     */
    private String muscleGroup;

    @Min(0)
    private int page = 0;
    @Min(1)
    @Max(100)
    private int size = 6;
}
