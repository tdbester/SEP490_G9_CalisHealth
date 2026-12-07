package com.calishealth.dtos;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;
import java.util.List;

public final class WeeklyRhythmDtos {
    private WeeklyRhythmDtos() {}

    /** Rule nhip tuan cho mot bo (level, muc tieu, so buoi/tuan). */
    public record WeeklyRhythmRuleResponse(
            Long id,
            String code,
            String level,
            String goal,
            int daysPerWeek,
            int weekdayMask,
            List<String> weekdays,
            int planDurationWeeks,
            int minutesPerSession,
            boolean active,
            LocalDateTime updatedAt,
            String createdByName
    ) {}

    /** Body khi tao / sua rule. */
    public record WeeklyRhythmRuleRequest(
            @NotBlank(message = "level is required") String level,
            @NotBlank(message = "goal is required") String goal,
            @NotNull(message = "daysPerWeek is required")
            @Min(value = 1, message = "daysPerWeek must be between 1 and 7")
            @Max(value = 7, message = "daysPerWeek must be between 1 and 7") Integer daysPerWeek,
            @NotNull(message = "weekdayMask is required") Integer weekdayMask,
            @NotNull(message = "planDurationWeeks is required")
            @Min(value = 1, message = "planDurationWeeks must be between 1 and 52")
            @Max(value = 52, message = "planDurationWeeks must be between 1 and 52") Integer planDurationWeeks,
            @NotNull(message = "minutesPerSession is required")
            @Min(value = 15, message = "minutesPerSession must be one of 15, 30, 45, 60")
            @Max(value = 60, message = "minutesPerSession must be one of 15, 30, 45, 60") Integer minutesPerSession,
            Boolean active
    ) {}

    public record WeeklyRhythmStatusRequest(boolean active) {}
}
