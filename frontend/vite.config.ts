import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiProxyTarget = process.env.VITE_API_PROXY_TARGET || 'http://localhost:8080';
const authProxyTarget = process.env.VITE_AUTH_PROXY_TARGET || 'http://localhost:8081';
const roomProxyTarget = process.env.VITE_ROOM_PROXY_TARGET || 'http://127.0.0.1:8083';
const userProxyTarget = process.env.VITE_USER_PROXY_TARGET || 'http://127.0.0.1:8082';
const socialProxyTarget = process.env.VITE_SOCIAL_PROXY_TARGET || 'http://127.0.0.1:8085';
const realtimeProxyTarget = process.env.VITE_REALTIME_PROXY_TARGET || 'http://127.0.0.1:4000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api/v1/auth': {
        target: authProxyTarget,
        changeOrigin: true,
      },
      '/api/v1/rooms': {
        target: roomProxyTarget,
        changeOrigin: true,
      },
      '/api/v1/users': {
        target: userProxyTarget,
        changeOrigin: true,
      },
      '/api/v1/friends': {
        target: socialProxyTarget,
        changeOrigin: true,
      },
      '/api': {
        target: apiProxyTarget,
        changeOrigin: true,
      },
      '/realtime': {
        target: realtimeProxyTarget,
        changeOrigin: true,
        ws: true,
        rewrite: path => path.replace(/^\/realtime/, ''),
      }
    }
  }
});
