import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Standalone GitHub Pages build into dist/. CI publishes it to the gh-pages branch.
// PR previews set VITE_BASE to /places-tracker/pr-preview/pr-<n>/.
export default defineConfig({
  root: import.meta.dirname,
  base: process.env.VITE_BASE || "/places-tracker/",
  plugins: [react(), tailwindcss()],
  server: { port: 3115 },
  build: { outDir: "../dist", emptyOutDir: true },
});
