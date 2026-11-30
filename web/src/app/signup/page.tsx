"use client";
import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authApi } from "@/lib/api";
import ThemeToggle from "@/components/ThemeToggle";

const ROLES = [
  { role: "STUDENT", icon: "🎓", label: "Student", desc: "I want to study and access learning resources" },
  { role: "PARENT", icon: "👨‍👩‍👧", label: "Parent", desc: "I want to support my child's learning" },
  { role: "TEACHER", icon: "📚", label: "Teacher", desc: "I want to upload and share resources" },
];

function pwStrength(pw: string) {
  if (!pw) return { label: "", score: 0, color: "" };
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 10) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  if (s <= 1) return { label: "Weak", score: s, color: "#ef4444" };
  if (s <= 2) return { label: "Fair", score: s, color: "var(--gold)" };
  if (s <= 3) return { label: "Good", score: s, color: "var(--green)" };
  return { label: "Strong", score: s, color: "var(--green-dark)" };
}

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [role, setRole] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "", level: "" });
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const strength = useMemo(() => pwStrength(form.password), [form.password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) { setError("Full name is required."); return; }
    if (!form.email.includes("@")) { setError("Please enter a valid email."); return; }
    if (form.password.length < 6) { setError("Password must be at least 6 characters."); return; }
    if (form.password !== form.confirm) { setError("Passwords do not match."); return; }

    setLoading(true);
    try {
      const { token, user } = await authApi.register({
        name: form.name,
        email: form.email,
        password: form.password,
        phone: form.phone ? `+254${form.phone}` : undefined,
        role,
      });
      localStorage.setItem("getrij_token", token);
      localStorage.setItem("getrij_user", JSON.stringify(user));
      router.push("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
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

      <div className="absolute top-0 right-1/3 w-96 h-96 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(16,185,129,0.08) 0%, transparent 70%)" }} />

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
          <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>Create your free account today</p>
        </div>

        {/* Steps */}
        <div className="flex items-center justify-center gap-3 mb-8">
          {[1, 2].map(s => (
            <div key={s} className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-sm transition-all ${
                step > s ? "text-white" : step === s ? "text-white" : "border"
              }`} style={{
                background: step > s ? "var(--green)" : step === s ? "var(--green)" : "transparent",
                borderColor: "var(--border)",
                color: step < s ? "var(--text-faint)" : "white",
              }}>
                {step > s ? "✓" : s}
              </div>
              {s < 2 && <div className="w-14 h-0.5 rounded-full transition-all"
                style={{ background: step > s ? "var(--green)" : "var(--border)" }} />}
            </div>
          ))}
        </div>

        <div className="rounded-3xl p-8 border" style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>

          {/* Step 1 — Role */}
          {step === 1 && (
            <div>
              <h1 className="font-display text-2xl font-bold mb-1" style={{ color: "var(--text-primary)", fontSize: "24px" }}>Who are you?</h1>
              <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>Choose your role to personalise your experience</p>

              <div className="space-y-3 mb-8">
                {ROLES.map(r => (
                  <button key={r.role} onClick={() => setRole(r.role)}
                    className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left"
                    style={{
                      borderColor: role === r.role ? "var(--green)" : "var(--border)",
                      background: role === r.role ? "rgba(16,185,129,0.08)" : "transparent",
                    }}>
                    <span className="text-3xl">{r.icon}</span>
                    <div className="flex-1">
                      <p className="font-bold" style={{ color: "var(--text-primary)" }}>{r.label}</p>
                      <p className="text-sm" style={{ color: "var(--text-muted)" }}>{r.desc}</p>
                    </div>
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0`}
                      style={{
                        borderColor: role === r.role ? "var(--green)" : "var(--border)",
                        background: role === r.role ? "var(--green)" : "transparent",
                      }}>
                      {role === r.role && <span className="text-xs font-black text-white">✓</span>}
                    </div>
                  </button>
                ))}
              </div>

              <button onClick={() => role && setStep(2)} disabled={!role}
                className="btn-green w-full justify-center py-3.5 text-base disabled:opacity-40 disabled:cursor-not-allowed">
                Continue →
              </button>
              <p className="text-center text-sm mt-6" style={{ color: "var(--text-muted)" }}>
                Already have an account?{" "}
                <Link href="/login" className="font-bold" style={{ color: "var(--green-dark)" }}>Log in</Link>
              </p>
            </div>
          )}

          {/* Step 2 — Details */}
          {step === 2 && (
            <div>
              <button onClick={() => setStep(1)} className="flex items-center gap-1 text-sm font-semibold mb-5 transition-colors"
                style={{ color: "var(--text-muted)" }}
                onMouseEnter={e => (e.currentTarget.style.color = "var(--text-secondary)")}
                onMouseLeave={e => (e.currentTarget.style.color = "var(--text-muted)")}>
                ← Back
              </button>
              <h1 className="font-display text-2xl font-bold mb-1" style={{ color: "var(--text-primary)", fontSize: "24px" }}>Create your account</h1>
              <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>
                Signing up as a <span className="font-bold" style={{ color: "var(--green-dark)" }}>
                  {ROLES.find(r => r.role === role)?.label}
                </span>
              </p>

              {error && (
                <div className="rounded-xl p-3.5 mb-5 flex items-center gap-2.5 text-sm animate-scale-in"
                  style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#dc2626" }}>
                  <span>⚠️</span> {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>Full Name</label>
                  <input type="text" placeholder="John Kamau" value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })} required autoFocus className="input-dark" />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>Email Address</label>
                  <input type="email" placeholder="you@example.com" value={form.email}
                    onChange={e => setForm({ ...form, email: e.target.value })} required className="input-dark" />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>Phone (optional)</label>
                  <div className="flex gap-2">
                    <div className="rounded-xl px-3 py-3 text-sm font-semibold shrink-0"
                      style={{ background: "var(--bg-surface-alt)", border: "1.5px solid var(--border)", color: "var(--text-faint)" }}>
                      +254
                    </div>
                    <input type="tel" placeholder="7XX XXX XXX" value={form.phone}
                      onChange={e => setForm({ ...form, phone: e.target.value })} className="input-dark flex-1" />
                  </div>
                </div>

                {role === "STUDENT" && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>Education Level</label>
                    <select value={form.level} onChange={e => setForm({ ...form, level: e.target.value })} className="input-dark"
                      style={{ cursor: "pointer" }}>
                      <option value="">Select your level</option>
                      <option value="pre-primary">Pre-Primary (PP1/PP2)</option>
                      <option value="jss">Junior Secondary (Grade 7–9)</option>
                      <option value="secondary">Secondary (Form 1–4)</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>Password</label>
                  <div className="relative">
                    <input type={showPw ? "text" : "password"} placeholder="Min. 6 characters" value={form.password}
                      onChange={e => setForm({ ...form, password: e.target.value })} required className="input-dark pr-20" />
                    <button type="button" onClick={() => setShowPw(!showPw)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold px-2.5 py-1.5 rounded-lg"
                      style={{ background: "var(--bg-hover)", color: "var(--text-secondary)" }}>
                      {showPw ? "HIDE" : "SHOW"}
                    </button>
                  </div>
                  {form.password && (
                    <div className="mt-2">
                      <div className="flex gap-1 mb-1">
                        {[1,2,3,4].map(i => (
                          <div key={i} className="h-1.5 flex-1 rounded-full transition-all"
                            style={{ background: strength.score >= i ? strength.color : "var(--bg-hover)" }} />
                        ))}
                      </div>
                      <p className="text-xs font-semibold" style={{ color: strength.color }}>{strength.label} password</p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>Confirm Password</label>
                  <div className="relative">
                    <input type={showConfirm ? "text" : "password"} placeholder="Re-enter password" value={form.confirm}
                      onChange={e => setForm({ ...form, confirm: e.target.value })} required
                      className="input-dark pr-20"
                      style={{ borderColor: form.confirm && form.confirm !== form.password ? "rgba(239,68,68,0.5)" : undefined }} />
                    <button type="button" onClick={() => setShowConfirm(!showConfirm)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold px-2.5 py-1.5 rounded-lg"
                      style={{ background: "var(--bg-hover)", color: "var(--text-secondary)" }}>
                      {showConfirm ? "HIDE" : "SHOW"}
                    </button>
                  </div>
                  {form.confirm && form.confirm !== form.password && (
                    <p className="text-xs mt-1" style={{ color: "#dc2626" }}>Passwords don&apos;t match</p>
                  )}
                </div>

                <button type="submit" disabled={loading}
                  className="btn-green w-full justify-center py-3.5 text-base mt-2 disabled:opacity-50 disabled:cursor-not-allowed">
                  {loading ? (
                    <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Creating account...</>
                  ) : "Create Free Account →"}
                </button>
              </form>

              <p className="text-center text-sm mt-6" style={{ color: "var(--text-muted)" }}>
                Already have an account?{" "}
                <Link href="/login" className="font-bold" style={{ color: "var(--green-dark)" }}>Log in</Link>
              </p>
            </div>
          )}
        </div>

        <p className="text-center text-xs mt-6" style={{ color: "var(--text-faint)" }}>
          By signing up you agree to Getrij&apos;s Terms of Service and Privacy Policy
        </p>
      </div>
    </main>
  );
}
