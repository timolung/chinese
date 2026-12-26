import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "/chinese/",
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"],
    testTimeout: 20_000, // a few read all sentences, slow on a busy machine
  },
});
