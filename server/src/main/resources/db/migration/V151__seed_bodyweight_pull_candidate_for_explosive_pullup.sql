-- =====================================================================================
-- V151 - Bo sung ung vien thay the cho Explosive Pull-up
-- =====================================================================================
-- BOI CANH
--   Sau V108_1 .. V111, probe tren chinh code `EquipmentAdapterService` cho thay con
--   DUNG MOT bai gan co "can dung cu":
--
--     WO-TREE-PULL-INT-SKL  MISSING [EX_277]  (Explosive Pull-up / High Pull, PULL_UP_BAR)
--
--   Nguyen nhan: EX_277 chi co mot ung vien trong `equipment_substitutions`
--   (EX_301 One-arm Table Row, uu tien 10). Nhung trong cung buoi tap, EX_250
--   (Band-Assisted Pull-up) duoc xu ly TRUOC va cung tro vao EX_301, nen co che
--   `usedReplacements` chan EX_277 dung lai bai do -> roi ve Lop 1.
--
--   Day khong phai logic sai ma la THIEU DU LIEU: moi bai goc can it nhat mot ung
--   vien KHAC NHAU de mot buoi tap con nhieu bai cung nhom van thay duoc het.
--
-- GIAI PHAAP
--   Khai bao them EX_299 (Prone Y-T-W Raise) lam ung vien cho EX_277:
--     - da ton tai tu V108_1, la BODYWEIGHT_ONLY, cung nhom PULL;
--     - do kho Beginner -> khong kho hon bai goc (Advanced);
--     - khong nam trong buoi tap nay nen khong bi `usedReplacements` chan.
--
-- LUU Y
--   Idempotent: chay lai nhieu lan khong doi gi.
-- =====================================================================================

INSERT INTO equipment_substitutions
    (exercise_code, replacement_code, required_equipment, relation_type, priority, note, status)
SELECT 'EX_277', 'EX_299', 'PULL_UP_BAR', 'EQUIPMENT_VARIANT', 20,
       'Explosive Pull-up thay bang Prone Y-T-W Raise', 'ACTIVE'
WHERE NOT EXISTS (
    SELECT 1 FROM equipment_substitutions existing
    WHERE existing.exercise_code = 'EX_277'
      AND existing.replacement_code = 'EX_299'
);
