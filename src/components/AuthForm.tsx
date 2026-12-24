"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function AuthForm({
  mode,
  googleEnabled,
}: {
  mode: "login" | "signup";
  googleEnabled: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/home";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.includes("@")) {
      setError("Enter a valid email");
      return;
    }
    if (password.length < 8) {
      setError("Password must be 8+ characters");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signup") {
        const res = await authClient.signUp.email({
          name: name.trim() || email.split("@")[0] || "Diner",
          email: email.trim(),
          password,
        });
        if (res.error) {
          const msg = res.error.message?.toLowerCase() ?? "";
          setError(
            msg.includes("exist") || msg.includes("already")
              ? "This email is already registered. Log in instead."
              : "Could not create account. Check your details and try again.",
          );
          return;
        }
        router.push("/onboarding");
        router.refresh();
      } else {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          if (res.error.status === 429) {
            setError("Too many tries. Please wait a minute.");
          } else {
            setError("Wrong email or password.");
          }
          return;
        }
        const safeNext = nextPath.startsWith("/") ? nextPath : "/home";
        router.push(safeNext);
        router.refresh();
      }
    } catch {
      setError("Connection error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: mode === "signup" ? "/onboarding" : nextPath,
      });
    } catch {
      setError("Google sign-in did not finish. Use email instead.");
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <Link
        href="/"
        className="mb-8 inline-block text-2xl font-bold tracking-tight text-[var(--brand)]"
      >
        Twiggy
      </Link>

      <div
        className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <h1 className="text-2xl font-bold text-[var(--ink)]">
          {mode === "signup" ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          {mode === "signup"
            ? "Save your diet and allergens once for safe ordering."
            : "Log in to browse restaurants or ask Genie."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {mode === "signup" && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-sm font-medium text-[var(--ink)]"
              >
                Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="h-11 w-full rounded-[10px] border border-[var(--line)] px-3 text-base text-[var(--ink)]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-sm font-medium text-[var(--ink)]"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-[10px] border border-[var(--line)] px-3 text-base text-[var(--ink)]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-sm font-medium text-[var(--ink)]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="h-11 w-full rounded-[10px] border border-[var(--line)] pl-3 pr-11 text-base text-[var(--ink)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-[var(--ink-muted)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-[var(--error-tint)] px-3 py-2.5 text-sm font-medium text-[var(--error)]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center rounded-[10px] bg-[var(--brand)] text-base font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)]"
          >
            {loading
              ? "Please wait..."
              : mode === "signup"
                ? "Sign up"
                : "Log in"}
          </button>
        </form>

        {googleEnabled && (
          <div className="mt-4">
            <div className="my-4 flex items-center gap-3 text-xs text-[var(--ink-muted)]">
              <div className="h-px flex-1 bg-[var(--line)]" />
              <span>or</span>
              <div className="h-px flex-1 bg-[var(--line)]" />
            </div>
            <button
              type="button"
              onClick={handleGoogle}
              className="flex h-11 w-full items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)]"
            >
              Continue with Google
            </button>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-[var(--ink-muted)]">
          {mode === "signup" ? (
            <>
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-[var(--brand)] hover:underline">
                Log in
              </Link>
            </>
          ) : (
            <>
              New to Twiggy?{" "}
              <Link href="/signup" className="font-semibold text-[var(--brand)] hover:underline">
                Sign up
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
