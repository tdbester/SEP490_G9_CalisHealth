package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentDtos.AdaptedExercise;
import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.dtos.MemberScheduleDtos.AvailableWorkoutResponse;
import com.calishealth.dtos.MemberScheduleDtos.ExerciseOptionResponse;
import com.calishealth.dtos.MemberScheduleDtos.MemberScheduleResponse;
import com.calishealth.dtos.MemberScheduleDtos.PlanDayResponse;
import com.calishealth.dtos.MemberScheduleDtos.PlanInfoResponse;
import com.calishealth.dtos.MemberScheduleDtos.SaveScheduleRequest;
import com.calishealth.dtos.MemberScheduleDtos.SaveWeekRequest;
import com.calishealth.dtos.MemberScheduleDtos.ScheduleEntryRequest;
import com.calishealth.dtos.MemberScheduleDtos.ScheduleEntryResponse;
import com.calishealth.dtos.MemberScheduleDtos.SuggestedDayResponse;
import com.calishealth.dtos.MemberScheduleDtos.SuggestedWeekResponse;
import com.calishealth.dtos.MemberScheduleDtos.SwapExerciseRequest;
import com.calishealth.dtos.MemberScheduleDtos.TodayExerciseResponse;
import com.calishealth.dtos.MemberScheduleDtos.TodayWorkoutResponse;
import com.calishealth.dtos.MemberScheduleDtos.WeekRuleResponse;
import com.calishealth.dtos.MemberScheduleDtos.WorkoutExerciseDetailResponse;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.Exercise;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSchedule;
import com.calishealth.models.MemberScheduleEntry;
import com.calishealth.models.SurveySession;
import com.calishealth.models.User;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberScheduleRepository;
import com.calishealth.repository.SurveySessionRepository;
import com.calishealth.repository.TodayTrainingRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import com.calishealth.service.survey.SurveyJson;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Member tự xếp lịch tập theo tháng: kéo các workout (lấy từ Daily Training Plan
 * Template do Content Manager tạo) vào từng ngày cụ thể trên lịch tháng, rồi lưu.
 * Mỗi member có đúng một lịch cho mỗi tháng.
 */
@Service
@RequiredArgsConstructor
@lombok.extern.slf4j.Slf4j
public class MemberScheduleService {
    private static final String CATEGORY_HEALTH = "HEALTH";
    private static final String CATEGORY_SKILL = "SKILL";

    private static final Set<String> ALLOWED_STATUS = Set.of("PENDING", "COMPLETED", "SKIPPED");

    /** Mã khảo sát onboarding — mốc bắt đầu kế hoạch tập của member. */
    private static final String ONBOARDING_SURVEY_CODE = "CALISHEALTH_ONBOARDING";

    /** Mã thứ trong tuần, thứ hai trước — cùng quy ước với backend (`RecommendedPlanService`). */
    private static final String[] WEEKDAY_CODES = {"MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"};

    /**
     * Cùng level + cùng số buổi/tuần thì lấy plan cập nhật gần nhất.
     *
     * <p>Template không còn phân biệt "tháng training" nữa (mỗi level + số buổi/tuần
     * chỉ nên có 1 plan active), nên không thể sắp theo tháng như trước.</p>
     */
    private static final Comparator<DailyPlanTemplate> MOST_RECENT_TEMPLATE =
            Comparator.comparing(DailyPlanTemplate::getUpdatedAt,
                            Comparator.nullsFirst(Comparator.naturalOrder()))
                    .thenComparing(DailyPlanTemplate::getId)
                    .reversed();

    /** Giây ước lượng cho 1 rep khi bài tập tính theo số lần. */
    private static final int SECONDS_PER_REP = 3;
    /** Thời lượng mặc định cho 1 hiệp khi bài tập không khai báo gì. */
    private static final int DEFAULT_SET_SECONDS = 30;

    private final MemberScheduleRepository schedules;
    private final WorkoutRepository workouts;
    private final DailyPlanTemplateRepository templates;
    private final MemberProfileRepository profiles;
    private final UserRepository users;
    private final ExerciseRepository exercises;
    private final WorkoutRegressionService regressions;
    private final WeeklySchedulePlanner planner;
    private final MemberPlanSettingsService planSettings;
    private final EquipmentAdapterService equipmentAdapter;
    /** Mốc bắt đầu kế hoạch = ngày hoàn thành khảo sát gần nhất. */
    private final SurveySessionRepository surveySessions;
    /** Chọn variant theo slot/level/goal/minutes/dụng cụ cho luồng member. */
    private final WorkoutVariantResolver variantResolver;
    /** Cổng kiểm duyệt duy nhất cho quy tắc dụng cụ của Daily Training Plan. */
    private final DailyPlanComplianceService compliance;
    /** Chứng cứ tập luyện thực tế trong workout_sessions (khoá lịch hôm nay). */
    private final TodayTrainingRepository todayTraining;

    // ------------------------------------------------------------------ workouts

    /**
     * Card workout ở sidebar trái: CHỈ các workout nằm trong Daily Training
     * Plan Template do Content Manager dựng cho đúng level + mục tiêu + số buổi
     * + số phút của member. Không lấy từ library và không có fallback.
     */
    @Transactional(readOnly = true)
    public List<AvailableWorkoutResponse> availableWorkouts(String email) {
        User user = loadUser(email);
        List<String> allowed = planInfo(email)
                .map(info -> info.days().stream()
                        .map(PlanDayResponse::workoutCode)
                        .filter(java.util.Objects::nonNull)
                        .toList())
                .orElse(List.of());
        if (allowed.isEmpty()) {
            return List.of();
        }
        int minutes = displayMinutes(user);
        String goal = displayGoal(user);
        Set<String> allowedSet = new java.util.HashSet<>(allowed);
        List<String> owned = memberEquipment(user);
        return schedulableWorkouts().stream()
                .filter(workout -> allowedSet.contains(workout.getCode()))
                .filter(workout -> workoutUsableWithEquipment(workout, owned, user.getId()))
                .map(workout -> toWorkoutCard(workout, minutes, goal))
                .sorted(Comparator.comparing(AvailableWorkoutResponse::category)
                        .thenComparing(AvailableWorkoutResponse::level)
                        .thenComparing(AvailableWorkoutResponse::name))
                .toList();
    }

    /**
     * Thẻ "Plan info" của màn Review: template đang active khớp level và số
     * buổi/tuần của member.
     *
     * <p>Số buổi/tuần lấy từ {@code member_profiles.days_per_week} — member tự
     * chọn ở profile/onboarding. Template được chọn theo (level, daysPerWeek);
     * nếu không có template nào khớp chính xác thì lấy template của level đó có
     * số buổi gần nhất (giống cách {@code RecommendedPlanService} chọn).</p>
     *
     * <p>Trả rỗng khi member chưa có template phù hợp để FE tự ẩn thẻ này.</p>
     */
    @Transactional(readOnly = true)
    public Optional<PlanInfoResponse> planInfo(String email) {
        User user = loadUser(email);
        Optional<String> memberLevel = memberLevel(user);
        Optional<String> memberGoal = memberGoal(user);
        // Dùng số buổi MỚI NHẤT member nhập (declared) để "Your training plan" khớp
        // với "RECOMMENDED PLAN" ở /schedule/suggestion (planPreview cũng dùng
        // declared). Trước đây lấy số buổi đang áp dụng (có thể chờ sang tuần
        // sau) nên 2 màn hiện 3 day/week vs 2 day/week.
        int desiredDays = declaredDaysPerWeek(user);
        DailyPlanTemplate template = planner.pickTemplate(
                memberLevel.orElse(null),
                memberGoal.orElse(WeeklySchedulePlanner.DEFAULT_GOAL),
                desiredDays,
                memberMinutesPerSession(user));
        if (template == null) {
            return Optional.empty();
        }
        // Vòng đời kế hoạch: nhịp tuần được Content Manager khai số tuần áp dụng
        // (planDurationWeeks). Mốc bắt đầu là ngày hoàn thành khảo sát gần nhất;
        // quá số tuần đó thì nhắc member làm lại khảo sát để chọn kế hoạch mới.
        com.calishealth.models.WeeklyRhythmRule rhythm = planner.pickRule(
                memberLevel.orElse(null),
                memberGoal.orElse(WeeklySchedulePlanner.DEFAULT_GOAL),
                desiredDays);
        int durationWeeks = rhythm == null ? 0 : rhythm.getPlanDurationWeeks();
        LocalDate planStartedOn = latestSurveyCompletion(user).orElse(null);
        boolean planExpired = planStartedOn != null
                && durationWeeks > 0
                && !WeeklyRhythm.today().isBefore(planStartedOn.plusWeeks(durationWeeks));
        List<PlanDayResponse> days = templateDays(user, template);
        return Optional.of(new PlanInfoResponse(
                template.getCode(),
                template.getName(),
                template.getNameVi(),
                template.getLevel(),
                // Số buổi/tuần hiển thị = số buổi member chọn ở survey (như
                // survey/result), không lấy mặc định từ template.
                desiredDays > 0 ? desiredDays : template.getDaysPerWeek(),
                WeeklyRhythm.today().getYear(),
                days,
                planStartedOn,
                durationWeeks,
                planExpired));
    }

    /**
     * Ngày hoàn thành khảo sát onboarding gần nhất của member.
     *
     * <p>Đây là mốc bắt đầu kế hoạch tập, dùng để biết đã hết số tuần áp dụng của
     * nhịp tuần hay chưa. Bỏ qua phiên SKIPPED vì member bỏ qua khảo sát thì
     * không có kế hoạch nào được lập từ đó.</p>
     */
    private Optional<LocalDate> latestSurveyCompletion(User user) {
        return surveySessions.findByUserAndSurveyCode(user.getId(), ONBOARDING_SURVEY_CODE).stream()
                .filter(session -> session.getStatus() == SurveySession.Status.COMPLETED)
                .map(SurveySession::getCompletedAt)
                .filter(java.util.Objects::nonNull)
                .max(Comparator.naturalOrder())
                .map(LocalDateTime::toLocalDate);
    }

    /**
     * Ke hoach tuan DONG cho member — nguon cho man "Goi y xay dung lich tap".
     *
     * <p>Ke hoach duoc suy ra tu ho so (level, muc tieu, so buoi/tuan DANG ap dung)
     * + template + nhip tuan cua Content Manager. Khong con la anh chup luc lam
     * khao sat, nen khi member doi ho so hoac admin sua ke hoach thi man nay doi
     * theo ngay.</p>
     */
    @Transactional(readOnly = true)
    public Optional<com.calishealth.dtos.SurveyDtos.PlanResponse> planPreview(String email) {
        User user = loadUser(email);
        applyPendingIfDue(user);
        Optional<String> level = memberLevel(user);
        if (level.isEmpty()) {
            return Optional.empty();
        }
        String goal = memberGoal(user).orElse(WeeklySchedulePlanner.DEFAULT_GOAL);
        // Lịch/templatetuần hiện tại dùng số buổi ĐANG áp dụng, giống màn lịch.
        // Số vừa khai chỉ áp dụng ngay khi hôm nay là thứ 2 (đã được
        // MemberPlanSettingsService cập nhật effective).
        int days = memberDaysPerWeek(user);
        int minutes = memberMinutesPerSession(user);
        com.calishealth.dtos.SurveyDtos.PlanResponse plan =
                planner.plan(level.get(), goal, days, minutes, memberEquipment(user));
        return Optional.ofNullable(plan);
    }

    /** Template không khai báo mục tiêu được coi như mặc định {@code HEALTH}. */
    private static String normaliseGoal(String goal) {
        return goal == null || goal.isBlank() ? "HEALTH" : goal.trim().toUpperCase(Locale.ROOT);
    }

    /**
     * Ưu tiên template có đúng số buổi/tuần member đăng ký; khi không có thì
     * lấy template gần nhất. Cùng (level, số buổi) thì lấy plan cập nhật mới nhất.
     */
    private Comparator<DailyPlanTemplate> templateComparator(int desiredDays) {
        return Comparator
                .comparingInt((DailyPlanTemplate item) ->
                        Math.abs(item.getDaysPerWeek() - desiredDays))
                .thenComparing(MOST_RECENT_TEMPLATE);
    }

