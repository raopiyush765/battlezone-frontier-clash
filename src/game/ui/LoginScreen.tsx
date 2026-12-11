import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useState, type FormEvent } from "react";

import { useAuth } from "../auth/authStore";
import { useT } from "../i18n";
import { useGame } from "../store";
import { FullscreenButton, SettingsButton, SoundButton } from "./controls";
import { LogoMark } from "./Logo";

type AuthMode = "login" | "signup" | "reset";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5 0-.9-.1-1.3H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.5l3.2 2.3C7.7 7.6 9.7 6 12 6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 8.2 2.5 4.9 4.6 3.6 7.5z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.6-.8 6.1-2.3l-2.8-2.3c-.8.6-1.9 1.1-3.3 1.1-3.8 0-5.1-2.5-5.4-3.8l-3.2 2.5C4.8 19.4 8.1 21.5 12 21.5z"
      />
      <path
        fill="#4285F4"
        d="M21.1 14.2c0-.5 0-.9-.1-1.3H12v3.9h5.4c-.3 1.2-1 2.2-2.1 2.8l2.8 2.3c1.7-1.6 3-4.1 3-7.7z"
      />
    </svg>
  );
}

export function LoginScreen() {
  const t = useT();
  const setScreen = useGame((s) => s.setScreen);
  const configured = useAuth((s) => s.configured);
  const loading = useAuth((s) => s.loading);
  const error = useAuth((s) => s.error);
  const notice = useAuth((s) => s.notice);
  const clearMessages = useAuth((s) => s.clearMessages);
  const loginWithGoogle = useAuth((s) => s.loginWithGoogle);
  const loginWithEmail = useAuth((s) => s.loginWithEmail);
  const signupWithEmail = useAuth((s) => s.signupWithEmail);
  const continueAsGuest = useAuth((s) => s.continueAsGuest);
  const sendPasswordReset = useAuth((s) => s.sendPasswordReset);

  const [mode, setMode] = useState<AuthMode>("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError(null);
    clearMessages();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearMessages();

    if (mode === "reset") {
      void sendPasswordReset(email);
      return;
    }

    if (mode === "signup") {
      if (password !== confirmPassword) {
        setLocalError("Passwords do not match.");
        return;
      }
      void signupWithEmail(username, email, password);
      return;
    }

    void loginWithEmail(email, password);
  };

  const activeError = localError ?? error;

  return (
    <div className="pointer-events-auto absolute inset-0 flex flex-col justify-between overflow-y-auto p-4 duration-500 animate-in fade-in sm:p-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setScreen("title")}
          className="hud-button hud-cut flex h-10 items-center gap-2 px-3 font-display text-xl leading-none tracking-wider uppercase"
        >
          <ArrowLeft className="size-4 text-primary" />
          <span className="pt-0.5">{t("backToTitle")}</span>
        </button>

        <div className="flex items-center gap-2">
          <SettingsButton />
          <SoundButton />
          <FullscreenButton />
        </div>
      </div>

      {/* Main Split Stage: 3D Robot remains clearly visible on left, Auth Console on right */}
      <div className="my-auto grid w-full max-w-6xl grid-cols-1 items-center gap-8 self-center py-4 lg:grid-cols-[minmax(0,1fr)_27rem]">
        {/* Left Hero Branding over Live 3D Character */}
        <div className="hidden flex-col items-start lg:flex">
          <LogoMark className="size-14" />
          <h1 className="title-glow mt-3 font-display text-8xl leading-[0.82] font-bold tracking-wide text-foreground">
            BATTLE<span className="text-primary">ZONE</span>
          </h1>
          <p className="mt-2 flex items-center gap-3 font-display text-3xl leading-none tracking-[0.38em] text-primary-glow">
            <span className="h-px w-10 bg-primary" />
            {t("tagline")}
          </p>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-foreground/80">
            Sign in to save your survivor profile, career wins, eliminations, and jump straight into live multiplayer squads on Ember Isle.
          </p>
        </div>

        {/* Right Obsidian + Orange Authentication Console */}
        <div className="hud-panel mx-auto w-full max-w-md border border-primary/35 bg-[#0b0d12]/92 p-6 shadow-2xl backdrop-blur-md sm:p-7">
          <div className="mb-5 flex flex-col items-center text-center">
            <div className="flex items-center gap-2 lg:hidden">
              <LogoMark className="size-9" />
              <span className="font-display text-4xl leading-none font-bold tracking-wide text-foreground">
                BATTLE<span className="text-primary">ZONE</span>
              </span>
            </div>
            <p className="mt-1 font-display text-lg tracking-[0.32em] text-primary-glow uppercase lg:hidden">
              {t("tagline")}
            </p>
            <h2 className="mt-2 font-display text-3xl leading-none tracking-wider text-foreground uppercase">
              {mode === "login"
                ? t("welcomeBack")
                : mode === "signup"
                  ? t("createAccount")
                  : t("resetPassword")}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {mode === "login"
                ? "Sign in with Google, Email, or continue as a Guest."
                : mode === "signup"
                  ? "Create your permanent BATTLEZONE survivor profile."
                  : "We will email you a secure password reset link."}
            </p>
          </div>

          {!configured ? (
            <div className="mb-4 border border-amber-500/50 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <div className="flex items-center gap-2 font-bold uppercase">
                <AlertTriangle className="size-4 shrink-0 text-amber-400" />
                <span>Firebase Configuration Needed</span>
              </div>
              <p className="mt-1.5 leading-relaxed text-amber-100/90">
                Add your Firebase Web App config to <code className="font-mono">firebase-applet-config.json</code> and enable Google & Email/Password providers in Firebase Console Authentication.
              </p>
            </div>
          ) : null}

          {activeError ? (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 border border-rose-500/50 bg-rose-500/12 px-3 py-2.5 text-xs font-medium text-rose-200"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-400" />
              <span>{activeError}</span>
            </div>
          ) : null}

          {notice ? (
            <div className="mb-4 flex items-start gap-2 border border-emerald-500/50 bg-emerald-500/12 px-3 py-2.5 text-xs font-medium text-emerald-200">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              <span>{notice}</span>
            </div>
          ) : null}

          {mode !== "reset" ? (
            <>
              <button
                type="button"
                disabled={loading || !configured}
                onClick={() => void loginWithGoogle()}
                className="flex h-11 w-full items-center justify-center gap-2.5 border border-white/20 bg-white px-4 text-sm font-bold tracking-wide text-slate-900 transition-transform hover:brightness-95 active:scale-[0.99] disabled:opacity-50"
              >
                {loading ? <Loader2 className="size-4 animate-spin text-slate-700" /> : <GoogleIcon />}
                <span>{t("continueGoogle")}</span>
              </button>

              <div className="my-4 flex items-center gap-3 text-[11px] font-bold tracking-widest text-muted-foreground uppercase">
                <span className="h-px flex-1 bg-border" />
                <span>{t("orContinueEmail")}</span>
                <span className="h-px flex-1 bg-border" />
              </div>
            </>
          ) : null}

          <form onSubmit={handleSubmit} className="grid gap-3">
            {mode === "signup" ? (
              <label className="grid gap-1">
                <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                  {t("username")}
                </span>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={16}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Survivor_01"
                    autoComplete="username"
                    className="h-10 w-full border border-border bg-secondary/70 pr-3 pl-9 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
              </label>
            ) : null}

            <label className="grid gap-1">
              <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                {t("emailAddress")}
              </span>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="player@battlezone.gg"
                  autoComplete="email"
                  className="h-10 w-full border border-border bg-secondary/70 pr-3 pl-9 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
            </label>

            {mode !== "reset" ? (
              <label className="grid gap-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                    {t("password")}
                  </span>
                  {mode === "login" ? (
                    <button
                      type="button"
                      onClick={() => switchMode("reset")}
                      className="text-[11px] font-semibold text-primary-glow hover:underline"
                    >
                      {t("forgotPassword")}
                    </button>
                  ) : null}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    className="h-10 w-full border border-border bg-secondary/70 pr-10 pl-9 text-sm text-foreground outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </label>
            ) : null}

            {mode === "signup" ? (
              <label className="grid gap-1">
                <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                  {t("confirmPassword")}
                </span>
                <div className="relative">
                  <ShieldCheck className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    className="h-10 w-full border border-border bg-secondary/70 pr-3 pl-9 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
              </label>
            ) : null}

            <button
              type="submit"
              disabled={loading || !configured}
              className="play-button hud-cut mt-1 flex h-11 w-full items-center justify-center gap-2 font-display text-2xl leading-none font-bold tracking-widest uppercase disabled:opacity-50"
            >
              {loading ? <Loader2 className="size-5 animate-spin" /> : null}
              <span className="pt-0.5">
                {mode === "login"
                  ? t("login")
                  : mode === "signup"
                    ? t("createAccount")
                    : t("sendResetLink")}
              </span>
            </button>
          </form>

          {/* Footer Mode Switch + Guest Access */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 border-t border-border pt-4 text-xs font-bold tracking-wider uppercase">
            {mode === "login" ? (
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className="text-primary-glow hover:underline"
              >
                {t("createAccount")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="text-primary-glow hover:underline"
              >
                {t("backToLogin")}
              </button>
            )}
            <span className="text-muted-foreground">|</span>
            <button
              type="button"
              disabled={loading}
              onClick={() => void continueAsGuest()}
              className="text-foreground/90 hover:text-primary-glow hover:underline disabled:opacity-50"
            >
              {t("playAsGuest")}
            </button>
          </div>
        </div>
      </div>

      <div className="text-center text-xs text-muted-foreground">
        Protected by Firebase Authentication & Cloud Firestore Security Rules.
      </div>
    </div>
  );
}
