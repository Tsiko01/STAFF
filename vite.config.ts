import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Long-lived vendor chunks so app updates don't invalidate them.
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\/](react|react-dom|react-router|scheduler)[\/]/ },
            { name: 'vendor-supabase', test: /node_modules[\/]@supabase[\/]/ },
            { name: 'vendor-ui', test: /node_modules[\/](radix-ui|@radix-ui|lucide-react|sonner|@tanstack)[\/]/ },
          ],
        },
      },
    },
  },
})
