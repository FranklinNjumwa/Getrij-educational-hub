"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authApi, resourcesApi, progressApi, quizzesApi, paymentsApi, packsApi, type User, type Resource, type ProgressEntry, type QuizAttempt, type ResourcePack, type AcademyTier } from "@/lib/api";
import TierBadge from "@/components/TierBadge";
import ProgressChart from "@/components/ProgressChart";
import UpgradePrompt from "@/components/UpgradePrompt";
import PackCard from "@/components/PackCard";
import CurriculumLabel from "@/components/CurriculumLabel";
import { downloadResourceFile, getSavedDocs, type SavedDoc } from "@/lib/library";

const TABS = [
  { id: "overview",  icon: "🏠", label: "Overview" },
  { id: "library",   icon: "📚", label: "My Library" },
  { id: "saved",     icon: "★", label: "Saved" },
  { id: "packs",     icon: "📦", label: "Revision Packs" },
  { id: "progress",  icon: "📊", label: "Progress" },
  { id: "quizzes",   icon: "🧩", label: "Quizzes" },
];

const TYPE_ICONS: Record<string, string> = {
  NOTES: "📚", PAST_PAPER: "📝", CAT: "✅", REVISION: "🔁",
  Q_BANK: "❓", MARKING_SCHEME: "📊", ACTIVITY_SHEET: "🌱", EXAM: "🗒️",
};

