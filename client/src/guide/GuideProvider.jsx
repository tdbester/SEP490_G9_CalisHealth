import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { TOURS, tourForRoute, tourSteps } from "./guideRegistry";

/**
 * Trạng thái hướng dẫn dùng chung (context) + lưu tiến độ.
 *
 * Tiến độ lưu ở localStorage theo từng tài khoản, cùng cách đặt key với
 * onboarding survey (`api/survey.js`) để đổi tài khoản trong cùng trình duyệt
 * không dùng nhầm trạng thái của người trước.
 *
 * Toàn bộ việc điều khiển tour đọc từ `ref` thay vì từ state trong closure:
 * người dùng có thể bấm "Tiếp" liên tiếp rất nhanh, và nếu đọc state cũ thì
 * bước bị nhảy sai hoặc tour đóng với lý do không đúng.
 */

const GuideContext = createContext(null);

/** Tour đang chờ chạy sau khi chuyển trang (đặt ở sessionStorage để sống qua navigate). */
const PENDING_KEY = "calis.guide.pending";
/** Tour đang dở — cho phép F5 rồi làm tiếp thay vì mất tiến độ. */
const ACTIVE_KEY = "calis.guide.active";

function currentEmail() {
  try {
    return JSON.parse(localStorage.getItem("user"))?.email ?? "";
  } catch {
    return "";
  }
}

/**
 * Hướng dẫn dành cho mọi tài khoản đã đăng nhập (member, content manager, admin).
 * Khách xem thử thư viện không bị chặn bởi lớp phủ, và tiến độ cũng không có
 * chỗ lưu hợp lý khi chưa đăng nhập (key tính theo email).
 */
function currentRole() {
  try {
    return JSON.parse(localStorage.getItem("user"))?.role ?? null;
  } catch {
    return null;
  }
}

/** Các vai trò có tour riêng. */
const GUIDE_ROLES = new Set(["MEMBER", "CONTENT_MANAGER", "ADMIN"]);

export function guideEligible() {
  return GUIDE_ROLES.has(currentRole()) && Boolean(currentEmail());
}

/** `calis.guide:<email>:<tourId>` -> "done" | "skipped". */
function progressKey(tourId) {
  return `calis.guide:${currentEmail()}:${tourId}`;
}

export function readProgress(tourId) {
  try {
    return localStorage.getItem(progressKey(tourId));
  } catch {
    return null;
  }
}

function writeProgress(tourId, value) {
  try {
    localStorage.setItem(progressKey(tourId), value);
  } catch {
    // Trình duyệt chặn storage: tour sẽ hiện lại lần sau, không ảnh hưởng dữ liệu.
  }
}

/** Đã xem hoặc đã bỏ qua tour này chưa. */
export function tourSeen(tourId) {
  return Boolean(readProgress(tourId));
}

/**
 * Đánh dấu "chạy tour này ngay khi vào trang kế tiếp".
 * Dùng ở màn kết quả survey: bấm "Start my training plan" -> dashboard -> tour.
 */
export function markGuidePending(tourId) {
  try {
    sessionStorage.setItem(PENDING_KEY, tourId);
  } catch {
    // không lưu được thì tour chạy theo mặc định của route hiện tại
  }
}

function takePending() {
  try {
    const value = sessionStorage.getItem(PENDING_KEY);
    return value && TOURS[value] ? value : null;
  } catch {
    return null;
  }
}

function clearPending() {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // bỏ qua
  }
}

function clearActive() {
  try {
    sessionStorage.removeItem(ACTIVE_KEY);
  } catch {
    // bỏ qua
  }
}

function saveActive(tourId, stepIndex) {
  try {
    sessionStorage.setItem(ACTIVE_KEY, JSON.stringify({ tourId, stepIndex }));
  } catch {
    // bỏ qua
  }
}

/** Xoá tiến độ của một tour để xem lại riêng tour đó (nút hướng dẫn trên Topbar). */
export function resetGuideProgress(tourId) {
  try {
    localStorage.removeItem(progressKey(tourId));
  } catch {
    // bỏ qua
  }
}

/** Xoá tiến độ của mọi tour để member xem lại hướng dẫn từ đầu. */
export function resetAllGuides() {
  try {
    Object.keys(TOURS).forEach((tourId) => localStorage.removeItem(progressKey(tourId)));
  } catch {
    // bỏ qua
  }
  clearActive();
  clearPending();
}

