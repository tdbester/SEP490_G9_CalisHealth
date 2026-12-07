// Sinh V113: nhip tuan + ke hoach tap theo (cap do, muc tieu, so buoi/tuan, so phut).
// Chay: node scripts/gen-v113-seed.cjs
const fs = require("node:fs");
const path = require("node:path");

const LEVELS = [
  { key: "BEG", name: "Beginner" },
  { key: "INT", name: "Intermediate" },
  { key: "ADV", name: "Advanced" },
];
const GOALS = [
  { key: "HLT", name: "HEALTH" },
  { key: "SKL", name: "SKILLS" },
];
// So bai moi buoi theo so phut — khong qua nhieu bai.
const EXERCISES_PER_SESSION = { 15: 3, 30: 5, 45: 7, 60: 9 };
// Thu tu cac nhom buoi tap trong tuan (mỗi ngày một nhóm khác nhau).
const FOCUS_ORDER = ["PUSH", "PULL", "LEGS", "CORE", "PLAN", "FULL", "CARDIO"];
const FOCUS_LABEL = {
  PUSH: "Push & Handstand",
  PULL: "Pull & Muscle-up",
  LEGS: "Legs",
  CORE: "Core",
  PLAN: "Planche & Leverage",
  FULL: "Full Body",
  CARDIO: "Cardio & Conditioning",
};
// So phut de xuat cho nhip tuan theo so buoi/tuan.
// Gia tri cu duoc chuan hoa ve 4 muc co dinh o V114 (15/30/45/60).
const RHYTHM_MINUTES = { 1: 45, 2: 40, 3: 35, 4: 30, 5: 30, 6: 25, 7: 20 };
// So tuan keo hoach cho tung cap do x muc tieu.
const PLAN_WEEKS = {
  BEG: { HLT: 6, SKL: 8 },
  INT: { HLT: 6, SKL: 8 },
  ADV: { HLT: 8, SKL: 12 },
};
// Bitmask MON..CN (bit 0 = MON ... bit 6 = CN).
const MASKS = {
  1: 0b0000001,
  2: 0b0001001,
  3: 0b0010101,
  4: 0b0011011,
  5: 0b0011111,
  6: 0b0111111,
  7: 0b1111111,
};

const TMP = process.env.TEMP || "C:/Windows/Temp";
const raw = fs
  .readFileSync(path.join(TMP, "tree_comp.txt"), "utf8")
  .replace(/\r/g, "")
  .trim()
  .split("\n");

// workout code -> danh sach bai tap
const workouts = new Map();
for (const line of raw) {
  const parts = line.split("\t");
  if (parts.length < 7) continue;
  const [wcode, order, ecode, sets, reps, duration, rest] = parts;
  if (!workouts.has(wcode)) workouts.set(wcode, []);
  workouts.get(wcode).push({
    exercise: ecode,
    sets: +sets,
    reps: +reps,
    duration: +duration,
    rest: +rest,
  });
}

const treeCode = (focus, levelKey, goalKey) =>
  ["WO-TREE", focus, levelKey, goalKey].join("-");
const minWorkoutCode = (minutes, focus, levelKey, goalKey) =>
  ["WO-MIN", minutes, focus, levelKey, goalKey].join("-");
const planCode = (levelKey, goalKey, days, minutes) =>
  ["DP", levelKey, goalKey, days + "D", minutes + "P"].join("-");
const rhythmCode = (levelKey, goalKey, days) =>
  ["WR-SEED", levelKey, goalKey, days + "D"].join("-");

