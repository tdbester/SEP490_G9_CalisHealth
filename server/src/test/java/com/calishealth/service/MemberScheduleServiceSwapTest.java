package com.calishealth.service;

import com.calishealth.dtos.MemberScheduleDtos.SwapExerciseRequest;
import com.calishealth.dtos.MemberScheduleDtos.WorkoutExerciseDetailResponse;
import com.calishealth.models.Exercise;
import com.calishealth.models.MemberSchedule;
import com.calishealth.models.MemberScheduleEntry;
import com.calishealth.models.User;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberScheduleRepository;
import com.calishealth.repository.SurveySessionRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Bổ sung test cho {@link MemberScheduleService}: đổi bài tập trong buổi tập
 * (luồng tốt + các lỗi validate) và ước lượng thời lượng.
 */
@ExtendWith(MockitoExtension.class)
class MemberScheduleServiceSwapTest {

    @Mock private MemberScheduleRepository schedules;
    @Mock private WorkoutRepository workouts;
    @Mock private DailyPlanTemplateRepository templates;
    @Mock private MemberProfileRepository profiles;
    @Mock private UserRepository users;
    @Mock private MemberPlanSettingsService planSettings;
    @Mock private WorkoutRegressionService regressions;

    private MemberScheduleService service;

    private static final String EMAIL = "member@example.test";

    private final User member = new User();
    private final Exercise originalExercise = new Exercise();
    private final WorkoutEntry workout = new WorkoutEntry();
    private final MemberScheduleEntry entry = new MemberScheduleEntry();
    private final MemberSchedule schedule = new MemberSchedule();
    private LocalDate day;

    @BeforeEach
    void setUp() {
        member.setId(7L);
        member.setEmail(EMAIL);

        originalExercise.setId(11L);
        originalExercise.setCode("PUSH_UP");
        originalExercise.setName("Push-up");
        originalExercise.setType("HEALTH");
        originalExercise.setCategory("REPS");
        originalExercise.setDefaultReps(10);
        originalExercise.setDuration(45);

        WorkoutExerciseItem item = new WorkoutExerciseItem();
        item.setExercise(originalExercise);
        item.setSets(3);
        item.setReps(10);
        item.setRestSeconds(60);

        workout.setId(1L);
        workout.setCode("W1");
        workout.setName("Full Body");
        workout.setExercises(List.of(item));

        day = LocalDate.now();
        entry.setId(1L);
        entry.setScheduleDate(day);
        entry.setWorkout(workout);
        entry.setOrderInDay(0);
        entry.setStatus("PENDING");

        schedule.setId(1L);
        schedule.setUser(member);
        schedule.setPlanMonth(day.withDayOfMonth(1));
        schedule.setEntries(List.of(entry));

        WorkoutVariantResolver variantResolver = mock(WorkoutVariantResolver.class);
        WeeklySchedulePlanner planner = new WeeklySchedulePlanner(
                templates, mock(com.calishealth.repository.WeeklyRhythmRuleRepository.class),
                mock(ExerciseRepository.class), mock(EquipmentAdapterService.class), variantResolver, lenientCompliance());
        service = new MemberScheduleService(schedules, workouts, templates, profiles, users,
                mock(ExerciseRepository.class), regressions, planner, planSettings,
                mock(EquipmentAdapterService.class), mock(SurveySessionRepository.class),
                variantResolver, lenientCompliance(), mock(com.calishealth.repository.TodayTrainingRepository.class));
        lenient().when(planSettings.effectiveDaysPerWeek(anyLong())).thenReturn(0);
    }

