package com.calishealth.dtos;

import java.time.LocalDateTime;
import java.util.List;

public final class DailyPlanDtos {
    private DailyPlanDtos() {}

    public record DailyPlanDayResponse(
            int dayNumber,
            String workoutCode,
            String workoutName,
            String workoutLevel,
            int exerciseCount,
            boolean workoutActive,
            List<String> workoutTypes,
            List<String> targetMuscles
    ) {}

    public record DailyPlanTemplateResponse(
            Long id,
            String code,
            String name,
            String description,
            String level,
            String goal,
            int daysPerWeek,
            boolean active,
            LocalDateTime updatedAt,
            String createdByName,
            int estimatedMinutesPerSession,
            List<DailyPlanDayResponse> days
    ) {
        /** Template không khai báo mục tiêu -> mặc định {@code HEALTH}. */
        public DailyPlanTemplateResponse(Long id, String code, String name, String description, String level,
                                         int daysPerWeek, boolean active, LocalDateTime updatedAt,
                                         String createdByName, List<DailyPlanDayResponse> days) {
            this(id, code, name, description, level, null, daysPerWeek, active, updatedAt, createdByName,
                    30, days);
        }
    }

    public record DailyPlanDayRequest(Integer dayNumber, String workoutCode) {}

    public record DailyPlanTemplateRequest(
            String name,
            String description,
            String level,
            String goal,
            Integer daysPerWeek,
            Integer estimatedMinutesPerSession,
            Boolean active,
            List<DailyPlanDayRequest> days
    ) {
        /** Template không khai báo mục tiêu -> mặc định {@code HEALTH}. */
        public DailyPlanTemplateRequest(String name, String description, String level, Integer daysPerWeek,
                                        Boolean active, List<DailyPlanDayRequest> days) {
            this(name, description, level, null, daysPerWeek, null, active, days);
        }
    }

    public record DailyPlanStatusRequest(boolean active) {}
}
