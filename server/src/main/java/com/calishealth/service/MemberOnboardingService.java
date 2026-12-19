package com.calishealth.service;

import com.calishealth.models.SurveySession;
import com.calishealth.repository.SurveySessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Trạng thái onboarding của member: đã hoàn thành khảo sát hay đã bỏ qua.
 *
 * <p>Đây là nguồn duy nhất cho câu hỏi "member có được dùng lịch tập / kế hoạch
 * hằng ngày / bảng xếp hạng không". Member bỏ qua khảo sát thì chưa có trình độ
 * ({@code level = null}), nên không thể xếp lịch hay chấm điểm thi đua; các nơi
 * khác nhau phải dùng cùng một định nghĩa để không chỗ chặn chỗ cho qua.</p>
 *
 * <p>Phiên gần nhất quyết định: member bỏ qua rồi làm lại và hoàn thành thì
 * được tính là đã hoàn thành.</p>
 */
@Service
@RequiredArgsConstructor
public class MemberOnboardingService {
    /** Mã khảo sát onboarding. */
    public static final String ONBOARDING_SURVEY_CODE = "CALISHEALTH_ONBOARDING";

    private final SurveySessionRepository sessions;

    /** Phiên onboarding gần nhất (mọi trạng thái), rỗng khi member chưa từng làm. */
    @Transactional(readOnly = true)
    public Optional<SurveySession> latestOnboardingSession(Long userId) {
        if (userId == null) {
            return Optional.empty();
        }
        List<SurveySession> all = sessions.findByUserAndSurveyCode(userId, ONBOARDING_SURVEY_CODE);
        return all.stream().max(Comparator
                .comparing(SurveySession::getStartedAt, Comparator.nullsFirst(Comparator.naturalOrder()))
                .thenComparing(SurveySession::getId, Comparator.nullsFirst(Comparator.naturalOrder())));
    }

    /** Member đã từng hoàn thành onboarding (có ít nhất một phiên COMPLETED). */
    @Transactional(readOnly = true)
    public boolean hasCompletedSurvey(Long userId) {
        if (userId == null) {
            return false;
        }
        return sessions.findByUserAndSurveyCode(userId, ONBOARDING_SURVEY_CODE).stream()
                .anyMatch(session -> session.getStatus() == SurveySession.Status.COMPLETED);
    }

    /**
     * Member đã bỏ qua onboarding và CHƯA từng hoàn thành (phiên gần nhất SKIPPED).
     *
     * <p>Khi đó member không có trình độ ("Unknown"), không được xếp lịch, không
     * có kế hoạch hằng ngày và không được ghi điểm bảng xếp hạng. Member đã hoàn
     * thành một lần rồi bỏ qua lần làm lại thì giữ kế hoạch cũ, không bị chặn.</p>
     */
    @Transactional(readOnly = true)
    public boolean hasSkippedSurvey(Long userId) {
        if (hasCompletedSurvey(userId)) {
            return false;
        }
        return latestOnboardingSession(userId)
                .map(session -> session.getStatus() == SurveySession.Status.SKIPPED)
                .orElse(false);
    }
}
