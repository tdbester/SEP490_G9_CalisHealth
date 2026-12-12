import { useMemo } from "react";

/**
 * Lớp phủ tối + "spotlight" khoét đúng phần tử đang hướng dẫn.
 *
 * Cách làm: 4 khung tối phủ bốn phía quanh vùng sáng (trên / dưới / trái / phải)
 * thay vì dùng SVG mask hay clip-path. Cách này:
 *   - chạy được trên mọi trình duyệt, không lo lỗi clip-path
 *   - vẫn chặn được click ra ngoài vùng sáng (mỗi khung là một lớp chặn)
 *   - không cần thêm thư viện
 *
 * @param {{ rect: {top:number,left:number,width:number,height:number}|null, onBackdropClick: Function }} props
 */
export default function GuideOverlay({ rect, onBackdropClick }) {
  // Màn hình không có target (bước chỉ có nội dung) thì phủ tối toàn bộ.
  const pieces = useMemo(() => {
    if (!rect) return null;
    const top = Math.max(rect.top, 0);
    const left = Math.max(rect.left, 0);
    const right = Math.max(rect.left + rect.width, 0);
    const bottom = Math.max(rect.top + rect.height, 0);

    return [
      // Phía trên
      { key: "top", style: { top: 0, left: 0, right: 0, height: top } },
      // Phía dưới
      { key: "bottom", style: { top: bottom, left: 0, right: 0, bottom: 0 } },
      // Bên trái (chỉ phần ngang với target)
      { key: "left", style: { top, left: 0, width: left, height: rect.height } },
      // Bên phải
      { key: "right", style: { top, left: right, right: 0, height: rect.height } },
    ];
  }, [rect]);

  return (
    <>
      {pieces ? (
        pieces.map((piece) => (
          <div
            key={piece.key}
            className="guide-scrim"
            style={{ position: "fixed", ...piece.style }}
            onClick={onBackdropClick}
            aria-hidden="true"
          />
        ))
      ) : (
        <div
          className="guide-scrim guide-scrim--full"
          onClick={onBackdropClick}
          aria-hidden="true"
        />
      )}

      {/* Viền sáng quanh target — không chặn click để member vẫn bấm được vào đó. */}
      {rect && (
        <div
          className="guide-spotlight"
          style={{
            position: "fixed",
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
          aria-hidden="true"
        />
      )}
    </>
  );
}
