-- =====================================================================================
-- V108 - CHUAN HOA SO PHUT NHIP TUAN VE 4 MUC CO DINH
--
-- Muc tieu
--   "Estimated minutes per session" cua Weekly Rhythm Rule bay gio chi nhan 4 muc
--   co dinh, giong het Daily Training Plan Template va cau hoi khao sat
--   TRAINING_MINUTES_PER_SESSION ("How long is each training session?"):
--       15 | 30 | 45 | 60 phut (60 = "60 minutes or more").
--
--   V107 seed 42 rule voi cac gia tri tu do (20 / 25 / 35 / 40 phut). Migration nay
--   chuan hoa chung ve 4 muc tren.
--
-- Quy tac chuan hoa (theo so buoi/tuan)
--   1 buoi  : 60 phut   - buoi duy nhat trong tuan, gop nhieu nhom bai tap.
--   2 buoi  : 45 phut   - moi buoi vua phuc tap.
--   3 buoi  : 45 phut   - 3 buoi la nhip chuan, van giu thoi luong 45 phut.
--   4 buoi  : 30 phut   - them buoi thi rut gon moi buoi.
--   5 buoi  : 30 phut
--   6 buoi  : 30 phut
--   7 buoi  : 15 phut   - 7 buoi/tuan thi moi buoi phai ngan.
--
-- Idempotent: chay lai nhieu lan khong doi gi.
-- =====================================================================================

UPDATE weekly_rhythm_rules
SET minutes_per_session = CASE days_per_week
        WHEN 1 THEN 60
        WHEN 2 THEN 45
        WHEN 3 THEN 45
        WHEN 4 THEN 30
        WHEN 5 THEN 30
        WHEN 6 THEN 30
        WHEN 7 THEN 15
        ELSE 30
    END,
    updated_at = CURRENT_TIMESTAMP(6)
WHERE minutes_per_session NOT IN (15, 30, 45, 60);

-- INVARIANT: moi rule phai dung mot trong 4 muc co dinh.
-- (Kiem tra bang lenh SELECT duoi day neu can bao cao nhanh.)