    /**
     * Các ngày tập của template, sắp theo Day 1..N.
     *
     * <p>Đây là phần Content Manager dựng và member "nhận" trong lịch của
     * mình: màn "Workout schedule" xếp sẵn các workout này vào đúng thứ tự
     * ngày tập, thay vì để member tự kéo thủ công từ sidebar.</p>
     *
     * <p>Trả đúng các ngày có workout của template, sắp theo Day 1..N. Số
     * buổi/tuần hiển thị bên cạnh lấy từ câu trả lời survey (xem
     * {@code planInfo}), không lặp ngày ở đây vì mỗi ngày là một workout riêng.</p>
     */
    private List<PlanDayResponse> templateDays(DailyPlanTemplate template) {
        return templateDays(template, List.of(), null);
    }

    /**
     * Các ngày tập của template kèm số bài không tập được với dụng cụ member có.
     *
     * <p>Việc điều chỉnh bài theo dụng cụ do {@link EquipmentAdapterService} quyết
     * định (thay được thì thay, không thì gắn cờ). Ở đây chỉ đếm phần không thay
     * được để màn lịch báo trước cho member.</p>
     *
     * @param template    template đang áp dụng
     * @param owned       mã dụng cụ member đang có
     * @param memberId    id member (để lọc bài đã mở khoá); null = không lọc
     */
    private List<PlanDayResponse> templateDays(DailyPlanTemplate template, List<String> owned,
                                               Long memberId) {
        return template.getDays().stream()
                .filter(day -> day.getWorkout() != null)
                .sorted(Comparator.comparingInt(DailyPlanDay::getDayNumber))
                .map(day -> new PlanDayResponse(
                        day.getDayNumber(),
                        day.getWorkout().getCode(),
                        day.getWorkout().getName(),
                        day.getWorkout().getNameVi(),
                        missingEquipmentCount(day.getWorkout(), owned, memberId)))
                .toList();
    }

    /** Số bài trong buổi không thay thế được vì member thiếu dụng cụ. */
    private int missingEquipmentCount(WorkoutEntry workout, List<String> owned, Long memberId) {
        AdaptationResult adaptation = equipmentAdapter.adapt(workout, owned, memberId);
        if (adaptation == null || adaptation.details() == null) {
            return 0;
        }
        return (int) adaptation.details().values().stream()
                .filter(AdaptedExercise::equipmentMissing)
                .count();
    }

    /**
     * Template days đã lọc theo dụng cụ member đang có. Đây là nguồn duy nhất
     * cho sidebar, suggestion và validate lưu, nên đổi dụng cụ trong profile
     * lập tức làm các workout không còn phù hợp biến mất khỏi kế hoạch.
     */
    private List<PlanDayResponse> templateDays(User user, DailyPlanTemplate template) {
        // Nguồn chân lý duy nhất: variant + strict adaptation, KHÔNG trả workout có bài cấm.
        List<String> owned = memberEquipment(user);
        Map<String, WorkoutEntry> byCode = workouts.findAll().stream()
                .filter(java.util.Objects::nonNull)
                .filter(workout -> workout.getCode() != null)
                .collect(Collectors.toMap(
                        WorkoutEntry::getCode, workout -> workout, (a, b) -> a, LinkedHashMap::new));
        List<WorkoutEntry> baseWorkouts = template.getDays().stream()
                .map(DailyPlanDay::getWorkout)
                .filter(java.util.Objects::nonNull)
                .toList();
        Map<String, WorkoutEntry> variants =
                compliance.resolveCompliantVariants(baseWorkouts, template, owned, user.getId());
        List<PlanDayResponse> result = new ArrayList<>();
        for (PlanDayResponse day : templateDays(template)) {
            WorkoutEntry base = byCode.getOrDefault(day.workoutCode(),
                    template.getDays().stream()
                            .filter(d -> day.workoutCode().equals(d.getWorkout() != null ? d.getWorkout().getCode() : null))
                            .map(DailyPlanDay::getWorkout)
                            .findFirst().orElse(null));
            WorkoutEntry resolved = variants.get(day.workoutCode());
            if (resolved == null) {
                // Không có phương án nào sạch dụng cụ -> bỏ ngày này khỏi kế hoạch.
                continue;
            }
            result.add(new PlanDayResponse(
                    day.dayNumber(),
                    resolved.getCode(),
                    resolved.getName(),
                    resolved.getNameVi(),
                    missingEquipmentCount(resolved, owned, user.getId())));
        }
        return List.copyOf(result);
    }

    /** Workout chỉ dùng được khi mọi bài đều thỏa mãn dụng cụ member (dropped rỗng). */
    private boolean workoutUsableWithEquipment(WorkoutEntry workout, List<String> owned, Long memberId) {
        return compliance.isSystemCompliant(workout, owned, memberId);
    }
    // ------------------------------------------------------------------ schedule

    /**
     * Ràng buộc tuần hiện tại: chỉ được xếp trong tuần này, tối đa
     * {@code daysPerWeek} ngày tập, mỗi workout chỉ một lần.
     *
     * Tuần có thể trải qua hai tháng (ví dụ 30/11 – 06/12) nên lịch được gộp
     * từ cả lịch tháng trước và lịch tháng hiện tại.
     */
    @Transactional
    public WeekRuleResponse weekRule(String email) {
        User user = loadUser(email);
        // Thay đổi số buổi/tuần chờ tuần mới đã đến hạn -> áp dụng trước khi
        // tính hạn mức tuần, để member luôn thấy giá trị đúng.
        applyPendingIfDue(user);
        LocalDate today = WeeklyRhythm.today();
        LocalDate weekStart = WeeklyRhythm.weekStart(today);
        LocalDate weekEnd = WeeklyRhythm.weekEnd(today);
        // Dọn buổi hệ thống bị gắn nhầm vào tuần chưa tới (lỗi cũ của job thứ 2)
        // ngay khi member mở lịch, không đợi thứ 2 sau mới chạy lại.
        removeSystemEntriesAfter(user, weekEnd);
        // Bài của kế hoạch CŨ còn nằm trong tuần hiện tại (SYSTEM đã bị thay
        // thành SYSTEM_OPTIONAL, hoặc SYSTEM chưa kịp đổi nhãn) phải biến mất
        // khỏi khung lịch. Bài member tự xếp và bài đã tập giữ nguyên.
        removeStaleCurrentWeekSystemEntries(user, weekStart, weekEnd);

        int maxDays = maxDaysPerWeek(user);
        List<String> owned = memberEquipment(user);
        List<MemberScheduleEntry> weekEntries = weekEntries(user, weekStart, weekEnd);
        Set<String> planCodes = currentPlanCodes(email);
        // Buổi "optional" là bài cũ giữ lại để member chọn tập thêm, và buổi của
        // ngày đã qua không còn thuộc kế hoạch hiện tại là lịch sử của kế hoạch
        // trước — cả hai không tính vào hạn mức ngày/tuần.
        List<MemberScheduleEntry> countedEntries = weekEntries.stream()
                .filter(entry -> !isOptionalSystem(entry))
                .filter(entry -> !isLegacyPastEntry(entry, today, planCodes))
                .toList();

        int usedDays = (int) countedEntries.stream()
                .map(MemberScheduleEntry::getScheduleDate)
                .distinct()
                .count();

        return new WeekRuleResponse(
                weekStart,
                weekEnd,
                maxDays,
                usedDays,
                countedEntries.size(),
                usedDays >= maxDays,
                weekEntries.stream().map(entry -> toEntryResponse(entry, displayMinutes(user), owned)).toList(),
                pendingChange(user),
                effectiveFrom(user),
                todayTrainingCompleted(user, today));
    }

    /**
     * Member đã tập xong phần của ngày {@code date} chưa?
     *
     * <p>Ưu tiên chứng cứ thực tế trong {@code workout_sessions} (mọi bài tập
     * hoàn thành đều chèn dòng COMPLETED ở đây), bổ sung thêm trạng thái
     * {@code COMPLETED} trên chính entry lịch nếu có (API đánh dấu ngày).</p>
     */
    private boolean todayTrainingCompleted(User user, LocalDate date) {
        if (user == null || date == null) return false;
        return profiles.findByUserId(user.getId())
                .map(profile -> todayTraining.hasCompletedSessionOn(profile.getId(), date))
                .orElse(false)
                || schedules.findByUserIdAndPlanMonth(user.getId(), firstOfMonth(date))
                        .map(schedule -> schedule.getEntries().stream()
                                .anyMatch(entry -> date.equals(entry.getScheduleDate())
                                        && "COMPLETED".equalsIgnoreCase(entry.getStatus())))
                        .orElse(false);
    }

    /**
     * Mã workout của kế hoạch HIỆN TẠI (template đang áp dụng cho member).
     *
     * <p>Dùng để phân biệt buổi của kế hoạch mới với buổi còn sót của kế hoạch
     * trước khi member cập nhật hồ sơ. Rỗng khi member chưa có kế hoạch.</p>
     */
    private Set<String> currentPlanCodes(String email) {
        return planInfo(email)
                .map(info -> info.days().stream()
                        .map(PlanDayResponse::workoutCode)
                        .filter(java.util.Objects::nonNull)
                        .collect(Collectors.toCollection(LinkedHashSet::new)))
                .orElseGet(LinkedHashSet::new);
    }

    /**
     * Buổi của ngày ĐÃ TRÔI QUA nhưng không còn thuộc kế hoạch hiện tại.
     *
     * <p>Đây là lịch sử của kế hoạch trước khi member cập nhật hồ sơ: member vẫn
     * xem được nhưng nó KHÔNG chiếm chỗ trong hạn mức ngày/tuần của kế hoạch
     * mới. Buổi quá khứ khớp kế hoạch hiện tại vẫn được tính để member không
     * xếp trùng buổi đã tập.</p>
     */
    private static boolean isLegacyPastEntry(
            MemberScheduleEntry entry, LocalDate today, Set<String> planCodes) {
        if (entry == null || entry.getScheduleDate() == null || entry.getWorkout() == null
                || entry.getWorkout().getCode() == null) {
            return false;
        }
        if (!entry.getScheduleDate().isBefore(today)) {
            return false;
        }
        // Không có kế hoạch để đối chiếu -> coi mọi buổi quá khứ là hợp lệ.
        return !planCodes.isEmpty() && !planCodes.contains(baseWorkoutCode(entry.getWorkout().getCode()));
    }

    /**
     * Mã gốc của workout: bỏ hậu tố dụng cụ ({@code -BW}, {@code -DB},
     * {@code -BAR}, {@code -DIP}).
     *
     * <p>Lịch đã lưu có thể là bài gốc còn kế hoạch hiện tại là variant (hoặc
     * ngược lại) của cùng một buổi, nên khi đối chiếu phải so theo mã gốc.</p>
     */
    private static String baseWorkoutCode(String code) {
        return code == null ? null : code.trim().replaceFirst("-(BW|DB|BAR|DIP)$", "");
    }

    /**
     * Buổi do kế hoạch CŨ sinh ra, đã bị kế hoạch mới thay thế nhưng vẫn giữ
     * trong lịch để member có thể tập nếu muốn ("nửa mới nửa cũ").
     */
    private static boolean isOptionalSystem(MemberScheduleEntry entry) {
        return "SYSTEM_OPTIONAL".equalsIgnoreCase(entry.getSource());
    }

    /**
     * Xoá các buổi {@code SYSTEM} còn {@code PENDING} nằm SAU {@code lastKeptDate}.
     *
     * <p>Job thứ 2 từng dùng {@code nextMonday(today)} kể cả khi hôm nay là thứ 2
     * nên ghi buổi tập vào tuần chưa tới. Buổi {@code MANUAL} (member tự xếp) và
     * buổi đã tập xong là dữ liệu thật -> giữ nguyên.</p>
     */
    private void removeSystemEntriesAfter(User user, LocalDate lastKeptDate) {
        // Duyệt TOÀN BỘ lịch của member: buổi của tuần sau có thể nằm ở tháng sau.
        for (MemberSchedule schedule : schedules.findByUserIdOrderByPlanMonthDesc(user.getId())) {
            List<MemberScheduleEntry> stale = schedule.getEntries().stream()
                    .filter(entry -> entry.getScheduleDate() != null
                            && entry.getScheduleDate().isAfter(lastKeptDate))
                    .filter(entry -> "SYSTEM".equalsIgnoreCase(entry.getSource()))
                    .filter(entry -> !"COMPLETED".equalsIgnoreCase(entry.getStatus())
                            && !"SKIPPED".equalsIgnoreCase(entry.getStatus()))
                    .toList();
            if (stale.isEmpty()) {
                continue;
            }
            stale.forEach(entry -> entry.setSource("SYSTEM_OPTIONAL"));
            schedules.save(schedule);
            log.info("Marked {} system workout(s) after current week as optional for member {}",
                    stale.size(), user.getId());
        }
    }

