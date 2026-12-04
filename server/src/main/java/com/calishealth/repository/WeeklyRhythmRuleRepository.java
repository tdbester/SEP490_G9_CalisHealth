package com.calishealth.repository;

import com.calishealth.models.WeeklyRhythmRule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WeeklyRhythmRuleRepository extends JpaRepository<WeeklyRhythmRule, Long> {
    Optional<WeeklyRhythmRule> findByCode(String code);

    /** Rule dang active cho mot bo (level, muc tieu, so buoi/tuan). */
    Optional<WeeklyRhythmRule> findFirstByLevelIgnoreCaseAndGoalAndDaysPerWeekAndActiveTrue(
            String level, String goal, int daysPerWeek);

    /** Tat ca rule cua mot (level, muc tieu) — dung de goi y rule can bo sung. */
    List<WeeklyRhythmRule> findByLevelIgnoreCaseAndGoal(String level, String goal);
}
