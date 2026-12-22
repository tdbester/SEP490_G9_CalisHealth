package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.dtos.EquipmentDtos.AdaptedExercise;
import com.calishealth.models.Exercise;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiem chung buoi tap PULL cho member CHI CO trong luong co the.
 *
 * <p>Buoi "Pull & Lever (Beginner · Health)" gom nhieu bai can xa keo / day
 * khang luc. Member khong co dung cu gi nen buoi tap do phai duoc dieu chienh
 * ve toan bai BODYWEIGHT_ONLY — khong con bai nao gan co "can dung cu".
 *
 * <p>Du lieu lay tu migration {@code V107} (bai PULL bodyweight + cay
 * progression + anh xa thay the).</p>
 */
@SpringBootTest
class BodyweightPullAdaptationIntegrationTest {

    @Autowired
    private EquipmentAdapterService adapter;

    @Autowired
    private WorkoutRepository workouts;

    @Autowired
    private ExerciseRepository exercises;

    @Autowired
    private org.springframework.transaction.PlatformTransactionManager transactionManager;

    @Test
    @DisplayName("Pull & Lever (Beginner · Health): member chi co bodyweight -> moi bai deu khong can dung cu")
    void beginnerPullWorkoutIsFullyBodyweightForBodyweightOnlyMember() {
        // `WorkoutEntry.exercises` la collection lazy -> phai giu session Hibernate
        // trong suot thao tac.
        new org.springframework.transaction.support.TransactionTemplate(transactionManager)
                .executeWithoutResult(status -> assertAdaptedWorkout());
    }

    private void assertAdaptedWorkout() {
        var workout = workouts.findByCode("WO-TREE-PULL-BEG-HLT")
                .orElseThrow(() -> new AssertionError("Khong tim thay buoi tap WO-TREE-PULL-BEG-HLT"));

        AdaptationResult result = adapter.adapt(workout, List.of(EquipmentCodes.BODYWEIGHT), null);

        assertThat(result).isNotNull();
        Map<String, AdaptedExercise> details = result.details();

        // Buoi tap goc co bai can xa keo -> phai co bai duoc thay.
        boolean hasEquipmentExercise = workout.getExercises().stream()
                .anyMatch(item -> item.getExercise() != null
                        && !EquipmentCodes.BODYWEIGHT.equals(
                                EquipmentCodes.normalise(item.getExercise().getEquipment())));
        assertThat(hasEquipmentExercise)
                .as("Buoi tap goc co bai can dung cu - test moi co y nghia")
                .isTrue();

        // Khong bai nao con "can dung cu".
        assertThat(details.values())
                .filteredOn(AdaptedExercise::equipmentMissing)
                .as("Moi bai trong buoi tap PULL deu phai lam duoc voi BODYWEIGHT_ONLY")
                .isEmpty();

        // Voi bai thay the, dung cu phai la BODYWEIGHT_ONLY.
        assertThat(details.values())
                .filteredOn(AdaptedExercise::adapted)
                .allSatisfy(detail -> assertThat(detail.equipment())
                        .as("Bai thay the phai khong can dung cu nao")
                        .isEqualTo(EquipmentCodes.BODYWEIGHT));

        // Khong bai thay the nao trung nhau (buoi tap khong lap bai).
        assertThat(details.values())
                .filteredOn(AdaptedExercise::adapted)
                .extracting(AdaptedExercise::exerciseCode)
                .doesNotHaveDuplicates();
    }

    @Test
    @DisplayName("Cac bai PULL bodyweight moi deu la BODYWEIGHT_ONLY va dang active")
    void newBodyweightPullExercisesAreActiveAndBodyweightOnly() {
        for (String code : List.of("EX_297", "EX_298", "EX_299", "EX_300", "EX_301", "EX_302", "EX_303")) {
            Exercise exercise = exercises.findByCode(code).orElse(null);
            assertThat(exercise).as("Bai %s phai ton tai", code).isNotNull();
            assertThat(exercise.isActive()).as("Bai %s phai active", code).isTrue();
            assertThat(EquipmentCodes.normalise(exercise.getEquipment()))
                    .as("Bai %s phai la BODYWEIGHT_ONLY hoac BENCH (Table Row can ban/table)", code)
                    .isIn(EquipmentCodes.BODYWEIGHT, "BENCH");
            assertThat(exercise.getMovementGroup())
                    .as("Bai %s phai thuoc nhom PULL", code)
                    .isEqualTo(Exercise.MovementGroup.PULL);
        }
    }
}
