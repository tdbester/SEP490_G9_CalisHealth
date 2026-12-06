import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import SessionTopbar from "../components/session/SessionTopbar";
import formCorrectionApi from "../api/formCorrection";
import { libraryApi } from "../api/client";
import demoReferenceApi from "../api/demoReference";
import "./FormCorrectionPage.css";

/**
 * Màn "Form correction" (Figma 549:992).
 *
 * Member xem chi tiết lỗi form AI phát hiện trong buổi tập vừa rồi:
 *  - Cột trái: hình minh hoạ dạng + chip các lỗi kèm số đo.
 *  - Cột phải: danh sách lỗi, các bước sửa ("How to fix") và 2 nút hành động.
 *
 * Dữ liệu đo đến từ tracker (đọc qua `location.state.issueStats`), còn ngưỡng
 * chấm form và các bước sửa lấy từ API `GET /member/form-correction`.
 */

/** Số bước sửa tối đa hiển thị (Figma hiển thị 3 bước). */
const MAX_TIPS = 3;

/**
 * Các field góc hiển thị trong phần giải thích (nút "?").
 * Dùng chung nội dung với phần khai báo ngưỡng của người tạo bài.
 */
const GLOSSARY_FIELDS = ["topAngle", "bottomAngle", "minAngle", "maxAngle", "tolerance"];

/** Cấu hình mặc định khi bài tập không khai báo (khớp với màn tracking). */
const DEFAULT_REPS = 12;
const DEFAULT_SETS = 3;
const DEFAULT_HOLD_SECONDS = 30;

/**
 * Nhãn hiển thị cho chip số đo trên hình minh hoạ.
 *
 * Lỗi form giờ luôn theo KHỚP (suy ra từ độ lệch so với demo) -> nhãn lấy
 * theo tên khớp, không theo loại lỗi riêng của bài tập.
 *
 * @param {object} stat
 * @returns {string}
 */
function metricLabel(stat, t) {
  const joint = (stat.joint || "").toUpperCase();
  switch (joint) {
    case "KNEE":
      return t("member.correction.jointKnee");
    case "HIP":
      return t("member.correction.jointHip");
    case "ELBOW":
      return t("member.correction.jointElbow");
    case "SHOULDER":
      return t("member.correction.jointTorso");
    default:
      return joint.charAt(0) + joint.slice(1).toLowerCase();
  }
}

/**
 * Định dạng số đo của một lỗi.
 *
 * @param {object} stat - số liệu đo từ tracker
 * @returns {string} ví dụ "Hip 112° · target ≤ 95°"
 */
function formatMetric(stat, t) {
  const label = metricLabel(stat, t);
  const sign = stat.direction === "min" ? "≥" : "≤";
  return t("member.correction.metricTarget", {
    label,
    value: stat.measured,
    sign,
    target: stat.target,
  });
}

/**
 * Tên góc đo dùng trong dòng mô tả chi tiết.
 *
 * @param {object} stat
 * @returns {string}
 */
function measuredAngleName(stat) {
  return (stat.joint || "joint").toLowerCase();
}

/**
 * Mô tả chi tiết một lỗi (dòng phụ dưới tên lỗi).
 *
 * @param {object} stat
 * @returns {string}
 */
function formatDetail(stat, t) {
  const sign = stat.direction === "min" ? "≥" : "≤";
  return t("member.correction.detailAvg", {
    angle: measuredAngleName(stat),
    value: stat.measured,
    sign,
    target: stat.target,
  });
}

/**
 * Vị trí neo của chip số đo theo khớp (Figma chip nằm cạnh khớp tương ứng).
 *
 * @param {object} item - lỗi form
 * @returns {string} class modifier
 */
function metricPositionClass(item) {
  const joint = (item.joint || "").toUpperCase();
  if (joint === "SHOULDER") return "fc-metric--shoulder";
  if (joint === "ELBOW") return "fc-metric--elbow";
  if (joint === "KNEE") return "fc-metric--knee";
  if (joint === "WRIST") return "fc-metric--elbow-control";
  if (joint === "ANKLE") return "fc-metric--knee";
  return "fc-metric--hip";
}

/**
 * Minh hoạ dạng người với các điểm khớp bị lỗi (Figma vẽ skeleton tay).
 *
 * @param {string[]} activeJoints - các khớp đang bị lỗi (để tô đỏ)
 */
