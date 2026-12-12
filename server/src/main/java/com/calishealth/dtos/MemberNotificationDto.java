package com.calishealth.dtos;

import java.time.LocalDateTime;

public record MemberNotificationDto(
        Long id,
        String title,
        String message,
        String type,
        String targetAudience,
        String status,
        LocalDateTime createdAt,
        boolean read,
        /** Bản tiếng Việt do CM/Admin nhập; null = chưa dịch (client rơi về tiếng Anh). */
        String titleVi,
        String messageVi
) {
    /** Giữ tương thích cho chỗ gọi cũ chưa có bản dịch. */
    public MemberNotificationDto(
            Long id,
            String title,
            String message,
            String type,
            String targetAudience,
            String status,
            LocalDateTime createdAt,
            boolean read
    ) {
        this(id, title, message, type, targetAudience, status, createdAt, read, null, null);
    }
}
