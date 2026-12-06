-- ============================================================================
-- V105 — Gán dụng cụ THẬT cho từng bài tập hệ thống
-- ============================================================================
-- Bảng `exercises` được seed với `equipment = 'BODYWEIGHT_ONLY'` cho toàn bộ
-- bài tập. Điều đó làm cơ chế "điều chỉnh kế hoạch theo dụng cụ" không bao giờ
-- kích hoạt: member không có xà kéo nhưng vẫn thấy Pull-up trong kế hoạch
-- như thể không cần dụng cụ.
--
-- Migration này gán đúng dụng cụ theo thực tế tập luyện:
--   - Bài treo/leo trên xà kéo   -> PULL_UP_BAR
--   - Bài trên xà song song      -> DIP_BARS
--   - Bài hỗ trợ bằng băng       -> RESISTANCE_BAND
--   - Bài cần băng ghế/bàn       -> BENCH
--   - Bài front lever đặt sàn    -> BODYWEIGHT_ONLY (bodylever)
--
-- Bài tập trên sàn/tường giữ nguyên 'BODYWEIGHT_ONLY'.
--
-- Lưu ý: chỉ UPDATE mã bài đang có trong bảng `exercises` — an toàn khi chạy
-- trên DB đã có dữ liệu thật, và tự động bỏ qua mã bài không tồn tại.
-- ============================================================================

-- 1) XÀ KÉO: mọi bài treo/leo trên xà.
UPDATE exercises SET equipment = 'PULL_UP_BAR' WHERE code IN (
    'EX_247',  -- Dead Hang
    'EX_248',  -- Scapular Pull-up
    'EX_249',  -- Australian Pull-up / Inverted Row
    'EX_251',  -- Chin-up (Supinated Grip)
    'EX_275',  -- Strict Pull-up
    'EX_276',  -- Archer Pull-up
    'EX_277',  -- Explosive Pull-up / High Pull
    'EX_278',  -- Muscle-up Transition
    'EX_287',  -- Hanging Knee Raise
    'EX_288'   -- Hanging Leg Raise
);

-- 2) DÂY KHÁNG LỰC: bài hỗ trợ bằng băng.
UPDATE exercises SET equipment = 'RESISTANCE_BAND' WHERE code IN (
    'EX_250'   -- Band-Assisted Pull-up
);

-- 3) XÀ SONG SONG (dip bars / parallettes): chống, dip, planche, L-sit.
UPDATE exercises SET equipment = 'DIP_BARS' WHERE code IN (
    'EX_282',  -- Parallel Bar Support Hold
    'EX_283',  -- Parallel Bar Dip
    'EX_284',  -- Planche Lean
    'EX_285',  -- Frog Stand
    'EX_286',  -- Advanced Tuck Planche Hold
    'EX_289',  -- Tuck L-Sit Hold
    'EX_290'   -- L-Sit Hold
);

-- 4) BĂNG GHẾ / BÀN chắc chắn: dip trên ghế, incline push-up, decline push-up.
UPDATE exercises SET equipment = 'BENCH' WHERE code IN (
    'EX_245',  -- Bench / Chair Dip
    'EX_240',  -- Incline Push-up
    'EX_269'   -- Decline Push-up
);

-- 5) FRONT LEVER: bài bodylever đặt sàn -> không cần dụng cụ mua.
--    (giữ 'BODYWEIGHT_ONLY' cho nhóm này, nêu rõ để không ai đổi nhầm)
UPDATE exercises SET equipment = 'BODYWEIGHT_ONLY' WHERE code IN (
    'EX_279',  -- Tuck Front Lever Hold
    'EX_280',  -- Advanced Tuck Front Lever Hold
    'EX_281'   -- Tuck Back Lever Hold
);
