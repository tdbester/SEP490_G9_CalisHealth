package com.calishealth.service;

import com.calishealth.dtos.MemberScheduleDtos.ExerciseOptionResponse;
import com.calishealth.models.Exercise;
import com.calishealth.models.ProgressionRule;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Test {@link WorkoutRegressionService}: BFS cây progression hai chiều, sắp xếp,
 * cờ khoá/dụng cụ và các hàm kiểm tra thay bài.
 */
@ExtendWith(MockitoExtension.class)
class WorkoutRegressionServiceTest {

    @Mock private ProgressionRuleRepository rules;
    @Mock private ExerciseRepository exercises;
    @Mock private ExerciseUnlockService unlockService;

    @InjectMocks private WorkoutRegressionService service;

    private Exercise squat;
    private Exercise assistedSquat;
    private Exercise bodyweightSquat;
    private Exercise jumpSquat;

    private static Exercise exercise(long id, String code, String name, String level,
                                     boolean active, String equipment) {
        Exercise exercise = new Exercise();
        exercise.setId(id);
        exercise.setCode(code);
        exercise.setName(name);
        exercise.setDifficultyLevel(level);
        exercise.setType("REPS");
        exercise.setActive(active);
        exercise.setEquipment(equipment);
        return exercise;
    }

    private static ProgressionRule edge(Exercise prerequisite, Exercise exercise) {
        ProgressionRule rule = new ProgressionRule();
        rule.setPrerequisiteExercise(prerequisite);
        rule.setExercise(exercise);
        return rule;
    }

    @BeforeEach
    void setUp() {
        squat = exercise(1L, "SQ", "Squat", "Intermediate", true, "BARBELL");
        assistedSquat = exercise(2L, "SQ_ASSIST", "Assisted squat", "Beginner", true, "RESISTANCE_BAND");
        bodyweightSquat = exercise(3L, "SQ_BW", "Bodyweight squat", "Beginner", true, "BODYWEIGHT");
        jumpSquat = exercise(4L, "SQ_JUMP", "Jump squat", "Advanced", true, "BODYWEIGHT");
    }

