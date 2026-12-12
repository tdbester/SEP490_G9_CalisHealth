package com.calishealth.service;

import com.calishealth.models.Notification;
import com.calishealth.repository.NotificationRepository;
import org.springframework.stereotype.Service;

@Service
public class SystemNotificationService {
    private final NotificationRepository notifications;

    public SystemNotificationService(NotificationRepository notifications) {
        this.notifications = notifications;
    }

    public void notifyExerciseModeration(
            Long memberId,
            String exerciseName,
            boolean accepted,
            String rejectionReason
    ) {
        if (memberId == null) return;

        Notification notification = new Notification();
        notification.setUserId(memberId);
        notification.setTargetAudience("SPECIFIC_USER");
        notification.setTitle(accepted ? "Exercise submission approved" : "Exercise submission rejected");
        notification.setMessage(accepted
                ? "Your exercise submission \"" + exerciseName + "\" has been approved!"
                : "Your exercise submission \"" + exerciseName + "\" was rejected. Reason: " + rejectionReason.trim());
        // Bản tiếng Việt đi kèm ngay khi tạo: member đổi ngôn ngữ là thấy đúng,
        // không phải chờ CM dịch tay.
        notification.setTitleVi(accepted ? "Bài tập đã được duyệt" : "Bài tập bị từ chối");
        notification.setMessageVi(accepted
                ? "Bài tập \"" + exerciseName + "\" bạn gửi đã được duyệt!"
                : "Bài tập \"" + exerciseName + "\" bạn gửi đã bị từ chối. Lý do: " + rejectionReason.trim());
        notification.setType("ANNOUNCEMENT");
        notification.setStatus("PUBLISHED");
        notifications.save(notification);
    }

    public void notifyContentManagersPendingApproval(String exerciseTitle) {
        Notification notification = new Notification();
        notification.setTargetAudience("CONTENT_MANAGER");
        notification.setTitle("New exercise pending approval");
        notification.setMessage("Exercise \"" + exerciseTitle + "\" is waiting for moderation.");
        notification.setTitleVi("Bài tập mới chờ duyệt");
        notification.setMessageVi("Bài tập \"" + exerciseTitle + "\" đang chờ kiểm duyệt.");
        notification.setType("ANNOUNCEMENT");
        notification.setStatus("PUBLISHED");
        notifications.save(notification);
    }
}
