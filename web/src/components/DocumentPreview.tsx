"use client";

const SECTIONS = [
  ["Learning outcomes", "By the end of this topic you should be able to define key terms, apply the method to exam-style items, and explain your reasoning in full sentences."],
  ["Core notes", "Start with the definition, then the rule, then a worked example. Examiners award method marks even when the final answer is incomplete — always show the step."],
  ["Worked example", "Read the question twice. Underline the command word (explain, calculate, discuss). Write a short plan, then answer in the format the paper expects."],
  ["Practice prompt", "Attempt this without looking at the scheme. Time yourself. Mark honestly, then rewrite the weak paragraph or calculation."],
  ["Exam tips", "Use KICD language. For KCSE papers, structure long answers with point + explanation + example. For CATs, accuracy and units matter more than length."],
];

export default function DocumentPreview({
  title,
  locked,
}: {
  title: string;
  locked: boolean;
}) {
  return (
    <div className="relative">
      <div className="rounded-2xl border overflow-hidden" style={{ background: "#f8fafc", borderColor: "var(--black-border)" }}>
        <div className="px-5 py-3 flex items-center justify-between border-b" style={{ borderColor: "#e2e8f0", background: "#fff" }}>
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "#64748b" }}>Study reader</span>
          <span className="text-xs" style={{ color: "#94a3b8" }}>{locked ? "Preview · 2 of 8 pages" : "Full document"}</span>
        </div>
        <div className="p-6 sm:p-10 space-y-8" style={{ color: "#0f172a", maxHeight: locked ? 640 : undefined, overflow: "hidden" }}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] mb-2" style={{ color: "#059669" }}>Getrij Academy</p>
            <h2 className="font-display text-2xl sm:text-3xl font-black leading-tight">{title}</h2>
          </div>
          {(locked ? SECTIONS.slice(0, 2) : SECTIONS).map(([h, body]) => (
            <section key={h}>
              <h3 className="font-bold text-lg mb-2">{h}</h3>
              <p className="text-[15px] leading-7" style={{ color: "#334155" }}>{body}</p>
              <p className="text-[15px] leading-7 mt-3" style={{ color: "#334155" }}>
                This section is mapped to the Kenyan curriculum so you can revise by strand, not by random PDFs. Highlight definitions, then test yourself with the linked quiz.
              </p>
            </section>
          ))}
        </div>
      </div>
      {locked && (
        <div className="absolute inset-x-0 bottom-0 h-72 flex flex-col justify-end rounded-b-2xl"
          style={{ background: "linear-gradient(to top, #0a0a0a 12%, rgba(10,10,10,0.85) 55%, transparent)" }}>
          <div className="p-6 text-center">
            <p className="font-display font-bold text-white text-lg mb-1">Unlock the rest of this document</p>
            <p className="text-sm mb-4" style={{ color: "var(--white-muted)" }}>
              Full notes, marking points and download access — same idea as Studocu, built for CBC and KCSE.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