export default function StudentHubPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [userTier, setUserTier] = useState<AcademyTier>("FREE");
  const [tierExpiresAt, setTierExpiresAt] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [orders, setOrders] = useState<ReturnType<typeof paymentsApi.orders> extends Promise<infer T> ? T : never>({ orders: [] } as any);
  const [progress, setProgress] = useState<ProgressEntry[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [packs, setPacks] = useState<ResourcePack[]>([]);
  const [freeResources, setFreeResources] = useState<Resource[]>([]);

  const [showUpgrade, setShowUpgrade] = useState(false);
  const [savedDocs, setSavedDocs] = useState<SavedDoc[]>([]);
  const [dlMsg, setDlMsg] = useState("");

  // Session-persisted grade/subject filter
  const getSavedFilter = () => {
    if (typeof window === "undefined") return { grade: "", subject: "" };
    try { return JSON.parse(sessionStorage.getItem("getrij_student_filter") || "{}"); } catch { return {}; }
  };
  const [gradeFilter, setGradeFilter] = useState(() => getSavedFilter().grade || "");
  const [subjectFilter, setSubjectFilter] = useState(() => getSavedFilter().subject || "");

  const saveFilter = (g: string, s: string) => {
    sessionStorage.setItem("getrij_student_filter", JSON.stringify({ grade: g, subject: s }));
  };

  const load = useCallback(async () => {
    const token = localStorage.getItem("getrij_token");
    if (!token) { router.push("/login?next=/student-hub"); return; }
    setLoading(true);
    try {
      const [meData, tierData] = await Promise.all([
        authApi.me(),
        fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/academy/subscribe/my-tier`, {
          headers: { Authorization: `Bearer ${token}` }
        }).then(r => r.json()).catch(() => ({ academyTier: "FREE", academyTierExpiresAt: null })),
      ]);
      setUser(meData.user);
      setUserTier(tierData.academyTier ?? "FREE");
      setTierExpiresAt(tierData.academyTierExpiresAt ?? null);

      const [ordersData, progressData, attemptsData, packsData, freeData] = await Promise.allSettled([
        paymentsApi.orders(),
        progressApi.get(),
        quizzesApi.myAttempts(),
        packsApi.list({ packType: "REVISION_PACK" }),
        resourcesApi.list({ limit: 3 }),
      ]);

      if (ordersData.status === "fulfilled") setOrders(ordersData.value as any);
      if (progressData.status === "fulfilled") setProgress((progressData.value as any).progress ?? []);
      if (attemptsData.status === "fulfilled") setAttempts(attemptsData.value.attempts ?? []);
      if (packsData.status === "fulfilled") setPacks((packsData.value as any).packs ?? []);
      if (freeData.status === "fulfilled") setFreeResources(freeData.value.resources.filter(r => r.isFree).slice(0, 3));
    } catch {
      localStorage.removeItem("getrij_token");
      router.push("/login?next=/student-hub");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (tab === "saved") setSavedDocs(getSavedDocs()); }, [tab]);

  const library = ((orders as any).orders ?? []).filter((o: any) => o.paymentStatus === "COMPLETED" && o.resource);
  const tierExpired = tierExpiresAt && new Date(tierExpiresAt) < new Date();

  const handleGradeSubjectChange = (g: string, s: string) => {
    setGradeFilter(g); setSubjectFilter(s); saveFilter(g, s);
  };

  if (loading) return (
    <div style={{ minHeight: "100vh", background: "var(--black)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div className="animate-spin" style={{ width: 40, height: 40, border: "3px solid var(--green)", borderTopColor: "transparent", borderRadius: "50%", margin: "0 auto 12px" }} />
        <p style={{ color: "var(--white-faint)", fontSize: "14px" }}>Loading your hub...</p>
      </div>
    </div>
  );

  if (!user) return null;

  return (
    <div style={{ minHeight: "100vh", background: "var(--black)", display: "flex" }}>
      {showUpgrade && <UpgradePrompt requiredTier="BASIC" mode="modal" onClose={() => setShowUpgrade(false)} />}
      {sidebarOpen && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 40 }} onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside style={{
        position: "fixed", top: 0, left: 0, height: "100%", width: 240, zIndex: 50,
        background: "var(--black-soft)", borderRight: "1px solid var(--black-border)",
        display: "flex", flexDirection: "column", transition: "transform 0.3s",
        transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
      }} className="md-sidebar">
        <div style={{ padding: "16px", borderBottom: "1px solid var(--black-border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
            <div style={{ width: 32, height: 32, borderRadius: 10, background: "var(--green)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 16, color: "var(--black)" }}>G</div>
            <span className="font-display" style={{ fontSize: 16, fontWeight: 800, color: "var(--white)" }}>Getrij</span>
          </Link>
          <button onClick={() => setSidebarOpen(false)} style={{ background: "none", border: "none", color: "var(--white-muted)", fontSize: 20, cursor: "pointer" }}>×</button>
        </div>
        <div style={{ padding: "12px", borderBottom: "1px solid var(--black-border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--green)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "var(--black)", fontSize: 16 }}>{user.name[0]}</div>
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
                background: tab === t.id ? "rgba(16,185,129,0.12)" : "transparent",
                color: tab === t.id ? "var(--green-light)" : "var(--white-muted)",
                borderLeft: tab === t.id ? "3px solid var(--green)" : "3px solid transparent",
              }}>
              <span>{t.icon}</span> {t.label}
            </button>
          ))}
        </nav>
        <div style={{ padding: "12px", borderTop: "1px solid var(--black-border)", display: "flex", flexDirection: "column", gap: 4 }}>
          <Link href="/resources" style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 600, color: "var(--white-muted)", textDecoration: "none" }}>🔍 Browse Resources</Link>
          <Link href="/quizzes" style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 600, color: "var(--white-muted)", textDecoration: "none" }}>🧩 Quizzes</Link>
          <Link href="/ai-assistant" style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 600, color: "var(--white-muted)", textDecoration: "none" }}>✨ AI Tutor</Link>
          <button onClick={() => { localStorage.removeItem("getrij_token"); localStorage.removeItem("getrij_user"); router.push("/"); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 600, color: "var(--white-faint)", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}>
            🚪 Log Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <header style={{ background: "rgba(17,17,17,0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--black-border)", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, position: "sticky", top: 0, zIndex: 30 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={() => setSidebarOpen(true)} style={{ background: "none", border: "none", color: "var(--white-muted)", cursor: "pointer", padding: 4 }}>
              <svg width={20} height={20} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <h1 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16 }}>{TABS.find(t => t.id === tab)?.label ?? "Student Hub"}</h1>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <TierBadge tier={userTier} expiresAt={tierExpiresAt} size="sm" />
            <Link href="/resources" className="btn-green" style={{ fontSize: 13, padding: "8px 16px" }}>+ Get Resources</Link>
          </div>
        </header>

        {/* Expired tier banner */}
        {tierExpired && (
          <div style={{ background: "rgba(239,68,68,0.1)", borderBottom: "1px solid rgba(239,68,68,0.2)", padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <p style={{ fontSize: 13, color: "#fca5a5" }}>⚠️ Your subscription has expired. Renew to restore full access.</p>
            <Link href="/pricing" style={{ fontSize: 12, fontWeight: 700, color: "var(--green-light)", textDecoration: "none" }}>Renew Now →</Link>
          </div>
        )}

        <div style={{ flex: 1, overflowY: "auto", padding: "20px" }}>

          {/* OVERVIEW */}
          {tab === "overview" && (
            <div>
              {/* Welcome banner */}
              <div style={{ background: "linear-gradient(135deg, rgba(16,185,129,0.10), rgba(245,158,11,0.05))", border: "1px solid var(--green-border)", borderRadius: 20, padding: "20px 24px", marginBottom: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <h2 className="font-display" style={{ fontSize: 22, fontWeight: 900, color: "var(--white)", marginBottom: 4 }}>Welcome back, {user.name.split(" ")[0]}! 👋</h2>
                    <p style={{ fontSize: 13, color: "var(--white-muted)" }}>{library.length} resource{library.length !== 1 ? "s" : ""} in your library</p>
                  </div>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                    {[{ label: "Library", value: library.length, icon: "📚" }, { label: "Quizzes", value: attempts.length, icon: "🧩" }, { label: "Tier", value: userTier, icon: "⭐" }].map(s => (
                      <div key={s.label} style={{ background: "rgba(0,0,0,0.3)", borderRadius: 14, padding: "12px 16px", textAlign: "center", border: "1px solid var(--black-border)", minWidth: 70 }}>
                        <div style={{ fontSize: 20 }}>{s.icon}</div>
                        <div style={{ fontSize: 14, fontWeight: 900, color: "var(--white)", marginTop: 2 }}>{s.value}</div>
                        <div style={{ fontSize: 11, color: "var(--white-faint)" }}>{s.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Quick actions */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12, marginBottom: 24 }}>
                {[
                  { icon: "📚", label: "My Library", action: () => setTab("library") },
                  { icon: "📦", label: "Revision Packs", action: () => setTab("packs") },
                  { icon: "📊", label: "My Progress", action: () => setTab("progress") },
                  { icon: "🧩", label: "Quizzes", action: () => setTab("quizzes") },
                  { icon: "✨", label: "AI Tutor", href: "/ai-assistant" },
                  { icon: "🔍", label: "Browse", href: "/resources" },
                ].map(a => (
                  a.href
                    ? <Link key={a.label} href={a.href} style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 16, padding: 18, textAlign: "center", textDecoration: "none", transition: "all 0.2s" }} className="card">
                        <div style={{ fontSize: 28, marginBottom: 8 }}>{a.icon}</div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--white-muted)" }}>{a.label}</div>
                      </Link>
                    : <button key={a.label} onClick={a.action} className="card" style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 16, padding: 18, textAlign: "center", cursor: "pointer", transition: "all 0.2s" }}>
                        <div style={{ fontSize: 28, marginBottom: 8 }}>{a.icon}</div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--white-muted)" }}>{a.label}</div>
                      </button>
                ))}
              </div>

              {/* Progress snapshot */}
              {progress.length > 0 && (
                <div style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 20, padding: 20, marginBottom: 20 }}>
                  <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 15, marginBottom: 16 }}>📊 Progress (Last 30 Days)</h3>
                  <ProgressChart data={progress.slice(0, 4)} />
                </div>
              )}

              {/* Free resources for FREE tier */}
              {userTier === "FREE" && library.length === 0 && (
                <div style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 20, padding: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 15 }}>Free Resources to Get You Started</h3>
                    <button onClick={() => setShowUpgrade(true)} className="btn-green" style={{ fontSize: 12, padding: "6px 14px" }}>Upgrade →</button>
                  </div>
                  <div style={{ display: "grid", gap: 12 }}>
                    {freeResources.map(r => (
                      <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: "var(--black-hover)", borderRadius: 12, border: "1px solid var(--black-border)" }}>
                        <div>
                          <p style={{ fontWeight: 600, color: "var(--white)", fontSize: 13 }}>{r.title}</p>
                          <p style={{ fontSize: 11, color: "var(--white-faint)", marginTop: 2 }}>{r.gradeSubject?.subject?.name} · {r.gradeSubject?.grade?.name}</p>
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 800, color: "var(--green-light)", background: "rgba(16,185,129,0.12)", padding: "4px 10px", borderRadius: 100 }}>FREE</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* LIBRARY */}
          {tab === "library" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
                <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16 }}>Purchased Resources ({library.length})</h3>
                <Link href="/resources" style={{ fontSize: 13, fontWeight: 700, color: "var(--green-light)", textDecoration: "none" }}>Browse more →</Link>
              </div>
              {library.length === 0
                ? <div style={{ textAlign: "center", padding: "64px 0", background: "var(--black-card)", borderRadius: 20, border: "1px solid var(--black-border)" }}>
                    <p style={{ fontSize: 40, marginBottom: 12 }}>📚</p>
                    <p style={{ fontWeight: 600, color: "var(--white)", marginBottom: 8 }}>No resources yet</p>
                    <Link href="/resources" className="btn-green" style={{ display: "inline-flex", marginTop: 8 }}>Browse Resources</Link>
                  </div>
                : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
                    {library.map((order: any) => (
                      <div key={order.id} className="card" style={{ overflow: "hidden" }}>
                        <div style={{ padding: "16px 18px 12px", background: "linear-gradient(135deg, rgba(16,185,129,0.1), rgba(16,185,129,0.03))" }}>
                          <span style={{ fontSize: 28 }}>{TYPE_ICONS[order.resource?.resourceType ?? ""] ?? "📄"}</span>
                        </div>
                        <div style={{ padding: "12px 18px 18px" }}>
                          <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 13, marginBottom: 4 }}>{order.resource?.title}</p>
                          <p style={{ fontSize: 11, color: "var(--white-faint)", marginBottom: 12 }}>Purchased {new Date(order.createdAt).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}</p>
                          {order.resource?.strand && <div style={{ marginBottom: 10 }}><CurriculumLabel strand={order.resource.strand?.name} subStrand={order.resource.subStrand?.name} size="sm" /></div>}
                          <div style={{ display: "flex", gap: 8 }}>
                            <Link href={`/resources/${order.resource?.id}`} style={{ flex: 1, textAlign: "center", padding: "9px", borderRadius: 12, background: "var(--green)", color: "var(--black)", fontWeight: 700, fontSize: 12, textDecoration: "none" }}>Open reader</Link>
                            <button onClick={async () => {
                              try {
                                await downloadResourceFile(order.resource.id);
                              } catch (err: unknown) {
                                setDlMsg(err instanceof Error ? err.message : "Download failed");
                              }
                            }} style={{ flex: 1, padding: "9px", borderRadius: 12, background: "rgba(16,185,129,0.12)", color: "var(--green-light)", fontWeight: 700, fontSize: 12, border: "1px solid rgba(16,185,129,0.2)", cursor: "pointer" }}>Download</button>
                          </div>
                          {dlMsg && <p style={{ fontSize: 11, color: "#fca5a5", marginTop: 8 }}>{dlMsg}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
              }
            </div>
          )}

          {tab === "saved" && (
            <div>
              <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16, marginBottom: 16 }}>Saved documents</h3>
              {savedDocs.length === 0
                ? <div style={{ textAlign: "center", padding: "64px 0", background: "var(--black-card)", borderRadius: 20, border: "1px solid var(--black-border)" }}>
                    <p style={{ fontWeight: 600, color: "var(--white)", marginBottom: 8 }}>No saved documents yet</p>
                    <Link href="/resources" className="btn-green" style={{ display: "inline-flex" }}>Browse the library</Link>
                  </div>
                : <div style={{ display: "grid", gap: 10 }}>
                    {savedDocs.map(d => (
                      <Link key={d.id} href={`/resources/${d.id}`} className="card" style={{ padding: 16, display: "block", textDecoration: "none" }}>
                        <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 14 }}>{d.title}</p>
                        <p style={{ fontSize: 12, color: "var(--white-faint)", marginTop: 4 }}>{d.grade} · {d.subject}</p>
                      </Link>
                    ))}
                  </div>}
            </div>
          )}

          {/* REVISION PACKS */}
          {tab === "packs" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16 }}>Revision Packs</h3>
              </div>
              {packs.length === 0
                ? <div style={{ textAlign: "center", padding: "64px 0", background: "var(--black-card)", borderRadius: 20, border: "1px solid var(--black-border)" }}>
                    <p style={{ fontSize: 40, marginBottom: 12 }}>📦</p>
                    <p style={{ color: "var(--white-faint)", fontSize: 14 }}>No revision packs available yet</p>
                  </div>
                : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
                    {packs.map(p => <PackCard key={p.id} pack={p} userTier={userTier} onSelect={() => setShowUpgrade(true)} />)}
                  </div>
              }
            </div>
          )}

          {/* PROGRESS */}
          {tab === "progress" && (
            <div>
              <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16, marginBottom: 20 }}>My Progress (Last 30 Days)</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 16 }}>
                <div style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 20, padding: 20 }}>
                  <ProgressChart data={progress} title="Quiz Scores by Subject" />
                </div>
                <div style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 20, padding: 20 }}>
                  <h4 style={{ fontWeight: 700, color: "var(--white)", fontSize: 14, marginBottom: 16 }}>Recent Quiz Attempts</h4>
                  {attempts.length === 0
                    ? <p style={{ color: "var(--white-faint)", fontSize: 13, textAlign: "center", padding: "24px 0" }}>No quiz attempts yet</p>
                    : <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {attempts.slice(0, 8).map(a => (
                          <div key={a.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "var(--black-hover)", borderRadius: 12, border: "1px solid var(--black-border)" }}>
                            <div>
                              <p style={{ fontWeight: 600, color: "var(--white)", fontSize: 13 }}>{a.quiz?.title}</p>
                              <p style={{ fontSize: 11, color: "var(--white-faint)" }}>{a.quiz?.gradeSubject?.subject?.name} · {new Date(a.completedAt).toLocaleDateString("en-KE")}</p>
                            </div>
                            <div style={{ textAlign: "right" }}>
                              <p style={{ fontWeight: 900, color: "var(--green-light)", fontSize: 14 }}>{Math.round((a.score / a.totalQ) * 100)}%</p>
                              <p style={{ fontSize: 11, color: "var(--white-faint)" }}>{a.score}/{a.totalQ}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                  }
                </div>
              </div>
            </div>
          )}

          {/* QUIZZES */}
          {tab === "quizzes" && (
            <div style={{ textAlign: "center", paddingTop: 40 }}>
              <p style={{ fontSize: 48, marginBottom: 16 }}>🧩</p>
              <h3 className="font-display" style={{ fontWeight: 800, color: "var(--white)", fontSize: 20, marginBottom: 8 }}>Practice Quizzes</h3>
              <p style={{ color: "var(--white-muted)", marginBottom: 24, fontSize: 14 }}>Sit a full quiz with a timer, then review explanations.</p>
              <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                <Link href="/quizzes" className="btn-green" style={{ display: "inline-flex" }}>Browse quizzes</Link>
                <Link href="/library" className="btn-outline-green" style={{ display: "inline-flex" }}>Saved docs</Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
