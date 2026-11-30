"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { resourcesApi, curriculumApi, type Resource, type CurriculumStrand, type AcademyTier } from "@/lib/api";

const GRADES = ["Grade 7", "Grade 8", "Grade 9"];
const STRAND_ICONS: Record<string, string> = {
  "Grammar": "📝",
  "Reading - Intensive": "🔍",
  "Reading - Extensive": "📖",
  "Writing": "✏️",
  "Listening and Speaking": "🎙️",
  "Vocabulary": "💬",
  "Literature - Poetry": "🎭",
  "Literature - Oral Literature": "🗣️",
  "Literature - Short Stories": "📰",
  "Literature - Analysis": "🔬",
};

export default function EnglishMasteryPage() {
  const [activeGrade, setActiveGrade] = useState("Grade 7");
  const [strands, setStrands] = useState<CurriculumStrand[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [userTier, setUserTier] = useState<AcademyTier>("FREE");

  useEffect(() => {
    // Get user tier if logged in
    const token = localStorage.getItem("getrij_token");
    if (token) {
      fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/academy/subscribe/my-tier`, {
        headers: { Authorization: `Bearer ${token}` }
      }).then(r => r.json()).then(d => setUserTier(d.academyTier ?? "FREE")).catch(() => {});
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    // Load resources filtered to English + selected grade
    const gradeSlug = activeGrade.toLowerCase().replace(" ", "-");
    Promise.allSettled([
      resourcesApi.list({ grade: gradeSlug, subject: "english", limit: 30 }),
    ]).then(([resData]) => {
      if (resData.status === "fulfilled") setResources(resData.value.resources);
    }).finally(() => setLoading(false));
  }, [activeGrade]);

  const TIER_RANK: Record<AcademyTier, number> = { FREE: 0, BASIC: 1, TEACHER: 2, PREMIUM: 3 };
  const canAccess = (minTier: AcademyTier) => TIER_RANK[userTier] >= TIER_RANK[minTier];

  const STRAND_NAMES = Object.keys(STRAND_ICONS);

  return (
    <main style={{ minHeight: "100vh", background: "var(--black)" }}>
      {/* Nav */}
      <nav style={{ background: "rgba(10,10,10,0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--black-border)", position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "14px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
            <div style={{ width: 36, height: 36, borderRadius: 12, background: "var(--green)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 18, color: "var(--black)" }}>G</div>
            <span className="font-display" style={{ fontSize: 18, fontWeight: 800, color: "var(--white)" }}>Getrij</span>
          </Link>
          <div style={{ display: "flex", gap: 24, fontSize: 13, fontWeight: 600 }}>
            {[["Home", "/"], ["Courses", "/courses"], ["Resources", "/resources"]].map(([l, h]) => (
              <Link key={l} href={h} style={{ color: "var(--white-muted)", textDecoration: "none" }}>{l}</Link>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <Link href="/login" className="btn-outline-green" style={{ fontSize: 13, padding: "8px 16px" }}>Log In</Link>
            <Link href="/signup" className="btn-green" style={{ fontSize: 13, padding: "8px 16px" }}>Sign Up</Link>
          </div>
        </div>
      </nav>

      {/* Header */}
      <div style={{ borderBottom: "1px solid var(--black-border)", padding: "60px 24px", textAlign: "center", background: "linear-gradient(135deg, var(--black-soft), rgba(16,185,129,0.05))" }}>
        <div className="badge-green" style={{ display: "inline-flex", marginBottom: 16 }}>JSS · Grade 7–9 · KICD CBC</div>
        <h1 className="font-display" style={{ fontSize: 40, fontWeight: 900, color: "var(--white)", marginBottom: 12 }}>📖 English Mastery Programme</h1>
        <p style={{ fontSize: 16, color: "var(--white-muted)", maxWidth: 600, margin: "0 auto 32px" }}>
          A structured programme covering all English and Literature strands for Junior Secondary — aligned to the official KICD CBC curriculum.
        </p>
        {/* Grade tabs */}
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          {GRADES.map(g => (
            <button key={g} onClick={() => setActiveGrade(g)}
              style={{ padding: "10px 24px", borderRadius: 12, fontSize: 14, fontWeight: 700, cursor: "pointer", border: `1.5px solid ${activeGrade === g ? "var(--green)" : "var(--black-border)"}`, background: activeGrade === g ? "var(--green)" : "var(--black-card)", color: activeGrade === g ? "var(--black)" : "var(--white-muted)", transition: "all 0.2s" }}>
              {g}
            </button>
          ))}
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
        {/* Strand grid */}
        <h2 style={{ fontWeight: 700, color: "var(--white)", fontSize: 20, marginBottom: 24 }}>{activeGrade} — All Strands</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16, marginBottom: 40 }}>
          {STRAND_NAMES.map(strandName => {
            const strandResources = resources.filter(r =>
              (r as any).strand?.name === strandName || r.title.toLowerCase().includes(strandName.toLowerCase().split(" - ")[0].toLowerCase())
            );
            const isLiterature = strandName.startsWith("Literature");
            const minTier: AcademyTier = "BASIC";
            const accessible = canAccess(minTier);

            return (
              <div key={strandName} className="card" style={{ padding: 20, opacity: 1, position: "relative" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                  <span style={{ fontSize: 28 }}>{STRAND_ICONS[strandName] ?? "📚"}</span>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                    {accessible
                      ? <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 100, background: "rgba(16,185,129,0.12)", color: "var(--green-light)", border: "1px solid rgba(16,185,129,0.2)" }}>✓ Accessible</span>
                      : <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 100, background: "var(--black-hover)", color: "var(--white-faint)", border: "1px solid var(--black-border)" }}>🔒 Basic+</span>
                    }
                    {strandResources.length > 0 && (
                      <span style={{ fontSize: 10, color: "var(--white-faint)" }}>{strandResources.length} resource{strandResources.length !== 1 ? "s" : ""}</span>
                    )}
                  </div>
                </div>
                <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: 14, marginBottom: 8 }}>{strandName}</h3>
                {isLiterature && (
                  <p style={{ fontSize: 12, color: "var(--white-faint)", marginBottom: 10 }}>
                    {strandName === "Literature - Poetry" ? "Poetry analysis, appreciation and composition" :
                     strandName === "Literature - Oral Literature" ? "Oral narratives, songs, riddles and proverbs" :
                     strandName === "Literature - Short Stories" ? "Reading and analysis of short prose fiction" :
                     "Critical analysis of literary texts and devices"}
                  </p>
                )}
                {accessible
                  ? <Link href={`/resources?subject=english&grade=${activeGrade.toLowerCase().replace(" ", "-")}`} style={{ fontSize: 12, fontWeight: 700, color: "var(--green-light)", textDecoration: "none" }}>Browse resources →</Link>
                  : <Link href="/pricing" style={{ fontSize: 12, fontWeight: 700, color: "var(--gold-light)", textDecoration: "none" }}>Upgrade to access →</Link>
                }
              </div>
            );
          })}
        </div>

        {/* Resources for this grade */}
        {!loading && resources.length > 0 && (
          <div>
            <h2 style={{ fontWeight: 700, color: "var(--white)", fontSize: 18, marginBottom: 16 }}>Available Resources for {activeGrade} English</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
              {resources.slice(0, 9).map(r => {
                const accessible = r.isFree || canAccess("BASIC");
                return (
                  <div key={r.id} className="card" style={{ padding: 18, opacity: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 100, background: "rgba(16,185,129,0.10)", color: "var(--green-light)", border: "1px solid rgba(16,185,129,0.2)" }}>{r.resourceType}</span>
                      {r.isFree ? (
                        <span style={{ fontSize: 11, fontWeight: 800, color: "var(--green-light)", background: "rgba(16,185,129,0.12)", padding: "3px 8px", borderRadius: 100 }}>FREE</span>
                      ) : accessible ? null : (
                        <span style={{ fontSize: 11, color: "var(--white-faint)" }}>🔒 Basic+</span>
                      )}
                    </div>
                    <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 13, marginBottom: 4 }}>{r.title}</p>
                    {r.term && <p style={{ fontSize: 11, color: "var(--white-faint)", marginBottom: 10 }}>Term {r.term}{r.year ? ` · ${r.year}` : ""}</p>}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontWeight: 900, fontSize: 14, color: r.isFree ? "var(--green-light)" : "var(--white-muted)" }}>{r.isFree ? "FREE" : `KES ${r.priceKes}`}</span>
                      {accessible
                        ? <Link href="/resources" style={{ fontSize: 12, fontWeight: 700, color: "var(--green-light)", textDecoration: "none" }}>Get →</Link>
                        : <Link href="/pricing" style={{ fontSize: 12, fontWeight: 700, color: "var(--gold-light)", textDecoration: "none" }}>Upgrade →</Link>
                      }
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {loading && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14, marginTop: 24 }}>
            {Array(6).fill(0).map((_, i) => (
              <div key={i} style={{ background: "var(--black-card)", borderRadius: 16, padding: 18 }}>
                <div className="skeleton" style={{ height: 14, borderRadius: 8, marginBottom: 10, width: "60%" }} />
                <div className="skeleton" style={{ height: 14, borderRadius: 8, marginBottom: 6 }} />
                <div className="skeleton" style={{ height: 14, borderRadius: 8, width: "40%" }} />
              </div>
            ))}
          </div>
        )}

        {/* CTA */}
        <div style={{ marginTop: 48, textAlign: "center", padding: "40px 24px", background: "linear-gradient(135deg, rgba(16,185,129,0.08), rgba(245,158,11,0.05))", borderRadius: 24, border: "1px solid var(--green-border)" }}>
          <h3 className="font-display" style={{ fontSize: 24, fontWeight: 800, color: "var(--white)", marginBottom: 8 }}>Unlock Full English Mastery Access</h3>
          <p style={{ fontSize: 14, color: "var(--white-muted)", marginBottom: 20 }}>Get unlimited access to all resources across all 10 strands for Grades 7–9</p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/signup" className="btn-green" style={{ fontSize: 14, padding: "12px 28px" }}>Start with Basic — KES 299/mo</Link>
            <Link href="/pricing" className="btn-outline-green" style={{ fontSize: 14, padding: "12px 28px" }}>View All Plans</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
