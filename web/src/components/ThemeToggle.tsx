"use client";
import { useState, useEffect } from "react";

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Read initial theme from localStorage or system preference
    const stored = localStorage.getItem("getrij_theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial = stored === "dark" || (!stored && prefersDark);
    setIsDark(initial);
    document.documentElement.setAttribute("data-theme", initial ? "dark" : "light");
    setMounted(true);
  }, []);

  const toggle = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.setAttribute("data-theme", next ? "dark" : "light");
    localStorage.setItem("getrij_theme", next ? "dark" : "light");
  };

  // Avoid hydration mismatch — render a neutral placeholder until mounted
  if (!mounted) {
    return (
      <div
        className={className}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          padding: "8px 14px",
          borderRadius: "100px",
          border: "1.5px solid var(--border)",
          background: "var(--bg-surface)",
          width: "80px",
          height: "36px",
        }}
      />
    );
  }

  return (
    <button
      onClick={toggle}
      className={className}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "8px 14px",
        borderRadius: "100px",
        border: "1.5px solid var(--border)",
        background: "var(--bg-surface)",
        color: "var(--text-secondary)",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
        transition: "all 0.2s ease",
        fontFamily: "var(--font-body)",
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ fontSize: "16px" }}>{isDark ? "☀️" : "🌙"}</span>
      <span>{isDark ? "Light" : "Dark"}</span>
    </button>
  );
}
