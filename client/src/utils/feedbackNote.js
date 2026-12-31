import { FEEDBACK_STATUS } from "../api/feedback";

/**
 * Ghi chú xử lý mà Member được phép thấy trên đơn góp ý của chính mình.
 *
 * - Đơn do Content Manager tự giải quyết trực tiếp: hiển thị note của CM.
 * - Đơn đã được CM chuyển tiếp lên Admin (escalated): chỉ hiển thị
 *   Administrator note — note nội bộ CM gửi lên Admin lúc chuyển tiếp
 *   (cmResolutionNote) tuyệt đối không lộ ra màn Member.
 * - Đơn chưa đóng (PENDING / IN_REVIEW / ESCALATED): không hiển thị note.
 *
 * Backend (/v1/library/feedback) đã lọc sẵn trường cmResolutionNote cho
 * đơn escalated; helper này là lớp phòng vệ thứ hai phía frontend.
 *
 * @param {object} item FeedbackResponse từ API Member
 * @returns {{titleKey: string, text: string} | null}
 */
export function getMemberFeedbackNote(item) {
  if (!item) return null;
  const closed =
    item.status === FEEDBACK_STATUS.RESOLVED ||
    item.status === FEEDBACK_STATUS.REJECTED;
  if (!closed) return null;

  const escalated =
    Boolean(item.escalatedAt) ||
    item.status === FEEDBACK_STATUS.ESCALATED ||
    Boolean(item.adminResolutionNote);

  if (escalated) {
    if (item.adminResolutionNote) {
      return { titleKey: "member.feedback.adminNoteTitle", text: item.adminResolutionNote };
    }
    if (item.resolutionNote) {
      return { titleKey: "member.feedback.resolutionTitle", text: item.resolutionNote };
    }
    return null;
  }

  if (item.cmResolutionNote) {
    return { titleKey: "member.feedback.cmNoteTitle", text: item.cmResolutionNote };
  }
  if (item.resolutionNote) {
    return { titleKey: "member.feedback.resolutionTitle", text: item.resolutionNote };
  }
  return null;
}
