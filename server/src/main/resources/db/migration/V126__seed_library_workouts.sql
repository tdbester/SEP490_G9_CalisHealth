-- =====================================================================================
-- V126 - SEED THU VIEN WORKOUT DOC LAP (WO-LIB-001..WO-LIB-080)
--
-- NGUON: 197 bai system da import o V125 (EX_SYS_*).
-- MUC TIEU: tang so buoi tap doc lap trong thu vien len khoang 60-80 buoi moi,
--   chia theo nhom co (Push / Pull / Legs / Core / Full body / Cardio), do kho
--   (Beginner / Intermediate / Advanced) va muc tieu (Health / Skill) - dung
--   cung quy uoc RULE_* nhu V125.
-- MOI BUOI: 7 bai, sets/reps/duration theo do kho, source SYSTEM, da publish.
-- Idempotent: moi lenh deu kiem tra NOT EXISTS theo `code`.
-- =====================================================================================

-- 1) WORKOUT
INSERT INTO workout_entries
    (code, name, name_vi, description, description_vi, type, level, source, moderation_status,
     template_status, is_shared_with_community, days_per_week, day_sequence, estimated_duration,
     created_by, updated_at)
SELECT v.code, v.name, v.name_vi, v.description, v.description_vi, v.type, v.level,
       'SYSTEM', 'ACTIVE', 'PUBLISHED', 1, v.days_per_week, 1, v.estimated_duration, NULL, CURRENT_TIMESTAMP(6)
