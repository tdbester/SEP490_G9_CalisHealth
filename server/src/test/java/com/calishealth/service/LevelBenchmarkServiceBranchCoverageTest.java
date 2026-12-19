package com.calishealth.service;

import com.calishealth.dtos.LevelBenchmarkDtos.BenchmarkConfiguration;
import com.calishealth.dtos.LevelBenchmarkDtos.BenchmarkExercise;
import com.calishealth.dtos.LevelBenchmarkDtos.BenchmarkExerciseUpdate;
import com.calishealth.dtos.LevelBenchmarkDtos.CreateLevelRequest;
import com.calishealth.dtos.LevelBenchmarkDtos.LevelUpdate;
import com.calishealth.dtos.LevelBenchmarkDtos.UpdateBenchmarkConfiguration;
import com.calishealth.models.BenchmarkCriterion;
import com.calishealth.models.ConfigStatus;
import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.User;
import com.calishealth.repository.AssessmentQuestionRepository;
import com.calishealth.repository.BenchmarkCriterionRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import com.calishealth.service.survey.BenchmarkSurveySync;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Extra branch coverage for {@link LevelBenchmarkService}. */
@ExtendWith(MockitoExtension.class)
class LevelBenchmarkServiceBranchCoverageTest {

    @Mock private BenchmarkCriterionRepository criteria;
    @Mock private AssessmentQuestionRepository assessmentQuestions;
    @Mock private FitnessLevelRepository fitnessLevels;
    @Mock private ExerciseRepository exercises;
    @Mock private UserRepository users;
    @Mock private MemberProfileRepository memberProfiles;
    @Mock private WorkoutRepository workouts;
    @Mock private BenchmarkSurveySync surveySync;
    @Mock private MemberFitnessLevelService fitnessLevelsService;
    @InjectMocks private LevelBenchmarkService service;

    private static final String EMAIL = "cm@example.test";

    private static User actor() {
        User user = new User();
        user.setId(1L);
        user.setEmail(EMAIL);
        user.setFullName("Content Manager");
        return user;
    }

    private static Exercise exercise(String code, String name, String category) {
        Exercise exercise = new Exercise();
        exercise.setCode(code);
        exercise.setName(name);
        exercise.setCategory(category);
        exercise.setType("HEALTH");
        exercise.setSource("SYSTEM");
        return exercise;
    }

    private static FitnessLevel level(long id, String name, int min, int max, String status) {
        FitnessLevel level = new FitnessLevel();
        level.setId(id);
        level.setName(name);
        level.setScoreMin(min);
        level.setScoreMax(max);
        level.setStatus(status);
        level.setUpdatedAt(LocalDateTime.of(2026, 1, 1, 0, 0));
        return level;
    }

    private static BenchmarkCriterion criterion(long id, String slot, Exercise exercise, FitnessLevel level,
                                               BigDecimal min, BigDecimal max) {
        BenchmarkCriterion row = new BenchmarkCriterion();
        row.setId(id);
        row.setBenchmarkSlot(slot);
        row.setExercise(exercise);
        row.setFitnessLevel(level);
        row.setMinValue(min);
        row.setMaxValue(max);
        row.setCriterionWeight(BigDecimal.ONE);
        return row;
    }

