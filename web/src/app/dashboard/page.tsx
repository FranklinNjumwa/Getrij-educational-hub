"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authApi, paymentsApi, type User, type Order, type Subscription } from "@/lib/api";
import ThemeToggle from "@/components/ThemeToggle";

const TYPE_ICONS: Record<string, string> = {
  NOTES: "📚", PAST_PAPER: "📝", CAT: "✅", REVISION: "🔁",
  Q_BANK: "❓", MARKING_SCHEME: "📊", ACTIVITY_SHEET: "🌱", EXAM: "🗒️",
};

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  COMPLETED: { bg: "rgba(16,185,129,0.12)", color: "var(--green-dark)" },
  PENDING:   { bg: "rgba(245,158,11,0.12)", color: "var(--gold-dark)" },
  FAILED:    { bg: "rgba(239,68,68,0.12)",  color: "#dc2626" },
};

const NAV = [
  { id: "library",       icon: "📚", label: "My Library" },
  { id: "subscriptions", icon: "⭐", label: "Subscriptions" },
  { id: "orders",        icon: "💳", label: "Orders" },
  { id: "profile",       icon: "👤", label: "Profile" },
  { id: "quizzes",       icon: "🧩", label: "My Quizzes", href: "/quizzes" },
  { id: "ai",            icon: "✨", label: "AI Tutor",   href: "/ai-assistant" },
];

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("library");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Profile edit
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("getrij_token");
    if (!token) { router.push("/login"); return; }

    authApi.me().then(meData => {
      const u = meData.user;
      // Role-based hub redirects
      if (u.role === "STUDENT") { router.replace("/student-hub"); return; }
      if (u.role === "TEACHER") { router.replace("/teacher-hub"); return; }
      if (u.role === "PARENT")  { router.replace("/parent-hub");  return; }
      // ADMIN / SUPER_ADMIN stay on /dashboard
      setUser(u);
      setProfileName(u.name);
      setProfilePhone(u.phone || "");
      Promise.allSettled([
        paymentsApi.orders(),
        paymentsApi.subscriptions(),
      ]).then(([ordersData, subsData]) => {
        if (ordersData.status === "fulfilled") setOrders(ordersData.value.orders);
        if (subsData.status === "fulfilled") setSubscriptions(subsData.value.subscriptions);
      });
    }).catch(() => {
      localStorage.removeItem("getrij_token");
      localStorage.removeItem("getrij_user");
      router.push("/login");
    }).finally(() => setLoading(false));
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("getrij_token");
    localStorage.removeItem("getrij_user");
    router.push("/");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authApi.updateProfile({ name: profileName, phone: profilePhone });
      setUser(res.user);
      localStorage.setItem("getrij_user", JSON.stringify(res.user));
      setProfileMsg("Profile saved successfully!");
      setTimeout(() => setProfileMsg(""), 3000);
    } catch {
      setProfileMsg("Failed to save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  // Library is downloads from orders
  const library = orders.filter(o => o.paymentStatus === "COMPLETED" && o.resource);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg-page)" }}>
      <div className="text-center">
        <div className="w-10 h-10 border-2 border-t-transparent rounded-full animate-spin mx-auto mb-3"
          style={{ borderColor: "var(--green)" }} />
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>Loading your dashboard...</p>
      </div>
    </div>
  );

  if (!user) return null;

  const firstName = user.name.split(" ")[0];

  return (
    <div className="min-h-screen flex" style={{ background: "var(--bg-page)" }}>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed top-0 left-0 h-full w-64 z-50 flex flex-col transition-transform duration-300 border-r
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 md:static md:z-auto`}
        style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>

        <div className="p-5 border-b flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-white text-base"
              style={{ background: "var(--green)" }}>G</div>
            <span className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>Getrij</span>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden text-xl leading-none" style={{ color: "var(--text-secondary)" }}>×</button>
        </div>

        {/* User info */}
        <div className="p-4 border-b" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg shrink-0 text-white"
              style={{ background: "var(--green)" }}>
              {user.name[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm truncate" style={{ color: "var(--text-primary)" }}>{user.name}</p>
              <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>{user.email}</p>
              <span className="badge-green text-xs mt-0.5 inline-flex">{user.role}</span>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV.map(item => item.href ? (
            <Link key={item.id} href={item.href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all"
              style={{ color: "var(--text-secondary)" }}
              onMouseEnter={e => { e.currentTarget.style.color = "var(--text-primary)"; e.currentTarget.style.background = "var(--bg-hover)"; }}
              onMouseLeave={e => { e.currentTarget.style.color = "var(--text-secondary)"; e.currentTarget.style.background = "transparent"; }}>
              <span className="text-base">{item.icon}</span>{item.label}
            </Link>
          ) : (
            <button key={item.id} onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${activeTab === item.id ? "nav-active" : ""}`}
              style={activeTab !== item.id ? { color: "var(--text-secondary)" } : {}}>
              <span className="text-base">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>

        <div className="p-3 border-t space-y-1" style={{ borderColor: "var(--border)" }}>
          <div className="px-3 py-2">
            <ThemeToggle />
          </div>
          <Link href="/resources"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all"
            style={{ color: "var(--text-secondary)" }}
            onMouseEnter={e => (e.currentTarget.style.color = "var(--green-dark)")}
            onMouseLeave={e => (e.currentTarget.style.color = "var(--text-secondary)")}>
            <span>🔍</span>Browse Resources
          </Link>
          <button onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all"
            style={{ color: "var(--text-muted)" }}
            onMouseEnter={e => { e.currentTarget.style.color = "#dc2626"; e.currentTarget.style.background = "rgba(239,68,68,0.08)"; }}
            onMouseLeave={e => { e.currentTarget.style.color = "var(--text-muted)"; e.currentTarget.style.background = "transparent"; }}>
            <span>🚪</span>Log Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="border-b px-4 sm:px-6 py-4 flex items-center justify-between gap-4 sticky top-0 z-30"
          style={{ background: "color-mix(in srgb, var(--bg-surface) 95%, transparent)", backdropFilter: "blur(12px)", borderColor: "var(--border)" }}>
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="md:hidden p-1.5 rounded-lg transition-colors"
              style={{ color: "var(--text-secondary)" }}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="font-bold text-lg" style={{ color: "var(--text-primary)", fontSize: "18px" }}>{NAV.find(n => n.id === activeTab)?.label || "Dashboard"}</h1>
          </div>
          <Link href="/resources" className="btn-green text-sm py-2 px-4">+ Get Resources</Link>
        </header>

        <div className="flex-1 p-4 sm:p-6 overflow-y-auto">
          {/* Welcome banner */}
          <div className="rounded-2xl p-5 sm:p-6 mb-6 border"
            style={{ background: "linear-gradient(135deg, rgba(16,185,129,0.08), rgba(245,158,11,0.04))", borderColor: "var(--green-border)" }}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-black" style={{ color: "var(--text-primary)", fontSize: "22px" }}>Welcome back, {firstName}! 👋</h2>
                <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
                  {library.length} resource{library.length !== 1 ? "s" : ""} in your library
                </p>
              </div>
              <div className="flex gap-3">
                {[
                  { label: "Library", value: library.length, icon: "📚" },
                  { label: "Orders", value: orders.length, icon: "💳" },
                  { label: "Role", value: user.role, icon: "🎓" },
                ].map(s => (
                  <div key={s.label} className="rounded-xl p-3 text-center min-w-[70px] border"
                    style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
                    <div className="text-lg">{s.icon}</div>
                    <div className="font-black text-sm mt-0.5" style={{ color: "var(--text-primary)" }}>{s.value}</div>
                    <div className="text-xs" style={{ color: "var(--text-muted)" }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Library Tab */}
          {activeTab === "library" && (
            <div>
              <div className="flex justify-between items-center mb-5">
                <h3 className="font-bold text-lg" style={{ color: "var(--text-primary)" }}>Purchased Resources</h3>
                <Link href="/resources" className="text-sm font-semibold transition-colors" style={{ color: "var(--green-dark)" }}>
                  Browse more →
                </Link>
              </div>
              {library.length === 0 ? (
                <div className="text-center py-16 rounded-2xl border"
                  style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
                  <p className="text-4xl mb-3">📚</p>
                  <p className="font-semibold mb-2" style={{ color: "var(--text-primary)" }}>No resources yet</p>
                  <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>Purchase resources to add them here</p>
                  <Link href="/resources" className="btn-green">Browse Resources</Link>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {library.map(order => (
                    <div key={order.id} className="card overflow-hidden">
                      <div className="p-4" style={{ background: "linear-gradient(135deg, rgba(16,185,129,0.12), rgba(16,185,129,0.04))" }}>
                        <span className="text-3xl">{TYPE_ICONS[order.resource?.title?.split(" ")[0] || ""] || "📄"}</span>
                      </div>
                      <div className="p-4">
                        <h4 className="font-bold text-sm mb-2 leading-snug" style={{ color: "var(--text-primary)" }}>{order.resource?.title}</h4>
                        <p className="text-xs mb-3" style={{ color: "var(--text-muted)" }}>
                          Purchased {new Date(order.createdAt).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}
                        </p>
                        <button className="w-full text-sm font-bold py-2 rounded-xl transition-colors"
                          style={{ background: "rgba(16,185,129,0.10)", color: "var(--green-dark)", border: "1px solid rgba(16,185,129,0.2)" }}>
                          ⬇️ Download PDF
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Subscriptions Tab */}
          {activeTab === "subscriptions" && (
            <div>
              {subscriptions.length === 0 ? (
                <div className="max-w-md mx-auto text-center py-16 rounded-2xl border"
                  style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
                  <span className="text-5xl">⭐</span>
                  <h3 className="font-bold text-xl mt-4 mb-2" style={{ color: "var(--text-primary)" }}>No active subscriptions</h3>
                  <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>Subscribe for unlimited access to all resources</p>
                  <Link href="/pricing" className="btn-green">View Pricing Plans</Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {subscriptions.map(sub => (
                    <div key={sub.id} className="card p-5 flex justify-between items-start gap-4">
                      <div>
                        <p className="font-bold" style={{ color: "var(--text-primary)" }}>{sub.plan.name}</p>
                        <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
                          KES {sub.plan.priceKes}/month
                        </p>
                        <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                          Expires {new Date(sub.expiresAt).toLocaleDateString("en-KE")}
                        </p>
                      </div>
                      <span className="badge-green">{sub.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Orders Tab */}
          {activeTab === "orders" && (
            <div className="rounded-2xl border overflow-hidden"
              style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
              <div className="p-5 border-b" style={{ borderColor: "var(--border)" }}>
                <h3 className="font-bold" style={{ color: "var(--text-primary)" }}>Order History</h3>
              </div>
              {orders.length === 0 ? (
                <div className="p-10 text-center" style={{ color: "var(--text-muted)" }}>No orders yet</div>
              ) : (
                <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                  {orders.map(order => (
                    <div key={order.id} className="px-5 py-4 flex items-center justify-between gap-4 transition-colors"
                      style={{ background: "transparent" }}
                      onMouseEnter={e => (e.currentTarget.style.background = "var(--bg-hover)")}
                      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm truncate" style={{ color: "var(--text-primary)" }}>{order.resource?.title || order.plan?.name || "Subscription"}</p>
                        <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                          {new Date(order.createdAt).toLocaleDateString("en-KE")} · {order.paymentMethod}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-black text-sm" style={{ color: "var(--green-dark)" }}>KES {order.amount}</p>
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full"
                          style={{
                            background: STATUS_STYLE[order.paymentStatus]?.bg || "rgba(107,114,128,0.15)",
                            color: STATUS_STYLE[order.paymentStatus]?.color || "var(--text-secondary)",
                          }}>
                          {order.paymentStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Profile Tab */}
          {activeTab === "profile" && (
            <div className="max-w-lg">
              <div className="card p-6">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl shrink-0 text-white"
                    style={{ background: "var(--green)" }}>
                    {user.name[0].toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-xl" style={{ color: "var(--text-primary)" }}>{user.name}</h3>
                    <p className="text-sm" style={{ color: "var(--text-muted)" }}>{user.email}</p>
                    <span className="badge-green mt-1">{user.role}</span>
                  </div>
                </div>

                {profileMsg && (
                  <div className={`rounded-xl p-3 mb-4 text-sm animate-scale-in ${profileMsg.includes("Failed") ? "toast-error" : "toast-success"}`}>
                    {profileMsg}
                  </div>
                )}

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>Full Name</label>
                    <input value={profileName} onChange={e => setProfileName(e.target.value)} className="input-dark" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>Email Address</label>
                    <input value={user.email} disabled className="input-dark opacity-50 cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>Phone</label>
                    <input value={profilePhone} onChange={e => setProfilePhone(e.target.value)} placeholder="+254 7XX XXX XXX" className="input-dark" />
                  </div>
                  <button type="submit" disabled={savingProfile} className="btn-green w-full justify-center py-3">
                    {savingProfile ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving...</> : "Save Changes"}
                  </button>
                </form>

                <button onClick={handleLogout}
                  className="w-full mt-3 py-3 rounded-xl font-bold text-sm transition-colors border"
                  style={{ background: "rgba(239,68,68,0.08)", color: "#dc2626", borderColor: "rgba(239,68,68,0.2)" }}
                  onMouseEnter={e => (e.currentTarget.style.background = "rgba(239,68,68,0.15)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "rgba(239,68,68,0.08)")}>
                  Log Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
