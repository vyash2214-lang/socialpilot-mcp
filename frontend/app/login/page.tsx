"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginSocialPilotUser } from "../lib/socialpilot-api";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);
      await loginSocialPilotUser(email.trim(), password);
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="sp-auth-page relative flex min-h-screen items-center justify-center overflow-hidden bg-[#071D49] px-5 py-10 text-white">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-blue-500/15 blur-[150px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[500px] w-[500px] rounded-full bg-blue-400/15 blur-[150px]" />

      <div className="sp-auth-card relative z-10 grid w-full max-w-[1080px] overflow-hidden rounded-[28px] border border-white/10 bg-[#0B2454] shadow-2xl lg:grid-cols-2">
        {/* Branding */}
        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-gradient-to-br from-[#102F66] via-[#0B2454] to-[#071D49] p-12 lg:flex">
          <div className="pointer-events-none absolute -right-24 top-32 h-72 w-72 rounded-full border border-blue-300/10" />
          <div className="pointer-events-none absolute -right-12 top-44 h-48 w-48 rounded-full border border-blue-300/10" />

          <div>
            <Link href="/login" className="inline-flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2563EB] text-2xl font-black text-white shadow-lg shadow-blue-900/30">
                S
              </div>
              <span className="text-2xl font-bold tracking-tight text-white">
                Social<span className="text-[#60A5FA]">Pilot</span>
              </span>
            </Link>

            <div className="relative mt-28">
              <p className="mb-5 text-xs font-bold uppercase tracking-[0.25em] text-[#93C5FD]">
                Welcome back
              </p>

              <h1 className="text-5xl font-bold leading-[1.15] tracking-tight text-white">
                Your workflow.
                <br />
                Your content.
                <br />
                <span className="text-[#60A5FA]">Your control.</span>
              </h1>

              <p className="mt-7 max-w-[370px] text-base leading-8 text-blue-100/80">
                Return to your SocialPilot workspace and continue managing
                your social media presence from one place.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-6 backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/20 text-lg text-blue-200">
                ✦
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  Your social workspace
                </p>
                <p className="mt-1 text-xs text-blue-100/75">
                  Everything connected in one place.
                </p>
              </div>
            </div>

            <p className="mt-5 text-sm leading-6 text-blue-100/75">
              Plan, organize, publish and manage your social media workflow
              with SocialPilot.
            </p>
          </div>
        </section>

        {/* Login form */}
        <section className="sp-auth-form flex items-center bg-[#0B2454] p-7 sm:p-10 lg:p-12">
          <div className="mx-auto w-full max-w-[390px]">
            <Link
              href="/login"
              className="mb-10 inline-flex items-center gap-3 lg:hidden"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-xl font-black text-white">
                S
              </div>
              <span className="text-xl font-bold text-white">
                Social<span className="text-[#60A5FA]">Pilot</span>
              </span>
            </Link>

            <div className="mb-9">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#93C5FD]">
                Sign in to your workspace
              </p>

              <h2 className="text-3xl font-bold tracking-tight text-white">
                Welcome back
              </h2>

              <p className="mt-3 text-sm leading-6 text-blue-100/80">
                Enter your credentials to access your account.
              </p>
            </div>

            <form onSubmit={handleLogin} className="sp-auth-fields space-y-5">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-2 block text-sm font-semibold text-blue-50"
                >
                  Email address
                </label>

                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  className="sp-auth-input h-12 w-full rounded-xl border border-blue-200/25 bg-[#071D49] px-4 text-sm text-white outline-none transition placeholder:text-blue-100/55 focus:border-[#60A5FA] focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-2 block text-sm font-semibold text-blue-50"
                >
                  Password
                </label>

                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="sp-auth-input h-12 w-full rounded-xl border border-blue-200/25 bg-[#071D49] px-4 pr-16 text-sm text-white outline-none transition placeholder:text-blue-100/55 focus:border-[#60A5FA] focus:ring-2 focus:ring-blue-500/30"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#93C5FD] transition hover:text-white"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-3 text-sm font-medium text-red-200"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="sp-auth-submit h-12 w-full rounded-xl bg-[#2563EB] text-sm font-bold text-white shadow-lg shadow-blue-950/30 transition hover:bg-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-2 focus:ring-offset-[#0B2454] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-blue-100/75">
              Need an account?{" "}
              <Link
                href="/signup"
                className="font-bold text-[#60A5FA] transition hover:text-white"
              >
                Private signup
              </Link>
            </p>

            <p className="mt-8 text-center text-[11px] text-blue-100/65">
              © 2026 SocialPilot. All rights reserved.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}