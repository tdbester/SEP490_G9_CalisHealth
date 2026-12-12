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
     * trong thư viện của member nữa.</p>
     */
    @Query(value = "SELECT DISTINCT d.workout_id FROM daily_plan_template_days d", nativeQuery = true)
    List<Long> findScheduledWorkoutIds();
}
