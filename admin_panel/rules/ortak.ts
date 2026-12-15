import { afterAll, beforeAll, beforeEach } from 'vitest';
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { ortamKur, tohumla } from './yardimci';

export let env: RulesTestEnvironment;

/** Her testten önce veri sıfırlanır (testler birbirinin yazdığını görmez). */
export function ortamHazirla(): void {
  beforeAll(async () => {
    env = await ortamKur();
  });
  beforeEach(async () => {
    await tohumla(env);
  });
  afterAll(async () => {
    await env?.cleanup();
  });
}
