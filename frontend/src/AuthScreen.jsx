import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "./api";
import BackstageStage from "./BackstageStage";
import ThemePicker from "./ThemePicker";
import {
  BrandMark,
  IconAlertTriangle,
  IconArrowLeft,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconLock,
  IconMail,
  IconShieldCheck,
} from "./Icons";
import { ElasticSegmentedTabs, MorphSubmitButton } from "./MotionPrimitives";
import { prefersReducedMotion } from "./motionUtils";

const AUTH_MODE_TABS = [
  { id: "login", label: "Sign in" },
  { id: "register", label: "Create account" },
];

function evaluatePassword(pw) {
  const lengthOk = pw.length >= 8 && pw.length <= 128;
  const hasLetter = /[A-Za-z]/.test(pw);
  const hasNumber = /\d/.test(pw);
  const hasUpperAndLower = /[a-z]/.test(pw) && /[A-Z]/.test(pw);
  const hasSymbol = /[^A-Za-z0-9]/.test(pw);
  const isValid = lengthOk && hasLetter && hasNumber;

  let score = 0;
  if (pw.length > 0) {
    if (pw.length >= 8) score += 1;
    if (hasLetter && hasNumber) score += 1;
    if (pw.length >= 12 || (hasUpperAndLower && hasLetter && hasNumber)) score += 1;
    if ((pw.length >= 12 && hasSymbol) || (pw.length >= 14 && hasUpperAndLower && hasNumber)) {
      score += 1;
    }
    if (score === 0) score = 1;
  }

  const levels = [
    { label: "", tone: "" },
    { label: "Weak", tone: "weak" },
    { label: "Fair", tone: "fair" },
    { label: "Good", tone: "good" },
    { label: "Strong", tone: "strong" },
  ];

  return {
    lengthOk,
    hasLetter,
    hasNumber,
    isValid,
    score,
    level: levels[score],
  };
}

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

function PasswordInput({
  id,
  value,
  onChange,
  placeholder = "Enter password",
  autoComplete = "current-password",
  inputRef,
  hasError = false,
  shakeKey = 0,
  disabled = false,
  required = true,
  onCapsLockChange,
  capsLockOn = false,
}) {
  const [visible, setVisible] = useState(false);

  function handleKeyEvent(e) {
    if (typeof e.getModifierState === "function") {
      onCapsLockChange?.(Boolean(e.getModifierState("CapsLock")));
    }
  }

  return (
    <div className="auth-pw-field-stack">
      <div
        key={shakeKey > 0 ? `shake-${shakeKey}` : "idle"}
        className={`auth-pw-wrap ${hasError ? "is-error" : ""} ${shakeKey > 0 ? "is-shaking" : ""}`.trim()}
      >
        <input
          ref={inputRef}
          id={id}
          type={visible ? "text" : "password"}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          onKeyDown={handleKeyEvent}
          onKeyUp={handleKeyEvent}
          autoComplete={autoComplete}
          disabled={disabled}
          required={required}
          className="auth-pw-input"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="auth-pw-toggle t-press"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          tabIndex={0}
          disabled={disabled}
        >
          {visible ? <IconEyeOff size={15} /> : <IconEye size={15} />}
        </button>
      </div>

      {capsLockOn && (
        <div className="auth-caps-pill" role="status" aria-live="polite">
          <IconAlertTriangle size={12} />
          <span>Caps Lock ON</span>
        </div>
      )}
    </div>
  );
}

