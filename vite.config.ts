import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import path from 'path'
import fs from 'fs'

// Check if certs exist for HTTPS
const certsPath = path.resolve(__dirname, './certs')
const httpsConfig = fs.existsSync(path.join(certsPath, 'key.pem')) && fs.existsSync(path.join(certsPath, 'cert.pem'))
  ? {
      key: fs.readFileSync(path.join(certsPath, 'key.pem')),
      cert: fs.readFileSync(path.join(certsPath, 'cert.pem')),
    }
  : undefined

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    host: '0.0.0.0',
    https: httpsConfig,
    // Restrict allowed hosts to local development by default.
    allowedHosts: ['localhost'],
    proxy: {
      '/api': {
        target: 'http://localhost:3847',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:3847',
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