    private void stubSavedSchedule() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        lenient().when(schedules.findByUserIdAndPlanMonth(7L, day.withDayOfMonth(1)))
                .thenReturn(Optional.of(schedule));
    }

    @Test
    @DisplayName("swap: null request -> 400")
    void rejectsNullRequest() {
        stubSavedSchedule();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.swapExercise(EMAIL, day, "W1", null));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    @DisplayName("swap: ngay da qua -> 400 (chi doc)")
    void rejectsPastDay() {
        stubSavedSchedule();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.swapExercise(EMAIL, day.minusDays(1), "W1",
                        new SwapExerciseRequest("PUSH_UP", "KNEE_PUSH_UP", null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    @DisplayName("swap: chua luu lich -> 400")
    void rejectsWhenScheduleNotSaved() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        when(schedules.findByUserIdAndPlanMonth(7L, day.withDayOfMonth(1))).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.swapExercise(EMAIL, day, "W1",
                        new SwapExerciseRequest("PUSH_UP", "KNEE_PUSH_UP", null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    @DisplayName("swap: bai goc khong nam trong buoi tap -> 400")
    void rejectsExerciseNotInWorkout() {
        stubSavedSchedule();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.swapExercise(EMAIL, day, "W1",
                        new SwapExerciseRequest("SQUAT", "KNEE_PUSH_UP", null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    @DisplayName("swap: bai thay khong co trong cay bai tap -> 400")
    void rejectsExerciseOutsideTree() {
        stubSavedSchedule();
        when(regressions.isValidReplacement("PUSH_UP", "RANDOM")).thenReturn(false);
        when(regressions.isValidHarderReplacement("PUSH_UP", "RANDOM")).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.swapExercise(EMAIL, day, "W1",
                        new SwapExerciseRequest("PUSH_UP", "RANDOM", null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    @DisplayName("swap: bai kho hon chua xac nhan -> 400")
    void rejectsHarderWithoutConfirmation() {
        stubSavedSchedule();
        when(regressions.isValidReplacement("PUSH_UP", "ONE_ARM_PUSH_UP")).thenReturn(false);
        when(regressions.isValidHarderReplacement("PUSH_UP", "ONE_ARM_PUSH_UP")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.swapExercise(EMAIL, day, "W1",
                        new SwapExerciseRequest("PUSH_UP", "ONE_ARM_PUSH_UP", false)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    @DisplayName("swap: bai de hon nhung chua mo khoa -> 403")
    void rejectsLockedEasierExercise() {
        stubSavedSchedule();
        when(regressions.isValidReplacement("PUSH_UP", "KNEE_PUSH_UP")).thenReturn(true);
        when(regressions.isUnlocked("KNEE_PUSH_UP", 7L)).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.swapExercise(EMAIL, day, "W1",
                        new SwapExerciseRequest("PUSH_UP", "KNEE_PUSH_UP", null)));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
    }

    @Test
    @DisplayName("swap: khoi phuc bai goc khi chua tung thay -> 400")
    void rejectsRestoreWhenNothingToRestore() {
        stubSavedSchedule();

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.swapExercise(EMAIL, day, "W1",
                        new SwapExerciseRequest("PUSH_UP", "", null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    @DisplayName("swap: bai de hon da mo khoa -> luu bai thay va tra chi tiet")
    void swapsToUnlockedEasierExercise() {
        stubSavedSchedule();
        when(regressions.isValidReplacement("PUSH_UP", "KNEE_PUSH_UP")).thenReturn(true);
        when(regressions.isUnlocked("KNEE_PUSH_UP", 7L)).thenReturn(true);
        when(schedules.save(schedule)).thenReturn(schedule);

        WorkoutExerciseDetailResponse response = service.swapExercise(EMAIL, day, "W1",
                new SwapExerciseRequest("PUSH_UP", "KNEE_PUSH_UP", null));

        assertEquals("W1", response.workoutCode());
        assertEquals("KNEE_PUSH_UP", entry.getExerciseOverrides() == null
                ? null : readFirstOverride(entry.getExerciseOverrides()));
    }

    /** Đọc giá trị đầu tiên trong JSON overrides đã lưu (helper cho assert). */
    private static String readFirstOverride(String json) {
        int key = json.indexOf(':');
        return json.substring(key + 2, json.indexOf('"', key + 3));
    }

    @Test
    @DisplayName("swap: bai kho hon da xac nhan -> cho phep dung bai dang khoa")
    void swapsToHarderExerciseWhenConfirmed() {
        stubSavedSchedule();
        when(regressions.isValidReplacement("PUSH_UP", "ONE_ARM_PUSH_UP")).thenReturn(false);
        when(regressions.isValidHarderReplacement("PUSH_UP", "ONE_ARM_PUSH_UP")).thenReturn(true);
        when(schedules.save(schedule)).thenReturn(schedule);

        service.swapExercise(EMAIL, day, "W1",
                new SwapExerciseRequest("PUSH_UP", "ONE_ARM_PUSH_UP", true));

        assertEquals("ONE_ARM_PUSH_UP", readFirstOverride(entry.getExerciseOverrides()));
    }

    @Test
    @DisplayName("swap: khoi phuc bai goc -> xoa override da luu")
    void restoresOriginalExercise() {
        stubSavedSchedule();
        entry.setExerciseOverrides("{\"PUSH_UP\":\"KNEE_PUSH_UP\"}");
        when(schedules.save(schedule)).thenReturn(schedule);

        service.swapExercise(EMAIL, day, "W1",
                new SwapExerciseRequest("PUSH_UP", "PUSH_UP", null));

        // Map rỗng -> toJson trả null.
        assertEquals(null, entry.getExerciseOverrides());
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
