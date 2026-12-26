package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSchedule;
import com.calishealth.models.MemberScheduleEntry;
import com.calishealth.models.User;
import com.calishealth.models.WeeklyRhythmRule;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberScheduleRepository;
import com.calishealth.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Dựng kế hoạch tập cho member từ thông tin hồ sơ (level + số buổi/tuần + mục tiêu).
 *
 * <p><b>Vì sao cần lớp này?</b> Trước đây kế hoạch tập chỉ được sinh ra từ khảo sát
 * onboarding. Nay member điền đủ thông tin ở màn Profile (level, số buổi/tuần, mục tiêu)
 * thì cũng có kế hoạch tập ngay mà không cần làm khảo sát.</p>
 *
 * <p><b>Tiêu chí chọn kế hoạch GIỐNG HỆT</b> đường khảo sát
 * ({@link WeeklySchedulePlanner}):
 * <ol>
 *   <li>Level của member khớp {@code template.level}.</li>
 *   <li>Mục tiêu của member khớp {@code template.goal} (thiếu thì coi như {@code HEALTH}).</li>
 *   <li>Số buổi/tuần: ưu tiên template có đúng số buổi, không có thì lấy template
 *       cùng level + mục tiêu có số buổi gần nhất.</li>
 * </ol>
 *
 * <p>Ngày tập trong tuần lấy từ <b>nhịp tuần</b> do Content Manager cấu hình
 * ({@link WeeklyRhythmRule}); khi chưa có rule thì hệ thống chia đều các ngày
 * trong tuần — đây là mặc định, không phải quy tắc nghiệp vụ.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class MemberPlanBuilderService {
    /** Thứ trong tuần, thứ hai trước — dùng để trải đều ngày tập khi chưa có rule. */
    private static final int DAYS_IN_WEEK = 7;

    /** Buổi do hệ thống sinh từ kế hoạch. */
    private static final String SOURCE_SYSTEM = "SYSTEM";
    /**
     * Buổi do hệ thống sinh trước đó, đã bị kế hoạch mới thay thế nhưng vẫn giữ
     * lại để member có thể chọn tập nếu muốn ("nửa mới nửa cũ").
     */
    private static final String SOURCE_SYSTEM_OPTIONAL = "SYSTEM_OPTIONAL";
    /** Buổi member tự xếp. */
    private static final String SOURCE_MANUAL = "MANUAL";

    private final DailyPlanTemplateRepository templates;
    private final MemberScheduleRepository schedules;
    private final MemberProfileRepository profiles;
    private final UserRepository users;
    private final WeeklySchedulePlanner planner;
    private final MemberPlanSettingsService planSettings;
    private final EquipmentAdapterService equipmentAdapter;
    private final WorkoutVariantResolver variantResolver;
    private final Clock clock;

    /** Hôm nay theo đồng hồ đã tiêm (test cố định được Thứ trong tuần, tránh fail cuối tuần). */
    private LocalDate today() {
        return WeeklyRhythm.today(clock);
    }

    /**
     * Dựng lịch tập cho tuần hiện tại từ hồ sơ member.
     *
     * <p>Hàm này <b>không ghi đè</b> lịch member đã xếp tay: nếu một ngày đã có
     * buổi tập thì giữ nguyên, chỉ bổ sung những ngày còn trống.</p>
     *
     * @param email email member
     * @return true nếu đã dựng được lịch, false nếu không đủ thông tin hoặc không có template
     */
    @Transactional
    public boolean buildFromProfile(String email) {
        return buildFromProfile(email, false);
    }

    /**
     * Như {@link #buildFromProfile(String)} nhưng khi {@code equipmentChanged} thì
     * xoá các buổi hệ thống cũ không còn dùng được với dụng cụ mới trước khi
     * dựng lại lịch (thay vì giữ lại dưới dạng {@code SYSTEM_OPTIONAL}).
     */
    @Transactional
    public boolean buildFromProfile(String email, boolean equipmentChanged) {
        User user = users.findByEmail(email).orElse(null);
        if (user == null) {
            return false;
        }
        MemberProfile profile = profiles.findByUser_Id(user.getId()).orElse(null);
        if (profile == null) {
            return false;
        }
        // Thay doi cho tuần sau da den han -> ap dung truoc khi dung so buoi.
        planSettings.applyPendingIfDue(profile);

        DailyPlanTemplate template = pickTemplate(profile);
        if (template == null) {
            log.info("No active daily plan template for member {} level {} goal {}",
                    user.getId(), levelName(profile), goalOf(profile));
            return false;
        }
        List<String> owned = ownedEquipment(profile);
        Map<LocalDate, WorkoutEntry> plan = spreadTrainingDays(template, today(),
                rhythmRule(profile), owned, user.getId());
        if (equipmentChanged) {
            // Doi dung cu: cac buoi he thong cu (SYSTEM va SYSTEM_OPTIONAL) chua
            // tap tu hom nay tro di khong con dung duoc nua -> xoa sach truoc khi
            // dung lai theo dung cu moi, tranh member thay bai can day khang luc
            // da bo chon van con trong lich ("nủa moi nủa cu").
            purgePendingSystemEntries(user, today());
        }
        if (plan.isEmpty()) {
            return false;
        }
        applyToSchedule(user, template, plan, equipmentChanged);
        return true;
    }

    /**
     * Xoa cac buoi he thong chua tap (SYSTEM / SYSTEM_OPTIONAL, PENDING) chua
     * cac ngay tu {@code from} tro di. Buoo MANUAL va buoi da COMPLETED/SKIPPED
     * la du lieu that cua member -> giu nguyen.
     */
    private void purgePendingSystemEntries(User user, LocalDate from) {
        if (user == null || from == null) {
            return;
        }
        for (MemberSchedule schedule : schedules.findByUserIdOrderByPlanMonthDesc(user.getId())) {
            List<MemberScheduleEntry> stale = schedule.getEntries().stream()
                    .filter(entry -> entry.getScheduleDate() != null
                            && !entry.getScheduleDate().isBefore(from))
                    .filter(entry -> isSource(entry, SOURCE_SYSTEM)
                            || isSource(entry, SOURCE_SYSTEM_OPTIONAL))
                    .filter(entry -> !isDone(entry))
                    .toList();
            if (stale.isEmpty()) {
                continue;
            }
            stale.forEach(schedule.getEntries()::remove);
            schedules.save(schedule);
            log.info("Removed {} stale system workout(s) after equipment change for member {}",
                    stale.size(), user.getId());
        }
    }

    /**
     * Dựng sẵn lịch cho tuần đang bắt đầu của member.
     *
     * <p>Dùng bởi job thứ 2 00:00: khi số buổi/tuần mới bắt đầu áp dụng, lịch
     * của tuần mới được dựng sẵn để member mở app là thấy đúng kế hoạch, không
     * phải tự xếp lại từ đầu.</p>
     *
     * <p>Job chạy ĐÚNG thứ 2 nên tuần cần dựng là tuần chứa hôm nay. Trước đây
     * hàm luôn dùng {@link WeeklyRhythm#nextMonday(LocalDate)}, mà vào thứ 2 thì
     * hàm đó trả về thứ 2 của TUẦN SAU — buổi tập bị gắn vào tuần chưa tới.
     * </p>
     *
     * @param profile hồ sơ member
     * @return true nếu dựng được lịch
     */
    @Transactional
    public boolean buildForNextWeek(MemberProfile profile) {
        if (profile == null) {
            return false;
        }
        DailyPlanTemplate template = pickTemplate(profile);
        if (template == null) {
            return false;
        }
        LocalDate today = today();
        // Thứ 2 -> tuần mới bắt đầu ngay hôm nay; các ngày khác -> dựng trước tuần sau.
        LocalDate weekStart = WeeklyRhythm.isMonday(today)
                ? WeeklyRhythm.weekStart(today)
                : WeeklyRhythm.nextMonday(today);
        // Dọn các buổi SYSTEM chưa tập mà lần chạy lỗi trước đã gắn vào tuần
        // CHƯA TỚI (bug luôn dùng nextMonday kể cả khi hôm nay là thứ 2).
        removeFutureSystemEntries(profile.getUser(), weekStart.plusWeeks(1));
        Map<LocalDate, WorkoutEntry> plan =
                spreadTrainingDays(template, weekStart, rhythmRule(profile), ownedEquipment(profile),
                        profile.getUser() == null ? null : profile.getUser().getId());
        if (plan.isEmpty()) {
            return false;
        }
        applyToSchedule(profile.getUser(), template, plan);
        return true;
    }

    /**
     * Xoá các buổi do hệ thống sinh ở các tuần SAU {@code firstKeptWeek}.
     *
     * <p>Chỉ xoá buổi {@code SYSTEM} còn {@code PENDING}: buổi member tự xếp
     * ({@code MANUAL}) hoặc đã tập xong là dữ liệu thật, không đụng tới.</p>
     */
    private void removeFutureSystemEntries(User user, LocalDate firstKeptWeek) {
        for (MemberSchedule schedule : schedules.findByUserIdOrderByPlanMonthDesc(user.getId())) {
            List<MemberScheduleEntry> stale = schedule.getEntries().stream()
                    .filter(entry -> entry.getScheduleDate() != null
                            && !entry.getScheduleDate().isBefore(firstKeptWeek))
                    .filter(entry -> isSource(entry, SOURCE_SYSTEM))
                    .filter(entry -> !isDone(entry))
                    .toList();
            if (stale.isEmpty()) {
                continue;
            }
            stale.forEach(schedule.getEntries()::remove);
            schedules.save(schedule);
            log.info("Removed {} system workout(s) wrongly placed in a future week for member {}",
                    stale.size(), user.getId());
        }
    }

    /**
     * Template phù hợp với hồ sơ member — cùng tiêu chí với đường khảo sát.
     *
     * @param profile hồ sơ member
     * @return template phù hợp, null nếu không có
     */
    public DailyPlanTemplate pickTemplate(MemberProfile profile) {
        if (profile == null) {
            return null;
        }
        String level = levelName(profile);
        if (level == null || level.isBlank()) {
            return null;
        }
        return planner.pickTemplate(level, goalOf(profile), effectiveDays(profile),
                profile.getMinutesPerSession());
    }

    /**
     * Rule nhịp tuần đang active cho member (null khi chưa có).
     */
    public WeeklyRhythmRule rhythmRule(MemberProfile profile) {
        if (profile == null) {
            return null;
        }
        String level = levelName(profile);
        if (level == null || level.isBlank()) {
            return null;
        }
        return planner.pickRule(level, goalOf(profile), effectiveDays(profile));
    }

    /** Số buổi/tuần ĐANG áp dụng (chưa phải giá trị member vừa khai ở profile). */
    private int effectiveDays(MemberProfile profile) {
        return planSettings.effectiveDaysPerWeek(profile.getId());
    }

    /**
     * Trải các ngày tập của template ra ngày cụ thể trong tuần chứa {@code reference}.
     *
     * <p>Ngày tập đã trôi qua được dồn sang ngày trống gần nhất phía sau, và mỗi
     * workout chỉ xuất hiện một lần trong tuần (giống màn lịch ở client).</p>
     *
     * @param template  template đã chọn
     * @param reference ngày tham chiếu (thường là hôm nay)
     * @param rule      rule nhịp tuần (null = chia đều mặc định)
     * @return map ngày -> workout cần tập, theo thứ tự ngày tăng dần
     */
    private List<String> ownedEquipment(MemberProfile profile) {
        return profile == null
                ? List.of()
                : EquipmentCodes.parse(profile.getAvailableEquipment());
    }

    /**
     * Buổi có dùng được với dụng cụ member không.
     *
     * <p>Dùng adapter strict: bài cần dụng cụ member không có mà không thay thế
     * được nằm trong {@code dropped}. Nếu MỌI bài đều bị drop thì buổi đó vô
     * dụng — bỏ hẳn, không xếp buổi rỗng vào lịch.</p>
     */
    private boolean usableWorkout(WorkoutEntry workout, List<String> owned, Long memberId) {
        if (workout == null) {
            return false;
        }
        AdaptationResult adapted = equipmentAdapter.adapt(workout, owned, memberId, true);
        if (adapted == null) {
            // Adapter bị stub trong test -> giữ hành vi cũ.
            return true;
        }
        int total = workout.getExercises() == null ? 0 : workout.getExercises().size();
        return total - adapted.dropped().size() > 0;
    }

    private Map<LocalDate, WorkoutEntry> spreadTrainingDays(
            DailyPlanTemplate template, LocalDate reference, WeeklyRhythmRule rule,
            List<String> owned, Long memberId) {
        List<DailyPlanDay> days = template.getDays().stream()
                .sorted(java.util.Comparator.comparingInt(DailyPlanDay::getDayNumber))
                .toList();
        if (days.isEmpty()) {
            return Map.of();
        }
        LocalDate weekStart = WeeklyRhythm.weekStart(reference);
        LocalDate[] weekDates = new LocalDate[DAYS_IN_WEEK];
        for (int index = 0; index < DAYS_IN_WEEK; index += 1) {
            weekDates[index] = weekStart.plusDays(index);
        }

        Set<LocalDate> taken = new HashSet<>();
        Set<String> usedCodes = new HashSet<>();
        Map<LocalDate, WorkoutEntry> result = new LinkedHashMap<>();
        Map<String, WorkoutEntry> variants = variantResolver.resolveAll(
                days.stream().map(DailyPlanDay::getWorkout).filter(java.util.Objects::nonNull).toList(),
                template, owned);
        int total = days.size();

        // Thứ trong tuần của mỗi buổi tập: theo rule của Content Manager, không
        // có rule thì chia đều.
        List<DayOfWeek> weekdays = planner.weekdaysFor(total, template.getDaysPerWeek(), rule);

        for (int index = 0; index < total; index += 1) {
            WorkoutEntry base = days.get(index).getWorkout();
            if (base == null || base.getCode() == null) {
                continue;
            }
            WorkoutEntry workout = variants.getOrDefault(base.getCode(), base);
            if (workout == null || workout.getCode() == null) {
                continue;
            }
            // Không xếp buổi mà member không thể tập được với dụng cụ đang có.
            if (!usableWorkout(workout, owned, memberId)) {
                continue;
            }
            if (!usedCodes.add(workout.getCode())) {
                // Mỗi workout chỉ xuất hiện một lần trong tuần.
                continue;
            }
            DayOfWeek weekday = weekdays.get(Math.min(index, weekdays.size() - 1));
            int weekdayIndex = weekday.getValue() - 1;
            LocalDate slot = weekDates[weekdayIndex];
            if (slot == null || slot.isBefore(reference) || taken.contains(slot)) {
                // Ngày đã trôi qua hoặc đã có buổi tập khác -> dồn sang ngày trống gần nhất.
                slot = null;
                for (LocalDate candidate : weekDates) {
                    if (candidate != null && !candidate.isBefore(reference) && !taken.contains(candidate)) {
                        slot = candidate;
                        break;
                    }
                }
            }
            if (slot == null) {
                continue;
            }
            taken.add(slot);
            result.put(slot, workout);
        }
        return result;
    }

    /**
     * Ghi các ngày tập vào lịch của member (lịch tháng chứa các ngày đó).
     *
     * <p>Quy tắc cho từng ngày:</p>
     * <ul>
     *   <li>Ngày trống -> thêm buổi mới ({@code SYSTEM}).</li>
     *   <li>Đã có buổi {@code MANUAL} -> giữ nguyên, không ghi đè (công sức member).</li>
     *   <li>Đã có buổi {@code SYSTEM} cùng workout -> bỏ qua.</li>
     *   <li>Đã có buổi {@code SYSTEM} KHÁC workout và chưa tập -> buổi cũ chuyển
     *       thành {@code SYSTEM_OPTIONAL} (vẫn còn trong lịch để member chọn tập
     *       "nửa mới nửa cũ" nếu muốn), rồi thêm buổi mới. Nhờ vậy đổi mục đích /
     *       level / dụng cụ / số phút áp dụng NGAY mà không xoá bài cũ.</li>
     * </ul>
     *
     * <p>Số buổi/tuần không đổi ở đây: giá trị đang áp dụng đã được
     * {@code effectiveDaysPerWeek} quyết định (có thể đang chờ tuần sau).</p>
     */
    private void applyToSchedule(User user, DailyPlanTemplate template,
                                 Map<LocalDate, WorkoutEntry> plan) {
        applyToSchedule(user, template, plan, false);
    }

    private void applyToSchedule(User user, DailyPlanTemplate template,
                                 Map<LocalDate, WorkoutEntry> plan, boolean equipmentChanged) {
        for (Map.Entry<LocalDate, WorkoutEntry> item : plan.entrySet()) {
            LocalDate date = item.getKey();
            MemberSchedule schedule = findOrCreateSchedule(user, date.withDayOfMonth(1));
            List<MemberScheduleEntry> sameDay = schedule.getEntries().stream()
                    .filter(entry -> entry.getScheduleDate().equals(date))
                    .toList();
            boolean hasManual = sameDay.stream().anyMatch(entry -> isSource(entry, SOURCE_MANUAL));
            if (hasManual) {
                // Member tự xếp buổi này -> giữ nguyên.
                continue;
            }
            boolean alreadyPlanned = sameDay.stream()
                    .anyMatch(entry -> isSource(entry, SOURCE_SYSTEM)
                            && entry.getWorkout() != null
                            && entry.getWorkout().getCode().equals(item.getValue().getCode()));
            if (alreadyPlanned) {
                continue;
            }
            // Buổi SYSTEM cũ (chưa tập): đổi dụng cụ -> XOÁ hẳn (member không có
            // dụng cụ thì không được thấy buổi cũ nữa); đổi cấu hình khác -> giữ
            // lại dưới dạng optional ("nửa mới nửa cũ").
            boolean changed = false;
            for (MemberScheduleEntry entry : sameDay) {
                if (equipmentChanged) {
                    if ((isSource(entry, SOURCE_SYSTEM) || isSource(entry, SOURCE_SYSTEM_OPTIONAL))
                            && !isDone(entry)) {
                        schedule.getEntries().remove(entry);
                        changed = true;
                    }
                    continue;
                }
                if (!isSource(entry, SOURCE_SYSTEM) || isDone(entry)) {
                    continue;
                }
                if (isSource(entry, SOURCE_SYSTEM_OPTIONAL)) {
                    schedule.getEntries().remove(entry);
                } else {
                    entry.setSource(SOURCE_SYSTEM_OPTIONAL);
                }
                changed = true;
            }
            MemberScheduleEntry entry = new MemberScheduleEntry();
            entry.setSchedule(schedule);
            entry.setScheduleDate(date);
            entry.setWorkout(item.getValue());
            entry.setOrderInDay(nextOrderInDay(sameDay));
            entry.setStatus("PENDING");
            // Do hệ thống sinh -> khi member đổi cấu hình thì buổi này
            // có thể bị thay bằng buổi mới (buổi member tự xếp thì giữ nguyên).
            entry.setSource(SOURCE_SYSTEM);
            schedule.getEntries().add(entry);
            schedules.save(schedule);
            if (changed) {
                log.info("Kept superseded system workouts as optional on {} for member {}",
                        date, user.getId());
            }
        }
    }

    private static boolean isSource(MemberScheduleEntry entry, String source) {
        return source.equalsIgnoreCase(entry.getSource());
    }

    /** Buổi đã tập xong / bỏ qua là lịch sử, không đổi nhãn. */
    private static boolean isDone(MemberScheduleEntry entry) {
        return "COMPLETED".equalsIgnoreCase(entry.getStatus())
                || "SKIPPED".equalsIgnoreCase(entry.getStatus());
    }

    private static int nextOrderInDay(List<MemberScheduleEntry> sameDay) {
        return sameDay.stream().mapToInt(MemberScheduleEntry::getOrderInDay).max().orElse(-1) + 1;
    }

    /** Lịch tháng của member, tạo mới nếu chưa có. */
    private MemberSchedule findOrCreateSchedule(User user, LocalDate month) {
        return schedules.findByUserIdAndPlanMonth(user.getId(), month)
                .orElseGet(() -> {
                    MemberSchedule created = new MemberSchedule();
                    created.setUser(user);
                    created.setPlanMonth(month);
                    return created;
                });
    }

    /** Tên level của member (null khi chưa xác định). */
    private static String levelName(MemberProfile profile) {
        return profile.getFitnessLevel() == null ? null : profile.getFitnessLevel().getName();
    }

    /** Mục tiêu của member: {@code HEALTH} (mặc định) hoặc {@code SKILLS}. */
    private static String goalOf(MemberProfile profile) {
        return WeeklySchedulePlanner.normaliseGoal(profile.getGoals());
    }
}
