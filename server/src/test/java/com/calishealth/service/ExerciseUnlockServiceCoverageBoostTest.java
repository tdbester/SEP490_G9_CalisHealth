package com.calishealth.service;

import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSkillProgress;
import com.calishealth.models.ProgressionRule;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberSkillProgressRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Coverage boost for the remaining branches of {@link ExerciseUnlockService}. */
class ExerciseUnlockServiceCoverageBoostTest {
    private static final Long MEMBER_ID = 42L;
    private static final Long PROFILE_ID = 77L;

    private ProgressionRuleRepository rules;
    private MemberSkillProgressRepository skillProgress;
    private MemberProfileRepository memberProfiles;
    private FitnessLevelRepository fitnessLevels;
    private MemberOnboardingService onboarding;
    private ExerciseRepository exercises;
    private ExerciseUnlockService service;

    @BeforeEach
    void setUp() {
        rules = mock(ProgressionRuleRepository.class);
        skillProgress = mock(MemberSkillProgressRepository.class);
        memberProfiles = mock(MemberProfileRepository.class);
        fitnessLevels = mock(FitnessLevelRepository.class);
        onboarding = mock(MemberOnboardingService.class);
        exercises = mock(ExerciseRepository.class);
        service = new ExerciseUnlockService(rules, skillProgress, memberProfiles,
                mock(UserRepository.class), fitnessLevels, onboarding, exercises);
        lenient().when(fitnessLevels.findAll(any(Sort.class))).thenReturn(List.of(
                level(1L, "Beginner"), level(2L, "Intermediate"), level(3L, "Advanced")));
    }

    private static FitnessLevel level(Long id, String name) {
        FitnessLevel level = new FitnessLevel();
        level.setId(id);
        level.setName(name);
        return level;
    }

