import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    hmr: { clientPort: 80, protocol: "ws" },
    watch: {
      usePolling: true,
      interval: 300,
      ignored: ["node_modules"],
    },
  },
});
