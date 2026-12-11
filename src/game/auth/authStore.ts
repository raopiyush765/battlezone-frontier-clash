import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { create } from "zustand";

import { useMultiplayer } from "../multiplayer/multiplayerStore";
import { isValidUsername, sanitizeUsername } from "../multiplayer/protocol";
import { disconnectMultiplayer, identifyPlayer } from "../multiplayer/socketClient";
import { useGame } from "../store";
import { auth, isFirebaseConfigured } from "./firebase";
import {
  deletePlayerProfileDocs,
  loadOrCreatePlayerProfile,
  recordMatchResultInProfile,
  sanitizePhotoUrl,
  saveProfileUpdates,
  type PlayerProfileData,
} from "./profileService";

const LOCAL_GUEST_KEY = "battlezone-local-guest-profile";

function getFirebaseErrorCode(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = err.code;
    if (typeof code === "string") return code;
  }
  return "";
}

function mapAuthError(err: unknown): string {
  const code = getFirebaseErrorCode(err);
  switch (code) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Invalid email or password. Double-check your credentials or reset your password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Sign in instead.";
    case "auth/weak-password":
      return "Password is too weak. Use at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many login attempts. Please wait a moment and try again.";
    case "auth/popup-closed-by-user":
      return "Sign-in window was closed before completing login.";
    case "auth/popup-blocked":
      return "Popup blocked by browser. Allow popups for this site and try again.";
    case "auth/operation-not-allowed":
    case "auth/admin-restricted-operation":
      return "This sign-in provider is not enabled yet in Firebase Console (Authentication → Sign-in method). Use Continue with Google or enable Email/Password & Anonymous providers in Firebase Console.";
    case "auth/credential-already-in-use":
      return "That account is already linked to another player. Sign out of Guest mode and sign in directly.";
    case "auth/requires-recent-login":
      return "For security, please sign out and sign back in before deleting your account.";
    case "auth/network-request-failed":
      return "Network error contacting Firebase. Check your internet connection.";
    default:
      return err instanceof Error ? err.message : "Authentication failed. Please try again.";
  }
}

function readProp(obj: object, key: string): unknown {
  return Reflect.get(obj, key);
}

