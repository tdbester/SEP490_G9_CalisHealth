import { describe, expect, it, vi } from "vitest";
import { classifyCameraError } from "../hooks/useCameraStream";
import { createPoseLandmarker } from "../utils/poseLandmarker";

describe("classifyCameraError", () => {
  it("phân loại đúng các lỗi camera thường gặp", () => {
    expect(classifyCameraError({ name: "NotAllowedError" })).toBe("denied");
    expect(classifyCameraError({ name: "PermissionDeniedError" })).toBe("denied");
    expect(classifyCameraError({ name: "NotFoundError" })).toBe("not-found");
    expect(classifyCameraError({ name: "DevicesNotFoundError" })).toBe("not-found");
    expect(classifyCameraError({ name: "OverconstrainedError" })).toBe("not-found");
    expect(classifyCameraError({ name: "NotReadableError" })).toBe("busy");
    expect(classifyCameraError({ name: "TrackStartError" })).toBe("busy");
    expect(classifyCameraError({ name: "UnknownError" })).toBe("error");
  });
});

describe("createPoseLandmarker", () => {
  it("dùng GPU khi khởi tạo thành công", async () => {
    const landmarker = { close: vi.fn() };
    const createFromOptions = vi.fn().mockResolvedValue(landmarker);
    const result = await createPoseLandmarker(
      { createFromOptions },
      {},
      "/models/pose.task",
    );
    expect(result).toEqual({ landmarker, delegate: "GPU" });
    expect(createFromOptions).toHaveBeenCalledTimes(1);
    expect(createFromOptions.mock.calls[0][1].baseOptions.delegate).toBe("GPU");
  });

  it("tự động lùi về CPU khi GPU delegate lỗi", async () => {
    const landmarker = { close: vi.fn() };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const createFromOptions = vi
      .fn()
      .mockRejectedValueOnce(new Error("WebGL unavailable"))
      .mockResolvedValueOnce(landmarker);
    const result = await createPoseLandmarker(
      { createFromOptions },
      {},
      "/models/pose.task",
    );
    expect(result).toEqual({ landmarker, delegate: "CPU" });
    expect(createFromOptions).toHaveBeenCalledTimes(2);
    expect(createFromOptions.mock.calls[0][1].baseOptions.delegate).toBe("GPU");
    expect(createFromOptions.mock.calls[1][1].baseOptions.delegate).toBe("CPU");
    warn.mockRestore();
  });

  it("ném lỗi khi cả GPU và CPU đều thất bại", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const createFromOptions = vi.fn().mockRejectedValue(new Error("model failed"));
    await expect(
      createPoseLandmarker({ createFromOptions }, {}, "/models/pose.task"),
    ).rejects.toThrow("model failed");
    expect(createFromOptions).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
