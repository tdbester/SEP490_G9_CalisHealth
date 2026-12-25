-- V162: lưu dữ liệu THẬT theo từng set để lịch sử tập & assessment khớp màn kết quả.
-- planned_*: mục tiêu đã giao cho buổi tập (số hiệp, rep/giây mỗi hiệp, nghỉ kế hoạch).
-- final_accuracy: accuracy CUỐI của bài ở màn kết quả (trung bình % hoàn thành từng set
--   theo mục tiêu, đã trừ phạt form) do client tính và gửi lên; server vẫn tự tính
--   planned_accuracy từ số đếm thô để đối chiếu/khi client cũ không gửi final.
-- rest_seconds_actual: thời gian nghỉ THẬT giữa các hiệp (đo bằng số giây member ở lại
--   màn nghỉ), không suy từ mốc giờ bắt đầu/kết thúc buổi.

ALTER TABLE session_exercise_results
    ADD COLUMN planned_sets INT NULL,
    ADD COLUMN planned_reps_per_set INT NULL,
    ADD COLUMN planned_seconds_per_set INT NULL,
    ADD COLUMN planned_rest_seconds INT NULL,
    ADD COLUMN rest_seconds_actual INT NULL,
    ADD COLUMN planned_accuracy DECIMAL(6,3) NULL,
    ADD COLUMN final_accuracy DECIMAL(6,3) NULL;

ALTER TABLE session_set_results
    ADD COLUMN elapsed_seconds INT NULL,
    ADD COLUMN rest_seconds_before INT NULL;

ALTER TABLE workout_sessions
    ADD COLUMN rest_seconds_actual INT NULL;
