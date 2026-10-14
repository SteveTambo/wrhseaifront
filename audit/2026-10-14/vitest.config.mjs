import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  test: {
    include: ["audit/2026-10-14/*.test.jsx"],
    environment: "jsdom",
    setupFiles: ["./src/test/setup.js"],
    maxWorkers: 1,
    testTimeout: 30000,
  },
});