function PasswordStrengthMeter({ password }) {
  const stats = useMemo(() => evaluatePassword(password), [password]);
  return (
    <div className="auth-strength-block" aria-live="polite">
      <div className="auth-strength-head">
        <div className="auth-strength-bars" aria-hidden="true">
          {[1, 2, 3, 4].map((seg) => (
            <span
              key={seg}
              className={`auth-strength-seg ${
                stats.score >= seg ? `is-filled is-${stats.level.tone}` : ""
              }`.trim()}
            />
          ))}
        </div>
        {stats.level.label && (
          <span className={`auth-strength-label is-${stats.level.tone}`}>
            {stats.level.label}
          </span>
        )}
      </div>
      <div className="auth-rule-chips">
        <span className={`auth-rule-chip ${stats.lengthOk ? "is-met" : ""}`.trim()}>
          {stats.lengthOk && <IconCheck size={11} />}
          <span>8+ characters</span>
        </span>
        <span className={`auth-rule-chip ${stats.hasLetter ? "is-met" : ""}`.trim()}>
          {stats.hasLetter && <IconCheck size={11} />}
          <span>Letter</span>
        </span>
        <span className={`auth-rule-chip ${stats.hasNumber ? "is-met" : ""}`.trim()}>
          {stats.hasNumber && <IconCheck size={11} />}
          <span>Number</span>
        </span>
      </div>
    </div>
  );
}

