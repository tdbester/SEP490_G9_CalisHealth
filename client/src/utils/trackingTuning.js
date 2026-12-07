/**
 * Cấu hình TẬP TRUNG cho toàn bộ hệ thống đếm rep + chấm điểm theo demo.
 *
 * VÌ SAO CÓ FILE NÀY
 *   Trước đây các ngưỡng nằm rải rác: một phần trong `useRepsTracker.js`
 *   (ngưỡng pha, số frame giữ đáy), một phần trong `demoScoring.js` (dung sai,
 *   trọng số DTW), một phần trong `demoFormIssues.js` (ngưỡng "rep sạch").
 *   Muốn "dễ tính hơn" phải sửa 3 file, rất dễ sót.
 *
 *   Nay TẤT CẢ nằm trong 2 object dưới đây -> sửa 1 chỗ là xong.
 *
 * HAI NHÓM NGƯỠNG
 *   - `REP_TUNING`   : quyết định REP có được ĐẾM hay không.
 *                       (máy trạng thái TOP/DESCENT/BOTTOM/ASCENT)
 *   - `SCORING_TUNING`: quyết định rep có được tính là SẠCH hay không,
 *                       và điểm của rep/set là bao nhiêu.
 *
 *   Hai nhóm này độc lập nhau: sửa `REP_TUNING` không đổi điểm, sửa
 *   `SCORING_TUNING` không đổi việc đếm rep.
 *
 * LƯU Ý VỀ HYSTERESIS (vùng đệm chống rung)
 *   Các ngưỡng pha phải giữ khoảng cách an toàn, nếu không sẽ đếm 1 rep thành
 *   2 rep (rung quanh ngưỡng) hoặc không đếm rep nào (vùng đệm quá rộng).
 *   Thứ tự từ đỉnh xuống đáy: TOP > DESCENT > BOTTOM.
 *   - `topThreshold` (0.75) > `descentThreshold` (0.6): phải rời đỉnh thật mới
 *     bắt đầu đếm xuống (tránh run tay sinh rep).
 *   - `descentThreshold` (0.6) > `bottomThreshold` (0.3): phải xuống sâu mới
 *     coi là chạm đáy.
 *   - `ascentConfirmThreshold` (0.7) < `topThreshold` (0.75): chỉ cần hồi lên
 *     70% biên độ là tính rep (rep nông vẫn được đếm, chỉ không "sạch").
 */

/**
 * Ngưỡng cho MÁY TRẠNG THÁI đếm rep.
 *
 * @typedef {object} RepTuning
 * @property {number} minRomDegree - Biên độ ROM tối thiểu (độ) để coi là bài
 *   đếm rep được. Demo có biên độ nhỏ hơn (vd scapular push-up) -> không suy
 *   ra được khớp chính -> KHÔNG đếm rep nào.
 * @property {number} deepFramesRequired - Số frame liên tiếp phải nằm ở vùng
 *   đáy để coi là rep "đạt". Camera 30fps -> 3 frame = 100ms giữ đáy.
 * @property {number} topThreshold - Vị trí trong ROM coi là đã về đỉnh.
 * @property {number} descentThreshold - Vị trí trong ROM coi là đã rời đỉnh.
 * @property {number} bottomThreshold - Vị trí trong ROM coi là đã chạm đáy.
 * @property {number} ascentConfirmThreshold - Vị trí trong ROM để xác nhận
 *   đã hồi lên (đóng rep).
 * @property {number} smoothingAlpha - Hệ số làm mượt EMA cho góc khớp chính
 *   (0..1). Càng nhỏ càng mượt nhưng càng trễ.
 * @property {number} snapThreshold - Ngưỡng chuyển động (độ) bị coi là "thật"
 *   → góc mới được dùng ngay (không trễ pha).
 */
export const REP_TUNING = {
  /** Biên độ ROM tối thiểu (độ) — demo "biên độ nhỏ" không đếm rep được. */
  minRomDegree: 8,
  /** Số frame liên tiếp phải giữ ở đáy để tính là rep đạt (100ms @30fps). */
  deepFramesRequired: 3,
  /** Đã về đỉnh (1.0 = đỉnh ROM của demo). */
  topThreshold: 0.75,
  /** Đã rời đỉnh -> bắt đầu đi xuống. */
  descentThreshold: 0.6,
  /** Đã chạm đáy (0.0 = đáy ROM của demo). */
  bottomThreshold: 0.3,
  /** Đã hồi lên đủ -> đóng rep. */
  ascentConfirmThreshold: 0.7,
  /** Bộ lọc EMA trên góc khớp chính (alpha = hệ số làm mượt). */
  smoothingAlpha: 0.6,
  /** Ngưỡng chuyển động "thật" — snap sang góc mới ngay, không trễ pha. */
  snapThreshold: 10,
};
/**
 * Ngưỡng cho CHẤM ĐIỂM (so sánh với demo).
 *
 * @typedef {object} ScoringTuning
 * @property {number} defaultTolerance - Dung sai (độ) dùng khi không có
 *   `form_rules` khai báo. Lệch đúng 1 lần dung sai -> còn 50 điểm.
 * @property {number} cleanRepScore - Điểm tối thiểu để rep được tính là "sạch".
 * @property {number} cleanJointScore - Điểm tối thiểu để một khớp không bị ghi
 *   lỗi tư thế (dùng cho bài HOLD theo frame).
 * @property {number} dtwReferenceDistance - Khoảng cách DTW chuẩn hoá "coi là
 *   bằng 50 điểm".
 * @property {number} dtwWeight - Trọng số phần điểm quỹ đạo (DTW) trong điểm
 *   rep. Điểm góc khớp chiếm phần còn lại.
 * @property {number} primaryJointWeight - Trọng số nhân thêm cho KHỚP CHÍNH
 *   (khớp có biên độ ROM lớn nhất) so với các khớp phụ.
 * @property {number} outlierFactor - Ngưỡng loại khớp "lạc" khỏi phép tính
 *   điểm: lệch > `outlierFactor × tolerance` thì bỏ khớp đó (vẫn ghi nhận
 *   lỗi tư thế) thay vì để 1 khớp kéo tụt cả rep.
 */
export const SCORING_TUNING = {
  /** Dung sai mặc định (độ) khi không có form_rules. */
  defaultTolerance: 22,
  /** Điểm tối thiểu để rep là "sạch". */
  cleanRepScore: 75,
  /** Điểm tối thiểu để khớp không bị ghi lỗi tư thế. */
  cleanJointScore: 55,
  /** Khoảng cách DTW chuẩn hoá = 50 điểm. */
  dtwReferenceDistance: 0.5,
  /** Trọng số phần DTW trong điểm rep (điểm góc chiếm 75%). */
  dtwWeight: 0.25,
  /** Khớp chính được nhân trọng số gấp này lần so với khớp phụ. */
  primaryJointWeight: 3,
  /** Lệch > 2 × tolerance thì loại khớp khỏi phép tính điểm. */
  outlierFactor: 2,
};
