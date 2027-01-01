import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "/chinese/",
  build: {
    rollupOptions: {
      output: {
        // Files of their own, so an update that leaves them alone doesn't download them again.
        manualChunks(id) {
          if (id.endsWith("/data/vocab.json")) return "vocab";
          if (id.endsWith("/data/stories.index.json")) return "stories-index";
          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return "react";
        },
      },
    },
  },
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"],
    testTimeout: 20_000, // a few read all sentences, slow on a busy machine
  },
});