    /**
     * Xoá buổi hệ thống của kế hoạch CŨ trong tuần hiện tại.
     *
     * <p>Chỉ xoá {@code PENDING} có mã workout không còn nằm trong template đang
     * áp dụng. {@code MANUAL} và bài đã tập là lịch sử thật, giữ nguyên.</p>
     */
    private void removeStaleCurrentWeekSystemEntries(User user, LocalDate weekStart, LocalDate weekEnd) {
        Set<String> currentCodes = planInfo(user.getEmail())
                .map(info -> info.days().stream()
                        .map(PlanDayResponse::workoutCode)
                        .filter(java.util.Objects::nonNull)
                        .collect(Collectors.toSet()))
                .orElse(Set.of());
        if (currentCodes.isEmpty()) {
            return;
        }
        for (MemberSchedule schedule : schedules.findByUserIdOrderByPlanMonthDesc(user.getId())) {
            List<MemberScheduleEntry> stale = schedule.getEntries().stream()
                    .filter(entry -> entry.getScheduleDate() != null
                            && !entry.getScheduleDate().isBefore(weekStart)
                            && !entry.getScheduleDate().isAfter(weekEnd))
                    .filter(entry -> isOptionalSystem(entry)
                            || "SYSTEM".equalsIgnoreCase(entry.getSource()))
                    .filter(entry -> !"COMPLETED".equalsIgnoreCase(entry.getStatus())
                            && !"SKIPPED".equalsIgnoreCase(entry.getStatus()))
                    .filter(entry -> entry.getWorkout() != null
                            && entry.getWorkout().getCode() != null
                            && !currentCodes.contains(entry.getWorkout().getCode()))
                    .toList();
            if (stale.isEmpty()) {
                continue;
            }
            stale.forEach(entry -> {
                if ("SYSTEM".equalsIgnoreCase(entry.getSource())) {
                    // Workout của kế hoạch cũ/không còn hợp dụng cụ -> giữ làm
                    // lịch sử để member có thể tập thêm, nhưng không còn là
                    // SYSTEM của kế hoạch hiện tại.
                    entry.setSource("SYSTEM_OPTIONAL");
                }
            });
            schedules.save(schedule);
            log.info("Marked {} stale system workout(s) as optional for member {}",
                    stale.size(), user.getId());
        }
    }

    /**
     * Áp dụng thay đổi số buổi/tuần đã chờ nếu đã đến hạn.
     *
     * <p>Cơ chế "lazy apply": mỗi lần đọc lịch đều kiểm tra, nên dù job thứ 2
     * 00:00 có chạy hay không thì dữ liệu vẫn đúng khi member mở app.</p>
     */
    private void applyPendingIfDue(User user) {
        profiles.findByUserId(user.getId()).ifPresent(planSettings::applyPendingIfDue);
    }

    /** Member đang chờ đổi số buổi/tuần cho tuần sau? */
    private boolean pendingChange(User user) {
        return profiles.findByUserId(user.getId())
                .map(profile -> planSettings.hasPendingChange(profile.getId()))
                .orElse(false);
    }

    /** Ngày áp dụng giá trị đang chờ (thứ 2 của tuần tới). */
    private LocalDate effectiveFrom(User user) {
        return profiles.findByUserId(user.getId())
                .map(profile -> planSettings.effectiveFrom(profile.getId()))
                .orElse(null);
    }

    /**
     * Gợi ý xếp lịch cho tuần hiện tại — nguồn dữ liệu cho nút "Xây dựng tự động
     * theo gợi ý" ở màn lịch tập.
     *
     * <p>Các ngày tập đến từ Daily Training Plan Template đang active (cùng
     * nguồn với màn "Gợi ý xây dựng lịch tập"), được trải đều theo nhịp tuần
     * và gắn đúng thứ trong tuần (Thứ 2 trước) — nên bấm nút là ra đúng lịch
     * như bản gợi ý.</p>
     *
     * <p>Mỗi ngày được đánh dấu {@code inPast} (đã trôi qua, không sửa được)
     * và {@code alreadyPlanned} (member đã có buổi tập ở ngày đó). Nút "Xây
     * dựng theo gợi ý" sẽ chỉ điền vào những ngày chưa qua còn trống, bằng
     * những bài gợi ý chưa được đưa vào lịch — phần member đã tự xếp giữ
     * nguyên.</p>
     *
     * <p>Ngày gợi ý rơi vào thứ nào trong tuần thì giữ nguyên thứ đó. Nếu ngày đó
     * đã trôi qua (hoặc đã có buổi tập của member) thì DỒN sang ngày trống gần
     * nhất phía sau trong tuần — để member vẫn nhận đủ N buổi tập như kế hoạch
     * đã được duyệt, và nút "Xây dựng theo gợi ý" vẫn dùng được khi tuần còn
     * đủ ngày trống.</p>
     *
     * <p>Ngày đã trôi qua mà lịch hiện tại lệch với gợi ý được trả về trong
     * {@code mismatchedPastDays} — đây chỉ là cảnh báo nhẹ (phần đó không thể
     * tự động hoá được), KHÔNG khoá nút.</p>
     *
     * <p>Buổi đã có trong lịch ở ngày chưa qua được GIỮ NGUYÊN ngày đó, kể cả
     * khi ngày đó không còn là "ngày gốc" của kế hoạch (trường hợp buổi đã bị
     * dồn từ quá khứ). Nhờ vậy gợi ý ổn định: bấm nút nhiều lần thì ngày tập
     * không bị trượt dần.</p>
     */
    @Transactional(readOnly = true)
    public SuggestedWeekResponse suggestedWeek(String email) {
        return suggestedWeek(email, null);
    }

    /**
     * Gợi ý xếp lịch cho tuần hiện tại, tính trên lịch ĐANG HIỂN THỊ.
     *
     * @param liveEntries lịch tuần member đang thấy (có thể chứa buổi chưa lưu).
     *                    null -> dùng lịch đã lưu trong DB.
     */
    @Transactional(readOnly = true)
    public SuggestedWeekResponse suggestedWeek(String email, List<ScheduleEntryRequest> liveEntries) {
        User user = loadUser(email);
        LocalDate today = WeeklyRhythm.today();
        LocalDate weekStart = WeeklyRhythm.weekStart(today);
        LocalDate weekEnd = WeeklyRhythm.weekEnd(today);

        int minutes = displayMinutes(user);
        Optional<PlanInfoResponse> info = planInfo(email);
        if (info.isEmpty() || info.get().days().isEmpty()) {
            return new SuggestedWeekResponse(List.of(), false, List.of());
        }

        List<PlanDayResponse> planDays = info.get().days();
        Set<String> planCodes = planDays.stream()
                .map(PlanDayResponse::workoutCode)
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Map<String, WorkoutEntry> workoutByCode = workouts.findAll().stream()
                .filter(WorkoutEntry::isActive)
                .collect(Collectors.toMap(
                        WorkoutEntry::getCode, item -> item, (a, b) -> a, LinkedHashMap::new));

        // Lịch hiện tại của member trong tuần: ngày nào đã có buổi tập rồi.
        // Ưu tiên lịch ĐANG HIỂN THỊ do frontend gửi lên (có thể chứa buổi
        // chưa lưu, hoặc rỗng nếu member đã xoá hết) — nếu không thì member
        // vừa xoá một buổi ở màn hình sẽ không được phản ánh, và gợi ý sẽ
        // dồn sang ngày khác so với lịch member đang thấy.
        Map<LocalDate, String> currentWorkout = liveEntries != null
                ? liveWorkoutMap(liveEntries)
                : weekEntries(user, weekStart, weekEnd).stream()
                        // Buổi optional của kế hoạch cũ không chiếm chỗ gợi ý mới.
                        .filter(entry -> !isOptionalSystem(entry))
                        // Buổi cũ của kế hoạch trước ở ngày đã qua cũng không
                        // chiếm chỗ: member đã cập nhật hồ sơ thì kế hoạch mới
                        // được xếp đủ buổi.
                        .filter(entry -> !isLegacyPastEntry(entry, today, planCodes))
                        .collect(Collectors.toMap(
                                MemberScheduleEntry::getScheduleDate,
                                entry -> entry.getWorkout().getCode(),
                                (a, b) -> a,
                                LinkedHashMap::new));

        // Trải các ngày tập trong tuần theo nhịp tuần đã cấu hình (rule của
        // Content Manager), đúng như màn gợi ý hiển thị. Không có rule thì
        // planner chia đều — cùng công thức cũ.
        List<SuggestedDayResponse> days = new ArrayList<>();
        int totalDays = planDays.size();
        // Số buổi/tuần theo câu trả lời survey (không mặc định 3): dùng cho cả
        // nhịp tuần lẫn fallback chia đều, khớp với template ở `planInfo`.
        // Dùng giá trị MỚI NHẤT member nhập (declared) để khớp RECOMMENDED PLAN.
        int desiredDays = declaredDaysPerWeek(user);
        List<DayOfWeek> weekdays = planner.weekdaysFor(
                totalDays,
                desiredDays > 0 ? desiredDays : totalDays,
                planner.pickRule(
                        memberLevel(user).orElse(null),
                        memberGoal(user).orElse(WeeklySchedulePlanner.DEFAULT_GOAL),
                        desiredDays));
        // Sắp theo thứ trong tuần để các ngày tập không bị lộn xộn.
        List<DayOfWeek> ordered = weekdays.stream().sorted().toList();

        List<LocalDate> mismatchedPast = new ArrayList<>();
        // Mỗi ngày trong tuần chỉ nhận một buổi gợi ý. Với ngày tương lai, ngày
        // gợi ý là CỐ ĐỊNH theo nhịp tuần — không dồn quanh lịch hiện tại, để
        // "Xây dựng theo gợi ý" có thể thay lịch sai về đúng kế hoạch.
        Set<LocalDate> taken = new LinkedHashSet<>();

        for (int index = 0; index < totalDays; index++) {
            PlanDayResponse planDay = planDays.get(index);
            WorkoutEntry workout = workoutByCode.get(planDay.workoutCode());
            if (workout == null || !compliance.isSystemCompliant(workout, memberEquipment(user), user.getId())) {
                continue;
            }

            DayOfWeek weekday = ordered.get(Math.min(index, ordered.size() - 1));
            int weekdayIndex = weekday.getValue() - 1;

            // Ngày gợi ý: đúng thứ trong tuần của kế hoạch.
            LocalDate canonical = weekStart.plusDays(weekdayIndex);
            String plannedCode = currentWorkout.get(canonical);

            if (canonical.isBefore(today)) {
                // Ngày đã trôi qua: không thể xếp lại.
                if (plannedCode == null) {
                    // Chưa xếp gì -> dồn sang ngày trống phía sau.
                } else if (plannedCode.equals(workout.getCode())) {
                    // Member đã tập đúng buổi này rồi -> khỏi gợi ý lần hai.
                    continue;
                } else {
                    // Lịch lệch với gợi ý ở ngày đã trôi qua -> cảnh báo nhẹ,
                    // phần đó không thể tự động hoá được nhưng KHÔNG khoá nút.
                    mismatchedPast.add(canonical);
                }
            } else if (plannedCode != null && plannedCode.equals(workout.getCode())) {
                // Member đã xếp đúng buổi này ở ngày chưa qua -> giữ nguyên.
                taken.add(canonical);
                days.add(new SuggestedDayResponse(
                        canonical,
                        WEEKDAY_CODES[weekdayIndex],
                        workout.getCode(),
                        workout.getName(),
                        minutes,
                        workout.getExercises().size(),
                        false,
                        true));
                continue;
            }

            // Ngày đích của gợi ý: ngày tương lai giữ NGUYÊN thứ của kế hoạch.
            // Chỉ ngày đã trôi qua mới dồn sang ngày trống phía sau (không thể
            // sửa lịch sử). Nhờ vậy suggestion là bản kế hoạch cố định và nút
            // "Xây dựng theo gợi ý" có thể đưa lịch về đúng bản đó.
            LocalDate target;
            if (!canonical.isBefore(today) && !taken.contains(canonical)) {
                target = canonical;
            } else {
                target = null;
                for (LocalDate candidate = canonical.isBefore(today) ? today : canonical;
                        !candidate.isAfter(weekEnd);
                        candidate = candidate.plusDays(1)) {
                    boolean free = !taken.contains(candidate) && !currentWorkout.containsKey(candidate);
                    if (free) {
                        target = candidate;
                        break;
                    }
                }
            }
            if (target == null) {
                // Hết ngày trống trong tuần -> bỏ qua gợi ý này.
                continue;
            }
            taken.add(target);
            int targetWeekdayIndex = target.getDayOfWeek().getValue() - 1;

            days.add(new SuggestedDayResponse(
                    target,
                    WEEKDAY_CODES[targetWeekdayIndex],
                    workout.getCode(),
                    workout.getName(),
                    minutes,
                    workout.getExercises().size(),
                    false,
                    workout.getCode().equals(currentWorkout.get(target))));
        }

        return new SuggestedWeekResponse(days, true, mismatchedPast);
    }

