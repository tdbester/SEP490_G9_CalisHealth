-- Bo nhom chuyen dong (movement_group) cua Tat ca bai CUSTOM.
--
-- LY DO: form tao bai cua member KHONG co field chon nhom chuyen dong
-- (CreatePersonalExercisePage luon gui movementGroup = null). Truoc day
-- PersonalExerciseService.applyMovementGroup() tu suy ra tu ten bai -> tao ra
-- gia tri ma member khong khai bao va co the sai (vd "Chin-up Negative" bi gan
-- PUSH). Chuc nang cham form khi tap khong dung field nay: no doi chieu truc
-- tiep voi quay dao MediaPipe tu video demo (exercise_reference_frames).
--
-- Gia tri duoc set NULL thay vi xoa cot: cot van dung cho bai SYSTEM do CM
-- nhap/qua trinh seed, va cac form rule preset cua he thong.

UPDATE exercises
SET movement_group = NULL,
    updated_at = NOW(6)
WHERE source = 'CUSTOM'
  AND movement_group IS NOT NULL;
