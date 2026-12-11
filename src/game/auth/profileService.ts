import type { User } from "firebase/auth";
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";

import { isValidUsername, sanitizeUsername } from "../multiplayer/protocol";
import { db, handleFirestoreError, OperationType } from "./firebase";

export type AuthProviderKind = "google" | "password" | "guest";

export type PlayerProfileData = {
  uid: string;
  username: string;
  email: string;
  photoURL: string;
  level: number;
  xp: number;
  totalMatches: number;
  wins: number;
  eliminations: number;
  isGuest: boolean;
  provider: AuthProviderKind;
  emailVerified: boolean;
  createdAtIso: string;
};

const SAFE_PHOTO_RE = /^(https:\/\/.+|\/assets\/.+)$/;
const PHOTO_MAX_LEN = 500;
const EMAIL_MAX_LEN = 254;

export function sanitizePhotoUrl(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim().slice(0, PHOTO_MAX_LEN);
  if (trimmed === "" || SAFE_PHOTO_RE.test(trimmed)) return trimmed;
  return "";
}

export function deriveSafeUsername(
  preferred: string | null | undefined,
  email: string | null | undefined,
  isGuest: boolean,
  uid: string,
): string {
  const fromPreferred = sanitizeUsername(preferred ?? "");
  if (isValidUsername(fromPreferred)) return fromPreferred;

  if (email && email.includes("@")) {
    const localPart = email.split("@")[0] ?? "";
    const fromEmail = sanitizeUsername(localPart);
    if (isValidUsername(fromEmail)) return fromEmail;
  }

  const suffix = uid.replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase() || "1001";
  return isGuest ? `Guest_${suffix}`.slice(0, 16) : `Unit_${suffix}`.slice(0, 16);
}

export function detectProvider(user: User): AuthProviderKind {
  if (user.isAnonymous) return "guest";
  const ids = user.providerData.map((p) => p.providerId);
  if (ids.includes("google.com")) return "google";
  return "password";
}

function toIsoDate(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === "string" && val.length > 0) return val;
  return new Date().toISOString();
}

function toInt(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export async function loadOrCreatePlayerProfile(
  user: User,
  preferredUsername?: string,
): Promise<PlayerProfileData> {
  const provider = detectProvider(user);
  const defaultUsername = deriveSafeUsername(
    preferredUsername ?? user.displayName,
    user.email,
    user.isAnonymous,
    user.uid,
  );
  const safeEmail = (user.email ?? "").trim().slice(0, EMAIL_MAX_LEN);
  const safePhoto = sanitizePhotoUrl(user.photoURL);

  if (!db) {
    return {
      uid: user.uid,
      username: defaultUsername,
      email: safeEmail,
      photoURL: safePhoto,
      level: 1,
      xp: 0,
      totalMatches: 0,
      wins: 0,
      eliminations: 0,
      isGuest: user.isAnonymous,
      provider,
      emailVerified: user.emailVerified,
      createdAtIso: new Date().toISOString(),
    };
  }

  const profilePath = `players/${user.uid}`;
  const privatePath = `players/${user.uid}/private/account`;
  const profileRef = doc(db, "players", user.uid);
  const privateRef = doc(db, "players", user.uid, "private", "account");

  let profileSnap;
  try {
    profileSnap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  let privateSnap;
  try {
    privateSnap = await getDoc(privateRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }

  if (!profileSnap.exists()) {
    const newProfile = {
      uid: user.uid,
      username: defaultUsername,
      photoURL: safePhoto,
      level: 1,
      xp: 0,
      totalMatches: 0,
      wins: 0,
      eliminations: 0,
      isGuest: user.isAnonymous,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(profileRef, newProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, profilePath);
    }
  }

  if (!privateSnap.exists()) {
    const newPrivate = {
      uid: user.uid,
      email: safeEmail,
      provider,
      emailVerified: user.emailVerified,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(privateRef, newPrivate);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, privatePath);
    }
  } else {
    const pData = privateSnap.data();
    const needsSync =
      pData["email"] !== safeEmail ||
      pData["provider"] !== provider ||
      pData["emailVerified"] !== user.emailVerified;
    if (needsSync) {
      try {
        await updateDoc(privateRef, {
          email: safeEmail,
          provider,
          emailVerified: user.emailVerified,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, privatePath);
      }
    }
  }

  const data = profileSnap.exists() ? profileSnap.data() : null;
  const savedUsername = typeof data?.["username"] === "string" ? data["username"] : defaultUsername;
  const savedPhoto = typeof data?.["photoURL"] === "string" ? data["photoURL"] : safePhoto;

  return {
    uid: user.uid,
    username: savedUsername,
    email: safeEmail,
    photoURL: savedPhoto,
    level: toInt(data?.["level"], 1, 1, 999),
    xp: toInt(data?.["xp"], 0, 0, 10_000_000),
    totalMatches: toInt(data?.["totalMatches"], 0, 0, 100_000),
    wins: toInt(data?.["wins"], 0, 0, 100_000),
    eliminations: toInt(data?.["eliminations"], 0, 0, 1_000_000),
    isGuest: user.isAnonymous,
    provider,
    emailVerified: user.emailVerified,
    createdAtIso: toIsoDate(data?.["createdAt"]),
  };
}

export async function saveProfileUpdates(
  uid: string,
  updates: { username: string; photoURL: string; isGuest: boolean },
): Promise<void> {
  if (!db) return;
  const cleanName = sanitizeUsername(updates.username);
  if (!isValidUsername(cleanName)) {
    throw new Error("Username must be 3-16 letters, numbers, _ or -.");
  }
  const safePhoto = sanitizePhotoUrl(updates.photoURL);
  const path = `players/${uid}`;
  try {
    await updateDoc(doc(db, "players", uid), {
      username: cleanName,
      photoURL: safePhoto,
      isGuest: updates.isGuest,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordMatchResultInProfile(
  current: PlayerProfileData,
  result: { won: boolean; eliminations: number; xpEarned: number },
): Promise<PlayerProfileData> {
  const safeElims = Math.max(0, Math.min(25, Math.floor(result.eliminations)));
  const safeXp = Math.max(0, Math.min(2500, Math.floor(result.xpEarned)));
  const nextMatches = current.totalMatches + 1;
  const nextWins = current.wins + (result.won ? 1 : 0);
  const nextElims = current.eliminations + safeElims;
  const nextXp = current.xp + safeXp;
  const nextLevel = Math.min(999, Math.max(current.level, 1 + Math.floor(nextXp / 500)));

  const updated: PlayerProfileData = {
    ...current,
    totalMatches: nextMatches,
    wins: nextWins,
    eliminations: nextElims,
    xp: nextXp,
    level: nextLevel,
  };

  if (!db || current.uid.startsWith("local-guest-")) {
    return updated;
  }

  const path = `players/${current.uid}`;
  try {
    await updateDoc(doc(db, "players", current.uid), {
      level: nextLevel,
      xp: nextXp,
      totalMatches: nextMatches,
      wins: nextWins,
      eliminations: nextElims,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return updated;
}

export async function deletePlayerProfileDocs(uid: string): Promise<void> {
  if (!db || uid.startsWith("local-guest-")) return;
  const privatePath = `players/${uid}/private/account`;
  const profilePath = `players/${uid}`;
  try {
    await deleteDoc(doc(db, "players", uid, "private", "account"));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, privatePath);
  }
  try {
    await deleteDoc(doc(db, "players", uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, profilePath);
  }
}
