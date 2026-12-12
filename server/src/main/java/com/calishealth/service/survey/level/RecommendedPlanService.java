package com.calishealth.service.survey.level;

import com.calishealth.dtos.SurveyDtos.PlanResponse;
import com.calishealth.dtos.SurveyDtos.ResultConfig;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.WeeklyRhythmRule;
import com.calishealth.service.WeeklySchedulePlanner;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

/**
 * Dựng kế hoạch gợi ý cho màn "Result and recommended plan" từ các Daily Training Plan Template
 * đang active trong DB (bảng daily_plan_templates -> daily_plan_template_days -> workout_entries).
 *
 * <p>Template được chọn theo level của member (tên level khớp tên cột {@code level}) và số buổi/tuần
 * member muốn; nếu không có template khớp chính xác thì lấy template của level đó có số buổi gần nhất.
 * Nhịp tuần lấy từ rule mà Content Manager cấu hình; chưa có rule thì hệ thống chia đều các ngày
 * trong tuần (mặc định, không phải quy tắc nghiệp vụ).</p>
 *
 * <p>Phần chọn template + dựng nhịp tuần nằm trong {@link WeeklySchedulePlanner} — nguồn duy nhất
 * cho cả màn Result, màn "Gợi ý xây dựng lịch tập" và màn "Lịch tập".</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RecommendedPlanService {
    private final WeeklySchedulePlanner planner;

    /**
     * Ke hoach goi y cho MOT BO (level, muc tieu, so buoi/tuan) — dung dong.
     *
     * <p>Day la nguon suy ra cho ca man Result, man "Goi y xay dung lich tap" va
     * man "Lich tap": khi member doi ho so hoac admin sua template/nhip tuan, ke
     * hoach doi theo ngay.</p>
     *
     * @param levelName      ten level (vd {@code Beginner})
     * @param desiredDaysPerWeek so buoi/tuan
     * @param goal           muc tieu ({@code HEALTH} / {@code SKILLS})
     * @param config         cau hinh buoc Result (null = dung mac dinh cua rule)
     */
    @Transactional(readOnly = true)
    public PlanResponse build(String levelName, Integer desiredDaysPerWeek, String goal, ResultConfig config) {
        return build(levelName, desiredDaysPerWeek, goal, config, List.of());
    }

    /**
     * Ke hoach goi y cho MOT BO (level, muc tieu, so buoi/tuan) — dung dong.
     *
     * <p>Day la nguon suy ra cho ca man Result, man "Goi y xay dung lich tap" va
     * man "Lich tap": khi member doi ho so hoac admin sua template/nhip tuan, ke
     * hoach doi theo ngay.</p>
     *
     * @param levelName      ten level (vd {@code Beginner})
     * @param desiredDaysPerWeek so buoi/tuan
     * @param goal           muc tieu ({@code HEALTH} / {@code SKILLS})
     * @param config         cau hinh buoc Result (null = dung mac dinh cua rule)
     */
    @Transactional(readOnly = true)
    public PlanResponse build(String levelName, Integer desiredDaysPerWeek, String goal, ResultConfig config,
                              List<String> memberCodes) {
        return build(levelName, desiredDaysPerWeek, goal, config, memberCodes, 0);
    }

    /**
     * Ke hoach goi y cho MOT BO (level, muc tieu, so buoi/tuan, so phut uoc tinh).
     *
     * @param estimatedMinutes so phut member da chon (15/30/45/60); 0 = chua chon
     */
    @Transactional(readOnly = true)
    public PlanResponse build(String levelName, Integer desiredDaysPerWeek, String goal, ResultConfig config,
                              List<String> memberCodes, int estimatedMinutes) {
        if (levelName == null || levelName.isBlank()) {
            return null;
        }
        int daysPerWeek = desiredDaysPerWeek == null ? 0 : desiredDaysPerWeek;
        DailyPlanTemplate template = planner.pickTemplate(levelName, goal, daysPerWeek, estimatedMinutes);
        if (template == null) {
            log.info("No active daily plan template for level {} and goal {}", levelName, goal);
            return null;
        }
        WeeklyRhythmRule rule = planner.pickRule(levelName, goal, daysPerWeek);
        PlanResponse plan = planner.build(template, rule, memberCodes);
        if (plan == null) {
            return null;
        }
        if (rule == null && config != null) {
            return new PlanResponse(
                    plan.name(),
                    plan.description(),
                    plan.nameVi(),
                    plan.descriptionVi(),
                    plan.note(),
                    config.planDurationWeeks(),
                    plan.sessionsPerWeek(),
                    config.minutesPerSession(),
                    plan.rhythm());
        }
        return plan;
    }

    /** Tên level trong DB so với tên level của template: so sánh không phân biệt hoa thường. */
    static boolean sameLevel(String levelName, String templateLevel) {
        if (levelName == null || templateLevel == null) {
            return false;
        }
        return levelName.trim().toLowerCase(Locale.ROOT).equals(templateLevel.trim().toLowerCase(Locale.ROOT));
    }
}
