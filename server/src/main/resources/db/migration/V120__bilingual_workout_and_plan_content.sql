-- V120: Hoan tat noi dung song ngu cho workout va daily plan template.
--
-- Vi sao can:
--   * `workout_entries` da co cot name_vi/description_vi tu V117 nhung 245/245 ban ghi deu NULL
--     -> moi man hinh hien thi ten workout van ra tieng Anh du app dang o tieng Viet.
--   * `daily_plan_templates` chua co cot song ngu nao -> ten plan o man Lich tap va
--     man Goi y xay dung lich khong the dich duoc.
--
-- Nguyen tac: chi ghi cot *_vi, khong dong vao ban tieng Anh. Ban dich do nguoi viet tay;
-- cac chuoi co cong thuc (vi du "Advanced - Health - Core - 15 min") duoc suy ra bang
-- REPLACE tren chinh du lieu goc nen khong the lech voi ban tieng Anh.

-- ===========================================================================
-- 1. Cot song ngu cho template
-- ===========================================================================
ALTER TABLE daily_plan_templates
    ADD COLUMN name_vi VARCHAR(120) DEFAULT NULL AFTER name,
    ADD COLUMN description_vi TEXT DEFAULT NULL AFTER description;

-- ===========================================================================
-- 2. Template: ten + mo ta
-- ===========================================================================
-- MySQL danh gia cac phep gan trong mot UPDATE tu trai sang phai nen moi REPLACE
-- sau deu doc duoc ket qua cua REPLACE truoc.
UPDATE daily_plan_templates SET
    name_vi = name,
    name_vi = REPLACE(name_vi, 'Advanced', 'Nâng cao'),
    name_vi = REPLACE(name_vi, 'Intermediate', 'Trung cấp'),
    name_vi = REPLACE(name_vi, 'Beginner', 'Người mới'),
    name_vi = REPLACE(name_vi, 'Health', 'Sức khoẻ'),
    name_vi = REPLACE(name_vi, 'Skills', 'Kỹ năng'),
    name_vi = REPLACE(name_vi, ' day/week', ' ngày/tuần'),
    name_vi = REPLACE(name_vi, ' min', ' phút'),
    description_vi = description,
    description_vi = REPLACE(description_vi, ' level · ', ' · '),
    description_vi = REPLACE(description_vi, 'Advanced', 'Nâng cao'),
    description_vi = REPLACE(description_vi, 'Intermediate', 'Trung cấp'),
    description_vi = REPLACE(description_vi, 'Beginner', 'Người mới'),
    description_vi = REPLACE(description_vi, 'Health goal', 'mục tiêu sức khoẻ'),
    description_vi = REPLACE(description_vi, 'Skills goal', 'mục tiêu kỹ năng'),
    description_vi = REPLACE(description_vi, ' training day(s) per week', ' ngày tập mỗi tuần'),
    description_vi = REPLACE(description_vi, ' minutes per session', ' phút mỗi buổi'),
    description_vi = REPLACE(description_vi, 'about ', 'khoảng '),
    description_vi = REPLACE(description_vi, 'Calisthenics plan for ', 'Kế hoạch calisthenics cho trình độ ');

