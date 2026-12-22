package com.calishealth.service;

import com.calishealth.dtos.WeeklyRhythmDtos.WeeklyRhythmRuleRequest;
import com.calishealth.dtos.WeeklyRhythmDtos.WeeklyRhythmRuleResponse;
import com.calishealth.dtos.WeeklyRhythmDtos.WeeklyRhythmStatusRequest;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.User;
import com.calishealth.models.WeeklyRhythmRule;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.WeeklyRhythmRuleRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Test {@link WeeklyRhythmRuleService}: CRUD, validate mask/level/goal/minutes, xung đột ACTIVE. */
@ExtendWith(MockitoExtension.class)
class WeeklyRhythmRuleServiceTest {

    @Mock private WeeklyRhythmRuleRepository rules;
    @Mock private FitnessLevelRepository fitnessLevels;
    @Mock private UserRepository users;

    @InjectMocks private WeeklyRhythmRuleService service;

    private static WeeklyRhythmRuleRequest request(String level, String goal, Integer days,
                                                   Integer mask, Integer weeks, Integer minutes,
                                                   Boolean active) {
        return new WeeklyRhythmRuleRequest(level, goal, days, mask, weeks, minutes, active);
    }

    private static WeeklyRhythmRuleRequest valid() {
        return request("Beginner", "HEALTH", 3, WeeklyRhythmRule.MON | WeeklyRhythmRule.WED
                | WeeklyRhythmRule.FRI, 4, 30, true);
    }

    private static FitnessLevel level(String name, String status) {
        FitnessLevel level = new FitnessLevel();
        level.setName(name);
        level.setStatus(status);
        return level;
    }

    private static WeeklyRhythmRule rule(String code, String level, String goal, int days, boolean active) {
        WeeklyRhythmRule rule = new WeeklyRhythmRule();
        rule.setCode(code);
        rule.setLevel(level);
        rule.setGoal(goal);
        rule.setDaysPerWeek(days);
        rule.setWeekdayMask(WeeklyRhythmRule.ALL_DAYS);
        rule.setActive(active);
        return rule;
    }

    private void levelExists(String name, String status) {
        when(fitnessLevels.findByNameIgnoreCase(name)).thenReturn(Optional.of(level(name, status)));
    }

    @Test
    @DisplayName("findAll: sắp theo level, goal, daysPerWeek")
    void findAllSorted() {
        when(rules.findAll()).thenReturn(List.of(
                rule("C", "Advanced", "SKILLS", 4, true),
                rule("A", "Beginner", "HEALTH", 3, true),
                rule("B", "Beginner", "HEALTH", 2, true)));

        List<WeeklyRhythmRuleResponse> result = service.findAll();

        assertThat(result).extracting(WeeklyRhythmRuleResponse::code)
                .containsExactly("C", "B", "A");
    }

    @Test
    @DisplayName("findByCode: có và không có")
    void findByCode() {
        when(rules.findByCode("WR-1")).thenReturn(Optional.of(rule("WR-1", "Beginner", "HEALTH", 3, true)));
        assertThat(service.findByCode("WR-1").code()).isEqualTo("WR-1");

        when(rules.findByCode("WR-X")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.findByCode("WR-X"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Weekly rhythm rule not found");
    }

    @Test
    @DisplayName("create: sinh code WR- và gán creator, giá trị mặc định")
    void createHappyPath() {
        User creator = new User();
        creator.setEmail("cm@test");
        creator.setFullName("Content Manager");
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));
        levelExists("Beginner", "ACTIVE");
        when(rules.findAll()).thenReturn(List.of());
        when(rules.save(any(WeeklyRhythmRule.class))).thenAnswer(invocation -> invocation.getArgument(0));

        WeeklyRhythmRuleResponse response = service.create(
                request(" Beginner ", "  ", null,
                        WeeklyRhythmRule.MON | WeeklyRhythmRule.WED | WeeklyRhythmRule.FRI,
                        null, null, null), "cm@test");

        assertThat(response.code()).startsWith("WR-");
        assertThat(response.level()).isEqualTo("Beginner");
        assertThat(response.goal()).isEqualTo(WeeklyRhythmRuleService.DEFAULT_GOAL);
        assertThat(response.daysPerWeek()).isEqualTo(3);
        assertThat(response.weekdayMask()).isEqualTo(WeeklyRhythmRule.MON | WeeklyRhythmRule.WED
                | WeeklyRhythmRule.FRI);
        assertThat(response.weekdays()).containsExactly("MON", "WED", "FRI");
        assertThat(response.planDurationWeeks()).isEqualTo(4);
        assertThat(response.minutesPerSession()).isEqualTo(WeeklyRhythmRuleService.DEFAULT_ESTIMATED_MINUTES);
        assertThat(response.active()).isTrue();
        assertThat(response.createdByName()).isEqualTo("Content Manager");
    }