FROM (
    SELECT 'WO-LIB-001' AS code, 'Push & Handstand 1 (Beginner · Health)' AS name, 'Đẩy & Trồng chuối 1 (Cơ bản · Sức khỏe)' AS name_vi, 'Push & Handstand session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-002' AS code, 'Push & Handstand 2 (Beginner · Health)' AS name, 'Đẩy & Trồng chuối 2 (Cơ bản · Sức khỏe)' AS name_vi, 'Push & Handstand session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-003' AS code, 'Push & Handstand 1 (Beginner · Skills)' AS name, 'Đẩy & Trồng chuối 1 (Cơ bản · Kỹ năng)' AS name_vi, 'Push & Handstand session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-004' AS code, 'Push & Handstand 2 (Beginner · Skills)' AS name, 'Đẩy & Trồng chuối 2 (Cơ bản · Kỹ năng)' AS name_vi, 'Push & Handstand session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-005' AS code, 'Push & Handstand 1 (Intermediate · Health)' AS name, 'Đẩy & Trồng chuối 1 (Trung cấp · Sức khỏe)' AS name_vi, 'Push & Handstand session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-006' AS code, 'Push & Handstand 2 (Intermediate · Health)' AS name, 'Đẩy & Trồng chuối 2 (Trung cấp · Sức khỏe)' AS name_vi, 'Push & Handstand session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-007' AS code, 'Push & Handstand 1 (Intermediate · Skills)' AS name, 'Đẩy & Trồng chuối 1 (Trung cấp · Kỹ năng)' AS name_vi, 'Push & Handstand session for Intermediate level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ trung cấp · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-008' AS code, 'Push & Handstand 2 (Intermediate · Skills)' AS name, 'Đẩy & Trồng chuối 2 (Trung cấp · Kỹ năng)' AS name_vi, 'Push & Handstand session for Intermediate level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ trung cấp · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-009' AS code, 'Push & Handstand 1 (Advanced · Health)' AS name, 'Đẩy & Trồng chuối 1 (Nâng cao · Sức khỏe)' AS name_vi, 'Push & Handstand session for Advanced level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ nâng cao · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-010' AS code, 'Push & Handstand 2 (Advanced · Health)' AS name, 'Đẩy & Trồng chuối 2 (Nâng cao · Sức khỏe)' AS name_vi, 'Push & Handstand session for Advanced level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ nâng cao · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-011' AS code, 'Push & Handstand 1 (Advanced · Skills)' AS name, 'Đẩy & Trồng chuối 1 (Nâng cao · Kỹ năng)' AS name_vi, 'Push & Handstand session for Advanced level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ nâng cao · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-012' AS code, 'Push & Handstand 2 (Advanced · Skills)' AS name, 'Đẩy & Trồng chuối 2 (Nâng cao · Kỹ năng)' AS name_vi, 'Push & Handstand session for Advanced level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi đẩy & trồng chuối cho trình độ nâng cao · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-013' AS code, 'Pull & Lever 1 (Beginner · Health)' AS name, 'Kéo & Đòn bẩy 1 (Cơ bản · Sức khỏe)' AS name_vi, 'Pull & Lever session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-014' AS code, 'Pull & Lever 2 (Beginner · Health)' AS name, 'Kéo & Đòn bẩy 2 (Cơ bản · Sức khỏe)' AS name_vi, 'Pull & Lever session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-015' AS code, 'Pull & Lever 1 (Beginner · Skills)' AS name, 'Kéo & Đòn bẩy 1 (Cơ bản · Kỹ năng)' AS name_vi, 'Pull & Lever session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-016' AS code, 'Pull & Lever 2 (Beginner · Skills)' AS name, 'Kéo & Đòn bẩy 2 (Cơ bản · Kỹ năng)' AS name_vi, 'Pull & Lever session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-017' AS code, 'Pull & Lever 1 (Intermediate · Health)' AS name, 'Kéo & Đòn bẩy 1 (Trung cấp · Sức khỏe)' AS name_vi, 'Pull & Lever session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-018' AS code, 'Pull & Lever 2 (Intermediate · Health)' AS name, 'Kéo & Đòn bẩy 2 (Trung cấp · Sức khỏe)' AS name_vi, 'Pull & Lever session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-019' AS code, 'Pull & Lever 1 (Intermediate · Skills)' AS name, 'Kéo & Đòn bẩy 1 (Trung cấp · Kỹ năng)' AS name_vi, 'Pull & Lever session for Intermediate level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ trung cấp · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-020' AS code, 'Pull & Lever 2 (Intermediate · Skills)' AS name, 'Kéo & Đòn bẩy 2 (Trung cấp · Kỹ năng)' AS name_vi, 'Pull & Lever session for Intermediate level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ trung cấp · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-021' AS code, 'Pull & Lever 1 (Advanced · Health)' AS name, 'Kéo & Đòn bẩy 1 (Nâng cao · Sức khỏe)' AS name_vi, 'Pull & Lever session for Advanced level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ nâng cao · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-022' AS code, 'Pull & Lever 2 (Advanced · Health)' AS name, 'Kéo & Đòn bẩy 2 (Nâng cao · Sức khỏe)' AS name_vi, 'Pull & Lever session for Advanced level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ nâng cao · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-023' AS code, 'Pull & Lever 1 (Advanced · Skills)' AS name, 'Kéo & Đòn bẩy 1 (Nâng cao · Kỹ năng)' AS name_vi, 'Pull & Lever session for Advanced level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ nâng cao · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-024' AS code, 'Pull & Lever 2 (Advanced · Skills)' AS name, 'Kéo & Đòn bẩy 2 (Nâng cao · Kỹ năng)' AS name_vi, 'Pull & Lever session for Advanced level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi kéo & đòn bẩy cho trình độ nâng cao · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-025' AS code, 'Legs & Squat 1 (Beginner · Health)' AS name, 'Chân & Squat 1 (Cơ bản · Sức khỏe)' AS name_vi, 'Legs & Squat session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-026' AS code, 'Legs & Squat 2 (Beginner · Health)' AS name, 'Chân & Squat 2 (Cơ bản · Sức khỏe)' AS name_vi, 'Legs & Squat session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-027' AS code, 'Legs & Squat 3 (Beginner · Health)' AS name, 'Chân & Squat 3 (Cơ bản · Sức khỏe)' AS name_vi, 'Legs & Squat session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-028' AS code, 'Legs & Squat 4 (Beginner · Health)' AS name, 'Chân & Squat 4 (Cơ bản · Sức khỏe)' AS name_vi, 'Legs & Squat session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-029' AS code, 'Legs & Squat 1 (Beginner · Skills)' AS name, 'Chân & Squat 1 (Cơ bản · Kỹ năng)' AS name_vi, 'Legs & Squat session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-030' AS code, 'Legs & Squat 2 (Beginner · Skills)' AS name, 'Chân & Squat 2 (Cơ bản · Kỹ năng)' AS name_vi, 'Legs & Squat session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-031' AS code, 'Legs & Squat 1 (Intermediate · Health)' AS name, 'Chân & Squat 1 (Trung cấp · Sức khỏe)' AS name_vi, 'Legs & Squat session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-032' AS code, 'Legs & Squat 2 (Intermediate · Health)' AS name, 'Chân & Squat 2 (Trung cấp · Sức khỏe)' AS name_vi, 'Legs & Squat session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-033' AS code, 'Legs & Squat 3 (Intermediate · Health)' AS name, 'Chân & Squat 3 (Trung cấp · Sức khỏe)' AS name_vi, 'Legs & Squat session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-034' AS code, 'Legs & Squat 4 (Intermediate · Health)' AS name, 'Chân & Squat 4 (Trung cấp · Sức khỏe)' AS name_vi, 'Legs & Squat session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-035' AS code, 'Legs & Squat 1 (Intermediate · Skills)' AS name, 'Chân & Squat 1 (Trung cấp · Kỹ năng)' AS name_vi, 'Legs & Squat session for Intermediate level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ trung cấp · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-036' AS code, 'Legs & Squat 2 (Intermediate · Skills)' AS name, 'Chân & Squat 2 (Trung cấp · Kỹ năng)' AS name_vi, 'Legs & Squat session for Intermediate level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ trung cấp · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-037' AS code, 'Legs & Squat 1 (Advanced · Health)' AS name, 'Chân & Squat 1 (Nâng cao · Sức khỏe)' AS name_vi, 'Legs & Squat session for Advanced level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ nâng cao · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-038' AS code, 'Legs & Squat 2 (Advanced · Health)' AS name, 'Chân & Squat 2 (Nâng cao · Sức khỏe)' AS name_vi, 'Legs & Squat session for Advanced level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ nâng cao · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-039' AS code, 'Legs & Squat 1 (Advanced · Skills)' AS name, 'Chân & Squat 1 (Nâng cao · Kỹ năng)' AS name_vi, 'Legs & Squat session for Advanced level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ nâng cao · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-040' AS code, 'Legs & Squat 2 (Advanced · Skills)' AS name, 'Chân & Squat 2 (Nâng cao · Kỹ năng)' AS name_vi, 'Legs & Squat session for Advanced level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi chân & squat cho trình độ nâng cao · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-041' AS code, 'Core & L-Sit 1 (Beginner · Health)' AS name, 'Cơ lõi & L-Sit 1 (Cơ bản · Sức khỏe)' AS name_vi, 'Core & L-Sit session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-042' AS code, 'Core & L-Sit 2 (Beginner · Health)' AS name, 'Cơ lõi & L-Sit 2 (Cơ bản · Sức khỏe)' AS name_vi, 'Core & L-Sit session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-043' AS code, 'Core & L-Sit 3 (Beginner · Health)' AS name, 'Cơ lõi & L-Sit 3 (Cơ bản · Sức khỏe)' AS name_vi, 'Core & L-Sit session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-044' AS code, 'Core & L-Sit 4 (Beginner · Health)' AS name, 'Cơ lõi & L-Sit 4 (Cơ bản · Sức khỏe)' AS name_vi, 'Core & L-Sit session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-045' AS code, 'Core & L-Sit 1 (Beginner · Skills)' AS name, 'Cơ lõi & L-Sit 1 (Cơ bản · Kỹ năng)' AS name_vi, 'Core & L-Sit session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-046' AS code, 'Core & L-Sit 2 (Beginner · Skills)' AS name, 'Cơ lõi & L-Sit 2 (Cơ bản · Kỹ năng)' AS name_vi, 'Core & L-Sit session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-047' AS code, 'Core & L-Sit 1 (Intermediate · Health)' AS name, 'Cơ lõi & L-Sit 1 (Trung cấp · Sức khỏe)' AS name_vi, 'Core & L-Sit session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-048' AS code, 'Core & L-Sit 2 (Intermediate · Health)' AS name, 'Cơ lõi & L-Sit 2 (Trung cấp · Sức khỏe)' AS name_vi, 'Core & L-Sit session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-049' AS code, 'Core & L-Sit 3 (Intermediate · Health)' AS name, 'Cơ lõi & L-Sit 3 (Trung cấp · Sức khỏe)' AS name_vi, 'Core & L-Sit session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-050' AS code, 'Core & L-Sit 4 (Intermediate · Health)' AS name, 'Cơ lõi & L-Sit 4 (Trung cấp · Sức khỏe)' AS name_vi, 'Core & L-Sit session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-051' AS code, 'Core & L-Sit 1 (Intermediate · Skills)' AS name, 'Cơ lõi & L-Sit 1 (Trung cấp · Kỹ năng)' AS name_vi, 'Core & L-Sit session for Intermediate level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ trung cấp · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-052' AS code, 'Core & L-Sit 2 (Intermediate · Skills)' AS name, 'Cơ lõi & L-Sit 2 (Trung cấp · Kỹ năng)' AS name_vi, 'Core & L-Sit session for Intermediate level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ trung cấp · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-053' AS code, 'Core & L-Sit 1 (Advanced · Health)' AS name, 'Cơ lõi & L-Sit 1 (Nâng cao · Sức khỏe)' AS name_vi, 'Core & L-Sit session for Advanced level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ nâng cao · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-054' AS code, 'Core & L-Sit 2 (Advanced · Health)' AS name, 'Cơ lõi & L-Sit 2 (Nâng cao · Sức khỏe)' AS name_vi, 'Core & L-Sit session for Advanced level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ nâng cao · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-055' AS code, 'Core & L-Sit 1 (Advanced · Skills)' AS name, 'Cơ lõi & L-Sit 1 (Nâng cao · Kỹ năng)' AS name_vi, 'Core & L-Sit session for Advanced level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ nâng cao · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-056' AS code, 'Core & L-Sit 2 (Advanced · Skills)' AS name, 'Cơ lõi & L-Sit 2 (Nâng cao · Kỹ năng)' AS name_vi, 'Core & L-Sit session for Advanced level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi cơ lõi & l-sit cho trình độ nâng cao · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-057' AS code, 'Full Body 1 (Beginner · Health)' AS name, 'Toàn thân 1 (Cơ bản · Sức khỏe)' AS name_vi, 'Full Body session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-058' AS code, 'Full Body 2 (Beginner · Health)' AS name, 'Toàn thân 2 (Cơ bản · Sức khỏe)' AS name_vi, 'Full Body session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-059' AS code, 'Full Body 3 (Beginner · Health)' AS name, 'Toàn thân 3 (Cơ bản · Sức khỏe)' AS name_vi, 'Full Body session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-060' AS code, 'Full Body 4 (Beginner · Health)' AS name, 'Toàn thân 4 (Cơ bản · Sức khỏe)' AS name_vi, 'Full Body session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-061' AS code, 'Full Body 1 (Beginner · Skills)' AS name, 'Toàn thân 1 (Cơ bản · Kỹ năng)' AS name_vi, 'Full Body session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-062' AS code, 'Full Body 2 (Beginner · Skills)' AS name, 'Toàn thân 2 (Cơ bản · Kỹ năng)' AS name_vi, 'Full Body session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-063' AS code, 'Full Body 1 (Intermediate · Health)' AS name, 'Toàn thân 1 (Trung cấp · Sức khỏe)' AS name_vi, 'Full Body session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-064' AS code, 'Full Body 2 (Intermediate · Health)' AS name, 'Toàn thân 2 (Trung cấp · Sức khỏe)' AS name_vi, 'Full Body session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-065' AS code, 'Full Body 3 (Intermediate · Health)' AS name, 'Toàn thân 3 (Trung cấp · Sức khỏe)' AS name_vi, 'Full Body session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-066' AS code, 'Full Body 1 (Intermediate · Skills)' AS name, 'Toàn thân 1 (Trung cấp · Kỹ năng)' AS name_vi, 'Full Body session for Intermediate level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ trung cấp · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-067' AS code, 'Full Body 1 (Advanced · Health)' AS name, 'Toàn thân 1 (Nâng cao · Sức khỏe)' AS name_vi, 'Full Body session for Advanced level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ nâng cao · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-068' AS code, 'Full Body 2 (Advanced · Health)' AS name, 'Toàn thân 2 (Nâng cao · Sức khỏe)' AS name_vi, 'Full Body session for Advanced level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ nâng cao · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-069' AS code, 'Full Body 1 (Advanced · Skills)' AS name, 'Toàn thân 1 (Nâng cao · Kỹ năng)' AS name_vi, 'Full Body session for Advanced level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ nâng cao · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-070' AS code, 'Full Body 2 (Advanced · Skills)' AS name, 'Toàn thân 2 (Nâng cao · Kỹ năng)' AS name_vi, 'Full Body session for Advanced level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi toàn thân cho trình độ nâng cao · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Advanced' AS level, 3 AS days_per_week, 50 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-071' AS code, 'Cardio / Conditioning 1 (Beginner · Health)' AS name, 'Tim mạch / Thể lực 1 (Cơ bản · Sức khỏe)' AS name_vi, 'Cardio / Conditioning session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi tim mạch / thể lực cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-072' AS code, 'Cardio / Conditioning 2 (Beginner · Health)' AS name, 'Tim mạch / Thể lực 2 (Cơ bản · Sức khỏe)' AS name_vi, 'Cardio / Conditioning session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi tim mạch / thể lực cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-073' AS code, 'Cardio / Conditioning 3 (Beginner · Health)' AS name, 'Tim mạch / Thể lực 3 (Cơ bản · Sức khỏe)' AS name_vi, 'Cardio / Conditioning session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi tim mạch / thể lực cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-074' AS code, 'Cardio / Conditioning 4 (Beginner · Health)' AS name, 'Tim mạch / Thể lực 4 (Cơ bản · Sức khỏe)' AS name_vi, 'Cardio / Conditioning session for Beginner level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi tim mạch / thể lực cho trình độ cơ bản · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-075' AS code, 'Cardio / Conditioning 1 (Beginner · Skills)' AS name, 'Tim mạch / Thể lực 1 (Cơ bản · Kỹ năng)' AS name_vi, 'Cardio / Conditioning session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi tim mạch / thể lực cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-076' AS code, 'Cardio / Conditioning 2 (Beginner · Skills)' AS name, 'Tim mạch / Thể lực 2 (Cơ bản · Kỹ năng)' AS name_vi, 'Cardio / Conditioning session for Beginner level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi tim mạch / thể lực cho trình độ cơ bản · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Beginner' AS level, 3 AS days_per_week, 30 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-077' AS code, 'Cardio / Conditioning 1 (Intermediate · Health)' AS name, 'Tim mạch / Thể lực 1 (Trung cấp · Sức khỏe)' AS name_vi, 'Cardio / Conditioning session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi tim mạch / thể lực cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-078' AS code, 'Cardio / Conditioning 2 (Intermediate · Health)' AS name, 'Tim mạch / Thể lực 2 (Trung cấp · Sức khỏe)' AS name_vi, 'Cardio / Conditioning session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi tim mạch / thể lực cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-079' AS code, 'Cardio / Conditioning 3 (Intermediate · Health)' AS name, 'Tim mạch / Thể lực 3 (Trung cấp · Sức khỏe)' AS name_vi, 'Cardio / Conditioning session for Intermediate level · Health goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi tim mạch / thể lực cho trình độ trung cấp · mục tiêu sức khỏe · 7 bài từ thư viện CalisHealth.' AS description_vi, 'HEALTH' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration UNION ALL
    SELECT 'WO-LIB-080' AS code, 'Cardio / Conditioning 1 (Intermediate · Skills)' AS name, 'Tim mạch / Thể lực 1 (Trung cấp · Kỹ năng)' AS name_vi, 'Cardio / Conditioning session for Intermediate level · Skills goal · 7 exercises from the CalisHealth library.' AS description, 'Buổi tim mạch / thể lực cho trình độ trung cấp · mục tiêu kỹ năng · 7 bài từ thư viện CalisHealth.' AS description_vi, 'SKILL' AS type, 'Intermediate' AS level, 3 AS days_per_week, 40 AS estimated_duration
) v
WHERE NOT EXISTS (SELECT 1 FROM workout_entries w WHERE w.code = v.code);

