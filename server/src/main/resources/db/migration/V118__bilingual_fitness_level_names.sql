-- Ten level song ngu.
--
-- Level la cau hinh dong: content manager tu dat ten trong "Level & Benchmark Criteria"
-- (vd Beginner, Intermediate, hoac mot ten rieng cua tung co so). Client chi nhan duoc
-- CHUOI TEN, khong biet do la level mac dinh hay ten tu dat, nen khong the dich bang
-- tu dien client duoc.
--
-- Vi vay luu ban dich ngay canh ten goc: cot name_vi de NULL khi chua dich, API tra null
-- va front-end roi ve name (cung nguyen tac voi exercises.name_vi o V117).

ALTER TABLE fitness_levels
  ADD COLUMN name_vi VARCHAR(50) DEFAULT NULL AFTER name;

-- Ban dich cho 4 level mac dinh. Level do CM tu dat thi de trong.
UPDATE fitness_levels SET name_vi = 'Người mới'      WHERE UPPER(name) = 'BEGINNER';
UPDATE fitness_levels SET name_vi = 'Trung cấp'      WHERE UPPER(name) = 'INTERMEDIATE';
UPDATE fitness_levels SET name_vi = 'Nâng cao'       WHERE UPPER(name) = 'ADVANCED';
UPDATE fitness_levels SET name_vi = 'Chuyên gia'     WHERE UPPER(name) = 'EXPERT';
