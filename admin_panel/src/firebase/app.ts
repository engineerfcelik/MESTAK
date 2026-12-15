// Veri katmanı: yalnızca bu klasör Firebase'e dokunur. src/ui ve src/layout buradan içe aktarma yapmaz.
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

const env = import.meta.env;

export const emulatorKullan = env.VITE_USE_EMULATOR !== 'false';
const canliIzinli = env.VITE_ALLOW_LIVE === 'true';

// Güvenlik: canlı projeye bağlanmak için iki ayarın birlikte açık olması gerekir.
if (!emulatorKullan && !canliIzinli) {
  throw new Error(
    'Canlı projeye bağlanmak için VITE_USE_EMULATOR=false ve VITE_ALLOW_LIVE=true birlikte ayarlanmalı.',
  );
}

const yapilandirma = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? 'demo-api-key',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? 'demo-mestak',
  appId: env.VITE_FIREBASE_APP_ID || undefined,
};

// Sıcak yeniden yüklemede aynı örneğe ikinci kez emülatör bağlanmasın.
const baglananlar: Set<string> = ((globalThis as Record<string, unknown>).__mestakEmulator ??=
  new Set<string>()) as Set<string>;

/** Adlı bir Firebase app örneği döndürür; emülatör açıksa Auth ve Firestore'u ona bağlar. */
export function uygulamaOlustur(ad?: string): FirebaseApp {
  const anahtar = ad ?? '[DEFAULT]';
  const app = getApps().some((a) => a.name === anahtar)
    ? getApp(ad)
    : initializeApp(yapilandirma, ad);

  if (emulatorKullan && !baglananlar.has(anahtar)) {
    connectAuthEmulator(getAuth(app), env.VITE_AUTH_EMULATOR_URL ?? 'http://127.0.0.1:9099', {
      disableWarnings: true,
    });
    connectFirestoreEmulator(
      getFirestore(app),
      env.VITE_FIRESTORE_EMULATOR_HOST ?? '127.0.0.1',
      Number(env.VITE_FIRESTORE_EMULATOR_PORT ?? 8080),
    );
    baglananlar.add(anahtar);
  }
  return app;
}

export const anaApp = uygulamaOlustur();
export const auth = getAuth(anaApp);
export const db = getFirestore(anaApp);