    /**
     * Đưa lịch tuần hiện tại về ĐÚNG gợi ý (chỉ thay các ngày chưa qua).
     * Dùng cho nút "Xây dựng theo gợi ý" trên màn lịch.
     *
     * <p>Các buổi của ngày đã trôi qua là lịch sử: {@link #saveWeek} tự giữ
     * nguyên chúng trong DB, nên ở đây chỉ cần tính chúng vào hạn mức ngày/tuần
     * (không gửi lại trong payload). Nhờ vậy số ngày sau khi áp gợi ý không bao
     * giờ vượt hạn mức, kể cả khi ngày đã qua lệch với gợi ý.</p>
     */
    @Transactional
    public MemberScheduleResponse applySuggestedWeek(String email) {
        User user = loadUser(email);
        LocalDate today = WeeklyRhythm.today();
        LocalDate weekStart = WeeklyRhythm.weekStart(today);
        LocalDate weekEnd = WeeklyRhythm.weekEnd(today);

        // Ngày đã trôi qua sẽ còn lại sau khi lưu (không thể bỏ) và mã bài của
        // chúng không được xếp trùng lần nữa trong tuần. Buổi cũ của kế hoạch
        // trước (không còn thuộc kế hoạch hiện tại) không chiếm chỗ.
        Set<String> planCodes = currentPlanCodes(email);
        Set<LocalDate> occupiedDates = new LinkedHashSet<>();
        Set<String> usedCodes = new LinkedHashSet<>();
        for (MemberScheduleEntry entry : weekEntries(user, weekStart, weekEnd)) {
            if (entry.getScheduleDate() == null || entry.getWorkout() == null
                    || !entry.getScheduleDate().isBefore(today)) {
                continue;
            }
            // Buổi optional của kế hoạch cũ không tính vào hạn mức ngày/tuần.
            if (isOptionalSystem(entry) || isLegacyPastEntry(entry, today, planCodes)) {
                continue;
            }
            usedCodes.add(entry.getWorkout().getCode());
            occupiedDates.add(entry.getScheduleDate());
        }

        // Ngân sách còn lại của tuần sau khi trừ những ngày đã qua.
        int remainingDays = Math.max(maxDaysPerWeek(user) - occupiedDates.size(), 0);
        List<ScheduleEntryRequest> requests = new ArrayList<>();
        SuggestedWeekResponse suggestion = suggestedWeek(email);
        for (SuggestedDayResponse day : suggestion.days()) {
            if (remainingDays == 0) {
                break;
            }
            LocalDate date = day.date();
            String code = day.workoutCode();
            if (date == null || code == null || code.isBlank()
                    || date.isBefore(today) || date.isAfter(weekEnd)
                    || occupiedDates.contains(date) || usedCodes.contains(code)) {
                continue;
            }
            occupiedDates.add(date);
            usedCodes.add(code);
            requests.add(new ScheduleEntryRequest(date, code, 0));
            remainingDays -= 1;
        }

        // Tuần này đã đủ buổi -> không có gì để ghi, trả lịch hiện tại thay vì lỗi.
        if (requests.isEmpty()) {
            return monthSchedule(email, firstOfMonth(today)).orElse(null);
        }

        DailyPlanTemplate template = currentTemplate(user);
        return saveWeek(email, new SaveWeekRequest(
                template == null ? null : template.getCode(), requests));
    }

    /**
     * Persist the current week's suggested workouts when a member completes onboarding.
     * Existing entries are kept; only empty, upcoming suggested days are filled.
     *
     * @return the number of workouts added to the schedule
     */
    @Transactional
    public int applySuggestedPlan(String email) {
        User user = loadUser(email);
        LocalDate today = WeeklyRhythm.today();
        LocalDate weekStart = WeeklyRhythm.weekStart(today);
        LocalDate weekEnd = WeeklyRhythm.weekEnd(weekStart);

        SuggestedWeekResponse suggestion = suggestedWeek(email);
        if (!suggestion.hasSuggestion() || suggestion.days().isEmpty()) {
            return 0;
        }

        Set<LocalDate> occupiedDates = weekEntries(user, weekStart, weekEnd).stream()
                // Buổi optional của kế hoạch cũ không chiếm chỗ của kế hoạch mới,
                // và buổi cũ ở ngày đã qua cũng vậy (member vừa cập nhật hồ sơ).
                .filter(entry -> !isOptionalSystem(entry))
                .filter(entry -> !isLegacyPastEntry(entry, today, currentPlanCodes(email)))
                .map(MemberScheduleEntry::getScheduleDate)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        int remainingDays = Math.max(maxDaysPerWeek(user) - occupiedDates.size(), 0);
        Map<LocalDate, List<MemberScheduleEntry>> entriesByMonth = new LinkedHashMap<>();

        for (SuggestedDayResponse day : suggestion.days()) {
            if (remainingDays == 0) {
                break;
            }
            LocalDate date = day.date();
            if (date == null || date.isBefore(today) || date.isAfter(weekEnd)
                    || !occupiedDates.add(date)) {
                continue;
            }

            WorkoutEntry workout = workouts.findByCode(day.workoutCode())
                    .filter(WorkoutEntry::isActive)
                    .orElse(null);
            if (workout == null) {
                continue;
            }

            MemberScheduleEntry entry = new MemberScheduleEntry();
            entry.setScheduleDate(date);
            entry.setWorkout(workout);
            entry.setOrderInDay(0);
            entry.setStatus("PENDING");
            entry.setSource("SYSTEM");
            entriesByMonth.computeIfAbsent(firstOfMonth(date), ignored -> new ArrayList<>()).add(entry);
            remainingDays -= 1;
        }

        if (entriesByMonth.isEmpty()) {
            return 0;
        }

        Optional<DailyPlanTemplate> template = pickActiveTemplate(user);
        for (Map.Entry<LocalDate, List<MemberScheduleEntry>> monthEntries : entriesByMonth.entrySet()) {
            MemberSchedule schedule = findOrCreateSchedule(user, monthEntries.getKey());
            template.ifPresent(schedule::setTemplate);
            for (MemberScheduleEntry entry : monthEntries.getValue()) {
                entry.setSchedule(schedule);
                schedule.getEntries().add(entry);
            }
            schedules.saveAndFlush(schedule);
        }

        return entriesByMonth.values().stream().mapToInt(List::size).sum();
    }

    /**
     * Template đang áp dụng cho member: theo cấp độ + mục tiêu + số buổi/tuan.
     */
    private Optional<DailyPlanTemplate> pickActiveTemplate(User user) {
        Optional<String> level = memberLevel(user);
        if (level.isEmpty()) {
            return Optional.empty();
        }
        String goal = memberGoal(user).orElse(WeeklySchedulePlanner.DEFAULT_GOAL);
        return Optional.ofNullable(planner.pickTemplate(
                level.get(), goal, memberDaysPerWeek(user), memberMinutesPerSession(user)));
    }

    /**
     * Map ngày -> mã workout từ lịch ĐANG HIỂN THỊ do frontend gửi lên.
     *
     * <p>Chỉ giữ các ngày trong tuần hiện tại. Ngày đã trôi qua vẫn giữ: buổi
     * đã tập là lịch sử, không được xếp lại.</p>
     */
    private Map<LocalDate, String> liveWorkoutMap(List<ScheduleEntryRequest> liveEntries) {
        LocalDate today = WeeklyRhythm.today();
        LocalDate weekStart = WeeklyRhythm.weekStart(today);
        LocalDate weekEnd = WeeklyRhythm.weekEnd(today);

        Map<LocalDate, String> map = new LinkedHashMap<>();
        for (ScheduleEntryRequest entry : liveEntries) {
            if (entry == null || entry.date() == null) continue;
            LocalDate date = entry.date();
            if (date.isBefore(weekStart) || date.isAfter(weekEnd)) continue;
            String code = entry.workoutCode() == null ? null : entry.workoutCode().trim();
            if (code == null || code.isBlank()) continue;
            map.putIfAbsent(date, code);
        }
        return map;
    }

    /**
     * Lưu lịch của tuần hiện tại. Chỉ phần thuộc tuần này bị thay đổi; các tuần
     * khác trong tháng giữ nguyên để không mất những buổi đã xếp sẵn.
     */
    @Transactional
    public MemberScheduleResponse saveWeek(String email, SaveWeekRequest request) {
        User user = loadUser(email);
        LocalDate today = WeeklyRhythm.today();
        LocalDate weekStart = WeeklyRhythm.weekStart(today);
        LocalDate weekEnd = WeeklyRhythm.weekEnd(weekStart);
        int maxDays = maxDaysPerWeek(user);

        List<ScheduleEntryRequest> requests = request == null ? List.of() : request.entries();
        if (requests == null || requests.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Pick at least one workout for this week before saving.");
        }

        // Tuần có thể nằm ở hai tháng → gom các tháng liên quan.
        Set<LocalDate> months = monthsOfWeek(weekStart, weekEnd);

        // Số ngày đang có sẵn trong tuần (trước khi lưu). Dữ liệu cũ có thể đã
        // vượt hạn mức (vd template 3 ngày/tuần nhưng lịch cũ có 4 ngày) — khi đó
        // member vẫn phải lưu được để tự sửa lịch, nên hạn mức thực tế khi lưu là
        // max(hạn mức của template, số ngày đang có sẵn). Buổi cũ của kế hoạch
        // trước ở ngày đã qua không tính (xem isLegacyPastEntry).
        Set<String> planCodes = currentPlanCodes(email);
        int existingDays = (int) weekEntries(user, weekStart, weekEnd).stream()
                .filter(entry -> !isLegacyPastEntry(entry, today, planCodes))
                .map(MemberScheduleEntry::getScheduleDate)
                .distinct()
                .count();

        // Validate TOÀN TUẦN trước (không tách theo tháng) để giới hạn ngày và
        // "mỗi workout một lần" được tính đúng cả khi tuần qua ranh giới tháng.
        boolean todayLocked = todayTrainingCompleted(user, today);
        LocalDate preservedFrom = todayLocked ? today.plusDays(1) : today;
        Set<String> allowedCodes = planInfo(email)
                .map(info -> info.days().stream()
                        .map(PlanDayResponse::workoutCode)
                        .filter(java.util.Objects::nonNull)
                        .collect(Collectors.toCollection(java.util.LinkedHashSet::new)))
                .orElseGet(java.util.LinkedHashSet::new);
        List<String> owned = memberEquipment(user);
        List<ScheduleEntryRequest> editableRequests = requests.stream()
                .filter(item -> item != null && item.date() != null && !item.date().isBefore(preservedFrom))
                .toList();
        validateWeekEntries(requests, weekStart, weekEnd, Math.max(maxDays, existingDays), allowedCodes, owned);
        // Ngày đã trôi qua là lịch sử: member không được thay đổi. Client gửi lên
        // cả các entry của ngày quá khứ (để giữ nguyên lịch đã tập) — ta giữ
        // chúng nguyên vẹn trong DB và chỉ xoá/thay các ngày chưa qua.
        // Sau khi member đã tập xong hôm nay thì hôm nay cũng trở thành lịch sử
        // bất biến: không xoá, không add lại để tránh tập lại buổi đã hoàn thành.
        if (todayLocked) {
            Set<String> savedTodayCodes = weekEntries(user, today, today).stream()
                    .filter(entry -> entry.getWorkout() != null)
                    .map(entry -> entry.getWorkout().getCode())
                    .collect(Collectors.toSet());
            List<String> submittedTodayCodes = requests.stream()
                    .filter(item -> item != null && today.equals(item.date()) && item.workoutCode() != null)
                    .map(item -> item.workoutCode().trim())
                    .toList();
            if (!savedTodayCodes.equals(new LinkedHashSet<>(submittedTodayCodes))) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Today's workout is locked because you have completed today's training.");
            }
        }

