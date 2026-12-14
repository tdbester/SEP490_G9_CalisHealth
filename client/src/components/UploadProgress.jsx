import { Box, LinearProgress, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { CM } from "../theme-content";

/**
 * Thanh tiến độ nhỏ hiển thị % đã tải lên của ảnh/video.
 *
 * <p>Dùng `LinearProgress` determinate của MUI để chỉ cần một dòng chữ nhỏ
 * dưới ô upload, không chiếm chỗ của form.</p>
 *
 * <p>Lưu ý: % là tiến độ trình duyệt -> server của cả request multipart
 * (ảnh + video đi chung một request). Khi đạt 100%, server vẫn còn đang đẩy
 * file lên kho lưu trữ cloud nên nút lưu tiếp tục ở trạng thái "Saving…".</p>
 *
 * @param {object} props
 * @param {number|null} props.value - 0-100, null/undefined = ẩn thanh.
 */
export default function UploadProgress({ value }) {
  const { t } = useTranslation();
  if (value == null) return null;
  // `null` total (một số trình duyệt không báo dung lượng) -> vẫn hiện 0%.
  const percent = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <Box sx={{ mt: 1.25 }} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <LinearProgress
        variant="determinate"
        value={percent}
        sx={{
          height: 6,
          borderRadius: 3,
          bgcolor: "rgba(139,92,246,0.15)",
          "& .MuiLinearProgress-bar": {
            borderRadius: 3,
            background: `linear-gradient(90deg, ${CM.violetBright}, #a78bfa)`,
          },
        }}
      />
      <Typography variant="caption" sx={{ color: CM.textMuted, display: "block", mt: 0.5 }}>
        {t("contentManager.form.uploadProgress", { percent })}
      </Typography>
    </Box>
  );
}
