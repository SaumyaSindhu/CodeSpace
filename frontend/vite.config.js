import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwind()],
    server: {
      proxy: {
        "/api": {
          target: env.VITE_API_TARGET || "http://localhost",
          changeOrigin: true,
          ws: true,
        },
      },
    },
  };
});
