import { useEffect, useState } from "react";
import useGuide from "../../guide/useGuide";

const NAV_GUIDE_PREFIXES = ["nav-admin-", "nav-cm-"];

/**
 * Trên mobile (≤900px) sidebar là drawer ẩn. Khi tour hướng dẫn chuyển tới một
 * bước nằm trong menu, tự mở drawer để spotlight không chiếu vào phần tử đang
 * bị translateX(-100%). Đóng lại ngay khi tour kết thúc hoặc sang bước ngoài menu.
 */
export default function useTourDrawer() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { tourId, step } = useGuide();

  useEffect(() => {
    const isNavStep = Boolean(tourId && step && NAV_GUIDE_PREFIXES.some((p) => step.target?.startsWith(p)));
    setMenuOpen(isNavStep);
  }, [tourId, step]);

  return [menuOpen, setMenuOpen];
}
