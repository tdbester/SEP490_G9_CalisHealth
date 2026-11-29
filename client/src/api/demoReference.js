import api from "./client";

/**
 * API cho dữ liệu tham chiếu quỹ đạo của video demo (demo-based scoring).
 *
 * Member dùng để biết bài tập có được chấm theo demo hay không và xem góc
 * mục tiêu mà hệ thống đang so sánh.
 */
export const demoReferenceApi = {
  /**
   * Lấy quỹ đạo tham chiếu của một bài tập.
   *
   * @param {string} exerciseCode - mã bài tập
   * @returns {Promise<{hasReference: boolean, demoScore: number|null, reps: Array}>}
   */
  get: (exerciseCode) =>
    api
      .get("/member/demo-reference", { params: { exerciseCode } })
      .then((res) => res.data),
};

export default demoReferenceApi;
