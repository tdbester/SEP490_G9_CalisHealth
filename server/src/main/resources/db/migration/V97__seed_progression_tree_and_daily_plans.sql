-- V97: Dung lai Cay tien trinh Calisthenics va xay dung lai
-- Daily Training Plan theo (cap do, muc tieu, so buoi/tuan).
--
-- BOI CANH
--   - V96 da xoa toan bo bai tap va form_rules. 58 bai tap moi (EX_239..EX_296)
--     duoc import tu "Exercise seed information.docx" kem video demo / anh anatomy.
--   - Cay tien trinh (progression_rules) moi gom 62 canh, phu trien 58 bai theo
--     5 nhanh: Push & Handstand, Pull & Lever, Planche & Support, Core & L-Sit,
--     Legs & Squat. Moi nhanh la mot Cay khong vong (DAG), khong co chu trinh.
--   - Daily plan cu (V55 + cac ban sua doi) xep workout da rong khong con bai tap
--     nao -> member khong xep duoc buoi tap gi.
--
-- GIAI PHAP
--   1) Tao 62 progression_rules theo cay moi. Nguong do lay theo RULE của chinh
--      bai tiEN KIEN (dung quy tac server: do tren bai prerequisite).
--   2) Soft-delete workout SYSTEM cu (da rong) va tao 42 workout moi:
--      7 loai buoi tap (Push, Pull, Legs, Core, Planche, Full Body, Cardio)
--      x 3 cap do (Beginner / Intermediate / Advanced) x 2 muc tieu
--      (HEALTH / SKILLS).
--   3) Them cot "goal" vao daily_plan_templates va tao 42 template moi:
--      3 cap do x 2 muc tieu x 7 so buoi/tuan. Moi (cap do, muc tieu, so buoi)
--      co DUNG MOT plan active.
--
-- QUY TAC NOI DUNG (ap dung khi sinh 42 buoi tap)
--   A. LEVEL MIX 70/30: phan chinh 3 bai DUNG cap do + 2 bai cap do +1
--      ("canh" tiep trinh). Bai cap do +1 duoc chon theo dap dieu hoa: uu tien
--      bai co tien de da nam trong buoi (dat xong thi mo duoc bai do).
--   B. CAN BANG HEALTH/SKILL theo muc tieu khảo sát (GOAL_TYPE):
--        goal = SKILLS -> toi da 2 bai HEALTH thuan (conditioning)
--        goal = HEALTH -> toi da 2 bai SKILL
--      Bai HEALTH nam tren duong tien trinh (tien de cua mot bai SKILL) duoc xem
--      la bai LUYEN KY NANG: no thi khai mo bai ky nang cua nhanh do.
--   C. SETS/REPS/DURATION lay tu canh tien trinh: bai X dung nguong canh
--      (X -> Y) de dat lai thi mo Y. Bai la (khong canh di) dung mac dinh.
--   D. COVER: ca 58 bai trong thu vien deu xuat hien it nhat 1 lan trong 42 buoi.
--      Buoi cap do Advanced o muc tieu HEALTH dung bai cap do thap hon vi thu vien
--      khong co bai HEALTH cap do Advanced.
--
-- LUU Y
--   - Moi lenh deu idempotent: chay lai nhieu lan khong doi gi.
--   - Ma workout co dau "WO-TREE-..." nen khong phai sinh ngau nhien.
--   - Moi lenh tham chieu bai tap qua MA (EX_...) nen migration khong phu thuoc
--     thu tu id.
--   - 7 buoi/tuan: ngay 7 la buoi CARDIO (ngay "dep nhat"), 6 buoi loai
--     khac -> moi ngay mot loai buoi khac nhau de khong trung ma workout.


-- ============================================================
-- 1) 62 CANH CAY TIEN TRINH
-- ============================================================
-- Nguong do lay theo RULE cua bai tiEN KIEN:
--   RULE_HEALTH_REP_BASE : REPS  3 x 12, clean >= 80%
--   RULE_HEALTH_REP_VOL  : REPS  4 x 15, clean >= 85%
--   RULE_HEALTH_DUR_BASE : HOLD  3 x 30s, clean >= 80%
--   RULE_HEALTH_DUR_ADV  : HOLD  3 x 45s, clean >= 85%
--   RULE_SKILL_REP_TECH  : REPS  3 x 8,  clean >= 85%
--   RULE_SKILL_REP_PRO   : REPS  3 x 5,  clean >= 90%
--   RULE_SKILL_DUR_HOLD  : HOLD  3 x 15s, clean >= 85%
--   RULE_SKILL_DUR_ELITE : HOLD  3 x 10s, clean >= 90%

DROP TEMPORARY TABLE IF EXISTS seed_progression_rules;
CREATE TEMPORARY TABLE seed_progression_rules (
    prereq_code     VARCHAR(30) NOT NULL,
    target_code     VARCHAR(30) NOT NULL,
    measure_type    VARCHAR(16) NOT NULL,
    required_sets   INT         NOT NULL,
    required_reps   INT         DEFAULT NULL,
    required_seconds INT        DEFAULT NULL,
    min_accuracy    DECIMAL(6,3) NOT NULL,
    PRIMARY KEY (prereq_code, target_code)
) ENGINE=InnoDB;

