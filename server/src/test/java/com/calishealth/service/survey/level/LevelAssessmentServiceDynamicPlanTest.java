package com.calishealth.service.survey.level;

import com.calishealth.dtos.SurveyDtos.LevelAssessment;
import com.calishealth.dtos.SurveyDtos.LevelItem;
import com.calishealth.dtos.SurveyDtos.PlanResponse;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.User;
import com.calishealth.repository.MemberProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.JsonNodeFactory;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Test cho {@link LevelAssessmentService#dynamicPlan}: kế hoạch gợi ý dùng câu
 * trả lời khảo sát trước, thiếu thì lấy từ hồ sơ (luồng tốt) và xử lý dữ liệu
 * thiếu/sai (luồng lỗi).
 */
class LevelAssessmentServiceDynamicPlanTest {

    private MemberProfileRepository profiles;
    private RecommendedPlanService plans;
    private LevelAssessmentService service;

    private static final Long USER_ID = 3L;

    @BeforeEach
    void setUp() {
        profiles = mock(MemberProfileRepository.class);
        plans = mock(RecommendedPlanService.class);
        service = new LevelAssessmentService(
                mock(com.calishealth.repository.SurveyLevelResultRepository.class),
                mock(com.calishealth.repository.FitnessLevelRepository.class),
                profiles,
                mock(com.calishealth.service.SurveyService.class),
                mock(com.calishealth.service.LevelBenchmarkService.class),
                plans,
                mock(com.calishealth.service.MemberFitnessLevelService.class),
                mock(com.calishealth.service.survey.SurveyProfileSync.class),
                mock(com.calishealth.service.MemberPlanSettingsService.class));
    }

    private static LevelAssessment assessment(String levelName) {
        return new LevelAssessment("RULES", null, new LevelItem(1L, levelName, 1),
                List.of(), null, "", false, false, List.of(), null, null);
    }

    private static MemberProfile profile(int days, String goal, String equipment, int minutes) {
        MemberProfile profile = new MemberProfile();
        User user = new User();
        user.setId(USER_ID);
        profile.setUser(user);
        profile.setDaysPerWeek(days);
        profile.setGoals(goal);
        profile.setAvailableEquipment(equipment);
        profile.setMinutesPerSession(minutes);
        return profile;
    }

    private void stubPlan() {
        when(plans.build(anyString(), anyInt(), any(), anyList(), anyInt()))
                .thenReturn(new PlanResponse("Plan", "Desc", null, null, "", 4, 3, 30, List.of()));
    }

    // ------------------------------------------------------------ luồng tốt

    @Test
    @DisplayName("happy: cau tra loi khao sat duoc uu tien hon ho so")
    void answersOverrideProfile() {
        when(profiles.findByUser_Id(USER_ID)).thenReturn(Optional.of(profile(2, "HEALTH", "BARBELL", 30)));
        stubPlan();
        Map<String, JsonNode> answers = Map.of(
                "TRAINING_DAYS_PER_WEEK", JsonNodeFactory.instance.numberNode(5),
                "GOAL_TYPE", JsonNodeFactory.instance.textNode("skills"),
                "TRAINING_MINUTES_PER_SESSION", JsonNodeFactory.instance.textNode("MIN_60_PLUS"),
                "AVAILABLE_EQUIPMENT", JsonNodeFactory.instance.arrayNode()
                        .add(JsonNodeFactory.instance.textNode("PULL_UP_BAR")));

        service.dynamicPlan(USER_ID, assessment("Intermediate"), answers);

        verify(plans).build(eq("Intermediate"), eq(5), eq("SKILLS"),
                eq(List.of("PULL_UP_BAR")), eq(60));
    }

    @Test
    @DisplayName("happy: thieu cau tra loi -> lay tu ho so")
    void profileUsedWhenAnswersMissing() {
        when(profiles.findByUser_Id(USER_ID)).thenReturn(Optional.of(profile(4, "HEALTH", "BODYWEIGHT", 45)));
        stubPlan();

        service.dynamicPlan(USER_ID, assessment("Advanced"), Map.of());

        verify(plans).build(eq("Advanced"), eq(4), eq("HEALTH"),
                eq(com.calishealth.dtos.EquipmentCodes.parse("BODYWEIGHT")), eq(45));
    }

    @Test
    @DisplayName("happy: so buoi muon tap duoc uu tien hon so buoi dang tap")
    void desiredDaysBeatsCurrentDays() {
        when(profiles.findByUser_Id(USER_ID)).thenReturn(Optional.empty());
        stubPlan();
        Map<String, JsonNode> answers = Map.of(
                "TRAINING_DAYS_PER_WEEK", JsonNodeFactory.instance.numberNode(4),
                "CURRENT_TRAINING_DAYS_PER_WEEK", JsonNodeFactory.instance.numberNode(2));

        service.dynamicPlan(USER_ID, assessment("Beginner"), answers);

        verify(plans).build(eq("Beginner"), eq(4), any(), anyList(), anyInt());
    }

    // ------------------------------------------------------------ luồng lỗi

    @Test
    @DisplayName("error: assessment null -> null, khong goi plan")
    void nullAssessmentReturnsNull() {
        assertThat(service.dynamicPlan(USER_ID, null, Map.of())).isNull();
        verify(plans, never()).build(anyString(), anyInt(), any(), anyList(), anyInt());
    }

    @Test
    @DisplayName("error: level null -> null")
    void nullLevelReturnsNull() {
        assertThat(service.dynamicPlan(USER_ID, assessment(null), Map.of())).isNull();
    }

    @Test
    @DisplayName("error: khong co ho so va khong co cau tra loi -> mac dinh 0")
    void noProfileAndNoAnswersUsesDefaults() {
        when(profiles.findByUser_Id(USER_ID)).thenReturn(Optional.empty());
        stubPlan();

        service.dynamicPlan(USER_ID, assessment("Beginner"), null);

        verify(plans).build(eq("Beginner"), eq(0), eq((String) null), eq(List.of()), eq(0));
    }

    @Test
    @DisplayName("error: so buoi ngoai khoang 1-7 -> bo qua, dung ho so")
    void outOfRangeDaysIgnored() {
        when(profiles.findByUser_Id(USER_ID)).thenReturn(Optional.of(profile(3, "HEALTH", "", 30)));
        stubPlan();
        Map<String, JsonNode> answers = Map.of(
                "TRAINING_DAYS_PER_WEEK", JsonNodeFactory.instance.numberNode(12));

        service.dynamicPlan(USER_ID, assessment("Beginner"), answers);

        verify(plans).build(eq("Beginner"), eq(3), eq("HEALTH"), anyList(), eq(30));
    }

    @Test
    @DisplayName("error: minutes khong nam trong bo ma -> null -> dung ho so")
    void unknownMinutesOptionFallsBackToProfile() {
        when(profiles.findByUser_Id(USER_ID)).thenReturn(Optional.of(profile(3, "HEALTH", "", 30)));
        stubPlan();
        Map<String, JsonNode> answers = Map.of(
                "TRAINING_MINUTES_PER_SESSION", JsonNodeFactory.instance.textNode("MIN_999"));

        service.dynamicPlan(USER_ID, assessment("Beginner"), answers);

        verify(plans).build(eq("Beginner"), eq(3), eq("HEALTH"), anyList(), eq(30));
    }

    @Test
    @DisplayName("error: GOAL_TYPE la null node -> bo qua")
    void nullGoalNodeIgnored() {
        when(profiles.findByUser_Id(USER_ID)).thenReturn(Optional.of(profile(3, "HEALTH", "", 30)));
        stubPlan();
        Map<String, JsonNode> answers = Map.of(
                "GOAL_TYPE", JsonNodeFactory.instance.nullNode());

        service.dynamicPlan(USER_ID, assessment("Beginner"), answers);

        verify(plans).build(eq("Beginner"), eq(3), eq("HEALTH"), anyList(), eq(30));
    }

    @Test
    @DisplayName("error: GOAL_TYPE rong -> bo qua")
    void blankGoalIgnored() {
        when(profiles.findByUser_Id(USER_ID)).thenReturn(Optional.of(profile(3, "HEALTH", "", 30)));
        stubPlan();
        Map<String, JsonNode> answers = Map.of(
                "GOAL_TYPE", JsonNodeFactory.instance.textNode("   "));

        service.dynamicPlan(USER_ID, assessment("Beginner"), answers);

        verify(plans).build(eq("Beginner"), eq(3), eq("HEALTH"), anyList(), eq(30));
    }

    @Test
    @DisplayName("error: equipment khong phai array -> bo qua, dung ho so")
    void nonArrayEquipmentIgnored() {
        when(profiles.findByUser_Id(USER_ID)).thenReturn(Optional.of(profile(3, "HEALTH", "", 30)));
        stubPlan();
        Map<String, JsonNode> answers = Map.of(
                "AVAILABLE_EQUIPMENT", JsonNodeFactory.instance.textNode("BARBELL"));

        service.dynamicPlan(USER_ID, assessment("Beginner"), answers);

        verify(plans).build(eq("Beginner"), eq(3), eq("HEALTH"), anyList(), eq(30));
    }

    @Test
    @DisplayName("error: equipment array co phan tu khong phai chuoi -> bo qua phan tu do")
    void equipmentArraySkipsNonTextItems() {
        when(profiles.findByUser_Id(USER_ID)).thenReturn(Optional.empty());
        stubPlan();
        Map<String, JsonNode> answers = Map.of(
                "AVAILABLE_EQUIPMENT", JsonNodeFactory.instance.arrayNode()
                        .add(JsonNodeFactory.instance.textNode("MAT"))
                        .add(JsonNodeFactory.instance.numberNode(3)));

        service.dynamicPlan(USER_ID, assessment("Beginner"), answers);

        verify(plans).build(eq("Beginner"), eq(0), any(), eq(List.of("MAT")), anyInt());
    }
}
