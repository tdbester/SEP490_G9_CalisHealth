package com.calishealth.service;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.models.Exercise;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.ProgressionRule;
import com.calishealth.models.User;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberSkillProgressRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Extra branch coverage for {@link ExerciseTreeService}. */
class ExerciseTreeServiceBranchCoverageTest {

    private ProgressionRuleService progressionRules;
    private MemberProfileRepository memberProfiles;
    private UserRepository users;
    private ExerciseUnlockService unlockService;
    private ExerciseTreeService service;

    @BeforeEach
    void setUp() {
        progressionRules = mock(ProgressionRuleService.class);
        memberProfiles = mock(MemberProfileRepository.class);
        users = mock(UserRepository.class);
        unlockService = mock(ExerciseUnlockService.class);
        service = new ExerciseTreeService(progressionRules, users, memberProfiles, unlockService);
    }

    private static User member(long id) {
        User member = new User();
        member.setId(id);
        return member;
    }

    private static Exercise entry(Long id, String name) {
        Exercise entry = new Exercise();
        entry.setId(id);
        entry.setCode("EX-" + id);
        entry.setName(name);
        entry.setSource("SYSTEM");
        entry.setEquipment("BODYWEIGHT_ONLY");
        return entry;
    }

    private static ProgressionRule rule(Exercise exercise, Exercise prerequisite) {
        ProgressionRule rule = new ProgressionRule();
        rule.setId((long) (exercise.getId() * 10 + prerequisite.getId()));
        rule.setExercise(exercise);
        rule.setPrerequisiteExercise(prerequisite);
        rule.setStatus("ACTIVE");
        return rule;
    }

    private void stubMemberWithProfile(String equipmentJson) {
        when(users.findByEmail("member@example.com")).thenReturn(Optional.of(member(5L)));
        MemberProfile profile = new MemberProfile();
        profile.setId(77L);
        profile.setAvailableEquipment(equipmentJson);
        when(memberProfiles.findByUserId(5L)).thenReturn(Optional.of(profile));
        when(unlockService.statesByExercise(5L)).thenReturn(Map.of());
    }

    @Test
    @DisplayName("getTree: thứ tự null -> 400")
    void rejectsNullOrder() {
        assertThatThrownBy(() -> service.getTree(null, "member@example.com"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("getTree: member không tồn tại -> 401")
    void rejectsUnknownMember() {
        when(users.findByEmail("member@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD, "member@example.com"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    @DisplayName("getTree: danh sách dụng cụ truyền vào được ưu tiên hơn hồ sơ")
    void usesProvidedEquipmentOverProfile() {
        when(users.findByEmail("member@example.com")).thenReturn(Optional.of(member(5L)));
        when(unlockService.statesByExercise(5L)).thenReturn(Map.of());
        Exercise pullUp = entry(101L, "Pull-up");
        pullUp.setEquipment("PULL_UP_BAR");
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(rule(pullUp, entry(100L, "Hang"))));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD,
                "member@example.com", List.of("PULL_UP_BAR"));

        assertThat(result.nodes()).filteredOn(node -> node.id().equals(101L))
                .allSatisfy(node -> {
                    assertThat(node.equipmentBlocked()).isFalse();
                    assertThat(node.equipmentAvailable()).isTrue();
                });
        org.mockito.Mockito.verify(memberProfiles, org.mockito.Mockito.never()).findByUserId(5L);
    }

    @Test
    @DisplayName("getTree: danh sách dụng cụ rỗng -> đọc từ hồ sơ")
    void readsEquipmentFromProfileWhenListIsEmpty() {
        stubMemberWithProfile("[\"PULL_UP_BAR\"]");
        Exercise pullUp = entry(101L, "Pull-up");
        pullUp.setEquipment("PULL_UP_BAR");
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(rule(pullUp, entry(100L, "Hang"))));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD,
                "member@example.com", List.of());

        assertThat(result.nodes()).filteredOn(node -> node.id().equals(101L))
                .allSatisfy(node -> assertThat(node.equipmentBlocked()).isFalse());
    }

    @Test
    @DisplayName("getTree: member thiếu dụng cụ -> node bị gắn cờ blocked")
    void flagsBlockedEquipment() {
        stubMemberWithProfile(null);
        Exercise pullUp = entry(101L, "Pull-up");
        pullUp.setEquipment("PULL_UP_BAR");
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(rule(pullUp, entry(100L, "Hang"))));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD, "member@example.com");

        assertThat(result.nodes()).filteredOn(node -> node.id().equals(101L))
                .allSatisfy(node -> {
                    assertThat(node.equipmentBlocked()).isTrue();
                    assertThat(node.equipmentAvailable()).isFalse();
                });
    }

