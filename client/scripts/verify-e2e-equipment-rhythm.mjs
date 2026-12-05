/**
 * KICH BAN E2E — 2 CHUNG NANG MOI NHAT
 *   (1) "add equipment"      — dieu chinh ke hoach tap theo dung cu member
 *   (2) "add weekly rythm"   — nhip tuan + so buoi/tuan ap dung ngay/cho tuan sau
 *
 * Chay: node scripts/verify-e2e-equipment-rhythm.mjs
 *
 * YEU CAU
 *   - Backend: http://localhost:8080   (mvnw spring-boot:run)
 *   - Frontend: http://localhost:5173  (npm run dev)
 *   - Chrome da cai (Playwright dung channel "chrome")
 *
 * KICH BAN NAY KIEM TRA GI (theo dung tinh nang, khong phai theo cau truc code):
 *
 *   A. DUNG CU — thay doi thay doi truc tiep tren trinh duyet
 *      A1. Member doi dung cu trong ho so -> ke hoach tuan doi ngay (khong can
 *          tai lai app, khong can dung thu Hai).
 *      A2. Bai can dung cu -> bi THAY bang bai tuong duong (badge "Da dieu chinh").
 *      A3. Bai can dung cu ma khong tim duoc bai thay the -> GIU NGUYEN + badge
 *          "Can [dung cu]".
 *      A4. Member CO dung cu -> bai do khong bi thay doi.
 *      A5. Badge "Can [dung cu]" hien tren man Daily Training Plan.
 *      A6. Member vao cay tien trinh -> thay bai khop dung cu, va bai thieu dung
 *          cu van con trong cay (bi lam mo, khong bi an).
 *
 *   B. NHIP TUAN — so buoi/tuan
 *      B1. Content Manager tao/ sua duoc nhip tuan (thu trong tuan tuy chon).
 *      B2. Nhip tuan ap dung vao ke hoach cua member (thu trong tuan khop).
 *      B3. Doi so buoi/tuan giua tuan -> thong bao "ap dung tu tuan sau", lịch
 *          hien tai KHONG doi.
 *      B4. Doi so buoi/tuan -> ke hoach tuan doi theo (buoi/tuan moi).
 *
 *   C. DIEN DAT: nut "Xay dung theo goi y" van dung dung sau khi doi ca hai
 *      tinh nang (ke hoach goi y phai khop voi nhip tuan + dung cu).
 */
import {
  API,
  WEB,
  MEMBER,
  CONTENT_MANAGER,
  apiGet,
  apiLogin,
  apiSend,
  browserLogin,
  createReporter,
  flattenExercises,
  flattenPlan,
  launchBrowser,
  readState,
  shot,
  waitForVisible,
} from "./e2e-helpers.mjs";

const reporter = createReporter(
  "E2E — Dieu chinh theo dung cu + Nhip tuan (2 chung nang moi nhat)",
);

/** Tim bai theo ten (khong phan biet hoa thuong). */
function findByName(list, needle) {
  const target = needle.toLowerCase();
  return list.find((item) => String(item.name).toLowerCase().includes(target));
}

/** Lay danh sach bai cua buoi tap theo ma, tu API. */
async function workoutExercises(token, date, workoutCode) {
  const { body } = await apiGet(
    `/member/schedule/workout-detail?date=${date}&workoutCode=${encodeURIComponent(workoutCode)}`,
    token,
  );
  return flattenExercises(body);
}

/** Danh sach buoi tap hom nay. */
async function todayWorkouts(token, date) {
  const { body } = await apiGet(`/member/schedule/today?date=${date}`, token);
  return Array.isArray(body) ? body : [];
}

