package com.calishealth.service.survey;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.models.AssessmentOption;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.User;
import com.calishealth.repository.AssessmentOptionRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberTrackingRepository;
import com.calishealth.service.MemberTrackingService;
import com.calishealth.service.ProfileService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Copies the onboarding answers into the member's profile rows so the rest of the app can query a
 * normal column instead of digging into {@code assessment_answers}.
 * <p>
 * Two things are worth knowing before changing this class:
 * <ul>
 *   <li>The input is a JSON answer as normalised by the question type handlers: numbers arrive as
 *       numbers, single choices as their option <em>code</em> ({@code "MALE"}), multiple choices as
 *       an array of codes. Choice answers are translated to the human label before they are stored,
 *       because every screen shows the profile value as-is.</li>
 *   <li>Only questions listed in {@link #PROFILE_SOURCES} are mirrored. The survey deliberately
 *       covers more ground than the profile tables hold, so the remaining answers stay in
 *       {@code assessment_answers} and are read from there (see {@link #provenance()}).</li>
 * </ul>
 * Runs inside the transaction that completes the survey; the session row is already locked there.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class SurveyProfileSync {

    /** Question code -> the profile column it feeds. Question codes are the contract. */
    private static final Map<String, String> PROFILE_SOURCES = Map.of(
            "GENDER", "member_profiles.gender",
            "AGE", "member_profiles.date_of_birth",
            "HEIGHT", "member_profiles.height",
            "WEIGHT", "member_profiles.weight",
            "GOAL_TYPE", "member_profiles.goals",
            "HOW_MANY_DAYS_PER_WEEK_DO_YOU_WANT_TO_TRAIN_WITH_CALISHE", "member_profiles.days_per_week",
            "TRAINING_MINUTES_PER_SESSION", "member_profiles.minutes_per_session",
            "AVAILABLE_EQUIPMENT", "member_profiles.available_equipment",
            "WEIGHT + HEIGHT", "member_body_metrics (weight_kg, height_cm, bmi)"
    );

    private static final String DAYS_PER_WEEK = "HOW_MANY_DAYS_PER_WEEK_DO_YOU_WANT_TO_TRAIN_WITH_CALISHE";
    /** Câu hỏi "Dụng cụ bạn đang sẵn có" -> danh sách mã dụng cụ. */
    private static final String AVAILABLE_EQUIPMENT = "AVAILABLE_EQUIPMENT";
    /** Câu hỏi "Mỗi buổi tập dài bao lâu?" -> số phút ước tính cho một buổi tập. */
    private static final String MINUTES_PER_SESSION = "TRAINING_MINUTES_PER_SESSION";
    private static final int MIN_DAYS_PER_WEEK = 1;
    private static final int MAX_DAYS_PER_WEEK = 7;
    /**
     * Các mức phút cố định của câu hỏi {@code TRAINING_MINUTES_PER_SESSION}:
     * 15 / 30 / 45 / 60 phút (60 = "60 minutes or more").
     */
    private static final Map<String, Integer> MINUTES_BY_OPTION = Map.of(
            "MIN_15", 15,
            "MIN_30", 30,
            "MIN_45", 45,
            "MIN_60_PLUS", 60);
    /** Same wording MemberTrackingService uses for a measurement the member typed in. */
    private static final String INITIAL_NOTE = "Initial measurement from onboarding survey";

    private final MemberProfileRepository profiles;
    private final MemberTrackingRepository tracking;
    private final AssessmentOptionRepository options;
    private final com.calishealth.repository.AssessmentQuestionRepository questions;
    private final com.calishealth.service.MemberFitnessLevelService fitnessLevelsService;
    private final com.calishealth.service.MemberPlanSettingsService planSettings;

    /**
     * Which survey questions end up in a profile or body-metrics column, and which do not.
     * Read-only description used by tooling and tests; the mapping itself lives in {@link #apply}.
     */
    public Map<String, String> provenance() {
        return PROFILE_SOURCES;
    }

    /**
     * Writes the answers onto the member profile and, when both measurements are present, appends a
     * body-metrics record. Never creates a second profile row and never touches a column the survey
     * does not ask about.
     *
     * @param level the fitness level just assigned, or null when the survey did not yield one
     * @return the profile that was written, or empty when the session has no member account
     */
    public Optional<MemberProfile> apply(User user, Map<String, JsonNode> answers, FitnessLevel level) {
        if (user == null) {
            return Optional.empty();
        }
        MemberProfile profile = profiles.findByUser_Id(user.getId()).orElseGet(() -> {
            MemberProfile created = new MemberProfile();
            created.setUser(user);
            return created;
        });

        if (level != null) {
            fitnessLevelsService.changeLevel(profile, level);
        }

        Map<String, JsonNode> values = answers == null ? Map.of() : answers;
        Map<String, Map<String, String>> labels = choiceLabels(values);

        applyGender(profile, values.get("GENDER"), labels);
        applyAge(profile, values.get("AGE"));
        applyHeight(profile, values.get("HEIGHT"));
        applyWeight(profile, values.get("WEIGHT"));
        applyGoal(profile, values.get("GOAL_TYPE"), labels);
        int daysPerWeek = applyDaysPerWeek(profile, values.get(DAYS_PER_WEEK));
        applyMinutesPerSession(profile, values.get(MINUTES_PER_SESSION));
        applyAvailableEquipment(profile, values.get(AVAILABLE_EQUIPMENT));

        profiles.save(profile);
        // Lan dau member chon so buoi/tuan -> lich phai dung dung so nay ngay.
        // Khong tao ban ghi cau hinh thi lich se mac dinh 3 buoi/tuần.
        // Gọi SAU khi lưu hồ sơ vì bản ghi cấu hình cần khoá hồ sơ đã có.
        if (daysPerWeek > 0) {
            planSettings.applySurveyDaysPerWeek(profile, daysPerWeek);
        }
        recordFirstMeasurement(profile);
        return Optional.of(profile);
    }

    // ---------------------------------------------------------------------------------
    // Individual fields
    // ---------------------------------------------------------------------------------

    private void applyGender(MemberProfile profile, JsonNode node, Map<String, Map<String, String>> labels) {
        String value = ProfileService.normaliseGender(labelOf(labels, "GENDER", node));
        if (value == null) {
            return;
        }
        // The profile row is the only owner of the gender since V81.
        profile.setGender(value);
    }

    /**
     * The survey asks for an age, the profile stores a date of birth. The day and month are unknown,
     * so the birth year is all that is kept (1 January), which keeps the age the member entered.
     * An existing date of birth is never replaced: the member may have typed the real one on the
     * profile screen, and that is strictly more precise than this estimate.
     */
    private void applyAge(MemberProfile profile, JsonNode node) {
        if (node == null || !node.canConvertToInt()) {
            return;
        }
        int age = node.intValue();
        if (age < 1 || age > 120) {
            return;
        }
        LocalDate estimate = LocalDate.of(LocalDate.now().getYear() - age, 1, 1);
        if (profile.getDateOfBirth() == null) {
            profile.setDateOfBirth(estimate);
        }
    }

    private void applyHeight(MemberProfile profile, JsonNode node) {
        BigDecimal height = decimal(node);
        if (height != null && height.signum() > 0) {
            profile.setHeight(height);
        }
    }

    private void applyWeight(MemberProfile profile, JsonNode node) {
        BigDecimal weight = decimal(node);
        if (weight != null && weight.signum() > 0) {
            profile.setWeight(weight);
        }
    }

    private void applyGoal(MemberProfile profile, JsonNode node, Map<String, Map<String, String>> labels) {
        if (node == null) {
            return;
        }
        // Mục tiêu được lưu theo MÃ (HEALTH / SKILLS) vì màn Profile dùng mã đó cho
        // select; nhãn đầy đủ chỉ dùng để hiển thị.
        String value = node.isTextual() ? node.asText() : node.toString();
        if (!value.isBlank()) {
            profile.setGoals(value);
        }
    }

    private int applyDaysPerWeek(MemberProfile profile, JsonNode node) {
        if (node == null || !node.canConvertToInt()) {
            return 0;
        }
        int days = node.intValue();
        if (days < MIN_DAYS_PER_WEEK || days > MAX_DAYS_PER_WEEK) {
            log.warn("Ignoring {} = {}; the profile only accepts {}..{} days",
                    DAYS_PER_WEEK, days, MIN_DAYS_PER_WEEK, MAX_DAYS_PER_WEEK);
            return 0;
        }
        profile.setDaysPerWeek(days);
        return days;
    }

    /**
     * Lưu số phút ước tính cho một buổi tập mà member chọn ở khảo sát
     * ("How long is each training session?") vào {@code member_profiles.minutes_per_session}.
     *
     * <p>Câu hỏi là SINGLE_SELECT nên giá trị là mã lựa chọn (vd {@code "MIN_30"}).
     * Mã lạ thì bị bỏ — nhờ vậy dữ liệu cũ sau khi đổi bộ lựa chọn vẫn đọc được.</p>
     */
    private void applyMinutesPerSession(MemberProfile profile, JsonNode node) {
        if (node == null || !node.isTextual()) {
            return;
        }
        Integer minutes = MINUTES_BY_OPTION.get(node.asText().trim());
        if (minutes == null) {
            log.warn("Ignoring {} = {}; expected one of {}", MINUTES_PER_SESSION, node.asText(), MINUTES_BY_OPTION.keySet());
            return;
        }
        profile.setMinutesPerSession(minutes);
    }

    /**
     * Lưu danh sách dụng cụ member chọn ở khảo sát vào
     * {@code member_profiles.available_equipment}.
     *
     * <p>Câu hỏi là MULTIPLE_SELECT nên giá trị là mảng các mã lựa chọn
     * (vd {@code ["PULL_UP_BAR","RINGS"]}). Mã không nằm trong danh sách hợp lệ thì bị
     * bỏ — nhờ vậy dữ liệu cũ sau khi đổi bộ lựa chọn vẫn đọc được.</p>
     */
    private void applyAvailableEquipment(MemberProfile profile, JsonNode node) {
        if (node == null || !node.isArray()) {
            return;
        }
        List<String> codes = new ArrayList<>();
        node.forEach(item -> {
            if (item.isTextual()) {
                codes.add(item.stringValue());
            }
        });
        // Mảng rỗng hoặc toàn phần tử không phải chuỗi hợp lệ = member không
        // chọn dụng cụ nào -> xoá sạch dụng cụ cũ.
        List<String> sanitised = EquipmentCodes.sanitise(codes);
        profile.setAvailableEquipment(sanitised.isEmpty() ? "[]" : EquipmentCodes.toJson(sanitised));
    }

    /**
     * Appends the measurement the survey produced, but only when it differs from the most recent
     * record. Completing the survey twice therefore does not duplicate the same points on the
     * weight/BMI chart.
     */
    private void recordFirstMeasurement(MemberProfile profile) {
        BigDecimal weight = profile.getWeight();
        BigDecimal height = profile.getHeight();
        BigDecimal bmi = MemberTrackingService.calculateBmi(weight, height);
        if (bmi == null) {
            return;
        }
        if (tracking.hasMetric(profile.getId(), weight, height)) {
            return;
        }
        tracking.saveBodyMetric(profile.getId(), weight, height, bmi, INITIAL_NOTE);
    }

    // ---------------------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------------------

    /**
     * Mã option -> nhãn hiển thị, theo từng câu hỏi: {@code {câu hỏi: {mã: nhãn}}}.
     * Tra theo từng câu hỏi vì các câu khác nhau có thể dùng trùng mã option
     * (ví dụ GENDER có "OTHER" còn một câu khác cũng có "OTHER").
     */
    private Map<String, Map<String, String>> choiceLabels(Map<String, JsonNode> values) {
        if (values.isEmpty()) {
            return Map.of();
        }
        Map<String, Map<String, String>> byQuestion = new HashMap<>();
        for (Map.Entry<String, List<AssessmentOption>> entry : optionsByQuestionCode(values.keySet()).entrySet()) {
            Map<String, String> byCode = new HashMap<>();
            for (AssessmentOption option : entry.getValue()) {
                byCode.put(option.getOptionCode(), option.getOptionLabel());
            }
            byQuestion.put(entry.getKey(), byCode);
        }
        return byQuestion;
    }

    /** Nhãn của option trong câu hỏi; khi không tra được thì trả về chính mã đã chọn. */
    private static String labelOf(Map<String, Map<String, String>> labels, String questionCode, JsonNode node) {
        if (node == null || !node.isTextual()) {
            return null;
        }
        Map<String, String> byCode = labels.get(questionCode);
        if (byCode == null) {
            return node.asText();
        }
        return byCode.getOrDefault(node.asText(), node.asText());
    }

    private Map<String, List<AssessmentOption>> optionsByQuestionCode(java.util.Set<String> questionCodes) {
        if (questionCodes.isEmpty()) {
            return Map.of();
        }
        List<com.calishealth.models.AssessmentQuestion> found = questions.findByQuestionCodeIn(questionCodes);
        if (found.isEmpty()) {
            return Map.of();
        }
        Map<Long, String> codeById = new HashMap<>();
        found.forEach(question -> codeById.put(question.getId(), question.getQuestionCode()));
        Map<String, List<AssessmentOption>> byCode = new HashMap<>();
        for (AssessmentOption option : options.findByQuestionIdInOrderBySortOrderAsc(codeById.keySet())) {
            String code = codeById.get(option.getQuestion().getId());
            if (code != null && option.getStatus() == com.calishealth.models.ConfigStatus.ACTIVE) {
                byCode.computeIfAbsent(code, ignored -> new java.util.ArrayList<>()).add(option);
            }
        }
        return byCode;
    }

    private static BigDecimal decimal(JsonNode node) {
        if (node == null) {
            return null;
        }
        if (node.isNumber()) {
            return node.decimalValue();
        }
        if (node.isTextual()) {
            try {
                return new BigDecimal(node.asText().trim());
            } catch (NumberFormatException exception) {
                return null;
            }
        }
        return null;
    }
}
