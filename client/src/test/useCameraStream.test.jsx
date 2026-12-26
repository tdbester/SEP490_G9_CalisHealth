import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useCameraStream from "../hooks/useCameraStream";

function createFakeTrack(settings = {}) {
  return {
    stop: vi.fn(),
    getSettings: () => ({
      facingMode: "user",
      deviceId: "cam-front",
      ...settings,
    }),
  };
}

function createFakeStream(track) {
  return { getTracks: () => [track], getVideoTracks: () => [track] };
}

function mockMedia({ getUserMedia, enumerateDevices }) {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia, enumerateDevices },
  });
}

describe("useCameraStream", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete navigator.mediaDevices;
  });

  it("mở camera theo facingMode yêu cầu và dừng track cũ khi đổi sang camera sau", async () => {
    const frontTrack = createFakeTrack({ facingMode: "user", deviceId: "front" });
    const rearTrack = createFakeTrack({ facingMode: "environment", deviceId: "rear" });
    const getUserMedia = vi.fn()
      .mockResolvedValueOnce(createFakeStream(frontTrack))
      .mockResolvedValueOnce(createFakeStream(rearTrack));
    const enumerateDevices = vi.fn().mockResolvedValue([
      { kind: "videoinput", deviceId: "front", label: "Front" },
      { kind: "videoinput", deviceId: "rear", label: "Rear" },
    ]);
    mockMedia({ getUserMedia, enumerateDevices });

    const { result, rerender, unmount } = renderHook(
      ({ facingMode }) => useCameraStream({ facingMode }),
      { initialProps: { facingMode: "user" } },
    );

    await waitFor(() => expect(result.current.status).toBe("on"));
    expect(result.current.activeFacing).toBe("user");
    expect(result.current.devices).toHaveLength(2);
    expect(getUserMedia.mock.calls[0][0].video.facingMode).toEqual({ ideal: "user" });

    rerender({ facingMode: "environment" });
    await waitFor(() => expect(result.current.activeFacing).toBe("environment"));
    expect(frontTrack.stop).toHaveBeenCalledTimes(1);
    expect(getUserMedia.mock.calls[1][0].video.facingMode).toEqual({ ideal: "environment" });

    unmount();
    expect(rearTrack.stop).toHaveBeenCalledTimes(1);
  });

  it("tự động dự phòng sang camera còn hoạt động khi camera ưu tiên hỏng", async () => {
    const brokenError = Object.assign(new Error("camera broken"), { name: "NotReadableError" });
    const workingTrack = createFakeTrack({ facingMode: "environment", deviceId: "rear" });
    const getUserMedia = vi.fn()
      .mockRejectedValueOnce(brokenError)
      .mockResolvedValueOnce(createFakeStream(workingTrack));
    mockMedia({ getUserMedia, enumerateDevices: vi.fn().mockResolvedValue([]) });

    const { result, unmount } = renderHook(() => useCameraStream({ facingMode: "user" }));
    await waitFor(() => expect(result.current.status).toBe("on"));
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(getUserMedia.mock.calls[1][0].video.facingMode).toBeUndefined();
    expect(result.current.activeFacing).toBe("environment");
    unmount();
    expect(workingTrack.stop).toHaveBeenCalled();
  });

  it("giảm độ phân giải khi camera chỉ hỗ trợ 640x480", async () => {
    const overconstrained = Object.assign(new Error("bad size"), { name: "OverconstrainedError" });
    const lowResTrack = createFakeTrack();
    const getUserMedia = vi.fn()
      .mockRejectedValueOnce(overconstrained)
      .mockRejectedValueOnce(overconstrained)
      .mockResolvedValueOnce(createFakeStream(lowResTrack));
    mockMedia({ getUserMedia, enumerateDevices: vi.fn().mockResolvedValue([]) });

    const { result, unmount } = renderHook(() => useCameraStream({}));
    await waitFor(() => expect(result.current.status).toBe("on"));
    expect(getUserMedia).toHaveBeenCalledTimes(3);
    expect(getUserMedia.mock.calls[2][0].video.width).toEqual({ ideal: 640 });
    unmount();
  });

  it("báo denied ngay và không thử dự phòng khi người dùng chặn quyền", async () => {
    const denied = Object.assign(new Error("denied"), { name: "NotAllowedError" });
    const getUserMedia = vi.fn().mockRejectedValue(denied);
    mockMedia({ getUserMedia, enumerateDevices: vi.fn().mockResolvedValue([]) });

    const { result } = renderHook(() => useCameraStream({}));
    await waitFor(() => expect(result.current.status).toBe("denied"));
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(result.current.errorKind).toBe("denied");
  });

  it("báo not-found khi PC không có camera nào", async () => {
    const notFound = Object.assign(new Error("no camera"), { name: "NotFoundError" });
    const getUserMedia = vi.fn().mockRejectedValue(notFound);
    mockMedia({ getUserMedia, enumerateDevices: vi.fn().mockResolvedValue([]) });

    const { result } = renderHook(() => useCameraStream({}));
    await waitFor(() => expect(result.current.status).toBe("not-found"));
    expect(result.current.devices).toHaveLength(0);
    expect(getUserMedia).toHaveBeenCalledTimes(3);
  });

  it("mở đúng webcam rời theo deviceId và hỗ trợ retry", async () => {
    const usbTrack = createFakeTrack({ deviceId: "usb-webcam", facingMode: "user" });
    const getUserMedia = vi.fn().mockResolvedValue(createFakeStream(usbTrack));
    mockMedia({
      getUserMedia,
      enumerateDevices: vi.fn().mockResolvedValue([
        { kind: "videoinput", deviceId: "builtin", label: "Built-in" },
        { kind: "videoinput", deviceId: "usb-webcam", label: "USB Webcam" },
      ]),
    });

    const { result, unmount } = renderHook(() => useCameraStream({ deviceId: "usb-webcam" }));
    await waitFor(() => expect(result.current.status).toBe("on"));
    expect(getUserMedia.mock.calls[0][0].video.deviceId).toEqual({ exact: "usb-webcam" });
    expect(result.current.devices).toHaveLength(2);

    const callsBefore = getUserMedia.mock.calls.length;
    act(() => result.current.retry());
    await waitFor(() => expect(getUserMedia.mock.calls.length).toBeGreaterThan(callsBefore));
    unmount();
  });

  it("báo unsupported khi trình duyệt không có mediaDevices", () => {
    delete navigator.mediaDevices;
    const { result } = renderHook(() => useCameraStream({}));
    expect(result.current.status).toBe("unsupported");
    expect(result.current.errorKind).toBe("unsupported");
  });

  it("không mở camera khi enabled=false", () => {
    const getUserMedia = vi.fn();
    mockMedia({ getUserMedia, enumerateDevices: vi.fn() });
    const { result } = renderHook(() => useCameraStream({ enabled: false }));
    expect(result.current.status).toBe("skipped");
    expect(getUserMedia).not.toHaveBeenCalled();
  });
});
