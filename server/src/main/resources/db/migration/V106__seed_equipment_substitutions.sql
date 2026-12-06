-- =====================================================================================
-- V106 — SEED quy tắc thay bài theo dụng cụ (Tier 3: Content Manager khai báo)
-- =====================================================================================
-- Content Manager khai báo: "bài X cần dụng cụ D thì bài Y thay thế được".
-- Đây là TẦNG CAO NHẤT trong cơ chế 3 tầng:
--
--   Tier 3 — Quy tắc của Content Manager (bảng này). Ưu tiên cao nhất.
--   Tier 2 — Tự động tìm bài thay thế trong cây progression (code).
--   Tier 1 — Giữ nguyên bài gốc, gắn badge "cần [dụng cụ]" (code).
--
-- `relation_type`:
--   EQUIPMENT_VARIANT — bài thay thế làm được với dụng cụ member đang có.
--   EQUIPMENT_ONLY    — không có bài thay thế nào; chỉ ghi nhận để đánh dấu.
--
-- `priority` nhỏ = được ưu tiên cao hơn khi một bài có nhiều quy tắc.
-- =====================================================================================

INSERT INTO equipment_substitutions
    (exercise_code, replacement_code, required_equipment, relation_type, priority, note, status)
VALUES
-- --- Xà kéo: thay bằng bài kéo chưa mở khoá / bài chưa tới được ---
('EX_275', 'EX_248', 'PULL_UP_BAR', 'EQUIPMENT_VARIANT', 10,
 'Strict Pull-up thay bang Scapular Pull-up (de do kho hon)', 'ACTIVE'),
('EX_275', 'EX_249', 'PULL_UP_BAR', 'EQUIPMENT_VARIANT', 20,
 'Strict Pull-up thay bang Australian Pull-up / Inverted Row', 'ACTIVE'),
('EX_276', 'EX_248', 'PULL_UP_BAR', 'EQUIPMENT_VARIANT', 10,
 'Archer Pull-up thay bang Scapular Pull-up', 'ACTIVE'),
('EX_277', 'EX_248', 'PULL_UP_BAR', 'EQUIPMENT_VARIANT', 10,
 'Explosive Pull-up thay bang Scapular Pull-up', 'ACTIVE'),
('EX_251', 'EX_248', 'PULL_UP_BAR', 'EQUIPMENT_VARIANT', 10,
 'Chin-up thay bang Scapular Pull-up', 'ACTIVE'),
('EX_279', 'EX_281', 'PULL_UP_BAR', 'EQUIPMENT_VARIANT', 10,
 'Tuck Front Lever thay bang Tuck Back Lever', 'ACTIVE'),
('EX_280', 'EX_279', 'PULL_UP_BAR', 'EQUIPMENT_VARIANT', 10,
 'Advanced Tuck Front Lever thay bang Tuck Front Lever', 'ACTIVE'),

-- --- Xà song song: thay bang bai khong can dung cu ---
('EX_283', 'EX_245', 'DIP_BARS', 'EQUIPMENT_VARIANT', 10,
 'Parallel Bar Dip thay bang Bench / Chair Dip', 'ACTIVE'),
('EX_283', 'EX_242', 'DIP_BARS', 'EQUIPMENT_VARIANT', 20,
 'Parallel Bar Dip thay bang Standard Push-up', 'ACTIVE'),
('EX_282', 'EX_245', 'DIP_BARS', 'EQUIPMENT_VARIANT', 10,
 'Parallel Bar Support Hold thay bang Bench / Chair Dip', 'ACTIVE'),
('EX_284', 'EX_242', 'DIP_BARS', 'EQUIPMENT_VARIANT', 10,
 'Planche Lean thay bang Standard Push-up', 'ACTIVE'),
('EX_286', 'EX_284', 'DIP_BARS', 'EQUIPMENT_VARIANT', 10,
 'Advanced Tuck Planche thay bang Planche Lean', 'ACTIVE'),
('EX_289', 'EX_263', 'DIP_BARS', 'EQUIPMENT_VARIANT', 10,
 'Tuck L-Sit thay bang Hollow Body Hold', 'ACTIVE'),
('EX_290', 'EX_263', 'DIP_BARS', 'EQUIPMENT_VARIANT', 10,
 'L-Sit Hold thay bang Hollow Body Hold', 'ACTIVE'),
('EX_285', 'EX_242', 'DIP_BARS', 'EQUIPMENT_VARIANT', 10,
 'Frog Stand thay bang Standard Push-up', 'ACTIVE'),

-- --- Dây kháng lực ---
('EX_250', 'EX_248', 'RESISTANCE_BAND', 'EQUIPMENT_VARIANT', 10,
 'Band-Assisted Pull-up thay bang Scapular Pull-up', 'ACTIVE'),

-- --- Băng ghế / bàn ---
('EX_269', 'EX_242', 'BENCH', 'EQUIPMENT_VARIANT', 10,
 'Decline Push-up thay bang Standard Push-up', 'ACTIVE'),
('EX_240', 'EX_241', 'BENCH', 'EQUIPMENT_VARIANT', 10,
 'Incline Push-up thay bang Knee Push-up', 'ACTIVE'),
('EX_245', 'EX_241', 'BENCH', 'EQUIPMENT_VARIANT', 10,
 'Bench / Chair Dip thay bang Knee Push-up', 'ACTIVE');
