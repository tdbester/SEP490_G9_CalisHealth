-- V150: Làm mới custom workout của tài khoản demo member.
-- Xóa các custom workout cũ của demo.member@calishealth.com rồi tạo lại 5 buổi tập
-- ghép từ bài tập hệ thống (SYSTEM) và bài tập cá nhân (CUSTOM) của chính tài khoản này.
-- Guard bằng code / NOT EXISTS nên chạy lại là no-op với phần insert.

SET @member_id := (SELECT id FROM users WHERE email = 'demo.member@calishealth.com');

-- ----------------------------------------------------------------
-- 1) Gỡ các tham chiếu tới workout cũ (FK không cascade ở các bảng này)
-- ----------------------------------------------------------------
DELETE FROM member_schedule_entries
WHERE workout_id IN (SELECT id FROM workout_entries WHERE created_by = @member_id);

DELETE FROM daily_plan_template_days
WHERE workout_id IN (SELECT id FROM workout_entries WHERE created_by = @member_id);

-- Lịch sử tập vẫn giữ session, chỉ bỏ liên kết tới workout đã xóa.
UPDATE workout_sessions
SET workout_id = NULL
WHERE workout_id IN (SELECT id FROM workout_entries WHERE created_by = @member_id);

-- workout_exercises / workout_plan_items có ON DELETE CASCADE.
DELETE FROM workout_entries WHERE created_by = @member_id;

-- ----------------------------------------------------------------
-- 2) Tạo 5 custom workout mới
-- ----------------------------------------------------------------
INSERT INTO workout_entries
    (code, name, name_vi, description, description_vi, type, level, source,
     moderation_status, template_status, is_shared_with_community, days_per_week,
     day_sequence, total_sets, estimated_duration, created_by, created_at, updated_at)
SELECT s.code, s.name, s.name_vi, s.description, s.description_vi, s.type, s.level, 'CUSTOM',
       'ACTIVE', 'PUBLISHED', 0, 3, s.day_sequence, s.total_sets, s.estimated_duration,
       @member_id, NOW(6), NOW(6)
FROM (
    SELECT 'DMW_PUSH_BASE' AS code, 'Demo Push Foundation' AS name,
           'Nền tảng đẩy cơ bản' AS name_vi,
           'Beginner pressing session mixing system push-up variations with a personal Hindu push-up finisher.' AS description,
           'Buổi tập đẩy cơ bản cho người mới: chống đẩy hệ thống kết hợp bài Hindu push-up cá nhân.' AS description_vi,
           'HEALTH' AS type, 'Beginner' AS level, 1 AS day_sequence, 9 AS total_sets, 18 AS estimated_duration
    UNION ALL SELECT 'DMW_PULL_CORE', 'Demo Pull & Core',
           'Kéo xà & cơ lõi', 'Hanging and pulling work combined with core holds and leg raises.',
           'Bài treo xà, kéo và cơ lõi kết hợp plank và nâng chân.',
           'HEALTH', 'Beginner', 2, 8, 16
    UNION ALL SELECT 'DMW_LOWER_BODY', 'Demo Lower Body Strength',
           'Sức mạnh thân dưới', 'Squat, lunge and glute work with a personal shrimp squat set.',
           'Squat, lunge và mông kết hợp shrimp squat cá nhân.',
           'HEALTH', 'Intermediate', 3, 10, 20
    UNION ALL SELECT 'DMW_SKILL_FLOW', 'Demo Skill Flow',
           'Chuỗi kỹ năng', 'Skill-focused session with a pull-up skill, support hold and a candle pose finisher.',
           'Buổi luyện kỹ năng: kéo xà, giữ xà kép và kết thúc bằng candle pose.',
           'SKILL', 'Intermediate', 1, 8, 18
    UNION ALL SELECT 'DMW_MOBILITY_RESET', 'Demo Mobility Reset',
           'Thư giãn & linh hoạt', 'Low-intensity reset: dead hang, reverse nordic and Shiko mobility.',
           'Buổi nhẹ nhàng: dead hang, reverse nordic và Shiko.',
           'HEALTH', 'Beginner', 2, 7, 14
) s
WHERE NOT EXISTS (SELECT 1 FROM workout_entries w WHERE w.code = s.code);

-- ----------------------------------------------------------------
-- 3) Bài tập trong từng workout (display_order 0-based)
--    Bài HOLD dùng duration_seconds; bài REPS dùng reps.
-- ----------------------------------------------------------------
INSERT INTO workout_exercises
    (workout_id, exercise_id, display_order, sets, reps, duration_seconds, rest_seconds)
SELECT w.id, e.id, v.display_order, v.sets, v.reps, v.duration_seconds, v.rest_seconds
FROM (
              SELECT 'DMW_PUSH_BASE' AS workout_code, 'EX_239' AS exercise_code, 0 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 45 AS rest_seconds
    UNION ALL SELECT 'DMW_PUSH_BASE', 'EX_242', 1, 3, 10, NULL, 60
    UNION ALL SELECT 'DMW_PUSH_BASE', 'MEM_051', 2, 3, 8, NULL, 60

    UNION ALL SELECT 'DMW_PULL_CORE', 'EX_247', 0, 3, NULL, 30, 45
    UNION ALL SELECT 'DMW_PULL_CORE', 'EX_275', 1, 3, 5, NULL, 90
    UNION ALL SELECT 'DMW_PULL_CORE', 'EX_260', 2, 3, NULL, 30, 45

    UNION ALL SELECT 'DMW_LOWER_BODY', 'EX_254', 0, 4, 15, NULL, 60
    UNION ALL SELECT 'DMW_LOWER_BODY', 'EX_256', 1, 3, 12, NULL, 60
    UNION ALL SELECT 'DMW_LOWER_BODY', 'EX_258', 2, 3, 15, NULL, 45
    UNION ALL SELECT 'DMW_LOWER_BODY', 'MEM_059', 3, 3, 8, NULL, 75

    UNION ALL SELECT 'DMW_SKILL_FLOW', 'EX_275', 0, 4, 6, NULL, 90
    UNION ALL SELECT 'DMW_SKILL_FLOW', 'EX_282', 1, 3, NULL, 30, 60
    UNION ALL SELECT 'DMW_SKILL_FLOW', 'MEM_067', 2, 3, NULL, 30, 45

    UNION ALL SELECT 'DMW_MOBILITY_RESET', 'EX_247', 0, 2, NULL, 45, 45
    UNION ALL SELECT 'DMW_MOBILITY_RESET', 'MEM_058', 1, 3, 10, NULL, 60
    UNION ALL SELECT 'DMW_MOBILITY_RESET', 'MEM_062', 2, 3, 12, NULL, 45
) v
JOIN workout_entries w ON w.code = v.workout_code
JOIN exercises e ON e.code = v.exercise_code
WHERE NOT EXISTS (
    SELECT 1 FROM workout_exercises existing
    WHERE existing.workout_id = w.id AND existing.display_order = v.display_order
);
