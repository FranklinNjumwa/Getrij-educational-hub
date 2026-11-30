"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { authApi } from "@/lib/api";
import { hubForRole } from "@/lib/library";
import ThemeToggle from "@/components/ThemeToggle";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) { setError("Please enter a valid email address."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }

    setLoading(true);
    try {
      const { token, user } = await authApi.login(email, password);
      localStorage.setItem("getrij_token", token);
      localStorage.setItem("getrij_user", JSON.stringify(user));

      router.push(next || hubForRole(user.role));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden bg-grid"
      style={{ background: "var(--bg-page)" }}>

      {/* Theme toggle — top right */}
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>

      {/* Glow orbs */}
      <div className="absolute top-0 left-1/3 w-96 h-96 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(16,185,129,0.08) 0%, transparent 70%)" }} />
      <div className="absolute bottom-0 right-1/3 w-80 h-80 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(245,158,11,0.06) 0%, transparent 70%)" }} />

      <div className="w-full max-w-md relative z-10 animate-fade-up">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-white text-2xl shadow-lg transition-transform group-hover:scale-105"
              style={{ background: "linear-gradient(135deg, var(--green), var(--green-dark))", boxShadow: "0 8px 24px rgba(16,185,129,0.3)" }}>
              G
            </div>
            <span className="font-display text-2xl font-black" style={{ color: "var(--text-primary)" }}>Getrij</span>
          </Link>
          <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>Kenya's Premier Educational Platform</p>
        </div>

        {/* Card */}
        <div className="rounded-3xl p-8 border" style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
          <h1 className="font-display text-2xl font-bold mb-1" style={{ color: "var(--text-primary)", fontSize: "24px" }}>Welcome back 👋</h1>
          <p className="text-sm mb-7" style={{ color: "var(--text-muted)" }}>Log in to access your resources</p>

          {error && (
            <div className="rounded-xl p-3.5 mb-5 flex items-center gap-2.5 text-sm animate-scale-in"
              style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#dc2626" }}>
              <span>⚠️</span> {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>
                Email Address
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoFocus
                className="input-dark"
              />
            </div>

            <div>
              <div className="flex justify-between mb-2">
                <label className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Password</label>
                <a href="#" className="text-xs font-medium transition-colors" style={{ color: "var(--green-dark)" }}>Forgot password?</a>
              </div>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="input-dark pr-20"
                />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors"
                  style={{ background: "var(--bg-hover)", color: "var(--text-secondary)" }}>
                  {showPw ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading}
              className="btn-green w-full justify-center py-3.5 text-base mt-2 disabled:opacity-50 disabled:cursor-not-allowed">
              {loading ? (
                <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Logging in...</>
              ) : "Log In →"}
            </button>
          </form>

          <div className="flex items-center gap-4 my-6">
            <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
            <span className="text-xs" style={{ color: "var(--text-faint)" }}>or continue with</span>
            <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: "G", label: "Google", note: "Coming soon" },
              { icon: "📱", label: "Phone OTP", note: "Coming soon" },
            ].map(opt => (
              <button key={opt.label}
                className="relative group rounded-xl py-3 text-sm font-semibold flex items-center justify-center gap-2 border transition-all"
                style={{ background: "var(--bg-surface-alt)", borderColor: "var(--border)", color: "var(--text-secondary)" }}>
                <span className="font-black">{opt.icon}</span> {opt.label}
                <span className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded-full text-[9px] font-black text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ background: "var(--gold)" }}>SOON</span>
              </button>
            ))}
          </div>

          <p className="text-center text-sm mt-6" style={{ color: "var(--text-muted)" }}>
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-bold transition-colors" style={{ color: "var(--green-dark)" }}>
              Sign up free →
            </Link>
          </p>
        </div>

        <p className="text-center text-xs mt-6" style={{ color: "var(--text-faint)" }}>
          By logging in you agree to Getrij&apos;s Terms of Service
        </p>
      </div>
    </main>
  );
}
