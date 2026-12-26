package com.calishealth.controllers;

import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberWeeklyScore;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberWeeklyScoreRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.service.ExerciseUnlockService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiem chung luong API leaderboard cong khai cho guest va khoa level
 * theo xep hang Beginner &lt; Intermediate &lt; Advanced (5a0a728).
 */
@SpringBootTest
@AutoConfigureMockMvc
class LeaderboardGuestIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository users;

    @Autowired
    private MemberProfileRepository profiles;

    @Autowired
    private FitnessLevelRepository fitnessLevels;

    @Autowired
    private MemberWeeklyScoreRepository scores;

    @Autowired
    private ExerciseUnlockService unlockService;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private org.springframework.transaction.support.TransactionTemplate transactionTemplate;

    private User member;
    private FitnessLevel intermediate;
    private FitnessLevel advanced;
    private LocalDate weekStart;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        weekStart = LocalDate.now().minusDays(LocalDate.now().getDayOfWeek().getValue() - 1);

        member = new User();
        member.setEmail("it-lb-" + suffix + "@calishealth.test");
        member.setPassword("Test@123");
        member.setFullName("Leaderboard Integration Member");
        member.setRole(UserRole.MEMBER);
        member.setEnabled(true);
        member = users.save(member);

        intermediate = fitnessLevels.findByNameIgnoreCase("Intermediate").orElseThrow();
        advanced = fitnessLevels.findByNameIgnoreCase("Advanced").orElseThrow();

        MemberProfile profile = new MemberProfile();
        profile.setUser(member);
        profile.setFitnessLevel(intermediate);
        profiles.save(profile);

        MemberWeeklyScore score = new MemberWeeklyScore();
        score.setMember(profile);
        score.setFitnessLevel(intermediate);
        score.setWeekStart(weekStart);
        score.setSessionsScore(new BigDecimal("40"));
        score.setTimeScore(new BigDecimal("20"));
        score.setAccuracyScore(new BigDecimal("10"));
        score.setRestDayBonus(BigDecimal.ZERO);
        score.setStreakBonus(BigDecimal.ZERO);
        score.setTotalScore(new BigDecimal("70"));
        score.setRank(1);
        scores.save(score);
    }

    @AfterEach
    void tearDown() {
        jdbc.update("DELETE FROM member_weekly_scores WHERE member_profile_id IN "
                + "(SELECT id FROM member_profiles WHERE user_id = ?)", member.getId());
        profiles.findByUserId(member.getId()).ifPresent(profiles::delete);
        users.delete(member);
    }

    @Test
    @DisplayName("Guest GET /api/leaderboard/week/current tra 200, dung du lieu va myEntry = null")
    void guestCanReadCurrentWeekLeaderboardWithoutMyEntry() throws Exception {
        mockMvc.perform(get("/api/leaderboard/week/current").param("levelId", intermediate.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.levelId").value(intermediate.getId()))
                .andExpect(jsonPath("$.weekStart").value(weekStart.toString()))
                .andExpect(jsonPath("$.totalMembers").isNumber())
                .andExpect(jsonPath("$.myEntry").doesNotExist())
                .andExpect(jsonPath("$.entries").isArray());
    }

    @Test
    @DisplayName("Member dang nhap thay myEntry cua chinh minh trong level cua minh")
    void authenticatedMemberSeesOwnEntry() throws Exception {
        mockMvc.perform(get("/api/leaderboard/week/current")
                        .param("levelId", intermediate.getId().toString())
                        .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors
                                .authentication(new UsernamePasswordAuthenticationToken(
                                        member.getEmail(), null,
                                        List.of(new SimpleGrantedAuthority("ROLE_MEMBER"))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.myEntry.memberId").value(profiles.findByUserId(member.getId()).orElseThrow().getId()))
                .andExpect(jsonPath("$.myEntry.totalScore").value(70));
    }

    @Test
    @DisplayName("Member intermediate khong bi khoa bai Beginner/Intermediate, bi khoa bai Advanced")
    void intermediateRankUnlocksLowerLevelsAndLocksAdvanced() {
        transactionTemplate.executeWithoutResult(status -> {
            assertThat(unlockService.memberLevelName(member.getId())).contains("Intermediate");
            assertThat(unlockService.isLevelLockedFor(member.getId(), "Beginner")).isFalse();
            assertThat(unlockService.isLevelLockedFor(member.getId(), "Intermediate")).isFalse();
            assertThat(unlockService.isLevelLockedFor(member.getId(), advanced.getName())).isTrue();
        });
    }

    @Test
    @DisplayName("GET /api/leaderboard/week/my-score yeu cau xac thuc (401 cho guest)")
    void myScoreRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/leaderboard/week/my-score"))
                .andExpect(status().isUnauthorized());
    }
}