function PoseFigure({ activeJoints = [], ariaLabel }) {
  const isActive = (joint) => activeJoints.includes(joint);

  return (
    <svg
      className="fc-figure"
      viewBox="0 0 168 443"
      role="img"
      aria-label={ariaLabel}
    >
      {/* Đường nét cơ thể (tư thế squat, nhìn chính diện). */}
      <g
        fill="none"
        stroke="#a78bfa"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Vòng đầu. */}
        <circle cx="84" cy="30" r="23" />
        {/* Cổ -> thân -> hông. */}
        <path d="M84 53 L84 240" />
        {/* Vai -> khuỷu -> bàn tay. */}
        <path d="M56 76 L42 150 L52 196" />
        <path d="M112 76 L126 150 L116 196" />
        {/* Hông -> gối -> bàn chân. */}
        <path d="M84 240 L48 330" />
        <path d="M84 240 L120 330" />
        <path d="M48 330 L44 412" />
        <path d="M120 330 L124 412" />
        {/* Bàn chân. */}
        <path d="M44 412 L28 422" />
        <path d="M124 412 L140 422" />
      </g>

      {/* Các điểm khớp: xanh = đạt, đỏ = đang bị lỗi.
          Với cặp khớp đối xứng chỉ một bên bị tô đỏ (Figma: gối trái lỗi,
          gối phải vẫn xanh). */}
      <g>
        {[
          { joint: "KNEE", side: "left", cx: 48, cy: 330 },
          { joint: "KNEE", side: "right", cx: 120, cy: 330 },
          { joint: "HIP", side: "center", cx: 84, cy: 240 },
          { joint: "SHOULDER", side: "left", cx: 56, cy: 76 },
          { joint: "SHOULDER", side: "right", cx: 112, cy: 76 },
          { joint: "ELBOW", side: "left", cx: 42, cy: 150 },
          { joint: "ELBOW", side: "right", cx: 126, cy: 150 },
        ].map((point) => {
          const isProblem = isActive(point.joint) && point.side !== "right";
          const color = isProblem ? "#fb7185" : "#34d399";
          return (
            <g key={`${point.joint}-${point.side}`}>
              <circle cx={point.cx} cy={point.cy} r="14.5" fill={color} opacity="0.25" />
              <circle cx={point.cx} cy={point.cy} r="9.5" fill={color} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default function FormCorrectionPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state } = useLocation();

  /** Bài tập member vừa tập. */
  const exerciseCode = state?.exerciseCode || "";
  const exerciseName = state?.exerciseName || t("member.correction.defaultExerciseName");

  /** Số liệu đo chi tiết của các lỗi form (từ tracker). */
  const issueStats = useMemo(
    () => (Array.isArray(state?.issueStats) ? state.issueStats : []),
    [state?.issueStats],
  );

  /** Tên các lỗi form (dùng khi không có số liệu đo chi tiết). */
  const formIssues = useMemo(
    () => (Array.isArray(state?.formIssues) ? state.formIssues : []),
    [state?.formIssues],
  );

  /** Kế hoạch sửa form từ server (ngưỡng chấm + bước sửa). */
  const [plan, setPlan] = useState(null);

  /**
   * Góc mục tiêu lấy từ video demo (giai đoạn 9).
   *
   * Khi bài tập được CM bật "chấm theo demo", mốc so sánh không còn là ngưỡng
   * rule nữa mà là góc của chính video demo -> hiển thị cho member biết
   * hệ thống đang so với cái gì.
   */
  const [demoReference, setDemoReference] = useState(null);

  useEffect(() => {
    if (!exerciseCode) return undefined;
    let cancelled = false;
    demoReferenceApi
      .get(exerciseCode)
      .then((data) => {
        if (!cancelled) setDemoReference(data?.hasReference ? data : null);
      })
      .catch(() => {
        // Không lấy được thì không hiển thị phần mục tiêu demo.
        if (!cancelled) setDemoReference(null);
      });
    return () => {
      cancelled = true;
    };
  }, [exerciseCode]);

  /**
   * Góc mục tiêu của từng khớp theo video demo.
   *
   * Dùng góc trung bình của rep đầu tiên làm mốc (rep đầu thường sạch nhất,
   * và là rep đầu tiên mà người tập thực hiện).
   */
  const demoTargets = useMemo(() => {
    const reps = demoReference?.reps;
    if (!Array.isArray(reps) || !reps.length) return [];
    const firstRepIndex = Math.min(...reps.map((rep) => Number(rep.repIndex) || 0));
    const targets = [];
    for (const rep of reps) {
      if ((Number(rep.repIndex) || 0) !== firstRepIndex) continue;
      const joint = String(rep.joint || "").toUpperCase();
      if (!joint || targets.some((item) => item.joint === joint)) continue;
      targets.push({
        joint,
        avgAngle: rep.avgAngle ?? null,
        bottomAngle: rep.bottomAngle ?? null,
        topAngle: rep.topAngle ?? null,
      });
    }
    return targets;
  }, [demoReference]);

  /** Các khớp đang bị lỗi -> server dùng để ưu tiên bước sửa đúng lỗi. */
  const failedJoints = useMemo(
    () =>
      Array.from(
        new Set(
          (Array.isArray(state?.issueStats) ? state.issueStats : [])
            .map((stat) => stat.joint)
            .filter(Boolean)
            .map((joint) => joint.toUpperCase()),
        ),
      ),
    [state?.issueStats],
  );

  useEffect(() => {
    if (!exerciseCode) return undefined;
    let cancelled = false;
    formCorrectionApi
      .getPlan(exerciseCode, failedJoints)
      .then((data) => {
        if (!cancelled) setPlan(data);
      })
      .catch(() => {
        // Không lấy được kế hoạch -> vẫn hiển thị phần lỗi đã đo.
      });
    return () => {
      cancelled = true;
    };
  }, [exerciseCode, failedJoints]);

  /**
   * Danh sách lỗi hiển thị.
   *
   * Ưu tiên số liệu đo chi tiết; nếu tracker chưa lưu được (bài cũ) thì dựng
   * từ danh sách tên lỗi để màn vẫn có nội dung.
   */
  const issues = useMemo(() => {
    if (issueStats.length > 0) {
      return issueStats.map((stat) => ({
        key: stat.key,
        title: stat.label,
        detail: formatDetail(stat, t),
        joint: stat.joint,
        measured: stat.measured,
        target: stat.target,
        direction: stat.direction,
        unit: stat.unit,
      }));
    }
    return formIssues.map((label, index) => ({
      key: `issue-${index}`,
      title: label,
      detail: t("member.correction.detectedFallback"),
      joint: "",
      measured: null,
      target: null,
    }));
  }, [issueStats, formIssues, t]);

  /** Các khớp đang bị lỗi -> dùng tô đỏ trên hình minh hoạ. */
  const activeJoints = useMemo(
    () => Array.from(new Set(issues.map((item) => item.joint).filter(Boolean))),
    [issues],
  );

  /** Các bước sửa lấy từ server. */
  const howToFix = useMemo(() => {
    const tips = plan?.howToFix ?? [];
    return tips.slice(0, MAX_TIPS);
  }, [plan]);

  /**
   * Tập lại bài này -> đi thẳng vào màn đếm reps/hồi để làm lại.
   *
   * Cấu hình (sets/reps/giây) lấy lại từ thư viện bài tập vì màn kết quả
   * không mang theo cấu hình buổi tập.
   */
  const retryExercise = useCallback(async () => {
    if (!exerciseCode) {
      navigate("/session/result", { replace: true });
      return;
    }
    try {
      const exercise = await libraryApi.exercise(exerciseCode);
      navigate("/session/tracking", {
        replace: true,
        state: {
          exerciseCode,
          exerciseName: exercise.name || exerciseName,
          category: exercise.category || "REPS",
          sets: exercise.defaultSets ?? DEFAULT_SETS,
          reps: exercise.defaultReps ?? DEFAULT_REPS,
          durationSeconds: exercise.duration ?? DEFAULT_HOLD_SECONDS,
        },
      });
    } catch {
      // Không lấy được cấu hình -> vẫn cho member vào màn chi tiết bài tập.
      navigate(`/exercises/${encodeURIComponent(exerciseCode)}`, { replace: true });
    }
  }, [navigate, exerciseCode, exerciseName]);

  /** Bỏ qua và tiếp tục -> quay lại màn kết quả. */
  const skipAndContinue = useCallback(() => {
    navigate("/session/result", { replace: true });
  }, [navigate]);

  /** Nội dung giải thích ngắn về form correction (nút "?"). */
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="fc-page">
      <SessionTopbar onBack={() => navigate(-1)} />

      <main className="fc-body">
        {/* ---------------------------------------------------------- tiêu đề */}
        <header className="fc-head">
          <button type="button" className="fc-back" onClick={() => navigate(-1)}>
            <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
            {t("member.correction.back")}
          </button>
          <h1 className="fc-title">{t("member.correction.title")}</h1>
          <button
            type="button"
            className="fc-help"
            aria-label={t("member.correction.helpAria")}
            aria-expanded={showHelp}
            title={t("member.correction.helpTitle")}
            onClick={() => setShowHelp((value) => !value)}
          >
            ?
          </button>
        </header>

        {showHelp ? (
          <p className="fc-help-text">
            {t("member.correction.helpText")}
          </p>
        ) : null}

        {/* ------------------------------------------------ giải thích góc đo */}
        {showHelp ? (
          <section className="fc-glossary" aria-label={t("member.correction.glossaryTitle")}>
            <h2 className="fc-glossary-title">{t("member.correction.glossaryTitle")}</h2>
            <ul className="fc-glossary-list">
              {GLOSSARY_FIELDS.map((field) => (
                <li key={field} className="fc-glossary-item">
                  <span className="fc-glossary-label">
                    {t(`formRuleHelp.fields.${field}.label`)}
                  </span>
                  <span className="fc-glossary-help">
                    {t(`formRuleHelp.fields.${field}.help`)}
                  </span>
                  <span className="fc-glossary-example">
                    {t(`formRuleHelp.fields.${field}.example`)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="fc-grid">
          {/* ------------------------------------------- cột trái: hình dạng */}
          <section className="fc-card fc-card--figure">
            <div className="fc-figure-wrap">
              <PoseFigure
                activeJoints={activeJoints}
                ariaLabel={t("member.correction.figureAria")}
              />
            </div>

            <p className="fc-issues-count">
              {t("member.correction.issuesFound", { count: issues.length })}
            </p>

            <div className="fc-metrics">
              {issues.map((item) => (
                <span
                  key={item.key}
                  className={`fc-metric ${metricPositionClass(item)}`}
                >
                  {item.measured != null && item.target != null
                    ? formatMetric({
                        key: item.key,
                        joint: item.joint,
                        measured: item.measured,
                        target: item.target,
                        direction: item.direction,
                        unit: item.unit,
                      }, t)
                    : item.title}
                </span>
              ))}
            </div>
          </section>

          {/* ------------------------------------------ cột phải: chi tiết */}
          <div className="fc-side">
            {/* Góc mục tiêu lấy từ video demo (nếu bài đang chấm theo demo). */}
            {demoTargets.length > 0 && (
              <section className="fc-card fc-card--demo">
                <h2 className="fc-fix-title">{t("member.correction.demoTargets")}</h2>
                <p className="fc-demo-hint">{t("member.correction.demoTargetsHint")}</p>
                <ul className="fc-demo-list">
                  {demoTargets.map((target) => (
                    <li key={target.joint} className="fc-demo-item">
                      <span className="fc-demo-joint">{target.joint}</span>
                      <span className="fc-demo-angle">
                        {t("member.correction.demoTargetAngle", {
                          avg: target.avgAngle ?? "—",
                          min: target.bottomAngle ?? "—",
                          max: target.topAngle ?? "—",
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Danh sách lỗi. */}
            <section className="fc-card fc-card--issues">
              {issues.length > 0 ? (
                issues.map((item, index) => (
                  <div key={item.key} className="fc-issue">
                    {index > 0 ? <div className="fc-issue-divider" /> : null}
                    <div className="fc-issue-row">
                      <span className="fc-issue-dot" aria-hidden="true" />
                      <div className="fc-issue-body">
                        <p className="fc-issue-title">{item.title}</p>
                        <p className="fc-issue-detail">{item.detail}</p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="fc-empty">
                  {t("member.correction.emptyIssues")}
                </p>
              )}
            </section>

            {/* Bước sửa. */}
            <section className="fc-card fc-card--fix">
              <h2 className="fc-fix-title">{t("member.correction.howToFixSteps")}</h2>
              {howToFix.length > 0 ? (
                <ol className="fc-steps">
                  {howToFix.map((tip, index) => (
                    <li key={`${tip.title}-${index}`} className="fc-step">
                      <span className="fc-step-num" aria-hidden="true">
                        {index + 1}
                      </span>
                      <div className="fc-step-body">
                        <p className="fc-step-title">{tip.title}</p>
                        {tip.detail ? (
                          <p className="fc-step-detail">{tip.detail}</p>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="fc-empty">
                  {t("member.correction.emptyFix")}
                </p>
              )}
            </section>

            {/* Hành động. */}
            <button type="button" className="fc-btn fc-btn--retry" onClick={retryExercise}>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M16 10a6 6 0 1 1-1.8-4.3M16 3v4h-4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {t("member.correction.retryExercise")}
            </button>
            <button type="button" className="fc-btn fc-btn--skip" onClick={skipAndContinue}>
              {t("member.correction.skipContinue")}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
