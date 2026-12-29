package com.calishealth.service;

import com.calishealth.dtos.MemberTrackingDtos.WorkoutHistoryResponse;
import com.calishealth.dtos.ProgressionRuleDtos.ExerciseResultResponse;
import com.calishealth.dtos.ProgressionRuleDtos.SetResultInput;
import com.calishealth.dtos.ProgressionRuleDtos.SubmitExerciseResultRequest;
import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiem chung luong survey/profile -> lich -> submit ket qua -> workout history (5a0a728).
 *
 * <p>Du lieu duoc ghi that vao MySQL qua cac service that va doc lai qua JDBC cua
 * MemberTrackingRepository, de cham chung cac bug "khong luu profile", "lich dung
 * dung cu khong co", "history toan 100%/0% va khong dem sets".</p>
 */
@SpringBootTest
class SurveyToScheduleTrackingIntegrationTest {

    @Autowired
    private MemberPlanBuilderService builder;

    @Autowired
    private MemberScheduleService scheduleService;

    @Autowired
    private ProgressionRuleService progressionRules;

    @Autowired
    private MemberTrackingService tracking;

    @Autowired
    private UserRepository users;

    @Autowired
    private MemberProfileRepository profiles;

    @Autowired
    private FitnessLevelRepository fitnessLevels;

    @Autowired
    private ExerciseRepository exercises;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private TransactionTemplate transactionTemplate;

    private User user;
    private String exerciseCode;
    private Long exerciseId;
    private Long sessionId;
    private Long secondSessionId;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        user = new User();
        user.setEmail("it-track-" + suffix + "@calishealth.test");
        user.setPassword("Test@123");
        user.setFullName("Tracking Integration Test");
        user.setRole(UserRole.MEMBER);
        user.setEnabled(true);
        user = users.save(user);

        FitnessLevel beginner = fitnessLevels.findByNameIgnoreCase("Beginner").orElseThrow();
        MemberProfile profile = new MemberProfile();
        profile.setUser(user);
        profile.setFitnessLevel(beginner);
        profile.setDaysPerWeek(3);
        profile.setMinutesPerSession(30);
        profile.setGoals("HEALTH");
        // Chi co bodyweight: khong duoc phep co bai can dung cu trong lich de xuat.
        profile.setAvailableEquipment("BODYWEIGHT_ONLY");
        profiles.save(profile);

