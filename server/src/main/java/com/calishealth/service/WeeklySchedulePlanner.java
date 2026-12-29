package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentDtos.AdaptedExercise;
import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.dtos.SurveyDtos.PlanDayItem;
import com.calishealth.dtos.SurveyDtos.PlanExerciseItem;
import com.calishealth.dtos.SurveyDtos.PlanResponse;
import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.Exercise;
import com.calishealth.models.WeeklyRhythmRule;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.WeeklyRhythmRuleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Ke hoach tuan cho member — nguon duy nhat cho ca 3 man:
 * "Goi y xay dung lich tap", "Xay dung theo goi y" va "Lich tap".
 *
 * <p>Ke hoach duoc dung tu hai phan tach biet:</p>
 * <ul>
 *   <li><b>WHAT</b> — {@link DailyPlanTemplate}: moi ngay tap (day 1..N) co workout nao.</li>
 *   <li><b>WHEN</b> — {@link WeeklyRhythmRule}: cac buoi tap rơi vao thu nao trong tuan.</li>
 * </ul>
 *
 * <p>Thu tu trong tuan luon la thu tu tu nhien (thu Hai truoc), nen buoi tap thu N
 * cua template gan vao thu thu N trong danh sach rule. Khi chua co rule cho bo
 * (level, muc tieu, so buoi/tuan), he thong chia deu cac ngay trong tuan — day la
 * mac dinh, khong phai quy tac nghiep vu.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WeeklySchedulePlanner {
    /** Muc tieu mac dinh khi template khong khai bao. */
    public static final String DEFAULT_GOAL = "HEALTH";

    /** So tuan mac dinh khi rule khong co (trung voi cau hinh Result cu). */
    private static final int DEFAULT_WEEKS = 4;

    /** So phut mac dinh cho mot buoi tap. */
    private static final int DEFAULT_MINUTES = 30;

    private final DailyPlanTemplateRepository templates;
    private final WeeklyRhythmRuleRepository rules;
    private final ExerciseRepository exercises;
    private final EquipmentAdapterService adapter;
    private final WorkoutVariantResolver variantResolver;
    private final DailyPlanComplianceService compliance;

    /**
     * Ke hoach tuan cho mot bo (level, muc tieu, so buoi/tuan).
     *
     * @param level         ten level (vd {@code Beginner})
     * @param goal          muc tieu ({@code HEALTH} / {@code SKILLS})
     * @param daysPerWeek   so buoi tap moi tuan
     * @return ke hoach, null khi khong co template phu hop
     */
    @Transactional(readOnly = true)
    public PlanResponse plan(String level, String goal, int daysPerWeek) {
        return plan(level, goal, daysPerWeek, List.of());
    }

    /**
     * Ke hoach tuan cho mot bo (level, muc tieu, so buoi/tuan), co giu y theo dung cu.
     *
     * @param memberCodes ma dung cu member dang co — bai can dung cu khong co se duoc
     *                   dieu chinh hoac gan co "can dung cu"
     */
    @Transactional(readOnly = true)
    public PlanResponse plan(String level, String goal, int daysPerWeek, List<String> memberCodes) {
        DailyPlanTemplate template = pickTemplate(level, goal, daysPerWeek);
        if (template == null) {
            return null;
        }
        WeeklyRhythmRule rule = pickRule(level, goal, daysPerWeek);
        return build(template, rule, daysPerWeek, memberCodes);
    }

    /**
     * Ke hoach tuan cho mot bo (level, muc tieu, so buoi/tuan, so phut uoc tinh).
     *
     * <p>So phut uoc tinh la muc member da chon o khao sat ("How long is each training
     * session?") — dung de chon DUNG template trong cung cap do + muc tieu.</p>
     */
    @Transactional(readOnly = true)
    public PlanResponse plan(String level, String goal, int daysPerWeek, int estimatedMinutes,
                              List<String> memberCodes) {
        DailyPlanTemplate template = pickTemplate(level, goal, daysPerWeek, estimatedMinutes);
        if (template == null) {
            return null;
        }
        WeeklyRhythmRule rule = pickRule(level, goal, daysPerWeek);
        return build(template, rule, daysPerWeek, memberCodes, estimatedMinutes);
    }

    /**
     * Template active phu hop voi bo (level, muc tieu, so buoi/tuan).
     *
     * <p>Uu tien template co dung so buoi/tuan; khong co thi lay template cung
     * level + muc tieu co so buoi gan nhat. Cung level + muc tieu + so buoi thi lay
     * template cap nhat moi nhat.</p>
     */
    @Transactional(readOnly = true)
    public DailyPlanTemplate pickTemplate(String level, String goal, int daysPerWeek) {
        return pickTemplate(level, goal, daysPerWeek, 0);
    }

    /**
     * Template active phu hop voi bo (level, muc tieu, so buoi/tuan, so phut uoc tinh).
     *
     * <p>Uu tien theo thu tu: dung ca so buoi/tuan VA dung so phut; chi dung so buoi
     * (va phut gan nhat); roi den so buoi gan nhat nhat.</p>
     *
     * @param estimatedMinutes so phut uoc tinh member da chon (0 = chua chon)
     */
    @Transactional(readOnly = true)
    public DailyPlanTemplate pickTemplate(String level, String goal, int daysPerWeek, int estimatedMinutes) {
        if (level == null || level.isBlank()) {
            return null;
        }
        String wantedGoal = normaliseGoal(goal);
        List<DailyPlanTemplate> forLevel = templates.findAll().stream()
                .filter(DailyPlanTemplate::isActive)
                .filter(item -> level.trim().equalsIgnoreCase(item.getLevel()))
                .filter(item -> wantedGoal.equals(normaliseGoal(item.getGoal())))
                .toList();
        if (forLevel.isEmpty()) {
            return null;
        }
        List<DailyPlanTemplate> sameDays = daysPerWeek > 0
                ? forLevel.stream().filter(item -> item.getDaysPerWeek() == daysPerWeek).toList()
                : List.of();
        // Không có template đúng số buổi/tuần -> lấy template cùng cap độ + mục tiêu
        // có số buổi GẦN NHẤT, nhưng SỐ BUỔI vẫn do survey quyết định (xem build()).
        if (sameDays.isEmpty()) {
            return forLevel.stream()
                    .min(Comparator.comparingInt((DailyPlanTemplate item) ->
                                    daysPerWeek <= 0 ? 0 : Math.abs(item.getDaysPerWeek() - daysPerWeek))
                            .thenComparing(mostRecent()))
                    .orElse(null);
        }
        if (estimatedMinutes > 0) {
            DailyPlanTemplate exactMinutes = sameDays.stream()
                    .filter(item -> item.getEstimatedMinutesPerSession() == estimatedMinutes)
                    .min(mostRecent())
                    .orElse(null);
            if (exactMinutes != null) {
                return exactMinutes;
            }
            // Chua co template dung so phut -> lay template gan nhat trong cung bo.
            return sameDays.stream()
                    .min(Comparator.comparingInt((DailyPlanTemplate item) ->
                                    Math.abs(item.getEstimatedMinutesPerSession() - estimatedMinutes))
                            .thenComparing(mostRecent()))
                    .orElse(null);
        }
        // Member chưa chọn số phút -> lấy template mới nhất trong cùng số buổi/tuần.
        // Không ép 30 phút: thời lượng phải theo template / câu trả lời survey.
        return sameDays.stream().min(mostRecent()).orElse(null);
    }

    /** Rule active cho bo (level, muc tieu, so buoi/tuan); null khi chua co. */
    @Transactional(readOnly = true)
    public WeeklyRhythmRule pickRule(String level, String goal, int daysPerWeek) {
        if (level == null || level.isBlank()) {
            return null;
        }
        String wantedGoal = normaliseGoal(goal);
        return rules.findFirstByLevelIgnoreCaseAndGoalAndDaysPerWeekAndActiveTrue(
                        level.trim(), wantedGoal, daysPerWeek)
                .orElse(null);
    }

    /**
     * Do ke hoach tuan tu template + rule.
     *
     * @param template template da chon
     * @param rule     rule nhip tuan (null = chia deu mac dinh)
     */
    public PlanResponse build(DailyPlanTemplate template, WeeklyRhythmRule rule) {
        return build(template, rule, 0, List.of(), 0);
    }

    /**
     * Do ke hoach tuan tu template + rule, co dieu chinh theo dung cu member.
     *
     * @param daysPerWeek so buoi/tuan member chon o survey (0 = theo template)
     * @param memberCodes ma dung cu member dang co
     */
    public PlanResponse build(DailyPlanTemplate template, WeeklyRhythmRule rule,
                              int daysPerWeek, List<String> memberCodes) {
        return build(template, rule, daysPerWeek, memberCodes, 0);
    }

    /**
     * Do ke hoach tuan tu template + rule, co dieu chinh theo dung cu member va
     * gan dung so phut member da chon (thay vi suy tu thoi luong workout).
     */
    public PlanResponse build(DailyPlanTemplate template, WeeklyRhythmRule rule,
                              int daysPerWeek, List<String> memberCodes, int requestedMinutes) {
        if (template == null) {
            return null;
        }
        Map<String, WorkoutEntry> variants = compliance.resolveCompliantVariants(
                template.getDays().stream()
                        .filter(java.util.Objects::nonNull)
                        .map(DailyPlanDay::getWorkout)
                        .filter(java.util.Objects::nonNull)
                        .toList(),
                template, memberCodes, null);
        List<DailyPlanDay> days = template.getDays().stream()
                .filter(day -> day.getWorkout() != null)
                .sorted(Comparator.comparingInt(DailyPlanDay::getDayNumber))
                .toList();
        if (days.isEmpty()) {
            return null;
        }

        // Nhịp tuần: danh sách buổi là các ngày thật của template (không lặp để
        // tránh trùng bài), nhưng THỨ trong tuần được trải theo đúng số buổi/tuần
        // member chọn ở survey (daysPerWeek) và rule nhịp tuần tương ứng.
        int perWeek = daysPerWeek > 0
                ? daysPerWeek
                : (template.getDaysPerWeek() > 0 ? template.getDaysPerWeek() : days.size());
        List<DayOfWeek> weekdays = weekdaysFor(days.size(), perWeek, rule);
        List<PlanDayItem> rhythm = new ArrayList<>();
        for (int index = 0; index < days.size(); index++) {
            WorkoutEntry base = days.get(index).getWorkout();
            WorkoutEntry workout = variants.get(base.getCode());
            if (workout == null) {
                continue;
            }
            List<PlanExerciseItem> exercises = exercises(workout, memberCodes);
            if (exercises.isEmpty()) {
                // Member thiếu dụng cụ cho MỌI bài của buổi này và không có bài
                // thay thế -> không gợi ý buổi đó (không hiện buổi rỗng).
                continue;
            }
            DayOfWeek day = weekdays.get(Math.min(index, weekdays.size() - 1));
            rhythm.add(new PlanDayItem(
                    WeeklyRhythm.WEEKDAY_CODES[day.getValue() - 1],
                    workout.getName(),
                    workout.getNameVi(),
                    exercises));
        }

        int weeks = rule == null || rule.getPlanDurationWeeks() <= 0
                ? DEFAULT_WEEKS : rule.getPlanDurationWeeks();
        // Nguon duy nhat cho chip "phut/buoi" la so phut member da chon o survey/profile.
        // Thoi luong cua tung workout chi de hien chi tiet buoi tap, khong duoc phep
        // ghi de cau tra loi cua member (truoc day 15 phut nhung chip hien 30).
        int minutes = requestedMinutes > 0
                ? requestedMinutes
                : (template.getEstimatedMinutesPerSession() > 0
                        ? template.getEstimatedMinutesPerSession()
                        : (rule == null || rule.getMinutesPerSession() <= 0
                                ? DEFAULT_MINUTES : rule.getMinutesPerSession()));

        return new PlanResponse(
                template.getName(),
                template.getDescription(),
                template.getNameVi(),
                template.getDescriptionVi(),
                // Note do client dịch: backend không có hạ tầng i18n nên không
                // ghép câu tiếng Anh ở đây nữa (xem `suggestionNote` ở client).
                null,
                weeks,
                perWeek,
                minutes,
                rhythm);
    }

    /**
     * Cac thu trong tuan cho cac buoi tap.
     *
     * <p>Co rule thi lay theo mask cua rule (thu tu tu nhien). Khong co rule thi
     * chia deu: buoi thu i rơi vao thu {@code index * 7 / soBuoi}.</p>
     */
    public List<DayOfWeek> weekdaysFor(int sessionCount, int daysPerWeek, WeeklyRhythmRule rule) {
        List<DayOfWeek> weekdays = new ArrayList<>();
        if (rule != null && rule.getWeekdayMask() != 0) {
            weekdays.addAll(WeeklyRhythm.daysOf(rule.getWeekdayMask()));
        }
        if (weekdays.isEmpty()) {
            // Mac dinh: chia deu cac thu trong tuan.
            int total = Math.max(daysPerWeek > 0 ? daysPerWeek : sessionCount, 1);
            for (int index = 0; index < total; index++) {
                int slot = Math.min(index * 7 / total, 6);
                weekdays.add(DayOfWeek.of(slot + 1));
            }
        }
        return weekdays;
    }

    /**
     * Bai tap cua buoi tap: ten bai + so hiep/so giay de member thay ngay trong nhip tuan.
     *
     * <p>Bai duoc dieu chinh theo dung cu member dang co: bai can dung cu ma member
     * thieu se duoc thay bang bai tuong duong (neu tim duoc), hoac giu nguyen kem
     * co "can dung cu" de member tu chon bai khac trong cay progression.</p>
     */
    private List<PlanExerciseItem> exercises(WorkoutEntry workout, List<String> memberCodes) {
        // Bắt buộc phù hợp dụng cụ: kế hoạch gợi ý chỉ chứa bài member tập được.
        AdaptationResult adaptation = adapter.adapt(workout, memberCodes, null, true);
        // Adapter co the tra null (vidu khi bi stub lai trong test) -> coi nhu
        // khong co dieu chinh nao, dung dung ban goc.
        Map<String, AdaptedExercise> adaptedByCode = adaptation == null
                ? Map.of()
                : adaptation.details();
        Set<String> dropped = adaptation == null ? Set.of() : adaptation.dropped();
        List<PlanExerciseItem> items = new ArrayList<>();
        for (WorkoutExerciseItem item : workout.getExercises()) {
            if (item.getExercise() == null) {
                continue;
            }
            String originalCode = item.getExercise().getCode();
            // Thiếu dụng cụ và không có bài thay thế -> không gợi ý bài này.
            if (dropped.contains(originalCode)) {
                continue;
            }
            AdaptedExercise detail = adaptedByCode.get(originalCode);
            Exercise shown = item.getExercise();
            if (detail != null && detail.adapted()) {
                Exercise replacement = exercises.findByCode(detail.exerciseCode()).orElse(null);
                if (replacement != null) {
                    shown = replacement;
                }
            }
            // Cổng cuối: bài hiển thị sau adapt vẫn phải thỏa mãn dụng cụ member.
            if (!compliance.exerciseAllowed(shown, memberCodes)) {
                continue;
            }
            items.add(new PlanExerciseItem(
                    shown.getName(),
                    shown.getNameVi(),
                    detail(item),
                    EquipmentCodes.normalise(shown.getEquipment()),
                    detail == null ? null : detail.requiredEquipment(),
                    detail != null && detail.adapted(),
                    detail != null && detail.equipmentMissing()));
        }
        return items;
    }

    private static String detail(WorkoutExerciseItem item) {        int sets = item.getSets() > 0 ? item.getSets() : 1;
        String amount;
        if (item.getDurationSeconds() != null && item.getDurationSeconds() > 0) {
            amount = sets + " × " + item.getDurationSeconds() + "s";
        } else if (item.getReps() != null && item.getReps() > 0) {
            amount = sets + " × " + item.getReps() + " reps";
        } else {
            amount = sets + " set" + (sets == 1 ? "" : "s");
        }
        if (item.getRestSeconds() > 0) {
            amount = amount + " · rest " + item.getRestSeconds() + "s";
        }
        return amount;
    }

    /** Template khong khai bao muc tieu -> mac dinh {@code HEALTH}. */
    public static String normaliseGoal(String goal) {
        if (goal == null || goal.isBlank()) {
            return DEFAULT_GOAL;
        }
        String value = goal.trim().toUpperCase(Locale.ROOT);
        return "SKILLS".equals(value) ? "SKILLS" : DEFAULT_GOAL;
    }

    /** Cung level + muc tieu + so buoi -> lay plan cap nhat moi nhat. */
    private static Comparator<DailyPlanTemplate> mostRecent() {
        return Comparator.comparing(DailyPlanTemplate::getUpdatedAt,
                        Comparator.nullsFirst(Comparator.naturalOrder()))
                .thenComparing(DailyPlanTemplate::getId)
                .reversed();
    }
}
