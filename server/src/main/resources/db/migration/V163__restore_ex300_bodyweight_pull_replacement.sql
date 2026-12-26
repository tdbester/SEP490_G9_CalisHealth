-- =====================================================================================
-- V163 — Khôi phục bài thay thế BODYWEIGHT cho Scapular Pull-up (EX_248)
-- =====================================================================================
-- Triệu chứng: member chỉ có BODYWEIGHT_ONLY vẫn thấy bài EX_248
-- (Scapular Pull-up, PULL_UP_BAR) trong các buổi WO-TREE-PULL-BEG-HLT/SKL kèm
-- cờ "cần dụng cụ", dù V108.1 đã khai ánh xạ EX_248 -> EX_300.
--
-- Nguyên nhân gốc (đã kiểm chứng trên DB): EX_300 (Prone Scapular
-- Retraction) bị tắt ngoài migration (active = 0, moderation_status =
-- INACTIVE lúc 2026-12-24), nên EquipmentAdapterService bỏ qua ứng viên
-- duy nhất trong equipment_substitutions và rơi về Lớp 1 (giữ bài gốc).
--
-- Khắc phục triệt để:
--   1) Kích hoạt lại EX_300 (bài SYSTEM lõi của nhánh PULL bodyweight).
--   2) Thêm đường dự phòng EX_248 -> EX_299 (priority 20): nếu sau này có
--      ai tắt EX_300, adapter tự chuyển sang EX_299 thay vì giữ bài gốc.
-- Mọi lệnh đều idempotent.
-- =====================================================================================

UPDATE exercises
SET active = 1,
    moderation_status = 'ACTIVE',
    updated_at = NOW(6)
WHERE code = 'EX_300'
  AND source = 'SYSTEM';

INSERT INTO equipment_substitutions
    (exercise_code, replacement_code, required_equipment, relation_type, priority, note, status)
SELECT 'EX_248', 'EX_299', 'PULL_UP_BAR', 'EQUIPMENT_VARIANT', 20,
       'Scapular Pull-up thay bang Prone Y-T-W Raise (du phong khi EX_300 bi tat)',
       'ACTIVE'
WHERE NOT EXISTS (
    SELECT 1 FROM equipment_substitutions existing
    WHERE existing.exercise_code = 'EX_248'
      AND existing.replacement_code = 'EX_299'
      AND existing.relation_type = 'EQUIPMENT_VARIANT'
);
