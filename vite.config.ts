import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1" },
  build: { copyPublicDir:false,outDir: process.env.STUDIO_CANDIDATE==='1'?"dist/candidate/editor":"dist/editor", emptyOutDir: true },
});
