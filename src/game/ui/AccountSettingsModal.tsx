import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  LogOut,
  MailCheck,
  Shield,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { useAuth } from "../auth/authStore";
import { useT } from "../i18n";

const AVATAR_PRESETS: readonly { label: string; url: string }[] = [
  { label: "Default Icon", url: "" },
  { label: "Ember Robot", url: "/assets/aistudio/image_e5b99248.png" },
];

export function AccountSettingsModal() {
  const t = useT();
  const open = useAuth((s) => s.accountSettingsOpen);
  const setOpen = useAuth((s) => s.setAccountSettingsOpen);
  const profile = useAuth((s) => s.profile);
  const loading = useAuth((s) => s.loading);
  const error = useAuth((s) => s.error);
  const notice = useAuth((s) => s.notice);
  const updateAccountProfile = useAuth((s) => s.updateAccountProfile);
  const sendPasswordReset = useAuth((s) => s.sendPasswordReset);
  const resendVerification = useAuth((s) => s.resendVerification);
  const upgradeGuestWithGoogle = useAuth((s) => s.upgradeGuestWithGoogle);
  const upgradeGuestWithEmail = useAuth((s) => s.upgradeGuestWithEmail);
  const logout = useAuth((s) => s.logout);
  const deleteAccount = useAuth((s) => s.deleteAccount);

  const [username, setUsername] = useState("");
  const [photoURL, setPhotoURL] = useState("");
  const [imgBroken, setImgBroken] = useState(false);

  // Guest upgrade form
  const [upgradeEmail, setUpgradeEmail] = useState("");
  const [upgradePass, setUpgradePass] = useState("");
  const [showUpgradeEmail, setShowUpgradeEmail] = useState(false);

  // Delete confirmation
  const [confirmDeleteText, setConfirmDeleteText] = useState("");
  const [showDeleteBox, setShowDeleteBox] = useState(false);

  useEffect(() => {
    if (!open || !profile) return;
    setUsername(profile.username);
    setPhotoURL(profile.photoURL);
    setImgBroken(false);
    setShowDeleteBox(false);
    setConfirmDeleteText("");
    setShowUpgradeEmail(false);
  }, [open, profile]);

  if (!open || !profile) return null;

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    void updateAccountProfile(username, photoURL);
  };

  const handleUpgradeEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    void upgradeGuestWithEmail(username || profile.username, upgradeEmail, upgradePass);
  };

  const joinedDate = new Date(profile.createdAtIso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("accountSettings")}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="hud-panel flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden border border-primary/40 bg-[#0d1016]/96 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Shield className="size-5 text-primary" />
            <h2 className="font-display text-3xl leading-none tracking-wider text-foreground uppercase">
              {t("accountSettings")}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="hud-button flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-wider uppercase"
          >
            <X className="size-4" />
            <span>{t("close")}</span>
          </button>
        </div>

        {/* Body */}
        <div className="grid gap-5 overflow-y-auto p-5">
          {error ? (
            <div className="flex items-start gap-2 border border-rose-500/50 bg-rose-500/12 px-3 py-2.5 text-xs text-rose-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          ) : null}

          {notice ? (
            <div className="flex items-start gap-2 border border-emerald-500/50 bg-emerald-500/12 px-3 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              <span>{notice}</span>
            </div>
          ) : null}

          {/* Survivor Identity + Career Stats */}
          <div className="flex flex-wrap items-center gap-4 border border-border bg-secondary/35 p-4">
            <div className="grid size-16 shrink-0 place-items-center overflow-hidden border border-primary/40 bg-secondary text-primary-glow">
              {profile.photoURL && !imgBroken ? (
                <img
                  src={profile.photoURL}
                  alt={profile.username}
                  referrerPolicy="no-referrer"
                  onError={() => setImgBroken(true)}
                  className="size-full object-cover"
                />
              ) : (
                <UserRound className="size-9" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="truncate font-display text-3xl leading-none tracking-wide text-foreground">
                  {profile.username}
                </h3>
                <span className="text-xs font-bold tracking-wider text-primary-glow uppercase">
                  {profile.isGuest ? "Guest Session" : profile.provider === "google" ? "Google Account" : "Email Account"}
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {profile.email || "No email linked yet"} · Joined {joinedDate}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-5 font-mono text-xs tabular-nums">
                <span>
                  LVL <strong className="text-primary-glow">{profile.level}</strong>
                </span>
                <span>
                  MATCHES <strong className="text-foreground">{profile.totalMatches}</strong>
                </span>
                <span>
                  WINS <strong className="text-emerald-300">{profile.wins}</strong>
                </span>
                <span>
                  ELIMS <strong className="text-amber-300">{profile.eliminations}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Email Verification Alert for Unverified Email Accounts */}
          {!profile.isGuest && profile.provider === "password" && !profile.emailVerified ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
              <span>Your email address is not verified yet.</span>
              <button
                type="button"
                disabled={loading}
                onClick={() => void resendVerification()}
                className="hud-button flex items-center gap-1.5 border-amber-400/50 px-3 py-1.5 font-bold uppercase"
              >
                <MailCheck className="size-3.5 text-amber-300" />
                <span>Resend Verification</span>
              </button>
            </div>
          ) : null}

          {/* Guest Upgrade Section */}
          {profile.isGuest ? (
            <div className="grid gap-3 border border-primary/40 bg-primary/8 p-4">
              <div>
                <h4 className="font-display text-2xl leading-none tracking-wide text-primary-glow uppercase">
                  Upgrade Guest Account
                </h4>
                <p className="mt-1 text-xs text-foreground/80">
                  Link Google or an Email account to permanently preserve your stats and username across devices.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void upgradeGuestWithGoogle()}
                  className="bg-white px-4 py-2 text-xs font-bold tracking-wider text-slate-900 uppercase hover:brightness-95 disabled:opacity-50"
                >
                  Upgrade with Google
                </button>
                <button
                  type="button"
                  onClick={() => setShowUpgradeEmail((v) => !v)}
                  className="hud-button px-4 py-2 text-xs font-bold tracking-wider uppercase"
                >
                  Upgrade with Email
                </button>
              </div>
              {showUpgradeEmail ? (
                <form onSubmit={handleUpgradeEmailSubmit} className="grid gap-2.5 border-t border-border pt-3 sm:grid-cols-2">
                  <input
                    type="email"
                    required
                    value={upgradeEmail}
                    onChange={(e) => setUpgradeEmail(e.target.value)}
                    placeholder="Email address"
                    className="h-9 border border-border bg-secondary/70 px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={upgradePass}
                    onChange={(e) => setUpgradePass(e.target.value)}
                    placeholder="Password (min 6 chars)"
                    className="h-9 border border-border bg-secondary/70 px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="play-button sm:col-span-2 py-2 font-display text-xl leading-none font-bold tracking-widest uppercase"
                  >
                    Link Permanent Email Account
                  </button>
                </form>
              ) : null}
            </div>
          ) : null}

          {/* Profile Settings Form */}
          <form onSubmit={handleSaveProfile} className="grid gap-3 border border-border bg-secondary/25 p-4">
            <h4 className="font-display text-2xl leading-none tracking-wide text-foreground uppercase">
              Profile Details
            </h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1">
                <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                  {t("username")}
                </span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={16}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-10 border border-border bg-secondary/70 px-3 text-sm text-foreground outline-none focus:border-primary"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                  Profile Image URL (https://)
                </span>
                <input
                  type="text"
                  maxLength={500}
                  value={photoURL}
                  onChange={(e) => {
                    setPhotoURL(e.target.value);
                    setImgBroken(false);
                  }}
                  placeholder="https://... or choose preset"
                  className="h-10 border border-border bg-secondary/70 px-3 text-sm text-foreground outline-none focus:border-primary"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setPhotoURL(preset.url);
                      setImgBroken(false);
                    }}
                    className="hud-button px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="bg-primary px-5 py-2 text-xs font-bold tracking-wider text-primary-foreground uppercase hover:brightness-110 disabled:opacity-50"
              >
                Save Changes
              </button>
            </div>
          </form>

          {/* Security Actions: Password Reset, Logout, Account Deletion */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {profile.email ? (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void sendPasswordReset(profile.email)}
                  className="hud-button flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold tracking-wider uppercase"
                >
                  <KeyRound className="size-3.5 text-primary" />
                  <span>{t("resetPassword")}</span>
                </button>
              ) : null}

              <button
                type="button"
                disabled={loading}
                onClick={() => void logout()}
                className="hud-button flex items-center gap-1.5 border-primary/50 px-4 py-2 text-xs font-bold tracking-wider uppercase"
              >
                <LogOut className="size-3.5 text-primary" />
                <span>{t("logout")}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowDeleteBox((v) => !v)}
              className="flex items-center gap-1.5 border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-bold tracking-wider text-rose-300 uppercase hover:border-rose-400"
            >
              <Trash2 className="size-3.5" />
              <span>{t("deleteAccount")}</span>
            </button>
          </div>

          {showDeleteBox ? (
            <div className="grid gap-2.5 border border-rose-500/50 bg-rose-950/35 p-4">
              <p className="text-xs text-rose-200">
                This permanently deletes your Firebase account and Firestore player profile. Type{" "}
                <strong className="font-mono text-white">DELETE</strong> to confirm.
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={confirmDeleteText}
                  onChange={(e) => setConfirmDeleteText(e.target.value)}
                  placeholder="Type DELETE"
                  className="h-9 flex-1 border border-rose-500/40 bg-black/50 px-3 font-mono text-xs text-white outline-none focus:border-rose-400"
                />
                <button
                  type="button"
                  disabled={loading || confirmDeleteText.trim().toUpperCase() !== "DELETE"}
                  onClick={() => void deleteAccount()}
                  className="bg-rose-600 px-4 py-2 text-xs font-bold tracking-wider text-white uppercase hover:bg-rose-500 disabled:opacity-40"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