        // Xoá các entry của tuần này ở mọi tháng liên quan rồi flush NGAY:
        // nếu chỉ remove rồi addAll, Hibernate sẽ INSERT dòng mới trước khi
        // DELETE dòng cũ và đụng unique key theo ngày.
        //
        // Trước khi xoá, chụp lại trạng thái/nguồn/override của từng entry để
        // entry dựng lại mang đúng dữ liệu đó. Nếu không, member đổi bài trong
        // /schedule rồi bấm lưu là mất sạch phần đã đổi và buổi đã tập xong bị
        // đưa về PENDING.
        Map<String, MemberScheduleEntry> preservedByKey = new LinkedHashMap<>();
        for (LocalDate month : months) {
            MemberSchedule schedule = findOrCreateSchedule(user, month);
            schedule.getEntries().stream()
                    .filter(entry -> !entry.getScheduleDate().isBefore(weekStart)
                            && !entry.getScheduleDate().isAfter(weekEnd))
                    .filter(entry -> !entry.getScheduleDate().isBefore(preservedFrom))
                    .forEach(entry -> preservedByKey.putIfAbsent(
                            entryKey(entry.getScheduleDate(), entry.getWorkout().getCode()), entry));
            List<MemberScheduleEntry> stale = schedule.getEntries().stream()
                    .filter(entry -> !entry.getScheduleDate().isBefore(weekStart)
                            && !entry.getScheduleDate().isAfter(weekEnd))
                    // Giữ nguyên entry của ngày đã trôi qua (và hôm nay nếu đã tập xong).
                    .filter(entry -> !entry.getScheduleDate().isBefore(preservedFrom))
                    .toList();
            stale.forEach(schedule.getEntries()::remove);
            schedules.saveAndFlush(schedule);
        }

        // Gắn template vào các lịch liên quan.
        if (request.templateCode() != null && !request.templateCode().isBlank()) {
            DailyPlanTemplate template = templates.findByCode(request.templateCode().trim())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Training plan template not found: " + request.templateCode()));
            for (LocalDate month : months) {
                MemberSchedule schedule = findOrCreateSchedule(user, month);
                schedule.setTemplate(template);
                schedules.saveAndFlush(schedule);
            }
        }

        // Build entry cho từng tháng mà tuần chạm tới.
        for (LocalDate month : months) {
            List<ScheduleEntryRequest> forMonth = editableRequests.stream()
                    .filter(item -> item != null && item.date() != null)
                    .filter(item -> firstOfMonth(item.date()).equals(month))
                    .toList();
            if (forMonth.isEmpty()) {
                continue;
            }
            MemberSchedule schedule = findOrCreateSchedule(user, month);
            List<MemberScheduleEntry> built = buildEntries(schedule, forMonth, preservedByKey);
            schedule.getEntries().addAll(built);
            schedules.saveAndFlush(schedule);
        }

