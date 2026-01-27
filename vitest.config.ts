import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react-swc'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['**/*.test.{ts,tsx}'],
    // Disable file parallelism to prevent test isolation issues with shared SQLite database
    fileParallelism: false,
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'tests/',
        'src/components/ui/dropdown-menu.tsx',  // UI primitives - Radix wrappers
        'src/components/ui/sonner.tsx',          // Toast library wrapper
        'src/components/ui/slider.tsx',          // UI primitive
        'src/components/ui/progress.tsx',        // UI primitive
        'src/components/ui/switch.tsx',          // UI primitive
        'server/db/schema.ts',                   // Just type definitions
        'server/db/index.ts',                    // DB initialization and migrations
        'server/routes/stt.ts',                  // External process calls (whisper)
        'server/utils/jwt.ts',                   // Startup validation with process.exit
        'server/ws/chatProxy.ts',                // WebSocket proxy with process signal handlers
      ],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
