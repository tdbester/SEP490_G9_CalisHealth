package com.calishealth.service;

import com.calishealth.dtos.MemberScheduleDtos.SwapExerciseRequest;
import com.calishealth.dtos.MemberScheduleDtos.TodayExerciseResponse;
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

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Member đã tự thay bài tập trong buổi tập thì phải quay lại được bài GỐC.
 *
 * <p>Backend lưu bài thay trong {@code exercise_overrides} dạng "mã bài gốc -> mã
 * bài thay". Lệnh khôi phục gửi {@code replacementCode} rỗng -> xoá key đó khỏi
 * map và bài gốc trở lại là bài member đang dùng.</p>
 */
@ExtendWith(MockitoExtension.class)
class MemberScheduleServiceRestoreOriginalTest {
    private static final String EMAIL = "member@example.test";
    private static final String WORKOUT_CODE = "W1";
    private static final String ORIGINAL_CODE = "PUSH_UP";
    private static final String REPLACEMENT_CODE = "KNEE_PUSH_UP";

    @Mock private MemberScheduleRepository schedules;
    @Mock private WorkoutRepository workouts;
    @Mock private DailyPlanTemplateRepository templates;
    @Mock private MemberProfileRepository profiles;
    @Mock private UserRepository users;
    @Mock private ExerciseRepository exercises;
    @Mock private WorkoutRegressionService regressions;

    private MemberScheduleService service;
    private MemberSchedule schedule;
    private MemberScheduleEntry entry;

    @BeforeEach
    void setUp() {
        WeeklySchedulePlanner planner = new WeeklySchedulePlanner(templates,
                mock(com.calishealth.repository.WeeklyRhythmRuleRepository.class),
                mock(ExerciseRepository.class),
                mock(com.calishealth.service.EquipmentAdapterService.class),
                mock(WorkoutVariantResolver.class), lenientCompliance());
        service = new MemberScheduleService(schedules, workouts, templates, profiles, users,
                exercises, regressions, planner,
                mock(MemberPlanSettingsService.class),
                mock(com.calishealth.service.EquipmentAdapterService.class),
                mock(com.calishealth.repository.SurveySessionRepository.class),
                mock(WorkoutVariantResolver.class), lenientCompliance(), mock(com.calishealth.repository.TodayTrainingRepository.class));

        User user = new User();
        user.setId(7L);
        user.setEmail(EMAIL);
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(user));

        Exercise original = exercise(ORIGINAL_CODE, "Push-up");
        Exercise replacement = exercise(REPLACEMENT_CODE, "Knee Push-up");
        WorkoutEntry workout = workout(WORKOUT_CODE, "Full Body", item(original));
        lenient().when(workouts.findByCode(WORKOUT_CODE)).thenReturn(Optional.of(workout));
        lenient().when(exercises.findByCode(ORIGINAL_CODE)).thenReturn(Optional.of(original));
        lenient().when(exercises.findByCode(REPLACEMENT_CODE)).thenReturn(Optional.of(replacement));

        // Ngày hôm nay (không phải thứ Hai đầu tuần): buổi tập đã qua là chỉ-xem, nên
        // test đổi bài phải dùng ngày còn sửa được.
        LocalDate today = LocalDate.now();
        schedule = new MemberSchedule();
        schedule.setId(1L);
        schedule.setUser(user);
        schedule.setPlanMonth(today.withDayOfMonth(1));

        entry = new MemberScheduleEntry();
        entry.setId(10L);
        entry.setScheduleDate(today);
        entry.setWorkout(workout);
        entry.setOrderInDay(0);
        entry.setStatus("PENDING");
        entry.setSource("SYSTEM");
        schedule.getEntries().add(entry);