    @Test
    @DisplayName("getTree: không có hồ sơ -> danh sách dụng cụ rỗng, node bị chặn")
    void memberWithoutProfileHasNoEquipment() {
        when(users.findByEmail("member@example.com")).thenReturn(Optional.of(member(5L)));
        when(memberProfiles.findByUserId(5L)).thenReturn(Optional.empty());
        when(unlockService.statesByExercise(5L)).thenReturn(Map.of());
        Exercise pullUp = entry(101L, "Pull-up");
        pullUp.setEquipment("RINGS");
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(rule(pullUp, entry(100L, "Hang"))));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD, "member@example.com");

        assertThat(result.nodes()).filteredOn(node -> node.id().equals(101L))
                .allSatisfy(node -> assertThat(node.equipmentBlocked()).isTrue());
    }

    @Test
    @DisplayName("getTree: độ sâu không tồn tại -> mặc định 0")
    void depthDefaultsToZeroForUnknownExercise() {
        stubMemberWithProfile(null);
        // A rule whose prerequisite is not itself a target keeps the map small.
        Exercise b = entry(102L, "Push-up");
        Exercise a = entry(101L, "Incline push-up");
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(rule(b, a)));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD, "member@example.com");

        assertThat(result.nodes()).extracting(com.calishealth.dtos.ExerciseTreeNodeDTO::level)
                .containsExactly(1, 2);
    }

    @Test
    @DisplayName("getTree: difficulty rỗng -> null")
    void displayDifficultyHandlesBlank() {
        stubMemberWithProfile(null);
        Exercise blank = entry(101L, "Blank");
        blank.setDifficultyLevel("  ");
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(rule(blank, entry(100L, "Hang"))));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD, "member@example.com");

        assertThat(result.nodes()).filteredOn(node -> node.id().equals(101L))
                .allSatisfy(node -> assertThat(node.difficulty()).isNull());
    }

    @Test
    @DisplayName("getTree: difficulty được viết hoa chữ đầu")
    void displayDifficultyCapitalises() {
        stubMemberWithProfile(null);
        Exercise intermediate = entry(101L, "Intermediate");
        intermediate.setDifficultyLevel(" INTERMEDIATE ");
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(rule(intermediate, entry(100L, "Hang"))));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD, "member@example.com");

        assertThat(result.nodes()).filteredOn(node -> node.id().equals(101L))
                .allSatisfy(node -> assertThat(node.difficulty()).isEqualTo("Intermediate"));
    }

    @Test
    @DisplayName("getTree: movementGroup null -> null; muscleGroup được giữ")
    void keepsMuscleGroupAndNullMovementGroup() {
        stubMemberWithProfile(null);
        Exercise noGroup = entry(101L, "No group");
        noGroup.setMovementGroup(null);
        noGroup.setMuscleGroup("Chest");
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(rule(noGroup, entry(100L, "Hang"))));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD, "member@example.com");

        assertThat(result.nodes()).filteredOn(node -> node.id().equals(101L))
                .allSatisfy(node -> {
                    assertThat(node.movementGroup()).isNull();
                    assertThat(node.targetMuscle()).isEqualTo("Chest");
                });
    }

    @Test
    @DisplayName("getTree: danh sách dụng cụ lạ -> rỗng, bài bodyweight vẫn dùng được")
    void unknownEquipmentCodesAreDropped() {
        stubMemberWithProfile(null);
        Exercise exercise = entry(101L, "Push-up");
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(rule(exercise, entry(100L, "Hang"))));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD,
                "member@example.com", List.of("not-a-code"));

        assertThat(result.nodes()).filteredOn(node -> node.id().equals(101L))
                .allSatisfy(node -> {
                    assertThat(node.equipmentAvailable()).isTrue();
                    assertThat(node.equipmentBlocked()).isFalse();
                });
    }

    @Test
    @DisplayName("getTree: rule tự trỏ (vòng) không treo và vẫn có độ sâu")
    void handlesSelfLoop() {
        stubMemberWithProfile(null);
        Exercise a = entry(101L, "Self");
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(rule(a, a)));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD, "member@example.com");

        assertThat(result.nodes()).hasSize(1);
        // A self-loop is still walked once, so the depth becomes 2 (one edge from itself).
        assertThat(result.nodes().get(0).level()).isEqualTo(2);
    }

    @Test
    @DisplayName("getTree: prerequisite không có trong map độ sâu ở vòng lặp đầu")
    void skipsRuleWhosePrerequisiteHasNoDepthYet() {
        stubMemberWithProfile(null);
        Exercise a = entry(101L, "A");
        Exercise b = entry(102L, "B");
        Exercise c = entry(103L, "C");
        // b -> c and c -> b form a cycle, a -> b gives a root.
        when(progressionRules.orderedTreeRules()).thenReturn(List.of(
                rule(b, c),
                rule(c, b),
                rule(b, a)));

        var result = service.getTree(ExerciseTreeService.TreeOrder.EASY_TO_HARD, "member@example.com");

        assertThat(result.nodes()).extracting(com.calishealth.dtos.ExerciseTreeNodeDTO::level)
                .doesNotContainNull();
    }
}
