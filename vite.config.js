import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  server: {
    host: true,
    port: 5173,
    allowedHosts: true
  },
  preview: {
    host: true,
    port: 5173,
    allowedHosts: true
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-icons': ['lucide-react']
        }
      }
    }
  },
  plugins: [
    react(),
    {
      name: 'csp-estricta-produccion',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace("style-src 'self' 'unsafe-inline';", "style-src 'self';");
      }
    }
  ]
});
