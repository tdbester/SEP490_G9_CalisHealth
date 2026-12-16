package com.calishealth.dtos;

/**
 * Số lượng bài member đã gửi theo từng trạng thái.
 *
 * @param pendingCount  bài đang chờ Content Manager duyệt
 * @param rejectedCount bài bị từ chối, member có thể sửa và gửi lại
 * @param acceptedCount bài đã được duyệt
 * @param draftCount    bài member đã lưu nháp nhưng chưa gửi duyệt
 */
public record SubmissionCountsDTO(
        long pendingCount,
        long rejectedCount,
        long acceptedCount,
        long draftCount
) {

    /** Constructor tương thích ngược cho call-site chưa quan tâm số bản nháp. */
    public SubmissionCountsDTO(long pendingCount, long rejectedCount, long acceptedCount) {
        this(pendingCount, rejectedCount, acceptedCount, 0);
    }
}
