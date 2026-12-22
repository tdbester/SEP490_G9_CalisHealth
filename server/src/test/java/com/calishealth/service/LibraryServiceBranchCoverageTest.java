package com.calishealth.service;

import com.calishealth.dtos.LibraryDtos.CreateMemberExerciseRequest;
import com.calishealth.dtos.LibraryDtos.ExerciseListItem;
import com.calishealth.dtos.LibraryDtos.PagedExerciseListResponse;
import com.calishealth.models.Exercise;
import com.calishealth.models.ExerciseMuscleGroup;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MuscleGroup;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Branch coverage for {@link LibraryService}: every null/blank/all guard, both sides of the
 * filter predicates, the search comparator, guest sanitising, entity mapping fallbacks and
 * the member-exercise creation defaults.
 */
class LibraryServiceBranchCoverageTest {

    private static final String EMAIL = "member@calishealth.vn";

    private ExerciseRepository exercises;
    private WorkoutRepository workouts;
    private UserRepository users;
    private ExerciseMuscleGroupCatalog muscleGroups;
    private FitnessLevelRepository levels;
    private SystemNotificationService notifications;
    private ContentNameGuardService nameGuard;
    private LibraryService service;

    @BeforeEach
    void setUp() {
        exercises = mock(ExerciseRepository.class);
        workouts = mock(WorkoutRepository.class);
        users = mock(UserRepository.class);
        muscleGroups = mock(ExerciseMuscleGroupCatalog.class);
        levels = mock(FitnessLevelRepository.class);
        notifications = mock(SystemNotificationService.class);
        nameGuard = mock(ContentNameGuardService.class);
        service = new LibraryService(exercises, workouts, users, muscleGroups, levels, notifications, nameGuard,
                mock(DailyPlanTemplateRepository.class));
    }

    // ------------------------------------------------------------------ helpers

    private static FitnessLevel level(String name, int min, int max, String status) {
        FitnessLevel lv = new FitnessLevel();
        lv.setId((long) min + 1);
        lv.setName(name);
        lv.setScoreMin(min);
        lv.setScoreMax(max);
        lv.setStatus(status);
        return lv;
    }

    private static Exercise exercise(long id, String name, String type, String source, String levelName,
                                     String muscle, String moderation, boolean active) {
        Exercise e = new Exercise();
        e.setId(id);
        e.setCode("EX-" + id);
        e.setName(name);
        e.setType(type);
        e.setSource(source);
        e.setModerationStatus(moderation);
        e.setActive(active);
        e.setCategory("REPS");
        e.setLevel(levelName);
        e.setMuscleGroup(muscle);
        return e;
    }

    private static Exercise systemExercise(long id, String name, String type, String levelName, String muscle) {
        return exercise(id, name, type, "SYSTEM", levelName, muscle, "ACTIVE", true);
    }

    private static User member() {
        User u = new User();
        u.setId(42L);
        u.setEmail(EMAIL);
        u.setRole(UserRole.MEMBER);
        return u;
    }

    private void stubThreeLevels() {
        lenient().when(levels.findAll()).thenReturn(List.of(
                level("Beginner", 0, 30, "ACTIVE"),
                level("Intermediate", 30, 60, "ACTIVE"),
                level("Advanced", 60, 100, "ACTIVE")));
    }

    // ------------------------------------------------------- entry level fallback

    @Test
    @DisplayName("loadAll: blank exercise level falls back to the lowest ACTIVE level")
    void blankLevelFallsBackToLowestActiveLevel() {
        when(levels.findAll()).thenReturn(List.of(
                level("Hidden", 0, 10, "INACTIVE"),
                level("Mid", 20, 40, "ACTIVE"),
                level("Top", 40, 80, "ACTIVE")));
        Exercise blankLevel = systemExercise(1L, "Squat", "HEALTH", " ", "Legs");
        when(exercises.findAll()).thenReturn(List.of(blankLevel));
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenReturn(List.of());

        PagedExerciseListResponse res = service.getExercises(
                "all", "all", "all", "all", null, null, 1, 50, EMAIL);

        ExerciseListItem item = res.items().stream()
                .filter(i -> "Squat".equals(i.name()))
                .findFirst()
                .orElseThrow();
        assertThat(item.level()).isEqualTo("Mid");
    }

