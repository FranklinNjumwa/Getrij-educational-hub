"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authApi, teacherApi, lessonPlansApi, type User, type Resource, type ResourcePack, type LessonPlan, type AcademyTier } from "@/lib/api";
import TierBadge from "@/components/TierBadge";
import UpgradePrompt from "@/components/UpgradePrompt";
import CurriculumLabel from "@/components/CurriculumLabel";

const TABS = [
  { id: "overview",  icon: "🏠", label: "Overview" },
  { id: "packs",     icon: "📚", label: "My Packs" },
  { id: "schemes",   icon: "🗓️", label: "Schemes" },
  { id: "assessments", icon: "📝", label: "Assessments" },
  { id: "plans",     icon: "💡", label: "Lesson Plans" },
];

export default function TeacherHubPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [userTier, setUserTier] = useState<AcademyTier>("FREE");
  const [tierExpiresAt, setTierExpiresAt] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [packs, setPacks] = useState<ResourcePack[]>([]);
  const [schemes, setSchemes] = useState<Resource[]>([]);
  const [assessments, setAssessments] = useState<Resource[]>([]);
  const [plans, setPlans] = useState<LessonPlan[]>([]);
  const [tierInsufficient, setTierInsufficient] = useState(false);

  const load = useCallback(async () => {
    const token = localStorage.getItem("getrij_token");
    if (!token) { router.push("/login?next=/teacher-hub"); return; }
    setLoading(true);
    try {
      const [meData, tierData] = await Promise.all([
        authApi.me(),
        fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/academy/subscribe/my-tier`, {
          headers: { Authorization: `Bearer ${token}` }
        }).then(r => r.json()).catch(() => ({ academyTier: "FREE", academyTierExpiresAt: null })),
      ]);
      if (!["TEACHER", "ADMIN", "SUPER_ADMIN"].includes(meData.user.role)) {
        router.push("/student-hub"); return;
      }
      setUser(meData.user);
      const tier = tierData.academyTier ?? "FREE";
      setUserTier(tier);
      setTierExpiresAt(tierData.academyTierExpiresAt ?? null);

      const tierRank: Record<string, number> = { FREE: 0, BASIC: 1, TEACHER: 2, PREMIUM: 3 };
      if (tierRank[tier] < tierRank["TEACHER"]) {
        setTierInsufficient(true);
        setLoading(false);
        return;
      }

      const [packsData, schemesData, assessmentsData, plansData] = await Promise.allSettled([
        teacherApi.packs(),
        teacherApi.schemes(),
        teacherApi.assessments(),
        tier === "PREMIUM" ? lessonPlansApi.list() : Promise.resolve({ plans: [] }),
      ]);

      if (packsData.status === "fulfilled") setPacks((packsData.value as any).packs ?? []);
      if (schemesData.status === "fulfilled") setSchemes((schemesData.value as any).resources ?? []);
      if (assessmentsData.status === "fulfilled") setAssessments((assessmentsData.value as any).resources ?? []);
      if (plansData.status === "fulfilled") setPlans((plansData.value as any).plans ?? []);
    } catch {
      localStorage.removeItem("getrij_token");
      router.push("/login?next=/teacher-hub");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { load(); }, [load]);

  if (loading) return (
    <div style={{ minHeight: "100vh", background: "var(--black)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div className="animate-spin" style={{ width: 40, height: 40, border: "3px solid var(--green)", borderTopColor: "transparent", borderRadius: "50%", margin: "0 auto 12px" }} />
        <p style={{ color: "var(--white-faint)", fontSize: 14 }}>Loading teacher hub...</p>
      </div>
    </div>
  );

  if (tierInsufficient) return (
    <div style={{ minHeight: "100vh", background: "var(--black)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <UpgradePrompt requiredTier="TEACHER" mode="inline" />
    </div>
  );

  if (!user) return null;

  return (
    <div style={{ minHeight: "100vh", background: "var(--black)", display: "flex" }}>
      {sidebarOpen && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 40 }} onClick={() => setSidebarOpen(false)} />}

      <aside style={{
        position: "fixed", top: 0, left: 0, height: "100%", width: 240, zIndex: 50,
        background: "var(--black-soft)", borderRight: "1px solid var(--black-border)",
        display: "flex", flexDirection: "column", transition: "transform 0.3s",
        transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
      }}>
        <div style={{ padding: "16px", borderBottom: "1px solid var(--black-border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
            <div style={{ width: 32, height: 32, borderRadius: 10, background: "var(--green)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 16, color: "var(--black)" }}>G</div>
            <span className="font-display" style={{ fontSize: 16, fontWeight: 800, color: "var(--white)" }}>Getrij</span>
          </Link>
          <button onClick={() => setSidebarOpen(false)} style={{ background: "none", border: "none", color: "var(--white-muted)", fontSize: 20, cursor: "pointer" }}>×</button>
        </div>
        <div style={{ padding: "12px", borderBottom: "1px solid var(--black-border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--gold)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "var(--black)", fontSize: 16 }}>{user.name[0]}</div>
            <div>
              <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 13 }}>{user.name}</p>
              <TierBadge tier={userTier} expiresAt={tierExpiresAt} size="sm" />
            </div>
          </div>
        </div>
        <nav style={{ flex: 1, padding: "8px", display: "flex", flexDirection: "column", gap: 2 }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => { setTab(t.id); setSidebarOpen(false); }}
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, textAlign: "left", width: "100%", transition: "all 0.15s",
                background: tab === t.id ? "rgba(245,158,11,0.12)" : "transparent",
                color: tab === t.id ? "var(--gold-light)" : "var(--white-muted)",
                borderLeft: tab === t.id ? "3px solid var(--gold)" : "3px solid transparent",
              }}>
              <span>{t.icon}</span> {t.label}
            </button>
          ))}
        </nav>
        <div style={{ padding: "12px", borderTop: "1px solid var(--black-border)", display: "flex", flexDirection: "column", gap: 4 }}>
          <Link href="/lesson-planner" style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 600, color: "var(--white-muted)", textDecoration: "none" }}>✨ AI Lesson Planner</Link>
          <button onClick={() => { localStorage.removeItem("getrij_token"); localStorage.removeItem("getrij_user"); router.push("/"); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 600, color: "var(--white-faint)", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}>
            🚪 Log Out
          </button>
        </div>
      </aside>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <header style={{ background: "rgba(17,17,17,0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--black-border)", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, position: "sticky", top: 0, zIndex: 30 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={() => setSidebarOpen(true)} style={{ background: "none", border: "none", color: "var(--white-muted)", cursor: "pointer", padding: 4 }}>
              <svg width={20} height={20} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <h1 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16 }}>{TABS.find(t => t.id === tab)?.label ?? "Teacher Hub"}</h1>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <TierBadge tier={userTier} expiresAt={tierExpiresAt} size="sm" />
            <Link href="/lesson-planner" className="btn-gold" style={{ fontSize: 13, padding: "8px 16px" }}>✨ AI Planner</Link>
          </div>
        </header>

        <div style={{ flex: 1, overflowY: "auto", padding: "20px" }}>

          {tab === "overview" && (
            <div>
              <div style={{ background: "linear-gradient(135deg, rgba(245,158,11,0.10), rgba(16,185,129,0.05))", border: "1px solid rgba(245,158,11,0.2)", borderRadius: 20, padding: "20px 24px", marginBottom: 20 }}>
                <h2 className="font-display" style={{ fontSize: 22, fontWeight: 900, color: "var(--white)", marginBottom: 4 }}>Welcome, {user.name.split(" ")[0]}! 📚</h2>
                <p style={{ fontSize: 13, color: "var(--white-muted)" }}>{packs.length} teacher pack{packs.length !== 1 ? "s" : ""} · {plans.length} lesson plan{plans.length !== 1 ? "s" : ""}</p>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12, marginBottom: 24 }}>
                {TABS.filter(t => t.id !== "overview").map(t => (
                  <button key={t.id} onClick={() => setTab(t.id)} className="card" style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 16, padding: 18, textAlign: "center", cursor: "pointer" }}>
                    <div style={{ fontSize: 28, marginBottom: 8 }}>{t.icon}</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--white-muted)" }}>{t.label}</div>
                  </button>
                ))}
                <Link href="/lesson-planner" className="card" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)", borderRadius: 16, padding: 18, textAlign: "center", textDecoration: "none" }}>
                  <div style={{ fontSize: 28, marginBottom: 8 }}>✨</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--gold-light)" }}>AI Planner</div>
                </Link>
              </div>
            </div>
          )}

          {tab === "packs" && (
            <div>
              <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16, marginBottom: 16 }}>Teacher Packs ({packs.length})</h3>
              {packs.length === 0
                ? <div style={{ textAlign: "center", padding: "64px 0", background: "var(--black-card)", borderRadius: 20, border: "1px solid var(--black-border)" }}>
                    <p style={{ fontSize: 40, marginBottom: 12 }}>📚</p>
                    <p style={{ color: "var(--white-faint)", fontSize: 14 }}>No teacher packs available yet</p>
                  </div>
                : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
                    {packs.map(p => (
                      <div key={p.id} className="card" style={{ padding: 20 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                          <span style={{ fontSize: 28 }}>📚</span>
                          <span style={{ fontSize: 11, padding: "4px 10px", borderRadius: 100, background: "rgba(245,158,11,0.10)", color: "var(--gold-light)", fontWeight: 700 }}>Term {p.term}</span>
                        </div>
                        <h4 style={{ fontWeight: 700, color: "var(--white)", fontSize: 14, marginBottom: 8 }}>{p.title}</h4>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                          {p.gradeSubject?.grade?.name && <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 100, background: "var(--black-hover)", color: "var(--white-muted)", border: "1px solid var(--black-border)" }}>{p.gradeSubject.grade.name}</span>}
                          {p.gradeSubject?.subject?.name && <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 100, background: "var(--black-hover)", color: "var(--white-muted)", border: "1px solid var(--black-border)" }}>{p.gradeSubject.subject.name}</span>}
                        </div>
                        <p style={{ fontSize: 12, color: "var(--white-faint)" }}>{(p as any)._count?.items ?? 0} components</p>
                      </div>
                    ))}
                  </div>
              }
            </div>
          )}

          {tab === "schemes" && (
            <ResourceList title="Schemes of Work" items={schemes} emptyMsg="No schemes available yet" />
          )}

          {tab === "assessments" && (
            <ResourceList title="Assessment Materials" items={assessments} emptyMsg="No assessments available yet" />
          )}

          {tab === "plans" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16 }}>My Lesson Plans ({plans.length})</h3>
                {userTier === "PREMIUM"
                  ? <Link href="/lesson-planner" className="btn-green" style={{ fontSize: 13, padding: "8px 16px" }}>+ New Plan</Link>
                  : <UpgradePrompt requiredTier="PREMIUM" mode="inline" />
                }
              </div>
              {plans.length === 0
                ? <div style={{ textAlign: "center", padding: "48px 0", background: "var(--black-card)", borderRadius: 20, border: "1px solid var(--black-border)" }}>
                    <p style={{ fontSize: 40, marginBottom: 12 }}>💡</p>
                    <p style={{ color: "var(--white-faint)", fontSize: 14, marginBottom: 16 }}>No lesson plans yet — create your first with AI</p>
                    {userTier === "PREMIUM" && <Link href="/lesson-planner" className="btn-green" style={{ display: "inline-flex" }}>Create with AI →</Link>}
                  </div>
                : <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {plans.map(p => (
                      <div key={p.id} style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 16, padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                        <div>
                          <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 14, marginBottom: 4 }}>{p.topic}</p>
                          <p style={{ fontSize: 12, color: "var(--white-faint)" }}>{p.grade} · {p.subject} · {p.durationMins} min</p>
                          <p style={{ fontSize: 11, color: "var(--white-faint)", marginTop: 2 }}>Last modified: {new Date(p.lastModifiedAt).toLocaleDateString("en-KE")}</p>
                        </div>
                        <Link href="/lesson-planner" style={{ fontSize: 12, fontWeight: 700, color: "var(--green-light)", textDecoration: "none", whiteSpace: "nowrap" }}>Open →</Link>
                      </div>
                    ))}
                  </div>
              }
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ResourceList({ title, items, emptyMsg }: { title: string; items: Resource[]; emptyMsg: string }) {
  return (
    <div>
      <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16, marginBottom: 16 }}>{title} ({items.length})</h3>
      {items.length === 0
        ? <div style={{ textAlign: "center", padding: "64px 0", background: "var(--black-card)", borderRadius: 20, border: "1px solid var(--black-border)" }}>
            <p style={{ fontSize: 40, marginBottom: 12 }}>🗂️</p>
            <p style={{ color: "var(--white-faint)", fontSize: 14 }}>{emptyMsg}</p>
          </div>
        : <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {items.map(r => (
              <div key={r.id} style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 16, padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 13, marginBottom: 4 }}>{r.title}</p>
                  <div style={{ marginBottom: 6 }}><CurriculumLabel strand={(r as any).strand?.name} subStrand={(r as any).subStrand?.name} size="sm" /></div>
                  <p style={{ fontSize: 11, color: "var(--white-faint)" }}>{r.gradeSubject?.grade?.name} · {r.gradeSubject?.subject?.name}{r.term ? ` · Term ${r.term}` : ""}</p>
                </div>
                <span style={{ fontSize: 11, fontWeight: 800, color: r.isFree ? "var(--green-light)" : "var(--white-muted)", whiteSpace: "nowrap" }}>{r.isFree ? "FREE" : `KES ${r.priceKes}`}</span>
              </div>
            ))}
          </div>
      }
    </div>
  );
}
