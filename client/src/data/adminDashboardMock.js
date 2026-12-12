// Mock data cho biểu đồ xu hướng hoạt động của Admin Dashboard, khớp với Figma.
// Số liệu tổng quan (total users / skill / health) đã chuyển sang API thật:
// GET /admin/dashboard/overview -> client/src/api/adminDashboard.js
//
// Mốc thời gian lưu dạng NGÀY (ISO) hoặc KHOẢNG ngày, không lưu chuỗi đã format:
// nhãn trục X và tooltip do ActivityTrendChart format theo ngôn ngữ đang chọn
// (en: "Sep 29" / "Sep 29, 2026", vi: "29/09" / "29/09/2026").

// Range toggle: nhãn và subtitle đã dịch ở AdminDashboard qua admin.dashboard.range*/subtitle*.
export const TREND_RANGES = [
  { key: "30d" },
  { key: "6m" },
  { key: "1y" },
];

/**
 * Điểm dữ liệu của biểu đồ.
 *
 * - `date`: một mốc ngày (30 ngày, 6 tháng) -> nhãn format từ ngày.
 * - `from`/`to`: khoảng ngày (1 năm, gộp theo quý) -> nhãn format từ khoảng.
 * - `value`: số workout log.
 */
export const TREND_DATA = {
  "30d": [
    { date: "2026-09-29", value: 880 },
    { date: "2026-10-06", value: 1120 },
    { date: "2026-10-13", value: 960 },
    { date: "2026-10-20", value: 1340 },
    { date: "2026-10-27", value: 1230 },
  ],
  // Values read from the Figma "admin-dashboard-6months" frame (704:173); Oct = 5,200 matches the tooltip.
  "6m": [
    { date: "2026-05-01", value: 3900 },
    { date: "2026-06-01", value: 4600 },
    { date: "2026-07-01", value: 4200 },
    { date: "2026-08-01", value: 5100 },
    { date: "2026-09-01", value: 5500 },
    { date: "2026-10-01", value: 5200 },
  ],
  // Values read from the Figma "admin-dashboard-1year" frame (704:4), grouped by quarter.
  // Aug-Oct = 16,200 matches the tooltip; the other three are estimated from point positions.
  "1y": [
    { from: "2025-11-01", to: "2026-01-31", value: 11800 },
    { from: "2026-02-01", to: "2026-04-30", value: 13900 },
    { from: "2026-05-01", to: "2026-07-31", value: 14600 },
    { from: "2026-08-01", to: "2026-10-31", value: 16200 },
  ],
};