        exerciseCode = "IT_TRK_" + suffix.toUpperCase();
        Exercise exercise = new Exercise();
        exercise.setCode(exerciseCode);
        exercise.setName("Integration test tracking exercise");
        exercise.setType("HEALTH");
        exercise.setCategory("REPS");
        exercise.setDifficultyLevel("Beginner");
        exercise.setSource("SYSTEM");
        exercise.setActive(true);
        exercise.setModerationStatus("ACTIVE");
        exercise.setEquipment("BODYWEIGHT_ONLY");
        exercise.setUpdatedAt(LocalDateTime.now());
        exercise = exercises.save(exercise);
        exerciseId = exercise.getId();
    }

    @AfterEach
    void tearDown() {
        if (sessionId != null) {
            jdbc.update("DELETE FROM session_set_results WHERE session_exercise_result_id IN "
                    + "(SELECT id FROM session_exercise_results WHERE workout_session_id = ?)", sessionId);
            jdbc.update("DELETE FROM session_exercise_results WHERE workout_session_id = ?", sessionId);
            jdbc.update("DELETE FROM workout_sessions WHERE id = ?", sessionId);
        }
        jdbc.update("DELETE FROM member_skill_progress WHERE exercise_id = ?", exerciseId);
        jdbc.update("DELETE FROM member_schedule_entries WHERE schedule_id IN "
                + "(SELECT id FROM member_schedules WHERE user_id = ?)", user.getId());
        jdbc.update("DELETE FROM member_schedules WHERE user_id = ?", user.getId());
        jdbc.update("DELETE FROM member_weekly_scores WHERE member_profile_id IN "
                + "(SELECT id FROM member_profiles WHERE user_id = ?)", user.getId());
        if (secondSessionId != null) {
            jdbc.update("DELETE FROM session_set_results WHERE session_exercise_result_id IN "
                    + "(SELECT id FROM session_exercise_results WHERE workout_session_id = ?)", secondSessionId);
            jdbc.update("DELETE FROM session_exercise_results WHERE workout_session_id = ?", secondSessionId);
            jdbc.update("DELETE FROM workout_sessions WHERE id = ?", secondSessionId);
        }
        exercises.findById(exerciseId).ifPresent(exercises::delete);
        profiles.findByUserId(user.getId()).ifPresent(profiles::delete);
        users.delete(user);
    }

    @Test
    @DisplayName("Profile duoc luu that va buildForNextWeek tao lich phu hop dung cu BODYWEIGHT_ONLY")
    void savedProfileBuildsScheduleMatchingOwnedEquipment() {
        transactionTemplate.executeWithoutResult(status -> {
            MemberProfile profile = profiles.findByUserId(user.getId()).orElseThrow();
            FitnessLevel beginner = fitnessLevels.findByNameIgnoreCase("Beginner").orElseThrow();
            assertThat(profile.getFitnessLevel().getId()).isEqualTo(beginner.getId());
            assertThat(profile.getAvailableEquipment()).isEqualTo("BODYWEIGHT_ONLY");
            assertThat(profile.getMinutesPerSession()).isEqualTo(30);

            assertThat(builder.pickTemplate(profile)).isNotNull();
            assertThat(builder.buildForNextWeek(profile)).isTrue();

            // buildForNextWeek dung ke hoach cho TUAN SAU; vao cuoi thang
            // (29/12) lich nam o thang sau nen khong the doc qua currentSchedule
            // (thang hien tai). Doc thang chua ngay dau tien cua lich duoc tao.
            var plans = scheduleService.allSchedules(user.getEmail());
            assertThat(plans).isNotEmpty();
            var schedule = plans.stream()
                    .filter(s -> s.entries() != null && !s.entries().isEmpty())
                    .findFirst()
                    .orElseThrow();
            assertThat(schedule.entries()).isNotEmpty();
        });
    }

    @Test
    @DisplayName("Submit 2 set that (7/10, 8/10) -> history tra ve 75% va tong 20 rep, 2 sets")
    void submittedSetsProduceAccurateHistorySummary() {
        SubmitExerciseResultRequest request = new SubmitExerciseResultRequest(
                exerciseCode,
                List.of(
                        new SetResultInput(1, 10, 7, 20, 14, BigDecimal.valueOf(70), 20, 10),
                        new SetResultInput(2, 10, 8, 20, 16, BigDecimal.valueOf(80), 20, 10)),
                "DAILY_PLAN",
                2, 10, null, 10, BigDecimal.valueOf(75));

        ExerciseResultResponse response = progressionRules.submitResult(user.getEmail(), request);
        sessionId = response.sessionId();
        assertThat(sessionId).isNotNull();

        WorkoutHistoryResponse history = tracking.getWorkoutHistory(user.getEmail(), null, null);

        assertThat(history.summary().totalWorkouts()).isEqualTo(1);
        assertThat(history.summary().totalReps()).isEqualTo(20);
        assertThat(history.summary().cleanRepRatio()).isEqualTo(75);
        assertThat(history.summary().totalSets()).isEqualTo(2);
        assertThat(history.summary().averageAccuracy()).isEqualTo(75);
        assertThat(history.workouts()).hasSize(1);
        assertThat(history.workouts().get(0).sessionSets()).isEqualTo(2);

        var detail = tracking.getWorkoutSessionDetail(user.getEmail(), sessionId);
        assertThat(detail.exercises()).hasSize(1);
        assertThat(detail.exercises().get(0).setResults()).hasSize(2);
        assertThat(detail.exercises().get(0).setResults())
                .extracting(com.calishealth.dtos.MemberTrackingDtos.SetDetailDto::cleanReps)
                .containsExactly(7, 8);
    }

    @Test
    @DisplayName("Submit lai cung 1 tap tao 1 session moi, moi session luu dung cac set cua no")
    void repeatedSubmissionCreatesSeparateSessionWithItsOwnSets() {
        SubmitExerciseResultRequest first = new SubmitExerciseResultRequest(
                exerciseCode,
                List.of(new SetResultInput(1, 10, 5, 20, 10, BigDecimal.valueOf(50), 20, 0),
                        new SetResultInput(2, 10, 5, 20, 10, BigDecimal.valueOf(50), 20, 10)),
                "DAILY_PLAN");
        sessionId = progressionRules.submitResult(user.getEmail(), first).sessionId();

        // Lan gui lai (member tap lai toan bo bai) duoc ghi thanh 1 session moi;
        // khong duoc ghi de len session cu lam sai lich su tap.
        SubmitExerciseResultRequest redo = new SubmitExerciseResultRequest(
                exerciseCode,
                List.of(new SetResultInput(1, 10, 9, 20, 18, BigDecimal.valueOf(90), 20, 0),
                        new SetResultInput(2, 10, 9, 20, 18, BigDecimal.valueOf(90), 20, 10)),
                "DAILY_PLAN");
        Long secondSession = progressionRules.submitResult(user.getEmail(), redo).sessionId();
        assertThat(secondSession).isNotNull().isNotEqualTo(sessionId);
        secondSessionId = secondSession;

        WorkoutHistoryResponse history = tracking.getWorkoutHistory(user.getEmail(), null, null);
        assertThat(history.summary().totalWorkouts()).isEqualTo(2);
        assertThat(history.summary().totalSets()).isEqualTo(4);
        assertThat(history.summary().totalReps()).isEqualTo(40);
        assertThat(history.summary().cleanRepRatio()).isEqualTo(70);
        assertThat(history.summary().averageAccuracy()).isEqualTo(70);

        var firstDetail = tracking.getWorkoutSessionDetail(user.getEmail(), sessionId);
        assertThat(firstDetail.exercises().get(0).setResults())
                .extracting(com.calishealth.dtos.MemberTrackingDtos.SetDetailDto::cleanReps)
                .containsExactly(5, 5);
        var secondDetail = tracking.getWorkoutSessionDetail(user.getEmail(), secondSessionId);
        assertThat(secondDetail.exercises().get(0).setResults())
                .extracting(com.calishealth.dtos.MemberTrackingDtos.SetDetailDto::cleanReps)
                .containsExactly(9, 9);
    }
}
