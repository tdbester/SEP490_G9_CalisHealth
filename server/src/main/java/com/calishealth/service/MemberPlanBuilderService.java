package com.calishealth.service;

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

    private final DailyPlanTemplateRepository templates;
    private final MemberScheduleRepository schedules;
    private final MemberProfileRepository profiles;
    private final UserRepository users;
    private final WeeklySchedulePlanner planner;
    private final MemberPlanSettingsService planSettings;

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
        Map<LocalDate, WorkoutEntry> plan =
                spreadTrainingDays(template, WeeklyRhythm.today(), rhythmRule(profile));
        if (plan.isEmpty()) {
            return false;
        }
        applyToSchedule(user, template, plan);
        return true;
    }

    /**
     * Dựng sẵn lịch cho TUẦN SAU của member.
     *
     * <p>Dùng bởi job thứ 2 00:00: khi số buổi/tuần mới bắt đầu áp dụng, lịch
     * của tuần mới được dựng sẵn để member mở app là thấy đúng kế hoạch, không
     * phải tự xếp lại từ đầu.</p>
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
        LocalDate nextMonday = WeeklyRhythm.nextMonday(WeeklyRhythm.today());
        Map<LocalDate, WorkoutEntry> plan =
                spreadTrainingDays(template, nextMonday, rhythmRule(profile));
        if (plan.isEmpty()) {
            return false;
        }
        applyToSchedule(profile.getUser(), template, plan);
        return true;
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
    private Map<LocalDate, WorkoutEntry> spreadTrainingDays(
            DailyPlanTemplate template, LocalDate reference, WeeklyRhythmRule rule) {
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
        int total = days.size();

        // Thứ trong tuần của mỗi buổi tập: theo rule của Content Manager, không
        // có rule thì chia đều.
        List<DayOfWeek> weekdays = planner.weekdaysFor(total, template.getDaysPerWeek(), rule);

        for (int index = 0; index < total; index += 1) {
            WorkoutEntry workout = days.get(index).getWorkout();
            if (workout == null || workout.getCode() == null) {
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
     * <p>Ngày đã có buổi tập thì giữ nguyên — không ghi đè lịch member tự xếp.</p>
     */
    private void applyToSchedule(User user, DailyPlanTemplate template,
                                 Map<LocalDate, WorkoutEntry> plan) {
        for (Map.Entry<LocalDate, WorkoutEntry> item : plan.entrySet()) {
            LocalDate date = item.getKey();
            MemberSchedule schedule = findOrCreateSchedule(user, date.withDayOfMonth(1));
            boolean hasEntry = schedule.getEntries().stream()
                    .anyMatch(entry -> entry.getScheduleDate().equals(date));
            if (hasEntry) {
                continue;
            }
            MemberScheduleEntry entry = new MemberScheduleEntry();
            entry.setSchedule(schedule);
            entry.setScheduleDate(date);
            entry.setWorkout(item.getValue());
            entry.setOrderInDay(0);
            entry.setStatus("PENDING");
            // Do hệ thống sinh -> khi member đổi số buổi/tuần thì buổi này
            // có thể bị thay bằng buổi mới (buổi member tự xếp thì giữ nguyên).
            entry.setSource("SYSTEM");
            schedule.getEntries().add(entry);
            schedules.save(schedule);
        }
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
