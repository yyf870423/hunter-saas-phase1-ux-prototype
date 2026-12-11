import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/hunter-saas-phase1-ux-prototype/",
  build: {
    sourcemap: false,
    rollupOptions: {
      // 原型审核页随主原型一起发布到 Pages，供用户在线审批。
      input: {
        main: "index.html",
        enrichmentR34: "docs/design/prototype/v0.11.2/r34/index.html",
      },
      output: {
        manualChunks: {
          markdown: ["react-markdown", "remark-gfm"],
          react: ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  },
});
