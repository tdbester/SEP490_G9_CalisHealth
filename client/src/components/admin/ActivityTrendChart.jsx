import { useId, useState } from "react";
import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import { AD } from "../../theme-admin";

// Geometry follows the Figma chart area (742 x 221 plot), in a 820 x 262 viewBox.
const VB_W = 820;
const VB_H = 262;
const PLOT = { left: 86, right: 801, top: 13, bottom: 234 };
const TICK_COUNT = 6; // 7 horizontal grid lines, like the design
const TOOLTIP = { w: 140, h: 46, gap: 15 };

/**
 * Picks a "nice" y-axis step (1, 2, 2.5, 3, 5 x 10^n) so that 6 intervals cover the max value.
 * Matches the Figma axes: 0-1500 step 250 (30 days), 0-6000 step 1000 (6 months),
 * 0-18000 step 3000 (1 year).
 */
function pickStep(maxValue) {
  const raw = Math.max(maxValue, 1) / TICK_COUNT;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 3, 5, 10].map((m) => m * magnitude).find((s) => s >= raw);
  return step ?? magnitude * 10;
}

const fmt = (n) => n.toLocaleString("en-US");

/** Tháng viết tắt theo ngôn ngữ đang chọn (Sep -> Th9 khi là tiếng Việt). */
function monthShort(date, t) {
  const months = t("date.monthsShort", { returnObjects: true });
  return Array.isArray(months) ? months[date.getMonth()] : String(date.getMonth() + 1);
}

/**
 * Nhãn trục X: một mốc ngày -> "Sep 29" / "29/09"; một khoảng -> "Nov–Jan" / "Th11–Th1".
 *
 * <p>Dữ liệu lưu mốc ngày dạng ISO chứ không lưu chuỗi đã format, để đổi ngôn ngữ
 * là nhãn đổi theo.</p>
 */
function axisLabel(point, t, vietnamese) {
  if (point.from && point.to) {
    const from = new Date(point.from);
    const to = new Date(point.to);
    return vietnamese
      ? `${monthShort(from, t)}\u2013${monthShort(to, t)}`
      : `${from.toLocaleDateString("en-US", { month: "short" })}\u2013${to.toLocaleDateString("en-US", { month: "short" })}`;
  }
  const date = new Date(point.date);
  return vietnamese
    ? date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })
    : date.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
}