    @Test
    @DisplayName("loadAll: blank level and no configured level -> null level")
    void blankLevelWithoutConfiguredLevels() {
        when(levels.findAll()).thenReturn(List.of());
        when(exercises.findAll()).thenReturn(List.of(systemExercise(1L, "Squat", "HEALTH", null, "Legs")));
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenReturn(List.of());

        PagedExerciseListResponse res = service.getExercises(
                "all", "all", "all", "all", null, null, 1, 50, EMAIL);

        assertThat(res.items()).filteredOn(i -> "Squat".equals(i.name()))
                .allSatisfy(i -> assertThat(i.level()).isNull());
    }

    // -------------------------------------------------------------- getExercises

    @Test
    @DisplayName("getExercises: blank type/source/level/search are treated as no filter")
    void blankFiltersAreIgnored() {
        stubThreeLevels();
        when(exercises.findAll()).thenReturn(List.of(systemExercise(1L, "Push-up", "HEALTH", "Beginner", "Chest")));
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenReturn(List.of());

        PagedExerciseListResponse res = service.getExercises(
                "  ", "  ", "  ", "  ", "  ", "  ", 1, 50, EMAIL);

        assertThat(res.items()).extracting(ExerciseListItem::name).contains("Push-up");
    }

    @Test
    @DisplayName("getExercises: type contains filter skips items with a null type")
    void typeContainsFilterSkipsNullType() {
        stubThreeLevels();
        Exercise nullType = systemExercise(1L, "Nameless", null, "Beginner", "Chest");
        when(exercises.findAll()).thenReturn(List.of(nullType));
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenReturn(List.of());

        PagedExerciseListResponse res = service.getExercises(
                "zzz", "all", "all", "all", null, null, 1, 50, EMAIL);

        assertThat(res.items()).extracting(ExerciseListItem::name).doesNotContain("Nameless");
    }

    @Test
    @DisplayName("getExercises: source=member and source=system both filter the list")
    void sourceFiltersMemberAndSystem() {
        stubThreeLevels();
        Exercise memberExercise = exercise(2L, "My Move", "HEALTH", "MEMBER", "Beginner", "Chest", "ACTIVE", true);
        when(exercises.findAll()).thenReturn(List.of(systemExercise(1L, "Push-up", "HEALTH", "Beginner", "Chest")));
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenReturn(List.of(memberExercise));

        PagedExerciseListResponse system = service.getExercises(
                "all", "system", "all", "all", null, null, 1, 50, EMAIL);
        assertThat(system.items()).extracting(ExerciseListItem::source).containsOnly("SYSTEM");

        PagedExerciseListResponse memberOnly = service.getExercises(
                "all", "member", "all", "all", null, null, 1, 50, EMAIL);
        assertThat(memberOnly.items()).extracting(ExerciseListItem::name).contains("My Move");
    }

    @Test
    @DisplayName("getExercises: level filter skips items without a level")
    void levelFilterSkipsNullLevel() {
        stubThreeLevels();
        when(exercises.findAll()).thenReturn(List.of(systemExercise(1L, "No Level", "HEALTH", null, "Chest")));
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenReturn(List.of());

        PagedExerciseListResponse res = service.getExercises(
                "all", "all", "Advanced", "all", null, null, 1, 50, EMAIL);

        assertThat(res.items()).extracting(ExerciseListItem::name).doesNotContain("No Level");
    }

