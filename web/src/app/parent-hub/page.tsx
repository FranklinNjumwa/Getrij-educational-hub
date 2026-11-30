"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authApi, parentApi, resourcesApi, type User, type ParentLink, type Resource, type AcademyTier } from "@/lib/api";
import TierBadge from "@/components/TierBadge";
import ProgressChart from "@/components/ProgressChart";

const TABS = [
  { id: "overview",  icon: "🏠", label: "Overview" },
  { id: "students",  icon: "🎓", label: "Linked Students" },
  { id: "progress",  icon: "📊", label: "Progress" },
  { id: "resources", icon: "📚", label: "Home Learning" },
  { id: "revision",  icon: "🔁", label: "Holiday Revision" },
];

export default function ParentHubPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [userTier, setUserTier] = useState<AcademyTier>("FREE");
  const [tierExpiresAt, setTierExpiresAt] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [linkedStudents, setLinkedStudents] = useState<ParentLink[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [studentProgress, setStudentProgress] = useState<Record<string, any>>({});

  // Link form
  const [linkEmail, setLinkEmail] = useState("");
  const [linkError, setLinkError] = useState("");
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkSuccess, setLinkSuccess] = useState("");

  const load = useCallback(async () => {
    const token = localStorage.getItem("getrij_token");
    if (!token) { router.push("/login?next=/parent-hub"); return; }
    setLoading(true);
    try {
      const [meData, tierData] = await Promise.all([
        authApi.me(),
        fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/academy/subscribe/my-tier`, {
          headers: { Authorization: `Bearer ${token}` }
        }).then(r => r.json()).catch(() => ({ academyTier: "FREE", academyTierExpiresAt: null })),
      ]);
      if (!["PARENT", "ADMIN", "SUPER_ADMIN"].includes(meData.user.role)) {
        router.push("/student-hub"); return;
      }
      setUser(meData.user);
      setUserTier(tierData.academyTier ?? "FREE");
      setTierExpiresAt(tierData.academyTierExpiresAt ?? null);

      const [studentsData, resourcesData] = await Promise.allSettled([
        parentApi.linkedStudents(),
        parentApi.resources(),
      ]);
      if (studentsData.status === "fulfilled") setLinkedStudents(studentsData.value.students ?? []);
      if (resourcesData.status === "fulfilled") setResources((resourcesData.value as any).resources ?? []);
    } catch {
      localStorage.removeItem("getrij_token");
      router.push("/login?next=/parent-hub");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { load(); }, [load]);

  const loadStudentProgress = async (studentId: string) => {
    if (studentProgress[studentId]) return;
    try {
      const data = await parentApi.studentProgress(studentId);
      setStudentProgress(prev => ({ ...prev, [studentId]: data }));
    } catch {}
  };

  const handleLinkStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError(""); setLinkSuccess("");
    if (!linkEmail.includes("@")) { setLinkError("Please enter a valid email address."); return; }
    setLinkLoading(true);
    try {
      await parentApi.linkStudent(linkEmail);
      setLinkSuccess("Student account linked successfully!");
      setLinkEmail("");
      load();
    } catch (err: any) {
      setLinkError(err.message || "Failed to link student.");
    } finally {
      setLinkLoading(false);
    }
  };

  const handleUnlink = async (studentId: string) => {
    if (!confirm("Remove this student link?")) return;
    try {
      await parentApi.unlinkStudent(studentId);
      setLinkedStudents(prev => prev.filter(l => l.studentId !== studentId));
    } catch {}
  };

  if (loading) return (
    <div style={{ minHeight: "100vh", background: "var(--black)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div className="animate-spin" style={{ width: 40, height: 40, border: "3px solid var(--green)", borderTopColor: "transparent", borderRadius: "50%", margin: "0 auto 12px" }} />
        <p style={{ color: "var(--white-faint)", fontSize: 14 }}>Loading parent hub...</p>
      </div>
    </div>
  );
  if (!user) return null;

  return (
    <div style={{ minHeight: "100vh", background: "var(--black)", display: "flex" }}>
      {sidebarOpen && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 40 }} onClick={() => setSidebarOpen(false)} />}
      <aside style={{ position: "fixed", top: 0, left: 0, height: "100%", width: 240, zIndex: 50, background: "var(--black-soft)", borderRight: "1px solid var(--black-border)", display: "flex", flexDirection: "column", transition: "transform 0.3s", transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)" }}>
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
        <div style={{ padding: "12px", borderTop: "1px solid var(--black-border)" }}>
          <button onClick={() => { localStorage.removeItem("getrij_token"); localStorage.removeItem("getrij_user"); router.push("/"); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 600, color: "var(--white-faint)", background: "none", border: "none", cursor: "pointer", width: "100%" }}>🚪 Log Out</button>
        </div>
      </aside>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <header style={{ background: "rgba(17,17,17,0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--black-border)", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, position: "sticky", top: 0, zIndex: 30 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={() => setSidebarOpen(true)} style={{ background: "none", border: "none", color: "var(--white-muted)", cursor: "pointer", padding: 4 }}>
              <svg width={20} height={20} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <h1 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16 }}>{TABS.find(t => t.id === tab)?.label ?? "Parent Hub"}</h1>
          </div>
          <TierBadge tier={userTier} expiresAt={tierExpiresAt} size="sm" />
        </header>

        <div style={{ flex: 1, overflowY: "auto", padding: "20px" }}>

          {tab === "overview" && (
            <div>
              <div style={{ background: "linear-gradient(135deg, rgba(16,185,129,0.10), rgba(245,158,11,0.05))", border: "1px solid var(--green-border)", borderRadius: 20, padding: "20px 24px", marginBottom: 20 }}>
                <h2 className="font-display" style={{ fontSize: 22, fontWeight: 900, color: "var(--white)", marginBottom: 4 }}>Welcome, {user.name.split(" ")[0]}! 👨‍👩‍👧</h2>
                <p style={{ fontSize: 13, color: "var(--white-muted)" }}>{linkedStudents.length} linked student{linkedStudents.length !== 1 ? "s" : ""}</p>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
                {TABS.filter(t => t.id !== "overview").map(t => (
                  <button key={t.id} onClick={() => setTab(t.id)} className="card" style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 16, padding: 18, textAlign: "center", cursor: "pointer" }}>
                    <div style={{ fontSize: 28, marginBottom: 8 }}>{t.icon}</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--white-muted)" }}>{t.label}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === "students" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16 }}>Linked Students ({linkedStudents.length}/5)</h3>
              </div>

              {/* Link form */}
              <div style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 20, padding: 20, marginBottom: 20 }}>
                <h4 style={{ fontWeight: 700, color: "var(--white)", fontSize: 14, marginBottom: 12 }}>Link a Student Account</h4>
                <form onSubmit={handleLinkStudent} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <input
                    type="email" placeholder="student@example.com" value={linkEmail}
                    onChange={e => { setLinkEmail(e.target.value); setLinkError(""); }}
                    className="input-dark" style={{ flex: 1, minWidth: 200 }}
                  />
                  <button type="submit" disabled={linkLoading} className="btn-green" style={{ padding: "10px 20px", fontSize: 13 }}>
                    {linkLoading ? "Linking..." : "Link Student"}
                  </button>
                </form>
                {linkError && <p style={{ fontSize: 12, color: "#fca5a5", marginTop: 8 }}>⚠️ {linkError}</p>}
                {linkSuccess && <p style={{ fontSize: 12, color: "var(--green-light)", marginTop: 8 }}>✅ {linkSuccess}</p>}
              </div>

              {linkedStudents.length === 0
                ? <div style={{ textAlign: "center", padding: "48px 0", background: "var(--black-card)", borderRadius: 20, border: "1px solid var(--black-border)" }}>
                    <p style={{ fontSize: 40, marginBottom: 12 }}>🎓</p>
                    <p style={{ fontWeight: 600, color: "var(--white)", marginBottom: 8 }}>No linked students</p>
                    <p style={{ fontSize: 13, color: "var(--white-faint)" }}>Enter your child's registered email address above to link their account.</p>
                  </div>
                : <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {linkedStudents.map(link => (
                      <div key={link.id} style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 16, padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--green)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "var(--black)", fontSize: 16 }}>{link.student.name[0]}</div>
                          <div>
                            <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 13 }}>{link.student.name}</p>
                            <p style={{ fontSize: 11, color: "var(--white-faint)" }}>{link.student.email}</p>
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          <button onClick={() => { setTab("progress"); loadStudentProgress(link.studentId); }}
                            style={{ fontSize: 12, fontWeight: 700, color: "var(--green-light)", background: "none", border: "none", cursor: "pointer" }}>View Progress</button>
                          <button onClick={() => handleUnlink(link.studentId)}
                            style={{ fontSize: 12, color: "#fca5a5", background: "none", border: "none", cursor: "pointer" }}>Unlink</button>
                        </div>
                      </div>
                    ))}
                  </div>
              }
            </div>
          )}

          {tab === "progress" && (
            <div>
              <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16, marginBottom: 16 }}>Student Progress (Last 30 Days)</h3>
              {linkedStudents.length === 0
                ? <div style={{ textAlign: "center", padding: "64px 0", background: "var(--black-card)", borderRadius: 20, border: "1px solid var(--black-border)" }}>
                    <p style={{ fontSize: 40, marginBottom: 12 }}>📊</p>
                    <p style={{ color: "var(--white-faint)", fontSize: 14 }}>Link a student account first to view progress</p>
                    <button onClick={() => setTab("students")} className="btn-green" style={{ marginTop: 16 }}>Link Student →</button>
                  </div>
                : linkedStudents.map(link => {
                    const prog = studentProgress[link.studentId];
                    return (
                      <div key={link.id} style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 20, padding: 20, marginBottom: 16 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{ width: 32, height: 32, borderRadius: 8, background: "var(--green)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "var(--black)", fontSize: 14 }}>{link.student.name[0]}</div>
                            <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 14 }}>{link.student.name}</p>
                          </div>
                          {!prog && <button onClick={() => loadStudentProgress(link.studentId)} className="btn-outline-green" style={{ fontSize: 12, padding: "6px 14px" }}>Load Progress</button>}
                        </div>
                        {prog && <ProgressChart data={prog.progress ?? []} />}
                        {prog && (prog.downloads ?? []).length > 0 && (
                          <div style={{ marginTop: 16 }}>
                            <p style={{ fontSize: 12, fontWeight: 700, color: "var(--white-faint)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.5px" }}>Recent Downloads</p>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                              {prog.downloads.slice(0, 5).map((d: any) => (
                                <div key={d.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--white-muted)", padding: "6px 10px", background: "var(--black-hover)", borderRadius: 8 }}>
                                  <span>{d.resource?.title ?? "Resource"}</span>
                                  <span style={{ color: "var(--white-faint)" }}>{new Date(d.downloadedAt).toLocaleDateString("en-KE")}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
              }
            </div>
          )}

          {tab === "resources" && (
            <div>
              <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16, marginBottom: 16 }}>Home Learning Resources</h3>
              {resources.length === 0
                ? <div style={{ textAlign: "center", padding: "64px 0", background: "var(--black-card)", borderRadius: 20, border: "1px solid var(--black-border)" }}>
                    <p style={{ fontSize: 40, marginBottom: 12 }}>📚</p>
                    <p style={{ color: "var(--white-faint)", fontSize: 14 }}>No resources available</p>
                  </div>
                : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
                    {resources.map(r => (
                      <div key={r.id} className="card" style={{ padding: 18 }}>
                        <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 13, marginBottom: 4 }}>{r.title}</p>
                        <p style={{ fontSize: 11, color: "var(--white-faint)", marginBottom: 10 }}>{r.gradeSubject?.grade?.name} · {r.gradeSubject?.subject?.name}</p>
                        <p style={{ fontWeight: 900, fontSize: 14, color: r.isFree ? "var(--green-light)" : "var(--white-muted)" }}>{r.isFree ? "FREE" : `KES ${r.priceKes}`}</p>
                      </div>
                    ))}
                  </div>
              }
            </div>
          )}

          {tab === "revision" && (
            <div>
              <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 16, marginBottom: 16 }}>Holiday Revision</h3>
              <div style={{ textAlign: "center", padding: "64px 0", background: "var(--black-card)", borderRadius: 20, border: "1px solid var(--black-border)" }}>
                <p style={{ fontSize: 40, marginBottom: 12 }}>🔁</p>
                <p style={{ color: "var(--white-faint)", fontSize: 14, marginBottom: 16 }}>Browse revision packs for the upcoming holiday</p>
                <Link href="/resources" className="btn-green" style={{ display: "inline-flex" }}>Browse Revision Packs →</Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
