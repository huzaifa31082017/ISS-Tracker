import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Standard Vite + React setup. Vite is the modern replacement for
// create-react-app: instant dev server startup, fast hot-reload, because it
// serves your source as native ES modules instead of bundling everything
// up front.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
