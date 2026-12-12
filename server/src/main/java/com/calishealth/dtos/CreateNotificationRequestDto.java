package com.calishealth.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateNotificationRequestDto(
        @NotBlank(message = "Title is required")
        @Size(max = 255, message = "Title must not exceed 255 characters")
        String title,

        @NotBlank(message = "Message is required")
        String message,

        @NotBlank(message = "Type is required")
        @Pattern(regexp = "ANNOUNCEMENT|UPDATE", message = "Type must be ANNOUNCEMENT or UPDATE")
        String type,

        @NotBlank(message = "Status is required")
        @Pattern(regexp = "PUBLISHED", message = "Status must be PUBLISHED")
        String status,

        @Pattern(
                regexp = "MEMBER|ALL_MEMBERS|CONTENT_MANAGER|SYSTEM_WIDE|ALL_USERS|GLOBAL",
                message = "Audience must be MEMBER, CONTENT_MANAGER, or SYSTEM_WIDE"
        )
        String targetAudience,

        /**
         * Bản tiếng Việt (tuỳ chọn). CM/Admin nhập tay như nội dung bài tập;
         * bỏ trống thì member đọc bản tiếng Anh.
         */
        @Size(max = 255, message = "Title must not exceed 255 characters")
        String titleVi,

        String messageVi
) {
    public CreateNotificationRequestDto(String title, String message, String type, String status) {
        this(title, message, type, status, null, null, null);
    }

    /** Giữ tương thích cho chỗ gọi cũ có truyền `targetAudience` nhưng chưa có bản dịch. */
    public CreateNotificationRequestDto(
            String title, String message, String type, String status, String targetAudience) {
        this(title, message, type, status, targetAudience, null, null);
    }
}
