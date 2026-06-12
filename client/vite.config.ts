import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@shared': path.resolve(__dirname, '../shared'),
        },
    },
    server: {
        host: true, // 监听 0.0.0.0，方便同一 WiFi 下手机访问
        port: 5173,
        fs: { allow: ['..'] }, // 允许导入 client 之外的 shared 目录
        proxy: {
            // 把 socket.io 请求转发到后端，手机只需访问 5173 一个端口
            '/socket.io': { target: 'http://localhost:3001', ws: true },
            '/api': { target: 'http://localhost:3001' },
        },
    },
});
