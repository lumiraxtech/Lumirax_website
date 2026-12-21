import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    copyPublicDir:false,
    outDir: process.env.STUDIO_CANDIDATE==='1'?"dist/candidate/site":"dist/site",
    emptyOutDir: true,
    lib: {
      entry: "src/site/standalone.tsx",
      name: "OrbitaSite",
      formats: ["iife"],
      fileName: () => "site.js",
      cssFileName: "site",
    },
  },
});
