package com.calishealth.service;

import com.calishealth.dtos.ProgressionRuleDtos.SetResultInput;
import com.calishealth.dtos.ProgressionRuleDtos.SubmitExerciseResultRequest;
import com.calishealth.dtos.ProgressionRuleDtos.UpdateRuleRequest;
import com.calishealth.models.Exercise;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSkillProgress;
import com.calishealth.models.ProgressionRule;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberSkillProgressRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import com.calishealth.repository.SessionExerciseResultRepository;
import com.calishealth.repository.SessionSetResultRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.PreparedStatementCreator;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

/** Extra branch coverage for {@link ProgressionRuleService}. */
@ExtendWith(MockitoExtension.class)
class ProgressionRuleServiceBranchCoverageTest {

    @Mock private ProgressionRuleRepository rules;
    @Mock private ExerciseRepository exercises;
    @Mock private MemberSkillProgressRepository skillProgress;
    @Mock private MemberProfileRepository memberProfiles;
    @Mock private UserRepository users;
    @Mock private SessionExerciseResultRepository exerciseResults;
    @Mock private SessionSetResultRepository setResults;
    @Mock private ApplicationEventPublisher events;
    @Mock private JdbcTemplate jdbc;
    @Mock private ExerciseUnlockService unlockService;
    @InjectMocks private ProgressionRuleService service;

