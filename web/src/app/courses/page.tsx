"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { resourcesApi, type EducationLevel } from "@/lib/api";

const SUBJECTS = ["Mathematics","English","Kiswahili","Science","Social Studies","CRE","Physics","Chemistry","Biology","History","Geography","Business Studies"];
const TIER_COLORS: Record<string, { bg: string; color: string }> = {
  FREE:    { bg: "rgba(255,255,255,0.06)", color: "var(--white-muted)" },
  BASIC:   { bg: "rgba(16,185,129,0.10)", color: "var(--green-light)" },
  TEACHER: { bg: "rgba(245,158,11,0.10)", color: "var(--gold-light)" },
  PREMIUM: { bg: "rgba(16,185,129,0.12)", color: "var(--green-light)" },
};

export default function CoursesPage() {
  const [levels, setLevels] = useState<EducationLevel[]>([]);
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    resourcesApi.levels().then(d => setLevels(d.levels)).finally(() => setLoading(false));
  }, []);

  const PROGRAMMES = [
    { id: "english-mastery", title: "JSS English Mastery", icon: "📖", level: "Junior Secondary", grades: "Grade 7–9", tier: "BASIC", count: "10 strands", desc: "Grammar, Reading, Writing, Listening & Speaking, Vocabulary and Literature — mapped to KICD CBC.", href: "/english-mastery" },
    { id: "maths-jss",       title: "JSS Mathematics",    icon: "📐", level: "Junior Secondary", grades: "Grade 7–9", tier: "BASIC", count: "6 strands", desc: "Numbers, Algebra, Geometry, Measurements, Statistics and more — CBC-aligned.", href: "/resources" },
    { id: "science-jss",     title: "JSS Integrated Science", icon: "🔬", level: "Junior Secondary", grades: "Grade 7–9", tier: "BASIC", count: "5 strands", desc: "Scientific investigation, Living things, Matter, Energy and the Environment.", href: "/resources" },
    { id: "secondary",       title: "Secondary (Form 1–4)", icon: "🎓", level: "Secondary", grades: "Form 1–4", tier: "BASIC", count: "10 subjects", desc: "KCSE-focused past papers, notes, marking schemes and revision materials.", href: "/resources" },
    { id: "pre-primary",     title: "Pre-Primary",          icon: "🌱", level: "Pre-Primary", grades: "PP1 & PP2", tier: "FREE", count: "Activity sheets", desc: "Fun, curriculum-aligned activity sheets for PP1 and PP2 learners.", href: "/resources" },
    { id: "teacher-packs",   title: "Teacher Resource Packs", icon: "📚", level: "All Levels", grades: "Grade 7–Form 4", tier: "TEACHER", count: "Schemes & Assessments", desc: "Lesson plans, schemes of work, assessments, rubrics and teaching resources.", href: "/teacher-hub" },
  ];

  const filtered = PROGRAMMES.filter(p => {
    if (selectedLevel && p.level !== selectedLevel && p.level !== "All Levels") return false;
    return true;
  });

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
            {[["Home", "/"], ["Resources", "/resources"], ["Courses", "/courses"], ["Pricing", "/pricing"]].map(([l, h]) => (
              <Link key={l} href={h} style={{ color: h === "/courses" ? "var(--green-light)" : "var(--white-muted)", textDecoration: "none" }}>{l}</Link>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <Link href="/login" className="btn-outline-green" style={{ fontSize: 13, padding: "8px 16px" }}>Log In</Link>
            <Link href="/signup" className="btn-green" style={{ fontSize: 13, padding: "8px 16px" }}>Sign Up Free</Link>
          </div>
        </div>
      </nav>

      {/* Header */}
      <div style={{ borderBottom: "1px solid var(--black-border)", padding: "60px 24px", textAlign: "center", background: "linear-gradient(135deg, var(--black-soft), rgba(16,185,129,0.04))" }}>
        <div className="badge-green" style={{ display: "inline-flex", marginBottom: 16 }}>Curriculum-Aligned Programmes</div>
        <h1 className="font-display" style={{ fontSize: 40, fontWeight: 900, color: "var(--white)", marginBottom: 12 }}>Courses & Programmes</h1>
        <p style={{ fontSize: 16, color: "var(--white-muted)", maxWidth: 560, margin: "0 auto 32px" }}>Browse structured learning programmes mapped to the official KICD curriculum — from Pre-Primary to Form 4.</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          {["", "Pre-Primary", "Junior Secondary", "Secondary", "All Levels"].map(l => (
            <button key={l} onClick={() => setSelectedLevel(l)}
              style={{ padding: "8px 18px", borderRadius: 100, fontSize: 13, fontWeight: 700, cursor: "pointer", border: `1px solid ${selectedLevel === l ? "var(--green)" : "var(--black-border)"}`, background: selectedLevel === l ? "var(--green)" : "var(--black-card)", color: selectedLevel === l ? "var(--black)" : "var(--white-muted)", transition: "all 0.2s" }}>
              {l || "All Levels"}
            </button>
          ))}
        </div>
      </div>

      {/* Programme grid */}
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 20 }}>
          {filtered.map(prog => {
            const tierCfg = TIER_COLORS[prog.tier] ?? TIER_COLORS.FREE;
            return (
              <div key={prog.id} className="card" style={{ padding: 24 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                  <span style={{ fontSize: 36 }}>{prog.icon}</span>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: "4px 10px", borderRadius: 100, textTransform: "uppercase", background: tierCfg.bg, color: tierCfg.color, border: `1px solid ${tierCfg.color}40` }}>
                      {prog.tier === "FREE" ? "Free" : `${prog.tier}+`}
                    </span>
                    <span style={{ fontSize: 10, color: "var(--white-faint)", background: "var(--black-hover)", padding: "3px 8px", borderRadius: 100 }}>{prog.count}</span>
                  </div>
                </div>
                <h3 className="font-display" style={{ fontSize: 18, fontWeight: 800, color: "var(--white)", marginBottom: 6 }}>{prog.title}</h3>
                <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 100, background: "rgba(16,185,129,0.10)", color: "var(--green-light)", border: "1px solid rgba(16,185,129,0.2)" }}>{prog.level}</span>
                  <span style={{ fontSize: 11, padding: "3px 8px", borderRadius: 100, background: "var(--black-hover)", color: "var(--white-muted)", border: "1px solid var(--black-border)" }}>{prog.grades}</span>
                </div>
                <p style={{ fontSize: 13, color: "var(--white-muted)", lineHeight: 1.6, marginBottom: 18 }}>{prog.desc}</p>
                <Link href={prog.href} className="btn-green" style={{ width: "100%", justifyContent: "center", fontSize: 13 }}>
                  {prog.tier === "FREE" ? "Start for Free →" : `Explore ${prog.title.split(" ")[0]} →`}
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
