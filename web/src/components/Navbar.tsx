"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { hubForRole } from "@/lib/library";

const LINKS = [
  { label: "Documents", href: "/resources" },
  { label: "Courses", href: "/courses" },
  { label: "Quizzes", href: "/quizzes" },
  { label: "AI Tutor", href: "/ai-assistant" },
  { label: "Pricing", href: "/pricing" },
];

export default function Navbar({ transparent = false }: { transparent?: boolean }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("getrij_user");
    if (stored) {
      try { setUser(JSON.parse(stored)); } catch {}
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const solid = !transparent || scrolled || open;
  const hub = hubForRole(user?.role);

  return (
    <nav
      className={`sticky top-0 z-50 transition-all duration-300 ${solid ? "border-b" : ""}`}
      style={{
        background: solid ? "color-mix(in srgb, var(--bg-surface) 92%, transparent)" : "transparent",
        backdropFilter: solid ? "blur(18px)" : undefined,
        borderColor: "var(--border)",
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        <Logo />
        <div className="hidden lg:flex items-center gap-1">
          {LINKS.map(l => {
            const active = pathname === l.href || (l.href !== "/" && pathname.startsWith(l.href));
            return (
              <Link
                key={l.href}
                href={l.href}
                className="px-3 py-2 rounded-xl text-sm font-semibold transition-colors"
                style={{
                  color: active ? "var(--green-dark)" : "var(--text-secondary)",
                  background: active ? "rgba(16,185,129,0.1)" : "transparent",
                }}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
        <div className="hidden md:flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <>
              <Link href="/library" className="text-sm font-semibold px-3 py-2 rounded-xl" style={{ color: "var(--text-secondary)" }}>
                Saved
              </Link>
              <Link href={hub} className="btn-green text-sm py-2 px-4">
                Open hub
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm font-semibold px-3 py-2" style={{ color: "var(--text-secondary)" }}>
                Log in
              </Link>
              <Link href="/signup" className="btn-green text-sm py-2 px-4">
                Start free
              </Link>
            </>
          )}
        </div>
        <button
          onClick={() => setOpen(v => !v)}
          className="lg:hidden p-2 rounded-lg"
          style={{ color: "var(--text-secondary)" }}
          aria-label="Menu"
        >
          <div className={`w-5 h-0.5 bg-current mb-1.5 transition-all ${open ? "rotate-45 translate-y-2" : ""}`} />
          <div className={`w-5 h-0.5 bg-current mb-1.5 transition-all ${open ? "opacity-0" : ""}`} />
          <div className={`w-5 h-0.5 bg-current transition-all ${open ? "-rotate-45 -translate-y-2" : ""}`} />
        </button>
      </div>
      {open && (
        <div className="lg:hidden px-4 pb-4 space-y-1 border-t" style={{ borderColor: "var(--border)", background: "var(--bg-surface-alt)" }}>
          {LINKS.map(l => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block py-2.5 font-medium" style={{ color: "var(--text-secondary)" }}>
              {l.label}
            </Link>
          ))}
          <div className="flex gap-2 pt-2 flex-wrap">
            <ThemeToggle />
            {user ? (
              <Link href={hub} className="btn-green flex-1 justify-center">Open hub</Link>
            ) : (
              <>
                <Link href="/login" className="flex-1 text-center py-2.5 rounded-xl border text-sm font-semibold" style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}>Log in</Link>
                <Link href="/signup" className="btn-green flex-1 justify-center">Sign up</Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
