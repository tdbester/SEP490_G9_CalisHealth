/**
 * Bản tiếng Anh cho các cảnh báo sinh lý.
 *
 * `title` / `message_template` của luật được seed bằng tiếng Việt trong DB
 * (V76). Khi member đang dùng tiếng Anh, UI không được hiện câu tiếng Việt,
 * nên dịch theo `ruleCode`; luật chưa có bản dịch thì rơi về nội dung server.
 */

const JOINT_EN = {
  gối: "knee",
  hông: "hip",
  "cột sống": "spine",
  vai: "shoulder",
  "khuỷu tay": "elbow",
  "cổ tay": "wrist",
  "cổ chân": "ankle",
  khớp: "joint",
};

/** Lấy tên khớp tiếng Việt server đã điền trong câu rồi đổi sang tiếng Anh. */
function jointFrom(message) {
  const match = /Khớp ([^ ]+)/i.exec(String(message || ""));
  const vi = match?.[1]?.toLowerCase();
  return JOINT_EN[vi] || "joint";
}

const EN = {
  R1_STATIC_ACCUMULATION: {
    title: "Static holds add up within one session",
    message:
      "This session stacks several static holds. Static contractions squeeze peripheral blood flow, so blood pressure rises clearly — even more if you hold your breath while bracing. Rest 60–90 seconds between exercises, keep breathing continuously and never hold your breath longer than 5 seconds. In direct measurements most people reach their static blood-pressure limit after about 50 seconds of holding.",
  },
  R2_TENDON_RECOVERY: {
    title: "Tendons haven't recovered between heavy sessions",
    message: (vi) =>
      `Your ${jointFrom(vi)} tendons are being loaded back to back. Tendons recover more slowly than muscle: collagen synthesis rises 2–3× after training, peaks around 24 hours and lasts 70–80 hours, while collagen breakdown also rises. Without a full 24-hour rest the balance can turn negative and injure the tendon. Drop one difficulty level and rest at least 24 hours between heavy tendon sessions on the same joint.`,
  },
  R3_ACUTE_CHRONIC_LOAD: {
    title: "Training load is ramping up too fast",
    message:
      "Your 7-day load is well above your average week over the last 4 weeks. The commonly recommended safe zone for this ratio is 0.8–1.3; 1.5 and above is linked with higher risk. Note: this metric tracks how fast load changes and is not evidence of injury causation. Reduce volume by 20% or add a rest day.",
  },
  R4_DIGESTIVE_DISCOMFORT: {
    title: "Digestive discomfort risk while training",
    message:
      "This exercise often causes indigestion when trained on a full stomach. During exercise, blood flow to the digestive system can drop by up to 80% at maximal intensity, and food still in the stomach causes nausea. Eat a main meal 3–4 hours before training, or a small carb-heavy snack 1–2 hours before, and avoid large amounts of water right before training.",
  },
};

/**
 * @param {{ ruleCode: string, title?: string, messageTemplate?: string }} alert
 * @param {"vi"|"en"|string} language
 * @returns {{ title: string, message: string }}
 */
export function physiologyAlertText(alert, language) {
  const viTitle = alert?.title || "";
  const viMessage = alert?.messageTemplate || "";
  if (!String(language || "").toLowerCase().startsWith("en")) {
    return { title: viTitle, message: viMessage };
  }
  const entry = EN[alert?.ruleCode];
  if (!entry) return { title: viTitle, message: viMessage };
  return {
    title: entry.title,
    message: typeof entry.message === "function" ? entry.message(viMessage) : entry.message,
  };
}
