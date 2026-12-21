import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative asset paths so the same build runs from any folder: a static host, a PWA install, or
// a published Claude artifact. The bundle is left readable (not minified) on purpose.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    outDir: "dist",
    minify: false,
    cssMinify: false,
    sourcemap: false,
    assetsInlineLimit: 0,
    rollupOptions: { output: { entryFileNames: "assets/app.js", chunkFileNames: "assets/[name].js", assetFileNames: "assets/[name][extname]" } }
  }
});
