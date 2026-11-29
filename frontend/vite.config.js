import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Allow the dev server to be reached from other devices on the LAN
    // (useful for showing the demo from a phone during the hackathon).
    host: true,
  },
  preview: {
    port: 4173,
    host: true,
  },
});
