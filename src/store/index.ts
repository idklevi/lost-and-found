import type { FirebaseOptions } from 'firebase/app';
import { createDemoStore } from './demo';
import type { Store } from './store';

async function findConfig(): Promise<FirebaseOptions | null> {
  const env = import.meta.env;
  if (env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID) {
    return {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    };
  }
  if (env.DEV) return null;
  // Firebase Hosting serves the project's own config here, so none has to be committed.
  const res = await fetch('/__/firebase/init.json');
  if (!res.headers.get('content-type')?.includes('json')) return null; // Not on Firebase Hosting.
  if (!res.ok) throw new Error(`Firebase config request failed (${res.status})`);
  return res.json();
}

/** Demo mode is always labelled in the UI, so a broken setup can never pass for a working one. */
export async function openStore(): Promise<Store> {
  if (new URLSearchParams(location.search).has('demo') || sessionStorage.getItem('demo')) {
    sessionStorage.setItem('demo', '1');
    return createDemoStore();
  }
  const config = await findConfig();
  if (!config) return createDemoStore();
  const { createFirebaseStore } = await import('./firebase');
  return createFirebaseStore(config);
}

export function leaveDemo() {
  sessionStorage.removeItem('demo');
  location.href = '/';
}