-- 2) BAI TAP TRONG TUNG BUOI
INSERT INTO workout_exercises (workout_id, exercise_id, display_order, sets, reps, duration_seconds, rest_seconds)
SELECT w.id, e.id, v.display_order, v.sets, v.reps, v.duration_seconds, v.rest_seconds
FROM (
    SELECT 'WO-LIB-001' AS workout_code, 'EX_SYS_057' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-001' AS workout_code, 'EX_SYS_062' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-001' AS workout_code, 'EX_SYS_063' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-001' AS workout_code, 'EX_SYS_069' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-001' AS workout_code, 'EX_SYS_088' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-001' AS workout_code, 'EX_SYS_117' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-001' AS workout_code, 'EX_SYS_131' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-002' AS workout_code, 'EX_SYS_141' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-002' AS workout_code, 'EX_SYS_168' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-002' AS workout_code, 'EX_SYS_172' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-002' AS workout_code, 'EX_SYS_090' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-002' AS workout_code, 'EX_SYS_111' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-002' AS workout_code, 'EX_SYS_149' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-002' AS workout_code, 'EX_SYS_178' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-003' AS workout_code, 'EX_SYS_131' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-003' AS workout_code, 'EX_SYS_141' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-003' AS workout_code, 'EX_SYS_168' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-003' AS workout_code, 'EX_SYS_172' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-003' AS workout_code, 'EX_SYS_090' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-003' AS workout_code, 'EX_SYS_111' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-003' AS workout_code, 'EX_SYS_149' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-004' AS workout_code, 'EX_SYS_178' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-004' AS workout_code, 'EX_SYS_127' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-004' AS workout_code, 'EX_SYS_146' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-004' AS workout_code, 'EX_SYS_094' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-004' AS workout_code, 'EX_SYS_129' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-004' AS workout_code, 'EX_SYS_153' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-004' AS workout_code, 'EX_SYS_155' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-005' AS workout_code, 'EX_SYS_057' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-005' AS workout_code, 'EX_SYS_062' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-005' AS workout_code, 'EX_SYS_063' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-005' AS workout_code, 'EX_SYS_069' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-005' AS workout_code, 'EX_SYS_088' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-005' AS workout_code, 'EX_SYS_117' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-005' AS workout_code, 'EX_SYS_127' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-006' AS workout_code, 'EX_SYS_131' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-006' AS workout_code, 'EX_SYS_141' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-006' AS workout_code, 'EX_SYS_146' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-006' AS workout_code, 'EX_SYS_168' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-006' AS workout_code, 'EX_SYS_172' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-006' AS workout_code, 'EX_SYS_094' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-006' AS workout_code, 'EX_SYS_129' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-007' AS workout_code, 'EX_SYS_127' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-007' AS workout_code, 'EX_SYS_131' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-007' AS workout_code, 'EX_SYS_141' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-007' AS workout_code, 'EX_SYS_146' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-007' AS workout_code, 'EX_SYS_168' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-007' AS workout_code, 'EX_SYS_172' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-007' AS workout_code, 'EX_SYS_094' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-008' AS workout_code, 'EX_SYS_129' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-008' AS workout_code, 'EX_SYS_153' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-008' AS workout_code, 'EX_SYS_155' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-008' AS workout_code, 'EX_SYS_162' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-008' AS workout_code, 'EX_SYS_164' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-008' AS workout_code, 'EX_SYS_107' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-008' AS workout_code, 'EX_SYS_109' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-009' AS workout_code, 'EX_SYS_063' AS exercise_code, 1 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-009' AS workout_code, 'EX_SYS_069' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-009' AS workout_code, 'EX_SYS_088' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-009' AS workout_code, 'EX_SYS_117' AS exercise_code, 4 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-009' AS workout_code, 'EX_SYS_131' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-009' AS workout_code, 'EX_SYS_141' AS exercise_code, 6 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-009' AS workout_code, 'EX_SYS_168' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-010' AS workout_code, 'EX_SYS_172' AS exercise_code, 1 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-010' AS workout_code, 'EX_SYS_107' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-010' AS workout_code, 'EX_SYS_109' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-010' AS workout_code, 'EX_SYS_094' AS exercise_code, 4 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-010' AS workout_code, 'EX_SYS_129' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-010' AS workout_code, 'EX_SYS_153' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-010' AS workout_code, 'EX_SYS_155' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-011' AS workout_code, 'EX_SYS_168' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-011' AS workout_code, 'EX_SYS_172' AS exercise_code, 2 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-011' AS workout_code, 'EX_SYS_107' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-011' AS workout_code, 'EX_SYS_109' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-011' AS workout_code, 'EX_SYS_094' AS exercise_code, 5 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-011' AS workout_code, 'EX_SYS_129' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-011' AS workout_code, 'EX_SYS_153' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-012' AS workout_code, 'EX_SYS_155' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-012' AS workout_code, 'EX_SYS_162' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-012' AS workout_code, 'EX_SYS_164' AS exercise_code, 3 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-012' AS workout_code, 'EX_SYS_127' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-012' AS workout_code, 'EX_SYS_146' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-012' AS workout_code, 'EX_SYS_090' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-012' AS workout_code, 'EX_SYS_111' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-013' AS workout_code, 'EX_SYS_085' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-013' AS workout_code, 'EX_SYS_086' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-013' AS workout_code, 'EX_SYS_089' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-013' AS workout_code, 'EX_SYS_110' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-013' AS workout_code, 'EX_SYS_165' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-013' AS workout_code, 'EX_SYS_167' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-013' AS workout_code, 'EX_SYS_066' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-014' AS workout_code, 'EX_SYS_080' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-014' AS workout_code, 'EX_SYS_176' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-014' AS workout_code, 'EX_SYS_073' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-014' AS workout_code, 'EX_SYS_158' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-014' AS workout_code, 'EX_SYS_151' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-014' AS workout_code, 'EX_SYS_154' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-014' AS workout_code, 'EX_SYS_157' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-015' AS workout_code, 'EX_SYS_085' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-015' AS workout_code, 'EX_SYS_086' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-015' AS workout_code, 'EX_SYS_089' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-015' AS workout_code, 'EX_SYS_110' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-015' AS workout_code, 'EX_SYS_165' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-015' AS workout_code, 'EX_SYS_167' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-015' AS workout_code, 'EX_SYS_066' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-016' AS workout_code, 'EX_SYS_080' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-016' AS workout_code, 'EX_SYS_176' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-016' AS workout_code, 'EX_SYS_073' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-016' AS workout_code, 'EX_SYS_158' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-016' AS workout_code, 'EX_SYS_151' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-016' AS workout_code, 'EX_SYS_154' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-016' AS workout_code, 'EX_SYS_157' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-017' AS workout_code, 'EX_SYS_068' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-017' AS workout_code, 'EX_SYS_073' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-017' AS workout_code, 'EX_SYS_076' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-017' AS workout_code, 'EX_SYS_085' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-017' AS workout_code, 'EX_SYS_086' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-017' AS workout_code, 'EX_SYS_089' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-017' AS workout_code, 'EX_SYS_110' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-018' AS workout_code, 'EX_SYS_165' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-018' AS workout_code, 'EX_SYS_167' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-018' AS workout_code, 'EX_SYS_151' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-018' AS workout_code, 'EX_SYS_154' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-018' AS workout_code, 'EX_SYS_157' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-018' AS workout_code, 'EX_SYS_159' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-018' AS workout_code, 'EX_SYS_026' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-019' AS workout_code, 'EX_SYS_068' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-019' AS workout_code, 'EX_SYS_073' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-019' AS workout_code, 'EX_SYS_076' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-019' AS workout_code, 'EX_SYS_085' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-019' AS workout_code, 'EX_SYS_086' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-019' AS workout_code, 'EX_SYS_089' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-019' AS workout_code, 'EX_SYS_110' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-020' AS workout_code, 'EX_SYS_165' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-020' AS workout_code, 'EX_SYS_167' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-020' AS workout_code, 'EX_SYS_151' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-020' AS workout_code, 'EX_SYS_154' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-020' AS workout_code, 'EX_SYS_157' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-020' AS workout_code, 'EX_SYS_159' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-020' AS workout_code, 'EX_SYS_026' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-021' AS workout_code, 'EX_SYS_068' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-021' AS workout_code, 'EX_SYS_076' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-021' AS workout_code, 'EX_SYS_085' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-021' AS workout_code, 'EX_SYS_086' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-021' AS workout_code, 'EX_SYS_089' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-021' AS workout_code, 'EX_SYS_110' AS exercise_code, 6 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-021' AS workout_code, 'EX_SYS_165' AS exercise_code, 7 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-022' AS workout_code, 'EX_SYS_167' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-022' AS workout_code, 'EX_SYS_026' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-022' AS workout_code, 'EX_SYS_029' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-022' AS workout_code, 'EX_SYS_074' AS exercise_code, 4 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-022' AS workout_code, 'EX_SYS_079' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-022' AS workout_code, 'EX_SYS_081' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-022' AS workout_code, 'EX_SYS_106' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-023' AS workout_code, 'EX_SYS_068' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-023' AS workout_code, 'EX_SYS_076' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-023' AS workout_code, 'EX_SYS_085' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-023' AS workout_code, 'EX_SYS_086' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-023' AS workout_code, 'EX_SYS_089' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-023' AS workout_code, 'EX_SYS_110' AS exercise_code, 6 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-023' AS workout_code, 'EX_SYS_165' AS exercise_code, 7 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-024' AS workout_code, 'EX_SYS_167' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-024' AS workout_code, 'EX_SYS_026' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-024' AS workout_code, 'EX_SYS_029' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-024' AS workout_code, 'EX_SYS_074' AS exercise_code, 4 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-024' AS workout_code, 'EX_SYS_079' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-024' AS workout_code, 'EX_SYS_081' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-024' AS workout_code, 'EX_SYS_106' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-025' AS workout_code, 'EX_SYS_025' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-025' AS workout_code, 'EX_SYS_036' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-025' AS workout_code, 'EX_SYS_037' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-025' AS workout_code, 'EX_SYS_038' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-025' AS workout_code, 'EX_SYS_044' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-025' AS workout_code, 'EX_SYS_056' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-025' AS workout_code, 'EX_SYS_099' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-026' AS workout_code, 'EX_SYS_101' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-026' AS workout_code, 'EX_SYS_104' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-026' AS workout_code, 'EX_SYS_115' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-026' AS workout_code, 'EX_SYS_120' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-026' AS workout_code, 'EX_SYS_122' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-026' AS workout_code, 'EX_SYS_132' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-026' AS workout_code, 'EX_SYS_142' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-027' AS workout_code, 'EX_SYS_170' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-027' AS workout_code, 'EX_SYS_177' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-027' AS workout_code, 'EX_SYS_183' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-027' AS workout_code, 'EX_SYS_184' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-027' AS workout_code, 'EX_SYS_189' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-027' AS workout_code, 'EX_SYS_190' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-027' AS workout_code, 'EX_SYS_005' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-028' AS workout_code, 'EX_SYS_006' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-028' AS workout_code, 'EX_SYS_016' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-028' AS workout_code, 'EX_SYS_034' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-028' AS workout_code, 'EX_SYS_046' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-028' AS workout_code, 'EX_SYS_059' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-028' AS workout_code, 'EX_SYS_060' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-028' AS workout_code, 'EX_SYS_067' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-029' AS workout_code, 'EX_SYS_016' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-029' AS workout_code, 'EX_SYS_034' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-029' AS workout_code, 'EX_SYS_046' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-029' AS workout_code, 'EX_SYS_059' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds
) v
JOIN workout_entries w ON w.code = v.workout_code
JOIN exercises e ON e.code = v.exercise_code
WHERE NOT EXISTS (
    SELECT 1 FROM workout_exercises we
    WHERE we.workout_id = w.id AND we.exercise_id = e.id AND we.display_order = v.display_order
);

