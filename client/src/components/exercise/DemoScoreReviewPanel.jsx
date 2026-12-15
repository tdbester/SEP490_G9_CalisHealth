/**
 * Panel "Chấm điểm theo video demo" dạng CHỈ ĐỌC cho Content Manager.
 *
 * VÌ SAO CẦN
 *   Bài của member chỉ được đẩy lên hàng chờ khi video demo đã được MediaPipe
 *   trích được góc khớp. Khi duyệt, CM cần xem lại chính dữ liệu đó để biết
 *   member đã phân tích bằng video nào, ra bao nhiêu rep, khớp nào và biên độ
 *   góc ra sao — thay vì tin tưởng mù vào trạng thái "đã gửi".
 *
 * KHÁC VỚI DemoAnalysisPanel
 *   Panel này KHÔNG quét, KHÔNG bật/tắt cờ `hasReference`. Quyền quyết định dữ
 *   liệu tham chiếu thuộc về member (video là của họ); CM chỉ kiểm tra lại.
 */

import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import { contentManagerApi } from "../../api/contentManager";
import { useApiQuery } from "../../hooks";
import { CM } from "../../theme-content";

export default function DemoScoreReviewPanel({ exerciseCode }) {
  const { t } = useTranslation();
  const { data: reference, isLoading, error } = useApiQuery(
    () => contentManagerApi.getDemoReference(exerciseCode),
    { enabled: Boolean(exerciseCode), deps: [exerciseCode] },
  );

  const hasReference = Boolean(reference?.hasReference);
  const reps = Array.isArray(reference?.reps) ? reference.reps : [];
  // Gộp theo rep để CM thấy mỗi rep có những khớp nào.
  const repIndices = [...new Set(reps.map((rep) => rep.repIndex))].sort((a, b) => a - b);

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
              {t("contentManager.detail.demoReview.title")}
            </Typography>
            <Typography variant="caption" sx={{ color: CM.textMuted }}>
              {t("contentManager.detail.demoReview.caption")}
            </Typography>
          </Box>
          {hasReference ? (
            <Chip
              size="small"
              color="success"
              icon={<CheckCircleRoundedIcon />}
              label={t("contentManager.detail.demoReview.ready")}
            />
          ) : (
            <Chip size="small" variant="outlined" label={t("contentManager.detail.demoReview.missing")} />
          )}
        </Stack>

        {isLoading && (
          <Box sx={{ py: 4, display: "grid", placeItems: "center" }}>
            <CircularProgress size={22} />
          </Box>
        )}

        {!isLoading && error && <Alert severity="error">{error.message}</Alert>}

        {!isLoading && !error && (
          <>
            <Alert severity={hasReference ? "success" : "warning"} sx={{ mb: 2 }}>
              {hasReference
                ? t("contentManager.detail.demoReview.readyHint", { reps: repIndices.length })
                : t("contentManager.detail.demoReview.missingHint")}
            </Alert>

            {hasReference && (
              <Stack direction="row" spacing={3} sx={{ mb: 2 }} flexWrap="wrap">
                <Box>
                  <Typography variant="caption" sx={{ color: CM.textDim }}>
                    {t("contentManager.detail.demoReview.demoScore")}
                  </Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ color: "#fff" }}>
                    {reference?.demoScore ?? "—"}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: CM.textDim }}>
                    {t("contentManager.detail.demoReview.repCount")}
                  </Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ color: "#fff" }}>
                    {reference?.repCount ?? repIndices.length}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: CM.textDim }}>
                    {t("contentManager.detail.demoReview.frameCount")}
                  </Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ color: "#fff" }}>
                    {Array.isArray(reference?.frames) ? reference.frames.length : 0}
                  </Typography>
                </Box>
              </Stack>
            )}

            {reps.length > 0 && (
              <Box sx={{ border: `1px solid ${CM.border}`, borderRadius: 1.5, overflow: "hidden" }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>{t("contentManager.detail.demoReview.colRep")}</TableCell>
                      <TableCell>{t("contentManager.detail.demoReview.colJoint")}</TableCell>
                      <TableCell align="right">{t("contentManager.detail.demoReview.colTop")}</TableCell>
                      <TableCell align="right">{t("contentManager.detail.demoReview.colBottom")}</TableCell>
                      <TableCell align="right">{t("contentManager.detail.demoReview.colRom")}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {reps.map((rep, index) => {
                      const rom = rep.topAngle != null && rep.bottomAngle != null
                        ? Math.abs(Number(rep.topAngle) - Number(rep.bottomAngle)).toFixed(1)
                        : "—";
                      return (
                        <TableRow key={`${rep.repIndex}-${rep.joint}-${index}`}>
                          <TableCell>{Number(rep.repIndex) + 1}</TableCell>
                          <TableCell>{rep.joint}</TableCell>
                          <TableCell align="right">{rep.topAngle ?? "—"}</TableCell>
                          <TableCell align="right">{rep.bottomAngle ?? "—"}</TableCell>
                          <TableCell align="right">{rom}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Box>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
