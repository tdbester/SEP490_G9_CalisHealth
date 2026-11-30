package com.calishealth.service;

import com.calishealth.service.MuscleGroupStatsService.MuscleGroupStat;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DashboardService {
    private final JdbcTemplate jdbcTemplate;
    private final MuscleGroupStatsService muscleGroupStatsService;
    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    public ObjectNode getDashboard(String email) {
        ObjectNode response = jsonMapper.createObjectNode();
        response.set("muscleGroups", muscleGroups());
        response.set("muscleWorkoutGroups", muscleWorkoutGroups());
        response.set("community", community());
        response.set("healthMetrics", healthMetrics(email));
        return response;
    }

    private ArrayNode muscleGroups() {
        // Muscle Focus đọc thẳng từ catalog `muscle_groups` của Library (bảng nối
        // exercise_muscle_groups) qua MuscleGroupStatsService, dùng chung nguồn với
        // sidebar MUSCLE GROUP của trang Library.
        // Chỉ đếm bài HEALTH vì bấm vào card sẽ mở tab Health đã lọc sẵn nhóm cơ đó;
        // bài SKILL không hiển thị ở dashboard (mục Skills đã bỏ).
        List<MuscleGroupStat> rows = muscleGroupStatsService.findAll();
        ArrayNode result = jsonMapper.createArrayNode();
        rows.stream()
                .filter(row -> row.healthCount() > 0)
                .forEach(row -> result.addObject()
                        .put("id", row.code())
                        .put("name", row.name())
                        .put("count", row.healthCount())
                        .put("icon", row.icon())
                        .put("tone", row.tone()));
        return result;
    }

    private ArrayNode muscleWorkoutGroups() {
        // "Muscle Focus Workout": số workout hệ thống đang publish có bài tập thuộc nhóm cơ.
        // Workout không lưu `muscle_group_id` riêng nên phải suy ra qua
        // workout_exercises -> exercises -> exercise_muscle_groups (giống hệt cách
        // Library dựng nhãn "Chest · Arms" cho workout).
        List<MuscleGroupStat> rows = muscleGroupStatsService.findAll();
        ArrayNode result = jsonMapper.createArrayNode();
        rows.stream()
                .filter(row -> row.workoutCount() > 0)
                .forEach(row -> result.addObject()
                        .put("id", row.code())
                        .put("name", row.name())
                        .put("count", row.workoutCount())
                        .put("icon", row.icon())
                        .put("tone", row.tone()));
        return result;
    }

    private ObjectNode community() {
        // Predicate giữ khớp với quy tắc hiển thị của Library Community.
        Long workouts = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM workout_entries
                WHERE source = 'CUSTOM'
                  AND template_status = 'PUBLISHED'
                  AND moderation_status = 'ACTIVE'
                  AND is_shared_with_community = TRUE
                """,
                Long.class
        );
        Long athletes = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(DISTINCT u.id)
                FROM users u
                WHERE EXISTS (
                    SELECT 1
                    FROM exercises e
                    WHERE e.created_by = u.id
                      AND e.source = 'CUSTOM'
                      AND e.active = TRUE
                      AND UPPER(e.moderation_status) IN ('ACTIVE', 'ACCEPTED')
                      AND e.share_with_community = TRUE
                )
                   OR EXISTS (
                       SELECT 1
                       FROM workout_entries w
                       WHERE w.created_by = u.id
                         AND w.source = 'CUSTOM'
                         AND w.template_status = 'PUBLISHED'
                         AND w.moderation_status = 'ACTIVE'
                         AND w.is_shared_with_community = TRUE
                   )
                """,
                Long.class
        );
        Long exercises = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM exercises e
                WHERE e.source = 'CUSTOM'
                  AND e.active = TRUE
                  AND UPPER(e.moderation_status) IN ('ACTIVE', 'ACCEPTED')
                  AND e.share_with_community = TRUE
                """,
                Long.class
        );
        return jsonMapper.createObjectNode()
                .put("workouts", workouts == null ? 0 : workouts)
                .put("athletes", athletes == null ? 0 : athletes)
                .put("exercises", exercises == null ? 0 : exercises);
    }

    private ObjectNode healthMetrics(String email) {
        ObjectNode result = jsonMapper.createObjectNode();
        if (email == null || email.isBlank() || "anonymousUser".equals(email)) {
            return result;
        }

        List<MeasurementRow> rows = jdbcTemplate.query(
                """
                SELECT mbm.weight_kg, mbm.height_cm, mbm.bmi
                FROM member_body_metrics mbm
                JOIN member_profiles mp ON mp.id = mbm.member_profile_id
                JOIN users u ON u.id = mp.user_id
                WHERE u.email = ?
                ORDER BY mbm.recorded_at DESC, mbm.id DESC
                LIMIT 1
                """,
                (rs, rowNum) -> new MeasurementRow(
                        rs.getBigDecimal("weight_kg"),
                        rs.getBigDecimal("height_cm"),
                        rs.getBigDecimal("bmi")),
                email
        );
        if (!rows.isEmpty()) {
            MeasurementRow measurement = rows.get(0);
            if (measurement.weight() != null) {
                result.put("weight", measurement.weight());
            }
            if (measurement.bmi() != null) {
                double bmi = measurement.bmi().doubleValue();
                result.put("bmi", Math.round(bmi * 10.0) / 10.0);
                result.put("bmiLabel", bmi < 18.5 ? "Underweight" : bmi < 25 ? "Normal" : bmi < 30 ? "Overweight" : "Obesity");
            }
        }

        Long sessions = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM workout_sessions ws
                JOIN member_profiles mp ON mp.id = ws.member_profile_id
                JOIN users u ON u.id = mp.user_id
                WHERE u.email = ? AND ws.status = 'COMPLETED' AND ws.finished_at IS NOT NULL
                  AND ws.session_date BETWEEN ? AND ?
                """,
                Long.class, email,
                java.sql.Date.valueOf(java.time.LocalDate.now().with(java.time.DayOfWeek.MONDAY)),
                java.sql.Date.valueOf(java.time.LocalDate.now().with(java.time.DayOfWeek.SUNDAY))
        );
        result.put("weeklyGoal", Math.min(100, (int) Math.round((sessions == null ? 0 : sessions) * 100.0 / 6)));
        return result;
    }

    private record MeasurementRow(BigDecimal weight, BigDecimal height, BigDecimal bmi) {}
}
