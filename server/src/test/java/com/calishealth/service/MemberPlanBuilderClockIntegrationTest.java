package com.calishealth.service;

import com.calishealth.models.DailyPlanTemplate;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.MemberSchedule;
import com.calishealth.models.MemberScheduleEntry;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.models.WorkoutEntry;
import com.calishealth.repository.DailyPlanTemplateRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberScheduleRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiem chung clock Viet Nam tien vao MemberPlanBuilderService (6815d47).
 *
 * <p>Gio UTC 18:00 Chu Nhat tuong ung 01:00 Thu Hai theo Asia/Ho_Chi_Minh.
 * Voi clock co dinh nay, buildForNextWeek phai hieu la "hom nay la Thu Hai"
 * va tao lich bat dau ngay hom nay, khong do sang tuan sau nhu khi dung UTC.</p>
 */
@SpringBootTest(classes = {
        com.calishealth.CalisHealthApplication.class,
        MemberPlanBuilderClockIntegrationTest.FixedClockConfig.class
})
class MemberPlanBuilderClockIntegrationTest {

    /** 2026-12-28 01:00 Asia/Ho_Chi_Minh = 2026-12-27 18:00 UTC (Chu Nhat theo UTC). */
    static final Instant MONDAY_VN = LocalDate.of(2026, 12, 28).atStartOfDay(ZoneOffset.UTC).minusHours(6).toInstant();
    static final LocalDate MONDAY = LocalDate.of(2026, 12, 28);

    @TestConfiguration
    static class FixedClockConfig {
        @Bean
        @Primary
        Clock fixedClock() {
            return Clock.fixed(MONDAY_VN, WeeklyRhythm.ZONE);
        }
    }

    @Autowired
    private Clock clock;

    @Autowired
    private MemberPlanBuilderService builder;

    @Autowired
    private UserRepository users;

    @Autowired
    private MemberProfileRepository profiles;

    @Autowired
    private MemberScheduleRepository schedules;

    @Autowired
    private FitnessLevelRepository fitnessLevels;

    @Autowired
    private DailyPlanTemplateRepository templates;

    @Autowired
    private TransactionTemplate transactionTemplate;

    private User user;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        user = new User();
        user.setEmail("it-clock-" + suffix + "@calishealth.test");
        user.setPassword("Test@123");
        user.setFullName("Clock Integration Test");
        user.setRole(UserRole.MEMBER);
        user.setEnabled(true);
        user = users.save(user);

        FitnessLevel beginner = fitnessLevels.findByNameIgnoreCase("Beginner").orElseThrow();
        MemberProfile profile = new MemberProfile();
        profile.setUser(user);
        profile.setFitnessLevel(beginner);
        profile.setDaysPerWeek(3);
        profile.setMinutesPerSession(30);
        profile.setGoals("HEALTH");
        profile.setAvailableEquipment("BODYWEIGHT_ONLY");
        profiles.save(profile);
    }

    @AfterEach
    void tearDown() {
        schedules.findByUserIdOrderByPlanMonthDesc(user.getId()).forEach(schedules::delete);
        profiles.findByUserId(user.getId()).ifPresent(profiles::delete);
        users.delete(user);
    }

    @Test
    @DisplayName("Clock bean la fixed clock va WeeklyRhythm.today(clock) tra ve Thu Hai theo gio VN")
    void clockBeanIsInjectableAndVietnamMonday() {
        assertThat(clock.instant()).isEqualTo(MONDAY_VN);
        assertThat(WeeklyRhythm.today(clock)).isEqualTo(MONDAY);
        assertThat(WeeklyRhythm.isMonday(WeeklyRhythm.today(clock))).isTrue();
    }

    @Test
    @DisplayName("Thu Hai theo gio VN: buildForNextWeek tao lich ngay trong tuan hien tai, khong day sang tuan sau")
    void buildForNextWeekUsesCurrentVietnamWeekOnMonday() {
        transactionTemplate.executeWithoutResult(status -> {
            MemberProfile profile = profiles.findByUserId(user.getId()).orElseThrow();
            assertThat(builder.pickTemplate(profile)).as("Can co template Beginner de test co y nghia").isNotNull();

            boolean built = builder.buildForNextWeek(profile);

            assertThat(built).isTrue();
            List<MemberSchedule> allSchedules = schedules.findByUserIdOrderByPlanMonthDesc(user.getId());
            assertThat(allSchedules).isNotEmpty();
            List<MemberScheduleEntry> entries = allSchedules.stream()
                    .flatMap(s -> s.getEntries().stream())
                    .filter(e -> "SYSTEM".equalsIgnoreCase(e.getSource()))
                    .toList();
            assertThat(entries).isNotEmpty();
            assertThat(entries)
                    .allSatisfy(entry -> assertThat(entry.getScheduleDate())
                            .as("Thu Hai VN: khong duoc tao lich vao tuan sau")
                            .isBefore(MONDAY.plusWeeks(1)));
        });
    }

    @Test
    @DisplayName("Xoa cac PENDING system entry o tuan sau khi build lai lich (khong xoa MANUAL)")
    void staleFutureSystemEntriesAreRemoved() {
        transactionTemplate.executeWithoutResult(status -> {
            MemberProfile profile = profiles.findByUserId(user.getId()).orElseThrow();
            DailyPlanTemplate template = builder.pickTemplate(profile);
            assertThat(template).isNotNull();

            WorkoutEntry templateWorkout = template.getDays().get(0).getWorkout();

        MemberSchedule future = new MemberSchedule();
            future.setUser(user);
        future.setPlanMonth(MONDAY.plusWeeks(2).withDayOfMonth(1));
        future.setTemplate(template);
        future.setCreatedAt(LocalDate.of(2026, 12, 1).atStartOfDay());
        future.setUpdatedAt(LocalDate.of(2026, 12, 1).atStartOfDay());

        MemberScheduleEntry pendingSystem = new MemberScheduleEntry();
        pendingSystem.setSchedule(future);
        pendingSystem.setScheduleDate(MONDAY.plusWeeks(2));
        pendingSystem.setWorkout(templateWorkout);
        pendingSystem.setSource("SYSTEM");
        pendingSystem.setStatus("PENDING");
        pendingSystem.setOrderInDay(0);

        MemberScheduleEntry manual = new MemberScheduleEntry();
        manual.setSchedule(future);
        manual.setScheduleDate(MONDAY.plusWeeks(2).plusDays(1));
        manual.setWorkout(templateWorkout);
        manual.setSource("MANUAL");
        manual.setStatus("PENDING");
        manual.setOrderInDay(0);

            future.getEntries().add(pendingSystem);
            future.getEntries().add(manual);
            schedules.save(future);

            builder.buildForNextWeek(profile);

            MemberSchedule reloaded = schedules.findById(future.getId()).orElseThrow();
            assertThat(reloaded.getEntries())
                    .filteredOn(entry -> entry.getScheduleDate().equals(MONDAY.plusWeeks(2)))
                    .extracting(MemberScheduleEntry::getSource)
                    .doesNotContain("SYSTEM");
            assertThat(reloaded.getEntries())
                    .extracting(MemberScheduleEntry::getSource)
                    .contains("MANUAL");
        });
    }
}
