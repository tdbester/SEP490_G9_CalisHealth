import { useCallback, useState } from "react";

/**
 * Kéo thả bài tập dùng chung cho màn tạo / chỉnh sửa workout của member.
 *
 * <p>Hỗ trợ hai luồng:</p>
 * <ul>
 *   <li><b>Chèn từ danh sách "đã được duyệt"</b> vào đúng vị trí trong workout
 *       ({@code onInsert(exercise, insertBefore)}).</li>
 *   <li><b>Đổi thứ tự</b> bài đã có trong workout
 *       ({@code onReorder(fromIndex, insertBefore)}).</li>
 * </ul>
 *
 * <p>Hook chỉ giữ trạng thái kéo (đang kéo gì, đang chỉ vào vị trí nào) và trả về
 * các bộ props để gắn vào phần tử; phần hiển thị (placeholder, highlight) do
 * trang tự vẽ nên mỗi màn vẫn giữ được phong cách riêng.</p>
 *
 * <p>Lưu ý: HTML5 Drag and Drop không hoạt động trên cảm ứng, nên các nút mũi tên
 * lên/xuống vẫn phải giữ lại cho mobile và cho thao tác bàn phím.</p>
 */
export default function useExerciseDragDrop({ onInsert, onReorder } = {}) {
  // Đang kéo: { type: "available", exercise } hoặc { type: "workout", index }.
  const [dragging, setDragging] = useState(null);
  // Vị trí sẽ chèn trước (chỉ số trong workout), dùng để vẽ placeholder.
  const [dropIndex, setDropIndex] = useState(null);

  const endDrag = useCallback(() => {
    setDragging(null);
    setDropIndex(null);
  }, []);

  /**
   * Ảnh kéo tuỳ biến: một chip nhỏ hiện tên bài tập, thay cho ảnh chụp cả card
   * mặc định của trình duyệt (trông nặng và lệch vị trí).
   */
  const setDragGhost = (event, label) => {
    const dataTransfer = event.dataTransfer;
    if (!dataTransfer || typeof dataTransfer.setDragImage !== "function" || !label) return;
    const ghost = document.createElement("div");
    ghost.textContent = label;
    Object.assign(ghost.style, {
      position: "fixed",
      top: "-1000px",
      left: "-1000px",
      padding: "8px 14px",
      borderRadius: "10px",
      background: "#643bf6",
      color: "#fff",
      fontSize: "12px",
      fontWeight: "600",
      fontFamily: "inherit",
      whiteSpace: "nowrap",
      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
      pointerEvents: "none",
    });
    document.body.appendChild(ghost);
    dataTransfer.setDragImage(ghost, 14, 18);
    // Trình duyệt chỉ đọc ảnh ngay sau sự kiện dragstart nên xoá ở tick kế tiếp.
    window.setTimeout(() => ghost.remove(), 0);
  };

  /** Tự cuộn khi kéo tới gần mép trên/dưới màn hình. */
  const autoScroll = (event) => {
    const margin = 90;
    const step = 18;
    if (event.clientY < margin) window.scrollBy(0, -step);
    else if (event.clientY > window.innerHeight - margin) window.scrollBy(0, step);
  };

  const startAvailableDrag = (event, exercise) => {
    setDragging({ type: "available", exercise });
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "copy";
      // Dữ liệu text/plain cũng giúp Firefox luôn bắt đầu được thao tác kéo.
      event.dataTransfer.setData("text/plain", String(exercise.id ?? exercise.name ?? ""));
    }
    setDragGhost(event, exercise.name || exercise.title || "");
  };

  const startWorkoutDrag = (event, index) => {
    setDragging({ type: "workout", index });
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(index));
    }
  };

  const handleDragOver = (event, insertBefore) => {
    if (!dragging) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = dragging.type === "available" ? "copy" : "move";
    }
    setDropIndex(insertBefore);
    autoScroll(event);
  };

  const handleDrop = (event, insertBefore) => {
    event.preventDefault();
    event.stopPropagation();
    if (!dragging) return;
    if (dragging.type === "available") {
      onInsert?.(dragging.exercise, insertBefore);
    } else {
      onReorder?.(dragging.index, insertBefore);
    }
    endDrag();
  };

  /** Props cho một bài trong danh sách "đã được duyệt". */
  const availableItemProps = (exercise) => ({
    draggable: true,
    onDragStart: (event) => startAvailableDrag(event, exercise),
    onDragEnd: endDrag,
  });

  /**
   * Props cho tay nắm của một bài đã có trong workout.
   *
   * <p>Chỉ tay nắm là nguồn kéo (không phải cả card) để kéo không cướp thao tác
   * chọn chữ / nhập số trong các ô input bên trong bài.</p>
   */
  const workoutDragHandleProps = (index) => ({
    draggable: true,
    onDragStart: (event) => startWorkoutDrag(event, index),
    onDragEnd: endDrag,
  });

    /** Vùng thả phủ lên cả bài: thả vào bài = chèn trước bài đó. */
  const workoutItemDropProps = (index) => ({
    onDragOver: (event) => handleDragOver(event, index),
    onDrop: (event) => handleDrop(event, index),
  });

  /** Props cho vùng đệm giữa hai bài: thả vào đây = chèn trước bài thứ `insertBefore`. */
  const dropZoneProps = (insertBefore) => ({
    onDragOver: (event) => handleDragOver(event, insertBefore),
    onDrop: (event) => handleDrop(event, insertBefore),
  });

  /** Bài đang được kéo khỏi workout (để làm mờ chính nó). */
  const isDraggingWorkoutIndex = (index) =>
    dragging?.type === "workout" && dragging.index === index;

  /** Đang kéo qua vị trí chèn này (để bật placeholder). */
  const isDropTarget = (insertBefore) =>
    Boolean(dragging) && dropIndex === insertBefore;

  return {
    dragging,
    isDragging: Boolean(dragging),
    endDrag,
    availableItemProps,
    workoutDragHandleProps,
    workoutItemDropProps,
    dropZoneProps,
    isDraggingWorkoutIndex,
    isDropTarget,
  };
}