export function GuideProvider({ children }) {
  const location = useLocation();
  const [tourId, setTourId] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);

  // Bản sao đồng bộ của state để các hàm điều khiển đọc được giá trị mới nhất
  // dù người dùng bấm rất nhanh.
  const tourIdRef = useRef(null);
  const stepIndexRef = useRef(0);
  /** Route đã huỷ tour trong phiên này — không tự mở lại cho tới khi tải lại trang. */
  const dismissedRef = useRef(new Set());

  const steps = useMemo(() => (tourId ? tourSteps(tourId) : []), [tourId]);
  const step = steps[stepIndex] ?? null;

  /** Đóng tour. `result` = "done" khi đi hết, "skipped" khi bấm bỏ qua / Esc. */
  const stop = useCallback((result) => {
    const activeId = tourIdRef.current;
    if (activeId && result) writeProgress(activeId, result);
    tourIdRef.current = null;
    stepIndexRef.current = 0;
    setTourId(null);
    setStepIndex(0);
    clearActive();
  }, []);

  const start = useCallback((id, options = {}) => {
    // Không chạy tour cho khách / vai trò khác member.
    if (!guideEligible()) return;
    const list = tourSteps(id);
    if (list.length === 0) return;
    // `step` cho phép nhảy vào đúng bước đang dở (resume sau F5).
    const startAt = options.step ?? 0;
    const clamped = Math.min(Math.max(Number(startAt) || 0, 0), list.length - 1);
    tourIdRef.current = id;
    stepIndexRef.current = clamped;
    setTourId(id);
    setStepIndex(clamped);
    saveActive(id, clamped);
  }, []);

  const next = useCallback(() => {
    const activeId = tourIdRef.current;
    if (!activeId) return;
    const total = tourSteps(activeId).length;
    const upcoming = stepIndexRef.current + 1;
    if (upcoming >= total) {
      // Hết bước cuối: ghi "done" rồi đóng, không để lọt sang bước không tồn tại.
      stop("done");
      return;
    }
    stepIndexRef.current = upcoming;
    setStepIndex(upcoming);
    saveActive(activeId, upcoming);
  }, [stop]);

  const back = useCallback(() => {
    const activeId = tourIdRef.current;
    if (!activeId) return;
    const target = Math.max(stepIndexRef.current - 1, 0);
    stepIndexRef.current = target;
    setStepIndex(target);
    saveActive(activeId, target);
  }, []);

  /**
   * Đóng tour mà KHÔNG ghi tiến độ.
   *
   * Dùng khi nội dung của màn chưa sẵn sàng (ví dụ tháng này chưa có kế hoạch
   * tập nên không có gì để làm sáng). Nếu ghi "skipped" thì member sẽ mất tour
   * vĩnh viễn dù lỗi chỉ là dữ liệu tạm thời, nên ở đây chỉ đóng và để lần sau
   * tour tự mở lại.
   */
  const cancel = useCallback(() => {
    // Ghi nhớ route vừa huỷ để effect auto-start không mở lại tour ngay lập tức.
    const activeId = tourIdRef.current;
    if (activeId) {
      const [first] = tourSteps(activeId);
      if (first?.route) dismissedRef.current.add(first.route);
    }
    tourIdRef.current = null;
    stepIndexRef.current = 0;
    setTourId(null);
    setStepIndex(0);
    clearActive();
  }, []);

  // Tour được đặt lịch từ màn khác (sau survey) — ưu tiên chạy trước.
  useEffect(() => {
    const pending = takePending();
    if (!pending) return;
    // Chỉ chạy khi đã tới đúng màn của tour (route chính hoặc alias).
    if (tourForRoute(location.pathname) !== pending) return;
    clearPending();
    start(pending);
  }, [location.pathname, start]);

  // Tour theo ngữ cảnh: tự mở lần đầu người dùng vào một màn có tour riêng.
  // `dismissedRef` chặn trường hợp tour bị huỷ vì thiếu dữ liệu rồi được mở lại
  // ngay lập tức (dữ liệu vẫn chưa có), gây vòng lặp mở/đóng trong cùng phiên.
  useEffect(() => {
    if (tourIdRef.current) return;
    if (dismissedRef.current.has(location.pathname)) return;
    const contextual = tourForRoute(location.pathname);
    if (contextual && TOURS[contextual].autoStart && !tourSeen(contextual)) start(contextual);
  }, [location.pathname, start]);

  // Resume tour đang dở sau khi tải lại trang. Chỉ chạy một lần lúc mount.
  useEffect(() => {
    let saved = null;
    try {
      const raw = sessionStorage.getItem(ACTIVE_KEY);
      saved = raw ? JSON.parse(raw) : null;
    } catch {
      saved = null;
    }
    if (!saved?.tourId || !TOURS[saved.tourId]) {
      clearActive();
      return;
    }
    const list = tourSteps(saved.tourId);
    const target = list[saved.stepIndex];
    // Chỉ resume nếu đang đứng đúng route của bước đó, nếu không thì bỏ cờ đi
    // để tour tự mở lại theo ngữ cảnh ở màn hiện tại.
    if (!target || target.route !== location.pathname) {
      clearActive();
      return;
    }
    start(saved.tourId, { step: saved.stepIndex });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo(
    () => ({ tourId, step, stepIndex, steps, start, stop, cancel, next, back }),
    [tourId, step, stepIndex, steps, start, stop, cancel, next, back],
  );

  return <GuideContext.Provider value={value}>{children}</GuideContext.Provider>;
}

export default GuideContext;
