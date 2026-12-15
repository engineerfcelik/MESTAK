import { defineConfig } from 'vitest/config';

// Testler yalnızca saf mantığı çalıştırır; React ve Tailwind eklentilerine gerek yok.
export default defineConfig({
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
