import { defineConfig } from "vite";
export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    proxy: Object.fromEntries(
      ["/api", "/docs", "/redoc", "/openapi.json"].map((path) => [
        path,
        "http://127.0.0.1:8000",
      ]),
    ),
  },
  esbuild: { jsx: "automatic" },
  build: {
    rollupOptions: { output: { manualChunks: { charts: ["recharts"] } } },
  },
});
