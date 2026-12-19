package com.calishealth.service;

import com.calishealth.dtos.CreateUpdateWorkoutRequestDTO;
import com.calishealth.dtos.WorkoutFilterRequestDTO;
import com.calishealth.dtos.WorkoutItemDTO;
import com.calishealth.exception.RequestValidationException;
import com.calishealth.exception.ResourceNotFoundException;
import com.calishealth.models.Exercise;
import com.calishealth.models.ExerciseMuscleGroup;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MuscleGroup;
import com.calishealth.models.User;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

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
 * Bo sung coverage cho {@link LibraryWorkoutService}: cac nhanh loc trong Java
 * (dung cu / nhom co / trang thai khoa), phan trang, validate va cac nhanh
 * chuan hoa level.
 */
class LibraryWorkoutServiceBranchCoverageTest {

    private WorkoutRepository workouts;
    private ExerciseRepository exercises;
    private UserRepository users;
    private FitnessLevelRepository fitnessLevels;
    private ContentNameGuardService contentNameGuard;
    private ExerciseUnlockService unlockService;
    private DailyPlanTemplateRepository dailyPlanTemplates;
    private LibraryWorkoutService service;

    private static final String EMAIL = "member@calishealth.vn";
    private static final User MEMBER = member(4L);

    @BeforeEach
    void setUp() {
        workouts = mock(WorkoutRepository.class);
        exercises = mock(ExerciseRepository.class);
        users = mock(UserRepository.class);
        fitnessLevels = mock(FitnessLevelRepository.class);
        contentNameGuard = mock(ContentNameGuardService.class);
        unlockService = mock(ExerciseUnlockService.class);
        dailyPlanTemplates = mock(DailyPlanTemplateRepository.class);
        lenient().when(dailyPlanTemplates.findScheduledWorkoutIds()).thenReturn(List.of());
        service = new LibraryWorkoutService(workouts, exercises, users, fitnessLevels,
                contentNameGuard, unlockService, dailyPlanTemplates);
        stubLevels();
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

    private static FitnessLevel level(String name, int min, String status) {
        FitnessLevel lv = new FitnessLevel();
        lv.setName(name);
        lv.setScoreMin(min);
        lv.setStatus(status);
        return lv;
    }

    private static User member(long id) {
        User u = new User();
        u.setId(id);
        u.setEmail(EMAIL);
        u.setFullName("Member One");
        return u;
    }

    private static Exercise exercise(long id, String name, String level, String equipment) {
        Exercise e = new Exercise();
        e.setId(id);
        e.setCode("EX_" + id);
        e.setName(name);
        e.setLevel(level);
        e.setEquipment(equipment);
        e.setDefaultSets(3);
        e.setDefaultReps(10);
        return e;
    }

    private static ExerciseMuscleGroup muscle(String name) {
        MuscleGroup group = new MuscleGroup();
        group.setName(name);
        ExerciseMuscleGroup link = new ExerciseMuscleGroup();
        link.setMuscleGroup(group);
        return link;
    }

    private static WorkoutEntry workout(Long id, String name, boolean system) {
        WorkoutEntry w = new WorkoutEntry();
        w.setId(id);
        w.setCode("W_" + id);
        w.setName(name);
        w.setSystem(system);
        w.setLevel("Beginner");
        w.setType("HEALTH");
        w.setTemplateStatus("PUBLISHED");
        w.setModerationStatus("ACTIVE");
        return w;
    }

    private static WorkoutExerciseItem item(Exercise exercise, Integer reps, Integer duration) {
        WorkoutExerciseItem i = new WorkoutExerciseItem();
        i.setExercise(exercise);
        i.setSets(3);
        i.setReps(reps);
        i.setDurationSeconds(duration);
        i.setRestSeconds(30);
        return i;
    }

    private void pageOf(WorkoutEntry... entries) {
        when(workouts.findAll(any(org.springframework.data.jpa.domain.Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(entries)));
    }

    private void allOf(WorkoutEntry... entries) {
        when(workouts.findAll(any(org.springframework.data.jpa.domain.Specification.class), any(Sort.class)))
                .thenReturn(List.of(entries));
    }

    // -------------------------------------------- getSystemWorkouts: Java filters

    @Test
    @DisplayName("getSystemWorkouts: loc theo trang thai khoa LOCKED")
    void getSystemWorkoutsFiltersByLocked() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        Exercise lockedEx = exercise(10L, "Push-up", "Beginner", null);
        Exercise freeEx = exercise(11L, "Squat", "Beginner", null);
        WorkoutEntry locked = workout(1L, "Locked", true);
        locked.setExercises(List.of(item(lockedEx, 10, null)));
        WorkoutEntry free = workout(2L, "Free", true);
        free.setExercises(List.of(item(freeEx, 10, null)));
        allOf(locked, free);
        when(unlockService.statesByExercise(4L)).thenReturn(Map.of(10L, ExerciseUnlockService.STATE_LOCKED));

        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setLockStatus("LOCKED");

        var result = service.getSystemWorkouts(EMAIL, "HEALTH", filter);

        assertThat(result.content()).extracting(dto -> dto.title()).containsExactly("Locked");
    }

    @Test
    @DisplayName("getSystemWorkouts: loc theo trang thai khoa UNLOCKED")
    void getSystemWorkoutsFiltersByUnlocked() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        Exercise lockedEx = exercise(10L, "Push-up", "Beginner", null);
        Exercise freeEx = exercise(11L, "Squat", "Beginner", null);
        WorkoutEntry locked = workout(1L, "Locked", true);
        locked.setExercises(List.of(item(lockedEx, 10, null)));
        WorkoutEntry free = workout(2L, "Free", true);
        free.setExercises(List.of(item(freeEx, 10, null)));
        allOf(locked, free);
        when(unlockService.statesByExercise(4L)).thenReturn(Map.of(10L, ExerciseUnlockService.STATE_LOCKED));

        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setLockStatus("UNLOCKED");

        assertThat(service.getSystemWorkouts(EMAIL, "HEALTH", filter).content())
                .extracting(dto -> dto.title()).containsExactly("Free");
    }