// ---------------------------------------------------------------------------------
// 1) BUOI TAP THEO SO PHUT — 168 buoi tap
//    (3 cap do x 2 muc tieu x 4 muc phut x 7 nhom buoi tap)
//    Moi buoi tap 15P = 3 bai | 30P = 5 bai | 45P = 7 bai | 60P = 9 bai.
//    Bai lay tu nhom tuong ung truoc; neu thieu (60 phut) thi bun them tu nhom khac,
//    uu tien cac bai chua xuat hien trong buoi do.
// ---------------------------------------------------------------------------------
const minWorkouts = [];
const minWorkoutItems = [];
for (const level of LEVELS) {
  for (const goal of GOALS) {
    for (const minutes of Object.keys(EXERCISES_PER_SESSION).map(Number)) {
      const count = EXERCISES_PER_SESSION[minutes];
      for (const focus of FOCUS_ORDER) {
        const primary = workouts.get(treeCode(focus, level.key, goal.key)) || [];
        const items = [];
        const seen = new Set();
        for (const item of primary) {
          if (items.length >= count) break;
          if (seen.has(item.exercise)) continue;
          seen.add(item.exercise);
          items.push(item);
        }
        if (items.length < count) {
          // Bun them tu cac nhom khac (khong trung) cho buoi 45/60 phut.
          // Uu tien cac nhom cung trong tuan (theo FOCUS_ORDER) de buoi tap
          // van giu chuyen de: Push -> Pull -> Legs -> ...
          for (const donor of FOCUS_ORDER) {
            if (donor === focus) continue;
            const extra = workouts.get(treeCode(donor, level.key, goal.key)) || [];
            for (const item of extra) {
              if (items.length >= count) break;
              if (seen.has(item.exercise)) continue;
              seen.add(item.exercise);
              items.push(item);
            }
            if (items.length >= count) break;
          }
        }
        if (items.length !== count) {
          throw new Error(
            "Khong du bai cho buoi " +
              minutes +
              " phut " +
              focus +
              " " +
              level.key +
              "/" +
              goal.key +
              " (" +
              items.length +
              "/" +
              count +
              ")",
          );
        }
        const code = minWorkoutCode(minutes, focus, level.key, goal.key);
        minWorkouts.push({
          code,
          name:
            level.name +
            " · " +
            (goal.name === "HEALTH" ? "Health" : "Skills") +
            " · " +
            FOCUS_LABEL[focus] +
            " · " +
            minutes +
            " min",
          description:
            FOCUS_LABEL[focus] +
            " calisthenics session for " +
            level.name +
            " · " +
            count +
            " exercises · about " +
            minutes +
            " minutes.",
          level: level.name,
          totalSets: items.reduce((sum, e) => sum + e.sets, 0),
          estimatedDuration: minutes,
        });
        items.forEach((item, index) => {
          minWorkoutItems.push({
            wcode: code,
            exercise: item.exercise,
            order: index,
            sets: item.sets,
            reps: item.reps,
            duration: item.duration,
            rest: item.rest,
          });
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------------
// 2) KEEP HOACH TAP (168 template) — moi ngay mot nhom buoi tap khac nhau
// ---------------------------------------------------------------------------------
const templates = [];
const templateDays = [];
for (const level of LEVELS) {
  for (const goal of GOALS) {
    for (let days = 1; days <= 7; days += 1) {
      for (const minutes of Object.keys(EXERCISES_PER_SESSION).map(Number)) {
        const code = planCode(level.key, goal.key, days, minutes);
        templates.push({
          code,
          level: level.name,
          goal: goal.name,
          days,
          minutes,
        });
        for (let day = 1; day <= days; day += 1) {
          const focus = FOCUS_ORDER[day - 1];
          templateDays.push({
            tcode: code,
            day,
            wcode: minWorkoutCode(minutes, focus, level.key, goal.key),
          });
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------------
// 3) NHIP TUAN (42 rule)
// ---------------------------------------------------------------------------------
const rhythms = [];
for (const level of LEVELS) {
  for (const goal of GOALS) {
    for (let days = 1; days <= 7; days += 1) {
      rhythms.push({
        code: rhythmCode(level.key, goal.key, days),
        level: level.name,
        goal: goal.name,
        days,
        mask: MASKS[days],
        weeks: PLAN_WEEKS[level.key][goal.key],
        minutes: RHYTHM_MINUTES[days],
      });
    }
  }
}

// ---------------------------------------------------------------------------------
// SINH FILE SQL
// ---------------------------------------------------------------------------------
const out = [];
const push = (s) => out.push(s);
const q = (v) => "'" + String(v).replace(/'/g, "''") + "'";
const num = (v) => (v ? String(v) : "NULL");
const seedPattern = "^DP-(BEG|INT|ADV)-(SKL|HLT)-[1-7]D-(15|30|45|60)P$";

push(
  "-- =====================================================================================",
);
push("-- V113 - NHIP TUAN + KEEP HOACH TAP THEO SO PHUT UOC TINH");
push("--");
push("-- FILE NAY DUOC SINH BOI scripts/gen-v113-seed.cjs - sua gen script roi sinh lai.");
push("--");
push("-- NOI DUNG");
push("--   1. Them cot daily_plan_templates.estimated_minutes_per_session (15/30/45/60).");
push("--   2. Them cot member_profiles.minutes_per_session - lua chon cua member.");
push("--   3. Nhip tuan: 42 rule (3 cap do x 2 muc tieu x 7 so buoi/tuan).");
push("--      Moi cap do co 7 cach sap xep lich khac nhau theo so buoi/tuan.");
push("--   4. Ke hoach tap: 168 template (3 cap do x 2 muc tieu x 7 so buoi x 4 so phut).");
push("--      Moi muc phut dung MOT buoi tap rieng voi so bai hop ly:");
push("--      15 phut = 3 bai | 30 phut = 5 bai | 45 phut = 7 bai | 60 phut = 9 bai.");
push("--   5. 168 buoi tap (WO-MIN-<PHUT>-<NHOM>-<CAP DO>-<MUC TIEU>) de xep vao tung ngay.");
push("--      Thu tu trong tuan: PUSH, PULL, LEGS, CORE, PLAN, FULL, CARDIO.");
push("--");
push("-- QUY TAC");
push("--   - Ma rule     : WR-SEED-<CAP DO>-<MUC TIEU>-<SO BUOI>D   (BEG/INT/ADV, HLT/SKL)");
push("--   - Ma template : DP-<CAP DO>-<MUC TIEU>-<SO BUOI>D-<PHUT>P  (P = phut)");
push("--   - Ma buoi tap : WO-MIN-<PHUT>-<NHOM>-<CAP DO>-<MUC TIEU>");
push("--   - CHI MOT rule ACTIVE cho moi bo (level, goal, days_per_week).");
push("--   - CHI MOT template ACTIVE cho moi bo (level, goal, days_per_week, minutes).");
push("--   - Level lay tu bang fitness_levels (status = ACTIVE) - khong hard-code.");
push("--   - Moi lenh idempotent: chay lai nhieu lan khong doi gi.");
push(
  "-- =====================================================================================",
);
push("");
push("-- -------------------------------------------------------------------------------------");
push("-- 0) COT MOI + INDEX");
push("-- -------------------------------------------------------------------------------------");
push("ALTER TABLE daily_plan_templates");
push("    ADD COLUMN estimated_minutes_per_session INT NOT NULL DEFAULT 30 AFTER days_per_week;");
push("");
push("ALTER TABLE member_profiles");
push("    ADD COLUMN minutes_per_session INT NOT NULL DEFAULT 0 AFTER days_per_week;");
push("");
push("-- Index cu chi khoa theo (level, days_per_week, active) - thay bang ban khop 4 chieu.");
push("ALTER TABLE daily_plan_templates DROP INDEX idx_daily_plan_templates_match;");
push("CREATE INDEX idx_daily_plan_templates_match");
push("    ON daily_plan_templates (level, goal, days_per_week, estimated_minutes_per_session, active);");
push("");
push("-- -------------------------------------------------------------------------------------");
push("-- 1) NHIP TUAN - 7 cach sap xep lich cho moi cap do x muc tieu");
push("-- -------------------------------------------------------------------------------------");
push("--   1 buoi : MON");
push("--   2 buoi : MON, THU");
push("--   3 buoi : MON, WED, FRI");
push("--   4 buoi : MON, TUE, THU, FRI");
push("--   5 buoi : MON -> FRI");
push("--   6 buoi : MON -> SAT");
push("--   7 buoi : MON -> SUN");
push("DROP TEMPORARY TABLE IF EXISTS seed_weekly_rhythm_rules;");
push("CREATE TEMPORARY TABLE seed_weekly_rhythm_rules (");
push("    code                VARCHAR(40) NOT NULL,");
push("    level_name          VARCHAR(30) NOT NULL,");
push("    goal                VARCHAR(20) NOT NULL,");
push("    days_per_week       INT         NOT NULL,");
push("    weekday_mask        INT         NOT NULL,");
push("    plan_duration_weeks INT         NOT NULL,");
push("    minutes_per_session INT         NOT NULL,");
push("    PRIMARY KEY (code)");
push(") ENGINE=InnoDB;");
push("");
push("INSERT INTO seed_weekly_rhythm_rules");
push("    (code, level_name, goal, days_per_week, weekday_mask, plan_duration_weeks, minutes_per_session)");
push("VALUES");
push(
  rhythms
    .map(
      (r) =>
        "    (" +
        [
          q(r.code),
          q(r.level),
          q(r.goal),
          r.days,
          r.mask,
          r.weeks,
          r.minutes,
        ].join(", ") +
        ")",
    )
    .join(",\n") + ";",
);
push("");
push("INSERT INTO weekly_rhythm_rules");
push("    (code, level, goal, days_per_week, weekday_mask, plan_duration_weeks,");
push("     minutes_per_session, active, created_by, updated_at)");
push("SELECT s.code, fl.name, s.goal, s.days_per_week, s.weekday_mask, s.plan_duration_weeks,");
push("       s.minutes_per_session, TRUE, u.id, CURRENT_TIMESTAMP(6)");
push("FROM seed_weekly_rhythm_rules s");
push("JOIN fitness_levels fl ON fl.name = s.level_name AND fl.status = 'ACTIVE'");
push("JOIN users u ON u.email = 'contentmanager@calishealth.com'");
push("WHERE NOT EXISTS (");
push("    SELECT 1 FROM weekly_rhythm_rules existing WHERE existing.code = s.code");
push(");");
push("");
push("DROP TEMPORARY TABLE IF EXISTS seed_weekly_rhythm_rules;");
push("");
push("-- INVARIANT: moi bo (cap do, muc tieu, so buoi/tuan) chi co MOT rule ACTIVE.");
push("-- Rule trung bi chuyen sang INACTIVE, KHONG xoa.");
push("UPDATE weekly_rhythm_rules rule");
push("JOIN weekly_rhythm_rules kept");
push("  ON kept.level = rule.level");
push(" AND kept.goal = rule.goal");
push(" AND kept.days_per_week = rule.days_per_week");
push(" AND kept.code LIKE 'WR-SEED-%'");
push(" AND kept.active = TRUE");
push(" AND kept.id <> rule.id");
push("SET rule.active = FALSE, rule.updated_at = CURRENT_TIMESTAMP(6)");
push("WHERE rule.active = TRUE;");
push("");
push("-- -------------------------------------------------------------------------------------");
push("-- 2) BUOI TAP THEO SO PHUT — 168 buoi tap (3 cap do x 2 muc tieu x 4 muc phut x 7 nhom)");
push("-- -------------------------------------------------------------------------------------");
push("-- So bai moi buoi: 15P = 3 | 30P = 5 | 45P = 7 | 60P = 9.");
push("DROP TEMPORARY TABLE IF EXISTS seed_workouts;");
push("CREATE TEMPORARY TABLE seed_workouts (");
push("    code               VARCHAR(40) NOT NULL,");
push("    name               VARCHAR(120) NOT NULL,");
push("    description        VARCHAR(255) NOT NULL,");
push("    level_name         VARCHAR(30) NOT NULL,");
push("    total_sets         INT NOT NULL,");
push("    estimated_duration INT NOT NULL,");
push("    PRIMARY KEY (code)");
push(") ENGINE=InnoDB;");
push("");
push("INSERT INTO seed_workouts");
push("    (code, name, description, level_name, total_sets, estimated_duration)");
push("VALUES");
push(
  minWorkouts
    .map(
      (w) =>
        "    (" +
        [
          q(w.code),
          q(w.name),
          q(w.description),
          q(w.level),
          w.totalSets,
          w.estimatedDuration,
        ].join(", ") +
        ")",
    )
    .join(",\n") + ";",
);
push("");
push("INSERT INTO workout_entries");
push("    (code, name, description, type, level, source, moderation_status, template_status,");
push("     days_per_week, day_sequence, total_sets, estimated_duration, created_by, updated_at)");
push("SELECT s.code, s.name, s.description, 'FLEX', fl.name, 'SYSTEM', 'ACTIVE', 'PUBLISHED',");
push("       3, 1, s.total_sets, s.estimated_duration, u.id, CURRENT_TIMESTAMP(6)");
push("FROM seed_workouts s");
push("JOIN fitness_levels fl ON fl.name = s.level_name AND fl.status = 'ACTIVE'");
push("JOIN users u ON u.email = 'contentmanager@calishealth.com'");
push("WHERE NOT EXISTS (SELECT 1 FROM workout_entries existing WHERE existing.code = s.code);");
push("");
push("DROP TEMPORARY TABLE IF EXISTS seed_workouts;");
push("");
push("DROP TEMPORARY TABLE IF EXISTS seed_workout_items;");
push("CREATE TEMPORARY TABLE seed_workout_items (");
push("    workout_code    VARCHAR(40) NOT NULL,");
push("    exercise_code   VARCHAR(30) NOT NULL,");
push("    display_order   INT NOT NULL,");
push("    sets            INT NOT NULL,");
push("    reps            INT DEFAULT NULL,");
push("    duration_seconds INT DEFAULT NULL,");
push("    rest_seconds    INT NOT NULL,");
push("    PRIMARY KEY (workout_code, display_order)");
push(") ENGINE=InnoDB;");
push("");
push("INSERT INTO seed_workout_items");
push("    (workout_code, exercise_code, display_order, sets, reps, duration_seconds, rest_seconds)");
push("VALUES");
push(
  minWorkoutItems
    .map(
      (r) =>
        "    (" +
        [
          q(r.wcode),
          q(r.exercise),
          r.order,
          r.sets,
          num(r.reps),
          num(r.duration),
          r.rest,
        ].join(", ") +
        ")",
    )
    .join(",\n") + ";",
);
push("");
push("INSERT INTO workout_exercises (workout_id, exercise_id, display_order, sets, reps, duration_seconds, rest_seconds)");
push("SELECT w.id, e.id, s.display_order, s.sets, s.reps, s.duration_seconds, s.rest_seconds");
push("FROM seed_workout_items s");
push("JOIN workout_entries w ON w.code = s.workout_code");
push("JOIN exercises e ON e.code = s.exercise_code");
push("WHERE NOT EXISTS (");
push("    SELECT 1 FROM workout_exercises existing");
push("    WHERE existing.workout_id = w.id AND existing.exercise_id = e.id");
push(");");
push("");
push("DROP TEMPORARY TABLE IF EXISTS seed_workout_items;");
push("");
push("-- -------------------------------------------------------------------------------------");
push("-- 3) KEEP HOACH TAP - 168 template theo (cap do, muc tieu, so buoi/tuan, so phut)");
push("-- -------------------------------------------------------------------------------------");
push("DROP TEMPORARY TABLE IF EXISTS seed_plan_templates;");
push("CREATE TEMPORARY TABLE seed_plan_templates (");
push("    code              VARCHAR(40) NOT NULL,");
push("    level_name        VARCHAR(30) NOT NULL,");
push("    goal              VARCHAR(20) NOT NULL,");
push("    days_per_week     INT NOT NULL,");
push("    estimated_minutes INT NOT NULL,");
push("    PRIMARY KEY (code)");
push(") ENGINE=InnoDB;");
push("");
push("INSERT INTO seed_plan_templates");
push("    (code, level_name, goal, days_per_week, estimated_minutes)");
push("VALUES");
push(
  templates
    .map(
      (r) =>
        "    (" +
        [
          q(r.code),
          q(r.level),
          q(r.goal),
          r.days,
          r.minutes,
        ].join(", ") +
        ")",
    )
    .join(",\n") + ";",
);
push("");
push("INSERT INTO daily_plan_templates");
push("    (code, name, description, level, goal, days_per_week, estimated_minutes_per_session,");
push("     active, created_by, updated_at)");
push("SELECT s.code,");
push("       CONCAT(fl.name, ' · ', CASE s.goal WHEN 'HEALTH' THEN 'Health' ELSE 'Skills' END,");
push("              ' · ', s.days_per_week, ' day/week · ', s.estimated_minutes, ' min'),");
push("       CONCAT('Calisthenics plan for ', fl.name, ' level · ',");
push("              CASE s.goal WHEN 'HEALTH' THEN 'Health' ELSE 'Skills' END,");
push("              ' goal · ', s.days_per_week, ' training day(s) per week · about ',");
push("              s.estimated_minutes, ' minutes per session.'),");
push("       fl.name, s.goal, s.days_per_week, s.estimated_minutes, TRUE, u.id, CURRENT_TIMESTAMP(6)");
push("FROM seed_plan_templates s");
push("JOIN fitness_levels fl ON fl.name = s.level_name AND fl.status = 'ACTIVE'");
push("JOIN users u ON u.email = 'contentmanager@calishealth.com'");
push("WHERE NOT EXISTS (");
push("    SELECT 1 FROM daily_plan_templates existing WHERE existing.code = s.code");
push(");");
push("");
push("DROP TEMPORARY TABLE IF EXISTS seed_plan_templates;");
push("");
push("-- Xep buoi tap vao tung ngay.");
push("-- Thu tu trong tuan: PUSH, PULL, LEGS, CORE, PLANCHE, FULL BODY, CARDIO.");
push("-- Moi ngay dung buoi tap cua nhom do, voi so phut uoc tinh cua template.");
push("DROP TEMPORARY TABLE IF EXISTS seed_plan_days;");
push("CREATE TEMPORARY TABLE seed_plan_days (");
push("    tcode      VARCHAR(40) NOT NULL,");
push("    day_number INT NOT NULL,");
push("    wcode      VARCHAR(40) NOT NULL,");
push("    PRIMARY KEY (tcode, day_number)");
push(") ENGINE=InnoDB;");
push("");
push("INSERT INTO seed_plan_days (tcode, day_number, wcode) VALUES");
push(
  templateDays
    .map((r) => "    (" + [q(r.tcode), r.day, q(r.wcode)].join(", ") + ")")
    .join(",\n") + ";",
);
push("");
push("INSERT INTO daily_plan_template_days (template_id, day_number, workout_id)");
push("SELECT t.id, d.day_number, w.id");
push("FROM seed_plan_days d");
push("JOIN daily_plan_templates t ON t.code = d.tcode");
push("JOIN workout_entries w ON w.code = d.wcode");
push("WHERE NOT EXISTS (");
push("    SELECT 1 FROM daily_plan_template_days existing");
push("    WHERE existing.template_id = t.id AND existing.day_number = d.day_number");
push(");");
push("");
push("DROP TEMPORARY TABLE IF EXISTS seed_plan_days;");
push("");
push("-- Template cu (DP-TREE-*) -> INACTIVE vi gio da co template theo so phut. KHONG xoa.");
push("UPDATE daily_plan_templates");
push("SET active = FALSE, updated_at = CURRENT_TIMESTAMP(6)");
push("WHERE code LIKE 'DP-TREE-%'");
push("  AND active = TRUE;");
push("");
push("-- INVARIANT: moi bo (cap do, muc tieu, so buoi/tuan, so phut) chi co MOT template ACTIVE.");
push("-- Chi template SEED duoc giu ACTIVE; template khac cung bo bi chuyen sang INACTIVE.");
push("UPDATE daily_plan_templates t");
push("JOIN daily_plan_templates seeded");
push("  ON seeded.code REGEXP '" + seedPattern + "'");
push(" AND seeded.active = TRUE");
push(" AND seeded.level = t.level");
push(" AND seeded.goal = t.goal");
push(" AND seeded.days_per_week = t.days_per_week");
push(" AND seeded.estimated_minutes_per_session = t.estimated_minutes_per_session");
push(" AND seeded.id <> t.id");
push("SET t.active = FALSE, t.updated_at = CURRENT_TIMESTAMP(6)");
push("WHERE t.active = TRUE;");
push("");

const target = path.join(
  "server",
  "src",
  "main",
  "resources",
  "db",
  "migration",
  "V113__seed_weekly_rhythm_rules.sql",
);
fs.writeFileSync(target, out.join("\n").replace(/\r\n/g, "\n"), "utf8");
console.log(
  "OK: " +
    rhythms.length +
    " rules, " +
    minWorkouts.length +
    " workouts, " +
    minWorkoutItems.length +
    " workout items, " +
    templates.length +
    " templates, " +
    templateDays.length +
    " plan days.",
);