    private void stubActor() {
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(actor()));
    }

    private void stubEmptyConfig() {
        lenient().when(criteria.findAll()).thenReturn(List.of());
        lenient().when(assessmentQuestions.findAllByQuestionTypeIgnoreCaseAndStatus("NUMBER", ConfigStatus.ACTIVE))
                .thenReturn(List.of());
        lenient().when(exercises.findAll()).thenReturn(List.of());
    }

    // ------------------------------------------------------------ updateConfiguration

    @Test
    @DisplayName("Cập nhật: level id không còn tồn tại -> 404")
    void updateConfigurationFailsWhenLevelDisappeared() {
        stubActor();
        FitnessLevel beginner = level(1L, "Beginner", 1, 3, "ACTIVE");
        lenient().when(exercises.findByCode("PUSH_UP")).thenReturn(Optional.of(exercise("PUSH_UP", "Push-up", "REPS")));
        lenient().when(fitnessLevels.existsById(5L)).thenReturn(true);
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(beginner));
        lenient().when(fitnessLevels.findById(5L)).thenReturn(Optional.empty());
        lenient().when(criteria.findAll()).thenReturn(List.of());

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.updateConfiguration(new UpdateBenchmarkConfiguration(
                        List.of(new BenchmarkExerciseUpdate("PUSH_UP", "REPS", 19, 40)),
                        List.of(new LevelUpdate(5L, "Beginner", 1, 3, "ACTIVE"))), EMAIL));
        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
    }

    @Test
    @DisplayName("Cập nhật: một bài được giữ lại thì survey không coi slot của nó là bị xoá")
    void updateConfigurationKeepsSurveySlotOfRetainedExercise() {
        stubActor();
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "REPS");
        FitnessLevel beginner = level(1L, "Beginner", 1, 3, "ACTIVE");
        List<BenchmarkCriterion> rows = List.of(
                criterion(1L, "PUSH_UP_MAX_REPS", pushUp, beginner, BigDecimal.ONE, BigDecimal.valueOf(19)),
                criterion(2L, "PUSH_UP_MAX_REPS", pushUp, beginner, BigDecimal.valueOf(20), BigDecimal.valueOf(40)));
        lenient().when(criteria.findAll()).thenReturn(rows);
        lenient().when(exercises.findByCode("PUSH_UP")).thenReturn(Optional.of(pushUp));
        lenient().when(exercises.findAll()).thenReturn(List.of(pushUp));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(beginner));
        lenient().when(fitnessLevels.findById(1L)).thenReturn(Optional.of(beginner));
        lenient().when(fitnessLevels.existsById(1L)).thenReturn(true);
        lenient().when(criteria.save(any(BenchmarkCriterion.class))).thenAnswer(inv -> inv.getArgument(0));

        service.updateConfiguration(new UpdateBenchmarkConfiguration(
                List.of(new BenchmarkExerciseUpdate("PUSH_UP", "REPS", 19, 40)),
                List.of(new LevelUpdate(1L, "Beginner", 1, 3, "ACTIVE"))), EMAIL);

        verify(surveySync).sync(any(), org.mockito.ArgumentMatchers.<java.util.Set<String>>argThat(java.util.Set::isEmpty), any());
    }

    @Test
    @DisplayName("Cập nhật: request thiếu exercises hoặc levels -> 400")
    void updateConfigurationRejectsNullParts() {
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.updateConfiguration(new UpdateBenchmarkConfiguration(null, List.of()), EMAIL)).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.updateConfiguration(new UpdateBenchmarkConfiguration(List.of(), null), EMAIL)).getStatusCode());
    }

    @Test
    @DisplayName("Cập nhật: danh sách bài rỗng -> 400")
    void updateConfigurationRejectsEmptyExerciseList() {
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.updateConfiguration(new UpdateBenchmarkConfiguration(
                        List.of(), List.of(new LevelUpdate(1L, "Beginner", 1, 3, "ACTIVE"))), EMAIL)).getStatusCode());
    }

    @Test
    @DisplayName("Cập nhật: phần tử bài null, mã null hoặc mã rỗng -> 400")
    void updateConfigurationRejectsInvalidExerciseEntries() {
        List<LevelUpdate> levels = List.of(new LevelUpdate(1L, "Beginner", 1, 3, "ACTIVE"));
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.updateConfiguration(new UpdateBenchmarkConfiguration(
                        java.util.Arrays.asList((BenchmarkExerciseUpdate) null), levels), EMAIL)).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.updateConfiguration(new UpdateBenchmarkConfiguration(
                        List.of(new BenchmarkExerciseUpdate(null, "REPS", 19, 40)), levels), EMAIL)).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.updateConfiguration(new UpdateBenchmarkConfiguration(
                        List.of(new BenchmarkExerciseUpdate("  ", "REPS", 19, 40)), levels), EMAIL)).getStatusCode());
    }

    @Test
    @DisplayName("Cập nhật: ngưỡng beginner < 1 -> 400")
    void updateConfigurationRejectsNonPositiveBeginnerThreshold() {
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.updateConfiguration(new UpdateBenchmarkConfiguration(
                        List.of(new BenchmarkExerciseUpdate("PUSH_UP", "REPS", 0, 40)),
                        List.of(new LevelUpdate(1L, "Beginner", 1, 3, "ACTIVE"))), EMAIL)).getStatusCode());
    }

    @Test
    @DisplayName("Cập nhật: category null -> 400")
    void updateConfigurationRejectsNullCategory() {
        lenient().when(exercises.findByCode("PUSH_UP")).thenReturn(Optional.of(exercise("PUSH_UP", "Push-up", "REPS")));

        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.updateConfiguration(new UpdateBenchmarkConfiguration(
                        List.of(new BenchmarkExerciseUpdate("PUSH_UP", null, 19, 40)),
                        List.of(new LevelUpdate(1L, "Beginner", 1, 3, "ACTIVE"))), EMAIL)).getStatusCode());
    }

    @Test
    @DisplayName("Cập nhật: level có tên null / điểm âm / khoảng ngược / trạng thái sai -> 400")
    void updateConfigurationRejectsInvalidLevels() {
        lenient().when(exercises.findByCode("PUSH_UP")).thenReturn(Optional.of(exercise("PUSH_UP", "Push-up", "REPS")));
        List<BenchmarkExerciseUpdate> exercises = List.of(new BenchmarkExerciseUpdate("PUSH_UP", "REPS", 19, 40));

        assert400(() -> service.updateConfiguration(new UpdateBenchmarkConfiguration(exercises,
                List.of(new LevelUpdate(1L, null, 1, 3, "ACTIVE"))), EMAIL));
        assert400(() -> service.updateConfiguration(new UpdateBenchmarkConfiguration(exercises,
                List.of(new LevelUpdate(1L, "Beginner", -1, 3, "ACTIVE"))), EMAIL));
        assert400(() -> service.updateConfiguration(new UpdateBenchmarkConfiguration(exercises,
                List.of(new LevelUpdate(1L, "Beginner", 4, 3, "ACTIVE"))), EMAIL));
        assert400(() -> service.updateConfiguration(new UpdateBenchmarkConfiguration(exercises,
                List.of(new LevelUpdate(1L, "Beginner", 1, 3, null))), EMAIL));
        assert400(() -> service.updateConfiguration(new UpdateBenchmarkConfiguration(exercises,
                List.of(new LevelUpdate(1L, "Beginner", 1, 3, "PAUSED"))), EMAIL));
    }

    private static void assert400(org.junit.jupiter.api.function.Executable executable) {
        ResponseStatusException error = assertThrows(ResponseStatusException.class, executable);
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    // ------------------------------------------------------------ deleteLevel

    @Test
    @DisplayName("Xoá level không giữ ngưỡng: dòng điểm của level đó cũng bị xoá")
    void deleteLevelWhenNotThresholdHolder() {
        stubActor();
        FitnessLevel a = level(1L, "A", 1, 3, "ACTIVE");
        FitnessLevel b = level(2L, "B", 4, 6, "ACTIVE");
        FitnessLevel c = level(3L, "C", 7, 9, "ACTIVE");
        FitnessLevel d = level(4L, "D", 10, 12, "ACTIVE");
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "REPS");
        lenient().when(fitnessLevels.findById(4L)).thenReturn(Optional.of(d));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(a, b, c, d));
        lenient().when(memberProfiles.countByFitnessLevel_Id(4L)).thenReturn(0L);
        lenient().when(exercises.existsInUseByDifficultyLevel("D")).thenReturn(false);
        lenient().when(workouts.existsByLevelIgnoreCase("D")).thenReturn(false);
        lenient().when(criteria.findAll()).thenReturn(List.of(
                criterion(1L, "PUSH_UP_MAX_REPS", pushUp, a, BigDecimal.ONE, BigDecimal.valueOf(19)),
                criterion(2L, null, pushUp, d, BigDecimal.ONE, BigDecimal.valueOf(19))));

        service.deleteLevel(4L, EMAIL);

        verify(criteria).deleteAll(org.mockito.ArgumentMatchers.argThat(
                (List<BenchmarkCriterion> rows) -> rows.size() == 1
                        && rows.get(0).getFitnessLevel().getId().equals(4L)));
        verify(criteria, never()).save(any());
    }

    @Test
    @DisplayName("Xoá level giữ ngưỡng: dòng legacy của level khác không bị xoá, ngưỡng được lưu lại")
    void deleteLevelWhenThresholdHolder() {
        stubActor();
        FitnessLevel a = level(1L, "A", 1, 3, "ACTIVE");
        FitnessLevel b = level(2L, "B", 4, 6, "ACTIVE");
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "REPS");
        lenient().when(fitnessLevels.findById(1L)).thenReturn(Optional.of(a));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(a, b));
        lenient().when(memberProfiles.countByFitnessLevel_Id(1L)).thenReturn(0L);
        lenient().when(exercises.existsInUseByDifficultyLevel("A")).thenReturn(false);
        lenient().when(workouts.existsByLevelIgnoreCase("A")).thenReturn(false);
        lenient().when(criteria.findAll()).thenReturn(List.of(
                criterion(1L, "PUSH_UP_MAX_REPS", pushUp, a, BigDecimal.ONE, BigDecimal.valueOf(19)),
                criterion(2L, "PUSH_UP_MAX_REPS", pushUp, a, BigDecimal.valueOf(20), null),
                criterion(3L, "LEGACY-PUSH_UP", pushUp, b, BigDecimal.ONE, BigDecimal.valueOf(19))));
        lenient().when(criteria.save(any(BenchmarkCriterion.class))).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(assessmentQuestions.findAllByQuestionTypeIgnoreCaseAndStatus("NUMBER", ConfigStatus.ACTIVE))
                .thenReturn(List.of());
        lenient().when(exercises.findAll()).thenReturn(List.of(pushUp));

        service.deleteLevel(1L, EMAIL);

        verify(criteria, org.mockito.Mockito.atLeastOnce()).save(any(BenchmarkCriterion.class));
    }

    @Test
    @DisplayName("Xoá level đầu tiên: khoảng điểm của level kế được nới xuống")
    void deleteLowestLevelExtendsNextLevel() {
        stubActor();
        FitnessLevel a = level(1L, "A", 1, 3, "ACTIVE");
        FitnessLevel b = level(2L, "B", 4, 6, "ACTIVE");
        lenient().when(fitnessLevels.findById(1L)).thenReturn(Optional.of(a));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(a, b));
        lenient().when(memberProfiles.countByFitnessLevel_Id(1L)).thenReturn(0L);
        lenient().when(exercises.existsInUseByDifficultyLevel("A")).thenReturn(false);
        lenient().when(workouts.existsByLevelIgnoreCase("A")).thenReturn(false);
        lenient().when(criteria.findAll()).thenReturn(List.of());
        lenient().when(assessmentQuestions.findAllByQuestionTypeIgnoreCaseAndStatus("NUMBER", ConfigStatus.ACTIVE))
                .thenReturn(List.of());
        lenient().when(exercises.findAll()).thenReturn(List.of());

        service.deleteLevel(1L, EMAIL);

        assertEquals(1, b.getScoreMin());
        verify(fitnessLevels).saveAndFlush(b);
    }

    // ------------------------------------------------------------ updateLevelStatus

    @Test
    @DisplayName("Đổi trạng thái: chữ thường được chuẩn hoá, level thấp nhất không hạ bậc ai")
    void updateLevelStatusNormalisesAndSkipsLowestLevel() {
        stubActor();
        FitnessLevel beginner = level(1L, "Beginner", 1, 3, "INACTIVE");
        FitnessLevel intermediate = level(2L, "Intermediate", 4, 6, "ACTIVE");
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(beginner));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(beginner, intermediate));
        stubEmptyConfig();

        service.updateLevelStatus("Beginner", "active", EMAIL);

        assertEquals("ACTIVE", beginner.getStatus());
        assertEquals(actor().getId(), beginner.getUpdatedBy().getId());
        verify(memberProfiles, never()).findAll();
    }

    @Test
    @DisplayName("Đổi trạng thái: không có level active thấp hơn -> không hạ bậc ai")
    void updateLevelStatusWithoutActiveLowerLevel() {
        stubActor();
        FitnessLevel beginner = level(1L, "Beginner", 1, 3, "INACTIVE");
        FitnessLevel advanced = level(3L, "Advanced", 7, 9, "ACTIVE");
        lenient().when(fitnessLevels.findByNameIgnoreCase("Advanced")).thenReturn(Optional.of(advanced));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(beginner, advanced));
        stubEmptyConfig();

        service.updateLevelStatus("Advanced", "INACTIVE", EMAIL);

        assertEquals("INACTIVE", advanced.getStatus());
        verify(memberProfiles, never()).findAll();
    }

    @Test
    @DisplayName("Đổi trạng thái: member ở level bị tắt được hạ xuống level active thấp hơn")
    void updateLevelStatusDowngradesMembers() {
        stubActor();
        FitnessLevel beginner = level(1L, "Beginner", 1, 3, "ACTIVE");
        FitnessLevel advanced = level(3L, "Advanced", 7, 9, "ACTIVE");
        MemberProfile matching = new MemberProfile();
        matching.setId(10L);
        matching.setFitnessLevel(advanced);
        MemberProfile withoutLevel = new MemberProfile();
        withoutLevel.setId(11L);
        withoutLevel.setFitnessLevel(null);
        MemberProfile otherLevel = new MemberProfile();
        otherLevel.setId(12L);
        otherLevel.setFitnessLevel(beginner);
        lenient().when(fitnessLevels.findByNameIgnoreCase("Advanced")).thenReturn(Optional.of(advanced));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(beginner, advanced));
        lenient().when(memberProfiles.findAll()).thenReturn(List.of(withoutLevel, otherLevel, matching));
        stubEmptyConfig();

        service.updateLevelStatus("Advanced", "INACTIVE", EMAIL);

        verify(fitnessLevelsService).changeLevel(matching, beginner);
        verify(fitnessLevelsService, never()).changeLevel(otherLevel, beginner);
        verify(fitnessLevelsService, never()).changeLevel(withoutLevel, beginner);
    }

    // ------------------------------------------------------------ createLevel

    @Test
    @DisplayName("Tạo level: tên rỗng, quá dài hoặc trạng thái sai -> 400")
    void createLevelRejectsInvalidInput() {
        assert400(() -> service.createLevel(new CreateLevelRequest("  ", "ACTIVE"), EMAIL));
        assert400(() -> service.createLevel(new CreateLevelRequest("A".repeat(51), "ACTIVE"), EMAIL));
        assert400(() -> service.createLevel(new CreateLevelRequest("New", "PAUSED"), EMAIL));
        assert400(() -> service.createLevel(new CreateLevelRequest("New", null), EMAIL));
    }

    @Test
    @DisplayName("Tạo level: lấy một điểm từ level rộng nhất khi đã đủ điểm")
    void createLevelShrinksWidestLevel() {
        stubActor();
        FitnessLevel a = level(1L, "A", 1, 2, "ACTIVE");
        FitnessLevel b = level(2L, "B", 3, 3, "ACTIVE");
        lenient().when(fitnessLevels.existsByNameIgnoreCase("C")).thenReturn(false);
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(a, b));
        stubEmptyConfig();

        service.createLevel(new CreateLevelRequest("C", "ACTIVE"), EMAIL);

        // a is the widest (2 points), it gives one point to the new top level.
        assertEquals(1, a.getScoreMin());
        assertEquals(1, a.getScoreMax());
        assertEquals(2, b.getScoreMin());
        assertEquals(2, b.getScoreMax());
    }

    @Test
    @DisplayName("Tạo level: không còn điểm nào -> 409")
    void createLevelRejectsWhenNoScoreLeft() {
        stubActor();
        FitnessLevel a = level(1L, "A", 1, 1, "ACTIVE");
        FitnessLevel b = level(2L, "B", 2, 2, "ACTIVE");
        FitnessLevel c = level(3L, "C", 3, 3, "ACTIVE");
        lenient().when(fitnessLevels.existsByNameIgnoreCase("D")).thenReturn(false);
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(a, b, c));
        stubEmptyConfig();

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.createLevel(new CreateLevelRequest("D", "ACTIVE"), EMAIL));
        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
    }

    @Test
    @DisplayName("Tạo level: người dùng không còn tồn tại -> 401")
    void createLevelRejectsUnknownActor() {
        lenient().when(fitnessLevels.existsByNameIgnoreCase("B")).thenReturn(false);
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of());
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());

        assertEquals(HttpStatus.UNAUTHORIZED, assertThrows(ResponseStatusException.class,
                () -> service.createLevel(new CreateLevelRequest("B", "ACTIVE"), EMAIL)).getStatusCode());
    }

    // ------------------------------------------------------------ grouping / system exercises

    @Test
    @DisplayName("Cấu hình: dòng không có slot bị bỏ qua")
    void configurationIgnoresRowsWithoutSlot() {
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "REPS");
        FitnessLevel holder = level(1L, "Beginner", 1, 3, "ACTIVE");
        lenient().when(criteria.findAll()).thenReturn(List.of(
                criterion(1L, null, pushUp, holder, BigDecimal.ONE, BigDecimal.valueOf(19))));
        stubEmptyConfig();
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(holder));

        assertTrue(service.getConfiguration().exercises().isEmpty());
    }

    @Test
    @DisplayName("Cấu hình: nguồn rỗng -> dựa vào người tạo")
    void configurationUsesCreatorWhenSourceIsBlank() throws Exception {
        Exercise creatorless = exercise("LEGACY", "Legacy", "REPS");
        creatorless.setCreatedBy(null);
        Exercise memberOwned = exercise("MINE", "Mine", "REPS");
        memberOwned.setCreatedBy(actor());
        java.lang.reflect.Field source = Exercise.class.getDeclaredField("source");
        source.setAccessible(true);
        source.set(creatorless, " ");
        source.set(memberOwned, " ");
        lenient().when(criteria.findAll()).thenReturn(List.of());
        lenient().when(assessmentQuestions.findAllByQuestionTypeIgnoreCaseAndStatus("NUMBER", ConfigStatus.ACTIVE))
                .thenReturn(List.of());
        lenient().when(exercises.findAll()).thenReturn(List.of(creatorless, memberOwned));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of());

        BenchmarkConfiguration configuration = service.getConfiguration();

        assertEquals(1, configuration.availableExercises().size());
        assertEquals("LEGACY", configuration.availableExercises().get(0).code());
    }

    @Test
    @DisplayName("Cấu hình: dòng thứ hai không có max -> ngưỡng 2 điểm = ngưỡng 1 điểm + 1")
    void configurationHandlesMissingSecondMax() {
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "REPS");
        FitnessLevel holder = level(1L, "Beginner", 1, 3, "ACTIVE");
        stubEmptyConfig();
        lenient().when(criteria.findAll()).thenReturn(List.of(
                criterion(1L, "PUSH_UP_MAX_REPS", pushUp, holder, BigDecimal.ONE, BigDecimal.valueOf(19)),
                criterion(2L, "PUSH_UP_MAX_REPS", pushUp, holder, BigDecimal.valueOf(20), null)));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(holder));

        BenchmarkExercise row = service.getConfiguration().exercises().get(0);

        assertEquals(19, row.beginnerMax());
        assertEquals(20, row.intermediateMax());
    }

    @Test
    @DisplayName("Cập nhật: hai bài tranh cùng slot -> bài sau dùng slot từ mã bài")
    void updateConfigurationReusesExistingSlotForFirstExercise() {
        stubActor();
        Exercise alpha = exercise("AAA", "Alpha", "REPS");
        Exercise beta = exercise("BBB", "Alpha", "REPS");
        FitnessLevel beginner = level(1L, "Beginner", 1, 3, "ACTIVE");
        lenient().when(criteria.findAll()).thenReturn(List.of(
                criterion(1L, "ALPHA_MAX_REPS", alpha, beginner, BigDecimal.ONE, BigDecimal.valueOf(19))));
        lenient().when(exercises.findByCode("BBB")).thenReturn(Optional.of(beta));
        lenient().when(exercises.findByCode("AAA")).thenReturn(Optional.of(alpha));
        lenient().when(exercises.findAll()).thenReturn(List.of(alpha, beta));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(beginner));
        lenient().when(fitnessLevels.findById(1L)).thenReturn(Optional.of(beginner));
        lenient().when(fitnessLevels.existsById(1L)).thenReturn(true);
        lenient().when(assessmentQuestions.findAllByQuestionTypeIgnoreCaseAndStatus("NUMBER", ConfigStatus.ACTIVE))
                .thenReturn(List.of());
        lenient().when(criteria.save(any(BenchmarkCriterion.class))).thenAnswer(inv -> inv.getArgument(0));

        service.updateConfiguration(new UpdateBenchmarkConfiguration(
                List.of(new BenchmarkExerciseUpdate("BBB", "REPS", 19, 40),
                        new BenchmarkExerciseUpdate("AAA", "REPS", 19, 40)),
                List.of(new LevelUpdate(1L, "Beginner", 2, 6, "ACTIVE"))), EMAIL);

        org.mockito.ArgumentCaptor<BenchmarkCriterion> captor = org.mockito.ArgumentCaptor.forClass(BenchmarkCriterion.class);
        verify(criteria, org.mockito.Mockito.atLeast(3)).save(captor.capture());
        List<String> slots = captor.getAllValues().stream().map(BenchmarkCriterion::getBenchmarkSlot).distinct().toList();
        assertEquals(List.of("ALPHA_MAX_REPS", "AAA_MAX_REPS"), slots);
    }

    // ------------------------------------------------------------ assessment helpers

    @Test
    @DisplayName("Gán level: chỉ lệch điểm (không có kết quả 0) -> hạ một bậc")
    void assignLevelFromOnboardingHandlesUnbalancedOnly() {
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "REPS");
        Exercise plank = exercise("PLANK", "Plank", "HOLD");
        FitnessLevel beginner = level(1L, "Beginner", 1, 3, "ACTIVE");
        FitnessLevel intermediate = level(2L, "Intermediate", 4, 6, "ACTIVE");
        MemberProfile profile = new MemberProfile();
        profile.setId(10L);
        lenient().when(criteria.findAll()).thenReturn(List.of(
                criterion(1L, "PUSH_UP_MAX_REPS", pushUp, beginner, BigDecimal.ONE, BigDecimal.valueOf(19)),
                criterion(2L, "PLANK_MAX_SECONDS", plank, beginner, BigDecimal.ONE, BigDecimal.valueOf(44))));
        lenient().when(assessmentQuestions.findAllByQuestionTypeIgnoreCaseAndStatus("NUMBER", ConfigStatus.ACTIVE))
                .thenReturn(List.of());
        lenient().when(exercises.findAll()).thenReturn(List.of(pushUp, plank));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(beginner, intermediate));
        lenient().when(memberProfiles.findByUser_Id(5L)).thenReturn(Optional.of(profile));

        Optional<String> name = service.assignLevelFromOnboarding(5L, Map.of(
                "PUSH_UP_MAX_REPS", 100,
                "PLANK_MAX_SECONDS", 1));

        assertEquals("Beginner", name.orElseThrow());
        verify(fitnessLevelsService).changeLevel(profile, beginner);
    }

    @Test
    @DisplayName("Gán level: profile chưa có -> tạo mới từ user reference")
    void assignLevelFromOnboardingCreatesMissingProfile() {
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "REPS");
        FitnessLevel beginner = level(1L, "Beginner", 1, 3, "ACTIVE");
        User user = actor();
        lenient().when(criteria.findAll()).thenReturn(List.of(
                criterion(1L, "PUSH_UP_MAX_REPS", pushUp, beginner, BigDecimal.ONE, BigDecimal.valueOf(19))));
        lenient().when(assessmentQuestions.findAllByQuestionTypeIgnoreCaseAndStatus("NUMBER", ConfigStatus.ACTIVE))
                .thenReturn(List.of());
        lenient().when(exercises.findAll()).thenReturn(List.of(pushUp));
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(beginner));
        lenient().when(memberProfiles.findByUser_Id(5L)).thenReturn(Optional.empty());
        lenient().when(users.getReferenceById(5L)).thenReturn(user);

        service.assignLevelFromOnboarding(5L, Map.of("PUSH_UP_MAX_REPS", 5));

        verify(fitnessLevelsService).changeLevel(org.mockito.ArgumentMatchers.argThat(
                profile -> profile.getUser() == user), org.mockito.ArgumentMatchers.eq(beginner));
    }

    @Test
    @DisplayName("Gán level: thiếu câu trả lời -> không gán")
    void assignLevelFromOnboardingNeedsEveryAnswer() {
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "REPS");
        FitnessLevel beginner = level(1L, "Beginner", 1, 3, "ACTIVE");
        lenient().when(criteria.findAll()).thenReturn(List.of(
                criterion(1L, "PUSH_UP_MAX_REPS", pushUp, beginner, BigDecimal.ONE, BigDecimal.valueOf(19))));
        stubEmptyConfig();
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(beginner));

        assertTrue(service.assignLevelFromOnboarding(5L, Map.of()).isEmpty());
        verify(fitnessLevelsService, never()).changeLevel(any(), any());
    }

    @Test
    @DisplayName("Chấm điểm: không có level active -> rỗng")
    void assessFromOnboardingWithoutActiveLevels() {
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "REPS");
        FitnessLevel inactive = level(1L, "Beginner", 1, 3, "INACTIVE");
        lenient().when(criteria.findAll()).thenReturn(List.of(
                criterion(1L, "PUSH_UP_MAX_REPS", pushUp, inactive, BigDecimal.ONE, BigDecimal.valueOf(19))));
        stubEmptyConfig();
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(inactive));

        assertTrue(service.assessFromOnboarding(Map.of("PUSH_UP_MAX_REPS", 5)).isEmpty());
    }

    @Test
    @DisplayName("Chấm điểm: thiếu câu trả lời -> rỗng")
    void assessFromOnboardingNeedsEveryAnswer() {
        Exercise pushUp = exercise("PUSH_UP", "Push-up", "REPS");
        FitnessLevel beginner = level(1L, "Beginner", 1, 3, "ACTIVE");
        lenient().when(criteria.findAll()).thenReturn(List.of(
                criterion(1L, "PUSH_UP_MAX_REPS", pushUp, beginner, BigDecimal.ONE, BigDecimal.valueOf(19))));
        stubEmptyConfig();
        lenient().when(fitnessLevels.findAll()).thenReturn(List.of(beginner));

        assertTrue(service.assessFromOnboarding(Map.of()).isEmpty());
    }

    @Test
    @DisplayName("Nhãn khoảng điểm: đơn vị null và ngưỡng 2 điểm bằng 0")
    void bandLabelHandlesNullUnitAndZeroIntermediateMax() throws Exception {
        Method bandLabel = LevelBenchmarkService.class.getDeclaredMethod("bandLabel", BenchmarkExercise.class, int.class);
        bandLabel.setAccessible(true);
        BenchmarkExercise noUnit = new BenchmarkExercise("SLOT", "CODE", "Name", "REPS", null, 10, 20, false, null);
        BenchmarkExercise zeroIntermediate = new BenchmarkExercise("SLOT", "CODE", "Name", "REPS", "reps", 10, 0, false, null);

        assertEquals("Up to 10", bandLabel.invoke(null, noUnit, 1));
        assertEquals("11–20", bandLabel.invoke(null, noUnit, 2));
        assertEquals("More than 20", bandLabel.invoke(null, noUnit, 3));
        assertEquals("Up to 10 reps", bandLabel.invoke(null, zeroIntermediate, 2));
    }
}
