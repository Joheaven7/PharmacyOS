import { defineConfig } from 'vitest/config';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'backend/tests/**/*.test.ts'],
    environment: 'node',
    globals: true,
    testTimeout: 15000,
    fileParallelism: false,
  },
});