    @Test
    @DisplayName("create: creator không tồn tại -> 401")
    void createMissingCreator() {
        when(users.findByEmail("ghost@test")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.create(valid(), "ghost@test"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    @DisplayName("create: request null -> 400")
    void createRejectsNullRequest() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));

        assertThatThrownBy(() -> service.create(null, "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Rule data is required");
    }

    @Test
    @DisplayName("create: level rỗng / không tồn tại -> 400")
    void createRejectsInvalidLevel() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));

        assertThatThrownBy(() -> service.create(request("  ", "HEALTH", 1, 1, 4, 30, true), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Choose a valid level");

        when(fitnessLevels.findByNameIgnoreCase("Nope")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.create(request("Nope", "HEALTH", 1, 1, 4, 30, true), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Choose a valid level");
    }

    @Test
    @DisplayName("create: level inactive -> 409")
    void createRejectsInactiveLevel() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));
        levelExists("Beginner", "INACTIVE");

        assertThatThrownBy(() -> service.create(valid(), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    @DisplayName("create: goal lạ -> 400")
    void createRejectsUnknownGoal() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));
        levelExists("Beginner", "ACTIVE");

        assertThatThrownBy(() -> service.create(request("Beginner", "MUSCLE", 1, 1, 4, 30, false), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Goal must be either HEALTH or SKILLS");
    }

    @Test
    @DisplayName("create: daysPerWeek ngoài 1..7 -> 400")
    void createRejectsDaysOutOfRange() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));
        levelExists("Beginner", "ACTIVE");

        assertThatThrownBy(() -> service.create(request("Beginner", "HEALTH", 0, 0, 4, 30, false), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Days per week must be between 1 and 7");
        assertThatThrownBy(() -> service.create(request("Beginner", "HEALTH", 8, 255, 4, 30, false), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Days per week must be between 1 and 7");
    }

    @Test
    @DisplayName("create: bitmask có bit ngoài thứ 2..CN -> 400")
    void createRejectsInvalidMaskBits() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));
        levelExists("Beginner", "ACTIVE");

        assertThatThrownBy(() -> service.create(request("Beginner", "HEALTH", 1, 1 | (1 << 7), 4, 30, false), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("outside Monday-Sunday");
    }

    @Test
    @DisplayName("create: số ngày chọn không khớp daysPerWeek -> 400 (số ít và số nhiều)")
    void createRejectsMaskCountMismatch() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));
        levelExists("Beginner", "ACTIVE");

        assertThatThrownBy(() -> service.create(request("Beginner", "HEALTH", 2, 1, 4, 30, false), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("1 training day but daysPerWeek is 2");
        assertThatThrownBy(() -> service.create(request("Beginner", "HEALTH", 1, 3, 4, 30, false), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("2 training days but daysPerWeek is 1");
    }

    @Test
    @DisplayName("create: planDurationWeeks ngoài 1..52 -> 400")
    void createRejectsWeeksOutOfRange() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));
        levelExists("Beginner", "ACTIVE");

        assertThatThrownBy(() -> service.create(request("Beginner", "HEALTH", 1, 1, 0, 30, false), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Plan duration must be between 1 and 52");
        assertThatThrownBy(() -> service.create(request("Beginner", "HEALTH", 1, 1, 53, 30, false), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Plan duration must be between 1 and 52");
    }

    @Test
    @DisplayName("create: số phút không thuộc 15/30/45/60 -> 400")
    void createRejectsMinutesNotAllowed() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));
        levelExists("Beginner", "ACTIVE");

        assertThatThrownBy(() -> service.create(request("Beginner", "HEALTH", 1, 1, 4, 20, false), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Estimated minutes per session must be one of");
    }

    @Test
    @DisplayName("create: trùng rule ACTIVE -> 409, không lưu")
    void createRejectsDuplicateActive() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));
        levelExists("Beginner", "ACTIVE");
        when(rules.findAll()).thenReturn(List.of(rule("WR-OLD", "beginner", "health", 3, true)));

        assertThatThrownBy(() -> service.create(valid(), "cm@test"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        verify(rules, never()).save(any(WeeklyRhythmRule.class));
    }

    @Test
    @DisplayName("create: rule inactive không kiểm tra trùng")
    void createInactiveSkipsDuplicateCheck() {
        User creator = new User();
        when(users.findByEmail("cm@test")).thenReturn(Optional.of(creator));
        levelExists("Beginner", "ACTIVE");
        when(rules.save(any(WeeklyRhythmRule.class))).thenAnswer(invocation -> invocation.getArgument(0));

        WeeklyRhythmRuleResponse response = service.create(
                request("Beginner", "HEALTH", 3, 7, 4, 45, false), "cm@test");

        assertThat(response.active()).isFalse();
        assertThat(response.minutesPerSession()).isEqualTo(45);
        verify(rules, never()).findAll();
    }

    @Test
    @DisplayName("update: ghi đè rule tồn tại")
    void updateHappyPath() {
        WeeklyRhythmRule existing = rule("WR-1", "Beginner", "HEALTH", 3, false);
        when(rules.findByCode("WR-1")).thenReturn(Optional.of(existing));
        levelExists("Intermediate", "ACTIVE");
        when(rules.saveAndFlush(existing)).thenReturn(existing);

        WeeklyRhythmRuleResponse response = service.update("WR-1",
                request("Intermediate", "SKILLS", 2, 3, 8, 60, false));

        assertThat(response.level()).isEqualTo("Intermediate");
        assertThat(response.goal()).isEqualTo("SKILLS");
        assertThat(response.daysPerWeek()).isEqualTo(2);
        assertThat(response.weekdays()).containsExactly("MON", "TUE");
        assertThat(response.planDurationWeeks()).isEqualTo(8);
        assertThat(response.minutesPerSession()).isEqualTo(60);
    }

    @Test
    @DisplayName("update: rule không tồn tại -> 404")
    void updateMissingRule() {
        when(rules.findByCode("WR-X")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.update("WR-X", valid()))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    @DisplayName("updateStatus: bật -> kiểm tra level active và trùng")
    void updateStatusActivates() {
        WeeklyRhythmRule existing = rule("WR-1", "Beginner", "HEALTH", 3, false);
        when(rules.findByCode("WR-1")).thenReturn(Optional.of(existing));
        levelExists("Beginner", "ACTIVE");
        when(rules.findAll()).thenReturn(List.of(existing));
        when(rules.saveAndFlush(existing)).thenReturn(existing);

        assertThat(service.updateStatus("WR-1", new WeeklyRhythmStatusRequest(true)).active()).isTrue();
    }

    @Test
    @DisplayName("updateStatus: tắt -> không kiểm tra gì")
    void updateStatusDeactivates() {
        WeeklyRhythmRule existing = rule("WR-1", "Beginner", "HEALTH", 3, true);
        when(rules.findByCode("WR-1")).thenReturn(Optional.of(existing));
        when(rules.saveAndFlush(existing)).thenReturn(existing);

        assertThat(service.updateStatus("WR-1", new WeeklyRhythmStatusRequest(false)).active()).isFalse();
    }

    @Test
    @DisplayName("updateStatus: bật nhưng level inactive -> 409")
    void updateStatusRejectsInactiveLevel() {
        WeeklyRhythmRule existing = rule("WR-1", "Beginner", "HEALTH", 3, false);
        when(rules.findByCode("WR-1")).thenReturn(Optional.of(existing));
        levelExists("Beginner", "INACTIVE");

        assertThatThrownBy(() -> service.updateStatus("WR-1", new WeeklyRhythmStatusRequest(true)))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    @DisplayName("updateStatus: bật nhưng đã có rule ACTIVE khác -> 409")
    void updateStatusRejectsDuplicateActive() {
        WeeklyRhythmRule existing = rule("WR-1", "Beginner", "HEALTH", 3, false);
        when(rules.findByCode("WR-1")).thenReturn(Optional.of(existing));
        levelExists("Beginner", "ACTIVE");
        when(rules.findAll()).thenReturn(List.of(rule("WR-2", "Beginner", "HEALTH", 3, true)));

        assertThatThrownBy(() -> service.updateStatus("WR-1", new WeeklyRhythmStatusRequest(true)))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    @DisplayName("assertLevelActive: level không có trong DB thì coi như active")
    void missingLevelTreatedAsActive() {
        WeeklyRhythmRule existing = rule("WR-1", "Beginner", "HEALTH", 3, false);
        when(rules.findByCode("WR-1")).thenReturn(Optional.of(existing));
        when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.empty());
        when(rules.findAll()).thenReturn(List.of());
        when(rules.saveAndFlush(existing)).thenReturn(existing);

        assertThat(service.updateStatus("WR-1", new WeeklyRhythmStatusRequest(true)).active()).isTrue();
    }

    @Test
    @DisplayName("delete: xoá rule tồn tại, lỗi khi không có")
    void deleteRule() {
        WeeklyRhythmRule existing = rule("WR-1", "Beginner", "HEALTH", 3, true);
        when(rules.findByCode("WR-1")).thenReturn(Optional.of(existing));

        service.delete("WR-1");

        verify(rules).delete(existing);
    }

    @Test
    @DisplayName("delete: không tồn tại -> 404")
    void deleteMissingRule() {
        when(rules.findByCode("WR-X")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete("WR-X"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        verify(rules, never()).delete(any(WeeklyRhythmRule.class));
    }
}
