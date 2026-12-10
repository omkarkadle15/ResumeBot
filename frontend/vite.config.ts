import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// In dev, the Vite server (5173) proxies API calls to FastAPI (8000).
const api = "http://localhost:8000";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: Object.fromEntries(
      ["/ask", "/roast", "/upload", "/health", "/chunks", "/ingest"].map((p) => [p, api]),
    ),
  },
});
