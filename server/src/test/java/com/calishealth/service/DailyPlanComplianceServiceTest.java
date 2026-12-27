package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.dtos.EquipmentDtos.AdaptationResult;
import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.Exercise;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.ExerciseRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DailyPlanComplianceServiceTest {

    @Mock private EquipmentAdapterService equipmentAdapter;
    @Mock private WorkoutVariantResolver variantResolver;
    @Mock private ExerciseRepository exercises;

    private DailyPlanComplianceService compliance;

    @BeforeEach
    void setUp() {
        compliance = new DailyPlanComplianceService(equipmentAdapter, variantResolver, exercises);
        // Default: adapter trả về "không có vi phạm" để các test không cần stub lặp lại.
        lenient().when(equipmentAdapter.adapt(any(), anyList(), any(), eq(true)))
                .thenReturn(AdaptationResult.empty());
    }

    private static Exercise exercise(String code, String equipment) {
        Exercise ex = new Exercise();
        ex.setCode(code);
        ex.setEquipment(equipment);
        return ex;
    }

    private static WorkoutEntry workout(String code, Exercise... items) {
        WorkoutEntry w = new WorkoutEntry();
        w.setCode(code);
        List<WorkoutExerciseItem> list = new ArrayList<>();

        for (Exercise ex : items) {
            WorkoutExerciseItem item = new WorkoutExerciseItem();
            item.setExercise(ex);

            list.add(item);
        }
        w.setExercises(list);
        return w;
    }

    @Test
    @DisplayName("allowedEquipment luôn gồm BODYWEIGHT_ONLY và chuẩn hoá code dụng cụ")
    void allowedEquipmentAlwaysIncludesBodyweight() {
        assertEquals(
                List.of("BODYWEIGHT_ONLY", "RINGS"),
                compliance.allowedEquipment(List.of("RINGS", "rings")));
        assertEquals(List.of("BODYWEIGHT_ONLY"), compliance.allowedEquipment(null));
    }

    @Test
    @DisplayName("Bodyweight luôn được phép, dụng cụ không khai báo thì bị từ chối")
    void isAllowedRespectsOwnedEquipment() {
        assertTrue(compliance.isAllowed("BODYWEIGHT_ONLY", List.of("RINGS")));
        assertTrue(compliance.isAllowed("RINGS", List.of("RINGS")));
        assertFalse(compliance.isAllowed("RESISTANCE_BAND", List.of("RINGS")));
        assertFalse(compliance.isAllowed("DUMBBELLS", List.of("RINGS")));
        assertTrue(compliance.isAllowed("DUMBBELLS", List.of("RINGS", "DUMBBELLS")));
    }

    @Test
    @DisplayName("isSystemCompliant từ chối workout có dropped exercise hoặc equipmentMissing")
    void isSystemCompliantRejectsDroppedAndMissing() {
        WorkoutEntry w = workout("WO-1", exercise("EX_250", "RESISTANCE_BAND"));
        when(equipmentAdapter.adapt(eq(w), anyList(), any(), eq(true)))
                .thenReturn(new AdaptationResult(
                        Map.of(), Map.of(), Set.of("EX_250")));
        assertFalse(compliance.isSystemCompliant(w, List.of("RINGS"), 7L));

        when(equipmentAdapter.adapt(eq(w), anyList(), any(), eq(true)))
                .thenReturn(new AdaptationResult(
                        Map.of("EX_250", "EX_301"),
                        Map.of("EX_250", new com.calishealth.dtos.EquipmentDtos.AdaptedExercise("EX_301", "Bodyweight Pull", "EX_250", "Band Pull-up", "BODYWEIGHT_ONLY", null, true, false, "EQUIPMENT_SUBSTITUTION")),
                        Set.of()));
        assertTrue(compliance.isSystemCompliant(w, List.of("RINGS"), 7L));
        assertFalse(compliance.isSystemCompliant(null, List.of("RINGS"), 7L));
    }

    @Test
    @DisplayName("resolveCompliantWorkout ưu tiên variant sạch, không trả workout vi phạm")
    void resolveCompliantWorkoutPrefersCleanVariant() {
        WorkoutEntry base = workout("WO-1", exercise("EX_250", "RESISTANCE_BAND"));
        WorkoutEntry variant = workout("WO-1-BW", exercise("EX_301", "BODYWEIGHT_ONLY"));
        when(equipmentAdapter.adapt(eq(base), anyList(), any(), eq(true)))
                .thenReturn(new AdaptationResult(Map.of(), Map.of(), Set.of("EX_250")));
        when(equipmentAdapter.adapt(eq(variant), anyList(), any(), eq(true)))
                .thenReturn(AdaptationResult.empty());

        assertEquals(variant, compliance.resolveCompliantWorkout(base, variant, List.of("RINGS"), 7L));
        assertNull(compliance.resolveCompliantWorkout(base, null, List.of("RINGS"), 7L));
    }

    @Test
    @DisplayName("resolveCompliantVariants bỏ qua những ngày không có phương án sạch")
    void resolveCompliantVariantsSkipsUnsafeDays() {
        WorkoutEntry safe = workout("WO-SAFE", exercise("EX_301", "BODYWEIGHT_ONLY"));
        WorkoutEntry unsafe = workout("WO-UNSAFE", exercise("EX_250", "RESISTANCE_BAND"));
        DailyPlanTemplate template = new DailyPlanTemplate();
        when(variantResolver.resolveAll(any(), any(), any())).thenReturn(Map.of());
        when(equipmentAdapter.adapt(eq(unsafe), anyList(), any(), eq(true)))
                .thenReturn(new AdaptationResult(Map.of(), Map.of(), Set.of("EX_250")));

        Map<String, WorkoutEntry> resolved = compliance.resolveCompliantVariants(
                List.of(safe, unsafe), template, List.of("RINGS"), 7L);
        assertEquals(1, resolved.size());
        assertEquals(safe, resolved.get("WO-SAFE"));
        assertNull(resolved.get("WO-UNSAFE"));
    }

    @Test
    @DisplayName("allExercisesAllowed kiểm tra từng bài trong workout")
    void allExercisesAllowedChecksEachExercise() {
        WorkoutEntry mixed = workout("WO-MIXED",
                exercise("EX_301", "BODYWEIGHT_ONLY"),
                exercise("EX_250", "RESISTANCE_BAND"));
        assertFalse(compliance.allExercisesAllowed(mixed, List.of("RINGS")));
        assertTrue(compliance.allExercisesAllowed(mixed, List.of("RINGS", "RESISTANCE_BAND")));
    }

    @Test
    @DisplayName("isMemberSwapMissingEquipment bật cảnh báo cho bài member tự đổi thiếu dụng cụ")
    void isMemberSwapMissingEquipmentFlagsMissingGear() {
        when(exercises.findByCode("EX_250"))
                .thenReturn(Optional.of(exercise("EX_250", "RESISTANCE_BAND")));
        when(exercises.findByCode("EX_301"))
                .thenReturn(Optional.of(exercise("EX_301", "BODYWEIGHT_ONLY")));

        assertTrue(compliance.isMemberSwapMissingEquipment("EX_250", List.of("RINGS")));
        assertFalse(compliance.isMemberSwapMissingEquipment("EX_301", List.of("RINGS")));
        assertFalse(compliance.isMemberSwapMissingEquipment(null, List.of("RINGS")));
        assertFalse(compliance.isMemberSwapMissingEquipment("EX_UNKNOWN", List.of("RINGS")));
    }
}