function loadLocalGuest(): PlayerProfileData | null {
  try {
    const raw = localStorage.getItem(LOCAL_GUEST_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const uid = readProp(parsed, "uid");
    const username = readProp(parsed, "username");
    if (typeof uid !== "string" || typeof username !== "string") return null;
    const photoURL = readProp(parsed, "photoURL");
    const level = readProp(parsed, "level");
    const xp = readProp(parsed, "xp");
    const totalMatches = readProp(parsed, "totalMatches");
    const wins = readProp(parsed, "wins");
    const eliminations = readProp(parsed, "eliminations");
    const createdAtIso = readProp(parsed, "createdAtIso");
    return {
      uid,
      username,
      email: "",
      photoURL: typeof photoURL === "string" ? photoURL : "",
      level: typeof level === "number" ? level : 1,
      xp: typeof xp === "number" ? xp : 0,
      totalMatches: typeof totalMatches === "number" ? totalMatches : 0,
      wins: typeof wins === "number" ? wins : 0,
      eliminations: typeof eliminations === "number" ? eliminations : 0,
      isGuest: true,
      provider: "guest",
      emailVerified: false,
      createdAtIso: typeof createdAtIso === "string" ? createdAtIso : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function saveLocalGuest(profile: PlayerProfileData | null) {
  try {
    if (!profile) localStorage.removeItem(LOCAL_GUEST_KEY);
    else localStorage.setItem(LOCAL_GUEST_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in restricted frames.
  }
}

type AuthStoreState = {
  authReady: boolean;
  configured: boolean;
  profile: PlayerProfileData | null;
  loading: boolean;
  error: string | null;
  notice: string | null;
  accountSettingsOpen: boolean;

  setAccountSettingsOpen: (open: boolean) => void;
  clearMessages: () => void;
  loginWithGoogle: () => Promise<boolean>;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  signupWithEmail: (username: string, email: string, password: string) => Promise<boolean>;
  continueAsGuest: () => Promise<boolean>;
  upgradeGuestWithGoogle: () => Promise<boolean>;
  upgradeGuestWithEmail: (username: string, email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  resendVerification: () => Promise<boolean>;
  updateAccountProfile: (username: string, photoURL: string) => Promise<boolean>;
  recordMatchStats: (result: { won: boolean; eliminations: number; xpEarned: number }) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<boolean>;
};

let pendingSignupUsername: string | null = null;
let listenerStarted = false;

function syncProfileToGame(profile: PlayerProfileData | null) {
  if (!profile) return;
  const mp = useMultiplayer.getState();
  mp.setUsername(profile.username);
  if (mp.connectionStatus === "connected") {
    void identifyPlayer(profile.username);
  }
}

export async function getFirebaseIdToken(): Promise<string | null> {
  if (!auth?.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export const useAuth = create<AuthStoreState>()((set, get) => ({
  authReady: !isFirebaseConfigured,
  configured: isFirebaseConfigured,
  profile: null,
  loading: false,
  error: null,
  notice: null,
  accountSettingsOpen: false,

  setAccountSettingsOpen: (accountSettingsOpen) => set({ accountSettingsOpen, error: null, notice: null }),
  clearMessages: () => set({ error: null, notice: null }),

  loginWithGoogle: async () => {
    if (!auth) {
      set({ error: "Firebase is not configured yet. Follow the Firebase setup instructions to connect your project." });
      return false;
    }
    set({ loading: true, error: null, notice: null });
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const cred = await signInWithPopup(auth, provider);
      saveLocalGuest(null);
      const profile = await loadOrCreatePlayerProfile(cred.user);
      syncProfileToGame(profile);
      set({ profile, loading: false, error: null });
      useGame.getState().setScreen("lobby");
      return true;
    } catch (err) {
      set({ loading: false, error: mapAuthError(err) });
      return false;
    }
  },

  loginWithEmail: async (email, password) => {
    if (!auth) {
      set({ error: "Firebase is not configured yet." });
      return false;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      set({ error: "Please enter a valid email address." });
      return false;
    }
    if (password.length < 6) {
      set({ error: "Password must be at least 6 characters." });
      return false;
    }
    set({ loading: true, error: null, notice: null });
    try {
      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      saveLocalGuest(null);
      const profile = await loadOrCreatePlayerProfile(cred.user);
      syncProfileToGame(profile);
      set({ profile, loading: false, error: null });
      useGame.getState().setScreen("lobby");
      return true;
    } catch (err) {
      set({ loading: false, error: mapAuthError(err) });
      return false;
    }
  },

  signupWithEmail: async (username, email, password) => {
    if (!auth) {
      set({ error: "Firebase is not configured yet." });
      return false;
    }
    const cleanName = sanitizeUsername(username);
    if (!isValidUsername(cleanName)) {
      set({ error: "Username must be 3-16 letters, numbers, _ or -." });
      return false;
    }
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      set({ error: "Please enter a valid email address." });
      return false;
    }
    if (password.length < 6) {
      set({ error: "Password must be at least 6 characters." });
      return false;
    }

    set({ loading: true, error: null, notice: null });
    pendingSignupUsername = cleanName;
    try {
      const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-blocking if email rate limit reached.
      }
      saveLocalGuest(null);
      const profile = await loadOrCreatePlayerProfile(cred.user, cleanName);
      pendingSignupUsername = null;
      syncProfileToGame(profile);
      set({
        profile,
        loading: false,
        error: null,
        notice: "Account created! A verification email has been sent to your inbox.",
      });
      useGame.getState().setScreen("lobby");
      return true;
    } catch (err) {
      pendingSignupUsername = null;
      set({ loading: false, error: mapAuthError(err) });
      return false;
    }
  },

  continueAsGuest: async () => {
    set({ loading: true, error: null, notice: null });
    if (auth) {
      try {
        const cred = await signInAnonymously(auth);
        saveLocalGuest(null);
        const profile = await loadOrCreatePlayerProfile(cred.user);
        syncProfileToGame(profile);
        set({ profile, loading: false, error: null });
        useGame.getState().setScreen("lobby");
        return true;
      } catch (err) {
        const code = getFirebaseErrorCode(err);
        if (code !== "auth/operation-not-allowed" && code !== "auth/admin-restricted-operation") {
          set({ loading: false, error: mapAuthError(err) });
          return false;
        }
        // Fallback unique Guest ID if Anonymous Auth isn't toggled on yet in Firebase Console
      }
    }

    const existing = loadLocalGuest();
    const guestId = existing?.uid ?? `local-guest-${Math.random().toString(36).slice(2, 10)}`;
    const suffix = guestId.slice(-4).toUpperCase();
    const profile: PlayerProfileData = existing ?? {
      uid: guestId,
      username: `Guest_${suffix}`,
      email: "",
      photoURL: "",
      level: 1,
      xp: 0,
      totalMatches: 0,
      wins: 0,
      eliminations: 0,
      isGuest: true,
      provider: "guest",
      emailVerified: false,
      createdAtIso: new Date().toISOString(),
    };
    saveLocalGuest(profile);
    syncProfileToGame(profile);
    set({
      profile,
      loading: false,
      error: null,
      notice: "Signed in as Guest. Upgrade to Google or Email anytime in Account Settings to save progress to the cloud.",
    });
    useGame.getState().setScreen("lobby");
    return true;
  },

  upgradeGuestWithGoogle: async () => {
    if (!auth) return false;
    set({ loading: true, error: null, notice: null });
    try {
      const provider = new GoogleAuthProvider();
      let user: User;
      if (auth.currentUser && auth.currentUser.isAnonymous) {
        const linked = await linkWithPopup(auth.currentUser, provider);
        user = linked.user;
      } else {
        const cred = await signInWithPopup(auth, provider);
        user = cred.user;
      }
      saveLocalGuest(null);
      const prevName = get().profile?.username;
      const profile = await loadOrCreatePlayerProfile(user, prevName);
      if (profile.isGuest) {
        await saveProfileUpdates(user.uid, {
          username: profile.username,
          photoURL: profile.photoURL,
          isGuest: false,
        });
      }
      const nextProfile: PlayerProfileData = { ...profile, isGuest: false, provider: "google" };
      syncProfileToGame(nextProfile);
      set({
        profile: nextProfile,
        loading: false,
        notice: "Guest account upgraded to Google! Your profile is now saved permanently.",
      });
      return true;
    } catch (err) {
      set({ loading: false, error: mapAuthError(err) });
      return false;
    }
  },

  upgradeGuestWithEmail: async (username, email, password) => {
    if (!auth) return false;
    const cleanName = sanitizeUsername(username);
    if (!isValidUsername(cleanName)) {
      set({ error: "Username must be 3-16 letters, numbers, _ or -." });
      return false;
    }
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      set({ error: "Please enter a valid email address." });
      return false;
    }
    if (password.length < 6) {
      set({ error: "Password must be at least 6 characters." });
      return false;
    }

    set({ loading: true, error: null, notice: null });
    try {
      let user: User;
      if (auth.currentUser && auth.currentUser.isAnonymous) {
        const credential = EmailAuthProvider.credential(trimmedEmail, password);
        const linked = await linkWithCredential(auth.currentUser, credential);
        user = linked.user;
      } else {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        user = cred.user;
      }
      await updateProfile(user, { displayName: cleanName });
      try {
        await sendEmailVerification(user);
      } catch {
        // Ignore verification throttle
      }
      saveLocalGuest(null);
      const profile = await loadOrCreatePlayerProfile(user, cleanName);
      await saveProfileUpdates(user.uid, {
        username: cleanName,
        photoURL: profile.photoURL,
        isGuest: false,
      });
      const nextProfile: PlayerProfileData = {
        ...profile,
        username: cleanName,
        email: trimmedEmail,
        isGuest: false,
        provider: "password",
      };
      syncProfileToGame(nextProfile);
      set({
        profile: nextProfile,
        loading: false,
        notice: "Guest account upgraded! Verification email sent.",
      });
      return true;
    } catch (err) {
      set({ loading: false, error: mapAuthError(err) });
      return false;
    }
  },

  sendPasswordReset: async (email) => {
    if (!auth) {
      set({ error: "Firebase is not configured yet." });
      return false;
    }
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      set({ error: "Enter a valid email address to receive a password reset link." });
      return false;
    }
    set({ loading: true, error: null, notice: null });
    try {
      await sendPasswordResetEmail(auth, trimmed);
      set({ loading: false, notice: `Password reset email sent to ${trimmed}. Check your inbox.` });
      return true;
    } catch (err) {
      set({ loading: false, error: mapAuthError(err) });
      return false;
    }
  },

  resendVerification: async () => {
    if (!auth?.currentUser) return false;
    set({ loading: true, error: null, notice: null });
    try {
      await sendEmailVerification(auth.currentUser);
      set({ loading: false, notice: "Verification email sent. Check your inbox and spam folder." });
      return true;
    } catch (err) {
      set({ loading: false, error: mapAuthError(err) });
      return false;
    }
  },

  updateAccountProfile: async (username, photoURL) => {
    const current = get().profile;
    if (!current) return false;
    const cleanName = sanitizeUsername(username);
    if (!isValidUsername(cleanName)) {
      set({ error: "Username must be 3-16 letters, numbers, _ or -." });
      return false;
    }
    const safePhoto = sanitizePhotoUrl(photoURL);
    if (photoURL.trim().length > 0 && safePhoto === "") {
      set({ error: "Profile image must be a valid https:// URL or preset avatar." });
      return false;
    }

    set({ loading: true, error: null, notice: null });
    try {
      if (auth?.currentUser && !current.uid.startsWith("local-guest-")) {
        await updateProfile(auth.currentUser, {
          displayName: cleanName,
          photoURL: safePhoto || null,
        });
        await saveProfileUpdates(current.uid, {
          username: cleanName,
          photoURL: safePhoto,
          isGuest: current.isGuest,
        });
      }
      const next: PlayerProfileData = { ...current, username: cleanName, photoURL: safePhoto };
      if (current.uid.startsWith("local-guest-")) saveLocalGuest(next);
      syncProfileToGame(next);
      set({ profile: next, loading: false, notice: "Profile updated successfully." });
      return true;
    } catch (err) {
      set({ loading: false, error: mapAuthError(err) });
      return false;
    }
  },

  recordMatchStats: async (result) => {
    const current = get().profile;
    if (!current) return;
    try {
      const updated = await recordMatchResultInProfile(current, result);
      if (updated.uid.startsWith("local-guest-")) saveLocalGuest(updated);
      set({ profile: updated });
    } catch {
      // Keep local match completion non-blocking even if offline.
    }
  },

  logout: async () => {
    set({ loading: true, error: null, notice: null });
    disconnectMultiplayer();
    saveLocalGuest(null);
    try {
      if (auth?.currentUser) await signOut(auth);
    } catch {
      // Ignore signout network errors
    }
    set({ profile: null, loading: false, accountSettingsOpen: false });
    useGame.getState().setScreen("login");
  },

  deleteAccount: async () => {
    const current = get().profile;
    if (!current) return false;
    set({ loading: true, error: null, notice: null });
    try {
      disconnectMultiplayer();
      if (auth?.currentUser && !current.uid.startsWith("local-guest-")) {
        const uid = auth.currentUser.uid;
        await deletePlayerProfileDocs(uid);
        await deleteUser(auth.currentUser);
      }
      saveLocalGuest(null);
      set({ profile: null, loading: false, accountSettingsOpen: false, notice: "Account permanently deleted." });
      useGame.getState().setScreen("login");
      return true;
    } catch (err) {
      set({ loading: false, error: mapAuthError(err) });
      return false;
    }
  },
}));

export function initAuthListener() {
  if (listenerStarted) return;
  listenerStarted = true;

  if (!auth) {
    const localGuest = loadLocalGuest();
    if (localGuest) syncProfileToGame(localGuest);
    useAuth.setState({ authReady: true, profile: localGuest });
    return;
  }

  onAuthStateChanged(auth, (firebaseUser) => {
    if (!firebaseUser) {
      const localGuest = loadLocalGuest();
      if (localGuest) syncProfileToGame(localGuest);
      useAuth.setState({ authReady: true, profile: localGuest, loading: false });
      return;
    }
    void (async () => {
      try {
        const profile = await loadOrCreatePlayerProfile(firebaseUser, pendingSignupUsername ?? undefined);
        syncProfileToGame(profile);
        useAuth.setState({ authReady: true, profile, loading: false });
      } catch (err) {
        useAuth.setState({
          authReady: true,
          loading: false,
          error: mapAuthError(err),
        });
      }
    })();
  });
}
