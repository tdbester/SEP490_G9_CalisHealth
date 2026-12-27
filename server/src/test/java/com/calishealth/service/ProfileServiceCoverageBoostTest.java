package com.calishealth.service;

import com.calishealth.dtos.ProfileDtos.UpdateProfileRequest;
import com.calishealth.models.FitnessLevel;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.repository.AssessmentAnswerRepository;
import com.calishealth.repository.FitnessLevelRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.UserActivityRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Coverage boost for the validation, equipment-change and gender-normalisation branches of {@link ProfileService}. */
class ProfileServiceCoverageBoostTest {
    private static final String EMAIL = "member@example.test";

    private MemberProfileRepository memberProfiles;
    private UserRepository users;
    private FitnessLevelRepository fitnessLevels;
    private MemberFitnessLevelService fitnessLevelsService;
    private MemberPlanBuilderService planBuilder;
    private MemberPlanSettingsService planSettings;
    private ProfileService service;
    private User member;
    private MemberProfile profile;
    private FitnessLevel beginner;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        memberProfiles = mock(MemberProfileRepository.class);
        fitnessLevels = mock(FitnessLevelRepository.class);
        fitnessLevelsService = mock(MemberFitnessLevelService.class);
        planBuilder = mock(MemberPlanBuilderService.class);
        planSettings = mock(MemberPlanSettingsService.class);
        service = new ProfileService(users, memberProfiles, fitnessLevels,
                mock(AssessmentAnswerRepository.class), mock(ProfileAvatarStorageService.class),
                mock(MediaRegistryService.class), mock(PasswordEncoder.class),
                mock(UserActivityRepository.class), fitnessLevelsService, planBuilder, planSettings);
        member = new User();
        member.setId(5L);
        member.setEmail(EMAIL);
        member.setRole(UserRole.MEMBER);
        beginner = new FitnessLevel();
        beginner.setId(99L);
        beginner.setName("Beginner");
        beginner.setStatus("ACTIVE");
        profile = new MemberProfile();
        profile.setId(55L);
        profile.setUser(member);
        profile.setMinutesPerSession(45);
        profile.setFitnessLevel(beginner);
        profile.setGoals("HEALTH");
        profile.setDaysPerWeek(3);
        lenient().when(users.findByEmail(EMAIL)).thenReturn(Optional.of(member));
        lenient().when(memberProfiles.findByUser_Id(5L)).thenReturn(Optional.of(profile));
        lenient().when(memberProfiles.save(any(MemberProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(fitnessLevels.findByNameIgnoreCase("Beginner")).thenReturn(Optional.of(beginner));
    }

    private static UpdateProfileRequest updateRequest(String gender, LocalDate dob, String level,
                                                     Integer minutes, List<String> equipment) {
        return new UpdateProfileRequest(null, null, gender, dob, false, null, level,
                null, minutes, null, equipment);
    }

    @Test
    @DisplayName("update: 'Unknown' fitness level is rejected")
    void updateRejectsUnknownFitnessLevel() {
        assertThatThrownBy(() -> service.update(EMAIL, updateRequest(
                "Male", LocalDate.of(1995, 5, 10), "Unknown", 30, null)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Unknown");
    }

    @Test
    @DisplayName("update: invalid minutes per session is rejected")
    void updateRejectsTooFewMinutes() {
        assertThatThrownBy(() -> service.update(EMAIL, updateRequest(
                "Male", LocalDate.of(1995, 5, 10), null, 25, null)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Minutes per session");
    }

    @Test
    @DisplayName("update: equipment change and fitness level trigger a plan rebuild")
    void updateDetectsEquipmentChangeAndRebuildsPlan() {
        profile.setAvailableEquipment("[\"BODYWEIGHT_ONLY\"]");

        var response = service.update(EMAIL, updateRequest(
                "Male", LocalDate.of(1995, 5, 10), "Beginner", 45,
                List.of("DUMBBELLS", "PULL_UP_BAR")));

        assertThat(response).isNotNull();
        assertThat(response.gender()).isEqualTo("Male");
        verify(fitnessLevelsService).changeLevel(profile, beginner);
        verify(planBuilder).buildFromProfile(EMAIL, true);
    }

    @Test
    @DisplayName("update: unchanged equipment does not flag equipmentChanged")
    void updateWithUnchangedCriteriaDoesNotReconcile() {
        profile.setAvailableEquipment("[\"DUMBBELLS\"]");

        service.update(EMAIL, updateRequest(null, null, "Beginner", 45, List.of("dumbbells")));

        verify(planBuilder, org.mockito.Mockito.never()).buildFromProfile(anyString(), org.mockito.ArgumentMatchers.anyBoolean());
    }

    @Test
    @DisplayName("update: plan builder runtime failure does not fail profile update")
    void updateToleratesPlanBuilderFailure() {
        when(planBuilder.buildFromProfile(anyString(), org.mockito.ArgumentMatchers.anyBoolean()))
                .thenThrow(new IllegalStateException("builder crashed"));

        assertThat(service.update(EMAIL, updateRequest(
                "Male", LocalDate.of(1995, 5, 10), "Beginner", 45, List.of("DUMBBELLS")))).isNotNull();
    }

    @Test
    @DisplayName("update: future date of birth is rejected")
    void updateRejectsFutureDateOfBirth() {
        assertThatThrownBy(() -> service.update(EMAIL, updateRequest(
                "Male", LocalDate.of(2030, 1, 1), null, 30, null)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("past");
    }

    @Test
    @DisplayName("normaliseGender: survey MALE/FEMALE/OTHER codes map to labels, legacy text falls back")
    void normaliseGenderFromSurveyCodes() {
        assertThat(ProfileService.normaliseGender("MALE")).isEqualTo("Male");
        assertThat(ProfileService.normaliseGender("FEMALE")).isEqualTo("Female");
        assertThat(ProfileService.normaliseGender("OTHER")).isEqualTo("Other");
        assertThat(ProfileService.normaliseGender("Prefer not to say")).isEqualTo("Prefer not to say");
        assertThat(ProfileService.normaliseGender("   ")).isNull();
    }
}