    private static Exercise exercise(Long id, String difficulty, boolean system) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode("EX-" + id);
        exercise.setName("Exercise " + id);
        exercise.setSystem(system);
        exercise.setDifficultyLevel(difficulty);
        return exercise;
    }

    private static ProgressionRule rule(Exercise exercise, Exercise prerequisite) {
        ProgressionRule rule = new ProgressionRule();
        rule.setExercise(exercise);
        rule.setPrerequisiteExercise(prerequisite);
        rule.setStatus(ProgressionRuleService.STATUS_ACTIVE);
        return rule;
    }

    private MemberProfile profileWithLevel(String levelName) {
        MemberProfile profile = new MemberProfile();
        profile.setId(PROFILE_ID);
        profile.setFitnessLevel(levelName == null ? null : level(99L, levelName));
        when(memberProfiles.findByUserId(MEMBER_ID)).thenReturn(Optional.of(profile));
        return profile;
    }

    @Test
    @DisplayName("statesByExercise: skipped survey without a level unlocks all non-mastered exercises")
    void skippedSurveyUnlocksTreeWithoutLevel() {
        Exercise root = exercise(1L, "Beginner", true);
        Exercise child = exercise(2L, "Advanced", true);
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(rule(child, root)));
        when(memberProfiles.findByUserId(MEMBER_ID)).thenReturn(Optional.empty());
        when(onboarding.hasSkippedSurvey(MEMBER_ID)).thenReturn(true);

        Map<Long, String> states = service.statesByExercise(MEMBER_ID);

        assertThat(states).containsEntry(1L, ExerciseUnlockService.STATE_CURRENT)
                .containsEntry(2L, ExerciseUnlockService.STATE_CURRENT);
    }

    @Test
    @DisplayName("memberLevelName: null member, missing profile, blank level and valid level")
    void memberLevelNameVariants() {
        assertThat(service.memberLevelName(null)).isEmpty();
        when(memberProfiles.findByUserId(MEMBER_ID)).thenReturn(Optional.empty());
        assertThat(service.memberLevelName(MEMBER_ID)).isEmpty();
        profileWithLevel("   ");
        assertThat(service.memberLevelName(MEMBER_ID)).isEmpty();
        profileWithLevel("Beginner");
        assertThat(service.memberLevelName(MEMBER_ID)).contains("Beginner");
    }

    @Test
    @DisplayName("isLevelLockedFor: blank/null arguments and unknown ladder return false")
    void isLevelLockedForHandlesBlankAndUnknownLevels() {
        assertThat(service.isLevelLockedFor(null, "Advanced")).isFalse();
        assertThat(service.isLevelLockedFor(MEMBER_ID, null)).isFalse();
        assertThat(service.isLevelLockedFor(MEMBER_ID, "   ")).isFalse();
        profileWithLevel(null);
        assertThat(service.isLevelLockedFor(MEMBER_ID, "Advanced")).isFalse();
        profileWithLevel("Beginner");
        assertThat(service.isLevelLockedFor(MEMBER_ID, "Custom Level")).isFalse();
        assertThat(service.isLevelLockedFor(MEMBER_ID, "advanced")).isTrue();
    }

    @Test
    @DisplayName("isLocked and lockedExerciseIds: outside-tree system exercises above member level are locked")
    void lockedExerciseIdsAppliesLevelGateOutsideTree() {
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of());
        profileWithLevel("Beginner");
        Exercise hard = exercise(10L, "Advanced", true);
        Exercise easy = exercise(11L, "Beginner", true);
        Exercise custom = exercise(12L, "Advanced", false);
        when(exercises.findById(10L)).thenReturn(Optional.of(hard));
        when(exercises.findById(11L)).thenReturn(Optional.of(easy));
        when(exercises.findAllById(any())).thenReturn(List.of(hard, easy, custom));

        assertThat(service.isLocked(10L, MEMBER_ID)).isTrue();
        assertThat(service.isLocked(11L, MEMBER_ID)).isFalse();
        assertThat(service.isLocked(12L, MEMBER_ID)).isFalse();
        assertThat(service.lockedExerciseIds(List.of(10L, 11L, 12L, 10L), MEMBER_ID))
                .containsExactly(10L);
    }

    @Test
    @DisplayName("levelLadder: falls back to the standard ladder when fitness level query fails")
    void levelLadderFallsBackOnRepositoryFailure() {
        when(fitnessLevels.findAll(any(Sort.class))).thenThrow(new IllegalStateException("DB down"));
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of());
        profileWithLevel("Intermediate");

        assertThat(service.memberLevelName(MEMBER_ID)).contains("Intermediate");
        assertThat(service.isLevelLockedFor(MEMBER_ID, "Advanced")).isTrue();
    }

    @Test
    @DisplayName("isMastered: UNLOCKED status escapes the level gate; other statuses stay locked")
    void isMasteredChecksSkillProgressStatus() {
        MemberProfile profile = profileWithLevel("Beginner");
        when(skillProgress.findByMemberProfile_IdAndExercise_Id(PROFILE_ID, 10L))
                .thenReturn(Optional.of(progress(ProgressionRuleService.PROGRESS_UNLOCKED)));
        when(skillProgress.findByMemberProfile_IdAndExercise_Id(PROFILE_ID, 11L))
                .thenReturn(Optional.of(progress(ProgressionRuleService.PROGRESS_IN_PROGRESS)));
        when(skillProgress.findByMemberProfile_IdAndExercise_Id(PROFILE_ID, 12L))
                .thenReturn(Optional.empty());
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of());
        when(exercises.findAllById(any())).thenReturn(List.of(
                exercise(10L, "Advanced", true), exercise(11L, "Advanced", true),
                exercise(12L, "Advanced", true)));

        assertThat(service.lockedExerciseIds(List.of(10L, 11L, 12L), MEMBER_ID))
                .containsExactlyInAnyOrder(11L, 12L);
    }

    private static MemberSkillProgress progress(String status) {
        MemberSkillProgress row = new MemberSkillProgress();
        row.setStatus(status);
        return row;
    }
}
