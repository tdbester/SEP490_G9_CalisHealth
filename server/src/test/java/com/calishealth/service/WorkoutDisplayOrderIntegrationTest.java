package com.calishealth.service;

import com.calishealth.dtos.PageResponseDTO;
import com.calishealth.dtos.WorkoutDetailResponseDTO;
import com.calishealth.dtos.WorkoutFilterRequestDTO;
import com.calishealth.dtos.WorkoutListItemDTO;
import com.calishealth.models.Exercise;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.models.WorkoutExerciseItem;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WorkoutRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiem chung du lieu seed sau V158 (compact display_order) va cac null-guard
 * trong LibraryWorkoutService (ed82f05).
 *
 * <p>V158 da don cac khoang trong cua display_order trong DB; test kiem chung
 * toan bo system workout that khong con slot null va API library/detail tra ve
 * danh sach bai lien tuc, khong crash.</p>
 */
@SpringBootTest
class WorkoutDisplayOrderIntegrationTest {

    @Autowired
    private LibraryWorkoutService libraryWorkouts;

    @Autowired
    private WorkoutRepository workouts;

    @Autowired
    private UserRepository users;

    @Autowired
    private TransactionTemplate transactionTemplate;

    private String memberEmail;

    @BeforeEach
    void setUp() {
        memberEmail = "it-workout-order@calishealth.test";
        if (users.findByEmail(memberEmail).isEmpty()) {
            var member = new com.calishealth.models.User();
            member.setEmail(memberEmail);
            member.setPassword("Test@123");
            member.setFullName("Workout Order Integration Test");
            member.setRole(com.calishealth.models.UserRole.MEMBER);
            member.setEnabled(true);
            users.save(member);
        }
    }

    @Test
    @DisplayName("V158: moi system workout co display_order bat dau tu 0 va lien tuc (khong co slot null)")
    void seededSystemWorkoutsHaveContiguousDisplayOrder() {
        var rows = workouts.findAll().stream()
                .filter(WorkoutEntry::isSystem)
                .map(WorkoutEntry::getCode)
                .toList();
        assertThat(rows).isNotEmpty();

        int checked = 0;
        for (String code : rows) {
            var order = transactionTemplate.execute(status -> {
                WorkoutEntry workout = workouts.findByCode(code).orElseThrow();
                return java.util.stream.IntStream.range(0, workout.getExercises().size())
                        .mapToObj(i -> workout.getExercises().get(i) == null ? -1 : i)
                        .toList();
            });
            assertThat(order)
                    .as("Workout %s khong duoc co null exercise slot sau V158", code)
                    .doesNotContain(-1);
            checked++;
        }
        assertThat(checked).isGreaterThan(0);
    }

    @Test
    @DisplayName("API danh sach va chi tiet system workout tra ve item hop le, khong NPE")
    void systemWorkoutListAndDetailAreNullSafe() {
        WorkoutFilterRequestDTO filter = new WorkoutFilterRequestDTO();
        filter.setPage(0);
        filter.setSize(10);

        transactionTemplate.executeWithoutResult(status -> {
            PageResponseDTO<WorkoutListItemDTO> page = libraryWorkouts.getSystemWorkouts(null, "HEALTH", filter);
            assertThat(page.content()).isNotEmpty();
            assertThat(page.content())
                    .allSatisfy(item -> assertThat(item.totalExercises()).isGreaterThanOrEqualTo(0));

            Long firstId = page.content().get(0).id();
            WorkoutDetailResponseDTO detail = libraryWorkouts.getSystemWorkoutDetail(memberEmail, firstId);
            assertThat(detail).isNotNull();
            assertThat(detail.exercises())
                    .allSatisfy(item -> assertThat(item.exerciseId()).isNotNull());
            assertThat(detail.exercises())
                    .extracting(com.calishealth.dtos.WorkoutExerciseItemDTO::orderIndex)
                    .containsExactlyElementsOf(java.util.stream.IntStream.range(0, detail.exercises().size()).boxed().toList());
        });
    }
}