INSERT INTO seed_progression_rules (prereq_code, target_code, measure_type, required_sets, required_reps, required_seconds, min_accuracy) VALUES
    ('EX_239', 'EX_240', 'REPS', 3, 12, NULL, 80.000),
    ('EX_240', 'EX_242', 'REPS', 3, 12, NULL, 80.000),
    ('EX_241', 'EX_242', 'REPS', 3, 12, NULL, 80.000),
    ('EX_242', 'EX_243', 'REPS', 4, 15, NULL, 85.000),
    ('EX_242', 'EX_267', 'REPS', 4, 15, NULL, 85.000),
    ('EX_242', 'EX_269', 'REPS', 4, 15, NULL, 85.000),
    ('EX_244', 'EX_239', 'REPS', 3, 12, NULL, 80.000),
    ('EX_244', 'EX_270', 'REPS', 3, 12, NULL, 80.000),
    ('EX_245', 'EX_282', 'REPS', 3, 12, NULL, 80.000),
    ('EX_246', 'EX_239', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_246', 'EX_241', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_246', 'EX_244', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_247', 'EX_248', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_248', 'EX_249', 'REPS', 3, 12, NULL, 80.000),
    ('EX_248', 'EX_279', 'REPS', 3, 12, NULL, 80.000),
    ('EX_249', 'EX_250', 'REPS', 3, 12, NULL, 80.000),
    ('EX_249', 'EX_279', 'REPS', 3, 12, NULL, 80.000),
    ('EX_250', 'EX_275', 'REPS', 3, 12, NULL, 80.000),
    ('EX_250', 'EX_279', 'REPS', 3, 12, NULL, 80.000),
    ('EX_251', 'EX_281', 'REPS', 4, 15, NULL, 85.000),
    ('EX_253', 'EX_254', 'REPS', 3, 12, NULL, 80.000),
    ('EX_253', 'EX_255', 'REPS', 3, 12, NULL, 80.000),
    ('EX_253', 'EX_258', 'REPS', 3, 12, NULL, 80.000),
    ('EX_254', 'EX_256', 'REPS', 4, 15, NULL, 85.000),
    ('EX_254', 'EX_259', 'REPS', 4, 15, NULL, 85.000),
    ('EX_254', 'EX_295', 'REPS', 4, 15, NULL, 85.000),
    ('EX_256', 'EX_257', 'REPS', 3, 12, NULL, 80.000),
    ('EX_257', 'EX_292', 'REPS', 3, 12, NULL, 80.000),
    ('EX_258', 'EX_252', 'REPS', 3, 12, NULL, 80.000),
    ('EX_260', 'EX_261', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_260', 'EX_262', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_261', 'EX_263', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_261', 'EX_264', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_263', 'EX_266', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_263', 'EX_289', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_263', 'EX_291', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_264', 'EX_265', 'REPS', 3, 12, NULL, 80.000),
    ('EX_265', 'EX_266', 'REPS', 4, 15, NULL, 85.000),
    ('EX_266', 'EX_296', 'REPS', 3, 12, NULL, 80.000),
    ('EX_267', 'EX_268', 'REPS', 3, 8, NULL, 85.000),
    ('EX_270', 'EX_271', 'REPS', 3, 8, NULL, 85.000),
    ('EX_270', 'EX_272', 'REPS', 3, 8, NULL, 85.000),
    ('EX_271', 'EX_273', 'REPS', 3, 5, NULL, 90.000),
    ('EX_272', 'EX_273', 'HOLD', 3, NULL, 15, 85.000),
    ('EX_272', 'EX_274', 'HOLD', 3, NULL, 15, 85.000),
    ('EX_273', 'EX_274', 'REPS', 3, 5, NULL, 90.000),
    ('EX_275', 'EX_251', 'REPS', 3, 8, NULL, 85.000),
    ('EX_275', 'EX_276', 'REPS', 3, 8, NULL, 85.000),
    ('EX_275', 'EX_277', 'REPS', 3, 8, NULL, 85.000),
    ('EX_275', 'EX_279', 'REPS', 3, 8, NULL, 85.000),
    ('EX_277', 'EX_278', 'REPS', 3, 5, NULL, 90.000),
    ('EX_279', 'EX_280', 'HOLD', 3, NULL, 15, 85.000),
    ('EX_282', 'EX_283', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_283', 'EX_284', 'REPS', 3, 8, NULL, 85.000),
    ('EX_284', 'EX_285', 'HOLD', 3, NULL, 15, 85.000),
    ('EX_285', 'EX_286', 'HOLD', 3, NULL, 15, 85.000),
    ('EX_287', 'EX_288', 'REPS', 3, 12, NULL, 80.000),
    ('EX_288', 'EX_289', 'REPS', 3, 8, NULL, 85.000),
    ('EX_289', 'EX_290', 'HOLD', 3, NULL, 30, 80.000),
    ('EX_290', 'EX_291', 'HOLD', 3, NULL, 15, 85.000),
    ('EX_292', 'EX_293', 'REPS', 3, 8, NULL, 85.000),
    ('EX_293', 'EX_294', 'REPS', 3, 8, NULL, 85.000);

INSERT INTO progression_rules
    (rule_name, relationship, measure_type, required_sets, required_reps, required_seconds,
     min_accuracy, status, updated_at, exercise_id, prerequisite_exercise_id)
SELECT CONCAT(p.name, ' progression ', t.name),
       'PREREQUISITE',
       s.measure_type, s.required_sets, s.required_reps, s.required_seconds,
       s.min_accuracy, 'ACTIVE', CURRENT_TIMESTAMP(6), t.id, p.id
FROM seed_progression_rules s
JOIN exercises p ON p.code = s.prereq_code
JOIN exercises t ON t.code = s.target_code
WHERE NOT EXISTS (
    SELECT 1 FROM progression_rules existing
    WHERE existing.exercise_id = t.id
      AND existing.prerequisite_exercise_id = p.id
);

DROP TEMPORARY TABLE IF EXISTS seed_progression_rules;

-- ============================================================
-- 1b) DỌN BÀI TẬP SYSTEM TRÙNG TÊN
-- ============================================================
-- 12 bài SYSTEM cũ (đã soft-delete từ V96) trùng tên với bài MỚI đang
-- active: Bodyweight Squat, Hollow Body Hold, Knee Push-up, Standard Push-up,
-- Incline Push-up, Dead Hang, Handstand, Strict Pull-up, Pistol Squat,
-- Archer Pull-up, Shrimp Squat, Dragon Flag.
--
-- Tên bài tập phải DUY NHẤT trong thư viện (ContentNameGuardService chặn tạo
-- trùng, test SystemExerciseListIntegrationTest kiểm tra). Bản ghi cũ đã bị
-- soft-delete nên đổi tên cho khỏi trùng — không mất lịch sử tập.

UPDATE exercises e
JOIN exercises kept
  ON kept.source = 'SYSTEM'
 AND kept.moderation_status = 'ACTIVE'
 AND LOWER(TRIM(kept.name)) = LOWER(TRIM(e.name))
 AND kept.id <> e.id
SET e.name = CONCAT(TRIM(e.name), ' (bản ghi cũ #', e.id, ')'),
    e.updated_at = CURRENT_TIMESTAMP(6)
WHERE e.source = 'SYSTEM'
  AND e.moderation_status = 'DELETED';

-- ============================================================
-- 2) DONG WORKOUT SYSTEM CU (DA RONG)
-- ============================================================
-- Chi danh dau "DELETED" + "ARCHIVED": lich su tap cua member van con
-- (workout_sessions / member_schedule_entries tham chieu toi bang nay voi FK RESTRICT).
UPDATE workout_entries
SET moderation_status = 'DELETED',
    template_status   = 'ARCHIVED',
    updated_at        = CURRENT_TIMESTAMP(6)
WHERE UPPER(source) = 'SYSTEM'
  AND (moderation_status IS NULL OR UPPER(moderation_status) <> 'DELETED')
  AND code NOT LIKE 'WO-TREE-%';

-- ============================================================
-- 3) 42 WORKOUT MOI (7 LOAI x 3 CAP DO x 2 MUC TIEU)
-- ============================================================
-- Ma workout: WO-TREE-<LOAI>-<CAP DO>-<MUC TIEU> (SKL = Skills, HLT = Health)
-- Type cua workout: HEALTH / SKILL / FLEX theo tap hop bai tap ben trong.

DROP TEMPORARY TABLE IF EXISTS seed_workout_items;
CREATE TEMPORARY TABLE seed_workout_items (
    workout_code  VARCHAR(30) NOT NULL,
    exercise_code VARCHAR(30) NOT NULL,
    -- display_order la index 0-based (Hibernate @OrderColumn doc theo vi tri,
    -- bat dau tu 0) nen phai gia 0, 1, 2 ...
    display_order INT         NOT NULL,
    sets          INT         NOT NULL,
    reps          INT         DEFAULT NULL,
    duration_seconds INT     DEFAULT NULL,
    rest_seconds  INT         NOT NULL,
    PRIMARY KEY (workout_code, exercise_code)
) ENGINE=InnoDB;

