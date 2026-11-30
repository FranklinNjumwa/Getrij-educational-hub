"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReactNode } from "react";
import Logo from "./Logo";

export type ShellNavItem = {
  id: string;
  label: string;
  icon?: string;
  href?: string;
};

export default function AppShell({
  title,
  userName,
  userMeta,
  items,
  activeId,
  onSelect,
  sidebarOpen,
  setSidebarOpen,
  headerRight,
  children,
}: {
  title: string;
  userName: string;
  userMeta?: ReactNode;
  items: ShellNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  headerRight?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const logout = () => {
    localStorage.removeItem("getrij_token");
    localStorage.removeItem("getrij_user");
    router.push("/");
  };

  return (
    <div className="min-h-screen flex" style={{ background: "var(--black)" }}>
      {sidebarOpen && (
        <div className="app-sidebar-overlay fixed inset-0 bg-black/60 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}
      <aside
        className={`app-sidebar fixed md:sticky top-0 left-0 h-screen w-64 z-50 flex flex-col border-r transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
        style={{ background: "var(--black-soft)", borderColor: "var(--black-border)" }}
      >
        <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: "var(--black-border)" }}>
          <Logo size="sm" />
          <button className="md:hidden text-xl" style={{ color: "var(--white-muted)" }} onClick={() => setSidebarOpen(false)}>×</button>
        </div>
        <div className="p-4 border-b flex items-center gap-3" style={{ borderColor: "var(--black-border)" }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-black" style={{ background: "var(--green)" }}>
            {userName[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">{userName}</p>
            {userMeta}
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {items.map(item =>
            item.href ? (
              <Link key={item.id} href={item.href} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium" style={{ color: "var(--white-muted)" }}>
                <span>{item.icon}</span>{item.label}
              </Link>
            ) : (
              <button
                key={item.id}
                onClick={() => { onSelect(item.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-left ${activeId === item.id ? "nav-active" : ""}`}
                style={activeId !== item.id ? { color: "var(--white-muted)" } : undefined}
              >
                <span>{item.icon}</span>{item.label}
              </button>
            )
          )}
        </nav>
        <div className="p-3 border-t space-y-1" style={{ borderColor: "var(--black-border)" }}>
          <Link href="/resources" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium" style={{ color: "var(--white-muted)" }}>Browse documents</Link>
          <Link href="/library" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium" style={{ color: "var(--white-muted)" }}>Saved</Link>
          <button onClick={logout} className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium" style={{ color: "var(--white-faint)" }}>
            Log out
          </button>
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b px-4 sm:px-6 py-4 flex items-center justify-between gap-3"
          style={{ background: "rgba(17,17,17,0.92)", backdropFilter: "blur(14px)", borderColor: "var(--black-border)" }}>
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="md:hidden p-1.5" style={{ color: "var(--white-muted)" }} aria-label="Open menu">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <h1 className="font-bold text-white">{title}</h1>
          </div>
          {headerRight}
        </header>
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