    @Test
    @DisplayName("getExercises: muscle filter skips blank muscle and matches when the item is a substring")
    void muscleFilterHandlesBlankAndSubstring() {
        stubThreeLevels();
        Exercise blankMuscle = systemExercise(1L, "Blank Muscle", "HEALTH", "Beginner", " ");
        Exercise shortMuscle = systemExercise(2L, "Core Move", "HEALTH", "Beginner", "Core");
        when(exercises.findAll()).thenReturn(List.of(blankMuscle, shortMuscle));
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenReturn(List.of());

        PagedExerciseListResponse res = service.getExercises(
                "all", "all", "all", "all", "core stability", null, 1, 50, EMAIL);

        assertThat(res.items()).extracting(ExerciseListItem::name)
                .contains("Core Move")
                .doesNotContain("Blank Muscle");
    }

    @Test
    @DisplayName("getExercises: search comparator orders name matches before muscle matches")
    void searchComparatorCoversNameAndMuscleBranches() {
        stubThreeLevels();
        when(exercises.findAll()).thenReturn(List.of(
                systemExercise(1L, "Alpha", "HEALTH", "Beginner", "Chest"),
                systemExercise(2L, "Chest Press", "HEALTH", "Beginner", "Arms"),
                systemExercise(3L, "Zeta", "HEALTH", "Beginner", "Chest"),
                systemExercise(4L, "Beta", "HEALTH", "Beginner", "Chest"),
                systemExercise(5L, "Chest A", "HEALTH", "Beginner", "Legs"),
                systemExercise(6L, "Chest B", "HEALTH", "Beginner", "Legs")));
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenReturn(List.of());

        List<ExerciseListItem> items = service.getExercises(
                "all", "all", "all", "all", null, "chest", 1, 50, EMAIL).items();

        // Every name match comes before every muscle-only match.
        List<String> names = items.stream().map(ExerciseListItem::name).toList();
        int lastNameMatch = Math.max(names.indexOf("Chest Press"), Math.max(names.indexOf("Chest A"), names.indexOf("Chest B")));
        assertThat(lastNameMatch).isLessThan(names.indexOf("Alpha"));
        assertThat(lastNameMatch).isLessThan(names.indexOf("Zeta"));
    }

    @Test
    @DisplayName("getExercises: search matches equipment and description too")
    void searchMatchesEquipmentAndDescription() {
        stubThreeLevels();
        Exercise withDescription = systemExercise(1L, "Pull-up", "HEALTH", "Beginner", "Back");
        withDescription.setInstructions("Hang and pull");
        when(exercises.findAll()).thenReturn(List.of(withDescription));
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenReturn(List.of());

        assertThat(service.getExercises("all", "all", "all", "all", null, "pull-up bar", 1, 50, EMAIL)
                .items()).extracting(ExerciseListItem::name).contains("Pull-up");
        assertThat(service.getExercises("all", "all", "all", "all", null, "hang", 1, 50, EMAIL)
                .items()).extracting(ExerciseListItem::name).contains("Pull-up");
    }

    @Test
    @DisplayName("getExercises: blank email is treated as guest and keeps items without a video")
    void blankEmailKeepsItemsWithoutVideo() {
        stubThreeLevels();
        when(exercises.findAll()).thenReturn(List.of(systemExercise(1L, "Push-up", "HEALTH", "Beginner", "Chest")));

        PagedExerciseListResponse res = service.getExercises(
                "all", "all", "all", "all", null, null, 1, 50, "  ");

        assertThat(res.items()).allSatisfy(item -> assertThat(item.demoVideoUrl()).isNull());
    }

    @Test
    @DisplayName("loadAll: six system entries means no seed exercises are added")
    void sixSystemExercisesSkipSeeds() {
        stubThreeLevels();
        List<Exercise> six = new ArrayList<>();
        for (int index = 0; index < 6; index++) {
            six.add(systemExercise(index + 1, "System " + index, "HEALTH", "Beginner", "Chest"));
        }
        when(exercises.findAll()).thenReturn(six);
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenReturn(List.of());

        PagedExerciseListResponse res = service.getExercises(
                "all", "all", "all", "all", null, null, 1, 50, EMAIL);

        assertThat(res.items()).extracting(ExerciseListItem::name)
                .contains("System 0", "System 5")
                .doesNotContain("Jumping jacks");
    }