INSERT INTO seed_workout_items (workout_code, exercise_code, display_order, sets, reps, duration_seconds, rest_seconds) VALUES
    ('WO-TREE-PUSH-BEG-SKL', 'EX_246', 0, 3, NULL, 30, 60),
    ('WO-TREE-PUSH-BEG-SKL', 'EX_244', 1, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-BEG-SKL', 'EX_239', 2, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-BEG-SKL', 'EX_242', 3, 4, 15, NULL, 60),
    ('WO-TREE-PUSH-BEG-SKL', 'EX_243', 4, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-BEG-SKL', 'EX_270', 5, 3, 8, NULL, 90),
    ('WO-TREE-PUSH-BEG-SKL', 'EX_255', 6, 3, NULL, 30, 60),
    ('WO-TREE-PULL-BEG-SKL', 'EX_247', 0, 3, NULL, 30, 60),
    ('WO-TREE-PULL-BEG-SKL', 'EX_248', 1, 3, 12, NULL, 60),
    ('WO-TREE-PULL-BEG-SKL', 'EX_249', 2, 3, 12, NULL, 60),
    ('WO-TREE-PULL-BEG-SKL', 'EX_250', 3, 3, 12, NULL, 60),
    ('WO-TREE-PULL-BEG-SKL', 'EX_279', 4, 3, NULL, 15, 90),
    ('WO-TREE-PULL-BEG-SKL', 'EX_255', 5, 3, NULL, 30, 60),
    ('WO-TREE-PULL-BEG-SKL', 'EX_259', 6, 4, 15, NULL, 60),
    ('WO-TREE-LEGS-BEG-SKL', 'EX_253', 0, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-BEG-SKL', 'EX_254', 1, 4, 15, NULL, 60),
    ('WO-TREE-LEGS-BEG-SKL', 'EX_256', 2, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-BEG-SKL', 'EX_258', 3, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-BEG-SKL', 'EX_255', 4, 3, NULL, 30, 60),
    ('WO-TREE-LEGS-BEG-SKL', 'EX_292', 5, 3, 8, NULL, 90),
    ('WO-TREE-LEGS-BEG-SKL', 'EX_293', 6, 3, 8, NULL, 90),
    ('WO-TREE-CORE-BEG-SKL', 'EX_260', 0, 3, NULL, 30, 60),
    ('WO-TREE-CORE-BEG-SKL', 'EX_261', 1, 3, NULL, 30, 60),
    ('WO-TREE-CORE-BEG-SKL', 'EX_262', 2, 3, NULL, 30, 60),
    ('WO-TREE-CORE-BEG-SKL', 'EX_264', 3, 3, 12, NULL, 60),
    ('WO-TREE-CORE-BEG-SKL', 'EX_263', 4, 3, NULL, 30, 60),
    ('WO-TREE-CORE-BEG-SKL', 'EX_288', 5, 3, 8, NULL, 90),
    ('WO-TREE-CORE-BEG-SKL', 'EX_255', 6, 3, NULL, 30, 60),
    ('WO-TREE-PLAN-BEG-SKL', 'EX_245', 0, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-BEG-SKL', 'EX_282', 1, 3, NULL, 30, 90),
    ('WO-TREE-PLAN-BEG-SKL', 'EX_283', 2, 3, 8, NULL, 90),
    ('WO-TREE-PLAN-BEG-SKL', 'EX_284', 3, 3, NULL, 15, 90),
    ('WO-TREE-PLAN-BEG-SKL', 'EX_239', 4, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-BEG-SKL', 'EX_255', 5, 3, NULL, 30, 60),
    ('WO-TREE-PLAN-BEG-SKL', 'EX_259', 6, 4, 15, NULL, 60),
    ('WO-TREE-FULL-BEG-SKL', 'EX_246', 0, 3, NULL, 30, 60),
    ('WO-TREE-FULL-BEG-SKL', 'EX_244', 1, 3, 12, NULL, 60),
    ('WO-TREE-FULL-BEG-SKL', 'EX_239', 2, 3, 12, NULL, 60),
    ('WO-TREE-FULL-BEG-SKL', 'EX_258', 3, 3, 12, NULL, 60),
    ('WO-TREE-FULL-BEG-SKL', 'EX_243', 4, 3, 12, NULL, 60),
    ('WO-TREE-FULL-BEG-SKL', 'EX_242', 5, 4, 15, NULL, 60),
    ('WO-TREE-FULL-BEG-SKL', 'EX_250', 6, 3, 12, NULL, 60),
    ('WO-TREE-CARDIO-BEG-SKL', 'EX_266', 0, 3, 12, NULL, 60),
    ('WO-TREE-CARDIO-BEG-SKL', 'EX_265', 1, 4, 15, NULL, 60),
    ('WO-TREE-CARDIO-BEG-SKL', 'EX_264', 2, 3, 12, NULL, 60),
    ('WO-TREE-CARDIO-BEG-SKL', 'EX_259', 3, 4, 15, NULL, 60),
    ('WO-TREE-CARDIO-BEG-SKL', 'EX_262', 4, 3, NULL, 30, 60),
    ('WO-TREE-CARDIO-BEG-SKL', 'EX_296', 5, 3, 8, NULL, 90),
    ('WO-TREE-CARDIO-BEG-SKL', 'EX_288', 6, 3, 8, NULL, 90),
    ('WO-TREE-PUSH-BEG-HLT', 'EX_246', 0, 3, NULL, 30, 60),
    ('WO-TREE-PUSH-BEG-HLT', 'EX_244', 1, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-BEG-HLT', 'EX_239', 2, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-BEG-HLT', 'EX_242', 3, 4, 15, NULL, 60),
    ('WO-TREE-PUSH-BEG-HLT', 'EX_243', 4, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-BEG-HLT', 'EX_267', 5, 3, 8, NULL, 90),
    ('WO-TREE-PUSH-BEG-HLT', 'EX_269', 6, 3, 8, NULL, 90),
    ('WO-TREE-PULL-BEG-HLT', 'EX_247', 0, 3, NULL, 30, 60),
    ('WO-TREE-PULL-BEG-HLT', 'EX_248', 1, 3, 12, NULL, 60),
    ('WO-TREE-PULL-BEG-HLT', 'EX_249', 2, 3, 12, NULL, 60),
    ('WO-TREE-PULL-BEG-HLT', 'EX_250', 3, 3, 12, NULL, 60),
    ('WO-TREE-PULL-BEG-HLT', 'EX_251', 4, 4, 15, NULL, 60),
    ('WO-TREE-PULL-BEG-HLT', 'EX_275', 5, 3, 8, NULL, 90),
    ('WO-TREE-PULL-BEG-HLT', 'EX_279', 6, 3, NULL, 15, 90),
    ('WO-TREE-LEGS-BEG-HLT', 'EX_253', 0, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-BEG-HLT', 'EX_254', 1, 4, 15, NULL, 60),
    ('WO-TREE-LEGS-BEG-HLT', 'EX_256', 2, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-BEG-HLT', 'EX_257', 3, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-BEG-HLT', 'EX_258', 4, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-BEG-HLT', 'EX_295', 5, 4, 15, NULL, 90),
    ('WO-TREE-LEGS-BEG-HLT', 'EX_292', 6, 3, 8, NULL, 90),
    ('WO-TREE-CORE-BEG-HLT', 'EX_260', 0, 3, NULL, 30, 60),
    ('WO-TREE-CORE-BEG-HLT', 'EX_261', 1, 3, NULL, 30, 60),
    ('WO-TREE-CORE-BEG-HLT', 'EX_262', 2, 3, NULL, 30, 60),
    ('WO-TREE-CORE-BEG-HLT', 'EX_264', 3, 3, 12, NULL, 60),
    ('WO-TREE-CORE-BEG-HLT', 'EX_289', 4, 3, NULL, 30, 90),
    ('WO-TREE-CORE-BEG-HLT', 'EX_263', 5, 3, NULL, 30, 60),
    ('WO-TREE-CORE-BEG-HLT', 'EX_265', 6, 4, 15, NULL, 60),
    ('WO-TREE-PLAN-BEG-HLT', 'EX_245', 0, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-BEG-HLT', 'EX_239', 1, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-BEG-HLT', 'EX_240', 2, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-BEG-HLT', 'EX_241', 3, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-BEG-HLT', 'EX_244', 4, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-BEG-HLT', 'EX_282', 5, 3, NULL, 30, 90),
    ('WO-TREE-PLAN-BEG-HLT', 'EX_283', 6, 3, 8, NULL, 90),
    ('WO-TREE-FULL-BEG-HLT', 'EX_246', 0, 3, NULL, 30, 60),
    ('WO-TREE-FULL-BEG-HLT', 'EX_244', 1, 3, 12, NULL, 60),
    ('WO-TREE-FULL-BEG-HLT', 'EX_239', 2, 3, 12, NULL, 60),
    ('WO-TREE-FULL-BEG-HLT', 'EX_287', 3, 3, 12, NULL, 90),
    ('WO-TREE-FULL-BEG-HLT', 'EX_289', 4, 3, NULL, 30, 90),
    ('WO-TREE-FULL-BEG-HLT', 'EX_243', 5, 3, 12, NULL, 60),
    ('WO-TREE-FULL-BEG-HLT', 'EX_242', 6, 4, 15, NULL, 60),
    ('WO-TREE-CARDIO-BEG-HLT', 'EX_266', 0, 3, 12, NULL, 60),
    ('WO-TREE-CARDIO-BEG-HLT', 'EX_265', 1, 4, 15, NULL, 60),
    ('WO-TREE-CARDIO-BEG-HLT', 'EX_264', 2, 3, 12, NULL, 60),
    ('WO-TREE-CARDIO-BEG-HLT', 'EX_256', 3, 3, 12, NULL, 60),
    ('WO-TREE-CARDIO-BEG-HLT', 'EX_289', 4, 3, NULL, 30, 90),
    ('WO-TREE-CARDIO-BEG-HLT', 'EX_296', 5, 3, 8, NULL, 90),
    ('WO-TREE-CARDIO-BEG-HLT', 'EX_263', 6, 3, NULL, 30, 60),
    ('WO-TREE-PUSH-INT-SKL', 'EX_242', 0, 4, 15, NULL, 60),
    ('WO-TREE-PUSH-INT-SKL', 'EX_243', 1, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-INT-SKL', 'EX_267', 2, 3, 8, NULL, 90),
    ('WO-TREE-PUSH-INT-SKL', 'EX_268', 3, 3, 8, NULL, 90),
    ('WO-TREE-PUSH-INT-SKL', 'EX_272', 4, 3, NULL, 15, 90),
    ('WO-TREE-PUSH-INT-SKL', 'EX_273', 5, 3, 5, NULL, 90),
    ('WO-TREE-PUSH-INT-SKL', 'EX_281', 6, 3, NULL, 15, 90),
    ('WO-TREE-PULL-INT-SKL', 'EX_250', 0, 3, 12, NULL, 60),
    ('WO-TREE-PULL-INT-SKL', 'EX_251', 1, 4, 15, NULL, 60),
    ('WO-TREE-PULL-INT-SKL', 'EX_275', 2, 3, 8, NULL, 90),
    ('WO-TREE-PULL-INT-SKL', 'EX_276', 3, 3, 5, NULL, 90),
    ('WO-TREE-PULL-INT-SKL', 'EX_277', 4, 3, 5, NULL, 90),
    ('WO-TREE-PULL-INT-SKL', 'EX_255', 5, 3, NULL, 30, 60),
    ('WO-TREE-PULL-INT-SKL', 'EX_259', 6, 4, 15, NULL, 60),
    ('WO-TREE-LEGS-INT-SKL', 'EX_292', 0, 3, 8, NULL, 90),
    ('WO-TREE-LEGS-INT-SKL', 'EX_293', 1, 3, 8, NULL, 90),
    ('WO-TREE-LEGS-INT-SKL', 'EX_294', 2, 3, 5, NULL, 90),
    ('WO-TREE-LEGS-INT-SKL', 'EX_242', 3, 4, 15, NULL, 60),
    ('WO-TREE-LEGS-INT-SKL', 'EX_250', 4, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-INT-SKL', 'EX_243', 5, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-INT-SKL', 'EX_258', 6, 3, 12, NULL, 60),
    ('WO-TREE-CORE-INT-SKL', 'EX_262', 0, 3, NULL, 30, 60),
    ('WO-TREE-CORE-INT-SKL', 'EX_263', 1, 3, NULL, 30, 60),
    ('WO-TREE-CORE-INT-SKL', 'EX_288', 2, 3, 8, NULL, 90),
    ('WO-TREE-CORE-INT-SKL', 'EX_290', 3, 3, NULL, 15, 90),
    ('WO-TREE-CORE-INT-SKL', 'EX_296', 4, 3, 8, NULL, 90),
    ('WO-TREE-CORE-INT-SKL', 'EX_291', 5, 3, 5, NULL, 90),
    ('WO-TREE-CORE-INT-SKL', 'EX_255', 6, 3, NULL, 30, 60),
    ('WO-TREE-PLAN-INT-SKL', 'EX_283', 0, 3, 8, NULL, 90),
    ('WO-TREE-PLAN-INT-SKL', 'EX_284', 1, 3, NULL, 15, 90),
    ('WO-TREE-PLAN-INT-SKL', 'EX_285', 2, 3, NULL, 15, 90),
    ('WO-TREE-PLAN-INT-SKL', 'EX_286', 3, 3, NULL, 10, 90),
    ('WO-TREE-PLAN-INT-SKL', 'EX_242', 4, 4, 15, NULL, 60),
    ('WO-TREE-PLAN-INT-SKL', 'EX_243', 5, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-INT-SKL', 'EX_255', 6, 3, NULL, 30, 60),
    ('WO-TREE-FULL-INT-SKL', 'EX_258', 0, 3, 12, NULL, 60),
    ('WO-TREE-FULL-INT-SKL', 'EX_243', 1, 3, 12, NULL, 60),
    ('WO-TREE-FULL-INT-SKL', 'EX_242', 2, 4, 15, NULL, 60),
    ('WO-TREE-FULL-INT-SKL', 'EX_250', 3, 3, 12, NULL, 60),
    ('WO-TREE-FULL-INT-SKL', 'EX_251', 4, 4, 15, NULL, 60),
    ('WO-TREE-FULL-INT-SKL', 'EX_271', 5, 3, 5, NULL, 90),
    ('WO-TREE-FULL-INT-SKL', 'EX_273', 6, 3, 5, NULL, 90),
    ('WO-TREE-CARDIO-INT-SKL', 'EX_259', 0, 4, 15, NULL, 60),
    ('WO-TREE-CARDIO-INT-SKL', 'EX_262', 1, 3, NULL, 30, 60),
    ('WO-TREE-CARDIO-INT-SKL', 'EX_296', 2, 3, 8, NULL, 90),
    ('WO-TREE-CARDIO-INT-SKL', 'EX_288', 3, 3, 8, NULL, 90),
    ('WO-TREE-CARDIO-INT-SKL', 'EX_290', 4, 3, NULL, 15, 90),
    ('WO-TREE-CARDIO-INT-SKL', 'EX_291', 5, 3, 5, NULL, 90),
    ('WO-TREE-CARDIO-INT-SKL', 'EX_277', 6, 3, 5, NULL, 90),
    ('WO-TREE-PUSH-INT-HLT', 'EX_242', 0, 4, 15, NULL, 60),
    ('WO-TREE-PUSH-INT-HLT', 'EX_243', 1, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-INT-HLT', 'EX_250', 2, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-INT-HLT', 'EX_251', 3, 4, 15, NULL, 60),
    ('WO-TREE-PUSH-INT-HLT', 'EX_263', 4, 3, NULL, 30, 60),
    ('WO-TREE-PUSH-INT-HLT', 'EX_267', 5, 3, 8, NULL, 90),
    ('WO-TREE-PUSH-INT-HLT', 'EX_269', 6, 3, 8, NULL, 90),
    ('WO-TREE-PULL-INT-HLT', 'EX_250', 0, 3, 12, NULL, 60),
    ('WO-TREE-PULL-INT-HLT', 'EX_251', 1, 4, 15, NULL, 60),
    ('WO-TREE-PULL-INT-HLT', 'EX_242', 2, 4, 15, NULL, 60),
    ('WO-TREE-PULL-INT-HLT', 'EX_243', 3, 3, 12, NULL, 60),
    ('WO-TREE-PULL-INT-HLT', 'EX_263', 4, 3, NULL, 30, 60),
    ('WO-TREE-PULL-INT-HLT', 'EX_275', 5, 3, 8, NULL, 90),
    ('WO-TREE-PULL-INT-HLT', 'EX_279', 6, 3, NULL, 15, 90),
    ('WO-TREE-LEGS-INT-HLT', 'EX_242', 0, 4, 15, NULL, 60),
    ('WO-TREE-LEGS-INT-HLT', 'EX_243', 1, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-INT-HLT', 'EX_250', 2, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-INT-HLT', 'EX_251', 3, 4, 15, NULL, 60),
    ('WO-TREE-LEGS-INT-HLT', 'EX_263', 4, 3, NULL, 30, 60),
    ('WO-TREE-LEGS-INT-HLT', 'EX_295', 5, 4, 15, NULL, 90),
    ('WO-TREE-LEGS-INT-HLT', 'EX_292', 6, 3, 8, NULL, 90),
    ('WO-TREE-CORE-INT-HLT', 'EX_263', 0, 3, NULL, 30, 60),
    ('WO-TREE-CORE-INT-HLT', 'EX_242', 1, 4, 15, NULL, 60),
    ('WO-TREE-CORE-INT-HLT', 'EX_243', 2, 3, 12, NULL, 60),
    ('WO-TREE-CORE-INT-HLT', 'EX_250', 3, 3, 12, NULL, 60),
    ('WO-TREE-CORE-INT-HLT', 'EX_251', 4, 4, 15, NULL, 60),
    ('WO-TREE-CORE-INT-HLT', 'EX_289', 5, 3, NULL, 30, 90),
    ('WO-TREE-CORE-INT-HLT', 'EX_291', 6, 3, 5, NULL, 90),
    ('WO-TREE-PLAN-INT-HLT', 'EX_242', 0, 4, 15, NULL, 60),
    ('WO-TREE-PLAN-INT-HLT', 'EX_243', 1, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-INT-HLT', 'EX_250', 2, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-INT-HLT', 'EX_251', 3, 4, 15, NULL, 60),
    ('WO-TREE-PLAN-INT-HLT', 'EX_263', 4, 3, NULL, 30, 60),
    ('WO-TREE-PLAN-INT-HLT', 'EX_282', 5, 3, NULL, 30, 90),
    ('WO-TREE-PLAN-INT-HLT', 'EX_283', 6, 3, 8, NULL, 90),
    ('WO-TREE-FULL-INT-HLT', 'EX_289', 0, 3, NULL, 30, 90),
    ('WO-TREE-FULL-INT-HLT', 'EX_243', 1, 3, 12, NULL, 60),
    ('WO-TREE-FULL-INT-HLT', 'EX_242', 2, 4, 15, NULL, 60),
    ('WO-TREE-FULL-INT-HLT', 'EX_250', 3, 3, 12, NULL, 60),
    ('WO-TREE-FULL-INT-HLT', 'EX_251', 4, 4, 15, NULL, 60),
    ('WO-TREE-FULL-INT-HLT', 'EX_275', 5, 3, 8, NULL, 90),
    ('WO-TREE-FULL-INT-HLT', 'EX_263', 6, 3, NULL, 30, 60),
    ('WO-TREE-CARDIO-INT-HLT', 'EX_263', 0, 3, NULL, 30, 60),
    ('WO-TREE-CARDIO-INT-HLT', 'EX_242', 1, 4, 15, NULL, 60),
    ('WO-TREE-CARDIO-INT-HLT', 'EX_243', 2, 3, 12, NULL, 60),
    ('WO-TREE-CARDIO-INT-HLT', 'EX_250', 3, 3, 12, NULL, 60),
    ('WO-TREE-CARDIO-INT-HLT', 'EX_251', 4, 4, 15, NULL, 60),
    ('WO-TREE-CARDIO-INT-HLT', 'EX_289', 5, 3, NULL, 30, 90),
    ('WO-TREE-CARDIO-INT-HLT', 'EX_291', 6, 3, 5, NULL, 90),
    ('WO-TREE-PUSH-ADV-SKL', 'EX_271', 0, 3, 5, NULL, 90),
    ('WO-TREE-PUSH-ADV-SKL', 'EX_273', 1, 3, 5, NULL, 90),
    ('WO-TREE-PUSH-ADV-SKL', 'EX_274', 2, 3, NULL, 10, 90),
    ('WO-TREE-PUSH-ADV-SKL', 'EX_276', 3, 3, 5, NULL, 90),
    ('WO-TREE-PUSH-ADV-SKL', 'EX_277', 4, 3, 5, NULL, 90),
    ('WO-TREE-PUSH-ADV-SKL', 'EX_255', 5, 3, NULL, 30, 60),
    ('WO-TREE-PUSH-ADV-SKL', 'EX_259', 6, 4, 15, NULL, 60),
    ('WO-TREE-PULL-ADV-SKL', 'EX_276', 0, 3, 5, NULL, 90),
    ('WO-TREE-PULL-ADV-SKL', 'EX_277', 1, 3, 5, NULL, 90),
    ('WO-TREE-PULL-ADV-SKL', 'EX_278', 2, 3, 5, NULL, 90),
    ('WO-TREE-PULL-ADV-SKL', 'EX_280', 3, 3, NULL, 10, 90),
    ('WO-TREE-PULL-ADV-SKL', 'EX_271', 4, 3, 5, NULL, 90),
    ('WO-TREE-PULL-ADV-SKL', 'EX_255', 5, 3, NULL, 30, 60),
    ('WO-TREE-PULL-ADV-SKL', 'EX_259', 6, 4, 15, NULL, 60),
    ('WO-TREE-LEGS-ADV-SKL', 'EX_294', 0, 3, 5, NULL, 90),
    ('WO-TREE-LEGS-ADV-SKL', 'EX_271', 1, 3, 5, NULL, 90),
    ('WO-TREE-LEGS-ADV-SKL', 'EX_273', 2, 3, 5, NULL, 90),
    ('WO-TREE-LEGS-ADV-SKL', 'EX_274', 3, 3, NULL, 10, 90),
    ('WO-TREE-LEGS-ADV-SKL', 'EX_276', 4, 3, 5, NULL, 90),
    ('WO-TREE-LEGS-ADV-SKL', 'EX_258', 5, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-ADV-SKL', 'EX_252', 6, 3, NULL, 30, 60),
    ('WO-TREE-CORE-ADV-SKL', 'EX_291', 0, 3, 5, NULL, 90),
    ('WO-TREE-CORE-ADV-SKL', 'EX_271', 1, 3, 5, NULL, 90),
    ('WO-TREE-CORE-ADV-SKL', 'EX_273', 2, 3, 5, NULL, 90),
    ('WO-TREE-CORE-ADV-SKL', 'EX_274', 3, 3, NULL, 10, 90),
    ('WO-TREE-CORE-ADV-SKL', 'EX_276', 4, 3, 5, NULL, 90),
    ('WO-TREE-CORE-ADV-SKL', 'EX_262', 5, 3, NULL, 30, 60),
    ('WO-TREE-CORE-ADV-SKL', 'EX_255', 6, 3, NULL, 30, 60),
    ('WO-TREE-PLAN-ADV-SKL', 'EX_286', 0, 3, NULL, 10, 90),
    ('WO-TREE-PLAN-ADV-SKL', 'EX_271', 1, 3, 5, NULL, 90),
    ('WO-TREE-PLAN-ADV-SKL', 'EX_273', 2, 3, 5, NULL, 90),
    ('WO-TREE-PLAN-ADV-SKL', 'EX_274', 3, 3, NULL, 10, 90),
    ('WO-TREE-PLAN-ADV-SKL', 'EX_276', 4, 3, 5, NULL, 90),
    ('WO-TREE-PLAN-ADV-SKL', 'EX_255', 5, 3, NULL, 30, 60),
    ('WO-TREE-PLAN-ADV-SKL', 'EX_259', 6, 4, 15, NULL, 60),
    ('WO-TREE-FULL-ADV-SKL', 'EX_258', 0, 3, 12, NULL, 60),
    ('WO-TREE-FULL-ADV-SKL', 'EX_262', 1, 3, NULL, 30, 60),
    ('WO-TREE-FULL-ADV-SKL', 'EX_271', 2, 3, 5, NULL, 90),
    ('WO-TREE-FULL-ADV-SKL', 'EX_273', 3, 3, 5, NULL, 90),
    ('WO-TREE-FULL-ADV-SKL', 'EX_274', 4, 3, NULL, 10, 90),
    ('WO-TREE-FULL-ADV-SKL', 'EX_276', 5, 3, 5, NULL, 90),
    ('WO-TREE-FULL-ADV-SKL', 'EX_277', 6, 3, 5, NULL, 90),
    ('WO-TREE-CARDIO-ADV-SKL', 'EX_291', 0, 3, 5, NULL, 90),
    ('WO-TREE-CARDIO-ADV-SKL', 'EX_277', 1, 3, 5, NULL, 90),
    ('WO-TREE-CARDIO-ADV-SKL', 'EX_294', 2, 3, 5, NULL, 90),
    ('WO-TREE-CARDIO-ADV-SKL', 'EX_278', 3, 3, 5, NULL, 90),
    ('WO-TREE-CARDIO-ADV-SKL', 'EX_271', 4, 3, 5, NULL, 90),
    ('WO-TREE-CARDIO-ADV-SKL', 'EX_259', 5, 4, 15, NULL, 60),
    ('WO-TREE-CARDIO-ADV-SKL', 'EX_262', 6, 3, NULL, 30, 60),
    ('WO-TREE-PUSH-ADV-HLT', 'EX_242', 0, 4, 15, NULL, 60),
    ('WO-TREE-PUSH-ADV-HLT', 'EX_243', 1, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-ADV-HLT', 'EX_250', 2, 3, 12, NULL, 60),
    ('WO-TREE-PUSH-ADV-HLT', 'EX_251', 3, 4, 15, NULL, 60),
    ('WO-TREE-PUSH-ADV-HLT', 'EX_263', 4, 3, NULL, 30, 60),
    ('WO-TREE-PUSH-ADV-HLT', 'EX_267', 5, 3, 8, NULL, 90),
    ('WO-TREE-PUSH-ADV-HLT', 'EX_269', 6, 3, 8, NULL, 90),
    ('WO-TREE-PULL-ADV-HLT', 'EX_250', 0, 3, 12, NULL, 60),
    ('WO-TREE-PULL-ADV-HLT', 'EX_251', 1, 4, 15, NULL, 60),
    ('WO-TREE-PULL-ADV-HLT', 'EX_242', 2, 4, 15, NULL, 60),
    ('WO-TREE-PULL-ADV-HLT', 'EX_243', 3, 3, 12, NULL, 60),
    ('WO-TREE-PULL-ADV-HLT', 'EX_263', 4, 3, NULL, 30, 60),
    ('WO-TREE-PULL-ADV-HLT', 'EX_275', 5, 3, 8, NULL, 90),
    ('WO-TREE-PULL-ADV-HLT', 'EX_279', 6, 3, NULL, 15, 90),
    ('WO-TREE-LEGS-ADV-HLT', 'EX_242', 0, 4, 15, NULL, 60),
    ('WO-TREE-LEGS-ADV-HLT', 'EX_243', 1, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-ADV-HLT', 'EX_250', 2, 3, 12, NULL, 60),
    ('WO-TREE-LEGS-ADV-HLT', 'EX_251', 3, 4, 15, NULL, 60),
    ('WO-TREE-LEGS-ADV-HLT', 'EX_263', 4, 3, NULL, 30, 60),
    ('WO-TREE-LEGS-ADV-HLT', 'EX_295', 5, 4, 15, NULL, 90),
    ('WO-TREE-LEGS-ADV-HLT', 'EX_292', 6, 3, 8, NULL, 90),
    ('WO-TREE-CORE-ADV-HLT', 'EX_263', 0, 3, NULL, 30, 60),
    ('WO-TREE-CORE-ADV-HLT', 'EX_242', 1, 4, 15, NULL, 60),
    ('WO-TREE-CORE-ADV-HLT', 'EX_243', 2, 3, 12, NULL, 60),
    ('WO-TREE-CORE-ADV-HLT', 'EX_250', 3, 3, 12, NULL, 60),
    ('WO-TREE-CORE-ADV-HLT', 'EX_251', 4, 4, 15, NULL, 60),
    ('WO-TREE-CORE-ADV-HLT', 'EX_289', 5, 3, NULL, 30, 90),
    ('WO-TREE-CORE-ADV-HLT', 'EX_291', 6, 3, 5, NULL, 90),
    ('WO-TREE-PLAN-ADV-HLT', 'EX_242', 0, 4, 15, NULL, 60),
    ('WO-TREE-PLAN-ADV-HLT', 'EX_243', 1, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-ADV-HLT', 'EX_250', 2, 3, 12, NULL, 60),
    ('WO-TREE-PLAN-ADV-HLT', 'EX_251', 3, 4, 15, NULL, 60),
    ('WO-TREE-PLAN-ADV-HLT', 'EX_263', 4, 3, NULL, 30, 60),
    ('WO-TREE-PLAN-ADV-HLT', 'EX_282', 5, 3, NULL, 30, 90),
    ('WO-TREE-PLAN-ADV-HLT', 'EX_283', 6, 3, 8, NULL, 90),
    ('WO-TREE-FULL-ADV-HLT', 'EX_289', 0, 3, NULL, 30, 90),
    ('WO-TREE-FULL-ADV-HLT', 'EX_243', 1, 3, 12, NULL, 60),
    ('WO-TREE-FULL-ADV-HLT', 'EX_242', 2, 4, 15, NULL, 60),
    ('WO-TREE-FULL-ADV-HLT', 'EX_250', 3, 3, 12, NULL, 60),
    ('WO-TREE-FULL-ADV-HLT', 'EX_251', 4, 4, 15, NULL, 60),
    ('WO-TREE-FULL-ADV-HLT', 'EX_275', 5, 3, 8, NULL, 90),
    ('WO-TREE-FULL-ADV-HLT', 'EX_263', 6, 3, NULL, 30, 60),
    ('WO-TREE-CARDIO-ADV-HLT', 'EX_263', 0, 3, NULL, 30, 60),
    ('WO-TREE-CARDIO-ADV-HLT', 'EX_242', 1, 4, 15, NULL, 60),
    ('WO-TREE-CARDIO-ADV-HLT', 'EX_243', 2, 3, 12, NULL, 60),
    ('WO-TREE-CARDIO-ADV-HLT', 'EX_250', 3, 3, 12, NULL, 60),
    ('WO-TREE-CARDIO-ADV-HLT', 'EX_251', 4, 4, 15, NULL, 60),
    ('WO-TREE-CARDIO-ADV-HLT', 'EX_289', 5, 3, NULL, 30, 90),
    ('WO-TREE-CARDIO-ADV-HLT', 'EX_291', 6, 3, 5, NULL, 90);

INSERT INTO workout_entries
    (code, name, description, type, level, source, moderation_status, template_status,
     days_per_week, day_sequence, created_by, updated_at)
SELECT s.workout_code, s.name, s.description, s.type, s.level, 'SYSTEM',
       'ACTIVE', 'PUBLISHED', s.days_per_week, 1, u.id, CURRENT_TIMESTAMP(6)
FROM (
    SELECT 'WO-TREE-PUSH-BEG-SKL' AS workout_code, 'Push & Handstand (Beginner · Skills)' AS name, 'Push & Handstand session for Beginner level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PULL-BEG-SKL' AS workout_code, 'Pull & Lever (Beginner · Skills)' AS name, 'Pull & Lever session for Beginner level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-LEGS-BEG-SKL' AS workout_code, 'Legs & Squat (Beginner · Skills)' AS name, 'Legs & Squat session for Beginner level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CORE-BEG-SKL' AS workout_code, 'Core & L-Sit (Beginner · Skills)' AS name, 'Core & L-Sit session for Beginner level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PLAN-BEG-SKL' AS workout_code, 'Planche & Support (Beginner · Skills)' AS name, 'Planche & Support session for Beginner level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-FULL-BEG-SKL' AS workout_code, 'Full Body (Beginner · Skills)' AS name, 'Full Body session for Beginner level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'HEALTH' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CARDIO-BEG-SKL' AS workout_code, 'Cardio / Conditioning (Beginner · Skills)' AS name, 'Cardio / Conditioning session for Beginner level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PUSH-BEG-HLT' AS workout_code, 'Push & Handstand (Beginner · Health)' AS name, 'Push & Handstand session for Beginner level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PULL-BEG-HLT' AS workout_code, 'Pull & Lever (Beginner · Health)' AS name, 'Pull & Lever session for Beginner level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-LEGS-BEG-HLT' AS workout_code, 'Legs & Squat (Beginner · Health)' AS name, 'Legs & Squat session for Beginner level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CORE-BEG-HLT' AS workout_code, 'Core & L-Sit (Beginner · Health)' AS name, 'Core & L-Sit session for Beginner level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PLAN-BEG-HLT' AS workout_code, 'Planche & Support (Beginner · Health)' AS name, 'Planche & Support session for Beginner level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-FULL-BEG-HLT' AS workout_code, 'Full Body (Beginner · Health)' AS name, 'Full Body session for Beginner level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CARDIO-BEG-HLT' AS workout_code, 'Cardio / Conditioning (Beginner · Health)' AS name, 'Cardio / Conditioning session for Beginner level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Beginner' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PUSH-INT-SKL' AS workout_code, 'Push & Handstand (Intermediate · Skills)' AS name, 'Push & Handstand session for Intermediate level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PULL-INT-SKL' AS workout_code, 'Pull & Lever (Intermediate · Skills)' AS name, 'Pull & Lever session for Intermediate level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-LEGS-INT-SKL' AS workout_code, 'Legs & Squat (Intermediate · Skills)' AS name, 'Legs & Squat session for Intermediate level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CORE-INT-SKL' AS workout_code, 'Core & L-Sit (Intermediate · Skills)' AS name, 'Core & L-Sit session for Intermediate level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PLAN-INT-SKL' AS workout_code, 'Planche & Support (Intermediate · Skills)' AS name, 'Planche & Support session for Intermediate level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-FULL-INT-SKL' AS workout_code, 'Full Body (Intermediate · Skills)' AS name, 'Full Body session for Intermediate level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CARDIO-INT-SKL' AS workout_code, 'Cardio / Conditioning (Intermediate · Skills)' AS name, 'Cardio / Conditioning session for Intermediate level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PUSH-INT-HLT' AS workout_code, 'Push & Handstand (Intermediate · Health)' AS name, 'Push & Handstand session for Intermediate level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PULL-INT-HLT' AS workout_code, 'Pull & Lever (Intermediate · Health)' AS name, 'Pull & Lever session for Intermediate level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-LEGS-INT-HLT' AS workout_code, 'Legs & Squat (Intermediate · Health)' AS name, 'Legs & Squat session for Intermediate level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CORE-INT-HLT' AS workout_code, 'Core & L-Sit (Intermediate · Health)' AS name, 'Core & L-Sit session for Intermediate level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PLAN-INT-HLT' AS workout_code, 'Planche & Support (Intermediate · Health)' AS name, 'Planche & Support session for Intermediate level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-FULL-INT-HLT' AS workout_code, 'Full Body (Intermediate · Health)' AS name, 'Full Body session for Intermediate level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CARDIO-INT-HLT' AS workout_code, 'Cardio / Conditioning (Intermediate · Health)' AS name, 'Cardio / Conditioning session for Intermediate level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Intermediate' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PUSH-ADV-SKL' AS workout_code, 'Push & Handstand (Advanced · Skills)' AS name, 'Push & Handstand session for Advanced level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PULL-ADV-SKL' AS workout_code, 'Pull & Lever (Advanced · Skills)' AS name, 'Pull & Lever session for Advanced level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-LEGS-ADV-SKL' AS workout_code, 'Legs & Squat (Advanced · Skills)' AS name, 'Legs & Squat session for Advanced level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CORE-ADV-SKL' AS workout_code, 'Core & L-Sit (Advanced · Skills)' AS name, 'Core & L-Sit session for Advanced level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PLAN-ADV-SKL' AS workout_code, 'Planche & Support (Advanced · Skills)' AS name, 'Planche & Support session for Advanced level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-FULL-ADV-SKL' AS workout_code, 'Full Body (Advanced · Skills)' AS name, 'Full Body session for Advanced level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CARDIO-ADV-SKL' AS workout_code, 'Cardio / Conditioning (Advanced · Skills)' AS name, 'Cardio / Conditioning session for Advanced level · Skills goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PUSH-ADV-HLT' AS workout_code, 'Push & Handstand (Advanced · Health)' AS name, 'Push & Handstand session for Advanced level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PULL-ADV-HLT' AS workout_code, 'Pull & Lever (Advanced · Health)' AS name, 'Pull & Lever session for Advanced level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-LEGS-ADV-HLT' AS workout_code, 'Legs & Squat (Advanced · Health)' AS name, 'Legs & Squat session for Advanced level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CORE-ADV-HLT' AS workout_code, 'Core & L-Sit (Advanced · Health)' AS name, 'Core & L-Sit session for Advanced level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-PLAN-ADV-HLT' AS workout_code, 'Planche & Support (Advanced · Health)' AS name, 'Planche & Support session for Advanced level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-FULL-ADV-HLT' AS workout_code, 'Full Body (Advanced · Health)' AS name, 'Full Body session for Advanced level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
    UNION ALL SELECT 'WO-TREE-CARDIO-ADV-HLT' AS workout_code, 'Cardio / Conditioning (Advanced · Health)' AS name, 'Cardio / Conditioning session for Advanced level · Health goal · 7 exercises from the Calisthenics progression tree.' AS description, 'FLEX' AS type, 'Advanced' AS level, 3 AS days_per_week
) s
JOIN users u ON u.email = 'contentmanager@calishealth.com'
WHERE NOT EXISTS (SELECT 1 FROM workout_entries existing WHERE existing.code = s.workout_code);

INSERT INTO workout_exercises (workout_id, exercise_id, display_order, sets, reps, duration_seconds, rest_seconds)
SELECT w.id, e.id, s.display_order, s.sets, s.reps, s.duration_seconds, s.rest_seconds
FROM seed_workout_items s
JOIN workout_entries w ON w.code = s.workout_code
JOIN exercises e ON e.code = s.exercise_code
WHERE NOT EXISTS (
    SELECT 1 FROM workout_exercises existing
    WHERE existing.workout_id = w.id AND existing.exercise_id = e.id
);

DROP TEMPORARY TABLE IF EXISTS seed_workout_items;

-- ============================================================
-- 4) DAILY PLAN TEMPLATE: XOA CU, TAO 42 MOI
-- ============================================================
-- Xoa toan bo template cu.
-- member_schedule.template_id dung ON DELETE SET NULL nen lich cua member khong
-- mat, chi khong con gan ke hoach -> member dung plan moi theo cap do va muc tieu.
DELETE FROM daily_plan_templates;

-- 4.0) Them cot "goal" (HEALTH / SKILLS) - muc tieu survey GOAL_TYPE.
-- Dung procedure co dieu kien de chay lai nhieu lan khong loi "Duplicate column".
DROP PROCEDURE IF EXISTS add_goal_column_if_missing;
DELIMITER $$
CREATE PROCEDURE add_goal_column_if_missing()
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'daily_plan_templates'
          AND COLUMN_NAME = 'goal'
    ) THEN
        ALTER TABLE daily_plan_templates
            ADD COLUMN goal VARCHAR(20) NULL AFTER level;
    END IF;
END$$
DELIMITER ;
CALL add_goal_column_if_missing();
DROP PROCEDURE IF EXISTS add_goal_column_if_missing;

-- 4.1) Tao template
INSERT INTO daily_plan_templates
    (code, name, description, level, goal, days_per_week, active, created_by, updated_at)
SELECT s.code, s.name, s.description, s.level, s.goal, s.days_per_week, TRUE, u.id, CURRENT_TIMESTAMP(6)
FROM (
    SELECT 'DP-TREE-BEG-SKL-1D' AS code, 'Beginner · Skills · 1 day/week' AS name, 'Calisthenics plan for Beginner level · Skills goal · 1 training day per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'SKILLS' AS goal, 1 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-SKL-2D' AS code, 'Beginner · Skills · 2 days/week' AS name, 'Calisthenics plan for Beginner level · Skills goal · 2 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'SKILLS' AS goal, 2 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-SKL-3D' AS code, 'Beginner · Skills · 3 days/week' AS name, 'Calisthenics plan for Beginner level · Skills goal · 3 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'SKILLS' AS goal, 3 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-SKL-4D' AS code, 'Beginner · Skills · 4 days/week' AS name, 'Calisthenics plan for Beginner level · Skills goal · 4 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'SKILLS' AS goal, 4 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-SKL-5D' AS code, 'Beginner · Skills · 5 days/week' AS name, 'Calisthenics plan for Beginner level · Skills goal · 5 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'SKILLS' AS goal, 5 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-SKL-6D' AS code, 'Beginner · Skills · 6 days/week' AS name, 'Calisthenics plan for Beginner level · Skills goal · 6 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'SKILLS' AS goal, 6 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-SKL-7D' AS code, 'Beginner · Skills · 7 days/week' AS name, 'Calisthenics plan for Beginner level · Skills goal · 7 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'SKILLS' AS goal, 7 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-HLT-1D' AS code, 'Beginner · Health · 1 day/week' AS name, 'Calisthenics plan for Beginner level · Health goal · 1 training day per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'HEALTH' AS goal, 1 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-HLT-2D' AS code, 'Beginner · Health · 2 days/week' AS name, 'Calisthenics plan for Beginner level · Health goal · 2 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'HEALTH' AS goal, 2 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-HLT-3D' AS code, 'Beginner · Health · 3 days/week' AS name, 'Calisthenics plan for Beginner level · Health goal · 3 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'HEALTH' AS goal, 3 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-HLT-4D' AS code, 'Beginner · Health · 4 days/week' AS name, 'Calisthenics plan for Beginner level · Health goal · 4 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'HEALTH' AS goal, 4 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-HLT-5D' AS code, 'Beginner · Health · 5 days/week' AS name, 'Calisthenics plan for Beginner level · Health goal · 5 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'HEALTH' AS goal, 5 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-HLT-6D' AS code, 'Beginner · Health · 6 days/week' AS name, 'Calisthenics plan for Beginner level · Health goal · 6 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'HEALTH' AS goal, 6 AS days_per_week
    UNION ALL SELECT 'DP-TREE-BEG-HLT-7D' AS code, 'Beginner · Health · 7 days/week' AS name, 'Calisthenics plan for Beginner level · Health goal · 7 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Beginner' AS level, 'HEALTH' AS goal, 7 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-SKL-1D' AS code, 'Intermediate · Skills · 1 day/week' AS name, 'Calisthenics plan for Intermediate level · Skills goal · 1 training day per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'SKILLS' AS goal, 1 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-SKL-2D' AS code, 'Intermediate · Skills · 2 days/week' AS name, 'Calisthenics plan for Intermediate level · Skills goal · 2 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'SKILLS' AS goal, 2 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-SKL-3D' AS code, 'Intermediate · Skills · 3 days/week' AS name, 'Calisthenics plan for Intermediate level · Skills goal · 3 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'SKILLS' AS goal, 3 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-SKL-4D' AS code, 'Intermediate · Skills · 4 days/week' AS name, 'Calisthenics plan for Intermediate level · Skills goal · 4 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'SKILLS' AS goal, 4 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-SKL-5D' AS code, 'Intermediate · Skills · 5 days/week' AS name, 'Calisthenics plan for Intermediate level · Skills goal · 5 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'SKILLS' AS goal, 5 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-SKL-6D' AS code, 'Intermediate · Skills · 6 days/week' AS name, 'Calisthenics plan for Intermediate level · Skills goal · 6 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'SKILLS' AS goal, 6 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-SKL-7D' AS code, 'Intermediate · Skills · 7 days/week' AS name, 'Calisthenics plan for Intermediate level · Skills goal · 7 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'SKILLS' AS goal, 7 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-HLT-1D' AS code, 'Intermediate · Health · 1 day/week' AS name, 'Calisthenics plan for Intermediate level · Health goal · 1 training day per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'HEALTH' AS goal, 1 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-HLT-2D' AS code, 'Intermediate · Health · 2 days/week' AS name, 'Calisthenics plan for Intermediate level · Health goal · 2 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'HEALTH' AS goal, 2 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-HLT-3D' AS code, 'Intermediate · Health · 3 days/week' AS name, 'Calisthenics plan for Intermediate level · Health goal · 3 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'HEALTH' AS goal, 3 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-HLT-4D' AS code, 'Intermediate · Health · 4 days/week' AS name, 'Calisthenics plan for Intermediate level · Health goal · 4 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'HEALTH' AS goal, 4 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-HLT-5D' AS code, 'Intermediate · Health · 5 days/week' AS name, 'Calisthenics plan for Intermediate level · Health goal · 5 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'HEALTH' AS goal, 5 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-HLT-6D' AS code, 'Intermediate · Health · 6 days/week' AS name, 'Calisthenics plan for Intermediate level · Health goal · 6 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'HEALTH' AS goal, 6 AS days_per_week
    UNION ALL SELECT 'DP-TREE-INT-HLT-7D' AS code, 'Intermediate · Health · 7 days/week' AS name, 'Calisthenics plan for Intermediate level · Health goal · 7 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Intermediate' AS level, 'HEALTH' AS goal, 7 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-SKL-1D' AS code, 'Advanced · Skills · 1 day/week' AS name, 'Calisthenics plan for Advanced level · Skills goal · 1 training day per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'SKILLS' AS goal, 1 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-SKL-2D' AS code, 'Advanced · Skills · 2 days/week' AS name, 'Calisthenics plan for Advanced level · Skills goal · 2 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'SKILLS' AS goal, 2 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-SKL-3D' AS code, 'Advanced · Skills · 3 days/week' AS name, 'Calisthenics plan for Advanced level · Skills goal · 3 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'SKILLS' AS goal, 3 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-SKL-4D' AS code, 'Advanced · Skills · 4 days/week' AS name, 'Calisthenics plan for Advanced level · Skills goal · 4 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'SKILLS' AS goal, 4 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-SKL-5D' AS code, 'Advanced · Skills · 5 days/week' AS name, 'Calisthenics plan for Advanced level · Skills goal · 5 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'SKILLS' AS goal, 5 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-SKL-6D' AS code, 'Advanced · Skills · 6 days/week' AS name, 'Calisthenics plan for Advanced level · Skills goal · 6 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'SKILLS' AS goal, 6 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-SKL-7D' AS code, 'Advanced · Skills · 7 days/week' AS name, 'Calisthenics plan for Advanced level · Skills goal · 7 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'SKILLS' AS goal, 7 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-HLT-1D' AS code, 'Advanced · Health · 1 day/week' AS name, 'Calisthenics plan for Advanced level · Health goal · 1 training day per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'HEALTH' AS goal, 1 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-HLT-2D' AS code, 'Advanced · Health · 2 days/week' AS name, 'Calisthenics plan for Advanced level · Health goal · 2 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'HEALTH' AS goal, 2 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-HLT-3D' AS code, 'Advanced · Health · 3 days/week' AS name, 'Calisthenics plan for Advanced level · Health goal · 3 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'HEALTH' AS goal, 3 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-HLT-4D' AS code, 'Advanced · Health · 4 days/week' AS name, 'Calisthenics plan for Advanced level · Health goal · 4 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'HEALTH' AS goal, 4 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-HLT-5D' AS code, 'Advanced · Health · 5 days/week' AS name, 'Calisthenics plan for Advanced level · Health goal · 5 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'HEALTH' AS goal, 5 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-HLT-6D' AS code, 'Advanced · Health · 6 days/week' AS name, 'Calisthenics plan for Advanced level · Health goal · 6 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'HEALTH' AS goal, 6 AS days_per_week
    UNION ALL SELECT 'DP-TREE-ADV-HLT-7D' AS code, 'Advanced · Health · 7 days/week' AS name, 'Calisthenics plan for Advanced level · Health goal · 7 training days per week, built from the Push, Pull, Legs, Core, Planche, Full Body and Cardio progression trees.' AS description, 'Advanced' AS level, 'HEALTH' AS goal, 7 AS days_per_week
) s
JOIN users u ON u.email = 'contentmanager@calishealth.com'
WHERE NOT EXISTS (SELECT 1 FROM daily_plan_templates existing WHERE existing.code = s.code);

-- 4.2) Xep buoi tap vao tung ngay
INSERT INTO daily_plan_template_days (template_id, day_number, workout_id)
SELECT t.id, d.day_number, w.id
FROM (
    SELECT 'DP-TREE-BEG-SKL-1D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-2D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-2D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-3D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-3D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-3D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-4D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-4D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-4D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-4D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-5D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-5D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-5D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-5D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-5D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-6D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-6D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-6D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-6D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-6D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-6D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-7D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-7D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-7D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-7D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-7D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-7D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-SKL-7D' AS tcode, 7 AS day_number, 'WO-TREE-CARDIO-BEG-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-1D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-2D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-2D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-3D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-3D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-3D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-4D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-4D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-4D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-4D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-5D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-5D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-5D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-5D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-5D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-6D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-6D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-6D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-6D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-6D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-6D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-7D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-7D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-7D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-7D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-7D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-7D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-BEG-HLT-7D' AS tcode, 7 AS day_number, 'WO-TREE-CARDIO-BEG-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-1D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-2D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-2D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-3D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-3D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-3D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-4D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-4D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-4D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-4D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-5D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-5D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-5D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-5D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-5D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-6D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-6D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-6D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-6D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-6D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-6D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-7D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-7D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-7D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-7D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-7D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-7D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-SKL-7D' AS tcode, 7 AS day_number, 'WO-TREE-CARDIO-INT-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-1D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-2D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-2D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-3D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-3D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-3D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-4D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-4D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-4D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-4D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-5D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-5D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-5D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-5D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-5D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-6D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-6D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-6D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-6D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-6D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-6D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-7D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-7D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-7D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-7D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-7D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-7D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-INT-HLT-7D' AS tcode, 7 AS day_number, 'WO-TREE-CARDIO-INT-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-1D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-2D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-2D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-3D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-3D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-3D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-4D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-4D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-4D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-4D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-5D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-5D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-5D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-5D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-5D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-6D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-6D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-6D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-6D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-6D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-6D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-7D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-7D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-7D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-7D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-7D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-7D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-SKL-7D' AS tcode, 7 AS day_number, 'WO-TREE-CARDIO-ADV-SKL' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-1D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-2D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-2D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-3D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-3D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-3D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-4D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-4D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-4D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-4D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-5D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-5D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-5D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-5D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-5D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-6D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-6D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-6D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-6D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-6D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-6D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-7D' AS tcode, 1 AS day_number, 'WO-TREE-PUSH-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-7D' AS tcode, 2 AS day_number, 'WO-TREE-PULL-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-7D' AS tcode, 3 AS day_number, 'WO-TREE-LEGS-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-7D' AS tcode, 4 AS day_number, 'WO-TREE-CORE-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-7D' AS tcode, 5 AS day_number, 'WO-TREE-PLAN-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-7D' AS tcode, 6 AS day_number, 'WO-TREE-FULL-ADV-HLT' AS wcode
    UNION ALL SELECT 'DP-TREE-ADV-HLT-7D' AS tcode, 7 AS day_number, 'WO-TREE-CARDIO-ADV-HLT' AS wcode
) d
JOIN daily_plan_templates t ON t.code = d.tcode
JOIN workout_entries w ON w.code = d.wcode
WHERE NOT EXISTS (
    SELECT 1 FROM daily_plan_template_days existing
    WHERE existing.template_id = t.id AND existing.day_number = d.day_number
);

-- 4.3) Invariant: moi (cap do, muc tieu, so buoi/tuan) chi co MOT plan active.
UPDATE daily_plan_templates t
JOIN daily_plan_templates seeded
  ON seeded.code REGEXP '^DP-TREE-(BEG|INT|ADV)-(SKL|HLT)-[1-7]D$'
 AND seeded.active = TRUE
 AND seeded.level = t.level
 AND seeded.goal = t.goal
 AND seeded.days_per_week = t.days_per_week
SET t.active = FALSE, t.updated_at = CURRENT_TIMESTAMP(6)
WHERE t.active = TRUE AND t.id <> seeded.id;

-- 4.4) Backfill: template cu (khong co cot goal) -> HEALTH, de khong ro "NULL".
UPDATE daily_plan_templates
SET goal = 'HEALTH'
WHERE goal IS NULL;

