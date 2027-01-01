package com.calishealth.service.survey.level;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.LevelBenchmarkDtos.BenchmarkAssessment;
import com.calishealth.dtos.LevelBenchmarkDtos.BenchmarkLevel;
import com.calishealth.dtos.LevelBenchmarkDtos.BenchmarkScoreItem;
import com.calishealth.dtos.SurveyDtos.CriterionResultItem;
import com.calishealth.dtos.SurveyDtos.LevelAssessment;
import com.calishealth.dtos.SurveyDtos.LevelItem;
import com.calishealth.dtos.SurveyDtos.PlanDayItem;
import com.calishealth.dtos.SurveyDtos.PlanResponse;
import com.calishealth.dtos.SurveyDtos.Recommendation;
import com.calishealth.dtos.SurveyDtos.ResultConfig;
import com.calishealth.dtos.SurveyDtos.ResultStepResponse;
import com.calishealth.dtos.SurveyDtos.SessionTemplate;
import com.calishealth.exception.SurveyException;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.SurveyLevelResult;
import com.calishealth.models.SurveySession;
import com.calishealth.models.User;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.SurveyLevelResultRepository;
import com.calishealth.service.LevelBenchmarkService;
import com.calishealth.service.SurveyService;
import com.calishealth.service.survey.SurveyJson;
import com.calishealth.service.survey.definition.SurveyDefinition;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Chấm level cho 1 phiên khảo sát đã hoàn thành theo bộ luật ACTIVE của survey, lưu kết quả
 * (survey_level_results) và cập nhật level trong hồ sơ member. Không chấm được theo luật
 * (chưa có bộ luật, cấu hình lỗi, thiếu kết quả level test...) -> dùng level dự phòng của bước Result.
 * Được gọi trong transaction của SurveySessionService (phiên đã bị khóa dòng).
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class LevelAssessmentService {
    /** Không chấm được theo benchmark (thiếu câu trả lời level test) -> dùng level dự phòng. */
    public static final String NO_BENCHMARK_RESULT = "NO_BENCHMARK_RESULT";

    private static final String[] WEEK_DAYS = {"MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"};

    private final SurveyLevelResultRepository results;
    private final FitnessLevelRepository fitnessLevels;
    private final MemberProfileRepository profiles;
    private final SurveyService surveys;
    private final LevelBenchmarkService benchmarks;
    private final RecommendedPlanService plans;
    private final com.calishealth.service.MemberFitnessLevelService fitnessLevelsService;
    private final com.calishealth.service.survey.SurveyProfileSync profileSync;
    private final com.calishealth.service.MemberPlanSettingsService planSettings;

    /** Câu hỏi "bạn muốn tập mấy buổi/tuần" -> member_profiles.days_per_week. */
    private static final String DAYS_PER_WEEK_QUESTION = "HOW_MANY_DAYS_PER_WEEK_DO_YOU_WANT_TO_TRAIN_WITH_CALISHE";
    private static final String CURRENT_DAYS_PER_WEEK_QUESTION = "TRAINING_DAYS_PER_WEEK";

    /** Câu hỏi "mục tiêu chính của bạn" -> mục tiêu của Daily Training Plan. */
    private static final String GOAL_TYPE_QUESTION = "GOAL_TYPE";

    /** Câu hỏi "mỗi buổi tập dài bao lâu" -> số phút (cùng bộ mã với SurveyProfileSync). */
    private static final String MINUTES_PER_SESSION_QUESTION = "TRAINING_MINUTES_PER_SESSION";
    private static final Map<String, Integer> MINUTES_BY_OPTION = Map.of(
            "MIN_15", 15, "MIN_30", 30, "MIN_45", 45, "MIN_60_PLUS", 60);
    /** Câu hỏi "dụng cụ sẵn có" -> danh sách mã dụng cụ. */
    private static final String AVAILABLE_EQUIPMENT_QUESTION = "AVAILABLE_EQUIPMENT";

    /**
     * Ke hoach goi y hien tai — dung DONG tu ho so + template + nhip tuan.
     *
     * <p>Cau tra loi cua phien khao sat duoc uu tien de man Result xem truoc dung ke
     * hoach se duoc luu khi member bam "Bat dau ke hoach tap"; luc do cau tra loi
     * chua duoc ghi vao ho so. Gia tri nao khong co trong cau tra loi thi lay tu ho so.</p>
     */
    public PlanResponse dynamicPlan(Long userId, LevelAssessment assessment, Map<String, JsonNode> answers) {
        if (assessment == null || assessment.level() == null) {
            return null;
        }
        MemberProfile profile = profiles.findByUser_Id(userId).orElse(null);
        Integer answeredDays = desiredDaysPerWeek(answers);
        Integer answeredMinutes = desiredMinutes(answers);
        List<String> answeredEquipment = desiredEquipment(answers);
        String answeredGoal = desiredGoal(answers);
        int days = answeredDays != null ? answeredDays : profile == null ? 0 : profile.getDaysPerWeek();
        if (answeredDays == null && profile != null) {
            // Số buổi/tuần ĐANG áp dụng cho lịch tuần này: thứ 2 đổi ngay, các
            // ngày khác chờ tuần sau. Cùng nguồn với /schedule và suggestion.
            int effective = planSettings.effectiveDaysPerWeek(profile.getId());
            if (effective > 0) {
                days = effective;
            }
            if (days <= 0) {
                days = 3;
            }
        }
        String goal = answeredGoal != null ? answeredGoal : profile == null || profile.getGoals() == null ? null : profile.getGoals().trim();
        // Bai tap duoc dieu chinh theo dung cu member dang co (ho so) hoac vua chon (khao sat).
        List<String> equipment = !answeredEquipment.isEmpty()
                ? answeredEquipment
                : profile == null ? List.of() : EquipmentCodes.parse(profile.getAvailableEquipment());
        // So phut uoc tinh member da chon o khao sat -> chon DUNG template trong cung bo.
        int minutes = answeredMinutes != null ? answeredMinutes
                : profile == null ? 0 : profile.getMinutesPerSession();
        return plans.build(assessment.level().name(), days, goal, equipment, minutes);
    }

    /** Kết quả đã chấm của phiên, nếu có. */
    public Optional<LevelAssessment> find(SurveySession session) {
        return results.findBySessionId(session.getId())
                .map(result -> SurveyJson.read(result.getBreakdown(), LevelAssessment.class));
    }

    /**
     * "Start my training plan": ghi level, câu trả lời khảo sát và nhịp tập vào hồ sơ member.
     *
     * <p>Đây là điểm DUY NHẤT lưu kết quả onboarding xuống DB: bỏ qua khảo sát (skip) thì
     * không có gì được ghi, hồ sơ giữ trình độ "Unknown". Level đã được chấm và lưu ở
     * {@code survey_level_results} lúc hoàn thành, nhưng hồ sơ chỉ đổi khi member xác nhận.</p>
     *
     * <p>Số buổi/tuần lấy từ câu trả lời khảo sát (đồng bộ vào hồ sơ ở đây), không
     * lấy từ ảnh chụp kế hoạch — vì kế hoạch giờ được tính động theo hồ sơ và
     * template/nhịp tuần hiện hành.</p>
     */
    @Transactional
    public void activatePlan(SurveySession session, LevelAssessment assessment, Map<String, JsonNode> answers) {
        User user = session.getUser();
        if (user == null) {
            return;
        }
        // Tài khoản mới đăng ký có thể chưa có dòng member_profiles (AuthService.create
        // đã tạo sẵn từ nay, nhưng tài khoản tạo trước khi có bản sửa này thì chưa).
        // Trước đây gặp trường hợp này hàm thoát sớm nên bấm "Start my training plan"
        // không lưu được gì: hồ sơ trống, /schedule trống dù survey đã COMPLETED.
        // Tự tạo hồ sơ ở đây để nút xác nhận luôn lưu thật.
        MemberProfile profile = profiles.findByUser_Id(user.getId()).orElseGet(() -> {
            MemberProfile created = new MemberProfile();
            created.setUser(user);
            return profiles.save(created);
        });
        if (assessment.level() != null && assessment.level().id() != null) {
            fitnessLevels.findById(assessment.level().id())
                    .ifPresent(level -> fitnessLevelsService.changeLevel(profile, level));
        }
        // Cau tra loi khao sat duoc ghi xuong ho so dung luc nay (khong ghi luc complete);
        // SurveyProfileSync cung ap so buoi/tuan vao lich tap.
        profileSync.apply(user, answers, null);
    }

    /** Xoá kết quả chấm của phiên (member mở lại level test để sửa). */
    @Transactional
    public void clearResult(SurveySession session) {
        results.findBySessionId(session.getId()).ifPresent(results::delete);
    }

    public LevelAssessment assess(SurveySession session, SurveyDefinition survey, Map<String, JsonNode> answers) {
        ResultConfig config = resultConfig(session);
        // Cap do nghiem thu la `benchmark_criteria` (bang "Exercise point rules").
        // V83 da bo 4 bang `level_rule_*` (deu rong, khong bao gio chay) nen khong con
        // "bo luat" rieng cua survey - chi con 1 duong cham duy nhat.
        Optional<BenchmarkAssessment> benchmark = benchmarks.assessFromOnboarding(benchmarkValues(answers));

        SurveyLevelResult.Method method;
        String reason = null;
        FitnessLevel level;
        LevelItem levelItem;
        List<LevelItem> ladder;
        BigDecimal totalScore = null;
        String summary = null;
        String summaryVi = null;
        List<CriterionResultItem> criteria = List.of();
        PlanResponse plan = null;

        if (benchmark.isPresent()) {
            method = SurveyLevelResult.Method.RULES;
            BenchmarkAssessment assessed = benchmark.get();
            level = assessed.level();
            ladder = assessed.ladder().stream()
                    .map(item -> new LevelItem(item.id(), item.name(), item.rank()))
                    .toList();
            levelItem = new LevelItem(level.getId(), level.getName(),
                    ladder.stream().filter(item -> item.id().equals(level.getId()))
                            .map(LevelItem::rank).findFirst().orElse(null));
            totalScore = BigDecimal.valueOf(assessed.totalScore());
            criteria = benchmarkCriteria(assessed);
            summary = benchmarkSummary(assessed);
            summaryVi = benchmarkSummaryVi(assessed);
        } else {
            reason = NO_BENCHMARK_RESULT;
            level = config.fallbackFitnessLevelId() == null ? null
                    : fitnessLevels.findById(config.fallbackFitnessLevelId()).orElse(null);
            method = level == null ? SurveyLevelResult.Method.NONE : SurveyLevelResult.Method.FALLBACK;
            levelItem = level == null ? null : new LevelItem(level.getId(), level.getName(), null);
            ladder = List.of();
        }

        // KHONG luu "ke hoach goi y" vao ket qua cham: ke hoach duoc dung DONG
        // (template + nhip tuan cua Content Manager), nen khi member doi ho so
        // hoac admin sua ke hoach thi man Result cung doi theo ngay.
        LocalDateTime now = LocalDateTime.now();
        LevelAssessment assessment = new LevelAssessment(method.name(), reason, levelItem, ladder,
                totalScore, summary, summaryVi,
                config.showLevelBreakdown(), true,
                criteria, plan, now);

        // 1 phiên - 1 kết quả: chấm lại (sửa level test) thì cập nhật dòng cũ thay vì thêm dòng mới.
        SurveyLevelResult result = results.findBySessionId(session.getId()).orElseGet(SurveyLevelResult::new);
        result.setSession(session);
        result.setFitnessLevel(level);
        result.setTotalScore(assessment.totalScore());
        result.setMethod(method);
        result.setBreakdown(SurveyJson.writeValue(assessment));
        result.setEvaluatedAt(now);
        results.save(result);

        // Khong ghi gi vao ho so o day: cau tra loi chi duoc luu khi member bam
        // "Bat dau ke hoach tap" (activatePlan) hoac khi ho lam lai khao sat.
        return assessment;
    }

    /** Câu trả lời level test theo slot của benchmark (mã câu hỏi -> số rep / giây). */
    private Map<String, Integer> benchmarkValues(Map<String, JsonNode> answers) {
        Map<String, Integer> values = new HashMap<>();
        if (answers == null) {
            return values;
        }
        for (String slot : benchmarks.benchmarkSlots()) {
            JsonNode node = answers.get(slot);
            if (node != null && node.canConvertToInt()) {
                values.put(slot, node.intValue());
            }
        }
        return values;
    }

    /** Điểm từng bài của level test, hiển thị ở màn "Result and recommended plan". */
    private static List<CriterionResultItem> benchmarkCriteria(BenchmarkAssessment assessed) {
        List<CriterionResultItem> items = new ArrayList<>();
        for (BenchmarkScoreItem score : assessed.scores()) {
            items.add(new CriterionResultItem(
                    score.slot(),
                    score.exerciseName(),
                    score.slot(),
                    BigDecimal.valueOf(score.value()),
                    score.unit(),
                    BigDecimal.valueOf(score.points()),
                    BigDecimal.ONE,
                    null,
                    score.bandLabel(),
                    true,
                    score.exerciseNameVi(),
                    score.bandLabelVi()));
        }
        return items;
    }

    private static String benchmarkSummary(BenchmarkAssessment assessed) {
        int max = assessed.scores().size() * 3;
        StringBuilder text = new StringBuilder();
        text.append("You scored ").append(assessed.totalScore()).append(" of ").append(max)
                .append(" points on the level test.");
        if (assessed.zeroResult()) {
            text.append(" One exercise was not completed, so you start at the lowest level.");
        } else if (assessed.unbalanced()) {
            text.append(" Your results were uneven, so we placed you one level lower.");
        }
        return text.toString();
    }

    private static String benchmarkSummaryVi(BenchmarkAssessment assessed) {
        int max = assessed.scores().size() * 3;
        StringBuilder text = new StringBuilder();
        text.append("Bạn đạt ").append(assessed.totalScore()).append(" / ").append(max)
                .append(" điểm trong bài kiểm tra trình độ.");
        if (assessed.zeroResult()) {
            text.append(" Có một bài chưa hoàn thành nên bạn bắt đầu ở trình độ thấp nhất.");
        } else if (assessed.unbalanced()) {
            text.append(" Kết quả của bạn chưa đồng đều nên chúng tôi xếp bạn xuống một trình độ thấp hơn.");
        }
        return text.toString();
    }

    /** Số buổi/tuần member muốn (ưu tiên câu "muốn tập mấy buổi", không có thì dùng câu "đang tập mấy buổi"). */
    private static Integer desiredDaysPerWeek(Map<String, JsonNode> answers) {
        if (answers == null) {
            return null;
        }
        for (String code : List.of(DAYS_PER_WEEK_QUESTION, CURRENT_DAYS_PER_WEEK_QUESTION)) {
            JsonNode node = answers.get(code);
            if (node != null && node.canConvertToInt()) {
                int days = node.intValue();
                if (days >= 1 && days <= 7) {
                    return days;
                }
            }
        }
        return null;
    }

    /** Mục tiêu member chọn ở khảo sát ({@code GOAL_TYPE}): {@code HEALTH} hoặc {@code SKILLS}. */
    private static String desiredGoal(Map<String, JsonNode> answers) {
        if (answers == null) {
            return null;
        }
        JsonNode node = answers.get(GOAL_TYPE_QUESTION);
        if (node == null || node.isNull()) {
            return null;
        }
        String value = node.isTextual() ? node.asText() : node.toString();
        if (value.isBlank()) {
            return null;
        }
        return value.trim().toUpperCase(java.util.Locale.ROOT);
    }

    /** Số phút mỗi buổi chọn ở khảo sát ({@code TRAINING_MINUTES_PER_SESSION}), null nếu chưa chọn. */
    private static Integer desiredMinutes(Map<String, JsonNode> answers) {
        if (answers == null) {
            return null;
        }
        JsonNode node = answers.get(MINUTES_PER_SESSION_QUESTION);
        if (node == null || !node.isTextual()) {
            return null;
        }
        return MINUTES_BY_OPTION.get(node.asText().trim());
    }

    /** Dụng cụ member chọn ở khảo sát ({@code AVAILABLE_EQUIPMENT}); rỗng nếu chưa chọn. */
    private static List<String> desiredEquipment(Map<String, JsonNode> answers) {
        if (answers == null) {
            return List.of();
        }
        JsonNode node = answers.get(AVAILABLE_EQUIPMENT_QUESTION);
        if (node == null || !node.isArray()) {
            return List.of();
        }
        List<String> codes = new ArrayList<>();
        node.forEach(item -> {
            if (item.isTextual()) {
                codes.add(item.stringValue());
            }
        });
        return codes;
    }

    /** Cấu hình bước Result; cấu hình hỏng không được chặn member hoàn thành khảo sát -> dùng mặc định. */
    private ResultConfig resultConfig(SurveySession session) {
        try {
            ResultStepResponse step = surveys.activeResultStep(session.getSurvey());
            return step == null ? ResultConfig.defaults() : step.config();
        } catch (SurveyException exception) {
            return ResultConfig.defaults();
        }
    }

}