export default function AuthScreen({
  initialMode = "login",
  onBackHome,
  onAuthSuccess,
  onStartGuest,
  onCrossfadeStart,
  sessionNotice = "",
  onClearSessionNotice,
}) {
  // "login" | "register" | "forgot-email" | "forgot-otp" | "forgot-reset" | "forgot-success"
  const [step, setStep] = useState(initialMode === "register" ? "register" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [authPhase, setAuthPhase] = useState("idle"); // "idle" | "submitting" | "done" | "error"
  const [capsLockOn, setCapsLockOn] = useState(false);

  // Wrong-password feedback & lockout state
  const [pwShakeKey, setPwShakeKey] = useState(0);
  const [pwHasError, setPwHasError] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  // 3-Step Password Reset state
  const [resetEmail, setResetEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [otpPhase, setOtpPhase] = useState("idle"); // "idle" | "verifying" | "error"
  const [otpError, setOtpError] = useState("");
  const [otpShakeKey, setOtpShakeKey] = useState(0);
  const [otpExpired, setOtpExpired] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [sendCodePhase, setSendCodePhase] = useState("idle");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetSubmitPhase, setResetSubmitPhase] = useState("idle");
  const [resetError, setResetError] = useState("");
  const [resetShakeKey, setResetShakeKey] = useState(0);

  const authTimerRef = useRef(null);
  const successTimerRef = useRef(null);
  const passwordInputRef = useRef(null);
  const otpRefs = useRef([]);
  const verifyingOtpRef = useRef(false);

  useEffect(() => {
    return () => {
      clearTimeout(authTimerRef.current);
      clearTimeout(successTimerRef.current);
    };
  }, []);

  // Lockout countdown ticker
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const id = setInterval(() => {
      setLockoutSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [lockoutSeconds]);

  // OTP resend cooldown ticker
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setInterval(() => {
      setResendCooldown((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  // Focus first OTP box when entering step 2
  useEffect(() => {
    if (step === "forgot-otp") {
      const frame = requestAnimationFrame(() => {
        otpRefs.current[0]?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [step]);

  const enterForgotFlow = useCallback(
    (prefillEmail = "") => {
      const candidate = (prefillEmail || email || "").trim();
      setResetEmail(candidate);
      setError("");
      setResetError("");
      setOtpError("");
      setOtpDigits(["", "", "", "", "", ""]);
      setOtpExpired(false);
      setResetToken("");
      setNewPassword("");
      setConfirmPassword("");
      setSendCodePhase("idle");
      onClearSessionNotice?.();
      setStep("forgot-email");
    },
    [email, onClearSessionNotice]
  );

  const returnToSignIn = useCallback(
    (prefillEmail = "") => {
      clearTimeout(successTimerRef.current);
      if (prefillEmail) {
        setEmail(prefillEmail.trim());
      }
      setPassword("");
      setError("");
      setPwHasError(false);
      setShowForgotHint(false);
      setLockoutSeconds(0);
      setAuthPhase("idle");
      setStep("login");
    },
    []
  );

  async function handleAuthSubmit(e) {
    e.preventDefault();
    if (authPhase === "submitting" || authPhase === "done" || lockoutSeconds > 0) return;
    clearTimeout(authTimerRef.current);
    setError("");
    setPwHasError(false);
    onClearSessionNotice?.();

    const isRegister = step === "register";
    if (isRegister) {
      const pwStats = evaluatePassword(password);
      if (!pwStats.isValid) {
        setError("Password must be 8–128 characters with at least one letter and one number.");
        setPwHasError(true);
        setPwShakeKey((k) => k + 1);
        return;
      }
    }

    setAuthPhase("submitting");
    const endpoint = isRegister ? "/auth/register" : "/auth/login";
    const minTrackBeat = new Promise((resolve) => setTimeout(resolve, 420));

    try {
      const [data] = await Promise.all([
        apiRequest(endpoint, {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), password }),
        }),
        minTrackBeat,
      ]);

      setAuthPhase("done");
      const holdMs = prefersReducedMotion() ? 120 : 480;
      const fadeMs = prefersReducedMotion() ? 0 : 180;

      authTimerRef.current = setTimeout(() => {
        onCrossfadeStart?.(true);
        authTimerRef.current = setTimeout(() => {
          setEmail("");
          setPassword("");
          setAuthPhase("idle");
          onCrossfadeStart?.(false);
          onAuthSuccess(data);
        }, fadeMs);
      }, holdMs);
    } catch (err) {
      await minTrackBeat;
      if (err.status === 429 && err.data?.retry_after) {
        setLockoutSeconds(Math.max(1, Number(err.data.retry_after)));
        setError("");
        setPwHasError(true);
        setPwShakeKey((k) => k + 1);
        setAuthPhase("idle");
        return;
      }

      setError(err.message || "Authentication failed");
      setAuthPhase("error");

      if (!isRegister && err.status === 401) {
        setPwHasError(true);
        setPwShakeKey((k) => k + 1);
        setShowForgotHint(true);
        setPassword("");
        requestAnimationFrame(() => {
          passwordInputRef.current?.focus();
        });
      }

      authTimerRef.current = setTimeout(() => setAuthPhase("idle"), 1400);
    }
  }

  async function handleSendResetCode(e) {
    if (e) e.preventDefault();
    if (sendCodePhase === "submitting") return;
    const trimmed = resetEmail.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setResetError("Enter a valid email address.");
      return;
    }

    setResetError("");
    setSendCodePhase("submitting");
    const minBeat = new Promise((resolve) => setTimeout(resolve, 360));

    try {
      const [res] = await Promise.all([
        apiRequest("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: trimmed }),
        }),
        minBeat,
      ]);
      setSendCodePhase("idle");
      setResendCooldown(Number(res.cooldown_seconds) || 60);
      setOtpDigits(["", "", "", "", "", ""]);
      setOtpError("");
      setOtpExpired(false);
      setStep("forgot-otp");
    } catch (err) {
      await minBeat;
      setSendCodePhase("idle");
      setResetError(err.message || "Could not send verification code.");
    }
  }

  async function handleResendCode() {
    if (resendCooldown > 0) return;
    setOtpError("");
    setOtpExpired(false);
    setResendCooldown(60);
    try {
      const res = await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      setResendCooldown(Number(res.cooldown_seconds) || 60);
      setOtpDigits(["", "", "", "", "", ""]);
      requestAnimationFrame(() => otpRefs.current[0]?.focus());
    } catch (err) {
      setOtpError(err.message || "Could not resend code.");
    }
  }

  const verifyOtpCode = useCallback(
    async (codeStr) => {
      if (verifyingOtpRef.current || codeStr.length !== 6) return;
      verifyingOtpRef.current = true;
      setOtpPhase("verifying");
      setOtpError("");
      setOtpExpired(false);

      try {
        const res = await apiRequest("/auth/verify-reset-code", {
          method: "POST",
          body: JSON.stringify({ email: resetEmail.trim(), code: codeStr }),
        });
        setResetToken(res.reset_token);
        setOtpPhase("idle");
        setNewPassword("");
        setConfirmPassword("");
        setResetError("");
        setStep("forgot-reset");
      } catch (err) {
        const expired = Boolean(err.data?.code_expired);
        const attemptsLeft = err.data?.attempts_left;
        setOtpExpired(expired);
        if (typeof attemptsLeft === "number") {
          setOtpError(
            `Incorrect code · ${attemptsLeft} ${attemptsLeft === 1 ? "attempt" : "attempts"} left`
          );
        } else {
          setOtpError(err.message || "Incorrect verification code.");
        }
        setOtpPhase("error");
        setOtpShakeKey((k) => k + 1);
        setOtpDigits(["", "", "", "", "", ""]);
        requestAnimationFrame(() => {
          if (!expired) {
            otpRefs.current[0]?.focus();
          }
        });
      } finally {
        verifyingOtpRef.current = false;
      }
    },
    [resetEmail]
  );

  function handleOtpChange(index, rawValue) {
    if (otpPhase === "verifying") return;
    const digitsOnly = rawValue.replace(/\D/g, "");
    if (!digitsOnly) {
      const next = [...otpDigits];
      next[index] = "";
      setOtpDigits(next);
      return;
    }

    // Handle multi-digit input (e.g. mobile SMS autofill or paste into a box)
    if (digitsOnly.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < digitsOnly.length && index + i < 6; i += 1) {
        next[index + i] = digitsOnly[i];
      }
      setOtpDigits(next);
      setOtpError("");
      const nextFocus = Math.min(5, index + digitsOnly.length);
      otpRefs.current[nextFocus]?.focus();
      const joined = next.join("");
      if (joined.length === 6) {
        verifyOtpCode(joined);
      }
      return;
    }

    const next = [...otpDigits];
    next[index] = digitsOnly[0];
    setOtpDigits(next);
    setOtpError("");

    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }

    const joined = next.join("");
    if (joined.length === 6) {
      verifyOtpCode(joined);
    }
  }

  function handleOtpKeyDown(index, e) {
    if (otpPhase === "verifying") return;
    if (e.key === "Backspace") {
      if (otpDigits[index]) {
        const next = [...otpDigits];
        next[index] = "";
        setOtpDigits(next);
      } else if (index > 0) {
        e.preventDefault();
        const next = [...otpDigits];
        next[index - 1] = "";
        setOtpDigits(next);
        otpRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpPaste(e) {
    e.preventDefault();
    if (otpPhase === "verifying") return;
    const text = e.clipboardData?.getData("text") || "";
    const digits = text.replace(/\D/g, "").slice(0, 6);
    if (!digits) return;
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < digits.length; i += 1) {
      next[i] = digits[i];
    }
    setOtpDigits(next);
    setOtpError("");
    const focusIdx = Math.min(5, digits.length);
    otpRefs.current[focusIdx]?.focus();
    if (digits.length === 6) {
      verifyOtpCode(digits);
    }
  }

  const newPwStats = useMemo(() => evaluatePassword(newPassword), [newPassword]);
  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  async function handleResetPasswordSubmit(e) {
    e.preventDefault();
    if (resetSubmitPhase === "submitting") return;

    if (!newPwStats.isValid) {
      setResetError("Password must be 8–128 characters with at least one letter and one number.");
      setResetShakeKey((k) => k + 1);
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      setResetShakeKey((k) => k + 1);
      return;
    }

    setResetError("");
    setResetSubmitPhase("submitting");
    const minBeat = new Promise((resolve) => setTimeout(resolve, 400));

    try {
      await Promise.all([
        apiRequest("/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            reset_token: resetToken,
            new_password: newPassword,
          }),
        }),
        minBeat,
      ]);

      setResetSubmitPhase("done");
      setStep("forgot-success");
      successTimerRef.current = setTimeout(() => {
        returnToSignIn(resetEmail);
      }, 2800);
    } catch (err) {
      await minBeat;
      setResetSubmitPhase("idle");
      setResetError(err.message || "Could not update password.");
      setResetShakeKey((k) => k + 1);
      if (err.data?.code_expired) {
        setResetToken("");
      }
    }
  }

  const isAuthMode = step === "login" || step === "register";
  const isRegister = step === "register";

  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <div className="auth-topbar-left">
          <button
            type="button"
            onClick={onBackHome}
            className="brand-lockup-btn brand-lockup brand-lockup--interactive"
            title="Back to home"
            aria-label="Back to Sceneplot home"
          >
            <BrandMark size={32} />
            <span className="brand-wordmark">Sceneplot</span>
          </button>
          <span className="auth-topbar-sep" aria-hidden="true" />
          <button
            type="button"
            onClick={onBackHome}
            className="btn-ghost btn-sm auth-overview-btn t-press"
          >
            <IconArrowLeft size={14} />
            <span>Overview</span>
          </button>
        </div>
        <ThemePicker />
      </header>

      <main className="auth-split">
        <section className="auth-pane">
          <div className="auth-form-wrap">
            {sessionNotice && isAuthMode && (
              <div className="auth-notice-banner" role="alert">
                <IconLock size={15} />
                <span>{sessionNotice}</span>
              </div>
            )}

            {/* === LOGIN & REGISTER === */}
            {isAuthMode && (
              <div key={step} className="auth-step-enter">
                <h1 className="auth-heading">
                  {isRegister ? "Create an account" : "Sign in to Sceneplot"}
                </h1>
                <p className="auth-subhead">
                  {isRegister
                    ? "Save RPG dialogue graphs, character casts, and branching choices to your account"
                    : "Open your saved scripts and dialogue graphs"}
                </p>

                <ElasticSegmentedTabs
                  options={AUTH_MODE_TABS}
                  value={isRegister ? "register" : "login"}
                  onChange={(mode) => {
                    setStep(mode);
                    setError("");
                    setPwHasError(false);
                    setShowForgotHint(false);
                    setLockoutSeconds(0);
                    setAuthPhase("idle");
                  }}
                  ariaLabel="Authentication mode"
                  fullWidth
                  className="auth-mode-tabs"
                />

                <form onSubmit={handleAuthSubmit} className="auth-form">
                  <label className="field">
                    <span className="field-label">Email</span>
                    <input
                      type="email"
                      placeholder="you@studio.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (lockoutSeconds > 0) setLockoutSeconds(0);
                      }}
                      autoComplete="email"
                      required
                    />
                  </label>

                  <div className="field">
                    <div className="auth-field-header">
                      <label htmlFor="auth-password-input" className="field-label">
                        Password
                      </label>
                      {!isRegister && (
                        <button
                          type="button"
                          onClick={() => enterForgotFlow(email)}
                          className="auth-inline-link"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>

                    <PasswordInput
                      id="auth-password-input"
                      inputRef={passwordInputRef}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (pwHasError) setPwHasError(false);
                      }}
                      autoComplete={isRegister ? "new-password" : "current-password"}
                      hasError={pwHasError}
                      shakeKey={pwShakeKey}
                      disabled={lockoutSeconds > 0}
                      capsLockOn={capsLockOn}
                      onCapsLockChange={setCapsLockOn}
                    />

                    {isRegister && password.length > 0 && (
                      <PasswordStrengthMeter password={password} />
                    )}
                  </div>

                  {lockoutSeconds > 0 && (
                    <div className="auth-lockout-card" role="alert" aria-live="polite">
                      <div className="auth-lockout-row">
                        <IconLock size={15} />
                        <span className="tabular">
                          Account temporarily locked — try again in {formatCountdown(lockoutSeconds)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => enterForgotFlow(email)}
                        className="auth-inline-link auth-inline-link--accent"
                      >
                        Reset password instead
                      </button>
                    </div>
                  )}

                  {error && lockoutSeconds === 0 && (
                    <div className="auth-error-stack" role="alert">
                      <p className="field-error">{error}</p>
                      {!isRegister && showForgotHint && (
                        <button
                          type="button"
                          onClick={() => enterForgotFlow(email)}
                          className="auth-inline-link auth-inline-link--accent"
                        >
                          Forgot your password? Reset via email code
                        </button>
                      )}
                    </div>
                  )}

                  <MorphSubmitButton
                    type="submit"
                    status={authPhase}
                    disabled={lockoutSeconds > 0}
                    idleLabel={
                      lockoutSeconds > 0
                        ? `Locked (${formatCountdown(lockoutSeconds)})`
                        : isRegister
                          ? "Create account"
                          : "Sign in"
                    }
                    doneLabel={isRegister ? "Account created" : "Signed in"}
                    errorLabel={isRegister ? "Retry sign up" : "Retry sign in"}
                    fullWidth
                    className="auth-submit-morph"
                  />
                </form>

                <div className="auth-secondary-row">
                  <button
                    type="button"
                    onClick={onStartGuest}
                    className="btn-secondary btn-sm"
                  >
                    Try guest sandbox
                  </button>
                  <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                    No account required to explore
                  </span>
                </div>
              </div>
            )}

            {/* === RESET STEP 1: EMAIL === */}
            {step === "forgot-email" && (
              <div key="forgot-email" className="auth-step-enter">
                <button
                  type="button"
                  onClick={() => returnToSignIn(resetEmail)}
                  className="auth-back-link"
                >
                  <IconArrowLeft size={14} />
                  <span>Back to sign in</span>
                </button>

                <div className="auth-step-kicker">Step 1 of 3</div>
                <h1 className="auth-heading">Reset your password</h1>
                <p className="auth-subhead">
                  Enter your account email and we&apos;ll send a 6-digit verification code.
                </p>

                <form onSubmit={handleSendResetCode} className="auth-form">
                  <label className="field">
                    <span className="field-label">Account email</span>
                    <input
                      type="email"
                      placeholder="you@studio.com"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      autoComplete="email"
                      autoFocus
                      required
                    />
                  </label>

                  {resetError && (
                    <p className="field-error" role="alert">
                      {resetError}
                    </p>
                  )}

                  <MorphSubmitButton
                    type="submit"
                    status={sendCodePhase}
                    idleLabel="Send 6-digit code"
                    doneLabel="Code sent"
                    errorLabel="Retry sending"
                    icon={<IconMail size={15} />}
                    fullWidth
                    className="auth-submit-morph"
                  />
                </form>
              </div>
            )}

            {/* === RESET STEP 2: 6-BOX OTP === */}
            {step === "forgot-otp" && (
              <div key="forgot-otp" className="auth-step-enter">
                <button
                  type="button"
                  onClick={() => {
                    setOtpError("");
                    setStep("forgot-email");
                  }}
                  className="auth-back-link"
                >
                  <IconArrowLeft size={14} />
                  <span>Change email</span>
                </button>

                <div className="auth-step-kicker">Step 2 of 3</div>
                <h1 className="auth-heading">Enter verification code</h1>
                <p className="auth-subhead">
                  If an account exists for{" "}
                  <strong className="auth-email-emphasis">{resetEmail.trim()}</strong>, a 6-digit
                  code has been sent.
                </p>

                <div className="auth-form">
                  <div
                    key={otpShakeKey > 0 ? `otp-shake-${otpShakeKey}` : "otp-idle"}
                    className={`auth-otp-grid ${otpShakeKey > 0 ? "is-shaking" : ""} ${
                      otpError ? "is-error" : ""
                    }`.trim()}
                    onPaste={handleOtpPaste}
                    role="group"
                    aria-label="6-digit verification code"
                  >
                    {otpDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete={idx === 0 ? "one-time-code" : "off"}
                        maxLength={6}
                        value={digit}
                        disabled={otpPhase === "verifying"}
                        aria-label={`Digit ${idx + 1} of 6`}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        onFocus={(e) => e.target.select()}
                        className={`auth-otp-box tabular ${digit ? "is-filled" : ""}`.trim()}
                      />
                    ))}
                  </div>

                  {otpPhase === "verifying" && (
                    <div className="auth-otp-status" aria-live="polite">
                      <span className="auth-otp-spinner" aria-hidden="true" />
                      <span>Verifying code...</span>
                    </div>
                  )}

                  {otpError && (
                    <p className="field-error" role="alert">
                      {otpError}
                    </p>
                  )}

                  <div className="auth-otp-footer">
                    {resendCooldown > 0 ? (
                      <span className="auth-cooldown-text tabular">
                        Resend code in {resendCooldown}s
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendCode}
                        className="auth-inline-link auth-inline-link--accent"
                      >
                        {otpExpired ? "Request a new code" : "Resend code"}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setOtpError("");
                        setStep("forgot-email");
                      }}
                      className="auth-inline-link"
                    >
                      Change email
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* === RESET STEP 3: NEW PASSWORD === */}
            {step === "forgot-reset" && (
              <div key="forgot-reset" className="auth-step-enter">
                <div className="auth-step-kicker">Step 3 of 3</div>
                <h1 className="auth-heading">Choose a new password</h1>
                <p className="auth-subhead">
                  Updating your password will sign out all other active sessions.
                </p>

                <form onSubmit={handleResetPasswordSubmit} className="auth-form">
                  <div className="field">
                    <label htmlFor="auth-new-password" className="field-label">
                      New password
                    </label>
                    <PasswordInput
                      id="auth-new-password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (resetError) setResetError("");
                      }}
                      placeholder="Create a strong password"
                      autoComplete="new-password"
                      hasError={Boolean(resetError)}
                      shakeKey={resetShakeKey}
                      capsLockOn={capsLockOn}
                      onCapsLockChange={setCapsLockOn}
                    />
                    <PasswordStrengthMeter password={newPassword} />
                  </div>

                  <div className="field">
                    <label htmlFor="auth-confirm-password" className="field-label">
                      Confirm password
                    </label>
                    <PasswordInput
                      id="auth-confirm-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (resetError) setResetError("");
                      }}
                      placeholder="Re-enter new password"
                      autoComplete="new-password"
                      hasError={passwordsMismatch}
                      shakeKey={passwordsMismatch ? resetShakeKey : 0}
                      capsLockOn={false}
                    />
                    {confirmPassword.length > 0 && (
                      <span
                        className={`auth-match-hint ${passwordsMatch ? "is-match" : "is-mismatch"}`.trim()}
                        aria-live="polite"
                      >
                        {passwordsMatch ? (
                          <>
                            <IconCheck size={12} />
                            <span>Passwords match</span>
                          </>
                        ) : (
                          <span>Passwords do not match</span>
                        )}
                      </span>
                    )}
                  </div>

                  {resetError && (
                    <div className="auth-error-stack" role="alert">
                      <p className="field-error">{resetError}</p>
                      {!resetToken && (
                        <button
                          type="button"
                          onClick={() => enterForgotFlow(resetEmail)}
                          className="auth-inline-link auth-inline-link--accent"
                        >
                          Request a new verification code
                        </button>
                      )}
                    </div>
                  )}

                  <MorphSubmitButton
                    type="submit"
                    status={resetSubmitPhase}
                    disabled={!newPwStats.isValid || !passwordsMatch || !resetToken}
                    idleLabel="Update password"
                    doneLabel="Password updated"
                    errorLabel="Retry update"
                    fullWidth
                    className="auth-submit-morph"
                  />
                </form>
              </div>
            )}

            {/* === RESET SUCCESS === */}
            {step === "forgot-success" && (
              <div key="forgot-success" className="auth-step-enter">
                <div className="auth-reset-success" role="status" aria-live="polite">
                  <div className="auth-reset-success-icon">
                    <IconShieldCheck size={24} />
                  </div>
                  <h1 className="auth-heading">Password updated</h1>
                  <p className="auth-subhead" style={{ marginBottom: "20px" }}>
                    Password updated — all other sessions signed out. Returning you to Sign in...
                  </p>
                  <button
                    type="button"
                    onClick={() => returnToSignIn(resetEmail)}
                    className="btn-primary t-press"
                    style={{ width: "100%" }}
                  >
                    Sign in now
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        <BackstageStage variant="login" />
      </main>
    </div>
  );
}
