-- V93: Luu diem tu the theo tung set (phuc vu "lam lai set").
--
-- VAN DE
--   `session_set_results` chi luu so dem (reps / giay) — khong luu diem tu
--   the cua tung set. Client vay can chay lai mot set thi:
--     - diem tinh chung cua bai phai lay lan tap CUOI CUNG,
--     - nhung server khong co du lieu de bien set do co tot khong.
--   Client chi "ghi de" bang cach gui lai toan bo danh sach set, nen server
--   can mot truong `set_number` de biet set nao thuoc lan tap moi.
--
-- GIAI PHAP
--   1) Them cot `form_score DECIMAL(5,2)` vao `session_set_results`:
--      diem tu the cua set (0-100), NULL khi client khong gui.
--   2) Them cot `form_score DECIMAL(5,2)` vao `session_exercise_results`:
--      diem tu the TRUNG BINH cua cac set (diem cua bai).
--
--   Client gui kem `setNumber` trong `SetResultInput`; server dung no de gan
--   `session_set_results.set_number` (truong nay da co san) -> khi member tap
--   lai set N, set cung so thu tu bi ghi de, diem lay lan tap cuoi cung.
--
-- IDEMPOTENT
--   Migration nay chi them cot -> chay lai nhieu lan khong doi gi (dung
--   `information_schema` de kiem tra truoc khi ALTER).

-- ============================================================
-- 1) session_set_results.form_score
-- ============================================================
SET @has_set_form_score := (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'session_set_results'
      AND COLUMN_NAME = 'form_score'
);

SET @sql := IF(@has_set_form_score > 0,
    'SELECT 1',
    'ALTER TABLE session_set_results ADD COLUMN form_score DECIMAL(5,2) NULL COMMENT ''Diem tu the cua set (0-100)''');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ============================================================
-- 2) session_exercise_results.form_score
-- ============================================================
SET @has_ex_form_score := (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'session_exercise_results'
      AND COLUMN_NAME = 'form_score'
);

SET @sql := IF(@has_ex_form_score > 0,
    'SELECT 1',
    'ALTER TABLE session_exercise_results ADD COLUMN form_score DECIMAL(5,2) NULL COMMENT ''Diem tu the trung binh cua bai (0-100)''');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
