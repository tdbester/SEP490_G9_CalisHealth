package com.calishealth.service;

import com.calishealth.dtos.MemberScheduleDtos.SuggestedDayResponse;
import com.calishealth.dtos.MemberScheduleDtos.SuggestedWeekResponse;
import com.calishealth.models.DailyPlanDay;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSchedule;
import com.calishealth.models.MemberScheduleEntry;
import com.calishealth.models.User;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberScheduleRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Lưu sẵn lịch tập theo gợi ý của hệ thống khi member hoàn thành khảo sát.
 *
 * <p>Yêu cầu nghiệp vụ: sau khi khảo sát, màn "Workout schedule" phải có sẵn lịch
 * gợi ý (buổi tập theo Daily Training Plan Template + nhịp tuần). Member vẫn
 * kéo thả bình thường, và phần member tự xếp không bị ghi đè.</p>
 */
@ExtendWith(MockitoExtension.class)
class MemberScheduleSuggestedPlanTest {
    private static final String EMAIL = "member@example.com";

    @Mock
    private MemberScheduleRepository schedules;
    @Mock
    private WorkoutRepository workouts;
    @Mock
    private DailyPlanTemplateRepository templates;
    @Mock
    private MemberProfileRepository profiles;
    @Mock
    private UserRepository users;
    @Mock
    private MemberPlanSettingsService planSettings;

    private MemberScheduleService service;

    @BeforeEach
    void setUp() {
        WeeklySchedulePlanner planner = new WeeklySchedulePlanner(templates,
                mock(com.calishealth.repository.WeeklyRhythmRuleRepository.class),
                mock(ExerciseRepository.class),
                mock(EquipmentAdapterService.class),
                mock(WorkoutVariantResolver.class), lenientCompliance());
        service = new MemberScheduleService(schedules, workouts, templates, profiles, users,
                mock(ExerciseRepository.class), mock(WorkoutRegressionService.class), planner, planSettings,
                mock(EquipmentAdapterService.class),
                mock(com.calishealth.repository.SurveySessionRepository.class),
                mock(WorkoutVariantResolver.class), lenientCompliance(), mock(com.calishealth.repository.TodayTrainingRepository.class));
        lenient().when(planSettings.effectiveDaysPerWeek(anyLong())).thenReturn(0);
    }

    // ------------------------------------------------------------------ helpers

    private static User member() {
        User user = new User();
        user.setId(7L);
        user.setEmail(EMAIL);
        return user;
    }

