import { useContext } from "react";
import GuideContext from "./GuideProvider";

/** Truy cập trạng thái hướng dẫn hiện tại. Chỉ dùng bên trong `GuideProvider`. */
export default function useGuide() {
  const context = useContext(GuideContext);
  if (!context) {
    throw new Error("useGuide phải nằm trong <GuideProvider>.");
  }
  return context;
}