INSERT INTO workout_exercises (workout_id, exercise_id, display_order, sets, reps, duration_seconds, rest_seconds)
SELECT w.id, e.id, v.display_order, v.sets, v.reps, v.duration_seconds, v.rest_seconds
FROM (
    SELECT 'WO-LIB-029' AS workout_code, 'EX_SYS_060' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-029' AS workout_code, 'EX_SYS_067' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-029' AS workout_code, 'EX_SYS_102' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-030' AS workout_code, 'EX_SYS_113' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-030' AS workout_code, 'EX_SYS_114' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-030' AS workout_code, 'EX_SYS_119' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-030' AS workout_code, 'EX_SYS_130' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-030' AS workout_code, 'EX_SYS_137' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-030' AS workout_code, 'EX_SYS_140' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-030' AS workout_code, 'EX_SYS_166' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-031' AS workout_code, 'EX_SYS_189' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-031' AS workout_code, 'EX_SYS_190' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-031' AS workout_code, 'EX_SYS_192' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-031' AS workout_code, 'EX_SYS_196' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-031' AS workout_code, 'EX_SYS_143' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-031' AS workout_code, 'EX_SYS_180' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-031' AS workout_code, 'EX_SYS_181' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-032' AS workout_code, 'EX_SYS_191' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-032' AS workout_code, 'EX_SYS_100' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-032' AS workout_code, 'EX_SYS_128' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-032' AS workout_code, 'EX_SYS_005' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-032' AS workout_code, 'EX_SYS_006' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-032' AS workout_code, 'EX_SYS_016' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-032' AS workout_code, 'EX_SYS_034' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-033' AS workout_code, 'EX_SYS_046' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-033' AS workout_code, 'EX_SYS_059' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-033' AS workout_code, 'EX_SYS_060' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-033' AS workout_code, 'EX_SYS_067' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-033' AS workout_code, 'EX_SYS_102' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-033' AS workout_code, 'EX_SYS_113' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-033' AS workout_code, 'EX_SYS_114' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-034' AS workout_code, 'EX_SYS_119' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-034' AS workout_code, 'EX_SYS_130' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-034' AS workout_code, 'EX_SYS_137' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-034' AS workout_code, 'EX_SYS_140' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-034' AS workout_code, 'EX_SYS_166' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-034' AS workout_code, 'EX_SYS_171' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-034' AS workout_code, 'EX_SYS_173' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-035' AS workout_code, 'EX_SYS_130' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-035' AS workout_code, 'EX_SYS_137' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-035' AS workout_code, 'EX_SYS_140' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-035' AS workout_code, 'EX_SYS_166' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-035' AS workout_code, 'EX_SYS_171' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-035' AS workout_code, 'EX_SYS_173' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-035' AS workout_code, 'EX_SYS_179' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-036' AS workout_code, 'EX_SYS_186' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-036' AS workout_code, 'EX_SYS_009' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-036' AS workout_code, 'EX_SYS_017' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-036' AS workout_code, 'EX_SYS_021' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-036' AS workout_code, 'EX_SYS_025' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-036' AS workout_code, 'EX_SYS_036' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-036' AS workout_code, 'EX_SYS_037' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-037' AS workout_code, 'EX_SYS_038' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-037' AS workout_code, 'EX_SYS_044' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-037' AS workout_code, 'EX_SYS_056' AS exercise_code, 3 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-037' AS workout_code, 'EX_SYS_099' AS exercise_code, 4 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-037' AS workout_code, 'EX_SYS_101' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-037' AS workout_code, 'EX_SYS_104' AS exercise_code, 6 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-037' AS workout_code, 'EX_SYS_115' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-038' AS workout_code, 'EX_SYS_120' AS exercise_code, 1 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-038' AS workout_code, 'EX_SYS_122' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-038' AS workout_code, 'EX_SYS_132' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-038' AS workout_code, 'EX_SYS_142' AS exercise_code, 4 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-038' AS workout_code, 'EX_SYS_170' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-038' AS workout_code, 'EX_SYS_177' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-038' AS workout_code, 'EX_SYS_183' AS exercise_code, 7 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-039' AS workout_code, 'EX_SYS_122' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-039' AS workout_code, 'EX_SYS_132' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-039' AS workout_code, 'EX_SYS_142' AS exercise_code, 3 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-039' AS workout_code, 'EX_SYS_170' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-039' AS workout_code, 'EX_SYS_177' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-039' AS workout_code, 'EX_SYS_183' AS exercise_code, 6 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-039' AS workout_code, 'EX_SYS_184' AS exercise_code, 7 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-040' AS workout_code, 'EX_SYS_189' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-040' AS workout_code, 'EX_SYS_190' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-040' AS workout_code, 'EX_SYS_100' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-040' AS workout_code, 'EX_SYS_128' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-040' AS workout_code, 'EX_SYS_143' AS exercise_code, 5 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-040' AS workout_code, 'EX_SYS_180' AS exercise_code, 6 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-040' AS workout_code, 'EX_SYS_181' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-041' AS workout_code, 'EX_SYS_065' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-041' AS workout_code, 'EX_SYS_087' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-041' AS workout_code, 'EX_SYS_098' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-041' AS workout_code, 'EX_SYS_103' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-041' AS workout_code, 'EX_SYS_116' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-041' AS workout_code, 'EX_SYS_123' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-041' AS workout_code, 'EX_SYS_124' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-042' AS workout_code, 'EX_SYS_134' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-042' AS workout_code, 'EX_SYS_135' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-042' AS workout_code, 'EX_SYS_136' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-042' AS workout_code, 'EX_SYS_138' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-042' AS workout_code, 'EX_SYS_144' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-042' AS workout_code, 'EX_SYS_145' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-042' AS workout_code, 'EX_SYS_148' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-043' AS workout_code, 'EX_SYS_174' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-043' AS workout_code, 'EX_SYS_187' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-043' AS workout_code, 'EX_SYS_188' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-043' AS workout_code, 'EX_SYS_001' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-043' AS workout_code, 'EX_SYS_011' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-043' AS workout_code, 'EX_SYS_014' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-043' AS workout_code, 'EX_SYS_018' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-044' AS workout_code, 'EX_SYS_019' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-044' AS workout_code, 'EX_SYS_023' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-044' AS workout_code, 'EX_SYS_033' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-044' AS workout_code, 'EX_SYS_035' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-044' AS workout_code, 'EX_SYS_043' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-044' AS workout_code, 'EX_SYS_055' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-044' AS workout_code, 'EX_SYS_058' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-045' AS workout_code, 'EX_SYS_098' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-045' AS workout_code, 'EX_SYS_103' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-045' AS workout_code, 'EX_SYS_116' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-045' AS workout_code, 'EX_SYS_123' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-045' AS workout_code, 'EX_SYS_124' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-045' AS workout_code, 'EX_SYS_134' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-045' AS workout_code, 'EX_SYS_135' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-046' AS workout_code, 'EX_SYS_136' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-046' AS workout_code, 'EX_SYS_138' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-046' AS workout_code, 'EX_SYS_144' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-046' AS workout_code, 'EX_SYS_145' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-046' AS workout_code, 'EX_SYS_148' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-046' AS workout_code, 'EX_SYS_174' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-046' AS workout_code, 'EX_SYS_187' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-047' AS workout_code, 'EX_SYS_136' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-047' AS workout_code, 'EX_SYS_138' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-047' AS workout_code, 'EX_SYS_144' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-047' AS workout_code, 'EX_SYS_145' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-047' AS workout_code, 'EX_SYS_148' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-047' AS workout_code, 'EX_SYS_174' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-047' AS workout_code, 'EX_SYS_187' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-048' AS workout_code, 'EX_SYS_188' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-048' AS workout_code, 'EX_SYS_028' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-048' AS workout_code, 'EX_SYS_108' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-048' AS workout_code, 'EX_SYS_121' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-048' AS workout_code, 'EX_SYS_161' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-048' AS workout_code, 'EX_SYS_008' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-048' AS workout_code, 'EX_SYS_015' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-049' AS workout_code, 'EX_SYS_027' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-049' AS workout_code, 'EX_SYS_031' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-049' AS workout_code, 'EX_SYS_032' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-049' AS workout_code, 'EX_SYS_039' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-049' AS workout_code, 'EX_SYS_041' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-049' AS workout_code, 'EX_SYS_047' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-049' AS workout_code, 'EX_SYS_049' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-050' AS workout_code, 'EX_SYS_071' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-050' AS workout_code, 'EX_SYS_072' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-050' AS workout_code, 'EX_SYS_075' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-050' AS workout_code, 'EX_SYS_077' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-050' AS workout_code, 'EX_SYS_078' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-050' AS workout_code, 'EX_SYS_084' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-050' AS workout_code, 'EX_SYS_095' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-051' AS workout_code, 'EX_SYS_144' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-051' AS workout_code, 'EX_SYS_145' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-051' AS workout_code, 'EX_SYS_148' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-051' AS workout_code, 'EX_SYS_174' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-051' AS workout_code, 'EX_SYS_187' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-051' AS workout_code, 'EX_SYS_188' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-051' AS workout_code, 'EX_SYS_028' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-052' AS workout_code, 'EX_SYS_108' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-052' AS workout_code, 'EX_SYS_121' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-052' AS workout_code, 'EX_SYS_161' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-052' AS workout_code, 'EX_SYS_008' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-052' AS workout_code, 'EX_SYS_015' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-052' AS workout_code, 'EX_SYS_027' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-052' AS workout_code, 'EX_SYS_031' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-053' AS workout_code, 'EX_SYS_018' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-053' AS workout_code, 'EX_SYS_019' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-053' AS workout_code, 'EX_SYS_023' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-053' AS workout_code, 'EX_SYS_033' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-053' AS workout_code, 'EX_SYS_035' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-053' AS workout_code, 'EX_SYS_043' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-053' AS workout_code, 'EX_SYS_055' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-054' AS workout_code, 'EX_SYS_058' AS exercise_code, 1 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-054' AS workout_code, 'EX_SYS_064' AS exercise_code, 2 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-054' AS workout_code, 'EX_SYS_082' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-054' AS workout_code, 'EX_SYS_083' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-054' AS workout_code, 'EX_SYS_092' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-054' AS workout_code, 'EX_SYS_093' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-054' AS workout_code, 'EX_SYS_096' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-055' AS workout_code, 'EX_SYS_108' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-055' AS workout_code, 'EX_SYS_121' AS exercise_code, 2 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-055' AS workout_code, 'EX_SYS_161' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-055' AS workout_code, 'EX_SYS_156' AS exercise_code, 4 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-055' AS workout_code, 'EX_SYS_002' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-055' AS workout_code, 'EX_SYS_007' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-055' AS workout_code, 'EX_SYS_012' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-056' AS workout_code, 'EX_SYS_020' AS exercise_code, 1 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-056' AS workout_code, 'EX_SYS_040' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-056' AS workout_code, 'EX_SYS_001' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-056' AS workout_code, 'EX_SYS_011' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-056' AS workout_code, 'EX_SYS_014' AS exercise_code, 5 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-056' AS workout_code, 'EX_SYS_018' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-056' AS workout_code, 'EX_SYS_019' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-057' AS workout_code, 'EX_SYS_009' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-057' AS workout_code, 'EX_SYS_010' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-057' AS workout_code, 'EX_SYS_013' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-057' AS workout_code, 'EX_SYS_017' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-057' AS workout_code, 'EX_SYS_021' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-057' AS workout_code, 'EX_SYS_022' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-057' AS workout_code, 'EX_SYS_024' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-058' AS workout_code, 'EX_SYS_025' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds
) v
JOIN workout_entries w ON w.code = v.workout_code
JOIN exercises e ON e.code = v.exercise_code
WHERE NOT EXISTS (
    SELECT 1 FROM workout_exercises we
    WHERE we.workout_id = w.id AND we.exercise_id = e.id AND we.display_order = v.display_order
);

