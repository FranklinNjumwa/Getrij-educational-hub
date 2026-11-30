"use client";
import type { AcademyTier } from "@/lib/api";

const TIER_CONFIG: Record<AcademyTier, { label: string; bg: string; color: string; border: string }> = {
  FREE:    { label: "Free",    bg: "rgba(255,255,255,0.04)", color: "var(--white-muted)",  border: "var(--black-border)" },
  BASIC:   { label: "Basic",   bg: "rgba(16,185,129,0.10)", color: "var(--green-light)",  border: "rgba(16,185,129,0.3)" },
  TEACHER: { label: "Teacher", bg: "rgba(245,158,11,0.10)", color: "var(--gold-light)",   border: "rgba(245,158,11,0.3)" },
  PREMIUM: { label: "Premium", bg: "rgba(16,185,129,0.12)", color: "var(--green-light)",  border: "rgba(245,158,11,0.5)" },
};

interface Props {
  tier: AcademyTier;
  expiresAt?: string | null;
  size?: "sm" | "md";
}

export default function TierBadge({ tier, expiresAt, size = "md" }: Props) {
  const cfg = TIER_CONFIG[tier] ?? TIER_CONFIG.FREE;
  const isPremium = tier === "PREMIUM";
  const px = size === "sm" ? "8px 10px" : "6px 14px";
  const fontSize = size === "sm" ? "10px" : "11px";

  const formattedExpiry = expiresAt
    ? new Date(expiresAt).toLocaleDateString("en-KE", { day: "2-digit", month: "2-digit", year: "numeric" })
    : null;

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: px,
        borderRadius: "100px",
        fontSize,
        fontWeight: 700,
        letterSpacing: "0.5px",
        textTransform: "uppercase",
        background: isPremium
          ? "linear-gradient(135deg, rgba(16,185,129,0.15), rgba(245,158,11,0.15))"
          : cfg.bg,
        color: cfg.color,
        border: `1px solid ${isPremium ? "rgba(245,158,11,0.4)" : cfg.border}`,
      }}
    >
      {isPremium && "✨ "}
      {tier === "TEACHER" && "📚 "}
      {tier === "BASIC" && "⭐ "}
      {cfg.label}
      {formattedExpiry && (
        <span style={{ opacity: 0.7, fontSize: size === "sm" ? "9px" : "10px" }}>
          · {formattedExpiry}
        </span>
      )}
    </span>
  );
}
