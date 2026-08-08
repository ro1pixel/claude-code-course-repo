import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { inboxDashboardPlugin } from "./vite-plugin-inbox";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), inboxDashboardPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
  },
});
