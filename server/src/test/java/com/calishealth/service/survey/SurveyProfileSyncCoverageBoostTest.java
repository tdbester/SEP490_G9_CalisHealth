package com.calishealth.service.survey;

import com.calishealth.dtos.EquipmentCodes;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.User;
import com.calishealth.repository.AssessmentOptionRepository;
import com.calishealth.repository.AssessmentQuestionRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberTrackingRepository;
import com.calishealth.service.MemberFitnessLevelService;
import com.calishealth.service.MemberPlanSettingsService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Coverage boost for the minutes, equipment, days-per-week and first-measurement paths of {@link SurveyProfileSync}. */
class SurveyProfileSyncCoverageBoostTest {
    private MemberProfileRepository profiles;
    private MemberTrackingRepository tracking;
    private AssessmentOptionRepository options;
    private AssessmentQuestionRepository questions;
    private MemberPlanSettingsService planSettings;
    private SurveyProfileSync sync;
    private User user;
    private MemberProfile profile;

    @BeforeEach
    void setUp() {
        profiles = mock(MemberProfileRepository.class);
        tracking = mock(MemberTrackingRepository.class);
        options = mock(AssessmentOptionRepository.class);
        questions = mock(AssessmentQuestionRepository.class);
        planSettings = mock(MemberPlanSettingsService.class);
        sync = new SurveyProfileSync(profiles, tracking, options, questions,
                mock(MemberFitnessLevelService.class), planSettings);
        user = new User();
        user.setId(44L);
        user.setEmail("survey.member@example.test");
        profile = new MemberProfile();
        profile.setId(44L);
        profile.setUser(user);
        lenient().when(profiles.findByUser_Id(44L)).thenReturn(Optional.of(profile));
        lenient().when(profiles.save(any(MemberProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(questions.findByQuestionCodeIn(any())).thenReturn(java.util.List.of());
        lenient().when(options.findByQuestionIdInOrderBySortOrderAsc(any())).thenReturn(java.util.List.of());
    }

    private static JsonNode text(String value) {
        return com.calishealth.service.survey.SurveyFixtures.json("\"" + value + "\"");
    }

    private static JsonNode array(String raw) {
        return com.calishealth.service.survey.SurveyFixtures.json(raw);
    }

    @Test
    @DisplayName("apply: null user returns empty without touching repositories")
    void applyWithNullUserReturnsEmpty() {
        assertThat(sync.apply(null, Map.of(), null)).isEmpty();
        verify(profiles, never()).save(any());
    }

    @Test
    @DisplayName("apply: empty answers save profile without recording a measurement")
    void applyWithEmptyAnswersSkipsOptionLookup() {
        assertThat(sync.apply(user, Map.of(), null)).contains(profile);
        verify(questions, never()).findByQuestionCodeIn(any());
        verify(tracking, never()).saveBodyMetric(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("apply: MIN_45 option sets 45 minutes, unknown option leaves minutes unchanged")
    void applyStoresAndIgnoresMinutesPerSession() {
        assertThat(sync.apply(user, Map.of("TRAINING_MINUTES_PER_SESSION", text("MIN_45")), null))
                .contains(profile);
        assertThat(profile.getMinutesPerSession()).isEqualTo(45);
        profile.setMinutesPerSession(30);

        sync.apply(user, Map.of("TRAINING_MINUTES_PER_SESSION", text("UNKNOWN")), null);
        assertThat(profile.getMinutesPerSession()).isEqualTo(30);
        sync.apply(user, Map.of("TRAINING_MINUTES_PER_SESSION", array("45")), null);
        assertThat(profile.getMinutesPerSession()).isEqualTo(30);
    }

    @Test
    @DisplayName("apply: equipment option codes are normalised to JSON, non-string entries ignored")
    void applyStoresAvailableEquipment() {
        sync.apply(user, Map.of("AVAILABLE_EQUIPMENT",
                array("[\"PULL_UP_BAR\",\"DUMBBELLS\",123]")), null);

        assertThat(profile.getAvailableEquipment())
                .contains("PULL_UP_BAR", "DUMBBELLS");
        assertThat(EquipmentCodes.parse(profile.getAvailableEquipment()))
                .containsExactlyInAnyOrder("PULL_UP_BAR", "DUMBBELLS");
    }

    @Test
    @DisplayName("apply: non-array equipment answer and empty array are ignored")
    void applyIgnoresNonStringEquipmentAnswer() {
        profile.setAvailableEquipment("[\"BODYWEIGHT_ONLY\"]");
        sync.apply(user, Map.of("AVAILABLE_EQUIPMENT", text("12345")), null);
        assertThat(EquipmentCodes.parse(profile.getAvailableEquipment()))
                .containsExactly("BODYWEIGHT_ONLY");
        sync.apply(user, Map.of("AVAILABLE_EQUIPMENT", array("[123,456]")), null);
        assertThat(EquipmentCodes.parse(profile.getAvailableEquipment()))
                .containsExactly("BODYWEIGHT_ONLY");
    }

    @Test
    @DisplayName("apply: days per week applies plan settings, invalid values are ignored")
    void applyDaysPerWeekAndPlanSettings() {
        sync.apply(user, Map.of("HOW_MANY_DAYS_PER_WEEK_DO_YOU_WANT_TO_TRAIN_WITH_CALISHE", array("4")), null);
        assertThat(profile.getDaysPerWeek()).isEqualTo(4);
        verify(planSettings).applySurveyDaysPerWeek(profile, 4);

        sync.apply(user, Map.of("HOW_MANY_DAYS_PER_WEEK_DO_YOU_WANT_TO_TRAIN_WITH_CALISHE", array("9")), null);
        assertThat(profile.getDaysPerWeek()).isEqualTo(4);
        verify(planSettings, times(1)).applySurveyDaysPerWeek(any(), anyInt());
    }

    @Test
    @DisplayName("apply: weight and height record the first body metric only when it differs")
    void applyRecordsInitialBodyMetrics() {
        Map<String, JsonNode> answers = Map.of(
                "WEIGHT", array("68"),
                "HEIGHT", array("175"));
        when(tracking.hasMetric(44L, new BigDecimal("68"), new BigDecimal("175"))).thenReturn(false);

        sync.apply(user, answers, null);

        assertThat(profile.getWeight()).isEqualByComparingTo("68");
        assertThat(profile.getHeight()).isEqualByComparingTo("175");
        verify(tracking).saveBodyMetric(44L, new BigDecimal("68"), new BigDecimal("175"),
                com.calishealth.service.MemberTrackingService.calculateBmi(new BigDecimal("68"), new BigDecimal("175")),
                "Initial measurement from onboarding survey");
    }

    @Test
    @DisplayName("apply: duplicate most recent body metric is not saved twice")
    void applySkipsDuplicateBodyMetric() {
        when(tracking.hasMetric(any(), any(), any())).thenReturn(true);

        sync.apply(user, Map.of("WEIGHT", array("68"), "HEIGHT", array("175")), null);

        verify(tracking, never()).saveBodyMetric(any(), any(), any(), any(), any());
    }
}
