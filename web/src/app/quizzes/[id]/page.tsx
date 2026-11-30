"use client";
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { quizzesApi, type Quiz, type QuizResult } from "@/lib/api";

const OPTIONS = ["A", "B", "C", "D"] as const;

export default function QuizTakePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    quizzesApi.get(params.id).then(d => {
      setQuiz(d.quiz);
      setSeconds((d.quiz.durationMins || 15) * 60);
    }).catch(() => setQuiz(null)).finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    if (!quiz || result) return;
    const t = setInterval(() => {
      setSeconds(s => {
        if (s <= 1) {
          clearInterval(t);
          void submit();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiz, result]);

  const questions = quiz?.questions ?? [];
  const current = questions[index];
  const clock = useMemo(() => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }, [seconds]);

  const submit = async () => {
    if (!quiz || submitting) return;
    const token = localStorage.getItem("getrij_token");
    if (!token) { router.push(`/login?next=/quizzes/${params.id}`); return; }
    setSubmitting(true);
    setError("");
    try {
      const data = await quizzesApi.submit(quiz.id, answers);
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit quiz");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <main className="min-h-screen" style={{ background: "var(--black)" }}><Navbar /><div className="skeleton h-96 max-w-3xl mx-auto mt-16 rounded-2xl" /></main>;
  }
  if (!quiz) {
    return (
      <main className="min-h-screen" style={{ background: "var(--black)" }}>
        <Navbar />
        <div className="text-center py-24 text-white">Quiz not found. <Link href="/quizzes" className="text-[var(--green-light)]">Browse quizzes</Link></div>
      </main>
    );
  }

  if (result) {
    return (
      <main className="min-h-screen flex flex-col" style={{ background: "var(--black)" }}>
        <Navbar />
        <div className="max-w-3xl mx-auto px-6 py-12 flex-1 w-full">
          <div className="card p-8 text-center mb-8">
            <p className="text-sm font-bold uppercase tracking-wider mb-2" style={{ color: "var(--green-light)" }}>Result</p>
            <h1 className="font-display text-4xl font-black text-white mb-2">{result.percentage}%</h1>
            <p style={{ color: "var(--white-muted)" }}>{result.score} of {result.totalQ} correct on {quiz.title}</p>
            <div className="flex gap-3 justify-center mt-6">
              <button onClick={() => { setResult(null); setAnswers({}); setIndex(0); setSeconds((quiz.durationMins || 15) * 60); }} className="btn-outline-green">Retry</button>
              <Link href="/quizzes" className="btn-green">More quizzes</Link>
            </div>
          </div>
          <div className="space-y-4">
            {result.results.map((r, i) => (
              <div key={r.questionId} className="card p-5">
                <p className="font-semibold text-white mb-2">{i + 1}. {r.text}</p>
                <p className="text-sm" style={{ color: r.isCorrect ? "var(--green-light)" : "#fca5a5" }}>
                  Your answer: {r.selected || "—"} · Correct: {r.correct}
                </p>
                {r.explanation && <p className="text-sm mt-2" style={{ color: "var(--white-muted)" }}>{r.explanation}</p>}
              </div>
            ))}
          </div>
        </div>
        <Footer />
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col" style={{ background: "var(--black)" }}>
      <Navbar />
      <div className="max-w-3xl mx-auto px-4 py-8 flex-1 w-full">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-display text-2xl font-black text-white">{quiz.title}</h1>
            <p className="text-sm" style={{ color: "var(--white-faint)" }}>Question {index + 1} of {questions.length}</p>
          </div>
          <div className="px-3 py-1.5 rounded-xl font-mono font-bold" style={{ background: "var(--black-card)", color: seconds < 60 ? "#fca5a5" : "var(--green-light)" }}>
            {clock}
          </div>
        </div>
        <div className="flex gap-1 mb-6 flex-wrap">
          {questions.map((q, i) => (
            <button key={q.id} onClick={() => setIndex(i)} className="w-8 h-8 rounded-lg text-xs font-bold"
              style={{
                background: answers[q.id] ? "var(--green)" : i === index ? "var(--black-hover)" : "var(--black-card)",
                color: answers[q.id] ? "var(--black)" : "var(--white-muted)",
              }}>{i + 1}</button>
          ))}
        </div>
        {current && (
          <div className="card p-6">
            <p className="text-lg font-semibold text-white mb-6">{current.text}</p>
            <div className="space-y-2">
              {OPTIONS.map(opt => {
                const text = current[`option${opt}` as "optionA"];
                const selected = answers[current.id] === opt;
                return (
                  <button key={opt} onClick={() => setAnswers(a => ({ ...a, [current.id]: opt }))}
                    className="w-full text-left px-4 py-3 rounded-xl border font-medium"
                    style={{
                      borderColor: selected ? "var(--green)" : "var(--black-border)",
                      background: selected ? "rgba(16,185,129,0.12)" : "var(--black-soft)",
                      color: "white",
                    }}>
                    <span className="font-black mr-3" style={{ color: "var(--green-light)" }}>{opt}</span>{text}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {error && <p className="text-sm mt-4" style={{ color: "#fca5a5" }}>{error}</p>}
        <div className="flex justify-between mt-6">
          <button disabled={index === 0} onClick={() => setIndex(i => i - 1)} className="btn-outline-green disabled:opacity-40">Previous</button>
          {index < questions.length - 1
            ? <button onClick={() => setIndex(i => i + 1)} className="btn-green">Next</button>
            : <button onClick={submit} disabled={submitting} className="btn-gold">{submitting ? "Submitting..." : "Submit quiz"}</button>}
        </div>
      </div>
      <Footer />
    </main>
  );
}
