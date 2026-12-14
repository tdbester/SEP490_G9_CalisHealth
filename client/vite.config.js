import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    // Dev: /api và /media do backend phục vụ; proxy giúp client dùng chung
    // một origin với deploy (nginx cũng proxy hai path này tới server).
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: true,
      },
      "/media": {
        target: process.env.VITE_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: true,
      },
    },
    // `dist/` là thư mục output của `vite build`. Nếu không ignore, watcher của
    // dev server sẽ theo dõi chính thư mục này và crash với EBUSY khi có tiến
    // trình build chạy song song (Windows khoá file .task/.wasm trong lúc ghi).
    watch: {
      ignored: ['**/dist/**', '**/target/**'],
    },
  },
})
