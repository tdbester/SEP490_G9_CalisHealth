-- V95: Xoá cac bai tap + workout THU NGHIEM (ten "DEMO_...") khoi he thong.
--
-- BOI CANH
--   De thu nghiem tinh diem theo video demo, da tao loat bai tap co ten tien
--   "DEMO_" (vidu "DEMO_Tempo push-up", "DEMO_Bodyweight squat"...) cung cac
--   workout cong dong "DEMO_...". Day KHONG phai du lieu that cua he thong:
--   cac thanh vien se tu dua bai tap + video demo that vao he thong de van
--   hanh sau khi code duoc merge.
--
--   He thong moi CHAM DIEM 100% THEO VIDEO DEMO. Bai tap chua co video demo
--   duyet -> diem = null (chua cham duoc). Do do, giu lai cac bai tap thu
--   nghiem khong giup gi cho van hanh — chi gay nhieu.
--
-- GIAI PHAP
--   1) Soft delete 22 bai tap thu nghiem:
--        - 21 bai co code CU_19..CU_26, CU_34, CU_225..CU_235 (ten "DEMO_...")
--        - 1 bai rac "aaaaaa" (EX_236)
--      -> moderation_status = 'DELETED' + active = 0 + has_reference = 0
--      -> dong `exercises` van con de giu LICH SU TAP cua member
--         (session_exercise_results join duoc, FK la RESTRICT).
--   2) Soft delete 4 workout cong dong chi chua bai tap thu nghiem:
--      LIB-DEMO-COMM-01 / COMM-02 / COMM-03 / PERSONAL-01.
--      Cac workout CUS_* (ten "DEMO_...") KHONG xoá — chung chua bai tap HE
--      THONG that (EX_1, EX_4...) nen van dung cho member.
--   3) Don du lieu phu thuoc cua cac bai bi xoá:
--      form_rules, progression_rules, exercise_reference_*,
--      exercise_muscle_groups, workout_exercises, benchmark_criteria,
--      exercise_physiology_profiles, workout_plan_items.
--      KHONG xoa session_exercise_results (lich su tap cua member).
--
-- IDEMPOTENT
--   Dung dieu kien tren `code` / `name` nen chay lai nhieu lan khong doi gi.

-- ============================================================
-- 1) Soft delete bai tap thu nghiem
-- ============================================================
UPDATE exercises
SET moderation_status = 'DELETED',
    active = 0,
    has_reference = 0,
    share_with_community = 0
WHERE code IN (
    'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
    'CU_25', 'CU_26', 'CU_34',
    'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
    'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235'
);

-- Bai rac "aaaaaa" (tao khi thu nghiem upload video demo).
UPDATE exercises
SET moderation_status = 'DELETED',
    active = 0,
    has_reference = 0,
    share_with_community = 0
WHERE code = 'EX_236'
  AND UPPER(COALESCE(moderation_status, '')) <> 'DELETED';

-- ============================================================
-- 2) Soft delete workout cong dung chi bai tap thu nghiem
-- ============================================================
UPDATE workout_entries
SET moderation_status = 'DELETED',
    template_status = 'ARCHIVED'
WHERE code IN (
    'LIB-DEMO-COMM-01',
    'LIB-DEMO-COMM-02',
    'LIB-DEMO-COMM-03',
    'LIB-DEMO-PERSONAL-01'
);

-- ============================================================
-- 3) Don du lieu phu thuoc cua bai tap vua xoa
-- ============================================================
-- 3a) Luoi tap va buoc chuyen dong cua video demo (chi co o bai thu nghiem).
DELETE FROM exercise_reference_frames
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code IN (
        'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
        'CU_25', 'CU_26', 'CU_34',
        'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
        'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235',
        'EX_236'
    )
);

DELETE FROM exercise_reference_reps
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code IN (
        'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
        'CU_25', 'CU_26', 'CU_34',
        'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
        'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235',
        'EX_236'
    )
);

-- 3b) Rule chuyen muc va rule tien trinh.
DELETE FROM form_rules
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code IN (
        'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
        'CU_25', 'CU_26', 'CU_34',
        'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
        'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235',
        'EX_236'
    )
);

DELETE FROM progression_rules
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code IN (
        'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
        'CU_25', 'CU_26', 'CU_34',
        'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
        'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235',
        'EX_236'
    )
   OR prerequisite_exercise_id IN (
       SELECT id FROM exercises
       WHERE code IN (
           'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
           'CU_25', 'CU_26', 'CU_34',
           'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
           'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235',
           'EX_236'
       )
   )
);

-- 3c) Nhom co bac, tieu chu benchmark, ho so sinh ly, muc ke hoach tap.
DELETE FROM exercise_muscle_groups
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code IN (
        'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
        'CU_25', 'CU_26', 'CU_34',
        'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
        'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235',
        'EX_236'
    )
);

DELETE FROM benchmark_criteria
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code IN (
        'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
        'CU_25', 'CU_26', 'CU_34',
        'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
        'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235',
        'EX_236'
    )
);

DELETE FROM exercise_physiology_profiles
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code IN (
        'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
        'CU_25', 'CU_26', 'CU_34',
        'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
        'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235',
        'EX_236'
    )
);

DELETE FROM workout_plan_items
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code IN (
        'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
        'CU_25', 'CU_26', 'CU_34',
        'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
        'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235',
        'EX_236'
    )
);

-- 3d) Bai tap khong con trong workout nao -> go khoi workout.
DELETE FROM workout_exercises
WHERE exercise_id IN (
    SELECT id FROM exercises
    WHERE code IN (
        'CU_19', 'CU_20', 'CU_21', 'CU_22', 'CU_23', 'CU_24',
        'CU_25', 'CU_26', 'CU_34',
        'CU_225', 'CU_226', 'CU_227', 'CU_228', 'CU_229', 'CU_230',
        'CU_231', 'CU_232', 'CU_233', 'CU_234', 'CU_235',
        'EX_236'
    )
);

-- ============================================================
-- 4) Ghi chu
-- ============================================================
-- `session_exercise_results` / `session_set_results` KHONG bi xoa:
--   day la lich su tap cua member, phai giu nguyen de member xem lai
--   ket qua cua nhung lan tap da qua (va FK `fk_session_exercise_results_exercise`
--   la RESTRICT nen khong the xoa dong bai tap).
--
-- Cac bai tap nay se khong xuat hien trong:
--   - thu vien bai tap (loc theo `moderation_status <> 'DELETED'`),
--   - danh sach bai cua Content Manager,
--   - ke hoach tap cua member.
-- Thanh vien se dua bai tap + video demo THAT vao he thong de van hanh sau.