        lenient().when(schedules.findByUserIdAndPlanMonth(7L, today.withDayOfMonth(1)))
                .thenReturn(Optional.of(schedule));
        lenient().when(schedules.save(any(MemberSchedule.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    // ------------------------------------------------------------------ helpers

    private static Exercise exercise(String code, String name) {
        Exercise exercise = new Exercise();
        exercise.setCode(code);
        exercise.setName(name);
        exercise.setType("PUSH");
        exercise.setCategory("HEALTH");
        exercise.setDefaultReps(10);
        exercise.setDuration(45);
        exercise.setDifficultyLevel("BEGINNER");
        return exercise;
    }

    private static WorkoutEntry workout(String code, String name, WorkoutExerciseItem... items) {
        WorkoutEntry workout = new WorkoutEntry();
        workout.setId(1L);
        workout.setCode(code);
        workout.setName(name);
        workout.setLevel("Beginner");
        workout.setSystem(true);
        workout.setTemplateStatus("PUBLISHED");
        workout.setExercises(List.of(items));
        return workout;
    }

    private static WorkoutExerciseItem item(Exercise exercise) {
        WorkoutExerciseItem item = new WorkoutExerciseItem();
        item.setExercise(exercise);
        item.setSets(3);
        item.setReps(10);
        item.setRestSeconds(60);
        return item;
    }

    private String overridesOfEntry() {
        return entry.getExerciseOverrides();
    }

    // -------------------------------------------------------------------- tests

    @Test
    @DisplayName("Khôi phục bài gốc: xoá bài thay đã lưu khỏi exercise_overrides")
    void restoreOriginalRemovesStoredOverride() {
        // Member đã thay bài gốc -> bài dễ hơn.
        entry.setExerciseOverrides("{\"PUSH_UP\":\"KNEE_PUSH_UP\"}");

        service.swapExercise(EMAIL, entry.getScheduleDate(), WORKOUT_CODE,
                SwapExerciseRequest.restoreOriginal(ORIGINAL_CODE));

        assertNull(overridesOfEntry(),
                "Bài thay đã xoá khỏi map nên bài gốc trở lại là bài member dùng");
    }

    @Test
    @DisplayName("Khôi phục bài gốc: giữ nguyên các bài thay KHÁC của cùng buổi tập")
    void restoreOriginalKeepsOtherOverrides() {
        entry.setExerciseOverrides("{\"PUSH_UP\":\"KNEE_PUSH_UP\",\"PLANK\":\"SIDE_PLANK\"}");

        service.swapExercise(EMAIL, entry.getScheduleDate(), WORKOUT_CODE,
                SwapExerciseRequest.restoreOriginal(ORIGINAL_CODE));

        String raw = overridesOfEntry();
        assertEquals(true, raw != null && raw.contains("SIDE_PLANK"),
                "Bài thay của bài khác phải được giữ nguyên");
        assertEquals(true, raw != null && !raw.contains("PUSH_UP"),
                "Bài thay của bài gốc phải bị xoá");
    }

    @Test
    @DisplayName("Khôi phục bài gốc: báo lỗi khi member chưa từng thay bài nào")
    void restoreOriginalFailsWhenNothingWasReplaced() {
        entry.setExerciseOverrides(null);

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.swapExercise(EMAIL, entry.getScheduleDate(), WORKOUT_CODE,
                        SwapExerciseRequest.restoreOriginal(ORIGINAL_CODE)));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    @DisplayName("Khôi phục bài gốc: báo lỗi khi bài gốc không thuộc buổi tập này")
    void restoreOriginalFailsWhenExerciseNotInWorkout() {
        entry.setExerciseOverrides("{\"SQUAT\":\"LEG_SQUAT\"}");

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.swapExercise(EMAIL, entry.getScheduleDate(), WORKOUT_CODE,
                        SwapExerciseRequest.restoreOriginal(ORIGINAL_CODE)));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    @DisplayName("Chi tiết buổi tập: bài đã thay nằm trong cây của bài GỐC để member thấy vị trí của mình")
    void detailKeepsBothTreesForReplacedExercise() {
        entry.setExerciseOverrides("{\"PUSH_UP\":\"KNEE_PUSH_UP\"}");
        LocalDate date = entry.getScheduleDate();
        LocalDate month = date.withDayOfMonth(1);
        lenient().when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(schedule));

        WorkoutExerciseDetailResponse detail =
                service.workoutDetail(EMAIL, date, WORKOUT_CODE);

        assertEquals(true, detail.alternatives().containsKey(REPLACEMENT_CODE),
                "Cây của bài đang dùng phải có để dựng nhánh quanh bài member tập");
        assertEquals(true, detail.alternatives().get(REPLACEMENT_CODE).stream()
                        .anyMatch(option -> ORIGINAL_CODE.equals(option.code())),
                "Bài gốc phải nằm trong cây của bài đang dùng để member quay lại được");
        TodayExerciseResponse today = detail.exercises().stream()
                .filter(item -> REPLACEMENT_CODE.equals(item.exerciseCode()))
                .findFirst()
                .orElse(null);
        assertEquals(true, today != null, "Buổi tập phải hiển thị bài member đang dùng");
        assertEquals(ORIGINAL_CODE, today.originalCode(),
                "Bài gốc phải được ghi nhận để frontend dựng nút quay lại");
    }

    @Test
    @DisplayName("Chi tiết buổi tập: bài gốc luôn nằm trong cây của bài đang dùng")
    void originalAlwaysAppearsInReplacedExerciseTree() {
        entry.setExerciseOverrides("{\"PUSH_UP\":\"KNEE_PUSH_UP\"}");
        LocalDate date = entry.getScheduleDate();
        LocalDate month = date.withDayOfMonth(1);
        lenient().when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(schedule));
        // Bài đang dùng KHÔNG có bài nào xung quanh -> rỗng.
        lenient().when(regressions.regressionsOf(REPLACEMENT_CODE, 7L, List.of())).thenReturn(List.of());
        lenient().when(regressions.progressionsOf(REPLACEMENT_CODE, 7L, List.of())).thenReturn(List.of());
        lenient().when(regressions.isUnlocked(ORIGINAL_CODE, 7L)).thenReturn(true);

        WorkoutExerciseDetailResponse detail =
                service.workoutDetail(EMAIL, date, WORKOUT_CODE);

        assertEquals(true, detail.alternatives().containsKey(REPLACEMENT_CODE),
                "Phải có cây của bài đang dùng để member bấm quay lại bài gốc");
        assertEquals(true, detail.alternatives().get(REPLACEMENT_CODE).stream()
                        .anyMatch(option -> ORIGINAL_CODE.equals(option.code())),
                "Bài gốc phải nằm trong cây của bài đang dùng");
    }

    @Test
    @DisplayName("Chi tiết buổi tập: bài gốc không bị mất khỏi cây khi member chưa thay bài")
    void originalStaysVisibleWithoutReplacement() {
        entry.setExerciseOverrides(null);
        LocalDate date = entry.getScheduleDate();
        LocalDate month = date.withDayOfMonth(1);
        lenient().when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(schedule));
        lenient().when(regressions.regressionsOf(ORIGINAL_CODE, 7L, List.of())).thenReturn(List.of());
        lenient().when(regressions.progressionsOf(ORIGINAL_CODE, 7L, List.of())).thenReturn(List.of());

        WorkoutExerciseDetailResponse detail =
                service.workoutDetail(EMAIL, date, WORKOUT_CODE);

        assertEquals(ORIGINAL_CODE, detail.exercises().get(0).exerciseCode(),
                "Chưa thay bài thì bài gốc vẫn là bài member dùng");
    }

