-- V96: Xoa TOAN BO bai tap hien co tren he thong (khong loai tru bai nao)
-- va bo du lieu form_rules gan voi chung.
--
-- BOI CANH
--   He thong chuyen sang cham diem 100% theo video demo, khong con dung rule
--   nguong (form_rules). Cac bai tap hien co la du lieu thu nghiem. Thanh vien se
--   dua bai tap + video demo that vao sau khi code duoc merge.
--
-- GIAI PHAP
--   1) Soft delete moi bai tap: moderation_status = 'DELETED', active = 0.
--      Khong xoa dong `exercises` vi `session_exercise_results` tham chieu toi
--      bang nay voi FK RESTRICT. Nho vay lich su tap cua member van con.
--   2) Xoa cac bang phu thuoc vao bai tap (cascade thu cong).
--   3) Luu tru cac workout khong con bai tap nao.
--
-- LUU Y
--   - `session_exercise_results` / `session_set_results` KHONG bi xoa.
--   - `form_rule_presets` la bo mau cho member, khong gan voi bai tap cu the:
--     giu nguyen.
--   - Chay lai nhieu lan khong doi gi (cac lenh deu idempotent).

-- ============================================================
-- 1) Soft delete toan bo bai tap
-- ============================================================
UPDATE exercises
SET moderation_status = 'DELETED',
    active = 0,
    has_reference = 0,
    share_with_community = 0;

-- ============================================================
-- 2) Don du lieu phu thuoc
-- ============================================================
DELETE FROM exercise_reference_frames;
DELETE FROM exercise_reference_reps;
DELETE FROM form_rules;
DELETE FROM progression_rules;
DELETE FROM exercise_muscle_groups;
DELETE FROM benchmark_criteria;
DELETE FROM exercise_physiology_profiles;
DELETE FROM workout_plan_items;
DELETE FROM workout_exercises;

-- ============================================================
-- 3) Luu tru workout khong con bai tap nao
-- ============================================================
UPDATE workout_entries we
SET we.template_status = 'ARCHIVED'
WHERE NOT EXISTS (
    SELECT 1
    FROM workout_exercises wx
    WHERE wx.workout_id = we.id
);
