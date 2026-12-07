-- =====================================================================================
-- V115 - XOA TEMPLATE DAILY TRAINING PLAN CU (DP-TREE-*)
--
-- Muc tieu
--   V113 da tao bo template moi theo 4 muc phut uoc tinh co dinh
--   (15 / 30 / 45 / 60 phut) cho moi cap do x muc tieu x so buoi/tuan:
--       DP-{BEG|INT|ADV}-{HLT|SKL}-{1..7}D-{15|30|45|60}P
--   -> 3 cap do x 2 muc tieu x 7 so buoi x 4 muc phut = 168 template ACTIVE.
--
--   Cac template CU (DP-TREE-*) chi co 1 muc phut (30) va da bi chuyen sang
--   INACTIVE o V113. Bay gio chung la du thua -> xoa sach.
--
--   INVARIANT sau migration:
--   - Moi bo (cap do, muc tieu, so buoi/tuan, so phut) chi co MOT template ACTIVE.
--   - Khong con template legacy nao (khong con ma DP-TREE-*).
--
-- Idempotent: chay lai nhieu lan khong doi gi.
-- =====================================================================================

-- 1. Xoa cac dong "con" thuoc ve template legacy.
--    (Cac dong 'template_id' NULL / tro toi template khac deu an toan.)
DELETE d
FROM daily_plan_template_days d
JOIN daily_plan_templates t ON t.id = d.template_id
WHERE t.code LIKE 'DP-TREE-%';

-- 2. Xoa cac dong tham chieu lich tap cua member (khong duoc dung sau khi xoa template).
DELETE s
FROM member_schedules s
JOIN daily_plan_templates t ON t.id = s.template_id
WHERE t.code LIKE 'DP-TREE-%';

-- 3. Xoa chinh cac template legacy.
DELETE FROM daily_plan_templates WHERE code LIKE 'DP-TREE-%';

-- 4. INVARIANT: moi bo (cap do, muc tieu, so buoi/tuan, so phut) chi co MOT template ACTIVE.
--    Neu co trung, chi giu lai template moi nhat (id lon nhat).
UPDATE daily_plan_templates t
JOIN daily_plan_templates dup
  ON dup.level = t.level
  AND dup.goal = t.goal
  AND dup.days_per_week = t.days_per_week
  AND dup.estimated_minutes_per_session = t.estimated_minutes_per_session
  AND dup.id > t.id
SET t.active = FALSE, t.updated_at = CURRENT_TIMESTAMP(6)
WHERE t.active = TRUE;
