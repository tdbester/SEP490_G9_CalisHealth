-- V94: Ha tang du lieu cho DEMO-BASED SCORING (chu thich so sanh voi video demo).
--
-- VAN DE
--   He thong hien tai cham diem bang RULE (nguong goc hard-code theo tung bai tap:
--   squat + push-up). Khi so luong bai tap lon len, quan ly rule khong khoi
--   duong -> khong the mo rong. Huong moi: video DEMO la nguon su that duy nhat,
--   he thong so sanh chuyen dong cua member voi chuyen dong cua demo.
--
--   De lam duoc dieu do, server can luu du lieu "quy dao" cua demo da phan tich:
--   - goc dai dien cua tung rep (de so sanh nhanh, theo khớp)
--   - frame tho cua tung rep (de so sanh bang DTW khi can do lech chi tiet)
--
-- GIAI PHAP
--   1) Bang `exercise_reference_reps`  : goc dai dien cua tung rep trong demo.
--   2) Bang `exercise_reference_frames`: frame tho cua tung rep (JSON 3D).
--   3) Cot tren `exercises`:
--        demo_score       - diem chat luong demo (0-100), NULL = chua phan tich
--        demo_analyzed_at - thoi diem phan tich xong
--        has_reference    - bai da duoc duyet dung chiem demo de cham diem chua
--   4) Bang `exercise_demo_reps` KHONG can — rep cua demo duoc tach ngay trong
--      2 bang tren (chi can `rep_index`).
--
--   `has_reference` la co "cong tac": chi khi Content Manager bam "Apply" thi
--   client moi chuyen sang cham theo demo. Mac dinh FALSE nen moi trien khai
--   deu khong doi hanh vi cu (an toan, co the rollback).
--
-- IDEMPOTENT
--   Dung `CREATE TABLE IF NOT EXISTS` + kiem tra `information_schema` truoc khi
--   ALTER -> chay lai nhieu lan khong doi gi.

-- ============================================================
-- 1) Bang goc dai dien cua tung rep trong demo
-- ============================================================
CREATE TABLE IF NOT EXISTS exercise_reference_reps (
    id            BIGINT        NOT NULL AUTO_INCREMENT,
    exercise_id   BIGINT        NOT NULL,
    /** Thu tu rep trong video demo (0-based). */
    rep_index     INT           NOT NULL,
    /** Khớp được đo: KNEE | HIP | ELBOW | SHOULDER | WRIST | ANKLE. */
    joint         VARCHAR(80)   NOT NULL,
    /** Góc tại vị trí giãn (median của các frame vùng trên cùng). */
    top_angle     DECIMAL(7,3)   DEFAULT NULL,
    /** Góc tại vị trí co (median của các frame vùng đáy). */
    bottom_angle  DECIMAL(7,3)   DEFAULT NULL,
    /** Góc trung bình trong cả rep. */
    avg_angle     DECIMAL(7,3)   DEFAULT NULL,
    /** Mốc thời gian trong video demo (ms). */
    start_ms      INT           NOT NULL,
    end_ms        INT           NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_err_exercise_rep_joint (exercise_id, rep_index, joint),
    KEY idx_err_exercise (exercise_id),
    CONSTRAINT fk_err_exercise FOREIGN KEY (exercise_id) REFERENCES exercises (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 2) Bang frame tho cua tung rep (dung cho DTW)
-- ============================================================
-- `landmarks_json` luu chuoi JSON: [[x,y,z] x N khap] — toa do 3D theo met,
-- da chuan hoa theo thai do than (xac dinh goc chay).
CREATE TABLE IF NOT EXISTS exercise_reference_frames (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    exercise_id     BIGINT       NOT NULL,
    rep_index       INT          NOT NULL,
    frame_index     INT          NOT NULL,
    landmarks_json  TEXT         NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_erf_exercise_rep_frame (exercise_id, rep_index, frame_index),
    KEY idx_erf_exercise (exercise_id),
    CONSTRAINT fk_erf_exercise FOREIGN KEY (exercise_id) REFERENCES exercises (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- 3) Trang thai pipeline + chat luong demo tren `exercises`
-- ============================================================
SET @has_demo_score := (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'exercises'
      AND COLUMN_NAME = 'demo_score'
);

SET @sql := IF(@has_demo_score > 0,
    'SELECT 1',
    'ALTER TABLE exercises ADD COLUMN demo_score DECIMAL(6,3) NULL COMMENT ''Diem chat luong demo (0-100), NULL = chua phan tich''');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_demo_analyzed_at := (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'exercises'
      AND COLUMN_NAME = 'demo_analyzed_at'
);

SET @sql := IF(@has_demo_analyzed_at > 0,
    'SELECT 1',
    'ALTER TABLE exercises ADD COLUMN demo_analyzed_at DATETIME(6) NULL COMMENT ''Thoi diem phan tich demo xong''');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_reference := (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'exercises'
      AND COLUMN_NAME = 'has_reference'
);

SET @sql := IF(@has_reference > 0,
    'SELECT 1',
    'ALTER TABLE exercises ADD COLUMN has_reference BOOLEAN NOT NULL DEFAULT FALSE COMMENT ''Da duyet dung demo de cham diem theo quy dao''');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ============================================================
-- 4) Ghi chu
-- ============================================================
-- `form_rules` giu nguyen. Vai tro moi: khai bao KHOP can theo doi + TRONG SO
-- (`weight`) + DUNG SAI (`tolerance`) — cac cot nguong goc (angle_threshold,
-- rom_depth, min_angle, max_angle) khong con dung de cham diem nhung van giu lai
-- de tuong thich voi client hien tai.
