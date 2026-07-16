import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Minimal config — only @vitejs/plugin-react, which is genuinely required
// (not stylistic) for reliable JSX-runtime handling and Fast Refresh with
// React 19. No aliases, no extra plugins.
export default defineConfig({
  plugins: [react()],
});
