"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { registerSocialPilotUser } from "../lib/socialpilot-api";

export default function SignupPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signupKey, setSignupKey] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSignup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (password.length < 12) {
      setError("Your password must contain at least 12 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    if (!signupKey.trim()) {
      setError("Enter your private signup key.");
      return;
    }

    try {
      setLoading(true);

      await registerSocialPilotUser(
        name.trim(),
        email.trim(),
        password,
        signupKey.trim()
      );

      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create your account. Please try again."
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

        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-gradient-to-br from-[#102F66] via-[#0B2454] to-[#071D49] p-12 lg:flex">
          <div className="pointer-events-none absolute -right-24 top-32 h-72 w-72 rounded-full border border-blue-300/10" />
          <div className="pointer-events-none absolute -right-12 top-44 h-48 w-48 rounded-full border border-blue-300/10" />

          <div>
            <Link href="/login" className="inline-flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2563EB] text-2xl font-black text-white shadow-lg">
                P
              </div>
              <span className="text-2xl font-bold tracking-tight text-white">
                Post<span className="text-[#60A5FA]">Pilot</span> MCP
              </span>
            </Link>

            <div className="relative mt-28">
              <p className="mb-5 text-xs font-bold uppercase tracking-[0.25em] text-[#93C5FD]">
                Private workspace
              </p>

              <h1 className="text-5xl font-bold leading-[1.15] tracking-tight text-white">
                One assistant.
                <br />
                Multiple platforms.
                <br />
                <span className="text-[#60A5FA]">One workspace.</span>
              </h1>

              <p className="mt-7 max-w-[370px] text-base leading-8 text-blue-100/80">
                Create your private PostPilot MCP account and manage your
                connected social media platforms from one place.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-6 backdrop-blur-sm">
            <p className="text-sm font-semibold text-white">
              <span className="text-[#60A5FA]">◆</span> Private registration
            </p>
            <p className="mt-2 text-sm leading-6 text-blue-100/75">
              Account creation is protected by a private signup key.
              Only authorized users can register.
            </p>
          </div>
        </section>

        <section className="sp-auth-form flex items-center bg-[#0B2454] p-7 sm:p-10 lg:p-12">
          <div className="mx-auto w-full max-w-[390px]">

            <Link
              href="/login"
              className="mb-8 inline-flex items-center gap-3 lg:hidden"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-xl font-black text-white">
                P
              </div>
              <span className="text-xl font-bold text-white">
                Post<span className="text-[#60A5FA]">Pilot</span> MCP
              </span>
            </Link>

            <div className="mb-7">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#93C5FD]">
                Private account registration
              </p>

              <h2 className="text-3xl font-bold tracking-tight text-white">
                Create account
              </h2>

              <p className="mt-3 text-sm leading-6 text-blue-100/80">
                Enter your details and private signup key to get started.
              </p>
            </div>

            <form onSubmit={handleSignup} className="sp-auth-fields space-y-4">

              <div>
                <label htmlFor="signup-name" className="mb-2 block text-sm font-semibold text-blue-50">
                  Full name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={80}
                  required
                  className="sp-auth-input h-12 w-full rounded-xl border border-blue-200/25 bg-[#071D49] px-4 text-sm text-white outline-none transition placeholder:text-blue-100/55 focus:border-[#60A5FA] focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label htmlFor="signup-email" className="mb-2 block text-sm font-semibold text-blue-50">
                  Email address
                </label>
                <input
                  id="signup-email"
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
                <label htmlFor="signup-password" className="mb-2 block text-sm font-semibold text-blue-50">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 12 characters"
                    autoComplete="new-password"
                    minLength={12}
                    maxLength={128}
                    required
                    className="sp-auth-input h-12 w-full rounded-xl border border-blue-200/25 bg-[#071D49] px-4 pr-16 text-sm text-white outline-none transition placeholder:text-blue-100/55 focus:border-[#60A5FA] focus:ring-2 focus:ring-blue-500/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#93C5FD] hover:text-white"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="signup-confirm" className="mb-2 block text-sm font-semibold text-blue-50">
                  Confirm password
                </label>
                <input
                  id="signup-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                  className="sp-auth-input h-12 w-full rounded-xl border border-blue-200/25 bg-[#071D49] px-4 text-sm text-white outline-none transition placeholder:text-blue-100/55 focus:border-[#60A5FA] focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label htmlFor="signup-key" className="mb-2 block text-sm font-semibold text-blue-50">
                  Private signup key
                </label>
                <input
                  id="signup-key"
                  type="password"
                  value={signupKey}
                  onChange={(e) => setSignupKey(e.target.value)}
                  placeholder="Enter your private key"
                  autoComplete="off"
                  required
                  className="sp-auth-input h-12 w-full rounded-xl border border-blue-200/25 bg-[#071D49] px-4 text-sm text-white outline-none transition placeholder:text-blue-100/55 focus:border-[#60A5FA] focus:ring-2 focus:ring-blue-500/30"
                />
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
                {loading ? "Creating account..." : "Create private account"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-blue-100/75">
              Already have an account?{" "}
              <Link href="/login" className="font-bold text-[#60A5FA] hover:text-white">
                Sign in
              </Link>
            </p>

            <p className="mt-6 text-center text-[11px] text-blue-100/65">
              © 2026 PostPilot MCP. All rights reserved.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
