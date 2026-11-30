"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { quizzesApi, type Quiz } from "@/lib/api";

export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchQuizzes = useCallback(async () => {
    setLoading(true);
    try {
      const data = await quizzesApi.list();
      setQuizzes(data.quizzes);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchQuizzes(); }, [fetchQuizzes]);

  const filtered = quizzes.filter(q =>
    q.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="min-h-screen" style={{ background: "var(--black)" }}>
      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b backdrop-blur-xl"
        style={{ background: "rgba(10,10,10,0.95)", borderColor: "var(--black-border)" }}>
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-black"
              style={{ background: "var(--green)" }}>G</div>
            <span className="font-display text-xl font-bold text-white">Getrij</span>
          </Link>
          <div className="hidden md:flex gap-6 text-sm font-medium" style={{ color: "var(--white-muted)" }}>
            <Link href="/resources" className="hover:text-white transition-colors">Resources</Link>
            <Link href="/quizzes" className="font-bold" style={{ color: "var(--green-light)" }}>Quizzes</Link>
            <Link href="/ai-assistant" className="hover:text-white transition-colors">✨ AI Tutor</Link>
          </div>
          <Link href="/dashboard" className="btn-outline-green text-sm py-2">Dashboard</Link>
        </div>
      </nav>

      {/* Header */}
      <div className="py-12 px-6 border-b text-center"
        style={{ background: "linear-gradient(135deg, var(--black-soft), rgba(16,185,129,0.05))", borderColor: "var(--black-border)" }}>
        <div className="badge-green inline-flex mb-4">Test Your Knowledge</div>
        <h1 className="font-display text-4xl font-black text-white mb-3">Practice Quizzes</h1>
        <p className="max-w-lg mx-auto text-sm mb-8" style={{ color: "var(--white-muted)" }}>
          Test your understanding with quizzes created by teachers — covering all subjects and levels of the Kenyan curriculum.
        </p>
        <div className="max-w-md mx-auto">
          <input type="text" placeholder="🔍 Search quizzes..." value={search}
            onChange={e => setSearch(e.target.value)} className="input-dark text-center" />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10">
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array(6).fill(0).map((_, i) => (
              <div key={i} className="card p-6 space-y-3">
                <div className="skeleton h-4 rounded w-3/4" />
                <div className="skeleton h-3 rounded w-full" />
                <div className="skeleton h-3 rounded w-1/2" />
                <div className="skeleton h-10 rounded-xl mt-2" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-5xl mb-4">🧩</p>
            <p className="font-semibold text-xl text-white mb-2">No quizzes yet</p>
            <p className="text-sm mb-6" style={{ color: "var(--white-faint)" }}>
              {search ? "No quizzes match your search" : "Teachers haven't created any quizzes yet"}
            </p>
            <Link href="/resources" className="btn-green">Browse Resources Instead</Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map(quiz => (
              <div key={quiz.id} className="card group p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl"
                    style={{ background: "rgba(16,185,129,0.12)", border: "1px solid var(--green-border)" }}>
                    🧩
                  </div>
                  <div className="flex gap-2">
                    <span className="badge-green">{quiz._count?.questions || 0} Q</span>
                  </div>
                </div>

                <h3 className="font-bold text-white mb-1.5 group-hover:text-green-400 transition-colors leading-snug">
                  {quiz.title}
                </h3>
                {quiz.description && (
                  <p className="text-xs mb-3 line-clamp-2" style={{ color: "var(--white-faint)" }}>{quiz.description}</p>
                )}

                <div className="flex flex-wrap gap-1.5 mb-4">
                  {quiz.gradeSubject?.grade?.educationLevel && (
                    <span className="text-xs px-2.5 py-1 rounded-full"
                      style={{ background: "rgba(16,185,129,0.12)", color: "var(--green-light)", border: "1px solid var(--green-border)" }}>
                      {quiz.gradeSubject.grade.educationLevel.name}
                    </span>
                  )}
                  {quiz.gradeSubject?.grade && (
                    <span className="text-xs px-2.5 py-1 rounded-full" style={{ background: "var(--black-hover)", color: "var(--white-muted)" }}>
                      {quiz.gradeSubject.grade.name}
                    </span>
                  )}
                  {quiz.gradeSubject?.subject && (
                    <span className="text-xs px-2.5 py-1 rounded-full" style={{ background: "var(--black-hover)", color: "var(--white-muted)" }}>
                      {quiz.gradeSubject.subject.name}
                    </span>
                  )}
                </div>

                <div className="flex justify-between items-center text-xs mb-4" style={{ color: "var(--white-faint)" }}>
                  <span>⏱️ {quiz.durationMins} min</span>
                  <span>👥 {quiz._count?.attempts || 0} attempts</span>
                  {quiz.createdBy && <span>By {quiz.createdBy.name}</span>}
                </div>

                <Link href={`/quizzes/${quiz.id}`} className="btn-green w-full justify-center text-sm py-2.5">
                  Start Quiz →
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
