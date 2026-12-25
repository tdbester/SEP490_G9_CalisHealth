package com.calishealth.repository;

import com.calishealth.models.DailyPlanTemplate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface DailyPlanTemplateRepository extends JpaRepository<DailyPlanTemplate, Long> {
    Optional<DailyPlanTemplate> findByCode(String code);

    /**
     * Id các workout đang được xếp vào một ngày của Daily Training Plan.
     *
     * <p>Những workout này chỉ nên vào được từ kế hoạch ngày (/plan), không hiện
     * trong thư viện của member nữa. Chỉ tính template đang bật (active = 1):
     * template đã tắt thì workout của nó quay lại Library như thường.</p>
     */
    @Query(value = """
            SELECT DISTINCT d.workout_id FROM daily_plan_template_days d
            JOIN daily_plan_templates t ON t.id = d.template_id
            WHERE t.active = 1
            """, nativeQuery = true)
    List<Long> findScheduledWorkoutIds();

    /**
     * Workout dùng ở template nào (chỉ template đang bật) — phục vụ khu Content
     * Manager phân biệt workout "chỉ nằm trong Daily Plan" với workout độc lập
     * trong Library mà không cần thêm cột trên bảng workout.
     *
     * @return mỗi phần tử là [workout_id, template_code]
     */
    @Query(value = """
            SELECT d.workout_id, t.code FROM daily_plan_template_days d
            JOIN daily_plan_templates t ON t.id = d.template_id
            WHERE t.active = 1
            ORDER BY t.code
            """, nativeQuery = true)
    List<Object[]> findActiveDailyPlanUsage();
}
