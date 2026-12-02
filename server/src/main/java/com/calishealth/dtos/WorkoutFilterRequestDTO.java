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

    @Min(0)
    private int page = 0;

    @Min(1)
    @Max(100)
    private int size = 6;
}
