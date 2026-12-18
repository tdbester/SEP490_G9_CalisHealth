package com.calishealth.service;

import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSkillProgress;
import com.calishealth.models.ProgressionRule;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Mở khoá bài tập theo trình độ của member.
 *
 * <p>Sau khi member xác định trình độ (khảo sát hoặc hồ sơ), mọi bài có độ khó
 * không vượt quá trình độ đó được mở khoá: Beginner mở hết Beginner,
 * Intermediate mở Beginner + Intermediate, Advanced mở tất cả. Bài khó hơn
 * trình độ vẫn phải đi qua cây progression.</p>
 */
class ExerciseUnlockServiceLevelUnlockTest {
    private ProgressionRuleRepository rules;
    private MemberSkillProgressRepository skillProgress;
    private MemberProfileRepository memberProfiles;
    private FitnessLevelRepository fitnessLevels;
    private ExerciseUnlockService service;

    @BeforeEach
    void setUp() {
        rules = mock(ProgressionRuleRepository.class);
        skillProgress = mock(MemberSkillProgressRepository.class);
        memberProfiles = mock(MemberProfileRepository.class);
        fitnessLevels = mock(FitnessLevelRepository.class);
        service = new ExerciseUnlockService(rules, skillProgress, memberProfiles,
                mock(UserRepository.class), fitnessLevels, mock(MemberOnboardingService.class));
        // Thang level chuẩn trong DB.
        when(fitnessLevels.findAll(any(Sort.class))).thenReturn(List.of(
                level(1L, "Beginner"),
                level(2L, "Intermediate"),
                level(3L, "Advanced")));
    }

    @Test
    @DisplayName("Chua co trinh do -> khong mo khoa gi theo level")
    void withoutLevelNothingIsUnlockedByLevel() {
        Exercise root = entry(1L, "Beginner base", "Beginner");
        Exercise child = entry(2L, "Beginner next", "Beginner");
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(rule(child, root)));
        when(memberProfiles.findByUserId(5L)).thenReturn(Optional.empty());

        Map<Long, String> states = service.statesByExercise(5L);

        // Van theo luat progression: bai con con khoa.
        assertThat(states.get(2L)).isEqualTo(ExerciseUnlockService.STATE_LOCKED);
    }

    @Test
    @DisplayName("Beginner -> mo khoa het bai Beginner, bai Intermediate van khoa")
    void beginnerUnlocksOnlyBeginnerExercises() {
        Exercise root = entry(1L, "Beginner base", "Beginner");
        Exercise beginnerChild = entry(2L, "Beginner next", "Beginner");
        Exercise intermediateChild = entry(3L, "Intermediate", "Intermediate");
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(
                rule(beginnerChild, root),
                rule(intermediateChild, root)));
        givenLevel("Beginner");

        Map<Long, String> states = service.statesByExercise(5L);

        assertThat(states.get(2L)).isEqualTo(ExerciseUnlockService.STATE_CURRENT);
        assertThat(states.get(3L)).isEqualTo(ExerciseUnlockService.STATE_LOCKED);
    }

    @Test
    @DisplayName("Intermediate -> mo khoa Beginner + Intermediate, Advanced van khoa")
    void intermediateUnlocksBeginnerAndIntermediate() {
        Exercise root = entry(1L, "Beginner base", "Beginner");
        Exercise intermediateChild = entry(2L, "Intermediate", "Intermediate");
        Exercise advancedChild = entry(3L, "Advanced", "Advanced");
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(
                rule(intermediateChild, root),
                rule(advancedChild, root)));
        givenLevel("Intermediate");

        Map<Long, String> states = service.statesByExercise(5L);

        assertThat(states.get(2L)).isEqualTo(ExerciseUnlockService.STATE_CURRENT);
        assertThat(states.get(3L)).isEqualTo(ExerciseUnlockService.STATE_LOCKED);
    }

    @Test
    @DisplayName("Advanced -> mo khoa tat ca")
    void advancedUnlocksEverything() {
        Exercise root = entry(1L, "Beginner base", "Beginner");
        Exercise intermediateChild = entry(2L, "Intermediate", "Intermediate");
        Exercise advancedChild = entry(3L, "Advanced", "Advanced");
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(
                rule(intermediateChild, root),
                rule(advancedChild, root)));
        givenLevel("Advanced");

        Map<Long, String> states = service.statesByExercise(5L);

        assertThat(states.get(2L)).isEqualTo(ExerciseUnlockService.STATE_CURRENT);
        assertThat(states.get(3L)).isEqualTo(ExerciseUnlockService.STATE_CURRENT);
    }

    @Test
    @DisplayName("Bai da MASTERED giu nguyen trang thai")
    void masteredExerciseKeepsItsState() {
        Exercise root = entry(1L, "Beginner base", "Beginner");
        Exercise child = entry(2L, "Beginner next", "Beginner");
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(rule(child, root)));

        MemberProfile profile = new MemberProfile();
        profile.setId(77L);
        when(memberProfiles.findByUserId(5L)).thenReturn(Optional.of(profile));
        when(skillProgress.findAllByMemberProfile_IdAndExercise_IdIn(any(), any()))
                .thenReturn(List.of(skill(root, ProgressionRuleService.PROGRESS_UNLOCKED)));
        givenLevel("Beginner");

        Map<Long, String> states = service.statesByExercise(5L);

        assertThat(states.get(1L)).isEqualTo(ExerciseUnlockService.STATE_MASTERED);
    }

    @Test
    @DisplayName("Bai co do kho khong xac dinh -> van khoa theo luat progression")
    void exerciseWithoutLevelKeepsProgressionLock() {
        Exercise root = entry(1L, "Base", "Beginner");
        Exercise child = entry(2L, "Khong ro do kho", null);
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(rule(child, root)));
        givenLevel("Advanced");

        Map<Long, String> states = service.statesByExercise(5L);

        assertThat(states.get(2L)).isEqualTo(ExerciseUnlockService.STATE_LOCKED);
    }

    @Test
    @DisplayName("isLocked: bai duoc mo khoa theo level -> khong khoa")
    void isLockedIsFalseForLevelUnlockedExercise() {
        Exercise root = entry(1L, "Beginner base", "Beginner");
        Exercise child = entry(2L, "Beginner next", "Beginner");
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(rule(child, root)));
        givenLevel("Beginner");

        assertThat(service.isLocked(2L, 5L)).isFalse();
    }

    // ---- helpers ----

    private void givenLevel(String name) {
        MemberProfile profile = new MemberProfile();
        profile.setId(77L);
        profile.setFitnessLevel(level(99L, name));
        when(memberProfiles.findByUserId(5L)).thenReturn(Optional.of(profile));
    }

    private static FitnessLevel level(Long id, String name) {
        FitnessLevel level = new FitnessLevel();
        level.setId(id);
        level.setName(name);
        level.setStatus("ACTIVE");
        return level;
    }

    private static Exercise entry(Long id, String name, String difficulty) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode("EX-" + id);
        exercise.setName(name);
        exercise.setSource("SYSTEM");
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

    private static MemberSkillProgress skill(Exercise exercise, String status) {
        MemberSkillProgress progress = new MemberSkillProgress();
        progress.setExercise(exercise);
        progress.setStatus(status);
        return progress;
    }
}
