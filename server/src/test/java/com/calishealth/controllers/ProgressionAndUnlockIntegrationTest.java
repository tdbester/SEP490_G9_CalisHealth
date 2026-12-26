package com.calishealth.controllers;

import com.calishealth.dtos.ProgressionRuleDtos;
import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.ProgressionRule;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.security.JwtService;
import com.calishealth.service.ExerciseUnlockService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiem chung HTTP luong progression + exercise tree unlock va thu tu level
 * Beginner &lt; Intermediate &lt; Advanced tren du lieu MySQL seed V97-V113 (5a0a728).
 */
@SpringBootTest
@AutoConfigureMockMvc
class ProgressionAndUnlockIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private MemberProfileRepository profiles;

    @Autowired
    private FitnessLevelRepository fitnessLevels;

    @Autowired
    private ExerciseRepository exercises;

    @Autowired
    private ProgressionRuleRepository progressionRules;

    @Autowired
    private ExerciseUnlockService unlockService;

    @Autowired
    private JwtService jwt;

    @Autowired
    private PasswordEncoder encoder;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private TransactionTemplate transactionTemplate;

    private final com.fasterxml.jackson.databind.ObjectMapper objectMapper =
            new com.fasterxml.jackson.databind.ObjectMapper();

    private User contentManager;
    private User member;
    private Exercise prerequisite;
    private Exercise target;
    private ProgressionRule rule;
    private String memberToken;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();

        member = new User();
        member.setEmail("it-prog-" + suffix.toLowerCase() + "@calishealth.test");
        member.setPassword(encoder.encode("StrongPass@123"));
        member.setFullName("Progression Integration Member");
        member.setRole(UserRole.MEMBER);
        member.setEnabled(true);
        member = users.save(member);

        FitnessLevel intermediate = fitnessLevels.findByNameIgnoreCase("Intermediate").orElseThrow();
        MemberProfile profile = new MemberProfile();
        profile.setUser(member);
        profile.setFitnessLevel(intermediate);
        profiles.save(profile);

        prerequisite = createSystemExercise("IT_PR_" + suffix, "Integration Prerequisite " + suffix, "REPS", "Beginner");
        target = createSystemExercise("IT_TG_" + suffix, "Integration Target " + suffix, "REPS", "Intermediate");

        rule = new ProgressionRule();
        rule.setRuleName("Integration Progression " + suffix);
        rule.setRelationship("PREREQUISITE");
        rule.setExercise(target);
        rule.setPrerequisiteExercise(prerequisite);
        rule.setMeasureType("REPS");
        rule.setRequiredSets(2);
        rule.setRequiredReps(10);
        rule.setMinAccuracy(new BigDecimal("70"));
        rule.setStatus("ACTIVE");
        rule.setUpdatedAt(LocalDateTime.now());
        rule = progressionRules.save(rule);

        memberToken = jwt.generate(member.getEmail());

        String cmEmail = "it-cm-" + suffix.toLowerCase() + "@calishealth.test";
        contentManager = new User();
        contentManager.setEmail(cmEmail);
        contentManager.setPassword(encoder.encode("StrongPass@123"));
        contentManager.setFullName("Progression Integration Content Manager");
        contentManager.setRole(UserRole.CONTENT_MANAGER);
        contentManager.setEnabled(true);
        contentManager = users.save(contentManager);
        MemberProfile cmProfile = new MemberProfile();
        cmProfile.setUser(contentManager);
        profiles.save(cmProfile);
    }

    private Exercise createSystemExercise(String code, String name, String category, String level) {
        Exercise exercise = new Exercise();
        exercise.setCode(code);
        exercise.setName(name);
        exercise.setType("HEALTH");
        exercise.setCategory(category);
        exercise.setDifficultyLevel(level);
        exercise.setLevel(level);
        exercise.setSource("SYSTEM");
        exercise.setActive(true);
        exercise.setModerationStatus("ACTIVE");
        exercise.setDefaultSets(3);
        exercise.setDefaultReps(10);
        exercise.setUpdatedAt(LocalDateTime.now());
        return exercises.save(exercise);
    }

    @AfterEach
    void tearDown() {
        Long profileId = profiles.findByUserId(member.getId()).map(MemberProfile::getId).orElse(null);
        if (profileId != null) {
            jdbc.update("DELETE FROM session_set_results WHERE session_exercise_result_id IN "
                    + "(SELECT id FROM session_exercise_results WHERE workout_session_id IN "
                    + "(SELECT id FROM workout_sessions WHERE member_profile_id = ?))", profileId);
            jdbc.update("DELETE FROM session_exercise_results WHERE workout_session_id IN "
                    + "(SELECT id FROM workout_sessions WHERE member_profile_id = ?)", profileId);
            jdbc.update("DELETE FROM workout_sessions WHERE member_profile_id = ?", profileId);
            jdbc.update("DELETE FROM member_skill_progress WHERE member_profile_id = ?", profileId);
            jdbc.update("DELETE FROM member_weekly_scores WHERE member_profile_id = ?", profileId);
        }
        progressionRules.delete(rule);
        jdbc.update("DELETE FROM progression_rules WHERE exercise_id IN (?, ?) OR prerequisite_exercise_id IN (?, ?)",
                prerequisite.getId(), target.getId(), prerequisite.getId(), target.getId());
        jdbc.update("DELETE FROM exercise_muscle_groups WHERE exercise_id IN (?, ?)",
                prerequisite.getId(), target.getId());
        jdbc.update("DELETE FROM exercises WHERE id IN (?, ?)", prerequisite.getId(), target.getId());
        profiles.findByUserId(contentManager.getId()).ifPresent(profiles::delete);
        users.delete(contentManager);
        profiles.findByUserId(member.getId()).ifPresent(profiles::delete);
        jdbc.update("DELETE FROM user_activity_logs WHERE user_id IN (?, ?)", member.getId(), contentManager.getId());
        users.delete(member);
    }

    private String bearer() {
        return "Bearer " + memberToken;
    }

    @Test
    @DisplayName("GET /api/content/progression-rules/tree tra cay rule seed (chi CONTENT_MANAGER)")
    void treeEndpointExposesSeededRulesAndRequiresContentManager() throws Exception {
        mockMvc.perform(get("/api/content/progression-rules/tree")
                        .header("Authorization", bearer()))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/content/progression-rules/tree")
                        .header("Authorization", "Bearer " + jwt.generate(contentManager.getEmail())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nodes").isArray())
                .andExpect(jsonPath("$.edges").isArray());
    }

    @Test
    @DisplayName("POST /api/member/progression/results dat nguong thi ghi MASTERED va tao session that")
    void passingResultUnlocksTargetAndPersistsSession() throws Exception {
        // Member Intermediate: bai Intermediate da mo theo level, chua MASTERED -> submit se chinh phuc bai.
        transactionTemplate.executeWithoutResult(status ->
                assertThat(unlockService.isLocked(target.getId(), member.getId())).isFalse());

        String body = objectMapper.writeValueAsString(new ProgressionRuleDtos.SubmitExerciseResultRequest(
                prerequisite.getCode(),
                List.of(
                        new ProgressionRuleDtos.SetResultInput(1, 10, 10, 0, 0),
                        new ProgressionRuleDtos.SetResultInput(2, 10, 10, 0, 0)),
                "LIBRARY"));

        mockMvc.perform(post("/api/member/progression/results")
                        .header("Authorization", bearer())
                        .contentType("application/json")
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.exercise.code").value(prerequisite.getCode()))
                .andExpect(jsonPath("$.cleanRate").value(100))
                .andExpect(jsonPath("$.evaluations[0].passed").value(true))
                .andExpect(jsonPath("$.newlyUnlocked.length()").value(1))
                .andExpect(jsonPath("$.newlyUnlocked[0].code").value(target.getCode()))
                .andExpect(jsonPath("$.sessionId").isNumber());

        Long profileId = profiles.findByUserId(member.getId()).orElseThrow().getId();
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM workout_sessions WHERE member_profile_id = ?", Integer.class, profileId))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject(
                "SELECT status FROM member_skill_progress WHERE member_profile_id = ? AND exercise_id = ?",
                String.class, profileId, target.getId())).isEqualTo("UNLOCKED");
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM session_set_results WHERE session_exercise_result_id IN "
                        + "(SELECT id FROM session_exercise_results WHERE workout_session_id IN "
                        + "(SELECT id FROM workout_sessions WHERE member_profile_id = ?))",
                Integer.class, profileId)).isEqualTo(2);
    }

    @Test
    @DisplayName("Khong dat nguong thi khong ghi UNLOCKED, van ghi lich su tap")
    void failingResultDoesNotUnlockTarget() throws Exception {
        String body = objectMapper.writeValueAsString(new ProgressionRuleDtos.SubmitExerciseResultRequest(
                prerequisite.getCode(),
                List.of(new ProgressionRuleDtos.SetResultInput(1, 10, 1, 0, 0)),
                "LIBRARY"));

        mockMvc.perform(post("/api/member/progression/results")
                        .header("Authorization", bearer())
                        .contentType("application/json")
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.evaluations[0].passed").value(false))
                .andExpect(jsonPath("$.newlyUnlocked.length()").value(0));

        Long profileId = profiles.findByUserId(member.getId()).orElseThrow().getId();
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM member_skill_progress WHERE member_profile_id = ? AND exercise_id = ? AND status = 'UNLOCKED'",
                Integer.class, profileId, target.getId())).isEqualTo(0);
    }

    @Test
    @DisplayName("Guest khong goi duoc POST /api/member/progression/results (401)")
    void guestCannotSubmitResults() throws Exception {
        String body = objectMapper.writeValueAsString(new ProgressionRuleDtos.SubmitExerciseResultRequest(
                prerequisite.getCode(), List.of(new ProgressionRuleDtos.SetResultInput(1, 10, 10, 0, 0)), "LIBRARY"));

        mockMvc.perform(post("/api/member/progression/results")
                        .contentType("application/json")
                        .content(body))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Thu tu level Beginner < Intermediate < Advanced ap dung nhat quan cho member")
    void levelLadderAppliesConsistently() {
        transactionTemplate.executeWithoutResult(status -> {
            assertThat(unlockService.memberLevelName(member.getId())).contains("Intermediate");
            assertThat(unlockService.isLevelLockedFor(member.getId(), "Beginner")).isFalse();
            assertThat(unlockService.isLevelLockedFor(member.getId(), "Intermediate")).isFalse();
            assertThat(unlockService.isLevelLockedFor(member.getId(), "Advanced")).isTrue();
            assertThat(unlockService.lockedExerciseIds(List.of(prerequisite.getId(), target.getId()), member.getId()))
                    .isEmpty();
            // Cong level cao hon van bi khoa khi member Intermediate.
            assertThat(unlockService.isLevelLockedFor(member.getId(), "Advanced")).isTrue();
        });
    }
}