        return monthSchedule(email, firstOfMonth(today)).orElse(null);
    }

    /**
     * Kiểm tra ràng buộc tuần: ngày phải thuộc tuần hiện tại, tối đa
     * {@code maxDaysPerWeek} ngày tập, và mỗi workout chỉ được xếp một lần.
     */
    private void validateWeekEntries(
            List<ScheduleEntryRequest> requests,
            LocalDate weekStart,
            LocalDate weekEnd,
            int maxDaysPerWeek,
            Set<String> allowedCodes,
            List<String> owned) {
        LocalDate today = WeeklyRhythm.today();
        Set<String> seenCodes = new LinkedHashSet<>();
        Set<LocalDate> distinctDays = new LinkedHashSet<>();

        for (ScheduleEntryRequest request : requests) {
            if (request == null || request.date() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "A date is required for every workout");
            }
            if (request.workoutCode() == null || request.workoutCode().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Choose a workout for " + request.date());
            }
            if (request.date().isBefore(weekStart) || request.date().isAfter(weekEnd)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        request.date() + " is outside the current week. You can only adjust "
                                + "this week (" + weekStart + " to " + weekEnd + ")");
            }

            String code = request.workoutCode().trim();
            // Buổi cũ của kế hoạch trước ở ngày đã qua: là lịch sử, không chiếm
            // hạn mức ngày/tuần và không chặn mã bài của kế hoạch mới.
            if (request.date().isBefore(today) && !allowedCodes.isEmpty()
                    && !allowedCodes.contains(code)) {
                continue;
            }
            if (!seenCodes.add(code)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "\"" + code + "\" is already planned this week. "
                                + "Move it to another day instead.");
            }
            if (!request.date().isBefore(today) && !allowedCodes.isEmpty()
                    && !allowedCodes.contains(code)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "\"" + code + "\" is not in your current training plan. "
                                + "Choose a workout from the Buổi tập column.");
            }
            // Cổng cứng: workout do hệ thống đưa vào lịch không được chứa bài cấm.
            WorkoutEntry candidate = workouts.findByCode(code).orElse(null);
            if (candidate != null && !compliance.isSystemCompliant(candidate, owned, null)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "\"" + code + "\" contains exercises that require equipment you do not have. "
                                + "Update your profile or choose another workout.");
            }
            distinctDays.add(request.date());
        }
        if (distinctDays.size() > maxDaysPerWeek) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "You can train on at most " + maxDaysPerWeek
                            + " days per week. Pick fewer days for this week.");
        }
    }

    /** Lịch của member cho tháng chứa {@code month}; tạo mới nếu chưa có. */
    private MemberSchedule findOrCreateSchedule(User user, LocalDate month) {
        return schedules.findByUserIdAndPlanMonth(user.getId(), month)
                .orElseGet(() -> {
                    MemberSchedule created = new MemberSchedule();
                    created.setUser(user);
                    created.setPlanMonth(month);
                    MemberSchedule saved = schedules.save(created);
                    // save() luôn trả về entity đã lưu, nhưng để null-safe ở đây để
                    // một repository trả null không làm hỏng cả luồng lưu lịch.
                    return saved != null ? saved : created;
                });
    }

    /** Các entry của member nằm trong khoảng [weekStart, weekEnd]. */
    private List<MemberScheduleEntry> weekEntries(User user, LocalDate weekStart, LocalDate weekEnd) {
        List<MemberScheduleEntry> result = new ArrayList<>();
        for (LocalDate month : monthsOfWeek(weekStart, weekEnd)) {
            schedules.findByUserIdAndPlanMonth(user.getId(), month)
                    .ifPresent(schedule -> schedule.getEntries().stream()
                            .filter(entry -> !entry.getScheduleDate().isBefore(weekStart)
                                    && !entry.getScheduleDate().isAfter(weekEnd))
                            .forEach(result::add));
        }
        result.sort(Comparator.comparing(MemberScheduleEntry::getScheduleDate)
                .thenComparingInt(MemberScheduleEntry::getOrderInDay));
        return result;
    }

    /**
     * Các tháng mà tuần [weekStart, weekEnd] chạm tới — 1 hoặc 2 tháng.
     *
     * Dùng {@link LinkedHashSet} chứ không dùng {@code Set.of(...)}: khi tuần
     * nằm trọn trong một tháng thì hai phần tử trùng nhau và {@code Set.of}
     * ném {@link IllegalArgumentException}.
     */
    private Set<LocalDate> monthsOfWeek(LocalDate weekStart, LocalDate weekEnd) {
        Set<LocalDate> months = new LinkedHashSet<>();
        months.add(firstOfMonth(weekStart));
        months.add(firstOfMonth(weekEnd));
        return months;
    }

    /**
     * Số ngày tập tối đa mỗi tuần của member.
     *
     * <p>Nguồn chính là {@code member_profiles.days_per_week} — member tự chọn
     * ở profile/onboarding và đó là số buổi mà lịch tập được dựng theo.</p>
     *
     * Số buổi/tuần lấy đúng từ câu trả lời survey (profile / plan settings),
     * không do template của Content Manager quyết định.
     * Template cũ đã gắn ở lịch không được phép ép hạn mức (trước đây dùng
     * {@code max(template, profile)} nên profile đổi từ 6 xuống 3 vẫn hiện 6).</p>
     */
    private int maxDaysPerWeek(User user) {
        return memberDaysPerWeek(user);
    }

    /**
     * Lịch của các tháng mà tuần hiện tại chạm tới — 1 hoặc 2 tháng.
     *
     * Tuần có thể nằm ở tháng hiện tại và tháng kế tiếp (ví dụ hôm nay là
     * 30/11 thì tuần chạy tới 06/12), nên không thể chỉ lấy "tháng hiện tại +
     * tháng trước" — nếu không sẽ bỏ sót template đã gắn cho tháng kế tiếp.
     */
    private List<MemberSchedule> weekSchedules(User user) {
        LocalDate today = WeeklyRhythm.today();
        LocalDate weekStart = WeeklyRhythm.weekStart(today);
        List<MemberSchedule> result = new ArrayList<>();
        for (LocalDate month : monthsOfWeek(weekStart, WeeklyRhythm.weekEnd(weekStart))) {
            schedules.findByUserIdAndPlanMonth(user.getId(), month).ifPresent(result::add);
        }
        return result;
    }

    /**
     * Lưu (upsert) lịch của tháng chứa {@code request.month()}.
     *
     * @deprecated Màn "Workout schedule" giờ chỉ chỉnh tuần hiện tại nên dùng
     *             {@link #saveWeek(String, SaveWeekRequest)}. Endpoint này giữ lại
     *             cho tương thích và chỉ nhận entry trong tháng được chỉ định.
     */
    @Transactional
    public MemberScheduleResponse save(String email, SaveScheduleRequest request) {
        if (request == null || request.month() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Month is required");
        }
        LocalDate month = firstOfMonth(request.month());
        User user = loadUser(email);
        MemberSchedule schedule = findOrCreateSchedule(user, month);

        if (request.templateCode() != null && !request.templateCode().isBlank()) {
            schedule.setTemplate(templates.findByCode(request.templateCode().trim())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Training plan template not found: " + request.templateCode())));
        }

        // Xoá lịch cũ và flush NGAY: nếu chỉ clear() rồi addAll(), Hibernate sẽ
        // INSERT dòng mới trước khi DELETE dòng cũ và đụng unique key theo ngày.
        // Chụp lại trạng thái/nguồn/override trước khi xoá để không mất phần
        // member đã đổi bài hay buổi đã tập xong.
        Map<String, MemberScheduleEntry> preservedByKey = new LinkedHashMap<>();
        schedule.getEntries().forEach(entry -> preservedByKey.putIfAbsent(
                entryKey(entry.getScheduleDate(), entry.getWorkout().getCode()), entry));
        schedule.getEntries().clear();
        schedules.saveAndFlush(schedule);

        List<MemberScheduleEntry> entries = buildEntries(schedule, request.entries(), preservedByKey);
        schedule.getEntries().addAll(entries);

        return toResponse(schedules.saveAndFlush(schedule));
    }

    /** Lịch của tháng chứa {@code monthDate}; rỗng khi member chưa xếp gì. */
    @Transactional(readOnly = true)
    public Optional<MemberScheduleResponse> monthSchedule(String email, LocalDate monthDate) {
        User user = loadUser(email);
        LocalDate month = firstOfMonth(monthDate == null ? WeeklyRhythm.today() : monthDate);
        return schedules.findByUserIdAndPlanMonth(user.getId(), month).map(this::toResponse);
    }

    /** Lịch của tháng hiện tại; rỗng khi chưa xếp. */
    @Transactional(readOnly = true)
    public Optional<MemberScheduleResponse> currentSchedule(String email) {
        return monthSchedule(email, WeeklyRhythm.today());
    }

    @Transactional(readOnly = true)
    public List<MemberScheduleResponse> allSchedules(String email) {
        User user = loadUser(email);
        return schedules.findByUserIdOrderByPlanMonthDesc(user.getId()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public MemberScheduleResponse updateStatus(String email, LocalDate date, String status) {
        if (date == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date is required");
        }
        String normalized = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_STATUS.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Status must be PENDING, COMPLETED, or SKIPPED");
        }

        User user = loadUser(email);
        MemberSchedule schedule = schedules
                .findByUserIdAndPlanMonth(user.getId(), firstOfMonth(date))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No schedule found for this month"));

        List<MemberScheduleEntry> matched = schedule.getEntries().stream()
                .filter(entry -> date.equals(entry.getScheduleDate()))
                .toList();
        if (matched.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "No workout scheduled on " + date);
        }
        matched.forEach(entry -> entry.setStatus(normalized));

        return toResponse(schedules.save(schedule));
    }

    // ------------------------------------------------------------------ today

    /**
     * Buổi tập đã xếp cho {@code date} (mặc định hôm nay). Trả rỗng khi ngày đó
     * là Rest day hoặc member chưa xếp lịch tháng này.
     */
    @Transactional(readOnly = true)
    public List<TodayWorkoutResponse> todayWorkouts(String email, LocalDate date) {
        LocalDate day = date == null ? WeeklyRhythm.today() : date;
        User user = loadUser(email);
        List<String> owned = memberEquipment(user);
        return schedules.findByUserIdAndPlanMonth(user.getId(), firstOfMonth(day))
                .map(schedule -> schedule.getEntries().stream()
                        .filter(entry -> day.equals(entry.getScheduleDate()))
                        .sorted(Comparator.comparingInt(MemberScheduleEntry::getOrderInDay))
                        .map(entry -> toTodayWorkout(entry, overridesOf(entry), owned, user.getId(),
                                displayMinutes(user)))
                        .toList())
                .orElseGet(List::of);
    }

    /**
     * Dụng cụ member đang có — nguồn cho việc điều chỉnh kế hoạch theo dụng cụ.
     *
     * <p>Member chưa chọn dụng cụ nào thì coi như chỉ có trọng lượng cơ thể, nên
     * kế hoạch chỉ gồm các bài không cần dụng cụ.</p>
     */
    private List<String> memberEquipment(User user) {
        if (user == null) {
            return List.of();
        }
        return profiles.findByUserId(user.getId())
                .map(profile -> EquipmentCodes.parse(profile.getAvailableEquipment()))
                .orElseGet(List::of);
    }

    // ------------------------------------------------------- chi tiết buổi tập

    /**
     * Chi tiết một buổi tập trong lịch: danh sách bài tập (đã áp dụng bài đã thay)
     * kèm các bài có thể thay cho từng bài trong cây progression — bài DỄ HƠN
     * (hạ độ khó) và bài KHÓ HƠN (pick up độ khó, mặc định bị khoá).
     *
     * @param email       email của member
     * @param date        ngày của buổi tập
     * @param workoutCode mã workout cần xem chi tiết
     */
    @Transactional(readOnly = true)
    public WorkoutExerciseDetailResponse workoutDetail(String email, LocalDate date, String workoutCode) {
        User user = loadUser(email);
        LocalDate day = date == null ? WeeklyRhythm.today() : date;
        MemberScheduleEntry entry = findEntry(user, day, workoutCode);

        // Member có thể bấm vào một chip CHƯA LƯU (màn lịch xếp sẵn theo
        // template của Content Manager nhưng chưa bấm "Lưu lịch"). Khi đó
        // chưa có entry trong DB -> vẫn trả chi tiết workout gốc thay vì 404,
        // để pop-up "Bài tập hôm đó" mở được ngay.
        if (entry == null) {
            WorkoutEntry unsaved = workouts.findByCode(workoutCode == null ? "" : workoutCode.trim())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "No workout \"" + workoutCode + "\" is scheduled on " + day));
            // Chip CHUA LUU van la workout do he thong goi y tu template ->
            // phai sach dung cu, khong duoc hien bai cam truoc khi luu lich.
            return buildWorkoutDetail(day, unsaved, user.getId(), Map.of(), true,
                    day.isBefore(WeeklyRhythm.today())
                            || (day.equals(WeeklyRhythm.today()) && todayTrainingCompleted(user, day)));
        }

        // SYSTEM_OPTIONAL là buổi hệ thống sinh trước đó, vẫn phải lọc y hệt SYSTEM.
        boolean systemGenerated = "SYSTEM".equalsIgnoreCase(entry.getSource())
                || isOptionalSystem(entry);
        // Buổi ngày đã qua hoặc đã tập xong hôm nay: chỉ xem, không trả gợi ý đổi độ khó.
        boolean readOnlyDetail = day.isBefore(WeeklyRhythm.today())
                || "COMPLETED".equalsIgnoreCase(entry.getStatus())
                || (day.equals(WeeklyRhythm.today()) && todayTrainingCompleted(user, day));
        return buildWorkoutDetail(day, entry.getWorkout(), user.getId(), overridesOf(entry),
                systemGenerated, readOnlyDetail);
    }

    /**
     * Dựng nội dung chi tiết một buổi tập: danh sách bài (đã áp dụng bài đã thay)
     * kèm các lựa chọn thay thế trong cây progression cho từng bài.
     *
     * @param day       ngày của buổi tập
     * @param workout   workout cần xem
     * @param memberId  id user (để biết bài nào đã mở khoá / đang khoá)
     * @param overrides map bài gốc -> bài đã thay
     */
    private WorkoutExerciseDetailResponse buildWorkoutDetail(
            LocalDate day,
            WorkoutEntry workout,
            Long memberId,
            Map<String, String> overrides,
            boolean entrySourceIsSystem,
            boolean readOnlyDetail) {

        List<String> owned = memberEquipment(userById(memberId));
        int minutes = displayMinutes(userById(memberId));
        AdaptationResult adaptation = compliance.adaptStrict(workout, owned, memberId);
        // Moi workout (ke ca MANUAL/unsaved) do he thong goi y deu phai sach dung cu.
        java.util.Set<String> dropped = adaptation == null ? java.util.Set.of() : adaptation.dropped();
        // Tên biến KHÁC "exercises": trong hàm này `exercises` là repository bài
        // tập - đặt tên local là "exercises" sẽ che mất repository và sinh lỗi.
        List<TodayExerciseResponse> todayExercises = workout.getExercises().stream()
                .filter(java.util.Objects::nonNull)
                .filter(item -> item.getExercise() != null)
                // Bài member đã swap được giữ lại kèm cảnh báo vàng; bài hệ thống bị drop thì loại.
                .filter(item -> !dropped.contains(item.getExercise().getCode())
                        || overrides.containsKey(item.getExercise().getCode()))
                .map(item -> toTodayExercise(item, overrides.get(item.getExercise().getCode()),
                        adaptation, owned))
                .toList();

        Map<String, List<ExerciseOptionResponse>> alternatives = new LinkedHashMap<>();
        // Buổi đã qua/đã tập xong: chỉ xem bài đã tập, không gợi ý tăng/giảm độ khó.
        for (WorkoutExerciseItem item : (readOnlyDetail ? List.<WorkoutExerciseItem>of() : workout.getExercises())) {
            if (item == null || item.getExercise() == null) {
                continue;
            }
            String code = item.getExercise().getCode();
            List<ExerciseOptionResponse> options = new ArrayList<>();
            // Bài dễ hơn — member hạ độ khó, dùng được ngay nếu đã mở khoá.
            options.addAll(regressions.regressionsOf(code, memberId, owned));
            // Bài khó hơn — member "pick up" bài; bài chưa mở khoá vẫn hiện kèm
            // cờ locked để frontend hiện nút khoá + cảnh báo quá sức.
            options.addAll(regressions.progressionsOf(code, memberId, owned));
            // Cây tiến trình hiện ĐẦY ĐỦ (kể cả bài member thiếu dụng cụ) — bài thiếu
            // dụng cụ được gắn cờ equipmentAvailable=false để member biết ngay bài
            // nào mình làm được, thay vì mất bài khỏi cây.
            if (!options.isEmpty()) {
                alternatives.put(code, options);
            }
            // Bài đã được member thay: cây của bài GỐC vẫn phải hiện đầy đủ,
            // và bài đang dùng phải nằm trong cây đó để member thấy đúng
            // vị trí của mình trong progression.
            String replacement = overrides.get(code);
            if (replacement != null && !replacement.isBlank()) {
                List<ExerciseOptionResponse> replacementOptions = new ArrayList<>();
                replacementOptions.addAll(regressions.regressionsOf(replacement, memberId, owned));
                replacementOptions.addAll(regressions.progressionsOf(replacement, memberId, owned));
                // Bài GỐC luôn nằm trong cây của bài đang dùng — kể cả khi
                // member chọn bài KHÓ hơn (lúc đó bài gốc là tiền kiện nên
                // không xuất hiện trong danh sách "khó hơn"). Nhờ vậy frontend
                // luôn dựng được lựa chọn "quay lại bài gốc" cho member.
                boolean hasOriginal = replacementOptions.stream()
                        .anyMatch(option -> code.equals(option.code()));
                if (!hasOriginal) {
                    Exercise original = exercises.findByCode(code).orElse(null);
                    if (original != null) {
                        replacementOptions.add(new ExerciseOptionResponse(
                                original.getCode(),
                                original.getName(),
                                original.getDifficultyLevel(),
                                1,
                                original.getType(),
                                // Bài gốc là tiền kiện của bài đang dùng -> "dễ hơn".
                                WorkoutRegressionService.DIRECTION_EASIER,
                                regressions.isUnlocked(code, memberId),
                                null,
                                EquipmentCodes.normalise(original.getEquipment()),
                                EquipmentCodes.isSatisfied(original.getEquipment(), owned)));
                    }
                }
                if (!replacementOptions.isEmpty()) {
                    alternatives.put(replacement, replacementOptions);
                }
            }
        }

        return new WorkoutExerciseDetailResponse(
                day,
                workout.getCode(),
                workout.getName(),
                workout.getLevel(),
                primaryCategory(workout),
                minutes,
                todayExercises,
                alternatives);
    }

    /** Tìm user theo id (nội bộ — id luôn hợp lệ vì lấy từ token). */
    private User userById(Long userId) {
        if (userId == null) {
            return null;
        }
        return users.findById(userId).orElse(null);
    }

    /**
     * Thay một bài trong buổi tập bằng bài khác trong cây progression.
     *
     * <p>Bài gốc phải nằm trong buổi tập. Bài thay có hai hướng:</p>
     * <ul>
     *   <li><b>Dễ hơn</b> — bài thay là tiền kiện (trực tiếp hoặc xa hơn) của bài gốc.
     *       Bài thay phải đã mở khóa với member.</li>
     *   <li><b>Khó hơn</b> — bài thay là hậu kiện của bài gốc. Member phải xác nhận
     *       cảnh báo "tập khó hơn có thể quá sức / gây chấn thương" bằng cách gửi
     *       {@code confirmHarder = true}. Bài thay vẫn phải đã mở khóa, trừ khi
     *       member chủ động xác nhận — khi đó hệ thống cho phép dùng bài đang khoá
     *       vì đây là lựa chọn có chủ đích của member.</li>
     * </ul>
     */
    @Transactional
    public WorkoutExerciseDetailResponse swapExercise(
            String email,
            LocalDate date,
            String workoutCode,
            SwapExerciseRequest request) {

        if (request == null || request.exerciseCode() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Both the original exercise and the replacement are required");
        }
        User user = loadUser(email);
        LocalDate day = date == null ? WeeklyRhythm.today() : date;
        // Chi duoc chinh bai tap cua hom nay hoac cac ngay sau; ngay da qua chi xem.
        if (day.isBefore(WeeklyRhythm.today())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Past workouts are read-only: you can only change exercises from today onward.");
        }
        MemberScheduleEntry entry = findEntry(user, day, workoutCode);
        if (entry == null) {
            // Lịch chưa lưu -> không có chỗ để ghi nhớ bài đã thay. Báo rõ ràng
            // để member biết cần bấm "Lưu lịch tập" trước.
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Save your schedule before changing the exercises of this workout.");
        }
        // Buổi hôm nay đã tập xong cũng chỉ xem — không đổi độ khó ngược thời gian.
        if ("COMPLETED".equalsIgnoreCase(entry.getStatus())
                || (day.equals(WeeklyRhythm.today()) && todayTrainingCompleted(user, day))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Completed workouts are read-only: you can only view what was trained.");
        }

        String originalCode = request.exerciseCode().trim();
        String replacementCode = request.replacementCode() == null
                ? null
                : request.replacementCode().trim();

        boolean inWorkout = entry.getWorkout().getExercises().stream()
                .filter(java.util.Objects::nonNull)
                .map(WorkoutExerciseItem::getExercise)
                .filter(java.util.Objects::nonNull)
                .anyMatch(item -> originalCode.equals(item.getCode()));
        if (!inWorkout) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "\"" + originalCode + "\" is not part of this workout");
        }

        Map<String, String> overrides = new LinkedHashMap<>(overridesOf(entry));

        // ── Khôi phục bài GỐC ───────────────────────────────────────────────
        // Member chọn lại đúng bài gốc (replacementCode rỗng HOẶC bằng bài gốc)
        // -> xoá bài thay đã lưu. Đây là đường đi ngược của việc thay bài nên
        // KHÔNG áp dụng cảnh báo "bài khó hơn" và KHÔNG áp ràng buộc cây.
        if (replacementCode == null || replacementCode.isBlank()
                || originalCode.equals(replacementCode)) {
            if (overrides.remove(originalCode) == null) {
                // Member chưa từng thay bài này -> không có gì để khôi phục.
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "\"" + originalCode + "\" is already the original exercise in this workout");
            }
            entry.setExerciseOverrides(toJson(overrides));
            schedules.save(schedules.findByUserIdAndPlanMonth(user.getId(), firstOfMonth(day))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Schedule not found")));
            return workoutDetail(email, day, workoutCode);
        }

        // Bài đang được dùng trong buổi tập: nếu member đã đổi bài một lần
        // rồi thì lần đổi tiếp theo phải xét theo bài ĐANG TẬP, không phải bài
        // gốc trong workout — nếu không, đổi tiếp từ bài vừa thay sẽ luôn bị
        // từ chối vì bài thay mới không nằm trong cây của bài gốc.
        String currentCode = overrides.getOrDefault(originalCode, originalCode);

        boolean easier = regressions.isValidReplacement(currentCode, replacementCode);
        boolean harder = !easier && regressions.isValidHarderReplacement(currentCode, replacementCode);
        if (!easier && !harder) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "\"" + replacementCode + "\" is not in the Exercise Tree of \"" + currentCode + "\"");
        }

        // Bài khó hơn: member phải xác nhận đã hiểu cảnh báo quá sức / chấn thương.
        boolean confirmed = Boolean.TRUE.equals(request.confirmHarder());
        if (harder && !confirmed) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Confirm the warning before switching to a harder exercise");
        }

        // Bài dễ hơn thì bắt buộc đã mở khoá. Bài khó hơn đã được member xác nhận
        // cảnh báo -> cho phép dùng cả bài đang khoá.
        if (easier && !regressions.isUnlocked(replacementCode, user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "That exercise is still locked. Complete its prerequisites first.");
        }

        overrides.put(originalCode, replacementCode);
        entry.setExerciseOverrides(toJson(overrides));
        schedules.save(schedules.findByUserIdAndPlanMonth(user.getId(), firstOfMonth(day))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Schedule not found")));

        return workoutDetail(email, day, workoutCode);
    }

    /** Entry của một workout trong một ngày; null khi không có. */
    private MemberScheduleEntry findEntry(User user, LocalDate date, String workoutCode) {
        if (workoutCode == null || workoutCode.isBlank()) {
            return null;
        }
        return schedules.findByUserIdAndPlanMonth(user.getId(), firstOfMonth(date))
                .map(schedule -> schedule.getEntries().stream()
                        .filter(entry -> date.equals(entry.getScheduleDate()))
                        .filter(entry -> workoutCode.trim().equals(entry.getWorkout().getCode()))
                        .findFirst()
                        .orElse(null))
                .orElse(null);
    }

    /** Đọc map bài đã thay của một entry (mã gốc -> mã thay thế). */
    private Map<String, String> overridesOf(MemberScheduleEntry entry) {
        return readOverrides(entry.getExerciseOverrides());
    }

    private static Map<String, String> readOverrides(String raw) {
        if (raw == null || raw.isBlank()) {
            return Map.of();
        }
        try {
            var node = SurveyJson.parse(raw);
            if (node == null || !node.isObject()) {
                return Map.of();
            }
            Map<String, String> result = new LinkedHashMap<>();
            for (var property : node.properties()) {
                if (property.getValue().isTextual()) {
                    result.put(property.getKey(), property.getValue().stringValue());
                }
            }
            return result;
        } catch (RuntimeException exception) {
            return Map.of();
        }
    }

    private static String toJson(Map<String, String> overrides) {
        if (overrides == null || overrides.isEmpty()) {
            return null;
        }
        var object = SurveyJson.nodes().objectNode();
        overrides.forEach(object::put);
        return SurveyJson.write(object);
    }

    // ------------------------------------------------------------------ helpers

    private User loadUser(String email) {
        return users.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account not found"));
    }

    /** Level của member lấy từ hồ sơ sau khảo sát; rỗng khi chưa có. */
    private Optional<String> memberLevel(User user) {
        return profiles.findByUserId(user.getId())
                .map(MemberProfile::getFitnessLevel)
                .map(level -> level.getName());
    }

    /**
     * Mục tiêu của member lấy từ hồ sơ sau khảo sát ({@code GOAL_TYPE} -> {@code member_profiles.goals}).
     * Rỗng khi member chưa chọn mục tiêu.
     */
    private Optional<String> memberGoal(User user) {
        return profiles.findByUserId(user.getId())
                .map(MemberProfile::getGoals)
                .map(MemberScheduleService::normaliseMemberGoal)
                .filter(value -> !value.isEmpty());
    }

    /**
     * Chuẩn hoá mục tiêu của member về mã dùng chung {@code HEALTH} / {@code SKILLS}.
     *
     * <p>Hồ sơ có thể chứa mã survey ({@code HEALTH} / {@code SKILLS}) hoặc nhãn
     * hiển thị cũ ({@code "Build strength and learn the muscle-up"}).
     * Chuẩn hoá theo từ khoá để legacy member vẫn khớp được template
     * (giống {@code MemberSummary.goalCode}).</p>
     */
    static String normaliseMemberGoal(String value) {
        if (value == null) return null;
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        if (normalized.isEmpty()) return null;
        if (normalized.contains("SKILL")) return "SKILLS";
        if (normalized.contains("HEALTH")) return "HEALTH";
        return normalized;
    }

    /**
     * Số buổi tập mỗi tuần ĐANG ÁP DỤNG cho lịch của member.
     *
     * <p>Đây là nguồn quyết định lịch tập: template active được chọn theo level và
     * đúng số buổi này, thay vì template bất kỳ của level đó.</p>
     *
     * <p>Giá trị này KHÁC với số buổi member vừa khai ở profile: khi member đổi
     * số buổi giữa tuần thì giá trị mới chỉ áp dụng từ thứ 2 tuần sau, còn tuần
     * hiện tại giữ theo kế hoạch cũ.</p>
     */
    private int memberDaysPerWeek(User user) {
        return profiles.findByUserId(user.getId())
                .map(profile -> {
                    int effective = planSettings.effectiveDaysPerWeek(profile.getId());
                    // Chưa có bản ghi cấu hình -> dùng số buổi trong hồ sơ.
                    return effective > 0 ? effective : profile.getDaysPerWeek();
                })
                .filter(days -> days > 0)
                .orElse(0);
    }

    /**
     * Số buổi/tuần member vừa khai báo (mới nhất), dùng cho màn gợi ý kế hoạch.
     *
     * <p>Khác {@link #memberDaysPerWeek}: đây là giá trị member vừa nhập ở hồ sơ khảo sát,
     * áp dụng ngay chứ không đợi sang tuần sau.</p>
     */
    private int declaredDaysPerWeek(User user) {
        return profiles.findByUserId(user.getId())
                .map(profile -> {
                    int declared = planSettings.declaredDaysPerWeek(profile.getId());
                    return declared > 0 ? declared : profile.getDaysPerWeek();
                })
                .filter(days -> days > 0)
                .orElse(0);
    }

    /** Số phút mỗi buổi member chọn ở khảo sát; 0 = chưa chọn. */
    private int memberMinutesPerSession(User user) {
        return profiles.findByUserId(user.getId())
                .map(MemberProfile::getMinutesPerSession)
                .filter(minutes -> minutes > 0)
                .orElse(0);
    }

    /**
     * Template đang áp dụng cho member — nguồn duy nhất của sidebar và lịch.
     * Dùng cùng tiêu chí với {@link #planInfo(String)}: level + mục tiêu + số buổi
     * đang áp dụng + số phút member đã chọn.
     */
    private DailyPlanTemplate currentTemplate(User user) {
        return planner.pickTemplate(
                memberLevel(user).orElse(null),
                memberGoal(user).orElse(WeeklySchedulePlanner.DEFAULT_GOAL),
                memberDaysPerWeek(user),
                memberMinutesPerSession(user));
    }

    /** Số phút dùng cho mọi chip/label của lịch: ưu tiên lựa chọn của member. */
    private int displayMinutes(User user) {
        if (user == null) {
            return 30;
        }
        int fromMember = memberMinutesPerSession(user);
        if (fromMember > 0) {
            return fromMember;
        }
        DailyPlanTemplate template = currentTemplate(user);
        return template != null && template.getEstimatedMinutesPerSession() > 0
                ? template.getEstimatedMinutesPerSession()
                : 30;
    }

    /** HEALTH | SKILLS — mục tiêu đã setup trong profile, dùng cho badge sidebar. */
    private String displayGoal(User user) {
        String goal = memberGoal(user).orElse(WeeklySchedulePlanner.DEFAULT_GOAL);
        return "SKILLS".equalsIgnoreCase(goal) ? "SKILL" : goal.toUpperCase(Locale.ROOT);
    }

    /**
     * Rule nhịp tuần đang active cho member — do Content Manager cấu hình.
     *
     * <p>Rỗng khi chưa có rule cho bộ (level, mục tiêu, số buổi) — khi đó
     * {@link WeeklySchedulePlanner} chia đều các ngày trong tuần.</p>
     */
    private com.calishealth.models.WeeklyRhythmRule rhythmRule(User user) {
        String level = memberLevel(user).orElse(null);
        String goal = memberGoal(user).orElse(WeeklySchedulePlanner.DEFAULT_GOAL);
        if (level == null) {
            return null;
        }
        return planner.pickRule(level, goal, memberDaysPerWeek(user));
    }

    /** Workout hệ thống, đang publish, không phải template daily plan. */
    private List<WorkoutEntry> schedulableWorkouts() {
        return workouts.findAll().stream()
                .filter(WorkoutEntry::isActive)
                .filter(workout -> "SYSTEM".equalsIgnoreCase(workout.getSource()))
                .filter(workout -> !"DAILY_TRAINING_PLAN".equalsIgnoreCase(workout.getType()))
                .toList();
    }

    /** Chuẩn hoá về ngày 1 của tháng chứa {@code date}. */
    private LocalDate firstOfMonth(LocalDate date) {
        return date.withDayOfMonth(1);
    }

    /**
     * Dựng các entry cho một tháng từ danh sách request đã được validate.
     * Ràng buộc tuần đã được kiểm tra ở {@link #validateWeekEntries}.
     */
    /**
     * Khoá nhận diện một buổi trong tuần: ngày + mã workout.
     *
     * Dùng để ghép entry mới với entry cũ cùng buổi khi lưu lại tuần, nhờ đó giữ
     * được trạng thái, nguồn và các bài đã đổi.
     */
    private static String entryKey(LocalDate date, String workoutCode) {
        return date + "|" + (workoutCode == null ? "" : workoutCode);
    }

    private List<MemberScheduleEntry> buildEntries(
            MemberSchedule schedule,
            List<ScheduleEntryRequest> requests,
            Map<String, MemberScheduleEntry> preservedByKey) {

        if (requests == null || requests.isEmpty()) {
            return new ArrayList<>();
        }

        LocalDate monthStart = firstOfMonth(schedule.getPlanMonth());
        LocalDate nextMonthStart = monthStart.plusMonths(1);
        List<MemberScheduleEntry> entries = new ArrayList<>();

        for (ScheduleEntryRequest request : requests) {
            if (request == null || request.date() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "A date is required for every workout");
            }
            if (request.workoutCode() == null || request.workoutCode().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Choose a workout for " + request.date());
            }
            if (request.date().isBefore(monthStart) || !request.date().isBefore(nextMonthStart)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        request.date() + " is outside the month being saved");
            }

            WorkoutEntry workout = workouts.findByCode(request.workoutCode().trim())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "The workout for " + request.date() + " no longer exists"));
            if (!workout.isActive()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "\"" + workout.getName() + "\" is no longer available. Pick another workout");
            }

            // orderInDay tăng dần theo thứ tự client gửi lên trong cùng một ngày.
            int defaultOrder = (int) entries.stream()
                    .filter(entry -> entry.getScheduleDate().equals(request.date()))
                    .count();

            MemberScheduleEntry entry = new MemberScheduleEntry();
            entry.setSchedule(schedule);
            entry.setScheduleDate(request.date());
            entry.setWorkout(workout);
            entry.setOrderInDay(request.orderInDay() == null ? defaultOrder : request.orderInDay());
            // Mang theo dữ liệu riêng của member cho đúng buổi này: buổi đã tập
            // xong không bị đưa về PENDING, và các bài đã đổi dụng cụ/độ khó
            // không bị mất khi lưu lại tuần.
            MemberScheduleEntry previous = preservedByKey == null
                    ? null
                    : preservedByKey.get(entryKey(request.date(), workout.getCode()));
            if (previous == null && preservedByKey != null) {
                // Buổi tập vừa bị KÉO sang ngày khác: key theo (ngày, mã bài) đổi
                // nên không khớp nữa. Tìm theo mã bài để không mất trạng thái đã
                // tập và các bài member đã thay dụng cụ/độ khó.
                previous = preservedByKey.values().stream()
                        .filter(candidate -> workout.getCode().equals(candidate.getWorkout().getCode()))
                        .findFirst()
                        .orElse(null);
            }
            if (previous != null) {
                entry.setStatus(previous.getStatus());
                entry.setSource(previous.getSource());
                entry.setExerciseOverrides(previous.getExerciseOverrides());
            } else {
                entry.setStatus("PENDING");
                // Mọi entry lưu qua luồng gợi ý/lịch tuần đều do hệ thống sinh ra
                // -> phải tuân thủ tuyệt đối dụng cụ member và được reconcile khi đổi profile.
                entry.setSource("SYSTEM");
            }
            entries.add(entry);
        }

        entries.sort(Comparator.comparing(MemberScheduleEntry::getScheduleDate)
                .thenComparingInt(MemberScheduleEntry::getOrderInDay));
        return entries;
    }

    /**
     * Buổi tập hôm nay; {@code overrides} là map bài đã thay của entry này
     * (mã bài gốc -> mã bài dễ hơn mà member đã chọn).
     *
     * <p>{@code owned} là dụng cụ member có — dùng để điều chỉnh bài theo dụng cụ.
     * Thứ tự ưu tiên: bài member đã tự thay > bài điều chỉnh theo dụng cụ > bài gốc.</p>
     *
     * <p>Chỉ buổi do HỆ THỐNG sinh ({@code source = SYSTEM}) mới được điều chỉnh theo
     * dụng cụ. Buổi member tự xếp ({@code MANUAL}) là công sức của họ nên giữ nguyên —
     * kể cả khi bài trong buổi đó cần dụng cụ họ chưa có, thì buổi tập vẫn hiện
     * bình thường và chỉ có cây tiến trình mới gắn cờ thiếu dụng cụ.</p>
     */
    private TodayWorkoutResponse toTodayWorkout(MemberScheduleEntry entry, Map<String, String> overrides,
                                                 List<String> owned, Long memberId, int minutes) {
        WorkoutEntry workout = entry.getWorkout();
        // MỌI workout (kể cả MANUAL/unsaved) do hệ thống gợi ý đều phải sạch dụng cụ.
        // Riêng bài member chủ động swap (exercise_overrides) được giữ lại kèm cảnh báo vàng.
        AdaptationResult adaptation = compliance.adaptStrict(workout, owned, memberId);
        java.util.Set<String> dropped = adaptation == null ? java.util.Set.of() : adaptation.dropped();
        List<TodayExerciseResponse> exercises = workout.getExercises().stream()
                .filter(java.util.Objects::nonNull)
                .filter(item -> item.getExercise() != null)
                // Bài member đã swap được giữ lại kèm cảnh báo vàng; bài hệ thống bị drop thì loại.
                .filter(item -> !dropped.contains(item.getExercise().getCode())
                        || overrides.containsKey(item.getExercise().getCode()))
                .map(item -> toTodayExercise(item, overrides.get(item.getExercise().getCode()),
                        adaptation, owned))
                .toList();
        return new TodayWorkoutResponse(
                entry.getScheduleDate(),
                workout.getCode(),
                workout.getName(),
                workout.getNameVi(),
                workout.getLevel(),
                primaryCategory(workout),
                minutes,
                exercises.size(),
                entry.getStatus(),
                exercises);
    }

    /**
     * Một bài trong workout. {@code replacementCode} là bài dễ hơn member đã
     * thay cho bài gốc; null = giữ nguyên bài gốc.
     *
     * <p>Nếu member đã tự thay bài thì lựa chọn của member thắng — không điều
     * chỉnh theo dụng cụ nữa (nguyên tắc "giữ nguyên phần member đã tự xếp").</p>
     */
    private TodayExerciseResponse toTodayExercise(WorkoutExerciseItem item, String replacementCode,
                                                  AdaptationResult adaptation, List<String> owned) {
        Exercise exercise = item.getExercise();
        String originalCode = item.getExercise().getCode();
        boolean memberSwapped = replacementCode != null && !replacementCode.isBlank();
        if (memberSwapped) {
            Exercise replacement = exercises.findByCode(replacementCode).orElse(null);
            if (replacement != null) {
                exercise = replacement;
            }
        }
        AdaptedExercise detail = adaptation == null ? null : adaptation.details().get(originalCode);
        if (!memberSwapped && detail != null && detail.adapted()) {
            // Bài đã được điều chỉnh theo dụng cụ -> hiện bài thay thế.
            Exercise replacement = exercises.findByCode(detail.exerciseCode()).orElse(null);
            if (replacement != null) {
                exercise = replacement;
            }
        }
        // Bài member chủ động swap thiếu dụng cụ: giữ lại nhưng gắn cảnh báo vàng.
        boolean swapMissingEquipment = memberSwapped
                && !compliance.exerciseAllowed(exercise, owned);
        boolean hold = "HOLD".equalsIgnoreCase(exercise.getCategory());
        // Bài chưa khai báo cấu hình riêng trong workout thì lấy mặc định của bài.
        Integer reps = item.getReps() != null ? item.getReps() : exercise.getDefaultReps();
        Integer durationSeconds = item.getDurationSeconds() != null
                ? item.getDurationSeconds()
                : exercise.getDuration();
        return new TodayExerciseResponse(
                exercise.getCode(),
                exercise.getName(),
                hold ? "HOLD" : "REPS",
                muscleGroupLabel(exercise),
                Math.max(item.getSets(), 1),
                hold ? null : reps,
                hold ? durationSeconds : null,
                item.getRestSeconds(),
                item.getExercise().getCode(),
                item.getExercise().getName(),
                EquipmentCodes.normalise(exercise.getEquipment()),
                swapMissingEquipment ? EquipmentCodes.normalise(exercise.getEquipment())
                        : (detail == null ? null : detail.requiredEquipment()),
                detail != null && detail.adapted(),
                (detail != null && detail.equipmentMissing()) || swapMissingEquipment,
                swapMissingEquipment ? "Missing " + EquipmentCodes.normalise(exercise.getEquipment())
                        : (detail == null ? null : detail.adaptReason()),
                exercise.getNameVi(),
                item.getExercise().getNameVi());
    }

    /** "Chest · Arms"; null khi bài chưa gắn muscle group nào. */
    private String muscleGroupLabel(Exercise exercise) {
        String joined = exercise.getMuscleGroups().stream()
                .map(link -> link.getMuscleGroup().getName())
                .filter(name -> name != null && !name.isBlank())
                .distinct()
                .reduce((first, second) -> first + " · " + second)
                .orElse("");
        return joined;
    }

    private MemberScheduleResponse toResponse(MemberSchedule schedule) {
        User user = schedule.getUser();
        List<String> owned = memberEquipment(user);
        int minutes = user == null ? 30 : displayMinutes(user);
        List<ScheduleEntryResponse> entries = schedule.getEntries().stream()
                .sorted(Comparator.comparing(MemberScheduleEntry::getScheduleDate)
                        .thenComparingInt(MemberScheduleEntry::getOrderInDay))
                .map(entry -> toEntryResponse(entry, minutes, owned))
                .toList();

        int plannedDays = (int) entries.stream()
                .map(ScheduleEntryResponse::date)
                .distinct()
                .count();

        DailyPlanTemplate template = schedule.getTemplate();
        return new MemberScheduleResponse(
                schedule.getId(),
                schedule.getPlanMonth(),
                template == null ? null : template.getCode(),
                template == null ? null : template.getName(),
                entries,
                plannedDays,
                entries.size(),
                schedule.getCreatedAt(),
                schedule.getUpdatedAt());
    }

    private ScheduleEntryResponse toEntryResponse(MemberScheduleEntry entry, int minutes, List<String> owned) {
        WorkoutEntry workout = entry.getWorkout();
        Map<String, String> overrides = overridesOf(entry);
        // Chip lịch tháng chỉ cần tên bài + cấu hình, không cần điều chỉnh dụng cụ.
        AdaptationResult adaptation = AdaptationResult.empty();
        List<TodayExerciseResponse> exercises = workout.getExercises().stream()
                .filter(java.util.Objects::nonNull)
                .filter(item -> item.getExercise() != null)
                .map(item -> toTodayExercise(item, overrides.get(item.getExercise().getCode()),
                        adaptation, owned))

                .toList();
        return new ScheduleEntryResponse(
                entry.getId(),
                entry.getScheduleDate(),
                workout.getCode(),
                workout.getName(),
                workout.getLevel(),
                primaryCategory(workout),
                minutes,
                exercises.size(),
                entry.getOrderInDay(),
                entry.getStatus(),
                entry.getSource(),
                exercises);
    }

    private AvailableWorkoutResponse toWorkoutCard(WorkoutEntry workout, int minutes, String goal) {
        List<String> categories = workout.getExercises().stream()
                .filter(java.util.Objects::nonNull)
                .map(WorkoutExerciseItem::getExercise)
                .filter(java.util.Objects::nonNull)
                .map(Exercise::getType)
                .filter(type -> type != null && !type.isBlank())
                .map(type -> type.toUpperCase(Locale.ROOT))
                .distinct()
                .sorted()
                .toList();

        List<String> muscles = workout.getExercises().stream()
                .filter(java.util.Objects::nonNull)
                .map(WorkoutExerciseItem::getExercise)
                .filter(java.util.Objects::nonNull)
                .flatMap(exercise -> exercise.getMuscleGroups().stream())
                .map(link -> link.getMuscleGroup().getName())
                .filter(name -> name != null && !name.isBlank())
                .distinct()
                .sorted()
                .toList();

        return new AvailableWorkoutResponse(
                workout.getCode(),
                workout.getName(),
                workout.getLevel(),
                goal,
                minutes,
                workout.getExercises().size(),
                categories,
                muscles);
    }

    /**
     * HEALTH hoặc SKILL để FE tô màu badge/chip. Workout trộn lẫn vẫn mang tính chất
     * kỹ năng nên SKILL được ưu tiên; mặc định HEALTH khi không xác định được.
     */
    private String primaryCategory(WorkoutEntry workout) {
        List<String> types = workout.getExercises().stream()
                .filter(java.util.Objects::nonNull)
                .map(WorkoutExerciseItem::getExercise)
                .filter(java.util.Objects::nonNull)
                .map(Exercise::getType)
                .filter(type -> type != null && !type.isBlank())
                .map(type -> type.toUpperCase(Locale.ROOT))
                .toList();

        if (types.contains(CATEGORY_SKILL)) {
            return CATEGORY_SKILL;
        }
        if (types.contains(CATEGORY_HEALTH)) {
            return CATEGORY_HEALTH;
        }
        return CATEGORY_HEALTH;
    }

    /**
     * Ước lượng thời lượng workout (phút) từ cấu hình bài tập:
     * mỗi hiệp = reps * 3s (hoặc durationSeconds) + nghỉ giữa các hiệp.
     */
    private int estimatedMinutes(WorkoutEntry workout) {
        List<WorkoutExerciseItem> items = workout.getExercises();
        if (items.isEmpty()) {
            return 0;
        }

        int totalSeconds = 0;
        for (WorkoutExerciseItem item : items) {
            if (item == null) {
                continue;
            }
            int sets = Math.max(item.getSets(), 1);
            totalSeconds += sets * secondsPerSet(item);
            totalSeconds += Math.max(sets - 1, 0) * item.getRestSeconds();
        }

        // Cùng công thức với LibraryWorkoutService / migration V147 (CEIL) để chip
        // trong lịch không lệch 1 phút với thời lượng đã lưu ở thư viện.
        return (int) Math.max(1, Math.ceil(totalSeconds / 60.0));
    }

    private int secondsPerSet(WorkoutExerciseItem item) {
        if (item.getReps() != null && item.getReps() > 0) {
            return item.getReps() * SECONDS_PER_REP;
        }
        if (item.getDurationSeconds() != null && item.getDurationSeconds() > 0) {
            return item.getDurationSeconds();
        }
        Integer fallback = item.getExercise() == null ? null : item.getExercise().getDuration();
        if (fallback != null && fallback > 0) {
            return fallback;
        }
        return DEFAULT_SET_SECONDS;
    }
}
