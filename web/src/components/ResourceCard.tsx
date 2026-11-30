import Link from "next/link";
import type { Resource } from "@/lib/api";

export const TYPE_ICONS: Record<string, string> = {
  NOTES: "Notes", PAST_PAPER: "Paper", CAT: "CAT", REVISION: "Revision",
  Q_BANK: "Q-Bank", MARKING_SCHEME: "Scheme", ACTIVITY_SHEET: "Activity", EXAM: "Exam",
};

export default function ResourceCard({ r }: { r: Resource }) {
  const subject = r.gradeSubject?.subject?.name;
  const grade = r.gradeSubject?.grade?.name;
  return (
    <Link href={`/resources/${r.id}`} className="card overflow-hidden block group" style={{ textDecoration: "none" }}>
      <div className="doc-sheet p-5 min-h-[132px] relative">
        <div className="absolute top-3 right-3 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full"
          style={{ background: "rgba(16,185,129,0.12)", color: "var(--green-dark)" }}>
          {TYPE_ICONS[r.resourceType] || r.resourceType}
        </div>
        <p className="text-[11px] font-semibold mb-2" style={{ color: "#64748b" }}>
          {grade || "Kenya curriculum"} · {subject || "Study document"}
        </p>
        <h3 className="font-display font-bold text-[15px] leading-snug" style={{ color: "#0f172a" }}>
          {r.title}
        </h3>
        <div className="mt-4 space-y-1.5 opacity-70">
          <div className="h-1.5 rounded-full bg-slate-200 w-full" />
          <div className="h-1.5 rounded-full bg-slate-200 w-5/6" />
          <div className="h-1.5 rounded-full bg-slate-200 w-2/3" />
        </div>
      </div>
      <div className="p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs" style={{ color: "var(--white-faint)" }}>{r.gradeSubject?.grade?.educationLevel?.name || "All levels"}</p>
          <p className="font-black text-sm mt-0.5" style={{ color: "var(--green-light)" }}>
            {r.isFree ? "Free preview" : `KES ${r.priceKes}`}
          </p>
        </div>
        <span className="text-xs font-bold px-3 py-1.5 rounded-lg group-hover:bg-[var(--green)] group-hover:text-black transition-colors"
          style={{ background: "rgba(16,185,129,0.12)", color: "var(--green-light)" }}>
          Open
        </span>
      </div>
    </Link>
  );
}
