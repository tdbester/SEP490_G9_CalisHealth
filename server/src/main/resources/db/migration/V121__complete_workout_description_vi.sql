-- V121: Vá nốt phần mô tả workout còn tiếng Anh sau V120.
--
-- V120 đã dịch phần lớn mô tả, nhưng còn ba nhóm sót:
--   1. Mảnh câu "session for {level} level" và "about {n} minutes" chưa được thay.
--   2. Nhóm "Planche & Leverage": V120 thay "Planche & Support" trước, nên chuỗi này
--      không khớp và vẫn còn tiếng Anh.
--   3. Các mô tả workout viết tay (ngắn, không theo công thức).
--
-- Chạy lại trên đúng các dòng còn sót; bản tiếng Anh không bị chạm tới.

-- ===========================================================================
-- 1. Mảnh câu còn sót
-- ===========================================================================
UPDATE workout_entries SET
    description_vi = REPLACE(description_vi, 'Planche & Leverage', 'Planche & Đòn bẩy'),
    description_vi = REPLACE(description_vi, ' session for ', ' buổi tập cho '),
    description_vi = REPLACE(description_vi, 'about ', 'khoảng ')
WHERE description_vi REGEXP '(session for|Planche & Leverage|about [0-9])';

-- ===========================================================================
-- 2. Mô tả viết tay
-- ===========================================================================
UPDATE workout_entries SET description_vi = CASE description
    WHEN 'A balanced beginner routine using accessible bodyweight movements.'
        THEN 'Giáo án cân bằng cho người mới với các động tác thể trọng dễ tiếp cận.'
    WHEN 'A balanced full-body routine for strength, mobility, and everyday wellness.'
        THEN 'Giáo án toàn thân cân bằng cho sức mạnh, độ linh hoạt và sức khoẻ hằng ngày.'
    WHEN 'A personal routine for gentle upper-body and lower-body movement.'
        THEN 'Giáo án cá nhân cho chuyển động nhẹ nhàng thân trên và thân dưới.'
    WHEN 'Assisted and bodyweight squats with core bracing.'
        THEN 'Squat có trợ giúp và squat thể trọng kèm siết cơ lõi.'
    WHEN 'Australian rows and negative pull-ups to build the first strict pull-up.'
        THEN 'Kéo xà nghiêng Australian và hạ âm kéo xà để xây nền cho lần kéo xà chuẩn đầu tiên.'
    WHEN 'Balance practice with core work.'
        THEN 'Luyện thăng bằng kết hợp bài tập cơ lõi.'
    WHEN 'Build core stability and reinforce healthy posture with controlled movements.'
        THEN 'Xây sự ổn định cơ lõi và củng cố tư thế khoẻ mạnh bằng các chuyển động có kiểm soát.'
    WHEN 'Develop straight-arm pulling strength and bodyline control for front lever work.'
        THEN 'Phát triển sức mạnh kéo tay thẳng và khả năng kiểm soát thân người cho front lever.'
    WHEN 'Explosive burpees and archer variations finished with a V-sit hold.'
        THEN 'Burpee bùng nổ và các biến thể archer, kết thúc bằng giữ V-sit.'
    WHEN 'Fifteen-minute core session for rest days.'
        THEN 'Buổi tập cơ lõi 15 phút cho ngày nghỉ.'
    WHEN 'Front lever focus with muscle-up volume.'
        THEN 'Tập trung front lever kèm khối lượng muscle-up.'
    WHEN 'Front lever, tuck planche and handstand push-up work.'
        THEN 'Bài tập front lever, tuck planche và chống đẩy trồng chuối.'
    WHEN 'Full planche and front lever holds with archer push-ups.'
        THEN 'Giữ full planche và front lever kèm chống đẩy archer.'
    WHEN 'Handstand, L-sit and tuck front lever practice plus pull-up volume.'
        THEN 'Luyện trồng chuối, L-sit và tuck front lever kèm khối lượng kéo xà.'
    WHEN 'High-rep squats and burpees with long plank holds.'
        THEN 'Squat nhiều lần và burpee kèm giữ plank lâu.'
    WHEN 'Muscle-ups, archer pull-ups, diamond push-ups and pistol squats.'
        THEN 'Muscle-up, kéo xà archer, chống đẩy kim cương và squat một chân.'
    WHEN 'Muscle-ups, one-arm push-ups and planche holds in one session.'
        THEN 'Muscle-up, chống đẩy một tay và giữ planche trong cùng một buổi.'
    WHEN 'One-arm pull-ups, one-arm push-ups and shrimp squats.'
        THEN 'Kéo xà một tay, chống đẩy một tay và squat tôm.'
    WHEN 'Progressive shoulder and core work for planche strength.'
        THEN 'Bài tập vai và cơ lõi tăng dần cho sức mạnh planche.'
    WHEN 'Pull-ups, dips and pike push-ups for vertical pulling and pushing.'
        THEN 'Kéo xà, dip và chống đẩy pike cho kéo và đẩy theo phương thẳng đứng.'
    WHEN 'Shoulder and tricep focus with controlled pushing exercises.'
        THEN 'Tập trung vai và tay sau với các bài đẩy có kiểm soát.'
    WHEN 'Squat and lunge session for beginners.'
        THEN 'Buổi tập squat và lunge cho người mới.'
    ELSE description_vi
END
WHERE description IN (
    'A balanced beginner routine using accessible bodyweight movements.',
    'A balanced full-body routine for strength, mobility, and everyday wellness.',
    'A personal routine for gentle upper-body and lower-body movement.',
    'Assisted and bodyweight squats with core bracing.',
    'Australian rows and negative pull-ups to build the first strict pull-up.',
    'Balance practice with core work.',
    'Build core stability and reinforce healthy posture with controlled movements.',
    'Develop straight-arm pulling strength and bodyline control for front lever work.',
    'Explosive burpees and archer variations finished with a V-sit hold.',
    'Fifteen-minute core session for rest days.',
    'Front lever focus with muscle-up volume.',
    'Front lever, tuck planche and handstand push-up work.',
    'Full planche and front lever holds with archer push-ups.',
    'Handstand, L-sit and tuck front lever practice plus pull-up volume.',
    'High-rep squats and burpees with long plank holds.',
    'Muscle-ups, archer pull-ups, diamond push-ups and pistol squats.',
    'Muscle-ups, one-arm push-ups and planche holds in one session.',
    'One-arm pull-ups, one-arm push-ups and shrimp squats.',
    'Progressive shoulder and core work for planche strength.',
    'Pull-ups, dips and pike push-ups for vertical pulling and pushing.',
    'Shoulder and tricep focus with controlled pushing exercises.',
    'Squat and lunge session for beginners.'
);
