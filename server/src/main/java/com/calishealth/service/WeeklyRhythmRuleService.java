package com.calishealth.service;

import com.calishealth.dtos.WeeklyRhythmDtos.WeeklyRhythmRuleRequest;
import com.calishealth.dtos.WeeklyRhythmDtos.WeeklyRhythmRuleResponse;
import com.calishealth.dtos.WeeklyRhythmDtos.WeeklyRhythmStatusRequest;
import com.calishealth.models.WeeklyRhythmRule;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.WeeklyRhythmRuleRepository;
import com.calishealth.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Quan ly nhip tuan cho ke hoach tap (Content Manager).
 *
 * <p>Mot rule cho biet: mot bo (level, muc tieu, so buoi/tuan) thi cac buoi tap
 * rơi vao nhung thu trong tuan. Noi dung "tuan" (template) va "ngay trong tuan"
 * (rule) la hai phan tach biet: template tra loi WHAT, rule tra loi WHEN.</p>
 *
 * <p>Quy tac: chi co mot rule ACTIVE cho moi bo (level, muc tieu, so buoi/tuan) —
 * de member luon suy ra duoc mot ke hoach duy nhat. Rule moi bat buoc co dung so
 * buoi trong tuan: {@code bitCount(weekdayMask) == daysPerWeek}.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WeeklyRhythmRuleService {
    /** Muc tieu mac dinh khi rule khong khai bao. */
    public static final String DEFAULT_GOAL = "HEALTH";

    /** Hai muc tieu hop le, khop voi cau tra loi khao sat {@code GOAL_TYPE}. */
    private static final List<String> GOALS = List.of("HEALTH", "SKILLS");

    /**
     * Cac muc phut uoc tinh cho mot buoi tap — CUNG BOI voi Daily Training Plan Template
     * va cau hoi khao sat {@code TRAINING_MINUTES_PER_SESSION} ("How long is each
     * training session?"). 60 = "60 minutes or more".
     */
    public static final List<Integer> ESTIMATED_MINUTES = List.of(15, 30, 45, 60);

    /** Muc phut mac dinh khi rule khong khai bao (30 phut). */
    public static final int DEFAULT_ESTIMATED_MINUTES = 30;

    private final WeeklyRhythmRuleRepository rules;
    private final FitnessLevelRepository fitnessLevels;
    private final UserRepository users;

    @Transactional(readOnly = true)
    public List<WeeklyRhythmRuleResponse> findAll() {
        return rules.findAll().stream()
                .sorted(Comparator.comparing(WeeklyRhythmRule::getLevel)
                        .thenComparing(WeeklyRhythmRule::getGoal)
                        .thenComparingInt(WeeklyRhythmRule::getDaysPerWeek))
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public WeeklyRhythmRuleResponse findByCode(String code) {
        return toResponse(load(code));
    }

    @Transactional
    public WeeklyRhythmRuleResponse create(WeeklyRhythmRuleRequest request, String creatorEmail) {
        WeeklyRhythmRule rule = new WeeklyRhythmRule();
        rule.setCode("WR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
        rule.setCreatedBy(users.findByEmail(creatorEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Creator account not found")));
        apply(rule, request, true);
        return toResponse(rules.save(rule));
    }

    @Transactional
    public WeeklyRhythmRuleResponse update(String code, WeeklyRhythmRuleRequest request) {
        WeeklyRhythmRule rule = load(code);
        apply(rule, request, true);
        return toResponse(rules.saveAndFlush(rule));
    }

    @Transactional
    public WeeklyRhythmRuleResponse updateStatus(String code, WeeklyRhythmStatusRequest request) {
        WeeklyRhythmRule rule = load(code);
        if (request.active()) {
            assertLevelActive(rule.getLevel());
            assertNoOtherActive(rule, rule.getLevel(), rule.getGoal(), rule.getDaysPerWeek());
        }
        rule.setActive(request.active());
        return toResponse(rules.saveAndFlush(rule));
    }

    @Transactional
    public void delete(String code) {
        rules.delete(load(code));
    }

    private WeeklyRhythmRule load(String code) {
        return rules.findByCode(code)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Weekly rhythm rule not found"));
    }

    /** Kiem tra du lieu roi chep len rule. */
    private void apply(WeeklyRhythmRule rule, WeeklyRhythmRuleRequest request, boolean requireActiveLevel) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rule data is required");
        }
        String level = resolveLevelName(request.level());
        if (requireActiveLevel) {
            assertLevelActive(level);
        }
        String goal = resolveGoal(request.goal());
        int daysPerWeek = request.daysPerWeek() == null ? 3 : request.daysPerWeek();
        if (daysPerWeek < 1 || daysPerWeek > 7) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Days per week must be between 1 and 7");
        }
        int mask = request.weekdayMask() == null ? 0 : request.weekdayMask();
        if (WeeklyRhythm.hasInvalidBits(mask)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "weekdayMask contains bits outside Monday-Sunday");
        }
        int picked = WeeklyRhythm.dayCount(mask);
        if (picked != daysPerWeek) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The rule has " + picked + " training " + (picked == 1 ? "day" : "days")
                            + " but daysPerWeek is " + daysPerWeek
                            + ". Pick exactly " + daysPerWeek + " weekdays.");
        }
        int weeks = request.planDurationWeeks() == null ? 4 : request.planDurationWeeks();
        if (weeks < 1 || weeks > 52) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Plan duration must be between 1 and 52 weeks");
        }
        int minutes = resolveMinutes(request.minutesPerSession());
        boolean active = request.active() == null || request.active();
        if (active) {
            assertNoOtherActive(rule, level, goal, daysPerWeek);
        }

        rule.setLevel(level);
        rule.setGoal(goal);
        rule.setDaysPerWeek(daysPerWeek);
        rule.setWeekdayMask(mask);
        rule.setPlanDurationWeeks(weeks);
        rule.setMinutesPerSession(minutes);
        rule.setActive(active);
    }

    /**
     * So phut uoc tinh cho mot buoi tap: chi nhan cac muc co dinh 15 / 30 / 45 / 60
     * phut (60 = "60 minutes or more") — cung boi voi Daily Training Plan Template.
     */
    private int resolveMinutes(Integer minutes) {
        if (minutes == null) {
            return DEFAULT_ESTIMATED_MINUTES;
        }
        if (!ESTIMATED_MINUTES.contains(minutes)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Estimated minutes per session must be one of " + ESTIMATED_MINUTES);
        }
        return minutes;
    }

    /** Muc tieu: {@code HEALTH} hoac {@code SKILLS}; mac dinh {@code HEALTH}. */
    private String resolveGoal(String goal) {
        if (goal == null || goal.isBlank()) {
            return DEFAULT_GOAL;
        }
        String value = goal.trim().toUpperCase(Locale.ROOT);
        if (!GOALS.contains(value)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Goal must be either HEALTH or SKILLS");
        }
        return value;
    }

    /** Chi mot rule ACTIVE cho moi bo (level, muc tieu, so buoi/tuan). */
    private void assertNoOtherActive(WeeklyRhythmRule self, String level, String goal, int daysPerWeek) {
        boolean conflict = rules.findAll().stream().anyMatch(other ->
                other.isActive()
                        && !other.getCode().equals(self.getCode())
                        && other.getLevel().equalsIgnoreCase(level)
                        && other.getGoal().equalsIgnoreCase(goal)
                        && other.getDaysPerWeek() == daysPerWeek);
        if (conflict) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "An active rule already exists for " + level + " · " + goal + " · " + daysPerWeek
                            + " days/week. Set it inactive first or save this rule as Inactive");
        }
    }

    private String resolveLevelName(String level) {
        if (level == null || level.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid level");
        }
        return fitnessLevels.findByNameIgnoreCase(level.trim())
                .map(item -> item.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid level"));
    }

    private void assertLevelActive(String level) {
        boolean active = fitnessLevels.findByNameIgnoreCase(level)
                .map(item -> "ACTIVE".equalsIgnoreCase(item.getStatus()))
                .orElse(true);
        if (!active) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Level " + level + " is inactive. Activate it in Level & Benchmark Criteria first");
        }
    }

    private WeeklyRhythmRuleResponse toResponse(WeeklyRhythmRule rule) {
        return new WeeklyRhythmRuleResponse(
                rule.getId(),
                rule.getCode(),
                rule.getLevel(),
                rule.getGoal(),
                rule.getDaysPerWeek(),
                rule.getWeekdayMask(),
                WeeklyRhythm.weekdaysOf(rule.getWeekdayMask()),
                rule.getPlanDurationWeeks(),
                rule.getMinutesPerSession(),
                rule.isActive(),
                rule.getUpdatedAt(),
                rule.getCreatedBy() == null ? null : rule.getCreatedBy().getFullName());
    }
}