    @Test
    @DisplayName("Chi tiết buổi tập: bài đã thay vẫn ghi nhận đúng bài gốc")
    void replacedExerciseKeepsOriginalReference() {
        entry.setExerciseOverrides("{\"PUSH_UP\":\"KNEE_PUSH_UP\"}");
        LocalDate date = entry.getScheduleDate();
        LocalDate month = date.withDayOfMonth(1);
        lenient().when(schedules.findByUserIdAndPlanMonth(7L, month)).thenReturn(Optional.of(schedule));

        WorkoutExerciseDetailResponse detail =
                service.workoutDetail(EMAIL, date, WORKOUT_CODE);

        assertEquals(REPLACEMENT_CODE, detail.exercises().get(0).exerciseCode(),
                "Bài hiển thị phải là bài member đang dùng");
        assertEquals(ORIGINAL_CODE, detail.exercises().get(0).originalCode(),
                "Bài gốc phải được giữ để frontend dựng nút quay lại");
        assertEquals("Push-up", detail.exercises().get(0).originalName(),
                "Tên bài gốc phải được giữ để frontend hiển thị nút quay lại");
    }

    @Test
    @DisplayName("Chi tiết buổi tập: entry lưu đúng ngày và workout")
    void entryBelongsToRequestedDay() {
        LocalDate today = LocalDate.now();
        assertEquals(today, entry.getScheduleDate());
        assertEquals(WORKOUT_CODE, entry.getWorkout().getCode());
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
