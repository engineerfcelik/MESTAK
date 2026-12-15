import { defineConfig } from 'vitest/config';

// Kural testleri yalnızca Firestore emülatörüne bağlanır (npm run test:kurallar). Canlı projeye bağlanmaz.
export default defineConfig({
  test: { environment: 'node', include: ['rules/**/*.kural.test.ts'], testTimeout: 20000, fileParallelism: false },
});