    @Test
    @DisplayName("loadAll: member lookup failure is swallowed and seed member exercises are used")
    void memberLookupFailureFallsBackToSeeds() {
        stubThreeLevels();
        when(exercises.findAll()).thenReturn(List.of(systemExercise(1L, "Push-up", "HEALTH", "Beginner", "Chest")));
        when(exercises.findMemberExercisesByEmail(EMAIL)).thenThrow(new IllegalStateException("boom"));

        PagedExerciseListResponse res = service.getExercises(
                "all", "all", "all", "all", null, null, 1, 50, EMAIL);

        assertThat(res.items()).extracting(ExerciseListItem::name).contains("Custom Archer Push-up");
    }

    @Test
    @DisplayName("loadAll: blank email never queries member exercises")
    void blankEmailSkipsMemberLookup() {
        stubThreeLevels();
        when(exercises.findAll()).thenReturn(List.of(systemExercise(1L, "Push-up", "HEALTH", "Beginner", "Chest")));

        service.getExercises("all", "all", "all", "all", null, null, 1, 50, " ");

        verify(exercises, never()).findMemberExercisesByEmail(anyString());
    }

    // ------------------------------------------------------------ getExerciseById

    @Test
    @DisplayName("getExerciseById: numeric id matches a seed item when the DB has no entry")
    void getExerciseByIdMatchesSeedId() {
        stubThreeLevels();
        when(exercises.findAcceptedSystemById(101L)).thenReturn(Optional.empty());

        assertThat(service.getExerciseById("101").name()).isEqualTo("Jumping jacks");
    }

    @Test
    @DisplayName("getExerciseById: maps a minimal exercise using every fallback")
    void getExerciseByIdUsesMappingFallbacks() {
        stubThreeLevels();
        Exercise minimal = new Exercise();
        minimal.setId(70L);
        minimal.setName(null);
        minimal.setType((String) null);
        minimal.setCategory(null);
        minimal.setSource("SYSTEM");
        minimal.setModerationStatus("ACTIVE");
        minimal.setActive(true);
        minimal.setInstructions("  ");
        minimal.setExecutionSteps("  ");
        minimal.setMuscleGroups(new ArrayList<>());
        when(exercises.findAcceptedSystemById(70L)).thenReturn(Optional.of(minimal));

        ExerciseListItem item = service.getExerciseById("70");

        assertThat(item.type()).isEqualTo("HEALTH");
        assertThat(item.category()).isEqualTo("REPS");
        assertThat(item.goal()).isEqualTo("Strength");
        assertThat(item.equipment()).isEqualTo("Bodyweight");
        assertThat(item.muscleGroup()).isEqualTo("Full body");
        assertThat(item.description()).isEqualTo("Standard calisthenics bodyweight exercise.");
    }

    @Test
    @DisplayName("getExerciseById: muscle links with null muscle group are skipped")
    void getExerciseByIdSkipsNullMuscleGroup() {
        stubThreeLevels();
        Exercise exercise = systemExercise(71L, "Push", "HEALTH", "Beginner", null);
        ExerciseMuscleGroup nullLink = new ExerciseMuscleGroup();
        nullLink.setMuscleGroup(null);
        MuscleGroup chest = new MuscleGroup();
        chest.setName("Chest");
        ExerciseMuscleGroup chestLink = new ExerciseMuscleGroup();
        chestLink.setMuscleGroup(chest);
        exercise.getMuscleGroups().add(nullLink);
        exercise.getMuscleGroups().add(chestLink);
        when(exercises.findAcceptedSystemById(71L)).thenReturn(Optional.of(exercise));

        assertThat(service.getExerciseById("71").muscleGroup()).isEqualTo("Chest");
    }

