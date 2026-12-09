package com.calishealth.service;

import com.calishealth.dtos.WeeklyRhythmDtos.WeeklyRhythmRuleRequest;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.WeeklyRhythmRule;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.UserRepository;
import com.calishealth.repository.WeeklyRhythmRuleRepository;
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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

/**
 * Unit test cho {@link WeeklyRhythmRuleService}.
 *
 * <p>Trong do trong tam: {@code minutesPerSession} CHI nhan 4 muc co dinh
 * 15 / 30 / 45 / 60 phut — cung boi voi Daily Training Plan Template va cau hoi
 * khao sat "How long is each training session?".</p>
 */
@ExtendWith(MockitoExtension.class)
class WeeklyRhythmRuleServiceTest {
    @Mock private WeeklyRhythmRuleRepository rules;
    @Mock private FitnessLevelRepository fitnessLevels;
    @Mock private UserRepository users;
    @InjectMocks private WeeklyRhythmRuleService service;

    private static final String EMAIL = "cm@example.test";

    private void stubLevel() {
        FitnessLevel level = new FitnessLevel();
        level.setId(1L);
        level.setName("BEGINNER");
        level.setStatus("ACTIVE");
        lenient().when(fitnessLevels.findByNameIgnoreCase("BEGINNER")).thenReturn(Optional.of(level));
    }

    /** weekdays MON + WED + FRI -> bit 0 | bit 2 | bit 4 = 21. */
    private static WeeklyRhythmRuleRequest request(Integer minutes) {
        return new WeeklyRhythmRuleRequest(
                "BEGINNER", "HEALTH", 3, 21, 4, minutes, true);
    }

    @DisplayName("tao rule voi 4 muc phut co dinh: 15 / 30 / 45 / 60 deu chap nhan")
    void createAcceptsTheFourFixedMinuteTiers() {
        stubLevel();
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(new com.calishealth.models.User()));
        when(rules.findAll()).thenReturn(List.of());
        when(rules.save(any(WeeklyRhythmRule.class))).thenAnswer(invocation -> invocation.getArgument(0));

        for (int minutes : WeeklyRhythmRuleService.ESTIMATED_MINUTES) {
            var response = service.create(request(minutes), EMAIL);
            assertEquals(minutes, response.minutesPerSession(),
                    "Rule voi " + minutes + " phut phai duoc luu nguyen gia tri");
        }
    }

    @DisplayName("4 muc co dinh dung chung voi Daily Training Plan Template")
    void fixedMinuteTiersMatchTheSharedContract() {
        assertEquals(List.of(15, 30, 45, 60), WeeklyRhythmRuleService.ESTIMATED_MINUTES);
    }

    @DisplayName("so phut ngoai 4 muc co dinh bi tu choi voi 400")
    void createRejectsMinutesOutsideTheFixedTiers() {
        stubLevel();
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(new com.calishealth.models.User()));
        when(rules.findAll()).thenReturn(List.of());

        for (int minutes : new int[] {10, 20, 25, 35, 40, 50, 90, 180}) {
            ResponseStatusException error = assertThrows(ResponseStatusException.class,
                    () -> service.create(request(minutes), EMAIL),
                    "So phut " + minutes + " phai bi tu choi");
            assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
            assertTrue(error.getMessage().contains("15, 30, 45, 60"),
                    "Thong bao loi phai noi ro 4 muc hop le, nhung thuc te: " + error.getMessage());
        }
    }

    @DisplayName("so phut null thi dung muc mac dinh 30")
    void createFallsBackToDefaultMinutes() {
        stubLevel();
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(new com.calishealth.models.User()));
        when(rules.findAll()).thenReturn(List.of());
        when(rules.save(any(WeeklyRhythmRule.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.create(request(null), EMAIL);
        assertEquals(WeeklyRhythmRuleService.DEFAULT_ESTIMATED_MINUTES, response.minutesPerSession());
    }

    @DisplayName("sua rule: so phut ngoai 4 muc co dinh bi tu choi")
    void updateRejectsMinutesOutsideTheFixedTiers() {
        stubLevel();
        WeeklyRhythmRule existing = new WeeklyRhythmRule();
        existing.setCode("WR-ABC12345");
        existing.setLevel("BEGINNER");
        existing.setGoal("HEALTH");
        existing.setDaysPerWeek(3);
        existing.setWeekdayMask(21);
        existing.setPlanDurationWeeks(4);
        existing.setMinutesPerSession(30);
        existing.setActive(true);
        when(rules.findByCode("WR-ABC12345")).thenReturn(Optional.of(existing));
        when(rules.findAll()).thenReturn(List.of(existing));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.update("WR-ABC12345", request(35)));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @DisplayName("sua rule: 60 phut (60 phut tro len) duoc chap nhan")
    void updateAcceptsSixtyMinutes() {
        stubLevel();
        WeeklyRhythmRule existing = new WeeklyRhythmRule();
        existing.setCode("WR-ABC12345");
        existing.setLevel("BEGINNER");
        existing.setGoal("HEALTH");
        existing.setDaysPerWeek(3);
        existing.setWeekdayMask(21);
        existing.setPlanDurationWeeks(4);
        existing.setMinutesPerSession(30);
        existing.setActive(true);
        when(rules.findByCode("WR-ABC12345")).thenReturn(Optional.of(existing));
        when(rules.findAll()).thenReturn(List.of(existing));
        when(rules.saveAndFlush(any(WeeklyRhythmRule.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.update("WR-ABC12345", request(60));
        assertEquals(60, response.minutesPerSession());
    }
}
