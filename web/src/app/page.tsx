"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const STATS = [
  { value: "5,000+", label: "Documents" },
  { value: "CBC + KCSE", label: "Curriculum" },
  { value: "3 hubs", label: "Student, teacher, parent" },
  { value: "AI tutor", label: "On every topic" },
];

const TYPES = [
  { label: "Notes", href: "/resources?type=NOTES", desc: "Topic summaries written for exams" },
  { label: "Past papers", href: "/resources?type=PAST_PAPER", desc: "KCSE and school papers with schemes" },
  { label: "CATs", href: "/resources?type=CAT", desc: "Continuous assessments by grade" },
  { label: "Revision packs", href: "/student-hub", desc: "Strand-mapped packs, not random files" },
];

export default function HomePage() {
  const router = useRouter();
  const [q, setQ] = useState("");

  const search = (e: FormEvent) => {
    e.preventDefault();
    const query = q.trim();
    router.push(query ? `/resources?search=${encodeURIComponent(query)}` : "/resources");
  };

  return (
    <main className="min-h-screen flex flex-col" style={{ background: "var(--bg-page)" }}>
      <Navbar transparent />

      {/* Hero — intentionally always dark for marketing impact */}
      <section className="hero-section relative overflow-hidden bg-grid">
        <div className="absolute top-10 right-0 w-[520px] h-[520px] rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(16,185,129,0.12) 0%, transparent 70%)" }} />
        <div className="max-w-7xl mx-auto px-6 pt-16 pb-20 grid lg:grid-cols-2 gap-14 items-center">
          <div>
            <div className="badge-green mb-6" style={{ color: "var(--green-light)" }}>Kenya&apos;s study library — built beyond file dumps</div>
            <h1 className="font-display text-5xl lg:text-6xl font-black leading-[1.05] mb-5" style={{ color: "#f1f5f9" }}>
              Read documents like Studocu.<br />
              <span className="text-shimmer">Revise like a Kenyan exam.</span>
            </h1>
            <p className="text-lg leading-relaxed mb-8" style={{ color: "#94a3b8" }}>
              Notes, past papers, CATs and marking schemes in a real reader — plus quizzes, AI tutoring, and hubs for students, teachers and parents.
            </p>
            <form onSubmit={search} className="flex gap-2 p-2 rounded-2xl border mb-6"
              style={{ background: "rgba(255,255,255,0.06)", borderColor: "rgba(255,255,255,0.1)" }}>
              <input
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="Search Form 4 Maths, Grade 8 English, KCSE Biology..."
                className="input-dark border-0 flex-1"
                style={{ background: "transparent", color: "#f1f5f9" }}
              />
              <button type="submit" className="btn-green shrink-0">Search</button>
            </form>
            <div className="flex flex-wrap gap-3">
              <Link href="/resources" className="btn-green">Open document library</Link>
              <Link href="/ai-assistant" className="btn-outline-green" style={{ borderColor: "rgba(16,185,129,0.4)", color: "var(--green-light)" }}>Try AI Tutor</Link>
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="doc-sheet rounded-3xl p-8 rotate-1 shadow-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] mb-3" style={{ color: "#059669" }}>Preview · Form 4 Mathematics</p>
              <h2 className="font-display text-2xl font-black mb-4" style={{ color: "#0f172a", fontSize: "24px" }}>Quadratic equations — revision notes</h2>
              <p className="text-sm leading-7 mb-4" style={{ color: "#334155" }}>
                A quadratic equation is any equation that can be written as ax² + bx + c = 0, a ≠ 0. KCSE papers award method marks for substituting into the formula even when arithmetic slips.
              </p>
              <div className="space-y-2 opacity-80">
                <div className="h-2 rounded-full bg-slate-200" />
                <div className="h-2 rounded-full bg-slate-200 w-11/12" />
                <div className="h-2 rounded-full bg-slate-200 w-4/5" />
              </div>
              <div className="mt-6 flex justify-between items-center">
                <span className="text-xs font-semibold" style={{ color: "#64748b" }}>Page 1 of 8 · unlocked preview</span>
                <Link href="/resources" className="text-sm font-bold" style={{ color: "#059669" }}>Browse more →</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <section className="px-6 pb-8 pt-8" style={{ background: "var(--bg-page)" }}>
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-3">
          {STATS.map(s => (
            <div key={s.label} className="card rounded-2xl p-4 text-center">
              <p className="font-display font-black text-lg" style={{ color: "var(--green-dark)" }}>{s.value}</p>
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Document types */}
      <section className="py-20 px-6" style={{ background: "var(--bg-page)" }}>
        <div className="max-w-7xl mx-auto">
          <div className="mb-10">
            <div className="badge-green mb-3">The library</div>
            <h2 className="font-display text-4xl font-black" style={{ color: "var(--text-primary)", fontSize: "36px" }}>Documents first. Then quizzes, then AI.</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TYPES.map(t => (
              <Link key={t.label} href={t.href} className="card p-6 block">
                <p className="font-display font-bold text-lg mb-2" style={{ color: "var(--text-primary)" }}>{t.label}</p>
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{t.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Hubs */}
      <section className="py-20 px-6" style={{ background: "var(--bg-surface-alt)" }}>
        <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-6">
          {[
            { title: "Students", body: "Save documents, track quiz scores, and unlock revision packs mapped to CBC strands.", href: "/student-hub" },
            { title: "Teachers", body: "Schemes, assessments and an AI lesson planner — not a generic upload folder.", href: "/teacher-hub" },
            { title: "Parents", body: "Link a learner and see progress without sitting through another portal maze.", href: "/parent-hub" },
          ].map(c => (
            <Link key={c.title} href={c.href} className="card p-7 block">
              <h3 className="font-display text-xl font-bold mb-3" style={{ color: "var(--text-primary)" }}>{c.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>{c.body}</p>
              <p className="text-sm font-bold mt-5" style={{ color: "var(--green-dark)" }}>Open hub →</p>
            </Link>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-6 text-center" style={{ background: "var(--bg-page)" }}>
        <h2 className="font-display text-4xl font-black mb-4" style={{ color: "var(--text-primary)", fontSize: "36px" }}>Ready for a client demo?</h2>
        <p className="mb-8" style={{ color: "var(--text-secondary)" }}>Create an account, open a document, sit a quiz, and walk the hubs.</p>
        <div className="flex justify-center gap-3 flex-wrap">
          <Link href="/signup" className="btn-green px-8">Create free account</Link>
          <Link href="/pricing" className="btn-outline-green px-8">See pricing</Link>
        </div>
      </section>
      <Footer />
    </main>
  );
}
