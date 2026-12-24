import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import PowerSettingsNewRoundedIcon from "@mui/icons-material/PowerSettingsNewRounded";
import { contentManagerApi } from "../../api/contentManager";
import { useApiQuery } from "../../hooks";
import useVideoPoseScan from "../../hooks/useVideoPoseScan";
import { analyzeDemoFrames } from "../../utils/demoAnalysis";
import { attachScannableVideo } from "../../utils/scannableVideo";
import { CM } from "../../theme-content";

/**
 * Panel "Phân tích video demo" cho Content Manager (giai đoạn 6).
 *
 * LUỒNG:
 *   1) CM bấm "Phân tích demo" -> trình duyệt quét video bằng MediaPipe,
 *      trích quỹ đạo 3D, tách rep, tính góc đại diện.
 *   2) Kết quả được lưu lên server (chưa kích hoạt).
 *   3) CM bấm "Áp dụng" -> server bật cờ `has_reference` -> bài tập bắt đầu
 *      được chấm điểm theo demo (quyết định D2).
 *
 * Nút "Tắt" đưa bài tập về chấm theo rule (rollback an toàn).
 */
export default function DemoAnalysisPanel({ exerciseCode, demoVideoUrl }) {
  const { t } = useTranslation();
  const videoRef = useRef(null);
  /** Các frame đã quét (2D + 3D) — dùng để tính toán sau khi quét xong. */
  const framesRef = useRef([]);

  const [phase, setPhase] = useState("idle"); // idle | scanning | analyzed | applied
  const [error, setError] = useState("");
  const [analysis, setAnalysis] = useState(null);

  // Đọc trạng thái hiện tại của bài tập (đã có quỹ đạo tham chiếu chưa).
  const { data: reference, refetch } = useApiQuery(
    () => contentManagerApi.getDemoReference(exerciseCode),
    { enabled: Boolean(exerciseCode), deps: [exerciseCode] },
  );

  const hasReference = Boolean(reference?.hasReference);
  const repCount = reference?.repCount ?? 0;

  const handleFrame = useCallback((landmarks, worldLandmarks, timestamp) => {
    framesRef.current.push({ t: timestamp, worldLandmarks });
  }, []);

  const { status: modelStatus, error: modelError, progress, framesScanned, scan } =
    useVideoPoseScan({ videoRef, onFrame: handleFrame });

  // Video demo: tải từ media server. Không có video -> không cho phân tích.
  // Phải bật `crossorigin` để MediaPipe (GPU) đọc được frame của video
  // nằm ở origin khác (Cloudinary / backend :8080).
  const [corsBlocked, setCorsBlocked] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !demoVideoUrl) {
      setCorsBlocked(false);
      setLoadFailed(false);
      return undefined;
    }
    let cancelled = false;
    attachScannableVideo(video, demoVideoUrl)
      .then((result) => {
        if (!cancelled) {
          setCorsBlocked(Boolean(result.corsBlocked));
          setLoadFailed(Boolean(result.loadFailed));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCorsBlocked(false);
          setLoadFailed(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [demoVideoUrl]);

  /** Chạy MediaPipe quét video demo rồi lưu kết quả lên server. */
  const handleAnalyze = useCallback(async () => {
    if (!demoVideoUrl || !exerciseCode) return;
    setError("");
    framesRef.current = [];
    setPhase("scanning");
    try {
      // Chờ video nạp xong metadata để seek được từng frame.
      await waitForVideo(videoRef.current);
      await scan();
    } catch (err) {
      console.error("Demo scan failed:", err);
      setError(err?.message || t("contentManager.detail.demoScoring.scanFailed"));
      setPhase("idle");
      return;
    }

    const result = analyzeDemoFrames(framesRef.current);
    if (!result.reps.length) {
      setError(t("contentManager.detail.demoScoring.noRepsFound"));
      setPhase("idle");
      return;
    }

    try {
      const saved = await contentManagerApi.saveDemoAnalysis(exerciseCode, {
        demoScore: result.demoScore,
        reps: result.reps,
        frames: result.frames,
      });
      setAnalysis(saved);
      setPhase("analyzed");
      refetch?.();
    } catch (err) {
      console.error("Failed to save demo analysis:", err);
      setError(err?.message || t("contentManager.detail.demoScoring.saveFailed"));
      setPhase("idle");
    }
  }, [demoVideoUrl, exerciseCode, scan, t, refetch]);

  /** Kích hoạt chấm điểm theo demo (quyết định D2). */
  const handleApply = useCallback(async () => {
    if (!exerciseCode) return;
    setError("");
    try {
      await contentManagerApi.applyDemoScoring(exerciseCode, {
        // `?? 100` cuoi cung: server bat buoc `demoScore` khong null, nen
        // phai dam bao luon gui con so (khong bao gio gui `undefined`).
        demoScore: analysis?.demoScore ?? reference?.demoScore ?? 100,
      });
      setPhase("applied");
      refetch?.();
    } catch (err) {
      console.error("Failed to apply demo scoring:", err);
      setError(err?.message || t("contentManager.detail.demoScoring.applyFailed"));
    }
  }, [exerciseCode, analysis, reference, t, refetch]);

  /** Tắt chấm điểm theo demo — quay lại chấm theo rule. */
  const handleRevoke = useCallback(async () => {
    if (!exerciseCode) return;
    setError("");
    try {
      await contentManagerApi.revokeDemoScoring(exerciseCode);
      setPhase("idle");
      setAnalysis(null);
      refetch?.();
    } catch (err) {
      console.error("Failed to revoke demo scoring:", err);
      setError(err?.message || t("contentManager.detail.demoScoring.revokeFailed"));
    }
  }, [exerciseCode, t, refetch]);

  const isScanning = phase === "scanning" || modelStatus === "scanning";
  const modelLoading = modelStatus === "loading";
  const canAnalyze = Boolean(demoVideoUrl) && !isScanning && !modelLoading;

  /**
   * "Áp dụng" chi bat duoc khi DA CO du lieu tham chieu de kich hoat.
   *
   * <p>KHONG dung `hasReference` lam dieu kien: co la thu "Ap dung" DUNG tao ra
   * co do. Neu dung `hasReference` se tao vong lap khong loi thoat — bai chua
   * bao gio bat -> "Ap dung" disable -> khong bao gio bat duoc. (Da gap o bai
   * "Arm Circles & Shoulder Mobility Flow": quet xong -> ap dung -> tat ->
   * khong ap dung lai duoc, quet lai cung khong vi no chi luu chu khong bat co.)
   *
   * <p>Server cung chan: {@code applyDemo} tra 400 neu chua co rep nao.
   */
  const canApply = repCount > 0 && !isScanning && !modelLoading;

  /**
   * "Tắt" chi bat duoc khi dang bat (co the tat).
   *
   * <p>Day la ngoaii lep cua quy tac tren: `hasReference` o day la DIEN TRA
   * (dang bat hay khong), khong phai dieu kien kich hoat.
   */
  const canRevoke = hasReference && !isScanning;

  const analyzedReps = useMemo(() => {
    const reps = analysis?.reps;
    return Array.isArray(reps) ? reps : [];
  }, [analysis]);

  return (
    <Card sx={{ mt: 2.5, overflow: "hidden" }}>
      <CardContent sx={{ p: { xs: 2.25, sm: 3 } }}>
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5 }} flexWrap="wrap">
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: "10px",
              display: "grid",
              placeItems: "center",
              bgcolor: "rgba(139,92,246,0.15)",
              border: `1px solid ${CM.border}`,
            }}
          >
            <AutoAwesomeRoundedIcon sx={{ color: "#a78bfa", fontSize: 20 }} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ color: "#fff" }}>
              {t("contentManager.detail.demoScoring.title")}
            </Typography>
            <Typography variant="caption" sx={{ color: CM.textMuted }}>
              {t("contentManager.detail.demoScoring.caption")}
            </Typography>
          </Box>
          {/* Chip trạng thái — 3 trạng thái, phân biệt rõ "đã có dữ liệu để
              áp dụng" với "chưa có". Trước đây chỉ có 2 chip (bật/tắt) nên
              không biết bài đã sẵn sàng áp dụng hay chưa. */}
          {hasReference ? (
            <Chip
              size="small"
              color="success"
              icon={<CheckCircleRoundedIcon />}
              label={t("contentManager.detail.demoScoring.active")}
            />
          ) : canApply ? (
            <Chip
              size="small"
              color="warning"
              icon={<AutoAwesomeRoundedIcon />}
              label={t("contentManager.detail.demoScoring.readyToApply")}
            />
          ) : (
            <Chip size="small" variant="outlined" label={t("contentManager.detail.demoScoring.inactive")} />
          )}
        </Stack>

        {/* Gợi ý điều kiện áp dụng — luôn nói rõ bài đang ở trạng thái nào
            và cần làm gì tiếp theo. */}
        <Alert
          severity={hasReference ? "success" : canApply ? "warning" : "info"}
          icon={hasReference ? <CheckCircleRoundedIcon /> : <AutoAwesomeRoundedIcon />}
          sx={{ mb: 2 }}
        >
          {hasReference
            ? t("contentManager.detail.demoScoring.activeHint", { reps: repCount })
            : canApply
              ? t("contentManager.detail.demoScoring.readyHint", { reps: repCount })
              : t("contentManager.detail.demoScoring.notAnalyzedHint")}
        </Alert>

        {!demoVideoUrl && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {t("contentManager.detail.demoScoring.noVideo")}
          </Alert>
        )}

        {/* Video tu origin khac ma server khong cho phep CORS -> WebGL khong
            doc duoc frame, MediaPipe khong nhan dien duoc gi. */}
        {corsBlocked && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {t("contentManager.detail.demoScoring.corsBlocked")}
          </Alert>
        )}

        {/* Video khong tai duoc (404 / file da bi xoa / loi mang) -> khong
            phai loi CORS, can tai lai video vao he thong. */}
        {loadFailed && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {t("contentManager.detail.demoScoring.loadFailed")}
          </Alert>
        )}

        {/* Video demo — nguồn dữ liệu để quét.
            Không set `src` ở đây: `attachScannableVideo` gán `crossorigin`
            TRƯỚC `src` (WebGL/WebKit chỉ nhận CORS khi attribute có trước
            khi trình duyệt bắt đầu tải). */}
        <Box
          sx={{
            border: `1px solid ${CM.border}`,
            borderRadius: 2,
            bgcolor: "#000",
            overflow: "hidden",
            display: demoVideoUrl ? "block" : "none",
          }}
        >
          <video ref={videoRef} muted playsInline preload="auto" style={{ width: "100%", maxHeight: 320, display: "block" }} />
        </Box>

        {isScanning && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress variant="determinate" value={progress} />
            <Typography variant="caption" sx={{ color: CM.textMuted, display: "block", mt: 0.75 }}>
              {modelLoading
                ? t("contentManager.detail.demoScoring.loadingModel")
                : t("contentManager.detail.demoScoring.scanning", { count: progress, frames: framesScanned })}
            </Typography>
          </Box>
        )}

        {modelStatus === "error" && (
          <Alert severity="error" sx={{ mt: 2 }}>{modelError}</Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>
        )}

        {analyzedReps.length > 0 && (
          <>
            <Divider sx={{ my: 2.5 }} />
            <Typography variant="subtitle2" fontWeight={700} sx={{ color: "#fff" }}>
              {t("contentManager.detail.demoScoring.result")}
            </Typography>
            <Typography variant="caption" sx={{ color: CM.textDim, display: "block", mt: 0.25 }}>
              {t("contentManager.detail.demoScoring.resultHint", {
                reps: analysis?.repCount ?? 0,
                joints: (analysis?.joints || []).join(", ") || "—",
              })}
            </Typography>
            <Box sx={{ mt: 1.5, maxHeight: 220, overflowY: "auto" }}>
              <Stack spacing={0.75}>
                {analyzedReps.map((rep, index) => (
                  <Stack
                    key={`${rep.repIndex}-${rep.joint}-${index}`}
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    sx={{
                      border: `1px solid ${CM.border}`,
                      borderRadius: 1.25,
                      px: 1.25,
                      py: 0.75,
                      bgcolor: "rgba(19,10,39,0.45)",
                    }}
                  >
                    <Typography variant="caption" sx={{ color: CM.textDim, width: 96 }}>
                      {t("contentManager.detail.demoScoring.rep", { index: (rep.repIndex ?? 0) + 1 })}
                    </Typography>
                    <Chip size="small" label={rep.joint} />
                    <Typography variant="caption" sx={{ color: "#fff", ml: "auto" }}>
                      {t("contentManager.detail.demoScoring.angleSummary", {
                        avg: rep.avgAngle ?? "—",
                        min: rep.bottomAngle ?? "—",
                        max: rep.topAngle ?? "—",
                      })}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>
          </>
        )}

        <Divider sx={{ my: 2.5 }} />
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            variant="contained"
            startIcon={isScanning ? <CircularProgress size={16} color="inherit" /> : <AutoAwesomeRoundedIcon />}
            disabled={!canAnalyze}
            onClick={handleAnalyze}
          >
            {isScanning
              ? t("contentManager.detail.demoScoring.analyzing")
              : t("contentManager.detail.demoScoring.analyze")}
          </Button>
          <Button
            variant="outlined"
            color="success"
            startIcon={<CheckCircleRoundedIcon />}
            disabled={!canApply}
            title={
              canApply
                ? t("contentManager.detail.demoScoring.apply")
                : t("contentManager.detail.demoScoring.notAnalyzedHint")
            }
            onClick={handleApply}
          >
            {t("contentManager.detail.demoScoring.apply")}
          </Button>
          <Button
            variant="text"
            color="warning"
            startIcon={<PowerSettingsNewRoundedIcon />}
            disabled={!canRevoke}
            title={
              canRevoke
                ? t("contentManager.detail.demoScoring.revoke")
                : t("contentManager.detail.demoScoring.notActiveHint")
            }
            onClick={handleRevoke}
          >
            {t("contentManager.detail.demoScoring.revoke")}
          </Button>
        </Stack>
        <Typography variant="caption" sx={{ color: CM.textDim, display: "block", mt: 1.25 }}>
          {repCount > 0
            ? t("contentManager.detail.demoScoring.storedReps", { count: repCount })
            : t("contentManager.detail.demoScoring.storedRepsEmpty")}
        </Typography>
      </CardContent>
    </Card>
  );
}

/**
 * Chờ video nạp xong metadata để seek được từng frame.
 *
 * @param {HTMLVideoElement | null} video
 * @returns {Promise<HTMLVideoElement | null>}
 */
function waitForVideo(video) {
  if (!video) return Promise.resolve(null);
  if (video.readyState >= 1) return Promise.resolve(video);
  return new Promise((resolve) => {
    const done = () => {
      video.removeEventListener("loadedmetadata", done);
      resolve(video);
    };
    video.addEventListener("loadedmetadata", done, { once: true });
  });
}
