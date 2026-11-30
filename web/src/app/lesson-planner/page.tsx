"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authApi, lessonPlansApi, type User, type LessonPlan, type LessonPlanContent, type AcademyTier } from "@/lib/api";
import LessonPlanEditor from "@/components/LessonPlanEditor";
import UpgradePrompt from "@/components/UpgradePrompt";
import TierBadge from "@/components/TierBadge";

const GRADES = ["PP1","PP2","Grade 7","Grade 8","Grade 9","Form 1","Form 2","Form 3","Form 4"];
const SUBJECTS = ["Mathematics","English","Kiswahili","Science","Social Studies","CRE","Physics","Chemistry","Biology","History","Geography","Business Studies"];

export default function LessonPlannerPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [userTier, setUserTier] = useState<AcademyTier>("FREE");
  const [tierExpiresAt, setTierExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tierInsufficient, setTierInsufficient] = useState(false);

  const [form, setForm] = useState({ grade: "", subject: "", topic: "", durationMins: "40" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<{ msg: string; retryable: boolean } | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<LessonPlanContent | null>(null);
  const [savedPlanId, setSavedPlanId] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const [savedPlans, setSavedPlans] = useState<LessonPlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(false);

  const load = useCallback(async () => {
    const token = localStorage.getItem("getrij_token");
    if (!token) { router.push("/login?next=/lesson-planner"); return; }
    setLoading(true);
    try {
      const [meData, tierData] = await Promise.all([
        authApi.me(),
        fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/academy/subscribe/my-tier`, {
          headers: { Authorization: `Bearer ${token}` }
        }).then(r => r.json()).catch(() => ({ academyTier: "FREE", academyTierExpiresAt: null })),
      ]);
      if (!["TEACHER","ADMIN","SUPER_ADMIN"].includes(meData.user.role)) { router.push("/student-hub"); return; }
      setUser(meData.user);
      const tier: AcademyTier = tierData.academyTier ?? "FREE";
      setUserTier(tier);
      setTierExpiresAt(tierData.academyTierExpiresAt ?? null);
      const tierRank: Record<string, number> = { FREE: 0, BASIC: 1, TEACHER: 2, PREMIUM: 3 };
      if (tierRank[tier] < 3) { setTierInsufficient(true); setLoading(false); return; }
      // Load saved plans
      setPlansLoading(true);
      lessonPlansApi.list().then(d => setSavedPlans(d.plans ?? [])).finally(() => setPlansLoading(false));
    } catch {
      localStorage.removeItem("getrij_token");
      router.push("/login?next=/lesson-planner");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { load(); }, [load]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.grade) e.grade = "Select a grade";
    if (!form.subject) e.subject = "Select a subject";
    if (!form.topic.trim() || form.topic.trim().length > 150) e.topic = "Topic must be 1–150 characters";
    const dur = parseInt(form.durationMins);
    if (!Number.isInteger(dur) || dur < 20 || dur > 120) e.durationMins = "Duration must be 20–120 minutes";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleGenerate = async () => {
    if (!validate()) return;
    setGenerating(true); setGenError(null);
    try {
      const res = await fetch("/api/lesson-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grade: form.grade, subject: form.subject, topic: form.topic.trim(), durationMins: parseInt(form.durationMins) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGenError({ msg: data.error || "Generation failed. Please try again.", retryable: data.retryable ?? true });
        return;
      }
      setGeneratedPlan(data.plan);
      setSavedPlanId(null); setSavedAt(null);
    } catch {
      setGenError({ msg: "Network error. Please check your connection and try again.", retryable: true });
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!generatedPlan) return;
    setSaving(true); setSaveMsg("");
    try {
      if (savedPlanId) {
        await lessonPlansApi.update(savedPlanId, { content: generatedPlan });
      } else {
        const res = await lessonPlansApi.create({ grade: form.grade, subject: form.subject, topic: form.topic.trim(), durationMins: parseInt(form.durationMins), content: generatedPlan });
        setSavedPlanId(res.plan.id);
      }
      const now = new Date().toISOString();
      setSavedAt(now);
      setSaveMsg("Plan saved successfully!");
      lessonPlansApi.list().then(d => setSavedPlans(d.plans ?? []));
    } catch {
      setSaveMsg("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div style={{ minHeight: "100vh", background: "var(--black)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div className="animate-spin" style={{ width: 40, height: 40, border: "3px solid var(--green)", borderTopColor: "transparent", borderRadius: "50%" }} />
    </div>
  );

  if (tierInsufficient) return (
    <div style={{ minHeight: "100vh", background: "var(--black)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <UpgradePrompt requiredTier="PREMIUM" mode="inline" onClose={() => router.push("/teacher-hub")} />
    </div>
  );

  return (
    <main style={{ minHeight: "100vh", background: "var(--black)" }}>
      <nav style={{ background: "rgba(10,10,10,0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--black-border)", position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "14px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
            <div style={{ width: 36, height: 36, borderRadius: 12, background: "var(--green)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 18, color: "var(--black)" }}>G</div>
            <span className="font-display" style={{ fontSize: 18, fontWeight: 800, color: "var(--white)" }}>Getrij</span>
          </Link>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <TierBadge tier={userTier} expiresAt={tierExpiresAt} size="sm" />
            <Link href="/teacher-hub" style={{ fontSize: 13, color: "var(--white-muted)", textDecoration: "none" }}>← Teacher Hub</Link>
          </div>
        </div>
      </nav>

      <div style={{ maxWidth: 1000, margin: "0 auto", padding: "40px 24px" }}>
        <div style={{ marginBottom: 32, textAlign: "center" }}>
          <div className="badge-green" style={{ display: "inline-flex", marginBottom: 12 }}>Premium Feature · AI-Powered</div>
          <h1 className="font-display" style={{ fontSize: 36, fontWeight: 900, color: "var(--white)", marginBottom: 8 }}>✨ AI Lesson Planner</h1>
          <p style={{ fontSize: 15, color: "var(--white-muted)" }}>Generate CBC-aligned lesson plans in seconds — powered by Claude AI</p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>
          {/* Form */}
          <div style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 20, padding: 24 }}>
            <h2 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16, marginBottom: 20 }}>Lesson Details</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--white-muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>Grade *</label>
                <select value={form.grade} onChange={e => setForm(f => ({ ...f, grade: e.target.value }))} className="input-dark">
                  <option value="">Select grade...</option>
                  {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
                {errors.grade && <p style={{ fontSize: 11, color: "#fca5a5", marginTop: 4 }}>{errors.grade}</p>}
              </div>
              <div>
                <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--white-muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>Subject *</label>
                <select value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} className="input-dark">
                  <option value="">Select subject...</option>
                  {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                {errors.subject && <p style={{ fontSize: 11, color: "#fca5a5", marginTop: 4 }}>{errors.subject}</p>}
              </div>
              <div>
                <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--white-muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>Topic * (max 150 chars)</label>
                <input type="text" placeholder="e.g. Direct and Indirect Speech" value={form.topic} maxLength={150} onChange={e => setForm(f => ({ ...f, topic: e.target.value }))} className="input-dark" />
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  {errors.topic && <p style={{ fontSize: 11, color: "#fca5a5", marginTop: 4 }}>{errors.topic}</p>}
                  <p style={{ fontSize: 10, color: "var(--white-faint)", marginTop: 4, marginLeft: "auto" }}>{form.topic.length}/150</p>
                </div>
              </div>
              <div>
                <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--white-muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>Duration (20–120 min) *</label>
                <input type="number" min={20} max={120} value={form.durationMins} onChange={e => setForm(f => ({ ...f, durationMins: e.target.value }))} className="input-dark" />
                {errors.durationMins && <p style={{ fontSize: 11, color: "#fca5a5", marginTop: 4 }}>{errors.durationMins}</p>}
              </div>
            </div>

            {genError && (
              <div style={{ marginTop: 16, padding: "12px 14px", borderRadius: 12, background: "rgba(239,68,68,0.10)", border: "1px solid rgba(239,68,68,0.2)", fontSize: 13, color: "#fca5a5" }}>
                ⚠️ {genError.msg}
                {genError.retryable && <button onClick={handleGenerate} style={{ marginLeft: 8, fontWeight: 700, color: "var(--green-light)", background: "none", border: "none", cursor: "pointer", fontSize: 12 }}>Retry →</button>}
              </div>
            )}

            <button onClick={handleGenerate} disabled={generating}
              className="btn-green" style={{ width: "100%", justifyContent: "center", marginTop: 20, padding: "14px", fontSize: 15, opacity: generating ? 0.7 : 1, cursor: generating ? "not-allowed" : "pointer" }}>
              {generating
                ? <><span className="animate-spin" style={{ display: "inline-block", width: 16, height: 16, border: "2px solid rgba(0,0,0,0.3)", borderTopColor: "black", borderRadius: "50%" }} />Generating plan...</>
                : "✨ Generate Lesson Plan"
              }
            </button>
          </div>

          {/* Saved plans */}
          <div style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 20, padding: 24 }}>
            <h2 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16, marginBottom: 16 }}>My Lesson Plans ({savedPlans.length})</h2>
            {plansLoading
              ? <div style={{ textAlign: "center", padding: "32px 0" }}><div className="skeleton" style={{ height: 16, borderRadius: 8, marginBottom: 8 }} /><div className="skeleton" style={{ height: 16, borderRadius: 8, width: "70%" }} /></div>
              : savedPlans.length === 0
              ? <div style={{ textAlign: "center", padding: "32px 0", color: "var(--white-faint)", fontSize: 13 }}>
                  <p style={{ fontSize: 32, marginBottom: 8 }}>💡</p>
                  <p>Your saved plans will appear here</p>
                </div>
              : <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 400, overflowY: "auto" }}>
                  {savedPlans.map(p => (
                    <div key={p.id} style={{ padding: "12px 14px", background: "var(--black-hover)", borderRadius: 12, border: "1px solid var(--black-border)" }}>
                      <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 13, marginBottom: 2 }}>{p.topic}</p>
                      <p style={{ fontSize: 11, color: "var(--white-faint)" }}>{p.grade} · {p.subject} · {p.durationMins} min</p>
                      <p style={{ fontSize: 10, color: "var(--white-faint)", marginTop: 3 }}>Saved {new Date(p.lastModifiedAt).toLocaleDateString("en-KE")}</p>
                    </div>
                  ))}
                </div>
            }
          </div>
        </div>

        {/* Generated plan editor */}
        {generatedPlan && (
          <div style={{ marginTop: 32, background: "var(--black-card)", border: "1px solid var(--green-border)", borderRadius: 20, overflow: "hidden" }}>
            <div style={{ padding: "18px 24px", borderBottom: "1px solid var(--black-border)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(16,185,129,0.05)" }}>
              <div>
                <h2 className="font-display" style={{ fontWeight: 800, color: "var(--white)", fontSize: 18 }}>Generated Lesson Plan</h2>
                <p style={{ fontSize: 13, color: "var(--white-muted)", marginTop: 2 }}>{form.grade} · {form.subject} · {form.topic} · {form.durationMins} min</p>
              </div>
              {saveMsg && <p style={{ fontSize: 12, fontWeight: 700, color: saveMsg.includes("Failed") ? "#fca5a5" : "var(--green-light)" }}>{saveMsg}</p>}
            </div>
            <div style={{ padding: 24 }}>
              <LessonPlanEditor plan={generatedPlan} savedAt={savedAt} saving={saving} onChange={setGeneratedPlan} onSave={handleSave} />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
