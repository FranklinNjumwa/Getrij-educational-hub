"use client";
import type { ProgressEntry } from "@/lib/api";

interface Props {
  data: ProgressEntry[];
  title?: string;
}

export default function ProgressChart({ data, title }: Props) {
  if (!data || data.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "32px 0" }}>
        <p style={{ fontSize: "32px", marginBottom: "8px" }}>📊</p>
        <p style={{ fontSize: "13px", color: "var(--white-faint)" }}>No quiz data in the last 30 days</p>
      </div>
    );
  }

  const sorted = [...data].sort((a, b) => b.percentage - a.percentage);

  return (
    <div>
      {title && (
        <p style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--white-faint)", marginBottom: "16px" }}>
          {title}
        </p>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {sorted.map(entry => {
          const pct = Math.min(100, Math.max(0, entry.percentage));
          const barColor = pct >= 70 ? "var(--green)" : pct >= 50 ? "var(--gold)" : "#ef4444";
          return (
            <div key={entry.subject}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px" }}>
                <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--white-muted)" }}>{entry.subject}</span>
                <span style={{ fontSize: "13px", fontWeight: 800, color: pct >= 70 ? "var(--green-light)" : pct >= 50 ? "var(--gold-light)" : "#fca5a5" }}>
                  {pct}%
                </span>
              </div>
              <div style={{ height: "8px", background: "var(--black-hover)", borderRadius: "100px", overflow: "hidden" }}>
                <div style={{
                  height: "100%",
                  width: `${pct}%`,
                  background: barColor,
                  borderRadius: "100px",
                  transition: "width 0.6s cubic-bezier(0.34,1.56,0.64,1)",
                }} />
              </div>
              <p style={{ fontSize: "11px", color: "var(--white-faint)", marginTop: "3px" }}>
                {entry.scored}/{entry.total} marks
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
