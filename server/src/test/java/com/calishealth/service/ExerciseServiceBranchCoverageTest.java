package com.calishealth.service;

import com.calishealth.dtos.ExerciseDtos.CreateExerciseRequest;
import com.calishealth.dtos.ExerciseDtos.ExerciseModerationHistoryResponse;
import com.calishealth.dtos.ExerciseDtos.ExerciseResponse;
import com.calishealth.dtos.ExerciseFilterRequestDTO;
import com.calishealth.models.Exercise;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.User;
import com.calishealth.repository.ExerciseModerationHistoryRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Bo sung coverage cho {@link ExerciseService}: loc theo trang thai khoa, phan trang,
 * fallback huong dan, validate create/update, updateStatus va cac bo loc lich su/cho duyet.
 */
class ExerciseServiceBranchCoverageTest {

    private ExerciseRepository exercises;
    private ExerciseModerationHistoryRepository moderationHistory;
    private UserRepository users;
    private MediaRegistryService mediaRegistry;
    private ProgressionRuleRepository progressionRules;
    private FitnessLevelRepository fitnessLevels;
    private ExerciseMuscleGroupCatalog muscleGroupCatalog;
    private SystemNotificationService systemNotifications;
    private ExercisePhysiologyService physiologyService;
    private ContentNameGuardService contentNameGuard;
    private ExerciseUnlockService unlockService;
    private FormRuleAdminService formRuleAdminService;
    private ExerciseService service;

    private static final String EMAIL = "cm@calishealth.vn";

    @BeforeEach
    void setUp() {
        exercises = mock(ExerciseRepository.class);
        moderationHistory = mock(ExerciseModerationHistoryRepository.class);
        users = mock(UserRepository.class);
        mediaRegistry = mock(MediaRegistryService.class);
        progressionRules = mock(ProgressionRuleRepository.class);
        fitnessLevels = mock(FitnessLevelRepository.class);
        muscleGroupCatalog = mock(ExerciseMuscleGroupCatalog.class);
        systemNotifications = mock(SystemNotificationService.class);
        physiologyService = mock(ExercisePhysiologyService.class);
        contentNameGuard = mock(ContentNameGuardService.class);
        unlockService = mock(ExerciseUnlockService.class);
        formRuleAdminService = mock(FormRuleAdminService.class);
        service = new ExerciseService(
                exercises, moderationHistory, users, mock(JdbcTemplate.class), mediaRegistry,
                progressionRules, fitnessLevels, muscleGroupCatalog, systemNotifications,
                physiologyService, contentNameGuard, unlockService, formRuleAdminService);
        stubLevels();
    }

    private static FitnessLevel level(String name, int min, String status) {
        FitnessLevel lv = new FitnessLevel();
        lv.setName(name);
        lv.setScoreMin(min);
        lv.setStatus(status);
        return lv;
    }

    private void stubLevels() {
        List<FitnessLevel> levels = List.of(
                level("Beginner", 0, "ACTIVE"),
                level("Intermediate", 30, "ACTIVE"),
                level("Advanced", 60, "INACTIVE"));
        lenient().when(fitnessLevels.findAll()).thenReturn(levels);
        lenient().when(fitnessLevels.findByNameIgnoreCase(anyString())).thenAnswer(inv -> {
            String name = inv.getArgument(0, String.class);
            return levels.stream().filter(l -> l.getName().equalsIgnoreCase(name)).findFirst();
        });
    }

    private static Exercise exercise(Long id, String name, String type) {
        Exercise e = new Exercise();
        e.setId(id);
        e.setCode("EX_" + id);
        e.setName(name);
        e.setType(type);
        e.setCategory("REPS");
        e.setDifficultyLevel("Beginner");
        e.setInstructions("Description");
        e.setExecutionSteps("Step 1\nStep 2");
        e.setModerationStatus("ACTIVE");
        e.setActive(true);
        e.setDefaultSets(3);
        e.setDefaultReps(10);
        e.setUpdatedAt(LocalDateTime.of(2026, 1, 1, 10, 0));
        return e;
    }

    private static User member(long id) {
        User user = new User();
        user.setId(id);
        user.setEmail(EMAIL);
        user.setFullName("Member One");
        return user;
    }

    private static CreateExerciseRequest request(String name, String type, String category,
                                                 String level, String muscleGroup,
                                                 Integer sets, Integer reps, Integer duration) {
        return new CreateExerciseRequest(name, type, "desc", category, muscleGroup, level,
                "Step 1", sets, reps, duration, null);
    }

    private static ExerciseModerationHistoryResponse history(
            String decision, String type, String level, String muscle, String search,
            LocalDateTime reviewedAt) {
        return new ExerciseModerationHistoryResponse(
                1L, search + "-CODE", search, type, muscle, level, "Desc", "REPS", "Guide",
                null, null, "Member One", decision, null, reviewedAt);
    }

    // ------------------------------------------------- normalizeLockStatus