    private void stubMember(String level, int daysPerWeek) {
        MemberProfile profile = new MemberProfile();
        profile.setId(11L);
        profile.setUser(member());
        profile.setDaysPerWeek(daysPerWeek);
        if (level != null) {
            FitnessLevel fitnessLevel = new FitnessLevel();
            fitnessLevel.setId(1L);
            fitnessLevel.setName(level);
            profile.setFitnessLevel(fitnessLevel);
        }
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member()));
        when(profiles.findByUserId(7L)).thenReturn(Optional.of(profile));
    }

    private static WorkoutEntry workout(String code) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setCode(code);
        workout.setName("Workout " + code);
        workout.setLevel("Beginner");
        workout.setSource("SYSTEM");
        workout.setTemplateStatus("PUBLISHED");
        workout.setExercises(List.of());
        return workout;
    }

    private static DailyPlanTemplate template(String code, int daysPerWeek) {
        DailyPlanTemplate template = new DailyPlanTemplate();
        template.setId(1L);
        template.setCode(code);
        template.setName("Plan " + code);
        template.setLevel("Beginner");
        template.setGoal("HEALTH");
        template.setDaysPerWeek(daysPerWeek);
        template.setActive(true);
        template.setUpdatedAt(LocalDateTime.of(2026, 1, 1, 0, 0));
        List<DailyPlanDay> days = new ArrayList<>();
        for (int index = 1; index <= daysPerWeek; index += 1) {
            DailyPlanDay day = new DailyPlanDay();
            day.setDayNumber(index);
            day.setWorkout(workout("W" + index));
            days.add(day);
        }
        template.setDays(days);
        return template;
    }

    /** Ngày trong tuần này nhưng chưa trôi qua. */
    private static LocalDate upcomingDay(int offsetFromToday) {
        LocalDate today = LocalDate.now();
        LocalDate monday = today.with(DayOfWeek.MONDAY);
        for (int offset = 0; offset < 7; offset += 1) {
            LocalDate candidate = monday.plusDays(offset);
            if (candidate.isAfter(today)) {
                return offsetFromToday == 0 ? candidate : candidate.plusDays(offsetFromToday);
            }
        }
        return today;
    }

    private Map<LocalDate, MemberSchedule> stubMonthSchedules() {
        Map<LocalDate, MemberSchedule> byMonth = new LinkedHashMap<>();
        LocalDate today = LocalDate.now();
        LocalDate month = today.withDayOfMonth(1);
        MemberSchedule current = new MemberSchedule();
        current.setId(1L);
        current.setUser(member());
        current.setPlanMonth(month);
        current.setEntries(new ArrayList<>());
        byMonth.put(month, current);
        when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(current));
        lenient().when(schedules.save(any(MemberSchedule.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        lenient().when(schedules.saveAndFlush(any(MemberSchedule.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        return byMonth;
    }

    // -------------------------------------------------------------------- tests

    @Test
    @DisplayName("Khảo sát xong: lưu sẵn lịch gợi ý vào member_schedules")
    void savesSuggestedPlanIntoSchedule() {
        stubMember("Beginner", 3);
        DailyPlanTemplate plan = template("PLAN_BEG_3", 3);
        when(templates.findAll()).thenReturn(List.of(plan));
        when(workouts.findAll()).thenReturn(List.of(workout("W1"), workout("W2"), workout("W3")));
        lenient().when(workouts.findByCode("W1")).thenReturn(Optional.of(workout("W1")));
        lenient().when(workouts.findByCode("W2")).thenReturn(Optional.of(workout("W2")));
        lenient().when(workouts.findByCode("W3")).thenReturn(Optional.of(workout("W3")));

        Map<LocalDate, MemberSchedule> byMonth = stubMonthSchedules();

        int added = service.applySuggestedPlan(EMAIL);

        assertThat(added).isGreaterThan(0);
        MemberSchedule saved = byMonth.values().iterator().next();
        assertThat(saved.getEntries()).isNotEmpty();
        // Buổi do hệ thống sinh -> đánh dấu SYSTEM để đổi số buổi/tuần thay được.
        assertThat(saved.getEntries())
                .allMatch(item -> "SYSTEM".equals(item.getSource()));
        assertThat(saved.getTemplate()).isNotNull();
        assertThat(saved.getTemplate().getCode()).isEqualTo("PLAN_BEG_3");
    }

    @Test
    @DisplayName("Lịch đã có buổi tập của member: không ghi đè")
    void keepsExistingMemberEntries() {
        stubMember("Beginner", 3);
        DailyPlanTemplate plan = template("PLAN_BEG_3", 3);
        when(templates.findAll()).thenReturn(List.of(plan));
        when(workouts.findAll()).thenReturn(List.of(workout("W1"), workout("W2"), workout("W3")));
        lenient().when(workouts.findByCode("W1")).thenReturn(Optional.of(workout("W1")));
        lenient().when(workouts.findByCode("W2")).thenReturn(Optional.of(workout("W2")));
        lenient().when(workouts.findByCode("W3")).thenReturn(Optional.of(workout("W3")));

        LocalDate target = upcomingDay(0);
        Map<LocalDate, MemberSchedule> byMonth = stubMonthSchedules();
        MemberSchedule current = byMonth.values().iterator().next();
        MemberScheduleEntry mine = new MemberScheduleEntry();
        mine.setScheduleDate(target);
        mine.setWorkout(workout("W1"));
        mine.setStatus("PENDING");
        mine.setSource("MANUAL");
        current.getEntries().add(mine);

        service.applySuggestedPlan(EMAIL);

        long sameDay = current.getEntries().stream()
                .filter(item -> item.getScheduleDate().equals(target))
                .count();
        assertThat(sameDay).isEqualTo(1);
        assertThat(current.getEntries().stream()
                .filter(item -> item.getScheduleDate().equals(target))
                .findFirst().orElseThrow()
                .getSource()).isEqualTo("MANUAL");
        assertThat(current.getEntries().stream()
                .map(MemberScheduleEntry::getScheduleDate)
                .distinct())
                .hasSizeLessThanOrEqualTo(3);
    }

    @Test
    @DisplayName("Không có template phù hợp: không tạo lịch, không lỗi")
    void noTemplateNoSchedule() {
        stubMember("Advanced", 3);
        when(templates.findAll()).thenReturn(List.of(template("PLAN_BEG_3", 3)));

        int added = service.applySuggestedPlan(EMAIL);

        assertThat(added).isZero();
    }

    /** Compliance service giả lập: luôn coi workout/bài là hợp lệ để test các nhánh nghiệp vụ khác. */
    private static DailyPlanComplianceService lenientCompliance() {
        return new DailyPlanComplianceService(
                org.mockito.Mockito.mock(EquipmentAdapterService.class),
                org.mockito.Mockito.mock(WorkoutVariantResolver.class),
                org.mockito.Mockito.mock(com.calishealth.repository.ExerciseRepository.class)) {
            @Override public java.util.List<String> allowedEquipment(java.util.Collection<String> owned) {
                return java.util.List.of("BODYWEIGHT_ONLY");
            }
            @Override public boolean isAllowed(String ex, java.util.Collection<String> owned) { return true; }
            @Override public boolean exerciseAllowed(com.calishealth.models.Exercise ex, java.util.Collection<String> owned) { return true; }
            @Override public boolean allExercisesAllowed(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned) { return true; }
            @Override public boolean isSystemCompliant(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned, Long id) { return true; }
            @Override public com.calishealth.dtos.EquipmentDtos.AdaptationResult adaptStrict(com.calishealth.models.WorkoutEntry w, java.util.Collection<String> owned, Long id) {
                return com.calishealth.dtos.EquipmentDtos.AdaptationResult.empty();
            }
            @Override public com.calishealth.models.WorkoutEntry resolveCompliantWorkout(
                    com.calishealth.models.WorkoutEntry base, com.calishealth.models.WorkoutEntry variant,
                    java.util.Collection<String> owned, Long id) { return variant != null ? variant : base; }
            @Override public java.util.Map<String, com.calishealth.models.WorkoutEntry> resolveCompliantVariants(
                    java.util.Collection<com.calishealth.models.WorkoutEntry> bases,
                    com.calishealth.models.DailyPlanTemplate template,
                    java.util.Collection<String> owned, Long id) {
                java.util.Map<String, com.calishealth.models.WorkoutEntry> map = new java.util.LinkedHashMap<>();
                if (bases != null) for (com.calishealth.models.WorkoutEntry b : bases) if (b != null && b.getCode() != null) map.put(b.getCode(), b);
                return map;
            }
        };
    }
}
