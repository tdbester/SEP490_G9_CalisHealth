package com.calishealth.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.time.LocalDate;

/**
 * Kiểm tra by-chứng cứ tập luyện thực tế của member trong `workout_sessions`.
 *
 * <p>Bảng `member_schedule_entries` chỉ lưu lịch xếp + trạng thái do API status
 * ghi, còn mỗi lần member hoàn thành bài tập thì `ProgressionRuleService` chèn
 * một dòng `COMPLETED` vào `workout_sessions`. Đây là nguồn sự thật để khoá
 * buổi tập hôm nay sau khi member đã tập xong, chống việc quay lại /schedule
 * xoá lịch rồi add lại để tập lại.</p>
 */
@Repository
@RequiredArgsConstructor
public class TodayTrainingRepository {
    private final JdbcTemplate jdbc;

    /** Member có ít nhất một buổi COMPLETED trong ngày {@code date} không? */
    public boolean hasCompletedSessionOn(Long profileId, LocalDate date) {
        if (profileId == null || date == null) return false;
        Integer count = jdbc.queryForObject(
                """
                SELECT COUNT(*)
                FROM workout_sessions
                WHERE member_profile_id = ?
                  AND status = 'COMPLETED'
                  AND session_date = ?
                """,
                Integer.class,
                profileId,
                Date.valueOf(date));
        return count != null && count > 0;
    }
}
