-- V92: Loai bo rule trung khop (duplicate joint) + gan UNIQUE (exercise_id, joint).
--
-- VAN DE
--   `form_rules` cho phep nhieu dong cung mot khop cho cung mot bai tap
--   (chi co khoa idx_form_rules_exercise tren exercise_id). Client doc rule bang
--   `findRule(rules, "ELBOW")` -> tra ve dong DAU TIEN khop -> neu DB co 2 dong
--   ELBOW voi nguong khac nhau, ket qua cham form khong ton dinh: thoi diem
--   server tra rule A, thoi diem client nhan rule B.
--
--   Nguyen nhan goc: `replaceFormRules` xoa het rule cu roi INSERT lai, nhung
--   du lieu seed cu (V35/V87/V91) chen bang `NOT EXISTS` -> neu bai co 2 rule
--   cung khop thi se ton tai 2 dong. Thuc te DB hien tai: EX_17 (Diamond push-up)
--   co 2 dong ELBOW (id 16 va 17) voi thong so giong het nhau.
--
-- GIAI PHAP
--   1) Giu lai 1 dong duy nhat cho moi (exercise_id, joint).
--      Uu tien dong moi nhat (id lon nhat) -> phong khi CM vua sua rule,
--      dong moi nhat la ban dang hieu luc.
--   2) Them ràng buoc `UNIQUE KEY uk_form_rules_exercise_joint (exercise_id, joint)`
--      de DB tu chan moi lan ghi trung.
--
-- TUONG THICH
--   - Client/server ghi rule qua `replaceFormRules` (xoa het roi insert) nen
--     khong gay vi pham rang buoc moi.
--   - Migration idempotent: chay lai nhieu lan khong doi gi.
--   - Moi rule cho bai HOLD/REPS deu viet hoa chu hoa san (V87/V91 ghi 'HIP',
--     'KNEE', 'ELBOW') -> so sanh case-insensitive de an toan.

-- ============================================================
-- 1) XOA cac dong trung (exercise_id, joint)
-- ============================================================
-- Giu dong co `id` LON NHAT (moi nhat) cho moi cap (exercise_id, joint).
DELETE fr
FROM form_rules fr
JOIN (
    SELECT exercise_id, UPPER(TRIM(joint)) AS joint_key, MAX(id) AS keep_id
    FROM form_rules
    GROUP BY exercise_id, UPPER(TRIM(joint))
) keep
  ON keep.exercise_id = fr.exercise_id
 AND keep.joint_key = UPPER(TRIM(fr.joint))
WHERE fr.id <> keep.keep_id;

-- ============================================================
-- 2) GAN RANG BUOC UNIQUE (exercise_id, joint)
-- ============================================================
-- `joint` trong DB la VARCHAR(80) collation utf8mb4_0900_ai_ci -> so sanh
-- khong phan biet hoa/thuong, dung chung voi kiem tra server (UPPER + TRIM).
SET @has_uk := (
    SELECT COUNT(*)
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'form_rules'
      AND INDEX_NAME = 'uk_form_rules_exercise_joint'
);

SET @sql := IF(@has_uk > 0,
    'ALTER TABLE form_rules DROP INDEX uk_form_rules_exercise_joint',
    'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE form_rules
    ADD CONSTRAINT uk_form_rules_exercise_joint UNIQUE (exercise_id, joint);