    /** SQ_ASSIST -> SQ -> SQ_JUMP, và SQ_BW -> SQ_ASSIST. */
    private void seedTree() {
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(
                edge(assistedSquat, squat),
                edge(bodyweightSquat, assistedSquat),
                edge(squat, jumpSquat)));
    }

    private void repoKnows(Exercise... all) {
        when(exercises.findAllById(any())).thenAnswer(invocation -> {
            Collection<Long> ids = invocation.getArgument(0);
            return List.of(all).stream().filter(item -> ids.contains(item.getId())).toList();
        });
    }

    @Test
    @DisplayName("regressionsOf: bài gốc không tồn tại -> rỗng")
    void regressionsMissingExercise() {
        when(exercises.findByCode("NONE")).thenReturn(Optional.empty());

        assertThat(service.regressionsOf("NONE", null)).isEmpty();
    }

    @Test
    @DisplayName("regressionsOf: không có cạnh nào -> rỗng")
    void regressionsWithoutEdges() {
        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of());

        assertThat(service.regressionsOf("SQ", null)).isEmpty();
    }

    @Test
    @DisplayName("regressionsOf: BFS đi ngược, gần trước, kèm parentCode")
    void regressionsBreadthFirst() {
        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        seedTree();
        repoKnows(assistedSquat, bodyweightSquat);

        List<ExerciseOptionResponse> options = service.regressionsOf("SQ", null);

        assertThat(options).extracting(ExerciseOptionResponse::code)
                .containsExactly("SQ_ASSIST", "SQ_BW");
        assertThat(options.get(0).distance()).isEqualTo(1);
        assertThat(options.get(0).parentCode()).isEqualTo("SQ");
        assertThat(options.get(1).distance()).isEqualTo(2);
        assertThat(options.get(1).parentCode()).isEqualTo("SQ_ASSIST");
        assertThat(options.get(0).direction()).isEqualTo(WorkoutRegressionService.DIRECTION_EASIER);
        assertThat(options.get(0).isEasier()).isTrue();
        assertThat(options.get(0).locked()).isFalse();
        assertThat(options.get(0).equipmentAvailable()).isNull();
    }

    @Test
    @DisplayName("regressionsOf: member có id -> đánh dấu bài khoá")
    void regressionsMarksLocked() {
        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        seedTree();
        repoKnows(assistedSquat, bodyweightSquat);
        when(unlockService.lockedExerciseIds(any(), org.mockito.ArgumentMatchers.eq(11L)))
                .thenReturn(Set.of(2L));

        List<ExerciseOptionResponse> options = service.regressionsOf("SQ", 11L);

        assertThat(options.get(0).locked()).isTrue();
        assertThat(options.get(1).locked()).isFalse();
    }

    @Test
    @DisplayName("regressionsOf: bỏ bài inactive hoặc không tìm thấy entity")
    void regressionsSkipsInactiveAndMissing() {
        Exercise inactive = exercise(5L, "SQ_OFF", "Off squat", "Beginner", false, "BODYWEIGHT");
        Exercise notReturned = exercise(6L, "SQ_GHOST", "Ghost", "Beginner", true, "BODYWEIGHT");
        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(
                edge(assistedSquat, squat), edge(inactive, squat), edge(notReturned, squat)));
        when(exercises.findAllById(any())).thenAnswer(invocation -> {
            Collection<Long> ids = invocation.getArgument(0);
            return List.of(assistedSquat, inactive).stream()
                    .filter(item -> ids.contains(item.getId())).toList();
        });

        List<ExerciseOptionResponse> options = service.regressionsOf("SQ", null);

        assertThat(options).extracting(ExerciseOptionResponse::code).containsExactly("SQ_ASSIST");
    }

    @Test
    @DisplayName("regressionsOf: sắp theo level rồi tên khi cùng khoảng cách")
    void regressionsSortsByLevelThenName() {
        Exercise advanced = exercise(7L, "SQ_ADV", "Advanced squat", "Advanced", true, "BODYWEIGHT");
        Exercise beginnerZ = exercise(8L, "SQ_Z", "Zebra squat", "Beginner", true, "BODYWEIGHT");
        Exercise beginnerA = exercise(9L, "SQ_A", "Apple squat", "Beginner", true, "BODYWEIGHT");
        Exercise unknownLevel = exercise(10L, "SQ_U", "Unknown squat", null, true, "BODYWEIGHT");
        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(
                edge(advanced, squat), edge(beginnerZ, squat),
                edge(beginnerA, squat), edge(unknownLevel, squat)));
        repoKnows(advanced, beginnerZ, beginnerA, unknownLevel);

        List<ExerciseOptionResponse> options = service.regressionsOf("SQ", null);

        assertThat(options).extracting(ExerciseOptionResponse::code)
                .containsExactly("SQ_A", "SQ_Z", "SQ_ADV", "SQ_U");
    }

    @Test
    @DisplayName("regressionsOf: có danh sách dụng cụ -> đánh dấu đủ/thiếu")
    void regressionsMarksEquipment() {
        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        seedTree();
        repoKnows(assistedSquat, bodyweightSquat);

        List<ExerciseOptionResponse> options = service.regressionsOf("SQ", null, List.of("RESISTANCE_BAND"));

        assertThat(options.get(0).equipmentAvailable()).isTrue();
        assertThat(options.get(1).equipmentAvailable()).isTrue();
        assertThat(options.get(0).equipment()).isEqualTo("RESISTANCE_BAND");
    }

    @Test
    @DisplayName("progressionsOf: đi xuôi cây, bài khó hơn, cờ khoá theo member")
    void progressionsForward() {
        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        seedTree();
        repoKnows(jumpSquat);
        when(unlockService.lockedExerciseIds(any(), org.mockito.ArgumentMatchers.eq(11L)))
                .thenReturn(Set.of(4L));

        List<ExerciseOptionResponse> options = service.progressionsOf("SQ", 11L);

        assertThat(options).hasSize(1);
        assertThat(options.get(0).code()).isEqualTo("SQ_JUMP");
        assertThat(options.get(0).direction()).isEqualTo(WorkoutRegressionService.DIRECTION_HARDER);
        assertThat(options.get(0).isHarder()).isTrue();
        assertThat(options.get(0).locked()).isTrue();
        assertThat(options.get(0).parentCode()).isEqualTo("SQ");
    }

    @Test
    @DisplayName("progressionsOf: bài gốc không tồn tại hoặc không có hậu kiện -> rỗng")
    void progressionsEmpty() {
        when(exercises.findByCode("NONE")).thenReturn(Optional.empty());
        assertThat(service.progressionsOf("NONE", null)).isEmpty();

        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        when(rules.findAllByOrderByIdAsc()).thenReturn(List.of(edge(assistedSquat, squat)));
        assertThat(service.progressionsOf("SQ", null)).isEmpty();
    }

    @Test
    @DisplayName("isValidReplacement: hợp lệ chỉ khi là tiền kiện trong cây")
    void validReplacement() {
        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        seedTree();
        repoKnows(assistedSquat, bodyweightSquat);

        assertThat(service.isValidReplacement("SQ", "SQ_ASSIST")).isTrue();
        assertThat(service.isValidReplacement("SQ", "SQ_BW")).isTrue();
        assertThat(service.isValidReplacement("SQ", "SQ_JUMP")).isFalse();
        assertThat(service.isValidReplacement("SQ", "SQ")).isFalse();
        assertThat(service.isValidReplacement(null, "SQ_ASSIST")).isFalse();
        assertThat(service.isValidReplacement("SQ", null)).isFalse();
    }

    @Test
    @DisplayName("isValidHarderReplacement: hợp lệ chỉ khi là hậu kiện")
    void validHarderReplacement() {
        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        seedTree();
        repoKnows(jumpSquat);

        assertThat(service.isValidHarderReplacement("SQ", "SQ_JUMP")).isTrue();
        assertThat(service.isValidHarderReplacement("SQ", "SQ_ASSIST")).isFalse();
        assertThat(service.isValidHarderReplacement("SQ", "SQ")).isFalse();
        assertThat(service.isValidHarderReplacement(null, null)).isFalse();
    }

    @Test
    @DisplayName("isUnlocked: bài không tồn tại -> false, ngược lại theo unlock service")
    void isUnlockedChecks() {
        when(exercises.findByCode("NONE")).thenReturn(Optional.empty());
        assertThat(service.isUnlocked("NONE", 1L)).isFalse();

        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        when(unlockService.isLocked(1L, 1L)).thenReturn(false);
        when(unlockService.isLocked(1L, 2L)).thenReturn(true);
        assertThat(service.isUnlocked("SQ", 1L)).isTrue();
        assertThat(service.isUnlocked("SQ", 2L)).isFalse();
    }

    @Test
    @DisplayName("exists: mã rỗng/không tồn tại/inactive -> false")
    void existsChecks() {
        assertThat(service.exists(null)).isFalse();
        assertThat(service.exists("  ")).isFalse();

        Exercise inactive = exercise(20L, "OFF", "Off", "Beginner", false, "BODYWEIGHT");
        when(exercises.findByCode("OFF")).thenReturn(Optional.of(inactive));
        assertThat(service.exists(" OFF ")).isFalse();

        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        assertThat(service.exists("SQ")).isTrue();

        when(exercises.findByCode("NONE")).thenReturn(Optional.empty());
        assertThat(service.exists("NONE")).isFalse();
    }

    @Test
    @DisplayName("levelRank: Beginner < Intermediate < Advanced < không xếp")
    void levelRanks() {
        assertThat(WorkoutRegressionService.levelRank("Beginner")).isEqualTo(0);
        assertThat(WorkoutRegressionService.levelRank(" intermediate ")).isEqualTo(1);
        assertThat(WorkoutRegressionService.levelRank("ADVANCED")).isEqualTo(2);
        assertThat(WorkoutRegressionService.levelRank("Elite")).isEqualTo(99);
        assertThat(WorkoutRegressionService.levelRank(null)).isEqualTo(99);
        assertThat(WorkoutRegressionService.levelRank("   ")).isEqualTo(99);
    }

    @Test
    @DisplayName("regressionsOf: không gọi unlock service khi memberId null")
    void noUnlockLookupWithoutMember() {
        when(exercises.findByCode("SQ")).thenReturn(Optional.of(squat));
        seedTree();
        repoKnows(assistedSquat, bodyweightSquat);

        service.regressionsOf("SQ", null);

        verify(unlockService, never()).lockedExerciseIds(any(), anyLong());
    }
}