    // -------------------------------------------------------- createMemberExercise

    @Test
    @DisplayName("createMemberExercise: null and blank email -> 401")
    void createMemberExerciseRequiresEmail() {
        assertThatThrownBy(() -> service.createMemberExercise(
                new CreateMemberExerciseRequest("X", "Chest", "Beginner", null, null, 3, "10 reps", null), null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
        assertThatThrownBy(() -> service.createMemberExercise(
                new CreateMemberExerciseRequest("X", "Chest", "Beginner", null, null, 3, "10 reps", null), " "))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    @DisplayName("createMemberExercise: all null optional fields use defaults and REPS category")
    void createMemberExerciseUsesDefaults() {
        stubThreeLevels();
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member()));
        when(levels.findByNameIgnoreCase("Beginner")).thenReturn(
                Optional.of(level("Beginner", 0, 30, "ACTIVE")), Optional.empty());
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> {
            Exercise e = inv.getArgument(0);
            if (e.getId() == null) {
                e.setId(500L);
            }
            return e;
        });

        ExerciseListItem item = service.createMemberExercise(
                new CreateMemberExerciseRequest(null, null, "Beginner", null, null, null, null, null, "  "),
                EMAIL);

        assertThat(item.name()).isEqualTo("Untitled Custom Exercise");
        assertThat(item.muscleGroup()).isEqualTo("Full body");
        assertThat(item.equipment()).isEqualTo("Bodyweight");
        assertThat(item.sets()).isEqualTo(3);
        assertThat(item.repsOrDuration()).isEqualTo("10 reps");
        assertThat(item.category()).isEqualTo("REPS");
        assertThat(item.description()).isEqualTo("Member customized calisthenics movement.");
        assertThat(item.demoVideoUrl()).isNull();
    }

    @Test
    @DisplayName("createMemberExercise: blank level resolves to the lowest configured level")
    void createMemberExerciseBlankLevelUsesLowest() {
        when(levels.findAll()).thenReturn(List.of(
                level("Advanced", 60, 100, "ACTIVE"),
                level("Beginner", 0, 30, "ACTIVE")));
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member()));
        when(levels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", 0, 30, "ACTIVE")));
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> {
            Exercise e = inv.getArgument(0);
            e.setId(501L);
            return e;
        });

        assertThat(service.createMemberExercise(
                new CreateMemberExerciseRequest("Squat", "Legs", " ", null, null, 3, "10 reps", "d"), EMAIL)
                .level()).isEqualTo("Beginner");
    }

    @Test
    @DisplayName("createMemberExercise: reps without digits -> no rep count and no duration")
    void createMemberExerciseHandlesNonNumericReps() {
        stubThreeLevels();
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member()));
        when(levels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", 0, 30, "ACTIVE")));
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> {
            Exercise e = inv.getArgument(0);
            e.setId(502L);
            return e;
        });

        ExerciseListItem item = service.createMemberExercise(
                new CreateMemberExerciseRequest("Move", "Chest", "Beginner", null, null, 3, "max reps", "d"), EMAIL);

        assertThat(item.category()).isEqualTo("REPS");
        assertThat(item.repsOrDuration()).isEqualTo("max reps");
    }

    @Test
    @DisplayName("createMemberExercise: demo video is trimmed and kept")
    void createMemberExerciseKeepsDemoVideo() {
        stubThreeLevels();
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member()));
        when(levels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(level("Beginner", 0, 30, "ACTIVE")));
        when(exercises.save(any(Exercise.class))).thenAnswer(inv -> {
            Exercise e = inv.getArgument(0);
            e.setId(503L);
            return e;
        });

        assertThat(service.createMemberExercise(
                new CreateMemberExerciseRequest("Move", "Chest", "Beginner", null, null, 3, "10 reps", "d",
                        "  https://cdn/demo.mp4  "), EMAIL).demoVideoUrl())
                .isEqualTo("https://cdn/demo.mp4");
    }
}
