import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Listen on every network address (0.0.0.0) so other machines on the LAN / Tailscale
// can open the app, and pass API calls and photos through to the backend — browsers
// then only talk to this one address (set VITE_API_URL=/api in .env.local).
const backend = 'http://localhost:8000'
const proxy = { '/api': backend, '/uploads': backend }

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', port: 5173, open: false, proxy },
  preview: { host: '0.0.0.0', port: 5173, proxy },
})
