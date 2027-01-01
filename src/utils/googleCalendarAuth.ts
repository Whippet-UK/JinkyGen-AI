import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import defaultFirebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/drive.readonly',
] as const;

export const GOOGLE_WORKSPACE_SCOPES = GOOGLE_CALENDAR_SCOPES;

const envFirebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const hasEnvFirebaseConfig = Boolean(
  envFirebaseConfig.apiKey &&
  envFirebaseConfig.authDomain &&
  envFirebaseConfig.projectId &&
  envFirebaseConfig.appId
);

const firebaseConfig = hasEnvFirebaseConfig ? envFirebaseConfig : defaultFirebaseConfig;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

function createGoogleWorkspaceProvider(forceConsent: boolean): GoogleAuthProvider {
  const workspaceProvider = new GoogleAuthProvider();
  for (const scope of GOOGLE_WORKSPACE_SCOPES) {
    workspaceProvider.addScope(scope);
  }
  workspaceProvider.setCustomParameters({
    include_granted_scopes: 'true',
    prompt: forceConsent ? 'select_account consent' : 'consent',
  });
  return workspaceProvider;
}

// Keep the access token strictly in memory (never in localStorage or sessionStorage).
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initGoogleCalendarAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInForGoogleCalendar(
  options?: { forceConsent?: boolean },
): Promise<{ user: User; accessToken: string }> {
  isSigningIn = true;
  try {
    const workspaceProvider = createGoogleWorkspaceProvider(Boolean(options?.forceConsent));
    const result = await signInWithPopup(auth, workspaceProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in completed, but no Google Workspace access token was returned.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getGoogleCalendarAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearGoogleCalendarAccessToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogleCalendar(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}
