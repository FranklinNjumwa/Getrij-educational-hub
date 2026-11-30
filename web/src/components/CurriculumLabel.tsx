"use client";

interface Props {
  strand?: string | null;
  subStrand?: string | null;
  size?: "sm" | "md";
}

function truncate(text: string, max = 50) {
  return text.length > max ? text.slice(0, max) + "…" : text;
}

export default function CurriculumLabel({ strand, subStrand, size = "md" }: Props) {
  const px = size === "sm" ? "4px 8px" : "5px 10px";
  const fs = size === "sm" ? "10px" : "11px";

  const strandLabel = strand ? truncate(strand) : "Not specified";
  const subStrandLabel = subStrand ? truncate(subStrand) : "Not specified";
  const isSpecified = (v: string | null | undefined) => v && v.trim().length > 0;

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", alignItems: "center" }}>
      <span title={strand ?? "Not specified"} style={{
        padding: px, borderRadius: "100px", fontSize: fs, fontWeight: 600,
        background: isSpecified(strand) ? "rgba(16,185,129,0.10)" : "var(--black-hover)",
        color: isSpecified(strand) ? "var(--green-light)" : "var(--white-faint)",
        border: `1px solid ${isSpecified(strand) ? "rgba(16,185,129,0.2)" : "var(--black-border)"}`,
        display: "inline-flex", alignItems: "center", gap: "4px",
      }}>
        📘 {strandLabel}
      </span>
      <span title={subStrand ?? "Not specified"} style={{
        padding: px, borderRadius: "100px", fontSize: fs, fontWeight: 600,
        background: isSpecified(subStrand) ? "rgba(245,158,11,0.08)" : "var(--black-hover)",
        color: isSpecified(subStrand) ? "var(--gold-light)" : "var(--white-faint)",
        border: `1px solid ${isSpecified(subStrand) ? "rgba(245,158,11,0.2)" : "var(--black-border)"}`,
      }}>
        {subStrandLabel}
      </span>
    </div>
  );
}
