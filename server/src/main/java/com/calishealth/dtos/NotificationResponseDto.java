package com.calishealth.dtos;

import java.time.LocalDateTime;

public record NotificationResponseDto(
        Long id,
        String title,
        String message,
        String type,
        String status,
        String targetAudience,
        Long userId,
        LocalDateTime createdAt,
        /** Bản tiếng Việt do CM/Admin nhập; null = chưa dịch (client rơi về tiếng Anh). */
        String titleVi,
        String messageVi
) {
    public NotificationResponseDto(
            Long id,
            String title,
            String message,
            String type,
            String status,
            LocalDateTime createdAt
    ) {
        this(id, title, message, type, status, "ALL_MEMBERS", null, createdAt, null, null);
    }

    /** Giữ tương thích cho chỗ gọi cũ có `targetAudience` nhưng chưa có bản dịch. */
    public NotificationResponseDto(
            Long id,
            String title,
            String message,
            String type,
            String status,
            String targetAudience,
            LocalDateTime createdAt
    ) {
        this(id, title, message, type, status, targetAudience, null, createdAt, null, null);
    }

    /** Như trên nhưng có cả `userId` (thông báo gửi cho một member cụ thể). */
    public NotificationResponseDto(
            Long id,
            String title,
            String message,
            String type,
            String status,
            String targetAudience,
            Long userId,
            LocalDateTime createdAt
    ) {
        this(id, title, message, type, status, targetAudience, userId, createdAt, null, null);
    }
}
