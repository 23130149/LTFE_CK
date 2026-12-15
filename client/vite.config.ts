import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiPort = Number(process.env.FAKE_API_PORT) || 4000

export default defineConfig({
    plugins: [react()],
    server: { proxy: { '/api': `http://127.0.0.1:${apiPort}` } },
})