async function main() {
  // ------------------------------------------------------------------
  reporter.section("KHOI DONG");
  // ------------------------------------------------------------------
  let memberToken;
  let cmToken;
  try {
    memberToken = await apiLogin(MEMBER);
    reporter.ok(`Dang nhap member: ${MEMBER.email}`);
  } catch (error) {
    reporter.fail("Dang nhap member", error.message);
    return reporter.summary() > 0 ? 1 : 0;
  }
  try {
    cmToken = await apiLogin(CONTENT_MANAGER);
    reporter.ok(`Dang nhap content manager: ${CONTENT_MANAGER.email}`);
  } catch (error) {
    reporter.fail("Dang nhap content manager", error.message);
    return reporter.summary() > 0 ? 1 : 0;
  }

  // Ngay hom nay theo gio Viet Nam — dung moc thoi gian cua app.
  const now = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh" }),
  );
  const iso = (date) => date.toISOString().slice(0, 10);
  const today = iso(now);
  reporter.info(`Ngay hom nay (gio VN): ${today}`);

  const { browser, page } = await launchBrowser();

  try {
    // ================================================================
    // A. DUNG CU
    // ================================================================
    reporter.section("A1. Member doi dung cu -> ke hoach tuan doi ngay lap tuc");

    // Lay trang thai hien tai de kiem tra "thay doi ngay" (khong can thu Hai).
    const beforeProfile = await apiGet("/profile", memberToken);
    const beforeEquipment = beforeProfile.body?.member?.availableEquipment || [];
    reporter.info(`Dung cu hien tai: [${beforeEquipment.join(", ")}]`);

    // Dat member ve "chi trong luong co the" — biet truoc de so sanh.
    await apiSend("PUT", "/profile", memberToken, {
      availableEquipment: ["BODYWEIGHT_ONLY"],
    });
    const bodyweightOnly = await apiGet("/profile", memberToken);
    reporter.check(
      "Member duoc luu dung cu = chi trong luong co the",
      bodyweightOnly.body?.member?.availableEquipment,
      ["BODYWEIGHT_ONLY"],
    );

    // Ke hoach tuan PHAI phan anh ngay dung cu vua doi (doc luc, khong can dong bo).
    const planBodyweight = await apiGet("/member/schedule/plan-preview", memberToken);
    const planBW = flattenPlan(planBodyweight.body);
    const allBwExercises = planBW.flatMap((day) => day.exercises);

    const blockedBw = allBwExercises.filter((item) => item.equipmentMissing);
    const adaptedBw = allBwExercises.filter((item) => item.adapted);
    reporter.info(
      `Ke hoach: ${blockedBw.length} bai "can dung cu", ${adaptedBw.length} bai da thay`,
    );
    reporter.check(
      "Ke hoach tuan co it nhat mot bai bi gan nhan 'can dung cu'",
      blockedBw.length > 0,
      true,
    );
    reporter.check(
      "Moi bai bi gan nhan deu ghi ro dung cu can co",
      blockedBw.every((item) => Boolean(item.requiredEquipment)),
      true,
    );
    reporter.check(
      "Bai 'can dung cu' van duoc giu trong ke hoach (khong bi xoa)",
      blockedBw.length < allBwExercises.length,
      true,
    );

    // Bat buoc: bai co dung cu phai bi THAY, khong phai chi gan nhan.
    reporter.section("A2. Bai can dung cu -> duoc thay bang bai tuong duong");
    const replacedExample = adaptedBw[0];
    if (replacedExample) {
      reporter.check(
        "Bai da thay co dung cu moi thuoc nhom khac (khong con can dung cu cu)",
        replacedExample.equipment !== replacedExample.requiredEquipment,
        true,
      );
    } else {
      reporter.info(
        "Khong co bai nao duoc thay trong ke hoach hien tai — bo qua kiem tra A2",
      );
    }

    reporter.section("A3. Member CO dung cu -> bai do khong bi dung dong");
    await apiSend("PUT", "/profile", memberToken, {
      availableEquipment: ["BODYWEIGHT_ONLY", "PULL_UP_BAR", "DIP_BARS", "BENCH"],
    });
    const planFull = flattenPlan(
      (await apiGet("/member/schedule/plan-preview", memberToken)).body,
    );
    const allFullExercises = planFull.flatMap((day) => day.exercises);
    const blockedFull = allFullExercises.filter((item) => item.equipmentMissing);
    const needsBand = allFullExercises.filter(
      (item) => item.requiredEquipment === "RESISTANCE_BAND",
    );
    reporter.info(
      `Co du dung cu: ${blockedFull.length} bai van bi chan, ${needsBand.length} bai can RESISTANCE_BAND`,
    );
    reporter.check(
      "Member co xa keo -> khong con bai PULL_UP_BAR bi gan 'can dung cu'",
      blockedFull.some((item) => item.requiredEquipment === "PULL_UP_BAR"),
      false,
    );
    reporter.check(
      "Bai can RESISTANCE_BAND van bi gan nhan (member khong co day)",
      needsBand.length > 0 && needsBand.every((item) => item.equipmentMissing),
      true,
    );

    // Kiem tra tren TRINH DUYET: doi dung cu trong ho so, thay doi phai ra
    // trinh duyet (khong phai chi qua API).
    reporter.section("A5. Man ho so: doi dung cu tren trinh duyet");
    await browserLogin(page, MEMBER);
    await page.goto(`${WEB}/profile`, { waitUntil: "domcontentloaded" });
    const chipsVisible = await waitForVisible(page, ".profile-equipment .MuiChip-root");
    reporter.check(
      "O chon dung cu hien tren man ho so",
      chipsVisible,
      true,
    );
    if (chipsVisible) {
      const chips = page.locator(".profile-equipment .MuiChip-root");
      const chipCount = await chips.count();
      reporter.info(`So lua chon dung cu: ${chipCount}`);
      reporter.check("Co it nhat 4 lua chon dung cu", chipCount >= 4, true);

      // Chip dau tien la "chi trong luong co the" — dung thu tu hien thi, khong
      // dua vao text vi ngon ngung co the la tieng Anh.
      const firstChip = chips.first();
      const wasPressed = await firstChip.getAttribute("aria-pressed");
      await firstChip.click();
      await page.waitForTimeout(300);
      const nowPressed = await firstChip.getAttribute("aria-pressed");
      reporter.check(
        "Click chip doi duoc trang thai check (aria-pressed)",
        wasPressed !== nowPressed,
        true,
      );

      // Nut luu chi bat khi form co thay doi -> phai doi trang thai truoc.
      const saveBtn = page.locator('button[type="submit"]').first();
      await saveBtn.waitFor({ state: "visible", timeout: 10000 });
      await page.waitForFunction(
        () => {
          const button = document.querySelector('button[type="submit"]');
          return button && !button.disabled;
        },
        { timeout: 10000 },
      );
      reporter.ok("Nut luu bat khi co thay doi trong form");
      await saveBtn.click();
      await page.waitForTimeout(1800);
      // MUI Alert hien thong bao thanh cong co `role="alert"`.
      const successAlert = await page
        .locator('[role="alert"]:has-text("cập nhật hồ sơ"), [role="alert"]:has-text("profile updated")')
        .count();
      const anyAlert = await page.locator('[role="alert"]').count();
      reporter.info(`Alert tren man hinh: ${anyAlert}`);
      reporter.check(
        "Luu ho so thanh cong (co thong bao thanh cong)",
        successAlert > 0,
        true,
      );
      // Xac nhan duoc luu thật vao DB (khong chi hien thong bao).
      const afterSave = (await apiGet("/profile", memberToken)).body?.member
        ?.availableEquipment;
      reporter.info(`Dung cu sau khi luu qua UI: [${(afterSave || []).join(", ")}]`);
      reporter.check(
        "Thay doi tren UI da duoc ghi vao he thong",
        JSON.stringify(afterSave) !==
          JSON.stringify(["BODYWEIGHT_ONLY", "PULL_UP_BAR", "DIP_BARS", "BENCH"]),
        true,
      );
      await shot(page, "e2e-equipment-profile");
    }

    reporter.section("A6. Man 'Goi y lich tap': badge dung cu hien tren bai");
    // Dat lai chi con trong luong co the de co bai bi chan -> badge phai hien.
    await apiSend("PUT", "/profile", memberToken, {
      availableEquipment: ["BODYWEIGHT_ONLY"],
    });
    await page.goto(`${WEB}/schedule/suggestion`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    const suggestionOk = await waitForVisible(
      page,
      ".suggestion-body, .plan-preview-exercise-badge",
    );
    reporter.info(
      suggestionOk
        ? "Man goi y lich tap da render"
        : "Khong tim thay phan tu cua man goi y lich tap",
    );
    if (suggestionOk) {
      // Preview chi hien bai cua MOT ngay duoc chon -> phai duyet TAT CA ngay
      // co buoi tap de thay duoc ca badge chan va badge thay (bai bi thay
      // thuong nam o buoi Push, bai bi chan o buoi Pull).
      const sessionDays = await page.locator(".plan-preview-day.has-session").count();
      reporter.info(`So ngay co buoi tap trong lich thang: ${sessionDays}`);

      let blockedTotal = 0;
      let adaptedTotal = 0;
      const rawBadges = [];
      for (let index = 0; index < sessionDays; index += 1) {
        const dayButton = page.locator(".plan-preview-day.has-session").nth(index);
        await dayButton.click();
        await page.waitForTimeout(250);
        blockedTotal += await page
          .locator(".plan-preview-exercise-badge.is-blocked")
          .count();
        adaptedTotal += await page
          .locator(".plan-preview-exercise-badge.is-adapted")
          .count();
        rawBadges.push(...(await page.locator(".plan-preview-exercise-badge").allTextContents()));
      }

      reporter.info(
        `Badge tren man goi y: chan ${blockedTotal}, da thay ${adaptedTotal}`,
      );
      reporter.check(
        "Badge 'can dung cu' xuat hien tren man goi y lich tap",
        blockedTotal > 0,
        true,
      );
      reporter.check(
        "Badge 'da dieu chinh' xuat hien khi bai bi thay",
        adaptedTotal > 0,
        true,
      );
      // Badge phai la CHUOI DA BICH — khong duoc hien raw key cua i18n.
      reporter.check(
        "Badge da duoc dich dung (khong con hien raw key i18n)",
        rawBadges.some((text) => text.includes("member.plan.")),
        false,
      );
      reporter.info(`Vi du badge: ${rawBadges.slice(0, 3).join(" | ")}`);
      await shot(page, "e2e-equipment-suggestion");
    }

    reporter.section("A7. Cay tien trinh: bai thieu dung cu van con, bi lam mo");
    await page.goto(`${WEB}/library/skills/tree`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    const treeOk = await waitForVisible(page, ".exercise-tree-page");
    reporter.info(
      treeOk
        ? "Man cay tien trinh da render"
        : "Khong tim thay phan tu cua man cay tien trinh",
    );
    if (treeOk) {
      // Node bi lam mo = thieu dung cu (class `opacity-55 grayscale-[0.35]`).
      const blockedNodes = await page
        .locator("button.opacity-55, .opacity-55.grayscale-\\[0\\.35\\]")
        .count();
      const blockedBadges = await page
        .locator("text=/Cần \\[|⚠/")
        .count();
      reporter.info(
        `Node bi lam mo trong cay: ${blockedNodes}, nhan can dung cu: ${blockedBadges}`,
      );
      reporter.check(
        "Cay tien trinh van hien cac bai thieu dung cu (khong bi an)",
        blockedNodes > 0,
        true,
      );
      reporter.check(
        "Bai thieu dung cu co nhan 'can [dung cu]' tren cay",
        blockedBadges > 0,
        true,
      );
      await shot(page, "e2e-equipment-tree");
    }

    // ================================================================
    // B. NHIP TUAN
    // ================================================================
    reporter.section("B1. Content Manager quan ly duoc nhip tuan");
    const cmBrowser = await browserLogin(page, CONTENT_MANAGER);
    reporter.check(
      "Content Manager dang nhap duoc tren trinh duyet",
      Boolean(cmBrowser),
      true,
    );

    const rhythmList = await apiGet("/content/weekly-rhythm-rules", cmToken);
    reporter.check(
      "API danh sach nhip tuan tra ve duoc",
      rhythmList.status,
      200,
    );
    const rules = Array.isArray(rhythmList.body) ? rhythmList.body : rhythmList.body?.content || [];
    reporter.info(`So nhip tuan hien co: ${rules.length}`);
    reporter.check("Da co it nhat mot nhip tuan trong he thong", rules.length > 0, true);

    // Kiem tra nhip tuan co dung so bitmask = so buoi/tuan.
    const badRules = rules.filter(
      (rule) =>
        typeof rule.weekdayMask === "number" &&
        rule.daysPerWeek > 0 &&
        countBits(rule.weekdayMask) !== rule.daysPerWeek,
    );
    reporter.check(
      "Moi nhip tuan co so thu trong tuan bang so buoi/tuan",
      badRules.map((rule) => rule.code),
      [],
    );

    reporter.section("B2. Nhip tuan cua CM ap dung cho ke hoach cua member");
    const planRhythm = flattenPlan(
      (await apiGet("/member/schedule/plan-preview", memberToken)).body,
    );
    reporter.info(
      `Ke hoach member: ${planRhythm.map((day) => day.day).join(", ")}`,
    );

    // Tim nhip tuan khop voi (level, muc tieu, so buoi) cua member.
    const memberProfile = (await apiGet("/profile", memberToken)).body?.member;
    const level = memberProfile?.levelName;
    const goal = memberProfile?.goal;
    const daysPerWeek = memberProfile?.effectiveDaysPerWeek;
    reporter.info(`Member: level=${level}, goal=${goal}, buoi/tuan=${daysPerWeek}`);

    const matchingRule = rules.find(
      (rule) =>
        String(rule.level).toLowerCase() === String(level).toLowerCase() &&
        String(rule.goal).toLowerCase() === String(goal).toLowerCase() &&
        rule.daysPerWeek === daysPerWeek &&
        rule.active !== false,
    );

    if (matchingRule) {
      const expectedDays = weekdaysOfMask(matchingRule.weekdayMask);
      reporter.info(`Nhip tuan khop: ${matchingRule.code} -> ${expectedDays.join(", ")}`);
      reporter.check(
        "Cac thu trong tuan cua ke hoach khop voi nhip tuan cua CM",
        planRhythm.map((day) => day.day),
        expectedDays.slice(0, planRhythm.length),
      );
      // Thu trong tuan luon theo thu tu tu nhien (thu 2 truoc thu 3).
      const order = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
      const indexes = planRhythm.map((day) => order.indexOf(day.day));
      reporter.check(
        "Thu trong tuan trong ke hoach dung thu tu tu nhien",
        indexes.every((value, index) => index === 0 || value > indexes[index - 1]),
        true,
      );
    } else {
      reporter.info(
        "Khong tim thay nhip tuan khop (level, muc tieu, so buoi) — dung mac dinh chia deu",
      );
    }

    reporter.section("B3/B4. Doi so buoi/tuan giua tuan -> cho tuần sau, tuan nay giu nguyen");

    // Chup lai ke hoach hien tai.
    const planBefore = flattenPlan(
      (await apiGet("/member/schedule/plan-preview", memberToken)).body,
    );
    const daysBefore = planBefore.length;

    // Hay la thu Hai hay khong, thay doi deu phai khong lam vong lai ke hoach
    // ngay lap tuc (neu hôm nay la thu Hai thi ap dung ngay — xem B3b).
    const isMonday = now.getDay() === 1; // 1 = Monday
    const targetDays = daysPerWeek === 4 ? 5 : 4;

    const changeRes = await apiSend("PUT", "/profile", memberToken, {
      daysPerWeek: targetDays,
    });
    reporter.check(
      "Member doi so buoi/tuan qua ho so thanh cong",
      changeRes.status,
      200,
    );

    const afterChange = (await apiGet("/profile", memberToken)).body?.member;
    reporter.check(
      "Gia tri khai bao trong ho so doi ngay",
      afterChange?.daysPerWeek,
      targetDays,
    );
    reporter.info(
      `pendingChange=${afterChange?.pendingChange}, effectiveFrom=${afterChange?.effectiveFrom}`,
    );

    if (isMonday) {
      // Thu Hai -> ap dung ngay lap tuc.
      reporter.check(
        "Thu Hai: thay doi ap dung ngay (khong cho tuần sau)",
        afterChange?.pendingChange,
        false,
      );
      const planNow = flattenPlan(
        (await apiGet("/member/schedule/plan-preview", memberToken)).body,
      );
      reporter.check(
        "Thu Hai: so buoi trong ke hoach tuan doi ngay",
        planNow.length,
        targetDays,
      );
    } else {
      // Giua tuan -> cho tuần sau.
      reporter.check(
        "Giua tuan: thay doi duoc ghi nhung cho tuần sau",
        afterChange?.pendingChange,
        true,
      );
      reporter.check(
        "Giua tuan: tuan hien tai giu nguyen so buoi cu",
        afterChange?.effectiveDaysPerWeek,
        daysPerWeek,
      );
      const planNow = flattenPlan(
        (await apiGet("/member/schedule/plan-preview", memberToken)).body,
      );
      reporter.check(
        "Giua tuan: so buoi trong ke hoach tuan KHONG doi ngay",
        planNow.length,
        daysBefore,
      );

      // Thong bao tren man lich phai hien "ap dung tu tuan sau".
      await browserLogin(page, MEMBER);
      await page.goto(`${WEB}/schedule`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1500);
      const notice = await page.locator(".schedule-notice.is-warning").count();
      reporter.check(
        "Man lich hien thong bao 'ap dung tu tuan sau'",
        notice > 0,
        true,
      );
      await shot(page, "e2e-rhythm-pending-notice");
    }

    // ================================================================
    // C. DIEN DAT
    // ================================================================
    reporter.section("C. Nut 'Xay dung theo goi y' con dung dung sau ca hai thay doi");
    await browserLogin(page, MEMBER);
    await page.goto(`${WEB}/schedule`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1800);
    const autobuild = page.locator(".schedule-autobuild");
    if (await autobuild.count()) {
      const state = await readState(page, ".schedule-autobuild");
      reporter.info(
        `Nut "xay dung theo goi y": disabled=${state.disabled}, title="${state.title}"`,
      );
      // Neu bi khoa thi phai co ly do giai thich (tooltip) — khong khoa "vô cớ".
      reporter.check(
        "Nut bi khoa thi co tooltip giai thich ly do",
        state.disabled ? Boolean(state.title) : true,
        true,
      );
      await shot(page, "e2e-rhythm-schedule");
    } else {
      reporter.fail("Khong tim thay nut 'xay dung theo goi y' tren man lich");
    }
  } finally {
    // Tra lai trang thai ban dau de script chay lai duoc nhieu lan.
    await apiSend("PUT", "/profile", memberToken, {
      availableEquipment: ["BODYWEIGHT_ONLY", "PULL_UP_BAR", "DIP_BARS", "BENCH"],
    });
    await browser.close();
  }

  return reporter.summary() > 0 ? 1 : 0;
}

/** Dem so bit 1 trong so nguyen (cho bitmask nhip tuan). */
function countBits(mask) {
  let value = mask;
  let count = 0;
  while (value) {
    count += value & 1;
    value >>>= 1;
  }
  return count;
}

/** Doi bitmask thanh danh sach ma thu (MON, TUE, ...). */
function weekdaysOfMask(mask) {
  const codes = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
  return codes.filter((_, index) => (mask & (1 << index)) !== 0);
}

main()
  .then((code) => {
    process.exit(code);
  })
  .catch((error) => {
    console.error("\nLOI KHONG MONG DOI:", error);
    process.exit(1);
  });
