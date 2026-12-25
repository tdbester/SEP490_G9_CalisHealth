/**
 * Panel "Phân tích video demo" cho MEMBER tự phân tích bài của chính mình.
 *
 * VÌ SAO CẦN PANEL NÀY
 *   Hệ thống chấm điểm 100% theo video demo. Mọi bài tập — kể cả bài member
 *   tự tạo — đều cần `hasReference = true` thì màn đếm rep mới biết:
 *     - khớp chính (primary joint) để suy ra ngưỡng ROM,
 *     - góc mục tiêu để so sánh tư thế,
 *     - quỹ đạo để so sánh bằng DTW.
 *   Bài của hệ thống do Content Manager bấm "Áp dụng" trong khu /content.
 *   Bài của member thì video là CỦA CHÍNH member, nên member tự quét và tự
 *   kích hoạt — không cần (và không được) chờ Content Manager duyệt lại.
 *
 * LUỒNG
 *   1) Member bấm "Phân tích video" -> trình duyệt quét video bằng MediaPipe,
 *      trích quỹ đạo 3D, tách rep, tính góc đại diện.
 *   2) Client gửi payload lên `POST /member/demo-reference/analysis`.
 *   3) Server lưu quỹ đạo và bật cờ `hasReference` cho bài của member.
 *   4) Từ giờ member tập bài này được chấm điểm y hệt bài của hệ thống.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import { demoReferenceApi } from "../../api/demoReference";
import useVideoPoseScan from "../../hooks/useVideoPoseScan";
import { analyzeDemoFrames } from "../../utils/demoAnalysis";
import { attachScannableVideo } from "../../utils/scannableVideo";
import { mediaUrl } from "../../api/contentManager";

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

export default function MemberDemoAnalysisPanel({ exerciseCode, videoUrl, onSaved }) {
    const { t } = useTranslation();
    const videoRef = useRef(null);
    /** Các frame đã quét (2D + 3D) — dùng để tính toán sau khi quét xong. */
    const framesRef = useRef([]);

    const [phase, setPhase] = useState("idle"); // idle | scanning | done
    const [error, setError] = useState("");
    const [status, setStatus] = useState("idle"); // idle | loading | ready | scanning | error | done

    // Đọc trạng thái hiện tại: bài đã có quỹ đạo tham chiếu chưa?
    const [hasReference, setHasReference] = useState(false);
    const [repCount, setRepCount] = useState(0);

    const handleFrame = useCallback((landmarks, worldLandmarks, timestamp) => {
        framesRef.current.push({ t: timestamp, worldLandmarks });
    }, []);

    const { status: modelStatus, error: modelError, progress, framesScanned, scan } =
        useVideoPoseScan({ videoRef, onFrame: handleFrame });

    // Nạp trạng thái hiện tại của bài tập (đã có quỹ đạo tham chiếu chưa).
    useEffect(() => {
        if (!exerciseCode) return undefined;
        let cancelled = false;
        demoReferenceApi
            .get(exerciseCode)
            .then((data) => {
                if (cancelled) return;
                setHasReference(Boolean(data?.hasReference));
                setRepCount(Number(data?.repCount ?? 0));
            })
            .catch(() => {
                // Không đọc được cũng không chặn: member vẫn có thể phân tích lại.
                if (!cancelled) setHasReference(false);
            });
        return () => {
            cancelled = true;
        };
    }, [exerciseCode]);

    // Video demo: tải từ media server. Không có video -> không cho phân tích.
    // Phải bật `crossorigin` để MediaPipe (GPU) đọc được frame của video
    // nằm ở origin khác (Cloudinary / backend :8080).
    const resolvedVideoUrl = videoUrl ? mediaUrl(videoUrl) : null;
    const [corsBlocked, setCorsBlocked] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    useEffect(() => {
        const video = videoRef.current;
        if (!video || !resolvedVideoUrl) {
            setCorsBlocked(false);
            setLoadFailed(false);
            return undefined;
        }
        let cancelled = false;
        attachScannableVideo(video, resolvedVideoUrl)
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
    }, [resolvedVideoUrl]);

    /** Chạy MediaPipe quét video demo rồi lưu kết quả lên server. */
    const handleAnalyze = useCallback(async () => {
        if (!resolvedVideoUrl || !exerciseCode) return;
        setError("");
        framesRef.current = [];
        setPhase("scanning");
        try {
            // Chờ video nạp xong metadata để seek được từng frame.
            await waitForVideo(videoRef.current);
            await scan();
        } catch (err) {
            console.error("Demo scan failed:", err);
            setError(err?.message || t("member.personal.demoAnalysis.scanFailed"));
            setPhase("idle");
            return;
        }

        const result = analyzeDemoFrames(framesRef.current);
        if (!result.reps.length) {
            setError(t("member.personal.demoAnalysis.noRepsFound"));
            setPhase("idle");
            return;
        }

        try {
            const saved = await demoReferenceApi.saveMemberAnalysis(exerciseCode, {
                demoScore: result.demoScore,
                reps: result.reps,
                frames: result.frames,
            });
            setHasReference(Boolean(saved?.hasReference));
            setRepCount(Number(saved?.repCount ?? result.reps.length));
            setPhase("done");
            toast.success(t("member.personal.demoAnalysis.success"));
            // Cho trang cha biết dữ liệu góc khớp đã sẵn sàng (để bật nút Gửi duyệt).
            onSaved?.(saved);
        } catch (err) {
            console.error("Failed to save demo analysis:", err);
            setError(err?.message || t("member.personal.demoAnalysis.saveFailed"));
            setPhase("idle");
        }
    }, [resolvedVideoUrl, exerciseCode, scan, t, onSaved]);

    const isScanning = phase === "scanning" || modelStatus === "scanning";
    const modelLoading = modelStatus === "loading";
    const canAnalyze = Boolean(resolvedVideoUrl) && !isScanning && !modelLoading;

    return (
        <section className="rounded-xl border border-[#22184c] bg-[#130d2e] p-4">
            <header className="mb-3 flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-white">
                    {t("member.personal.demoAnalysis.title")}
                </h3>
                {hasReference ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-700/70 bg-emerald-950/40 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
                        <CheckCircleRoundedIcon sx={{ fontSize: 14 }} />
                        {t("member.personal.demoAnalysis.active")}
                    </span>
                ) : null}
            </header>

            <p className="mb-3 text-xs text-slate-400">
                {t("member.personal.demoAnalysis.description")}
            </p>

            {!resolvedVideoUrl && (
                <p className="mb-3 rounded-lg border border-amber-800/60 bg-amber-950/30 px-3 py-2 text-xs text-amber-300">
                    {t("member.personal.demoAnalysis.noVideo")}
                </p>
            )}

            {/* Video tu origin khac ma server khong cho phep CORS -> WebGL khong
                doc duoc frame, MediaPipe khong nhan dien duoc gi. */}
            {corsBlocked && (
                <p className="mb-3 rounded-lg border border-amber-800/60 bg-amber-950/30 px-3 py-2 text-xs text-amber-300">
                    {t("member.personal.demoAnalysis.corsBlocked")}
                </p>
            )}

            {/* Video khong tai duoc (404 / file da bi xoa / loi mang) -> khong
                phai loi CORS, can tai lai video vao he thong. */}
            {loadFailed && (
                <p className="mb-3 rounded-lg border border-red-800/60 bg-red-950/30 px-3 py-2 text-xs text-red-300">
                    {t("member.personal.demoAnalysis.loadFailed")}
                </p>
            )}

            {/* Video demo — nguồn dữ liệu để quét.
                Không set `src` ở đây: `attachScannableVideo` gán `crossorigin`
                TRƯỚC `src` (WebGL/WebKit chỉ nhận CORS khi attribute có trước
                khi trình duyệt bắt đầu tải). */}
            <div
                className="overflow-hidden rounded-lg border border-[#22184c] bg-black"
                style={{ display: resolvedVideoUrl ? "block" : "none" }}
            >
                <video
                    ref={videoRef}
                    muted
                    playsInline
                    preload="auto"
                    style={{ width: "100%", maxHeight: 320, display: "block" }}
                />
            </div>

            {isScanning && (
                <div className="mt-3">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1d1442]">
                        <div
                            className="h-full rounded-full bg-[#7c5dfa] transition-all"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                        {modelLoading
                            ? t("member.personal.demoAnalysis.loadingModel")
                            : t("member.personal.demoAnalysis.scanning", {
                                count: progress,
                                frames: framesScanned,
                            })}
                    </p>
                </div>
            )}

            {modelStatus === "error" && (
                <p className="mt-3 rounded-lg border border-rose-800/60 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                    {modelError}
                </p>
            )}

            {error && (
                <p className="mt-3 rounded-lg border border-rose-800/60 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                    {error}
                </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    onClick={handleAnalyze}
                    disabled={!canAnalyze}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#643bf6] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7554ff] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <AutoAwesomeRoundedIcon sx={{ fontSize: 16 }} />
                    {isScanning
                        ? t("member.personal.demoAnalysis.analyzing")
                        : hasReference
                            ? t("member.personal.demoAnalysis.reanalyze")
                            : t("member.personal.demoAnalysis.analyze")}
                </button>
                {repCount > 0 && (
                    <span className="text-[11px] text-slate-400">
                        {t("member.personal.demoAnalysis.storedReps", { count: repCount })}
                    </span>
                )}
            </div>
        </section>
    );
}
