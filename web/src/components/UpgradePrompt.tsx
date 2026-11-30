"use client";

import Link from "next/link";
import type { AcademyTier } from "@/lib/api";

// Per-tier configuration: pricing, features, and accent colour
const TIER_INFO: Record<
  "BASIC" | "TEACHER" | "PREMIUM",
  { price: string; features: string[]; accent: string; accentText: string; emoji: string }
> = {
  BASIC: {
    price: "KES 299/mo",
    accent: "var(--green)",
    accentText: "var(--text-inverse)",
    emoji: "⭐",
    features: [
      "Full revision papers",
      "Marking schemes",
      "Selected notes",
      "All free content",
    ],
  },
  TEACHER: {
    price: "KES 499/mo",
    accent: "var(--gold)",
    accentText: "var(--text-inverse)",
    emoji: "📚",
    features: [
      "Lesson plans & schemes of work",
      "Assessment tests",
      "Teaching resources",
      "All Basic content",
    ],
  },
  PREMIUM: {
    price: "KES 999/mo",
    accent: "var(--green)",
    accentText: "var(--text-inverse)",
    emoji: "✨",
    features: [
      "AI Lesson Planner",
      "Assessment generator",
      "All Teacher content",
      "Everything unlocked",
    ],
  },
};

interface Props {
  requiredTier: "BASIC" | "TEACHER" | "PREMIUM";
  mode?: "modal" | "inline";
  onClose?: () => void;
}

// Inner content card — shared between inline and modal modes
function PromptContent({
  requiredTier,
  onClose,
}: {
  requiredTier: "BASIC" | "TEACHER" | "PREMIUM";
  onClose?: () => void;
}) {
  const info = TIER_INFO[requiredTier];

  return (
    <div style={{ padding: "28px", maxWidth: "360px", width: "100%" }}>
      {/* Lock icon */}
      <div style={{ fontSize: "36px", marginBottom: "12px", textAlign: "center" }}>
        🔒
      </div>

      {/* Heading */}
      <h3
        className="font-display"
        style={{
          fontSize: "18px",
          fontWeight: 800,
          color: "var(--text-primary)",
          textAlign: "center",
          marginBottom: "6px",
        }}
      >
        {info.emoji} {requiredTier} Plan Required
      </h3>

      <p
        style={{
          fontSize: "13px",
          color: "var(--text-muted)",
          textAlign: "center",
          marginBottom: "20px",
        }}
      >
        Upgrade to unlock this feature
      </p>

      {/* Feature list */}
      <div
        style={{
          background: "var(--bg-hover)",
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "20px",
          border: "1px solid var(--border)",
        }}
      >
        <p
          style={{
            fontSize: "12px",
            fontWeight: 700,
            color: "var(--text-muted)",
            marginBottom: "10px",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
          }}
        >
          {requiredTier} Plan — {info.price}
        </p>
        <ul
          style={{
            listStyle: "none",
            padding: 0,
            margin: 0,
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          {info.features.map((feature) => (
            <li
              key={feature}
              style={{
                fontSize: "13px",
                color: "var(--text-secondary)",
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <span style={{ color: "var(--green-light)", fontSize: "10px", flexShrink: 0 }}>
                ✓
              </span>
              {feature}
            </li>
          ))}
        </ul>
      </div>

      {/* CTA — links to /pricing; calls onClose via onNavigate so it fires on SPA nav */}
      <Link
        href="/pricing"
        onNavigate={() => onClose?.()}
        style={{
          display: "block",
          textAlign: "center",
          padding: "12px",
          borderRadius: "12px",
          background: info.accent,
          color: info.accentText,
          fontWeight: 700,
          fontSize: "14px",
          textDecoration: "none",
        }}
      >
        View Pricing Plans →
      </Link>

      {/* Dismiss button — only shown when a close handler is provided */}
      {onClose && (
        <button
          onClick={onClose}
          style={{
            display: "block",
            width: "100%",
            marginTop: "10px",
            padding: "10px",
            background: "transparent",
            border: "none",
            color: "var(--text-muted)",
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          Maybe later
        </button>
      )}
    </div>
  );
}

export default function UpgradePrompt({ requiredTier, mode = "inline", onClose }: Props) {
  // Modal mode — dark overlay; clicking the backdrop calls onClose
  if (mode === "modal") {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${requiredTier} subscription required`}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.65)",
          backdropFilter: "blur(4px)",
          zIndex: 100,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          className="animate-scale-in"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "20px",
            boxShadow: "var(--shadow-lg)",
          }}
        >
          <PromptContent requiredTier={requiredTier} onClose={onClose} />
        </div>
      </div>
    );
  }

  // Inline mode — banner card rendered in flow
  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "16px",
        display: "inline-flex",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <PromptContent requiredTier={requiredTier} onClose={onClose} />
    </div>
  );
}
