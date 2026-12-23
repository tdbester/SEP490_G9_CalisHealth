-- V160: Don cac dong bai tap rac "__MEDIA_TMP_*" con sot lai trong thu vien.
--
-- BOI CANH:
--   Luc import thu vien member-provided, he thong tao ra cac dong placeholder
--   ten "__MEDIA_TMP_n__" chi de gan video tam. Bai that (MEM_051..MEM_067)
--   da duoc tao kem du lieu day du, nen cac dong placeholder nay la du thua:
--     * moderation_status = INACTIVE
--     * instructions / execution_steps rong (chi co chu "tmp")
--     * khong workout nao dung (workout_exercises = 0)
--     * video_url TRUNG voi bai that dang ACTIVE
--
-- AN TOAN:
--   * KHONG xoa media_files: cung mot video_url dang duoc bai that su dung.
--   * Chi xoa dong placeholder + du lieu phu thuoc cua chinh chung
--     (reference frames/reps/muscle groups) sau khi da xac nhan bai that
--     giu lai du lieu tuong duong.
--   * Cac dong "__MEDIA_TMP_*" da o trang thai DELETED tu truoc khong bi dung toi.
--
-- Rollback: khong the khoi phuc du lieu da xoa. Chay tren ban sao truoc.

-- 1) Du lieu phu thuoc cua placeholder.
DELETE FROM exercise_reference_frames
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code BETWEEN 'EX_5719' AND 'EX_5736'
      AND name LIKE '\_\_MEDIA\_TMP\_%'
);

DELETE FROM exercise_reference_reps
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code BETWEEN 'EX_5719' AND 'EX_5736'
      AND name LIKE '\_\_MEDIA\_TMP\_%'
);

DELETE FROM exercise_muscle_groups
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code BETWEEN 'EX_5719' AND 'EX_5736'
      AND name LIKE '\_\_MEDIA\_TMP\_%'
);

-- 2) Ban than cac dong placeholder.
DELETE FROM exercises
WHERE code BETWEEN 'EX_5719' AND 'EX_5736'
  AND name LIKE '\_\_MEDIA\_TMP\_%'
  AND moderation_status = 'INACTIVE';