    @Test
    @DisplayName("getSystemWorkouts: loc theo dung cu (khop va khong khop)")
    void getSystemWorkoutsFiltersByEquipment() {
        Exercise bar = exercise(10L, "Pull-up", "Beginner", "PULL_UP_BAR");
        WorkoutEntry withBar = workout(1L, "Bar workout", true);
        withBar.setExercises(List.of(item(bar, 10, null)));
        WorkoutEntry bodyweight = workout(2L, "Bodyweight", true);
        bodyweight.setExercises(List.of(item(exercise(11L, "Push-up", "Beginner", null), 10, null)));
        allOf(withBar, bodyweight);

        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setEquipment("PULL_UP_BAR");

        assertThat(service.getSystemWorkouts(null, "HEALTH", filter).content())
                .extracting(dto -> dto.title()).containsExactly("Bar workout");
    }

    @Test
    @DisplayName("getSystemWorkouts: loc dung cu NONE chi giu workout toan bai khong dung cu")
    void getSystemWorkoutsFiltersByEquipmentNone() {
        Exercise bar = exercise(10L, "Pull-up", "Beginner", "PULL_UP_BAR");
        WorkoutEntry withBar = workout(1L, "Bar workout", true);
        withBar.setExercises(List.of(item(bar, 10, null)));
        WorkoutEntry bodyweight = workout(2L, "Bodyweight", true);
        bodyweight.setExercises(List.of(item(exercise(11L, "Push-up", "Beginner", null), 10, null)));
        allOf(withBar, bodyweight);

        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setEquipment("NONE");

        assertThat(service.getSystemWorkouts(null, "HEALTH", filter).content())
                .extracting(dto -> dto.title()).containsExactly("Bodyweight");
    }

