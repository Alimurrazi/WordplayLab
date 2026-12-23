import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  plugins: [react()],
  json: { namedExports: false, stringify: true },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
});
