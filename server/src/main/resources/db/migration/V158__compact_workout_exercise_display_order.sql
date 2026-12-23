-- Dọn khoảng trống của `workout_exercises.display_order`.
--
-- `WorkoutEntry.exercises` là `@ElementCollection` + `@OrderColumn(display_order)`.
-- Khi thứ tự bị hở (0, 2, 4 ...), Hibernate vẫn tạo phần tử ở mọi chỉ số trong
-- khoảng [0, max] -> các chỉ số thiếu trở thành phần tử NULL trong List.
-- Bất kỳ đoạn code nào duyệt danh sách mà không kiểm tra null đều ném
-- NullPointerException -> API trả 500 (thư viện workout, dashboard member,
-- trang quản lý workout của content manager).
--
-- Khoá của bảng là (workout_id, display_order) và display_order nằm trong khoá,
-- nên không thể UPDATE thẳng sang giá trị mới (đụng dòng chưa xử lý). Dùng giá
-- trị ÂM trung gian giống V147: mỗi workout chỉ dịch Xuống nên dải âm luôn trống.

CREATE TEMPORARY TABLE tmp_reorder_v158 AS
SELECT workout_id,
       display_order AS old_order,
       ROW_NUMBER() OVER (PARTITION BY workout_id ORDER BY display_order) - 1 AS new_order
FROM workout_exercises;

-- Bước 1: dồn sang dải âm (không trùng khoá với dòng còn ở dải dương).
UPDATE workout_exercises we
JOIN tmp_reorder_v158 t
  ON t.workout_id = we.workout_id AND t.old_order = we.display_order
SET we.display_order = -(t.new_order + 1);

-- Bước 2: chuyển về thứ tự 0-based liên tục.
UPDATE workout_exercises we
JOIN tmp_reorder_v158 t
  ON t.workout_id = we.workout_id AND we.display_order = -(t.new_order + 1)
SET we.display_order = t.new_order;

DROP TEMPORARY TABLE tmp_reorder_v158;