    @Test
    @DisplayName("getSystemWorkouts: loc nhom co - khop mot phan va khong khop")
    void getSystemWorkoutsFiltersByMuscleGroup() {
        Exercise chest = exercise(10L, "Push-up", "Beginner", null);
        chest.setMuscleGroups(List.of(muscle("Chest")));
        WorkoutEntry chestWorkout = workout(1L, "Chest day", true);
        chestWorkout.setExercises(List.of(item(chest, 10, null)));
        Exercise legs = exercise(11L, "Squat", "Beginner", null);
        legs.setMuscleGroups(List.of(muscle("Legs")));
        WorkoutEntry legsWorkout = workout(2L, "Leg day", true);
        legsWorkout.setExercises(List.of(item(legs, 10, null)));
        allOf(chestWorkout, legsWorkout);

        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setMuscleGroup("chest");

        assertThat(service.getSystemWorkouts(null, "HEALTH", filter).content())
                .extracting(dto -> dto.title()).containsExactly("Chest day");

        filter.setMuscleGroup("no such muscle");
        assertThat(service.getSystemWorkouts(null, "HEALTH", filter).content()).isEmpty();
    }

    @Test
    @DisplayName("getSystemWorkouts: loc nhom co, workout khong co bai -> khong khop")
    void getSystemWorkoutsMuscleFilterIgnoresEmptyWorkout() {
        WorkoutEntry empty = workout(1L, "Empty", true);
        empty.setExercises(List.of());
        allOf(empty);

        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setMuscleGroup("Chest");

        assertThat(service.getSystemWorkouts(null, "HEALTH", filter).content()).isEmpty();
    }

    @Test
    @DisplayName("getSystemWorkouts: filter dung cu, trang vuot -> kep ve trang cuoi")
    void getSystemWorkoutsPaginatesFilteredList() {
        WorkoutEntry a = workout(1L, "A", true);
        a.setExercises(List.of());
        WorkoutEntry b = workout(2L, "B", true);
        b.setExercises(List.of());
        WorkoutEntry c = workout(3L, "C", true);
        c.setExercises(List.of());
        allOf(a, b, c);

        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setEquipment("NONE");
        filter.setPage(5);
        filter.setSize(2);

        var result = service.getSystemWorkouts(null, "HEALTH", filter);

        assertThat(result.currentPage()).isEqualTo(1);
        assertThat(result.content()).hasSize(1);
        assertThat(result.hasNext()).isFalse();
        assertThat(result.hasPrevious()).isTrue();
    }

    @Test
    @DisplayName("getSystemWorkouts: filter dung cu, khong bai nao -> trang rong")
    void getSystemWorkoutsFilteredEmpty() {
        allOf();

        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setEquipment("NONE");
        filter.setPage(0);
        filter.setSize(1);

        var result = service.getSystemWorkouts(null, "HEALTH", filter);

        assertThat(result.content()).isEmpty();
        assertThat(result.currentPage()).isZero();
        assertThat(result.pageSize()).isEqualTo(1);
        assertThat(result.totalPages()).isZero();
    }

    @Test
    @DisplayName("getSystemWorkouts: type null -> 400")
    void getSystemWorkoutsRejectsNullType() {
        assertThatThrownBy(() -> service.getSystemWorkouts(null, null, new WorkoutFilterRequestDTO()))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("getSystemWorkouts: type SKILL loc SKILL + FLEX")
    void getSystemWorkoutsAcceptsSkillType() {
        pageOf();
        assertThat(service.getSystemWorkouts(null, " skill ", new WorkoutFilterRequestDTO()).content()).isEmpty();
    }

    @Test
    @DisplayName("getSystemWorkouts: level ALL khong kiem tra ton tai")
    void getSystemWorkoutsAcceptsAllLevel() {
        pageOf();
        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setLevel(" all ");
        assertThat(service.getSystemWorkouts(null, "HEALTH", filter).content()).isEmpty();
        verify(fitnessLevels, never()).findByNameIgnoreCase(" all ");
    }

    // --------------------------------------- getSystemWorkoutDetail: eligibility

    @Test
    @DisplayName("getSystemWorkoutDetail: workout khong active/khong SYSTEM -> 404")
    void getSystemWorkoutDetailRejectsIneligibleWorkout() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutEntry draft = workout(1L, "Draft", true);
        draft.setTemplateStatus("DRAFT");
        when(workouts.findById(1L)).thenReturn(Optional.of(draft));

        assertThatThrownBy(() -> service.getSystemWorkoutDetail(EMAIL, 1L))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("getSystemWorkoutDetail: workout FLEX hop le -> tra chi tiet")
    void getSystemWorkoutDetailAcceptsFlex() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutEntry flex = workout(1L, "Flex", true);
        flex.setType("flex");
        when(workouts.findById(1L)).thenReturn(Optional.of(flex));

        assertThat(service.getSystemWorkoutDetail(EMAIL, 1L).title()).isEqualTo("Flex");
    }

