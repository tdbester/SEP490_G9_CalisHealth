-- V152: Chuan hoa ma dung cu xà keo va don sach daily plan template.
--
-- 1) PULLUP_BARS va PULL_UP_BAR la HAI MA cho cung mot dung cu. Chuan hoa tat ca
--    ve PULL_UP_BAR; giu PULLUP_BARS nhu alias trong code de doc du lieu cu.
--
-- 2) Cac workout PULL mac dinh toan can xà keo / dung cu khac. Tao ban
--    bodyweight tuong duong va gan vao daily_plan_template_days de du lieu thô
--    cung khong con bai lech voi profile "khong co dung cu".
--    Ban goc van giu lai (ARCHIVED) de lich su khong bi vo.
--    Viec loc that theo tung member van duoc thuc hien o runtime thong qua
--    EquipmentAdapterService strict mode (builder + workout detail).

START TRANSACTION;

-- ---------------------------------------------------------------- 1) ma xà keo
UPDATE exercises
SET equipment = 'PULL_UP_BAR', updated_at = NOW(6)
WHERE equipment = 'PULLUP_BARS';

UPDATE equipment_substitutions
SET required_equipment = 'PULL_UP_BAR'
WHERE required_equipment = 'PULLUP_BARS';

-- Gop 2 dong option trung: giu dong PULL_UP_BAR, xoa dong PULLUP_BARS.
DELETE o FROM assessment_options o
JOIN assessment_options keep ON keep.question_id = o.question_id
                            AND keep.option_code = 'PULL_UP_BAR'
WHERE o.option_code = 'PULLUP_BARS';

UPDATE assessment_options
SET option_code = 'PULL_UP_BAR',
    option_label = 'Pull-up bar',
    option_label_vi = 'Xà kéo'
WHERE option_code = 'PULLUP_BARS';

UPDATE member_profiles
SET available_equipment = REPLACE(available_equipment, '"PULLUP_BARS"', '"PULL_UP_BAR"')
WHERE available_equipment LIKE '%PULLUP_BARS%';

-- ----------------------------------------------- 2) workout PULL ban bodyweight
-- Danh sach workout PULL can ban bodyweight: nhung workout co it nhat 1 bai khong
-- phai bodyweight (can xà keo / band / bench).
DROP TABLE IF EXISTS tmp_bw_pull_workouts_v149;
CREATE TABLE tmp_bw_pull_workouts_v149 (
    original_id BIGINT NOT NULL,
    original_code VARCHAR(40) NOT NULL,
    new_id BIGINT NOT NULL,
    PRIMARY KEY (original_id)
) ENGINE=InnoDB;

-- Tao workout moi tu workout goc, danh dau ARCHIVED de khong xuat hien trong library.
INSERT INTO workout_entries
    (code, name, name_vi, description, description_vi, type, level,
     created_by, updated_at, source, days_per_week, day_sequence,
     template_status, is_shared_with_community, moderation_status,
     total_sets, estimated_duration, created_at)
SELECT CONCAT(w.code, '-BW'),
       CONCAT(w.name, ' (Bodyweight)'),
       CONCAT(w.name_vi, ' (Không dụng cụ)'),
       w.description, w.description_vi, w.type, w.level,
       w.created_by, NOW(6), w.source, w.days_per_week, w.day_sequence,
       'ARCHIVED', 0, w.moderation_status, w.total_sets, w.estimated_duration, NOW(6)
FROM workout_entries w
WHERE w.code LIKE 'WO-MIN-%-PULL-%'
  AND EXISTS (SELECT 1 FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id
              WHERE we.workout_id = w.id AND e.equipment <> 'BODYWEIGHT_ONLY')
  AND NOT EXISTS (SELECT 1 FROM workout_entries e WHERE e.code = CONCAT(w.code, '-BW'));

-- Nap lai bang anh xa sau khi tao workout moi.
INSERT INTO tmp_bw_pull_workouts_v149 (original_id, original_code, new_id)
SELECT w.id, w.code, n.id
FROM workout_entries w
JOIN workout_entries n ON n.code = CONCAT(w.code, '-BW')
WHERE w.code LIKE 'WO-MIN-%-PULL-%'
  AND NOT EXISTS (SELECT 1 FROM tmp_bw_pull_workouts_v149 m WHERE m.original_id = w.id);

-- Copy bai tap: bai bodyweight giu nguyen; bai can dung cu thay bang bai bodyweight
-- tuong duong (uu tien bang equipment_substitutions, theo priority thap nhat).
INSERT INTO workout_exercises (workout_id, exercise_id, display_order)
SELECT mw.new_id,
       CASE WHEN e.equipment = 'BODYWEIGHT_ONLY' THEN e.id
            ELSE (SELECT r.id
                  FROM equipment_substitutions s
                  JOIN exercises r ON r.code = s.replacement_code
                  WHERE s.exercise_code = e.code
                    AND s.status = 'ACTIVE'
                    AND s.relation_type = 'EQUIPMENT_VARIANT'
                    AND r.equipment = 'BODYWEIGHT_ONLY'
                  ORDER BY s.priority ASC LIMIT 1)
       END,
       we.display_order
FROM tmp_bw_pull_workouts_v149 mw
JOIN workout_exercises we ON we.workout_id = mw.original_id
JOIN exercises e ON e.id = we.exercise_id
WHERE NOT EXISTS (SELECT 1 FROM workout_exercises we2
                  WHERE we2.workout_id = mw.new_id AND we2.display_order = we.display_order);

-- Gan template sang ban bodyweight.
UPDATE daily_plan_template_days d
JOIN tmp_bw_pull_workouts_v149 mw ON mw.original_id = d.workout_id
SET d.workout_id = mw.new_id;

DROP TABLE IF EXISTS tmp_bw_pull_workouts_v149;

COMMIT;
