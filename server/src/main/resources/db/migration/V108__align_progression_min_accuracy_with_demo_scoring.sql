-- V108: noi nguong `min_accuracy` cua cac quy tac tien trinh cho khop voi
-- thay doi cham diem moi (demo-based).
--
-- BOI CANH
--   He thong cham diem theo VIDEO DEMO (khong dung cong thuc/nguong hard-code):
--     diem_khop  = 100 * e^(-ln2 * lech_goc / 15 do)
--     diem_rep   = 0.8 * diem_goc + 0.2 * diem_DTW
--     DAT CHUAN  : diem_rep >= 60  (CLEAN_REP_SCORE)
--
--   Truoc day nguong cham con khac hoan toan:
--     DTW_REFERENCE_DISTANCE = 0.35 + dtwWeight = 0.4 + CLEAN_REP_SCORE = 85
--   -> diem rep toi da la 80 < 85 -> KHONG BAO GIO dat duoc -> accuracy 0%
--      o MOI buoi tap (bug da gap). Bay moi nang DTW_REFERENCE_DISTANCE len 1.2
--      va ha dtwWeight xuong 0.2, giu CLEAN_REP_SCORE = 60.
--
--   Ha ngay, mot nguoi tap BINH THUONG (lech 12-20 do) chi dat ~42% rep sach
--   -> khong duoc mo khoa rule nao co nguong 75/80/85/90 -> buoi tap "cong" ve
--   mat tien trinh. Voi nguong 70:
--     - nguoi tap tot         (100%) -> dat
--     - nguoi tap binh thuong (~42%) -> van chua dat, nhung nhom "kem" (18-26 do)
--       va "sai" (26-40 do) deu 0% -> van bi chan "tap sai van mo khoa cap do cao".
--
-- GIAI PHAP
--   Ha `min_accuracy` cua tat ca quy tac tien trinh dang ACTIVE xuong 70%.
--
--   TAI SAO KHONG GIU TIER 75/80/85/90 NUA:
--   Tier cua cay tien trinh da duoc phan biet bang LUONG TAP, khong phai bang
--   % clean:
--     REPS 3 x 12  / HOLD 3 x 30s   -> bui co ban
--     REPS 4 x 15  / HOLD 3 x 45s   -> bui trung gian
--     REPS 3 x 8   / HOLD 3 x 15s   -> bui ky thuat
--     REPS 3 x 5   / HOLD 3 x 10s   -> bui nang cao
--   % clean chi la "chat luong cua buoi tap do" — voi cham diem moi, mot nguoi
--   tap tot LUON dat 100% o moi cap do -> tier theo % clean khong con phan biet
--   giup ai -> giu no chi tao ra "dead-end" (khong bao gio dat duoc).
--
-- LUU Y
--   - Idempotent: chay lai nhieu lan khong doi gi.
--   - Chi UPDATE rule dang ACTIVE (rule INACTIVE la rule do CM sua tay ->
--     khong dung y sua).
--   - Giu nguyen `required_sets` / `required_reps` / `required_seconds` va
--     `measure_type` — do luong luong TAP moi la thu "nang do" thuc su.
--   - Khong tao rule moi, khong xoa rule nao.

-- 1) Nhom nguong 90% (bui ky thuat cao cap)
UPDATE progression_rules
SET min_accuracy = 70.000
WHERE status = 'ACTIVE'
  AND min_accuracy = 90.000;

-- 2) Nhom nguong 85% (bui trung gian)
UPDATE progression_rules
SET min_accuracy = 70.000
WHERE status = 'ACTIVE'
  AND min_accuracy = 85.000;

-- 3) Nhom nguong 80% (bui co ban)
UPDATE progression_rules
SET min_accuracy = 70.000
WHERE status = 'ACTIVE'
  AND min_accuracy = 80.000;

-- 4) Rule co nguong cao hon 90 (neu co) -> cung ha ve 70
UPDATE progression_rules
SET min_accuracy = 70.000
WHERE status = 'ACTIVE'
  AND min_accuracy > 90.000;

-- 5) Rule co nguong lạ (vd 75% seed o V23) -> cung ha ve 70
UPDATE progression_rules
SET min_accuracy = 70.000
WHERE status = 'ACTIVE'
  AND min_accuracy > 70.000;