    @Test
    @DisplayName("getSystemWorkoutDetail: member co bai khoa -> locked + ten bai")
    void getSystemWorkoutDetailLocksWhenExercisesLocked() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        Exercise ex = exercise(10L, "Push-up", "Beginner", null);
        WorkoutEntry w = workout(1L, "Full body", true);
        w.setExercises(List.of(item(ex, 10, null)));
        when(workouts.findById(1L)).thenReturn(Optional.of(w));
        when(unlockService.lockedExerciseIds(List.of(10L), 4L)).thenReturn(Set.of(10L));

        var detail = service.getSystemWorkoutDetail(EMAIL, 1L);

        assertThat(detail.locked()).isTrue();
        assertThat(detail.lockedExerciseNames()).containsExactly("Push-up");
    }

    @Test
    @DisplayName("getSystemWorkoutDetail: guest -> khong tinh khoa")
    void getSystemWorkoutDetailGuestHasNoLock() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutEntry w = workout(1L, "Full body", true);
        w.setExercises(List.of());
        when(workouts.findById(1L)).thenReturn(Optional.of(w));
        when(unlockService.lockedExerciseIds(List.of(), 4L)).thenReturn(Set.of());

        assertThat(service.getSystemWorkoutDetail(EMAIL, 1L).locked()).isFalse();
    }

    @Test
    @DisplayName("getSystemWorkoutDetail: member khong ton tai -> 404")
    void getSystemWorkoutDetailUnknownMember() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getSystemWorkoutDetail(EMAIL, 1L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Member not found");
    }

    @Test
    @DisplayName("getWorkoutDetail: item null / bai null -> bo qua khi dung chi tiet")
    void getWorkoutDetailSkipsNullItems() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutExerciseItem nullExercise = new WorkoutExerciseItem();
        WorkoutEntry w = workout(1L, "Mine", false);
        w.setCreatedBy(MEMBER);
        w.setExercises(java.util.Arrays.asList(null, nullExercise));
        when(workouts.findById(1L)).thenReturn(Optional.of(w));

        var detail = service.getWorkoutDetail(EMAIL, 1L);

        assertThat(detail.totalExercises()).isZero();
        assertThat(detail.locked()).isFalse();
    }

    // ---------------------------------------- getWorkoutPage: lock/equipment path

    @Test
    @DisplayName("getMyWorkouts: loc theo khoa va dung cu")
    void getMyWorkoutsFiltersByLockAndEquipment() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        Exercise bar = exercise(10L, "Pull-up", "Beginner", "PULL_UP_BAR");
        WorkoutEntry w1 = workout(1L, "Mine", false);
        w1.setExercises(List.of(item(bar, 10, null)));
        allOf(w1);
        when(unlockService.statesByExercise(4L)).thenReturn(Map.of(10L, ExerciseUnlockService.STATE_LOCKED));

        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setLockStatus("LOCKED");
        filter.setEquipment("PULL_UP_BAR");

        var result = service.getMyWorkouts(EMAIL, filter);

        assertThat(result.content()).hasSize(1);
        assertThat(result.content().get(0).locked()).isTrue();
    }

    @Test
    @DisplayName("getCommunityWorkouts: loc khoa -> loai workout khong khoa")
    void getCommunityWorkoutsFiltersByLock() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        Exercise free = exercise(10L, "Push-up", "Beginner", null);
        WorkoutEntry w1 = workout(1L, "Community", false);
        w1.setExercises(List.of(item(free, 10, null)));
        allOf(w1);
        when(unlockService.statesByExercise(4L)).thenReturn(Map.of());

        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setLockStatus("UNLOCKED");

        assertThat(service.getCommunityWorkouts(EMAIL, filter).content()).hasSize(1);

        filter.setLockStatus("LOCKED");
        assertThat(service.getCommunityWorkouts(EMAIL, filter).content()).isEmpty();
    }

    @Test
    @DisplayName("getMyWorkouts: sortBy MOST_SAVED")
    void getMyWorkoutsSortsByMostSaved() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        pageOf();
        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setSortBy("MOST_SAVED");

        service.getMyWorkouts(EMAIL, filter);

        verify(workouts).findAll(any(org.springframework.data.jpa.domain.Specification.class),
                any(Pageable.class));
    }

    // ------------------------------------------------------------ toListItem

    @Test
    @DisplayName("toListItem: workout khong co bai -> muscleGroup rong, equipment null")
    void toListItemHandlesEmptyWorkout() {
        WorkoutEntry w = workout(1L, "Empty", true);
        w.setExercises(List.of());
        pageOf(w);

        var dto = service.getSystemWorkouts(null, "HEALTH", new WorkoutFilterRequestDTO()).content().get(0);

        assertThat(dto.muscleGroup()).isEmpty();
        assertThat(dto.equipment()).isNull();
        assertThat(dto.totalExercises()).isZero();
    }

    @Test
    @DisplayName("toListItem: nhom co trung giua cac bai chi hien mot lan")
    void toListItemCollectsDistinctMuscles() {
        Exercise chest = exercise(10L, "Push-up", "Beginner", "PULL_UP_BAR");
        chest.setMuscleGroups(List.of(muscle("Chest")));
        Exercise dip = exercise(11L, "Dip", "Beginner", null);
        dip.setMuscleGroups(List.of(muscle("Chest")));
        WorkoutEntry w = workout(1L, "Mixed", true);
        w.setExercises(List.of(item(chest, 10, null), item(dip, 10, null)));
        pageOf(w);

        var dto = service.getSystemWorkouts(null, "HEALTH", new WorkoutFilterRequestDTO()).content().get(0);

        assertThat(dto.muscleGroup()).isEqualTo("Chest");
        assertThat(dto.equipment()).isEqualTo("PULL_UP_BAR");
    }

    @Test
    @DisplayName("toListItem: author null -> authorName null")
    void toListItemWithoutAuthor() {
        WorkoutEntry w = workout(1L, "No author", true);
        w.setExercises(List.of());
        w.setCreatedBy(null);
        pageOf(w);

        assertThat(service.getSystemWorkouts(null, "HEALTH", new WorkoutFilterRequestDTO())
                .content().get(0).authorName()).isNull();
    }

    // ---------------------------------------------------- getCommunityWorkoutDetail

    @Test
    @DisplayName("getCommunityWorkoutDetail: workout khong chia se -> 404")
    void getCommunityWorkoutDetailRejectsNotShared() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutEntry w = workout(1L, "Private", false);
        w.setSharedWithCommunity(false);
        when(workouts.findById(1L)).thenReturn(Optional.of(w));

        assertThatThrownBy(() -> service.getCommunityWorkoutDetail(EMAIL, 1L))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    // -------------------------------------------------------------- updateWorkout

    @Test
    @DisplayName("updateWorkout: type null -> giu type cu")
    void updateWorkoutKeepsTypeWhenNull() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutEntry w = workout(1L, "Mine", false);
        w.setCreatedBy(MEMBER);
        w.setType("SKILL");
        when(workouts.findById(1L)).thenReturn(Optional.of(w));
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(exercise(10L, "Push-up", "Beginner", null)));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = service.updateWorkout(EMAIL, 1L, new CreateUpdateWorkoutRequestDTO(
                "Mine", "desc", "Beginner", null, false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 30))));

        assertThat(result.type()).isEqualTo("SKILL");
    }

    @Test
    @DisplayName("updateWorkout: type NONE -> null")
    void updateWorkoutResolvesNoneType() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutEntry w = workout(1L, "Mine", false);
        w.setCreatedBy(MEMBER);
        when(workouts.findById(1L)).thenReturn(Optional.of(w));
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(exercise(10L, "Push-up", "Beginner", null)));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = service.updateWorkout(EMAIL, 1L, new CreateUpdateWorkoutRequestDTO(
                "Mine", "desc", "Beginner", "none", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 30))));

        assertThat(result.type()).isNull();
    }

    @Test
    @DisplayName("updateWorkout: khong doi level -> khong kiem tra active")
    void updateWorkoutKeepsInactiveLevel() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutEntry w = workout(1L, "Mine", false);
        w.setCreatedBy(MEMBER);
        w.setLevel("Advanced");
        when(workouts.findById(1L)).thenReturn(Optional.of(w));
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(exercise(10L, "Push-up", "Beginner", null)));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        service.updateWorkout(EMAIL, 1L, new CreateUpdateWorkoutRequestDTO(
                "Mine", "desc", "Advanced", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 30))));

        assertThat(w.getLevel()).isEqualTo("Advanced");
    }

    @Test
    @DisplayName("updateWorkout: ten null -> NPE tu request.trim (du lieu da validate o controller)")
    void updateWorkoutRequiresTitle() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutEntry w = workout(1L, "Mine", false);
        w.setCreatedBy(MEMBER);
        when(workouts.findById(1L)).thenReturn(Optional.of(w));

        assertThatThrownBy(() -> service.updateWorkout(EMAIL, 1L, new CreateUpdateWorkoutRequestDTO(
                null, "desc", "Beginner", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 30)))))
                .isInstanceOf(NullPointerException.class);
    }

    // ----------------------------------------- level resolution / ranking

    @Test
    @DisplayName("createWorkout: level rong -> lay level cao nhat cua bai")
    void createWorkoutBlankLevelUsesHighestExerciseLevel() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(exercise(10L, "Push-up", "Intermediate", null)));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", null, "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 30))));

        assertThat(result.level()).isEqualTo("Intermediate");
    }

    @Test
    @DisplayName("createWorkout: khong co level nao cau hinh -> 400")
    void createWorkoutNoLevelsConfigured() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(exercise(10L, "Push-up", null, null)));
        when(fitnessLevels.findAll()).thenReturn(List.of());

        assertThatThrownBy(() -> service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", null, "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 30)))))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("No exercise level is configured");
    }

    @Test
    @DisplayName("createWorkout: chon level cao nhat trong cac bai theo scoreMin")
    void createWorkoutPicksHighestLevel() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(
                        exercise(10L, "Push-up", "Beginner", null),
                        exercise(11L, "Pull-up", "Intermediate", null)));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", " ", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 30),
                new WorkoutItemDTO(11L, 1, 3, 10, null, "REPS", 30))));

        assertThat(result.level()).isEqualTo("Intermediate");
    }

    @Test
    @DisplayName("createWorkout: level khong ton tai -> 400")
    void createWorkoutUnknownLevel() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(exercise(10L, "Push-up", "Beginner", null)));

        assertThatThrownBy(() -> service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", "Ghost", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 30)))))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Choose a valid workout level");
    }

    @Test
    @DisplayName("createWorkout: bai chua co level -> level thap nhat")
    void createWorkoutExerciseWithoutLevel() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(exercise(10L, "Push-up", null, null)));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", "Beginner", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 30))));

        assertThat(result.level()).isEqualTo("Beginner");
    }

    // -------------------------------------------------------------- createWorkout

    @Test
    @DisplayName("createWorkout: countBy null -> REPS, desc null -> null")
    void createWorkoutDefaultsCountBy() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(exercise(10L, "Push-up", "Beginner", null)));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", null, "Beginner", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, null, 30))));

        assertThat(result.description()).isNull();
        assertThat(result.exercises().get(0).reps()).isEqualTo(10);
    }

    @Test
    @DisplayName("createWorkout: countBy SECONDS -> duration duoc luu")
    void createWorkoutStoresDuration() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(exercise(10L, "Plank", "Beginner", null)));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", "Beginner", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, null, 45, " SECONDS ", 30))));

        assertThat(result.exercises().get(0).duration()).isEqualTo(45);
        assertThat(result.exercises().get(0).countBy()).isEqualTo("SECONDS");
    }

    @Test
    @DisplayName("createWorkout: orderIndex am -> 400")
    void createWorkoutRejectsNegativeOrder() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));

        assertThatThrownBy(() -> service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", "Beginner", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, -1, 3, 10, null, "REPS", 30)))))
                .isInstanceOf(RequestValidationException.class)
                .hasMessageContaining("Exercise order");
    }

    @Test
    @DisplayName("createWorkout: sets qua 100 -> 400")
    void createWorkoutRejectsTooManySets() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));

        assertThatThrownBy(() -> service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", "Beginner", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 101, 10, null, "REPS", 30)))))
                .isInstanceOf(RequestValidationException.class);
    }

    @Test
    @DisplayName("createWorkout: rest qua 180 -> 400")
    void createWorkoutRejectsTooLongRest() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));

        assertThatThrownBy(() -> service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", "Beginner", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 181)))))
                .isInstanceOf(RequestValidationException.class);
    }

    @Test
    @DisplayName("createWorkout: reps 0 -> 400")
    void createWorkoutRejectsZeroReps() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));

        assertThatThrownBy(() -> service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", "Beginner", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 0, null, "REPS", 30)))))
                .isInstanceOf(RequestValidationException.class);
    }

    @Test
    @DisplayName("createWorkout: duration 0 -> 400")
    void createWorkoutRejectsZeroDuration() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));

        assertThatThrownBy(() -> service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", "Beginner", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, null, 0, "SECONDS", 30)))))
                .isInstanceOf(RequestValidationException.class);
    }

    @Test
    @DisplayName("createWorkout: bai trung id -> chi lay mot lan")
    void createWorkoutDeduplicatesExerciseIds() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        Exercise pushUp = exercise(10L, "Push-up", "Beginner", null);
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class)))
                .thenReturn(List.of(pushUp));
        when(workouts.saveAndFlush(any(WorkoutEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        var result = service.createWorkout(EMAIL, new CreateUpdateWorkoutRequestDTO(
                "T", "d", "Beginner", "HEALTH", false, List.of(
                new WorkoutItemDTO(10L, 0, 3, 10, null, "REPS", 30),
                new WorkoutItemDTO(10L, 1, 3, 12, null, "REPS", 30))));

        assertThat(result.totalExercises()).isEqualTo(2);
    }

    // -------------------------------------------------------------- deleteWorkout

    @Test
    @DisplayName("deleteWorkout: workout he thong -> 404")
    void deleteWorkoutRejectsSystemWorkout() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutEntry w = workout(1L, "System", true);
        when(workouts.findById(1L)).thenReturn(Optional.of(w));

        assertThatThrownBy(() -> service.deleteWorkout(EMAIL, 1L))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(workouts, never()).delete(any(WorkoutEntry.class));
    }

    @Test
    @DisplayName("deleteWorkout: member khong ton tai -> 404")
    void deleteWorkoutRequiresMember() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.deleteWorkout(EMAIL, 1L))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    // ------------------------------------------------------- getAvailableExercises

    @Test
    @DisplayName("getAvailableExercises: category null van map duoc")
    void getAvailableExercisesMapsCategory() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        Exercise hold = exercise(10L, "Plank", "Beginner", null);
        hold.setCategory("HOLD");
        when(exercises.findAll(any(org.springframework.data.jpa.domain.Specification.class), any(Sort.class)))
                .thenReturn(List.of(hold));

        var result = service.getAvailableExercises(EMAIL);

        assertThat(result.get(0).category()).isEqualTo("HOLD");
    }

    // ------------------------------------------------------------------ helpers

    @Test
    @DisplayName("getSystemWorkouts: level khong ton tai -> 400")
    void getSystemWorkoutsUnknownLevel() {
        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setLevel("Ghost");

        assertThatThrownBy(() -> service.getSystemWorkouts(null, "HEALTH", filter))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Invalid workout level");
    }

    @Test
    @DisplayName("getMyWorkouts: filter null -> 400")
    void getMyWorkoutsRejectsNullFilter() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));

        assertThatThrownBy(() -> service.getMyWorkouts(EMAIL, null))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("getMyWorkouts: size > 100 -> 400")
    void getMyWorkoutsRejectsTooLargeSize() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setSize(101);

        assertThatThrownBy(() -> service.getMyWorkouts(EMAIL, filter))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("getMyWorkouts: page am -> 400")
    void getMyWorkoutsRejectsNegativePage() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setPage(-1);

        assertThatThrownBy(() -> service.getMyWorkouts(EMAIL, filter))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("getMyWorkouts: size 0 -> 400")
    void getMyWorkoutsRejectsZeroSize() {
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(MEMBER));
        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setSize(0);

        assertThatThrownBy(() -> service.getMyWorkouts(EMAIL, filter))
                .isInstanceOf(ResponseStatusException.class);
    }
}


