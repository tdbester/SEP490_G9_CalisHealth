-- V153: Đồng bộ nguồn dữ liệu kế hoạch tập sau khi thống nhất luồng profile/schedule.
--
-- 1) member_profiles.days_per_week, declared_days_per_week và effective_days_per_week
--    đang lệch ở nhiều tài khoản seed (profile 2 nhưng settings 3, profile 0 nhưng
--    settings 3...). Không có pending change thì số ĐANG ÁP DỤNG là số đúng cho cả
--    ba nơi. Có pending change thì profile giữ số vừa khai (declared), lịch tuần này
--    vẫn chạy effective cũ.
-- 2) minutes_per_session = 0 ở nhiều profile dù lịch đã gắn template 15/30/45/60 phút.
--    Lấy số phút từ template đang gắn trên lịch để survey/profile/suggestion cùng một mức.

UPDATE member_profile_plan_settings ps
JOIN member_profiles p ON p.id = ps.member_profile_id
JOIN users u ON u.id = p.user_id
SET p.days_per_week = CASE
        WHEN ps.effective_days_per_week > 0 THEN ps.effective_days_per_week
        WHEN p.days_per_week > 0 THEN p.days_per_week
        ELSE 3
    END
WHERE u.role = 'MEMBER'
  AND COALESCE(ps.pending_change, 0) = 0
  AND p.days_per_week <> CASE
        WHEN ps.effective_days_per_week > 0 THEN ps.effective_days_per_week
        WHEN p.days_per_week > 0 THEN p.days_per_week
        ELSE 3
      END;

UPDATE member_profile_plan_settings ps
JOIN member_profiles p ON p.id = ps.member_profile_id
JOIN users u ON u.id = p.user_id
SET ps.declared_days_per_week = p.days_per_week,
    ps.effective_days_per_week = p.days_per_week
WHERE u.role = 'MEMBER'
  AND COALESCE(ps.pending_change, 0) = 0
  AND (ps.declared_days_per_week <> p.days_per_week
       OR ps.effective_days_per_week <> p.days_per_week);

UPDATE member_profiles p
JOIN member_profile_plan_settings ps ON ps.member_profile_id = p.id
JOIN users u ON u.id = p.user_id
SET p.days_per_week = ps.declared_days_per_week
WHERE u.role = 'MEMBER'
  AND COALESCE(ps.pending_change, 0) = 1
  AND ps.declared_days_per_week > 0
  AND p.days_per_week <> ps.declared_days_per_week;

UPDATE member_profiles p
JOIN member_schedules s ON s.user_id = p.user_id
JOIN daily_plan_templates t ON t.id = s.template_id
JOIN users u ON u.id = p.user_id
SET p.minutes_per_session = t.estimated_minutes_per_session
WHERE u.role = 'MEMBER'
  AND COALESCE(p.minutes_per_session, 0) = 0
  AND t.estimated_minutes_per_session IN (15, 30, 45, 60);