    private static Exercise exercise(Long id, String code, String name, String category) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode(code);
        exercise.setName(name);
        exercise.setCategory(category);
        exercise.setType("HEALTH");
        exercise.setSource("SYSTEM");
        exercise.setActive(true);
        exercise.setModerationStatus("ACTIVE");
        return exercise;
    }

    private static ProgressionRule rule(Long id, Exercise target, Exercise prerequisite, String status) {
        ProgressionRule rule = new ProgressionRule();
        rule.setId(id);
        rule.setExercise(target);
        rule.setPrerequisiteExercise(prerequisite);
        rule.setRuleName(target.getName() + " progression " + prerequisite.getName());
        rule.setStatus(status);
        rule.setMeasureType("REPS");
        rule.setRequiredSets(2);
        rule.setRequiredReps(10);
        rule.setMinAccuracy(BigDecimal.valueOf(80));
        return rule;
    }

    private static User member() {
        User user = new User();
        user.setId(7L);
        user.setEmail("member@example.test");
        user.setRole(UserRole.MEMBER);
        return user;
    }

    private static SetResultInput reps(Integer setNumber, int total, int clean) {
        return new SetResultInput(setNumber, total, clean, 0, 0);
    }

    private void stubSubmitEnvironment(Exercise exercise) {
        when(exercises.findByCode(exercise.getCode())).thenReturn(Optional.of(exercise));
        lenient().when(users.findByEmail("member@example.test")).thenReturn(Optional.of(member()));
        MemberProfile profile = new MemberProfile();
        profile.setId(3L);
        profile.setUser(member());
        lenient().when(memberProfiles.findByUserId(7L)).thenReturn(Optional.of(profile));
        lenient().when(unlockService.isLocked(anyLong(), anyLong())).thenReturn(false);
        lenient().when(exerciseResults.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        lenient().when(setResults.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        lenient().when(skillProgress.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        lenient().when(rules.findAllByPrerequisiteExercise_IdAndStatus(anyLong(), anyString()))
                .thenReturn(List.of());
        doAnswer(invocation -> {
            KeyHolder holder = invocation.getArgument(1);
            holder.getKeyList().add(Map.of("ID", 99L));
            return 1;
        }).when(jdbc).update(any(PreparedStatementCreator.class), any(KeyHolder.class));
    }

    @Test
    @DisplayName("Submit result: set có số thứ tự do client gửi -> dùng số đó")
    void submitResultUsesClientSetNumber() {
        Exercise pushUp = exercise(2L, "PUSH_UP", "Push-up", "REPS");
        stubSubmitEnvironment(pushUp);
        when(skillProgress.findByMemberProfile_IdAndExercise_Id(anyLong(), anyLong()))
                .thenReturn(Optional.empty());

        service.submitResult("member@example.test",
                new SubmitExerciseResultRequest("PUSH_UP", List.of(reps(5, 10, 10)), null));

        org.mockito.ArgumentCaptor<com.calishealth.models.SessionSetResult> captor =
                org.mockito.ArgumentCaptor.forClass(com.calishealth.models.SessionSetResult.class);
        org.mockito.Mockito.verify(setResults).save(captor.capture());
        assertEquals(5, captor.getValue().getSetNumber());
    }

    @Test
    @DisplayName("Submit result: rule không đạt -> không mở khoá")
    void submitResultDoesNotUnlockWhenRuleFails() {
        Exercise prerequisite = exercise(2L, "PUSH_UP", "Push-up", "REPS");
        Exercise target = exercise(1L, "PLANK", "Plank", "HOLD");
        stubSubmitEnvironment(prerequisite);
        when(skillProgress.findByMemberProfile_IdAndExercise_Id(anyLong(), anyLong()))
                .thenReturn(Optional.empty());
        ProgressionRule active = rule(1L, target, prerequisite, "ACTIVE");
        active.setRequiredSets(5);
        when(rules.findAllByPrerequisiteExercise_IdAndStatus(2L, "ACTIVE")).thenReturn(List.of(active));

        var response = service.submitResult("member@example.test",
                new SubmitExerciseResultRequest("PUSH_UP", List.of(reps(null, 12, 12)), "LIBRARY"));

        assertFalse(response.evaluations().get(0).passed());
        assertTrue(response.newlyUnlocked().isEmpty());
    }

    @Test
    @DisplayName("Submit result: progress chưa có bestReps -> ghi set tốt nhất")
    void submitResultRecordsFirstBest() {
        Exercise pushUp = exercise(2L, "PUSH_UP", "Push-up", "REPS");
        stubSubmitEnvironment(pushUp);
        MemberSkillProgress fresh = new MemberSkillProgress();
        when(skillProgress.findByMemberProfile_IdAndExercise_Id(anyLong(), anyLong()))
                .thenReturn(Optional.of(fresh));

        service.submitResult("member@example.test",
                new SubmitExerciseResultRequest("PUSH_UP", List.of(reps(null, 12, 7)), "LIBRARY"));

        assertEquals(7, fresh.getBestReps());
        assertEquals("IN_PROGRESS", fresh.getStatus());
    }

    @Test
    @DisplayName("Chấm điểm: HOLD thiếu ngưỡng giây -> 0, vẫn tính set")
    void evaluateHandlesHoldWithoutSeconds() {
        var outcome = ProgressionRuleService.evaluate("HOLD", 1, null, null, BigDecimal.valueOf(80),
                List.of(new SetResultInput(0, 0, 10, 10)));

        assertTrue(outcome.passed());
        assertEquals(1, outcome.qualifyingSets());
    }

    @Test
    @DisplayName("Chấm điểm: không có ngưỡng % clean -> chỉ cần đủ set")
    void evaluateWithoutAccuracyThreshold() {
        var outcome = ProgressionRuleService.evaluate("REPS", 1, 5, null, null, List.of(reps(null, 10, 5)));

        assertTrue(outcome.passed());
        assertEquals(0, BigDecimal.valueOf(50).compareTo(outcome.cleanRate()));
    }

    @Test
    @DisplayName("Chấm điểm: HOLD không đủ set -> thông báo số set đạt")
    void evaluateReportsInsufficientHoldSets() {
        var outcome = ProgressionRuleService.evaluate("HOLD", 2, null, 30, BigDecimal.valueOf(80),
                List.of(new SetResultInput(0, 0, 20, 20)));

        assertFalse(outcome.passed());
        assertTrue(outcome.message().contains("Only 0 of 2 sets"));
    }

    // ------------------------------------------------------------- thresholds

    private void assertBadUpdate(UpdateRuleRequest request) {
        Exercise target = exercise(1L, "PLANK", "Plank", "REPS");
        Exercise prerequisite = exercise(2L, "PUSH_UP", "Push-up", "REPS");
        ProgressionRule existing = rule(1L, target, prerequisite, "ACTIVE");
        lenient().when(rules.findById(1L)).thenReturn(Optional.of(existing));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.update(1L, request));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    @DisplayName("Update: % clean null, dưới 1 hoặc trên 100 -> 400")
    void updateRejectsInvalidAccuracy() {
        assertBadUpdate(new UpdateRuleRequest(2, 10, null, null, "ACTIVE"));
        assertBadUpdate(new UpdateRuleRequest(2, 10, null, BigDecimal.valueOf(0.5), "ACTIVE"));
        assertBadUpdate(new UpdateRuleRequest(2, 10, null, BigDecimal.valueOf(101), "ACTIVE"));
    }

    @Test
    @DisplayName("Update: bài HOLD với số giây 0, quá lớn hoặc null -> 400")
    void updateRejectsInvalidSeconds() {
        Exercise target = exercise(1L, "SQUAT", "Squat", "REPS");
        Exercise prerequisite = exercise(2L, "PLANK", "Plank", "HOLD");
        ProgressionRule existing = rule(1L, target, prerequisite, "ACTIVE");
        lenient().when(rules.findById(1L)).thenReturn(Optional.of(existing));

        for (Integer seconds : new Integer[]{null, 0, 3601}) {
            ResponseStatusException error = assertThrows(ResponseStatusException.class,
                    () -> service.update(1L, new UpdateRuleRequest(2, null, seconds, BigDecimal.valueOf(80), "ACTIVE")));
            assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        }
    }

    @Test
    @DisplayName("Update: bài REPS với số rep 0, quá lớn hoặc null -> 400")
    void updateRejectsInvalidReps() {
        for (Integer reps : new Integer[]{null, 0, 501}) {
            assertBadUpdate(new UpdateRuleRequest(2, reps, null, BigDecimal.valueOf(80), "ACTIVE"));
        }
    }

    @Test
    @DisplayName("Update: bài HOLD hợp lệ -> xoá số rep")
    void updateHoldRuleClearsReps() {
        Exercise target = exercise(1L, "SQUAT", "Squat", "REPS");
        Exercise prerequisite = exercise(2L, "PLANK", "Plank", "HOLD");
        ProgressionRule existing = rule(1L, target, prerequisite, "ACTIVE");
        existing.setRequiredReps(10);
        lenient().when(rules.findById(1L)).thenReturn(Optional.of(existing));
        lenient().when(rules.findAll()).thenReturn(List.of(existing));
        lenient().when(skillProgress.countByExercise_IdAndStatus(anyLong(), anyString())).thenReturn(0L);

        service.update(1L, new UpdateRuleRequest(2, 10, 45, BigDecimal.valueOf(80), "ACTIVE"));

        assertEquals(45, existing.getRequiredSeconds());
        assertNull(existing.getRequiredReps());
        assertEquals("HOLD", existing.getMeasureType());
    }

    // ------------------------------------------------------------- status / source

    @Test
    @DisplayName("Update status: trạng thái null -> 400")
    void updateStatusRejectsNullStatus() {
        Exercise target = exercise(1L, "PLANK", "Plank", "REPS");
        Exercise prerequisite = exercise(2L, "PUSH_UP", "Push-up", "REPS");
        lenient().when(rules.findById(1L)).thenReturn(Optional.of(rule(1L, target, prerequisite, "ACTIVE")));

        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.updateStatus(1L, null)).getStatusCode());
    }

    @Test
    @DisplayName("Submit result: nguồn null -> mặc định LIBRARY và vẫn chặn bài khoá")
    void submitResultTreatsNullSourceAsLibrary() {
        Exercise pushUp = exercise(2L, "PUSH_UP", "Push-up", "REPS");
        when(exercises.findByCode("PUSH_UP")).thenReturn(Optional.of(pushUp));
        lenient().when(users.findByEmail("member@example.test")).thenReturn(Optional.of(member()));
        MemberProfile profile = new MemberProfile();
        profile.setId(3L);
        lenient().when(memberProfiles.findByUserId(7L)).thenReturn(Optional.of(profile));
        when(unlockService.isLocked(2L, 7L)).thenReturn(true);

        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.submitResult("member@example.test",
                        new SubmitExerciseResultRequest("PUSH_UP", List.of(reps(null, 10, 10)), null))).getStatusCode());
    }

    @Test
    @DisplayName("Submit result: nguồn lạ -> coi là LIBRARY")
    void submitResultTreatsUnknownSourceAsLibrary() {
        Exercise pushUp = exercise(2L, "PUSH_UP", "Push-up", "REPS");
        when(exercises.findByCode("PUSH_UP")).thenReturn(Optional.of(pushUp));
        lenient().when(users.findByEmail("member@example.test")).thenReturn(Optional.of(member()));
        MemberProfile profile = new MemberProfile();
        profile.setId(3L);
        lenient().when(memberProfiles.findByUserId(7L)).thenReturn(Optional.of(profile));
        when(unlockService.isLocked(2L, 7L)).thenReturn(true);

        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.submitResult("member@example.test",
                        new SubmitExerciseResultRequest("PUSH_UP", List.of(reps(null, 10, 10)), "SOMEWHERE"))).getStatusCode());
    }

    // ------------------------------------------------------------- selectable

    @Test
    @DisplayName("Create: bài có moderationStatus null vẫn chọn được")
    void createAcceptsExerciseWithoutModerationStatus() {
        Exercise target = exercise(2L, "SQUAT", "Squat", "REPS");
        target.setModerationStatus(null);
        Exercise prerequisite = exercise(1L, "PUSH_UP", "Push-up", "REPS");
        lenient().when(exercises.findByCode("SQUAT")).thenReturn(Optional.of(target));
        lenient().when(exercises.findByCode("PUSH_UP")).thenReturn(Optional.of(prerequisite));
        lenient().when(rules.existsByExercise_IdAndPrerequisiteExercise_Id(2L, 1L)).thenReturn(false);
        lenient().when(rules.findAll()).thenReturn(List.of());
        lenient().when(rules.save(any(ProgressionRule.class))).thenAnswer(invocation -> {
            ProgressionRule saved = invocation.getArgument(0);
            saved.setId(9L);
            return saved;
        });
        lenient().when(rules.findById(9L)).thenReturn(Optional.of(rule(9L, target, prerequisite, "ACTIVE")));
        lenient().when(skillProgress.countByExercise_IdAndStatus(anyLong(), anyString())).thenReturn(0L);

        service.create(new com.calishealth.dtos.ProgressionRuleDtos.SaveRuleRequest(
                "SQUAT", "PUSH_UP", 2, 10, null, BigDecimal.valueOf(80), "ACTIVE"));

        org.mockito.Mockito.verify(rules).save(any(ProgressionRule.class));
    }

    @Test
    @DisplayName("List: nguồn rỗng -> dựa vào người tạo")
    void listSelectsCreatorlessExerciseWithBlankSource() throws Exception {
        Exercise creatorless = exercise(1L, "LEGACY", "Legacy", "REPS");
        Exercise memberOwned = exercise(2L, "MINE", "Mine", "REPS");
        memberOwned.setCreatedBy(member());
        java.lang.reflect.Field source = Exercise.class.getDeclaredField("source");
        source.setAccessible(true);
        source.set(creatorless, " ");
        source.set(memberOwned, " ");
        lenient().when(rules.findAll()).thenReturn(List.of());
        lenient().when(exercises.findAll()).thenReturn(List.of(creatorless, memberOwned));

        var available = service.list().availableExercises();

        assertEquals(1, available.size());
        assertEquals("LEGACY", available.get(0).code());
    }

    // ------------------------------------------------------------- loop detection

    @Test
    @DisplayName("Create: đồ thị có nhánh hội tụ -> không kẹt khi đỉnh được thăm lại")
    void createHandlesConvergingDependencyGraph() {
        Exercise a = exercise(1L, "A", "A", "REPS");
        Exercise b = exercise(2L, "B", "B", "REPS");
        Exercise c = exercise(3L, "C", "C", "REPS");
        Exercise d = exercise(4L, "D", "D", "REPS");
        Exercise z = exercise(5L, "Z", "Z", "REPS");
        lenient().when(exercises.findByCode("D")).thenReturn(Optional.of(d));
        lenient().when(exercises.findByCode("Z")).thenReturn(Optional.of(z));
        // A depends on B and C, both depend on D: A is reached twice from D.
        lenient().when(rules.findAll()).thenReturn(List.of(
                rule(1L, a, b, "ACTIVE"),
                rule(2L, a, c, "ACTIVE"),
                rule(3L, b, d, "ACTIVE"),
                rule(4L, c, d, "ACTIVE")));
        lenient().when(rules.existsByExercise_IdAndPrerequisiteExercise_Id(4L, 5L)).thenReturn(false);
        lenient().when(rules.save(any(ProgressionRule.class))).thenAnswer(invocation -> {
            ProgressionRule saved = invocation.getArgument(0);
            saved.setId(9L);
            return saved;
        });
        lenient().when(rules.findById(9L)).thenReturn(Optional.of(rule(9L, d, z, "ACTIVE")));
        lenient().when(skillProgress.countByExercise_IdAndStatus(anyLong(), anyString())).thenReturn(0L);

        service.create(new com.calishealth.dtos.ProgressionRuleDtos.SaveRuleRequest(
                "D", "Z", 2, 10, null, BigDecimal.valueOf(80), "ACTIVE"));

        org.mockito.Mockito.verify(rules).save(any(ProgressionRule.class));
    }
}