    @Test
    @DisplayName("normalizeLockStatus: null / rong / la -> ALL")
    void normalizeLockStatusDefaults() {
        assertThat(ExerciseService.normalizeLockStatus(null)).isEqualTo(ExerciseService.LOCK_STATUS_ALL);
        assertThat(ExerciseService.normalizeLockStatus("   ")).isEqualTo(ExerciseService.LOCK_STATUS_ALL);
        assertThat(ExerciseService.normalizeLockStatus("unknown")).isEqualTo(ExerciseService.LOCK_STATUS_ALL);
    }

    @Test
    @DisplayName("normalizeLockStatus: khong phan biet hoa thuong")
    void normalizeLockStatusCaseInsensitive() {
        assertThat(ExerciseService.normalizeLockStatus(" locked ")).isEqualTo(ExerciseService.LOCK_STATUS_LOCKED);
        assertThat(ExerciseService.normalizeLockStatus("Unlocked")).isEqualTo(ExerciseService.LOCK_STATUS_UNLOCKED);
    }

    // ------------------------------------------- getSystemExercises (lock filter)

    @Test
    @DisplayName("getSystemExercises: type null -> 400")
    void getSystemExercisesRejectsNullType() {
        ExerciseFilterRequestDTO filter = new ExerciseFilterRequestDTO();
        filter.setType(null);

        assertThatThrownBy(() -> service.getSystemExercises(filter))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("getSystemExercises: loc LOCKED chi giu bai dang khoa cua member")
    void getSystemExercisesFiltersByLocked() {
        Exercise locked = exercise(10L, "Push-up", "HEALTH");
        Exercise unlocked = exercise(11L, "Squat", "HEALTH");
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class))).thenReturn(List.of(locked, unlocked));
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member(7L)));
        when(unlockService.statesByExercise(7L)).thenReturn(Map.of(10L, ExerciseUnlockService.STATE_LOCKED));

        ExerciseFilterRequestDTO filter = new ExerciseFilterRequestDTO();
        filter.setLockStatus("LOCKED");

        var result = service.getSystemExercises(filter, EMAIL);

        assertThat(result.content()).hasSize(1);
        assertThat(result.content().get(0).id()).isEqualTo(10L);
        assertThat(result.totalElements()).isEqualTo(1);
        assertThat(result.totalPages()).isEqualTo(1);
    }

    @Test
    @DisplayName("getSystemExercises: loc UNLOCKED loai bai dang khoa")
    void getSystemExercisesFiltersByUnlocked() {
        Exercise locked = exercise(10L, "Push-up", "HEALTH");
        Exercise unlocked = exercise(11L, "Squat", "HEALTH");
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class))).thenReturn(List.of(locked, unlocked));
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member(7L)));
        when(unlockService.statesByExercise(7L)).thenReturn(Map.of(10L, ExerciseUnlockService.STATE_LOCKED));

        ExerciseFilterRequestDTO filter = new ExerciseFilterRequestDTO();
        filter.setLockStatus("UNLOCKED");

        var result = service.getSystemExercises(filter, EMAIL);

        assertThat(result.content()).hasSize(1);
        assertThat(result.content().get(0).id()).isEqualTo(11L);
    }

    @Test
    @DisplayName("getSystemExercises: guest + loc LOCKED -> khong bai nao (khong co trang thai khoa)")
    void getSystemExercisesGuestLockedIsEmpty() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class))).thenReturn(List.of(e));

        ExerciseFilterRequestDTO filter = new ExerciseFilterRequestDTO();
        filter.setLockStatus("LOCKED");

        var result = service.getSystemExercises(filter, null);

        assertThat(result.content()).isEmpty();
    }

    @Test
    @DisplayName("getSystemExercises: loc khoa, danh sach rong -> phan trang rong")
    void getSystemExercisesLockFilterEmpty() {
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class))).thenReturn(List.of());

        ExerciseFilterRequestDTO filter = new ExerciseFilterRequestDTO();
        filter.setLockStatus("LOCKED");
        filter.setPage(-3);
        filter.setSize(0);

        var result = service.getSystemExercises(filter, null);

        assertThat(result.content()).isEmpty();
        assertThat(result.currentPage()).isZero();
        assertThat(result.pageSize()).isEqualTo(1);
        assertThat(result.totalPages()).isZero();
        assertThat(result.hasNext()).isFalse();
        assertThat(result.hasPrevious()).isFalse();
    }

    @Test
    @DisplayName("getSystemExercises: loc khoa, trang vuot qua -> kep ve trang cuoi")
    void getSystemExercisesClampsPage() {
        Exercise a = exercise(10L, "A", "HEALTH");
        Exercise b = exercise(11L, "B", "HEALTH");
        Exercise c = exercise(12L, "C", "HEALTH");
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class))).thenReturn(List.of(a, b, c));

        ExerciseFilterRequestDTO filter = new ExerciseFilterRequestDTO();
        filter.setLockStatus("UNLOCKED");
        filter.setPage(9);
        filter.setSize(2);

        var result = service.getSystemExercises(filter, null);

        assertThat(result.currentPage()).isEqualTo(1);
        assertThat(result.content()).hasSize(1);
        assertThat(result.hasPrevious()).isTrue();
        assertThat(result.hasNext()).isFalse();
    }

    // ---------------------------------------------------------- toListItem

    @Test
    @DisplayName("getSystemExercises: map goal, targetSkill, icon va equipment")
    void getSystemExercisesMapsEnums() {
        Exercise e = exercise(10L, "Push-up", "health");
        e.setGoal(Exercise.EntryGoal.STAY_FIT);
        e.setTargetSkill(Exercise.EntryTargetSkill.HANDSTAND);
        e.setIcon("icon.png");
        e.setEquipment("PULL_UP_BAR");
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(e)));

        var result = service.getSystemExercises(new ExerciseFilterRequestDTO());

        var item = result.content().get(0);
        assertThat(item.type()).isEqualTo(ExerciseFilterRequestDTO.ExerciseType.HEALTH);
        assertThat(item.goal()).isEqualTo(ExerciseFilterRequestDTO.ExerciseGoal.STAY_FIT);
        assertThat(item.targetSkill()).isEqualTo(ExerciseFilterRequestDTO.TargetSkill.HANDSTAND);
        assertThat(item.icon()).isEqualTo("icon.png");
        assertThat(item.equipment()).isEqualTo("PULL_UP_BAR");
        assertThat(item.locked()).isNull();
    }

    @Test
    @DisplayName("getSystemExercises: member co email nhung khong ton tai -> locked null")
    void getSystemExercisesMemberMissing() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(e)));
        when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());

        var result = service.getSystemExercises(new ExerciseFilterRequestDTO(), EMAIL);

        assertThat(result.content().get(0).locked()).isNull();
    }

    @Test
    @DisplayName("getSystemExercises: email rong -> khong tra user")
    void getSystemExercisesBlankEmail() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(e)));

        var result = service.getSystemExercises(new ExerciseFilterRequestDTO(), "   ");

        assertThat(result.content().get(0).locked()).isNull();
        verify(users, never()).findByEmail(anyString());
    }

    @Test
    @DisplayName("getSystemExercises: member khong co bai nao dang khoa -> locked false")
    void getSystemExercisesMemberHasEmptyLockedSet() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(e)));
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member(7L)));
        when(unlockService.statesByExercise(7L)).thenReturn(Map.of());

        var result = service.getSystemExercises(new ExerciseFilterRequestDTO(), EMAIL);

        assertThat(result.content().get(0).locked()).isFalse();
    }

    // -------------------------------------------------- getSystemExerciseDetail

    @Test
    @DisplayName("getSystemExerciseDetail: fallback guide -> executionSteps, co stepsVi, goal, targetSkill")
    void getSystemExerciseDetailMapsOptionalFields() {
        Exercise e = exercise(17L, "Push-up", "HEALTH");
        e.setExecutionSteps(null);
        e.setGuide(null);
        e.setGuideSteps("Step A\n\n Step B ");
        e.setExecutionStepsVi("Buoc 1\nBuoc 2");
        e.setGoal(Exercise.EntryGoal.BUILD_MUSCLE);
        e.setTargetSkill(Exercise.EntryTargetSkill.MUSCLE_UP);
        e.setMovementGroup(null);
        e.setCategory("HOLD");
        when(exercises.findAcceptedByIdAndSource(17L, "SYSTEM")).thenReturn(Optional.of(e));

        var result = service.getSystemExerciseDetail(17L);

        assertThat(result.guideSteps()).containsExactly("Step A", "Step B");
        assertThat(result.guideStepsVi()).containsExactly("Buoc 1", "Buoc 2");
        assertThat(result.goal()).isEqualTo("BUILD_MUSCLE");
        assertThat(result.targetSkill()).isEqualTo("MUSCLE_UP");
        assertThat(result.movementGroup()).isNull();
        assertThat(result.category()).isEqualTo("HOLD");
        assertThat(result.hasExerciseTree()).isFalse();
        assertThat(result.locked()).isNull();
    }

    @Test
    @DisplayName("getSystemExerciseDetail: stepsVi rong -> danh sach rong")
    void getSystemExerciseDetailBlankStepsVi() {
        Exercise e = exercise(17L, "Push-up", "HEALTH");
        e.setExecutionStepsVi("   ");
        when(exercises.findAcceptedByIdAndSource(17L, "SYSTEM")).thenReturn(Optional.of(e));

        assertThat(service.getSystemExerciseDetail(17L).guideStepsVi()).isEmpty();
    }

    @Test
    @DisplayName("getSystemExerciseDetail: level rong -> label null")
    void getSystemExerciseDetailBlankLevel() {
        Exercise e = exercise(17L, "Push-up", "HEALTH");
        e.setDifficultyLevel("   ");
        when(exercises.findAcceptedByIdAndSource(17L, "SYSTEM")).thenReturn(Optional.of(e));

        assertThat(service.getSystemExerciseDetail(17L).level()).isNull();
    }

    @Test
    @DisplayName("getSystemExerciseDetail: member khong ton tai -> locked false")
    void getSystemExerciseDetailMemberMissing() {
        Exercise e = exercise(17L, "Push-up", "HEALTH");
        when(exercises.findAcceptedByIdAndSource(17L, "SYSTEM")).thenReturn(Optional.of(e));
        when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());

        assertThat(service.getSystemExerciseDetail(17L, EMAIL).locked()).isFalse();
    }

    @Test
    @DisplayName("getSystemExerciseDetail: email rong -> locked null")
    void getSystemExerciseDetailBlankEmail() {
        Exercise e = exercise(17L, "Push-up", "HEALTH");
        when(exercises.findAcceptedByIdAndSource(17L, "SYSTEM")).thenReturn(Optional.of(e));

        assertThat(service.getSystemExerciseDetail(17L, "  ").locked()).isNull();
    }

    @Test
    @DisplayName("getSystemExerciseDetail: description null -> dung instructions")
    void getSystemExerciseDetailFallsBackToInstructions() {
        Exercise e = exercise(17L, "Push-up", "HEALTH");
        e.setDescription(null);
        e.setInstructions("English instructions");
        e.setInstructionsVi("Huong dan");
        when(exercises.findAcceptedByIdAndSource(17L, "SYSTEM")).thenReturn(Optional.of(e));

        var result = service.getSystemExerciseDetail(17L);

        assertThat(result.description()).isEqualTo("English instructions");
        assertThat(result.descriptionVi()).isEqualTo("Huong dan");
    }

    // --------------------------------------------------------------- findAll

    @Test
    @DisplayName("findAll: loc theo dung cu NONE")
    void findAllFiltersByEquipment() {
        Exercise bodyweight = exercise(10L, "Push-up", "HEALTH");
        bodyweight.setEquipment(null);
        Exercise barbell = exercise(11L, "Pull-up", "HEALTH");
        barbell.setEquipment("PULL_UP_BAR");
        when(exercises.findAll()).thenReturn(List.of(bodyweight, barbell));

        List<ExerciseResponse> result = service.findAll("NONE");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).name()).isEqualTo("Push-up");
    }

    @Test
    @DisplayName("findAll: source rong -> fallback theo creator")
    void findAllBlankSourceFallsBack() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setSource("   ");
        e.setCreatedBy(null);
        when(exercises.findAll()).thenReturn(List.of(e));

        assertThat(service.findAll().get(0).source()).isEqualTo("SYSTEM");
    }

    @Test
    @DisplayName("findAll: source thua khoang trang -> trim va uppercase")
    void findAllTrimsSource() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setSource(" custom ");
        when(exercises.findAll()).thenReturn(List.of(e));

        assertThat(service.findAll().get(0).source()).isEqualTo("CUSTOM");
    }

    @Test
    @DisplayName("findAll: creator co ten -> createdByName")
    void findAllIncludesCreatorName() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        User creator = member(9L);
        creator.setFullName("Creator");
        e.setCreatedBy(creator);
        when(exercises.findAll()).thenReturn(List.of(e));

        assertThat(service.findAll().get(0).createdByName()).isEqualTo("Creator");
    }

    @Test
    @DisplayName("findAll: type SKILL -> Skill, demoScore duoc map")
    void findAllMapsSkillTypeAndScore() {
        Exercise e = exercise(10L, "Handstand", "skill");
        e.setDemoScore(new BigDecimal("88.5"));
        when(exercises.findAll()).thenReturn(List.of(e));

        ExerciseResponse response = service.findAll().get(0);

        assertThat(response.type()).isEqualTo("Skill");
        assertThat(response.demoScore()).isEqualByComparingTo("88.5");
    }

    // ------------------------------------------------------------- findByCode

    @Test
    @DisplayName("findByCode: bai da xoa mem -> 404")
    void findByCodeRejectsDeletedExercise() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setModerationStatus("DELETED");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));

        assertThatThrownBy(() -> service.findByCode("EX_10"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    @DisplayName("findByCode: chi tiet member da dang nhap -> locked theo unlockService")
    void findByCodeWithMemberComputesLock() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member(7L)));
        when(unlockService.isLocked(10L, 7L)).thenReturn(true);

        ExerciseResponse response = service.findByCode("EX_10", EMAIL);

        assertThat(response.locked()).isTrue();
    }

    @Test
    @DisplayName("findByCode: email rong -> tra ban khong co co khoa")
    void findByCodeBlankEmailReturnsBaseResponse() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));

        assertThat(service.findByCode("EX_10", "   ").locked()).isNull();
    }

    @Test
    @DisplayName("findByCode: member khong ton tai -> khong tinh co khoa")
    void findByCodeMemberMissing() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));
        when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());

        assertThat(service.findByCode("EX_10", EMAIL).locked()).isNull();
        verify(unlockService, never()).isLocked(any(), any());
    }

    @Test
    @DisplayName("findByCode: bai chua co id -> khong tinh co khoa")
    void findByCodeWithoutIdSkipsLock() {
        Exercise e = exercise(null, "Push-up", "HEALTH");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member(7L)));

        assertThat(service.findByCode("EX_10", EMAIL).locked()).isNull();
        verify(unlockService, never()).isLocked(any(), any());
    }

    @Test
    @DisplayName("findByCode: bai khong co id va khong co ho so sinh ly")
    void findByCodeWithoutIdSkipsPhysiology() {
        Exercise e = exercise(null, "Push-up", "HEALTH");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));

        assertThat(service.findByCode("EX_10").physiology()).isNull();
        verify(physiologyService, never()).loadProfile(any());
    }

    // ---------------------------------------------------------------- create

    @Test
    @DisplayName("create: ten null -> 400")
    void createRejectsNullName() {
        assertThatThrownBy(() -> service.create(
                request(null, "HEALTH", "REPS", "Beginner", "Chest", 3, 10, null), null, null, EMAIL))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("create: muscle group qua dai -> 400")
    void createRejectsTooLongMuscleGroup() {
        assertThatThrownBy(() -> service.create(
                request("Push-up", "HEALTH", "REPS", "Beginner", "x".repeat(121), 3, 10, null),
                null, null, EMAIL))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("create: sets null -> 400")
    void createRejectsNullSets() {
        assertThatThrownBy(() -> service.create(
                request("Push-up", "HEALTH", "REPS", "Beginner", "Chest", null, 10, null), null, null, EMAIL))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Default sets must be between 1 and 20");
    }

    @Test
    @DisplayName("create: HOLD duration qua dai -> 400")
    void createRejectsTooLongDuration() {
        assertThatThrownBy(() -> service.create(
                request("Plank", "HEALTH", "HOLD", "Beginner", "Core", 3, null, 3601), null, null, EMAIL))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Hold duration");
    }

    @Test
    @DisplayName("create: HOLD thieu duration -> 400")
    void createRejectsMissingDuration() {
        assertThatThrownBy(() -> service.create(
                request("Plank", "HEALTH", "HOLD", "Beginner", "Core", 3, null, null), null, null, EMAIL))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Hold duration");
    }

    @Test
    @DisplayName("create: HOLD co ca reps -> 400")
    void createRejectsRepsOnHold() {
        assertThatThrownBy(() -> service.create(
                request("Plank", "HEALTH", "HOLD", "Beginner", "Core", 3, 5, 30), null, null, EMAIL))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Provide a value only for the selected exercise category");
    }

    @Test
    @DisplayName("create: type chu thuong -> chuan hoa, movementGroup tuy chon")
    void createNormalisesTypeAndMovementGroup() {
        User creator = member(5L);
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator));
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> {
            Exercise saved = inv.getArgument(0);
            saved.setId(77L);
            return saved;
        });
        CreateExerciseRequest req = new CreateExerciseRequest("Push-up", " skill ", "desc", "REPS",
                "Chest", "Beginner", "Step 1", 3, 10, null, null, "legs", null, null, null, null);

        ExerciseResponse response = service.create(req, null, null, EMAIL);

        assertThat(response.type()).isEqualTo("Skill");
        assertThat(response.movementGroup()).isEqualTo("LEGS");
    }

    @Test
    @DisplayName("create: movement group khong hop le -> 400")
    void createRejectsInvalidMovementGroup() {
        User creator = member(5L);
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator));
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> {
            Exercise saved = inv.getArgument(0);
            saved.setId(77L);
            return saved;
        });
        CreateExerciseRequest req = new CreateExerciseRequest("Push-up", "HEALTH", "desc", "REPS",
                "Chest", "Beginner", "Step 1", 3, 10, null, null, "ARMS", null, null, null, null);

        assertThatThrownBy(() -> service.create(req, null, null, EMAIL))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Movement group must be PUSH, PULL, LEGS or CORE");
    }

    @Test
    @DisplayName("create: khong khai bao movement group -> suy ra tu ten")
    void createInfersMovementGroup() {
        User creator = member(5L);
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator));
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> {
            Exercise saved = inv.getArgument(0);
            saved.setId(77L);
            return saved;
        });

        ExerciseResponse pull = service.create(
                request("Ring row", "HEALTH", "REPS", "Beginner", "Back", 3, 10, null), null, null, EMAIL);
        ExerciseResponse core = service.create(
                request("Hollow hold", "HEALTH", "REPS", "Beginner", "Core", 3, 10, null), null, null, EMAIL);
        ExerciseResponse defaultPush = service.create(
                request("Burpee", "HEALTH", "REPS", "Beginner", "Chest", 3, 10, null), null, null, EMAIL);

        assertThat(pull.movementGroup()).isEqualTo("PULL");
        assertThat(core.movementGroup()).isEqualTo("CORE");
        assertThat(defaultPush.movementGroup()).isEqualTo("PUSH");
    }

    @Test
    @DisplayName("create: ban dich rong -> luu null")
    void createBlanksTranslations() {
        User creator = member(5L);
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(creator));
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> {
            Exercise saved = inv.getArgument(0);
            saved.setId(77L);
            return saved;
        });
        CreateExerciseRequest req = new CreateExerciseRequest("Push-up", "HEALTH", "desc", "REPS",
                "Chest", "Beginner", "Step 1", 3, 10, null, null, null, null, " nameVi ", "  ", "guideVi");

        service.create(req, null, null, EMAIL);

        verify(exercises, org.mockito.Mockito.atLeastOnce()).save(
                org.mockito.ArgumentMatchers.argThat(e ->
                        "nameVi".equals(e.getNameVi())
                                && e.getDescriptionVi() == null
                                && "guideVi".equals(e.getExecutionStepsVi())));
    }

    // ------------------------------------------------------- updateSystemExercise

    @Test
    @DisplayName("update: ten null -> 400")
    void updateRejectsNullName() {
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(exercise(10L, "Push-up", "HEALTH")));

        assertThatThrownBy(() -> service.updateSystemExercise("EX_10", request(
                null, "HEALTH", "REPS", "Beginner", "Chest", 3, 10, null), null, null))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("update: muscle group qua dai -> 400")
    void updateRejectsTooLongMuscleGroup() {
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(exercise(10L, "Push-up", "HEALTH")));

        assertThatThrownBy(() -> service.updateSystemExercise("EX_10", request(
                "Push-up", "HEALTH", "REPS", "Beginner", "x".repeat(121), 3, 10, null), null, null))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("update: type null -> 400")
    void updateRejectsNullType() {
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(exercise(10L, "Push-up", "HEALTH")));

        assertThatThrownBy(() -> service.updateSystemExercise("EX_10", request(
                "Push-up", null, "REPS", "Beginner", "Chest", 3, 10, null), null, null))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Type must be Health or Skill");
    }

    @Test
    @DisplayName("update: video/anatomy khong doi -> khong giai phong media")
    void updateKeepsMediaWhenUnchanged() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setVideoUrl("https://video/same.mp4");
        e.setAnatomyImageUrl("https://img/same.png");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> inv.getArgument(0));

        service.updateSystemExercise("EX_10", request(
                "Push-up", "HEALTH", "REPS", "Beginner", "Chest", 3, 10, null),
                "https://video/same.mp4", "https://img/same.png");

        verify(mediaRegistry, never()).release(any(), anyString());
    }

    @Test
    @DisplayName("update: movement group rong giu nguyen nhom cu")
    void updateKeepsExistingMovementGroup() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setMovementGroup(Exercise.MovementGroup.CORE);
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> inv.getArgument(0));

        service.updateSystemExercise("EX_10", request(
                "Push-up", "HEALTH", "REPS", "Beginner", "Chest", 3, 10, null), null, null);

        assertThat(e.getMovementGroup()).isEqualTo(Exercise.MovementGroup.CORE);
    }

    @Test
    @DisplayName("update: movement group khong hop le -> 400")
    void updateRejectsInvalidMovementGroup() {
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(exercise(10L, "Push-up", "HEALTH")));
        CreateExerciseRequest req = new CreateExerciseRequest("Push-up", "HEALTH", "desc", "REPS",
                "Chest", "Beginner", "Step 1", 3, 10, null, null, "ARMS", null, null, null, null);

        assertThatThrownBy(() -> service.updateSystemExercise("EX_10", req, null, null))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Movement group must be PUSH, PULL, LEGS or CORE");
    }

    // ------------------------------------------------------------ updateStatus

    @Test
    @DisplayName("updateStatus: khong tim thay -> 404")
    void updateStatusNotFound() {
        when(exercises.findByCode("EX_1")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.updateStatus("EX_1", true, null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    @DisplayName("updateStatus: bai da xoa mem -> 404")
    void updateStatusRejectsDeleted() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setModerationStatus("DELETED");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));

        assertThatThrownBy(() -> service.updateStatus("EX_10", true, null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    @DisplayName("updateStatus: bai custom dang nhap -> 409")
    void updateStatusRejectsCustomDraft() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setSource(ExerciseService.SOURCE_CUSTOM);
        e.setStatus("DRAFT");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));

        assertThatThrownBy(() -> service.updateStatus("EX_10", true, null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    @DisplayName("updateStatus: tu choi bai custom thieu ly do -> 400")
    void updateStatusRequiresReasonForCustomReject() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setSource(ExerciseService.SOURCE_CUSTOM);
        e.setStatus("PENDING");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));

        assertThatThrownBy(() -> service.updateStatus("EX_10", false, null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("updateStatus: duyet bai custom -> ACCEPTED, markActive, khong thong bao khi da duyet")
    void updateStatusApprovesCustom() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setSource(ExerciseService.SOURCE_CUSTOM);
        e.setStatus("ACCEPTED");
        e.setVideoUrl("https://video/a.mp4");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));
        when(exercises.saveAndFlush(any(Exercise.class))).thenReturn(e);

        ExerciseResponse response = service.updateStatus("EX_10", true, null);

        assertThat(e.getStatus()).isEqualTo("ACCEPTED");
        assertThat(response.selfActive()).isTrue();
        verify(mediaRegistry).markActive(java.util.Arrays.asList("https://video/a.mp4", null));
        verify(systemNotifications, never()).notifyExerciseModeration(any(), anyString(), any(Boolean.class), any());
    }

    @Test
    @DisplayName("updateStatus: tu choi bai custom -> REJECTED, markRejected, thong bao khi PENDING")
    void updateStatusRejectsCustom() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setSource(ExerciseService.SOURCE_CUSTOM);
        e.setStatus("PENDING");
        e.setCreatedBy(member(42L));
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));
        when(exercises.saveAndFlush(any(Exercise.class))).thenReturn(e);

        service.updateStatus("EX_10", false, "  Unsafe form  ");

        assertThat(e.getStatus()).isEqualTo("REJECTED");
        verify(mediaRegistry).markRejected(java.util.Arrays.asList(null, null), "Unsafe form");
        verify(systemNotifications).notifyExerciseModeration(42L, "Push-up", false, "Unsafe form");
    }

    @Test
    @DisplayName("updateStatus: bat lai bai SYSTEM -> moderationStatus ACTIVE")
    void updateStatusActivatesSystem() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setModerationStatus("INACTIVE");
        when(exercises.findByCode("EX_10")).thenReturn(Optional.of(e));
        when(exercises.saveAndFlush(any(Exercise.class))).thenReturn(e);

        service.updateStatus("EX_10", true, null);

        assertThat(e.getModerationStatus()).isEqualTo("ACTIVE");
        verify(moderationHistory, never()).insert(anyString(), anyString(), anyString(), any(),
                any(), any(), any(), any(), any(), any(), any(), anyString(), any());
    }

    // ------------------------------------------------------ findApprovalHistory

    @Test
    @DisplayName("findApprovalHistory: loc theo moi tieu chi")
    void findApprovalHistoryFilters() {
        LocalDateTime review = LocalDateTime.of(2026, 10, 10, 9, 0);
        ExerciseModerationHistoryResponse match = history(
                "APPROVED", "HEALTH", "Beginner", "Chest", "Push-up", review);
        ExerciseModerationHistoryResponse other = history(
                "REJECTED", "SKILL", "Advanced", "Core", "Handstand", review);
        when(moderationHistory.findAll()).thenReturn(List.of(match, other));

        assertThat(service.findApprovalHistory(null, null, null, null, null, null, null)).hasSize(2);
        assertThat(service.findApprovalHistory("approved", null, null, null, null, null, null))
                .containsExactly(match);
        assertThat(service.findApprovalHistory(null, "skill", null, null, null, null, null))
                .containsExactly(other);
        assertThat(service.findApprovalHistory(null, null, "beginner", null, null, null, null))
                .containsExactly(match);
        assertThat(service.findApprovalHistory(null, null, null, "core", null, null, null))
                .containsExactly(other);
        assertThat(service.findApprovalHistory(null, null, null, null, "push", null, null))
                .containsExactly(match);
        assertThat(service.findApprovalHistory(null, null, null, null, "handstand-code", null, null))
                .containsExactly(other);
        assertThat(service.findApprovalHistory(null, null, null, null, "member one", null, null))
                .containsExactly(match, other);
        assertThat(service.findApprovalHistory(null, null, null, null, null,
                LocalDate.of(2026, 10, 10), LocalDate.of(2026, 10, 10))).hasSize(2);
        assertThat(service.findApprovalHistory(null, null, null, null, null,
                LocalDate.of(2026, 10, 11), null)).isEmpty();
        assertThat(service.findApprovalHistory(null, null, null, null, null,
                null, LocalDate.of(2026, 10, 9))).isEmpty();
        assertThat(service.findApprovalHistory(" all ", null, null, null, " ", null, null)).hasSize(2);
    }

    @Test
    @DisplayName("findApprovalHistory: ban ghi khong co ngay duyet bi loai khi loc ngay")
    void findApprovalHistoryNullTimestampExcludedByRange() {
        ExerciseModerationHistoryResponse noDate = history(
                "APPROVED", "HEALTH", "Beginner", "Chest", "Push-up", null);
        when(moderationHistory.findAll()).thenReturn(List.of(noDate));

        assertThat(service.findApprovalHistory(null, null, null, null, null,
                LocalDate.of(2026, 1, 1), null)).isEmpty();
    }

    // -------------------------------------------------- findPendingModeration

    private static Exercise pendingExercise() {
        Exercise e = new Exercise();
        e.setId(10L);
        e.setCode("EX_10");
        e.setName("Push-up");
        e.setType("HEALTH");
        e.setDifficultyLevel("Beginner");
        e.setMovementGroup(Exercise.MovementGroup.PUSH);
        e.setCategory("REPS");
        e.setHasReference(true);
        e.setEquipment("PULL_UP_BAR");
        e.setSource(ExerciseService.SOURCE_CUSTOM);
        e.setStatus("PENDING");
        e.setActive(false);
        e.setModerationStatus("PENDING");
        e.setCreatedBy(member(42L));
        e.setUpdatedAt(LocalDateTime.of(2026, 5, 1, 10, 0));
        return e;
    }

    @Test
    @DisplayName("findPendingModeration: loc theo tung tieu chi")
    void findPendingModerationFilters() {
        Exercise pending = pendingExercise();
        Exercise other = pendingExercise();
        other.setCode("EX_11");
        other.setName("Handstand");
        other.setType("SKILL");
        other.setDifficultyLevel("Advanced");
        other.setMovementGroup(null);
        other.setCategory("HOLD");
        other.setHasReference(false);
        other.setEquipment(null);
        other.setCreatedBy(null);
        other.setUpdatedAt(LocalDateTime.of(2026, 5, 2, 10, 0));
        when(exercises.findAll()).thenReturn(List.of(pending, other));

        assertThat(service.findPendingModeration()).hasSize(2);
        assertThat(codes(service.findPendingModeration("health", null, null, "ALL", null, null, null, null, null)))
                .containsExactly("EX_10");
        assertThat(codes(service.findPendingModeration(null, "advanced", null, "ALL", null, null, null, null, null)))
                .containsExactly("EX_11");
        assertThat(codes(service.findPendingModeration(null, null, "push", "ALL", null, null, null, null, null)))
                .containsExactly("EX_10");
        assertThat(codes(service.findPendingModeration(null, null, null, "ALL", null, "hold", null, null, null)))
                .containsExactly("EX_11");
        assertThat(codes(service.findPendingModeration(null, null, null, "ALL", true, null, null, null, null)))
                .containsExactly("EX_10");
        assertThat(codes(service.findPendingModeration(null, null, null, "ALL", false, null, null, null, null)))
                .containsExactly("EX_11");
        assertThat(codes(service.findPendingModeration(null, null, null, "PULL_UP_BAR", null, null, null, null, null)))
                .containsExactly("EX_10");
        assertThat(codes(service.findPendingModeration(null, null, null, "ALL", null, null, "hand", null, null)))
                .containsExactly("EX_11");
        assertThat(codes(service.findPendingModeration(null, null, null, "ALL", null, null, "ex_10", null, null)))
                .containsExactly("EX_10");
        assertThat(codes(service.findPendingModeration(null, null, null, "ALL", null, null, "member one", null, null)))
                .containsExactly("EX_10");
        assertThat(codes(service.findPendingModeration(null, null, null, "ALL", null, null, null,
                LocalDate.of(2026, 5, 2), LocalDate.of(2026, 5, 2)))).containsExactly("EX_11");
    }

    @Test
    @DisplayName("findPendingModeration: bo qua bai khong phai custom pending")
    void findPendingModerationSkipsNonPending() {
        Exercise rejected = pendingExercise();
        rejected.setModerationStatus("REJECTED");
        Exercise active = pendingExercise();
        active.setActive(true);
        Exercise system = pendingExercise();
        system.setSource(ExerciseService.SOURCE_SYSTEM);
        when(exercises.findAll()).thenReturn(List.of(rejected, active, system));

        assertThat(service.findPendingModeration()).isEmpty();
    }

    private static List<String> codes(List<ExerciseResponse> responses) {
        return responses.stream().map(ExerciseResponse::code).toList();
    }

    // -------------------------------------------------------------- helpers

    @Test
    @DisplayName("resolveEquipment: rong -> BODYWEIGHT, co gia tri -> ma chuan")
    void resolveEquipmentNormalises() {
        assertThat(ExerciseService.resolveEquipment(null)).isEqualTo("BODYWEIGHT_ONLY");
        assertThat(ExerciseService.resolveEquipment("  ")).isEqualTo("BODYWEIGHT_ONLY");
        assertThat(ExerciseService.resolveEquipment("Pull-up bar")).isEqualTo("PULL_UP_BAR");
    }

    @Test
    @DisplayName("autoCheckStatus: thieu ten/type/level/guide -> NEEDS_REVIEW, day du -> PASSED")
    void autoCheckStatusVariants() {
        Exercise incomplete = exercise(10L, null, null);
        incomplete.setDifficultyLevel(null);
        incomplete.setExecutionSteps(null);
        Exercise complete = exercise(11L, "Push-up", "HEALTH");
        when(exercises.findAll()).thenReturn(List.of(incomplete, complete));

        List<ExerciseResponse> result = service.findAll();

        assertThat(result.get(0).autoCheckStatus()).isEqualTo("NEEDS_REVIEW");
        assertThat(result.get(1).autoCheckStatus()).isEqualTo("PASSED");
    }

    @Test
    @DisplayName("findAll: bai khong co creator -> createdByName null")
    void findAllWithoutCreator() {
        Exercise e = exercise(10L, "Push-up", "HEALTH");
        e.setCreatedBy(null);
        when(exercises.findAll()).thenReturn(List.of(e));

        assertThat(service.findAll().get(0).createdByName()).isNull();
    }
}
