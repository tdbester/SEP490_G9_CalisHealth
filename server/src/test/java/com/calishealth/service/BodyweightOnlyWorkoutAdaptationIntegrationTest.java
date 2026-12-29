package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.dtos.EquipmentDtos.AdaptedExercise;
import com.calishealth.models.Exercise;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiem chung: moi buoi tap trong ke hoach deu chay duoc voi member CHI CO
 * trong luong co the.
 *
 * <p>Co che dieu chinh theo dung cu ({@link EquipmentAdapterService}) xu ly
 * 3 tang cho TUNG bai tap:
 * <ol>
 *   <li>T1/T2 — bai khong can dung cu, hoac member co dung cu → giu nguyen.</li>
 *   <li>T3 — bai can dung cu ma member thieu: thay bang bang anh xa
 *       {@code equipment_substitutions} (Tier 3).</li>
 *   <li>T2 — neu Tier 3 khong co: suy tu cay progression (BFS nguoc).</li>
 *   <li>Lop 1 — khong tim duoc → giu nguyen + gan co "can dung cu" (badge).</li>
 * </ol>
 *
 * <p>Test nay bao dam buoi tap nao cung KHONG con bai gan badge cho member
 * bodyweight — neu admin them buoi tap moi can dung cu ma chua co duong thay
 * the, test bat duoc ngay.</p>
 *
 * <p>Du lieu den tu migration V107 (nhanh PULL), V109 (nhanh PUSH / CORE),
 * V110 va V111 (ung vien thay the PUSH).</p>
 */
@SpringBootTest
class BodyweightOnlyWorkoutAdaptationIntegrationTest {

    /** Chi cac buoi tap nao nam trong ke hoach chinh cua he thong. */
    private static final List<String> PLAN_WORKOUT_PREFIX = List.of("WO-TREE-");

    @Autowired
    private EquipmentAdapterService adapter;

    @Autowired
    private WorkoutRepository workouts;

    @Autowired
    private ExerciseRepository exercises;

    @Autowired
    private org.springframework.transaction.PlatformTransactionManager transactionManager;

    @Test
    @DisplayName("Moi buoi tap trong ke hoach deu chay duoc voi member chi co bodyweight")
    void everyPlanWorkoutIsFullyDoableForBodyweightOnlyMember() {
        // `WorkoutEntry.exercises` la collection lazy -> phai giu session Hibernate
        // trong suot thao tac.
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            List<WorkoutEntry> plans = workouts.findAll().stream()
                    .filter(workout -> workout.getCode() != null)
                    .filter(workout -> PLAN_WORKOUT_PREFIX.stream()
                            .anyMatch(prefix -> workout.getCode().startsWith(prefix)))
                    .toList();

            assertThat(plans)
                    .as("Phai co buoi tap trong ke hoach de test co y nghia")
                    .isNotEmpty();

            for (WorkoutEntry workout : plans) {
                AdaptationResult result = adapter.adapt(workout, List.of(EquipmentCodes.BODYWEIGHT), null);
                Map<String, AdaptedExercise> details = result == null ? Map.of() : result.details();

                assertThat(details.values())
                        .filteredOn(AdaptedExercise::equipmentMissing)
                        .as("Buoi tap %s khong con bai gan co 'can dung cu'", workout.getCode())
                        .isEmpty();

                // Moi bai da thay deu phai la BODYWEIGHT_ONLY.
                assertThat(details.values())
                        .filteredOn(AdaptedExercise::adapted)
                        .allSatisfy(detail -> assertThat(detail.equipment())
                                .as("Bai thay the trong buoi tap %s phai khong can dung cu nao",
                                        workout.getCode())
                                .isEqualTo(EquipmentCodes.BODYWEIGHT));

                // Buoi tap khong lap bai: moi bai thay the chi xuat hien mot lan.
                assertThat(details.values())
                        .filteredOn(AdaptedExercise::adapted)
                        .extracting(AdaptedExercise::exerciseCode)
                        .as("Buoi tap %s khong lap bai", workout.getCode())
                        .doesNotHaveDuplicates();
            }
        });
    }

    @Test
    @DisplayName("Cac bai bodyweight moi deu la BODYWEIGHT_ONLY hoac BENCH va dang active")
    void newBodyweightExercisesAreActiveAndBodyweightOnly() {
        for (String code : List.of(
                "EX_304", "EX_305", "EX_306", "EX_307", "EX_308", "EX_309", "EX_310")) {
            Exercise exercise = exercises.findByCode(code).orElse(null);
            assertThat(exercise).as("Bai %s phai ton tai", code).isNotNull();
            assertThat(exercise.isActive()).as("Bai %s phai active", code).isTrue();
            // V165: EX_305 "Bench Triceps Dip" YEU CAU BENCH (khong con gan
            // BODYWEIGHT_ONLY sai), cac bai con lai deu khong can dung cu.
            assertThat(EquipmentCodes.normalise(exercise.getEquipment()))
                    .as("Bai %s phai la BODYWEIGHT_ONLY hoac BENCH (EX_305)", code)
                    .isIn(EquipmentCodes.BODYWEIGHT, "BENCH");
            if ("EX_305".equals(code)) {
                assertThat(EquipmentCodes.normalise(exercise.getEquipment()))
                        .as("EX_305 Bench Triceps Dip phai can BENCH")
                        .isEqualTo("BENCH");
            }
        }
    }

    @Test
    @DisplayName("Bai moi da duoc noi vao cay progression (hien duoc trong Exercise Tree)")
    void newBodyweightExercisesAppearInExerciseTree() {
        // Cay chi dung tu `progression_rules`, nen bai khong co canh nao thi
        // khong xuat hien tren man Exercise Tree.
        for (String code : List.of(
                "EX_304", "EX_305", "EX_306", "EX_307", "EX_308", "EX_309", "EX_310")) {
            Exercise exercise = exercises.findByCode(code).orElse(null);
            assertThat(exercise).as("Bai %s phai ton tai", code).isNotNull();

            boolean hasTreeEdge = !progressionRules
                    .findAllByExercise_IdOrPrerequisiteExercise_Id(exercise.getId(), exercise.getId())
                    .isEmpty();
            assertThat(hasTreeEdge)
                    .as("Bai %s phai co canh progression de hien trong cay", code)
                    .isTrue();
        }
    }

    @Autowired
    private com.calishealth.repository.ProgressionRuleRepository progressionRules;
}