-- ===========================================================================
-- 3. Workout: ten
-- ===========================================================================
-- Thu tu REPLACE quan trong: ten nhom dai phai duoc thay truoc nhom ngan
-- ("Core & L-Sit" truoc "Core", "Legs & Squat" truoc "Legs").
UPDATE workout_entries SET
    name_vi = name,
    name_vi = REPLACE(name_vi, 'Cardio & Conditioning', 'Tim mạch & Thể lực'),
    name_vi = REPLACE(name_vi, 'Planche & Leverage', 'Planche & Đòn bẩy'),
    name_vi = REPLACE(name_vi, 'Pull & Muscle-up', 'Kéo & Muscle-up'),
    name_vi = REPLACE(name_vi, 'Push & Handstand', 'Đẩy & Trồng chuối'),
    name_vi = REPLACE(name_vi, 'Cardio / Conditioning', 'Tim mạch / Thể lực'),
    name_vi = REPLACE(name_vi, 'Core & L-Sit', 'Cơ lõi & L-Sit'),
    name_vi = REPLACE(name_vi, 'Legs & Squat', 'Chân & Squat'),
    name_vi = REPLACE(name_vi, 'Planche & Support', 'Planche & Giữ đỡ'),
    name_vi = REPLACE(name_vi, 'Pull & Lever', 'Kéo & Đòn bẩy'),
    name_vi = REPLACE(name_vi, 'Full Body', 'Toàn thân'),
    name_vi = REPLACE(name_vi, 'Core', 'Cơ lõi'),
    name_vi = REPLACE(name_vi, 'Legs', 'Chân'),
    name_vi = REPLACE(name_vi, 'Advanced', 'Nâng cao'),
    name_vi = REPLACE(name_vi, 'Intermediate', 'Trung cấp'),
    name_vi = REPLACE(name_vi, 'Beginner', 'Người mới'),
    name_vi = REPLACE(name_vi, 'Health', 'Sức khoẻ'),
    name_vi = REPLACE(name_vi, 'Skills', 'Kỹ năng'),
    name_vi = REPLACE(name_vi, ' min', ' phút');

-- Cac workout co ten rieng (khong theo cong thuc) -> dat ban dich tuong minh.
UPDATE workout_entries SET name_vi = CASE name
    WHEN '7-day beginner plan' THEN 'Kế hoạch 7 ngày cho người mới'
    WHEN 'Advanced Full Body Strength' THEN 'Toàn thân sức mạnh nâng cao'
    WHEN 'Advanced Legacy Circuit' THEN 'Vòng tập truyền thống nâng cao'
    WHEN 'Advanced Power Circuit' THEN 'Vòng tập sức mạnh bùng nổ nâng cao'
    WHEN 'Advanced Skill Session' THEN 'Buổi kỹ năng nâng cao'
    WHEN 'Beginner full body' THEN 'Toàn thân cho người mới'
    WHEN 'Beginner Lower Body' THEN 'Thân dưới cho người mới'
    WHEN 'Beginner Pull Foundations' THEN 'Nền tảng kéo cho người mới'
    WHEN 'Beginner Push Foundations' THEN 'Nền tảng đẩy cho người mới'
    WHEN 'Core & Posture Booster' THEN 'Tăng cường cơ lõi & tư thế'
    WHEN 'Core 15' THEN 'Cơ lõi 15 phút'
    WHEN 'DEMO_Beginner full body' THEN 'DEMO_Toàn thân cho người mới'
    WHEN 'DEMO_Handstand Day' THEN 'DEMO_Ngày trồng chuối'
    WHEN 'DEMO_Home Push & Pull' THEN 'DEMO_Đẩy & kéo tại nhà'
    WHEN 'DEMO_Lever Grind' THEN 'DEMO_Luyện đòn bẩy'
    WHEN 'DEMO_Morning mobility' THEN 'DEMO_Khởi động buổi sáng'
    WHEN 'DEMO_Morning Wake-up' THEN 'DEMO_Đánh thức buổi sáng'
    WHEN 'DEMO_Old Routine' THEN 'DEMO_Giáo án cũ'
    WHEN 'DEMO_Park Bar Session' THEN 'DEMO_Buổi tập xà công viên'
    WHEN 'DEMO_Planche progression' THEN 'DEMO_Lộ trình planche'
    WHEN 'DEMO_Upper body push day' THEN 'DEMO_Ngày đẩy thân trên'
    WHEN 'Elite Mixed Mastery' THEN 'Tinh hoa tổng hợp'
    WHEN 'Elite One-Arm Strength' THEN 'Sức mạnh một tay tinh hoa'
    WHEN 'Elite Statics' THEN 'Giữ tĩnh tinh hoa'
    WHEN 'Foundation Core & Balance' THEN 'Nền tảng cơ lõi & thăng bằng'
    WHEN 'Front Lever Foundations' THEN 'Nền tảng front lever'
    WHEN 'Full Body Health Maintenance' THEN 'Duy trì sức khoẻ toàn thân'
    WHEN 'Intermediate Conditioning' THEN 'Thể lực trung cấp'
    WHEN 'Intermediate Skill Practice' THEN 'Luyện kỹ năng trung cấp'
    WHEN 'Intermediate Upper Strength' THEN 'Sức mạnh thân trên trung cấp'
    WHEN 'Leg Day Basics' THEN 'Cơ bản ngày chân'
    WHEN 'Old Core Burner' THEN 'Bài đốt cơ lõi cũ'
    WHEN 'Push-up Skill Progression' THEN 'Lộ trình kỹ năng chống đẩy'
    WHEN 'Upper Body Calisthenics Mastery' THEN 'Thành thạo calisthenics thân trên'
    WHEN 'Upper Body Push Day' THEN 'Ngày đẩy thân trên'
    ELSE name_vi
