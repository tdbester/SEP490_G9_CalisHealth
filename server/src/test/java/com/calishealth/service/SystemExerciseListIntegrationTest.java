package com.calishealth.service;

import com.calishealth.dtos.ExerciseFilterRequestDTO;
import com.calishealth.dtos.ExerciseFilterRequestDTO.ExerciseType;
import com.calishealth.dtos.ExerciseFilterRequestDTO.TargetSkill;
import com.calishealth.models.Exercise;
import com.calishealth.repository.ExerciseRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.HashSet;
import java.util.Locale;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Test danh sach bai tap he thong.
 *
 * <p>Luon y: migration {@code V96} da xoa TOAN BO bai tap trong he thong
 * (du lieu thu nghiem) -> database co the rong. Vi vay test nay TU SE seed
 * du lieu rieng truoc moi khi assert, thay vi dua vao du lieu seed san co.
 */
@SpringBootTest
// Test chay trong transaction cua Spring nen moi du lieu seed o @BeforeEach
// deu bi rollback sau moi test -> khong con ghi vao database dung chung.
@Transactional
class SystemExerciseListIntegrationTest {
    @Autowired
    private ExerciseService exerciseService;

    @Autowired
    private ExerciseRepository exerciseRepository;

    @Autowired
    private ExerciseMuscleGroupCatalog muscleGroupCatalog;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @BeforeEach
    void seedExercises() {
        // KHONG xoa du lieu cu: `session_exercise_results` tham chieu `exercises`
        // voi FK RESTRICT -> xoa se that bai. Chi them du lieu moi voi ma rieng.
        seedIfAbsent("SEED_EX_1", "Seed Handstand", "SKILL", "Back", "HANDSTAND");
        seedIfAbsent("SEED_EX_2", "Seed Chest Press", "HEALTH", "Chest", null);
    }

    /**
     * Them hoac cap nhat bai seed.
     *
     * <p>Chay trong transaction rieng: `muscleGroups` la collection lazy nen
     * phai co session mo khi gan nhom co.
     */
    private void seedIfAbsent(String code,
                              String name,
                              String type,
                              String muscle,
                              String skill) {
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            Exercise exercise = exerciseRepository.findByCode(code).orElseGet(Exercise::new);
            exercise.setCode(code);
            exercise.setName(name);
            exercise.setType(type);
            exercise.setDescription("Seed data cho test danh sach bai tap");
            exercise.setCategory("REPS");
            exercise.setLevel("Beginner");
            exercise.setGuideSteps("Step 1\nStep 2");
            exercise.setSource("SYSTEM");
            // Spec loc `moderation_status IN ('ACTIVE','ACCEPTED')` -> phai la "ACTIVE".
            exercise.setModerationStatus("ACTIVE");
            exercise.setActive(true);
            exercise.setTargetSkill(skill == null ? null : Exercise.EntryTargetSkill.valueOf(skill));
            exerciseRepository.saveAndFlush(exercise);

            // Nhom co -> luu qua bang lien ket `exercise_muscle_groups`
            // (spec loc theo join nay, khong phai theo cot chuoi `muscle_group`).
            muscleGroupCatalog.assign(exercise, muscle);
            exerciseRepository.saveAndFlush(exercise);
        });
    }

    @Test
    void exerciseCatalogUsesCanonicalTypesSourcesAndCountingCategories() {
        var exercises = exerciseRepository.findAll();

        assertThat(exercises).isNotEmpty().allSatisfy(exercise -> {
            assertThat(exercise.getType()).isIn("HEALTH", "SKILL");
            assertThat(exercise.getSource()).isIn("SYSTEM", "CUSTOM");
            assertThat(exercise.getCategory()).isIn("REPS", "HOLD");
        });

        // Chi xet bai DANG hoat dong: V96 soft-delete bai cu (active=0, DELETED)
        // roi V98 seed lai cung ten -> `findAll()` tra ca ban DELETED lan ACTIVE.
        // Trung ten o ban DELETED khong phai loi du lieu.
        var activeExercises = exercises.stream()
                .filter(Exercise::isActive)
                .toList();

        var systemExerciseKeys = activeExercises.stream()
                .filter(Exercise::isSystem)
                .map(exercise -> exercise.getName().trim().toLowerCase(Locale.ROOT)
                        + "|" + exercise.getType().toUpperCase(Locale.ROOT))
                .toList();
        assertThat(new HashSet<>(systemExerciseKeys)).hasSameSizeAs(systemExerciseKeys);
    }

    @Test
    void filtersAndPaginatesAcceptedSystemSkillExercises() {
        ExerciseFilterRequestDTO filter = new ExerciseFilterRequestDTO();
        filter.setType(ExerciseType.SKILL);
        filter.setTargetSkill(TargetSkill.HANDSTAND);
        filter.setPage(0);
        filter.setSize(1);

        var page = exerciseService.getSystemExercises(filter);

        // Size = 1 -> trang chi tra 1 phan tu, nen danh sach khong bao gio rong.
        assertThat(page.content()).hasSize(1);
        assertThat(page.content().get(0).type()).isEqualTo(ExerciseType.SKILL);
        assertThat(page.content().get(0).targetSkill()).isEqualTo(TargetSkill.HANDSTAND);
        assertThat(page.totalElements()).isGreaterThanOrEqualTo(1);
        assertThat(page.pageSize()).isEqualTo(1);
    }

    @Test
    void searchesSystemExercisesByNameOrMuscleGroup() {
        ExerciseFilterRequestDTO filter = new ExerciseFilterRequestDTO();
        filter.setType(ExerciseType.HEALTH);
        filter.setSearch("chest");

        var page = exerciseService.getSystemExercises(filter);

        assertThat(page.content()).isNotEmpty();
        assertThat(page.content()).allMatch(exercise ->
                exercise.targetMuscle().toLowerCase().contains("chest"));
    }
}
