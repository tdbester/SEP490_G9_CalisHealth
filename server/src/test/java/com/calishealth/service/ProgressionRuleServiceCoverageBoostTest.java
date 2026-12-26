package com.calishealth.service;

import com.calishealth.dtos.ProgressionRuleDtos.SetResultInput;
import com.calishealth.dtos.ProgressionRuleDtos.SubmitExerciseResultRequest;
import com.calishealth.models.Exercise;
import com.calishealth.models.MemberProfile;
import com.calishealth.models.SessionExerciseResult;
import com.calishealth.models.User;
import com.calishealth.models.UserRole;
import com.calishealth.repository.ExerciseRepository;
import com.calishealth.repository.MemberProfileRepository;
import com.calishealth.repository.MemberSkillProgressRepository;
import com.calishealth.repository.ProgressionRuleRepository;
import com.calishealth.repository.SessionExerciseResultRepository;
import com.calishealth.repository.SessionSetResultRepository;
import com.calishealth.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.PreparedStatementCreator;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

/** Coverage boost for {@link ProgressionRuleService}: 7-arg insertSession overload and plannedRate. */
@ExtendWith(MockitoExtension.class)
class ProgressionRuleServiceCoverageBoostTest {
    @Mock private ProgressionRuleRepository rules;
    @Mock private ExerciseRepository exercises;
    @Mock private MemberSkillProgressRepository skillProgress;
    @Mock private MemberProfileRepository memberProfiles;
    @Mock private UserRepository users;
    @Mock private SessionExerciseResultRepository exerciseResults;
    @Mock private SessionSetResultRepository setResults;
    @Mock private ApplicationEventPublisher events;
    @Mock private JdbcTemplate jdbc;
    @Mock private ExerciseUnlockService unlockService;
    @InjectMocks private ProgressionRuleService service;

    @Test
    @DisplayName("submitResult without source uses the 7-arg insertSession overload and records plannedRate")
    void submitResultUsesSevenArgInsertSessionAndPlannedRate() {
        Exercise pushUp = new Exercise();
        pushUp.setId(2L);
        pushUp.setCode("PUSH_UP");
        pushUp.setName("Push-up");
        pushUp.setCategory("REPS");
        pushUp.setSource("SYSTEM");
        pushUp.setActive(true);
        User member = new User();
        member.setId(7L);
        member.setEmail("member@example.test");
        member.setRole(UserRole.MEMBER);
        MemberProfile profile = new MemberProfile();
        profile.setId(3L);
        profile.setUser(member);
        when(exercises.findByCode("PUSH_UP")).thenReturn(Optional.of(pushUp));
        when(users.findByEmail("member@example.test")).thenReturn(Optional.of(member));
        when(memberProfiles.findByUserId(7L)).thenReturn(Optional.of(profile));
        lenient().when(unlockService.isLocked(anyLong(), anyLong())).thenReturn(false);
        lenient().when(exerciseResults.save(any())).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(setResults.save(any())).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(skillProgress.save(any())).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(skillProgress.findByMemberProfile_IdAndExercise_Id(anyLong(), anyLong()))
                .thenReturn(Optional.empty());
        lenient().when(rules.findAllByPrerequisiteExercise_IdAndStatus(anyLong(), anyString()))
                .thenReturn(List.of());
        doAnswer(inv -> {
            KeyHolder holder = inv.getArgument(1);
            holder.getKeyList().add(Map.of("ID", 501L));
            return 1;
        }).when(jdbc).update(any(PreparedStatementCreator.class), any(KeyHolder.class));

        SubmitExerciseResultRequest request = new SubmitExerciseResultRequest(
                "PUSH_UP",
                List.of(new SetResultInput(1, 10, 8, 0, 0, BigDecimal.valueOf(80), 30, 0),
                        new SetResultInput(2, 10, 10, 0, 0, BigDecimal.valueOf(95), 30, 0)),
                null,
                2, 10, null, 0, BigDecimal.valueOf(90));
        var response = service.submitResult("member@example.test", request);

        assertThat(response.sessionId()).isEqualTo(501L);
        assertThat(response.cleanRate()).isEqualByComparingTo("90.000");
        assertThat(response.plannedAccuracy()).isEqualByComparingTo("90.000");
        org.mockito.ArgumentCaptor<SessionExerciseResult> captor =
                org.mockito.ArgumentCaptor.forClass(SessionExerciseResult.class);
        org.mockito.Mockito.verify(exerciseResults).save(captor.capture());
        assertThat(captor.getValue().getPlannedAccuracy()).isEqualByComparingTo("90.000");
    }

    @Test
    @DisplayName("plannedRate: HOLD uses cleanSeconds and falls back to actual set count when plannedSets missing")
    void plannedRateForHoldUsesCleanSecondsAndSetCountFallback() {
        SubmitExerciseResultRequest request = new SubmitExerciseResultRequest(
                "PLANK",
                List.of(new SetResultInput(null, 0, 0, 30, 25, null, 30, null),
                        new SetResultInput(null, 0, 0, 30, 30, null, 30, null)),
                "LIBRARY",
                null, null, 30, null, null);

        assertThat(ProgressionRuleService.plannedRate(ProgressionRuleService.MEASURE_HOLD, request))
                .isEqualByComparingTo("91.667");
    }

    @Test
    @DisplayName("plannedRate: duplicate set numbers keep the latest attempt and ignore out-of-range sets")
    void plannedRateKeepsLatestSetPerNumber() {
        SubmitExerciseResultRequest request = new SubmitExerciseResultRequest(
                "PUSH_UP",
                List.of(new SetResultInput(1, 10, 6, 0, 0, null, 0, null),
                        new SetResultInput(1, 10, 10, 0, 0, null, 0, null),
                        new SetResultInput(9, 10, 10, 0, 0, null, 0, null)),
                "LIBRARY",
                2, 10, null, null, null);

        assertThat(ProgressionRuleService.plannedRate("REPS", request))
                .isEqualByComparingTo("50.000");
    }
}
