/**
 * Khởi tạo PoseLandmarker với GPU trước, tự động lùi về CPU nếu thiết bị
 * không có WebGL / GPU delegate bị lỗi (Android WebView cũ, Cốc Cốc, PC yếu...).
 * Trả về { landmarker, delegate }.
 */
export async function createPoseLandmarker(PoseLandmarker, fileset, modelAssetPath) {
  const baseOptions = {
    runningMode: "VIDEO",
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  };

  for (const delegate of ["GPU", "CPU"]) {
    try {
      const landmarker = await PoseLandmarker.createFromOptions(fileset, {
        ...baseOptions,
        baseOptions: { modelAssetPath, delegate },
      });
      return { landmarker, delegate };
    } catch (err) {
      if (delegate === "CPU") throw err;
      console.warn("GPU delegate unavailable, falling back to CPU:", err);
    }
  }
  throw new Error("Unable to create PoseLandmarker");
}