/** Nhãn tooltip: "Sep 29, 2026" / "29/09/2026", hoặc "Nov 2025–Jan 2026" / "Th11 2025–Th1 2026". */
function pointTooltip(point, t, vietnamese) {
  const withYear = (date) => (vietnamese
    ? `${monthShort(date, t)} ${date.getFullYear()}`
    : date.toLocaleDateString("en-US", { month: "short", year: "numeric" }));
  if (point.from && point.to) {
    return `${withYear(new Date(point.from))}\u2013${withYear(new Date(point.to))}`;
  }
  const date = new Date(point.date);
  return vietnamese
    ? date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" })
    : date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

/**
 * Line chart with area fill. Hover or focus a point to move the tooltip;
 * the last point is highlighted by default.
 *
 * @param {{ points: { label: string, tooltipLabel: string, value: number }[] }} props
 */
export default function ActivityTrendChart({ points }) {
  const { t, i18n } = useTranslation();
  const gradientId = useId();
  const [hovered, setHovered] = useState(null);

  if (!points.length) return null;

  // Nhãn ngày tính lại mỗi lần render theo ngôn ngữ hiện tại -> đổi EN/VI là đổi ngay.
  const vietnamese = String(i18n.language || "").toLowerCase().startsWith("vi");
  const labeled = points.map((point) => ({
    ...point,
    label: axisLabel(point, t, vietnamese),
    tooltipLabel: pointTooltip(point, t, vietnamese),
  }));

  const count = points.length;
  const activeIndex = hovered !== null && hovered < count ? hovered : count - 1;

  const step = pickStep(Math.max(...points.map((p) => p.value)));
  // The 5th tick of a decimal step (e.g. 2.5) can be fractional, so labels use fmt().
  const yMax = step * TICK_COUNT;
  const ticks = Array.from({ length: TICK_COUNT + 1 }, (_, i) => step * i);

  const xAt = (i) =>
    count === 1
      ? (PLOT.left + PLOT.right) / 2
      : PLOT.left + ((PLOT.right - PLOT.left) * i) / (count - 1);
  const yAt = (v) => PLOT.bottom - (v / yMax) * (PLOT.bottom - PLOT.top);

  const coords = points.map((p, i) => ({ x: xAt(i), y: yAt(p.value) }));
  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x} ${c.y}`).join(" ");
  const areaPath = `${linePath} L${coords[count - 1].x} ${PLOT.bottom} L${coords[0].x} ${PLOT.bottom} Z`;

  const active = coords[activeIndex];
  const tipX = Math.min(Math.max(active.x - TOOLTIP.w + 22, 0), VB_W - TOOLTIP.w);
  const below = active.y + TOOLTIP.gap + TOOLTIP.h <= VB_H - 20;
  const tipY = below ? active.y + TOOLTIP.gap : active.y - TOOLTIP.gap - TOOLTIP.h;

  return (
    <Box sx={{ overflowX: "auto", maxWidth: "100%" }}>
      <Box sx={{ minWidth: { xs: 520, sm: 560 }, maxWidth: "100%" }}>
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          width="100%"
          role="group"
          aria-label={t("admin.dashboard.workoutLogsAria")}
          onMouseLeave={() => setHovered(null)}
          style={{ display: "block" }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#9A45C4" stopOpacity="0.6" />
              <stop offset="1" stopColor="#2A1458" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {/* horizontal grid + y labels */}
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={PLOT.left} x2={PLOT.right} y1={yAt(tick)} y2={yAt(tick)} stroke={AD.grid} />
              <text
                x={PLOT.left - 10}
                y={yAt(tick) + 4}
                textAnchor="end"
                fontSize="12"
                fill={AD.navText}
              >
                {tick}
              </text>
            </g>
          ))}

          {/* vertical grid + x labels */}
          {labeled.map((p, i) => (
            <g key={p.label}>
              <line x1={xAt(i)} x2={xAt(i)} y1={PLOT.top} y2={PLOT.bottom} stroke={AD.grid} />
              <text x={xAt(i)} y={PLOT.bottom + 23} textAnchor="middle" fontSize="12" fill={AD.navText}>
                {p.label}
              </text>
            </g>
          ))}

          <text
            transform={`rotate(-90 12 ${(PLOT.top + PLOT.bottom) / 2})`}
            x="12"
            y={(PLOT.top + PLOT.bottom) / 2 + 4}
            textAnchor="middle"
            fontSize="12"
            fill={AD.muted}
          >
            {t("admin.dashboard.workoutLogs")}
          </text>

          <path d={areaPath} fill={`url(#${gradientId})`} />
          <path
            d={linePath}
            fill="none"
            stroke={AD.chartLine}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* points */}
          {coords.map((c, i) => (
            <g key={labeled[i].label}>
              {i === activeIndex ? (
                <circle cx={c.x} cy={c.y} r="7" fill={AD.chartPointHighlight} stroke="#fff" strokeWidth="2" />
              ) : (
                <circle cx={c.x} cy={c.y} r="4.5" fill={AD.chartLine} />
              )}
              <circle
                cx={c.x}
                cy={c.y}
                r="14"
                fill="transparent"
                tabIndex={0}
                role="img"
                aria-label={t("admin.dashboard.pointAria", {
                  label: labeled[i].tooltipLabel,
                  value: fmt(points[i].value),
                })}
                style={{ cursor: "pointer", outline: "none" }}
                onMouseEnter={() => setHovered(i)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
              />
            </g>
          ))}

          {/* tooltip */}
          <g pointerEvents="none">
            <rect
              x={tipX}
              y={tipY}
              width={TOOLTIP.w}
              height={TOOLTIP.h}
              rx="10"
              fill={AD.toggleBg}
              stroke={AD.logoBoxBorder}
            />
            <text x={tipX + 11} y={tipY + 19} fontSize="11.5" fill={AD.navText}>
              {labeled[activeIndex].tooltipLabel}
            </text>
            <circle cx={tipX + 14.5} cy={tipY + 32} r="3.5" fill={AD.chartLine} />
            <text x={tipX + 25} y={tipY + 36} fontSize="12" fill="#fff">
              {t("admin.dashboard.chartTooltipValue", { value: fmt(points[activeIndex].value) })}
            </text>
          </g>
        </svg>
      </Box>
    </Box>
  );
}
