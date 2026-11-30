"use client";
import type { ResourcePack, AcademyTier } from "@/lib/api";

const TIER_RANK: Record<AcademyTier, number> = { FREE: 0, BASIC: 1, TEACHER: 2, PREMIUM: 3 };

interface Props {
  pack: ResourcePack;
  userTier: AcademyTier;
  onSelect: (id: string) => void;
}

const TERM_LABELS: Record<number, string> = { 1: "Term 1", 2: "Term 2", 3: "Term 3" };
const PACK_ICONS: Record<string, string> = { REVISION_PACK: "📝", TEACHER_PACK: "📚" };

export default function PackCard({ pack, userTier, onSelect }: Props) {
  const canAccess = TIER_RANK[userTier] >= TIER_RANK[pack.minTier];
  const grade = pack.gradeSubject?.grade?.name;
  const subject = pack.gradeSubject?.subject?.name;

  return (
    <div
      className="card"
      style={{ cursor: canAccess ? "pointer" : "default", position: "relative", overflow: "hidden" }}
      onClick={() => canAccess && onSelect(pack.id)}
    >
      {!canAccess && (
        <div style={{
          position: "absolute", top: 0, right: 0, bottom: 0, left: 0,
          background: "rgba(10,10,10,0.6)", backdropFilter: "blur(2px)",
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          zIndex: 2, gap: "8px",
        }}>
          <span style={{ fontSize: "28px" }}>🔒</span>
          <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--white-muted)", textTransform: "uppercase" }}>
            {pack.minTier} Required
          </span>
        </div>
      )}
      <div style={{ padding: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
          <span style={{ fontSize: "28px" }}>{PACK_ICONS[pack.packType] ?? "📦"}</span>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px" }}>
            <span style={{
              fontSize: "10px", fontWeight: 700, padding: "3px 8px", borderRadius: "100px", textTransform: "uppercase",
              background: canAccess ? "rgba(16,185,129,0.12)" : "var(--black-hover)",
              color: canAccess ? "var(--green-light)" : "var(--white-faint)",
              border: `1px solid ${canAccess ? "rgba(16,185,129,0.2)" : "var(--black-border)"}`,
            }}>
              {canAccess ? "✓ Accessible" : `🔒 ${pack.minTier}`}
            </span>
          </div>
        </div>

        <h3 style={{ fontWeight: 700, color: "var(--white)", fontSize: "14px", lineHeight: 1.4, marginBottom: "8px" }}>
          {pack.title}
        </h3>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginBottom: "12px" }}>
          {grade && (
            <span style={{ fontSize: "11px", padding: "3px 8px", borderRadius: "100px", background: "var(--black-hover)", color: "var(--white-muted)", border: "1px solid var(--black-border)" }}>
              {grade}
            </span>
          )}
          {subject && (
            <span style={{ fontSize: "11px", padding: "3px 8px", borderRadius: "100px", background: "var(--black-hover)", color: "var(--white-muted)", border: "1px solid var(--black-border)" }}>
              {subject}
            </span>
          )}
          {pack.term && (
            <span style={{ fontSize: "11px", padding: "3px 8px", borderRadius: "100px", background: "rgba(245,158,11,0.08)", color: "var(--gold-light)", border: "1px solid rgba(245,158,11,0.2)" }}>
              {TERM_LABELS[pack.term] ?? `Term ${pack.term}`}
            </span>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "11px", color: "var(--white-faint)" }}>
            {(pack as ResourcePack & { _count?: { items: number } })._count?.items ?? 0} components
          </span>
          <span style={{ fontSize: "12px", fontWeight: 700, color: canAccess ? "var(--green-light)" : "var(--white-faint)" }}>
            {canAccess ? "View Pack →" : "Upgrade to access"}
          </span>
        </div>
      </div>
    </div>
  );
}
