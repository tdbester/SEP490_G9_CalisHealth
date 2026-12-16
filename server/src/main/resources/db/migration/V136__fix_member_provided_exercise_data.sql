-- Gan lai nhom co cho 50 bai member-provided (MEM_001..MEM_050) va don rac docx
-- trong MEM_050.execution_steps.
--
-- Vi sao can: V125 chen exercise_muscle_groups TRUOC khi tao 50 bai MEM_* (khoi
-- seed muscle groups nam o dong ~796, con khoi INSERT bai MEM nam o dong ~1054),
-- nen cau JOIN theo exercise_code khong khop duoc bai nao -> ca 50 bai deu
-- khong co nhom co, trong khi bai MPV_* (tao o migration khac) van du.
--
-- MEM_050 co them rac metadata cua file .docx bi noi vao execution_steps:
--   "... [ENTRIES] [Content_Types].xml, word/document.xml, ..."
-- Cat bo phan tu "[ENTRIES]" tro di.

-- 1) Nhom co: chi them khi chua co, de chay lai khong bi trung.
INSERT INTO exercise_muscle_groups (exercise_id, muscle_group_id)
SELECT e.id, mg.id
FROM (
  SELECT 'MEM_001' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_001' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_002' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_002' AS exercise_code, 'Glutes' AS muscle_name
  UNION ALL
  SELECT 'MEM_003' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_004' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_004' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_005' AS exercise_code, 'Glutes' AS muscle_name
  UNION ALL
  SELECT 'MEM_005' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_006' AS exercise_code, 'Glutes' AS muscle_name
  UNION ALL
  SELECT 'MEM_006' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_007' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_007' AS exercise_code, 'Glutes' AS muscle_name
  UNION ALL
  SELECT 'MEM_008' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_008' AS exercise_code, 'Glutes' AS muscle_name
  UNION ALL
  SELECT 'MEM_009' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_009' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_010' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_011' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_011' AS exercise_code, 'Glutes' AS muscle_name
  UNION ALL
  SELECT 'MEM_012' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_013' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_013' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_014' AS exercise_code, 'Chest' AS muscle_name
  UNION ALL
  SELECT 'MEM_014' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_015' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_015' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_016' AS exercise_code, 'Full body' AS muscle_name
  UNION ALL
  SELECT 'MEM_017' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_017' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_018' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_018' AS exercise_code, 'Glutes' AS muscle_name
  UNION ALL
  SELECT 'MEM_018' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_019' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_019' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_020' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_020' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_021' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_021' AS exercise_code, 'Glutes' AS muscle_name
  UNION ALL
  SELECT 'MEM_022' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_022' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_023' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_023' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_024' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_024' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_025' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_026' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_027' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_028' AS exercise_code, 'Full body' AS muscle_name
  UNION ALL
  SELECT 'MEM_029' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_030' AS exercise_code, 'Chest' AS muscle_name
  UNION ALL
  SELECT 'MEM_030' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_031' AS exercise_code, 'Full body' AS muscle_name
  UNION ALL
  SELECT 'MEM_032' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_032' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_033' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_033' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_034' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_034' AS exercise_code, 'Glutes' AS muscle_name
  UNION ALL
  SELECT 'MEM_035' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_036' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_036' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_037' AS exercise_code, 'Glutes' AS muscle_name
  UNION ALL
  SELECT 'MEM_037' AS exercise_code, 'Legs' AS muscle_name
  UNION ALL
  SELECT 'MEM_038' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_039' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_039' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_040' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_041' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_042' AS exercise_code, 'Chest' AS muscle_name
  UNION ALL
  SELECT 'MEM_042' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_043' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_044' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_044' AS exercise_code, 'Arms' AS muscle_name
  UNION ALL
  SELECT 'MEM_045' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_045' AS exercise_code, 'Back' AS muscle_name
  UNION ALL
  SELECT 'MEM_046' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_046' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_047' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_048' AS exercise_code, 'Shoulders' AS muscle_name
  UNION ALL
  SELECT 'MEM_049' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_050' AS exercise_code, 'Core' AS muscle_name
  UNION ALL
  SELECT 'MEM_050' AS exercise_code, 'Back' AS muscle_name
) s
JOIN exercises e ON e.code = s.exercise_code
JOIN muscle_groups mg ON mg.name = s.muscle_name
WHERE NOT EXISTS (
    SELECT 1 FROM exercise_muscle_groups existing
    WHERE existing.exercise_id = e.id AND existing.muscle_group_id = mg.id
);

-- 2) MEM_050: bo rac docx nam sau "[ENTRIES]".
UPDATE exercises
SET execution_steps = TRIM(TRAILING '\n' FROM TRIM(SUBSTRING_INDEX(execution_steps, '[ENTRIES]', 1))),
    updated_at = NOW(6)
WHERE code = 'MEM_050'
  AND execution_steps LIKE '%[ENTRIES]%';