INSERT INTO workout_exercises (workout_id, exercise_id, display_order, sets, reps, duration_seconds, rest_seconds)
SELECT w.id, e.id, v.display_order, v.sets, v.reps, v.duration_seconds, v.rest_seconds
FROM (
    SELECT 'WO-LIB-058' AS workout_code, 'EX_SYS_030' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-058' AS workout_code, 'EX_SYS_036' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-058' AS workout_code, 'EX_SYS_037' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-058' AS workout_code, 'EX_SYS_038' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-058' AS workout_code, 'EX_SYS_042' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-058' AS workout_code, 'EX_SYS_044' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-059' AS workout_code, 'EX_SYS_045' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-059' AS workout_code, 'EX_SYS_048' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-059' AS workout_code, 'EX_SYS_051' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-059' AS workout_code, 'EX_SYS_052' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-059' AS workout_code, 'EX_SYS_053' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-059' AS workout_code, 'EX_SYS_056' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-059' AS workout_code, 'EX_SYS_057' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-060' AS workout_code, 'EX_SYS_061' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-060' AS workout_code, 'EX_SYS_062' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-060' AS workout_code, 'EX_SYS_063' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-060' AS workout_code, 'EX_SYS_065' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-060' AS workout_code, 'EX_SYS_068' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-060' AS workout_code, 'EX_SYS_069' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-060' AS workout_code, 'EX_SYS_076' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-061' AS workout_code, 'EX_SYS_049' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-061' AS workout_code, 'EX_SYS_071' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-061' AS workout_code, 'EX_SYS_072' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-061' AS workout_code, 'EX_SYS_074' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-061' AS workout_code, 'EX_SYS_075' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-061' AS workout_code, 'EX_SYS_077' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-061' AS workout_code, 'EX_SYS_078' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-062' AS workout_code, 'EX_SYS_079' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-062' AS workout_code, 'EX_SYS_081' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-062' AS workout_code, 'EX_SYS_084' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-062' AS workout_code, 'EX_SYS_095' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-062' AS workout_code, 'EX_SYS_100' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-062' AS workout_code, 'EX_SYS_106' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-062' AS workout_code, 'EX_SYS_107' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-063' AS workout_code, 'EX_SYS_150' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-063' AS workout_code, 'EX_SYS_166' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-063' AS workout_code, 'EX_SYS_169' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-063' AS workout_code, 'EX_SYS_171' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-063' AS workout_code, 'EX_SYS_173' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-063' AS workout_code, 'EX_SYS_176' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-063' AS workout_code, 'EX_SYS_178' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-064' AS workout_code, 'EX_SYS_179' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-064' AS workout_code, 'EX_SYS_182' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-064' AS workout_code, 'EX_SYS_185' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-064' AS workout_code, 'EX_SYS_186' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-064' AS workout_code, 'EX_SYS_002' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-064' AS workout_code, 'EX_SYS_003' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-064' AS workout_code, 'EX_SYS_004' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-065' AS workout_code, 'EX_SYS_007' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-065' AS workout_code, 'EX_SYS_009' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-065' AS workout_code, 'EX_SYS_010' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-065' AS workout_code, 'EX_SYS_012' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-065' AS workout_code, 'EX_SYS_013' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-065' AS workout_code, 'EX_SYS_017' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-065' AS workout_code, 'EX_SYS_020' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-066' AS workout_code, 'EX_SYS_035' AS exercise_code, 1 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-066' AS workout_code, 'EX_SYS_043' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-066' AS workout_code, 'EX_SYS_046' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-066' AS workout_code, 'EX_SYS_055' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-066' AS workout_code, 'EX_SYS_058' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-066' AS workout_code, 'EX_SYS_059' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-066' AS workout_code, 'EX_SYS_060' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-067' AS workout_code, 'EX_SYS_010' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-067' AS workout_code, 'EX_SYS_013' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-067' AS workout_code, 'EX_SYS_017' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-067' AS workout_code, 'EX_SYS_021' AS exercise_code, 4 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-067' AS workout_code, 'EX_SYS_022' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-067' AS workout_code, 'EX_SYS_024' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-067' AS workout_code, 'EX_SYS_025' AS exercise_code, 7 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-068' AS workout_code, 'EX_SYS_030' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-068' AS workout_code, 'EX_SYS_036' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-068' AS workout_code, 'EX_SYS_037' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-068' AS workout_code, 'EX_SYS_038' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-068' AS workout_code, 'EX_SYS_042' AS exercise_code, 5 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-068' AS workout_code, 'EX_SYS_044' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-068' AS workout_code, 'EX_SYS_045' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-069' AS workout_code, 'EX_SYS_064' AS exercise_code, 1 AS display_order, 4 AS sets, NULL AS reps, 40 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-069' AS workout_code, 'EX_SYS_066' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-069' AS workout_code, 'EX_SYS_067' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-069' AS workout_code, 'EX_SYS_080' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-069' AS workout_code, 'EX_SYS_082' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-069' AS workout_code, 'EX_SYS_083' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-069' AS workout_code, 'EX_SYS_090' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-070' AS workout_code, 'EX_SYS_092' AS exercise_code, 1 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-070' AS workout_code, 'EX_SYS_093' AS exercise_code, 2 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-070' AS workout_code, 'EX_SYS_096' AS exercise_code, 3 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-070' AS workout_code, 'EX_SYS_097' AS exercise_code, 4 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-070' AS workout_code, 'EX_SYS_102' AS exercise_code, 5 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-070' AS workout_code, 'EX_SYS_105' AS exercise_code, 6 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-070' AS workout_code, 'EX_SYS_111' AS exercise_code, 7 AS display_order, 4 AS sets, 8 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-071' AS workout_code, 'EX_SYS_016' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-071' AS workout_code, 'EX_SYS_018' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-071' AS workout_code, 'EX_SYS_019' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-071' AS workout_code, 'EX_SYS_023' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-071' AS workout_code, 'EX_SYS_033' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-071' AS workout_code, 'EX_SYS_034' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-071' AS workout_code, 'EX_SYS_035' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-072' AS workout_code, 'EX_SYS_043' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-072' AS workout_code, 'EX_SYS_046' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-072' AS workout_code, 'EX_SYS_055' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-072' AS workout_code, 'EX_SYS_058' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-072' AS workout_code, 'EX_SYS_059' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-072' AS workout_code, 'EX_SYS_060' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-072' AS workout_code, 'EX_SYS_064' AS exercise_code, 7 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-073' AS workout_code, 'EX_SYS_067' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-073' AS workout_code, 'EX_SYS_082' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-073' AS workout_code, 'EX_SYS_083' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-073' AS workout_code, 'EX_SYS_092' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-073' AS workout_code, 'EX_SYS_093' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-073' AS workout_code, 'EX_SYS_096' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-073' AS workout_code, 'EX_SYS_097' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-074' AS workout_code, 'EX_SYS_102' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-074' AS workout_code, 'EX_SYS_105' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-074' AS workout_code, 'EX_SYS_112' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-074' AS workout_code, 'EX_SYS_113' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-074' AS workout_code, 'EX_SYS_114' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-074' AS workout_code, 'EX_SYS_119' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-074' AS workout_code, 'EX_SYS_125' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-075' AS workout_code, 'EX_SYS_005' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-075' AS workout_code, 'EX_SYS_006' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-075' AS workout_code, 'EX_SYS_011' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-075' AS workout_code, 'EX_SYS_014' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-075' AS workout_code, 'EX_SYS_016' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-075' AS workout_code, 'EX_SYS_018' AS exercise_code, 6 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-075' AS workout_code, 'EX_SYS_019' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-076' AS workout_code, 'EX_SYS_023' AS exercise_code, 1 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-076' AS workout_code, 'EX_SYS_033' AS exercise_code, 2 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-076' AS workout_code, 'EX_SYS_034' AS exercise_code, 3 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-076' AS workout_code, 'EX_SYS_035' AS exercise_code, 4 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-076' AS workout_code, 'EX_SYS_043' AS exercise_code, 5 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-076' AS workout_code, 'EX_SYS_046' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 20 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-076' AS workout_code, 'EX_SYS_055' AS exercise_code, 7 AS display_order, 3 AS sets, 10 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-077' AS workout_code, 'EX_SYS_148' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-077' AS workout_code, 'EX_SYS_170' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-077' AS workout_code, 'EX_SYS_174' AS exercise_code, 3 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-077' AS workout_code, 'EX_SYS_177' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-077' AS workout_code, 'EX_SYS_183' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-077' AS workout_code, 'EX_SYS_184' AS exercise_code, 6 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-077' AS workout_code, 'EX_SYS_187' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-078' AS workout_code, 'EX_SYS_188' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-078' AS workout_code, 'EX_SYS_189' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-078' AS workout_code, 'EX_SYS_190' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-078' AS workout_code, 'EX_SYS_192' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-078' AS workout_code, 'EX_SYS_196' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-078' AS workout_code, 'EX_SYS_028' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-078' AS workout_code, 'EX_SYS_108' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-079' AS workout_code, 'EX_SYS_121' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-079' AS workout_code, 'EX_SYS_143' AS exercise_code, 2 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-079' AS workout_code, 'EX_SYS_161' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-079' AS workout_code, 'EX_SYS_180' AS exercise_code, 4 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-079' AS workout_code, 'EX_SYS_181' AS exercise_code, 5 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-079' AS workout_code, 'EX_SYS_191' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-079' AS workout_code, 'EX_SYS_008' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-080' AS workout_code, 'EX_SYS_123' AS exercise_code, 1 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-080' AS workout_code, 'EX_SYS_124' AS exercise_code, 2 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-080' AS workout_code, 'EX_SYS_126' AS exercise_code, 3 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-080' AS workout_code, 'EX_SYS_132' AS exercise_code, 4 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-080' AS workout_code, 'EX_SYS_134' AS exercise_code, 5 AS display_order, 3 AS sets, NULL AS reps, 30 AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-080' AS workout_code, 'EX_SYS_135' AS exercise_code, 6 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds UNION ALL
    SELECT 'WO-LIB-080' AS workout_code, 'EX_SYS_136' AS exercise_code, 7 AS display_order, 3 AS sets, 12 AS reps, NULL AS duration_seconds, 60 AS rest_seconds
) v
JOIN workout_entries w ON w.code = v.workout_code
JOIN exercises e ON e.code = v.exercise_code
WHERE NOT EXISTS (
    SELECT 1 FROM workout_exercises we
    WHERE we.workout_id = w.id AND we.exercise_id = e.id AND we.display_order = v.display_order
);