END
WHERE name IN (
    '7-day beginner plan', 'Advanced Full Body Strength', 'Advanced Legacy Circuit',
    'Advanced Power Circuit', 'Advanced Skill Session', 'Beginner full body',
    'Beginner Lower Body', 'Beginner Pull Foundations', 'Beginner Push Foundations',
    'Core & Posture Booster', 'Core 15', 'DEMO_Beginner full body', 'DEMO_Handstand Day',
    'DEMO_Home Push & Pull', 'DEMO_Lever Grind', 'DEMO_Morning mobility',
    'DEMO_Morning Wake-up', 'DEMO_Old Routine', 'DEMO_Park Bar Session',
    'DEMO_Planche progression', 'DEMO_Upper body push day', 'Elite Mixed Mastery',
    'Elite One-Arm Strength', 'Elite Statics', 'Foundation Core & Balance',
    'Front Lever Foundations', 'Full Body Health Maintenance', 'Intermediate Conditioning',
    'Intermediate Skill Practice', 'Intermediate Upper Strength', 'Leg Day Basics',
    'Old Core Burner', 'Push-up Skill Progression', 'Upper Body Calisthenics Mastery',
    'Upper Body Push Day'
);

-- ===========================================================================
-- 4. Workout: mo ta
-- ===========================================================================
-- Cac cau mo ta deu ghep tu cung mot bo manh cau, nen dich theo manh thay vi
-- viet tay 245 cau. Cau nao con lai tieng Anh se duoc xu ly o migration tiep theo.
UPDATE workout_entries SET
    description_vi = description,
    description_vi = REPLACE(description_vi, 'Cardio & Conditioning', 'Tim mạch & Thể lực'),
    description_vi = REPLACE(description_vi, 'Cardio / Conditioning', 'Tim mạch / Thể lực'),
    description_vi = REPLACE(description_vi, 'Core & L-Sit', 'Cơ lõi & L-Sit'),
    description_vi = REPLACE(description_vi, 'Legs & Squat', 'Chân & Squat'),
    description_vi = REPLACE(description_vi, 'Planche & Support', 'Planche & Giữ đỡ'),
    description_vi = REPLACE(description_vi, 'Pull & Lever', 'Kéo & Đòn bẩy'),
    description_vi = REPLACE(description_vi, 'Push & Handstand', 'Đẩy & Trồng chuối'),
    description_vi = REPLACE(description_vi, 'Full Body', 'Toàn thân'),
    description_vi = REPLACE(description_vi, 'Advanced', 'Nâng cao'),
    description_vi = REPLACE(description_vi, 'Intermediate', 'Trung cấp'),
    description_vi = REPLACE(description_vi, 'Beginner', 'Người mới'),
    description_vi = REPLACE(description_vi, ' level', ''),
    description_vi = REPLACE(description_vi, 'Health goal', 'mục tiêu sức khoẻ'),
    description_vi = REPLACE(description_vi, 'Skills goal', 'mục tiêu kỹ năng'),
    description_vi = REPLACE(description_vi, ' exercises from the Calisthenics progression tree',
        ' bài tập từ cây tiến trình Calisthenics'),
    description_vi = REPLACE(description_vi, ' calisthenics session for ', ' buổi calisthenics cho '),
    description_vi = REPLACE(description_vi, ' exercises · ', ' bài tập · '),
    description_vi = REPLACE(description_vi, ' minutes.', ' phút.');
