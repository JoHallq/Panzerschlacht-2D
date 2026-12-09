/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/Panzerschlacht-2D/',
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
