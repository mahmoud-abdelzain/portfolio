import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // The 3D WebGL stage (Three.js) is already lazy-loaded only on capable devices.
    chunkSizeWarningLimit: 650,
  },
});
