"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { resourcesApi, paymentsApi, type Resource, type EducationLevel } from "@/lib/api";
import ThemeToggle from "@/components/ThemeToggle";

const TYPE_ICONS: Record<string, string> = {
  NOTES: "📚", PAST_PAPER: "📝", CAT: "✅", REVISION: "🔁",
  Q_BANK: "❓", MARKING_SCHEME: "📊", ACTIVITY_SHEET: "🌱", EXAM: "🗒️",
};
const TYPE_LABELS: Record<string, string> = {
  NOTES: "Notes", PAST_PAPER: "Past Paper", CAT: "CAT", REVISION: "Revision",
  Q_BANK: "Q-Bank", MARKING_SCHEME: "Marking Scheme", ACTIVITY_SHEET: "Activity Sheet", EXAM: "Exam",
};
const TYPE_COLORS: Record<string, string> = {
  NOTES: "from-emerald-600 to-teal-700", PAST_PAPER: "from-blue-700 to-indigo-800",
  CAT: "from-green-600 to-emerald-700", REVISION: "from-teal-600 to-cyan-700",
  Q_BANK: "from-violet-700 to-purple-800", MARKING_SCHEME: "from-slate-600 to-gray-700",
  ACTIVITY_SHEET: "from-lime-600 to-green-700", EXAM: "from-red-700 to-rose-800",
};

type CartItem = Resource & { quantity: number };

export default function ResourcesPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [levels, setLevels] = useState<EducationLevel[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedGrade, setSelectedGrade] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedType, setSelectedType] = useState("");

  // Cart
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [showFilter, setShowFilter] = useState(false);

  // Payment modal
  const [checkoutItem, setCheckoutItem] = useState<CartItem | null>(null);
  const [phone, setPhone] = useState("");
  const [paying, setPaying] = useState(false);
  const [payMsg, setPayMsg] = useState("");

  const fetchResources = useCallback(async () => {
    setLoading(true);
    try {
      const data = await resourcesApi.list({
        level: selectedLevel, grade: selectedGrade,
        subject: selectedSubject, type: selectedType,
        search, page: currentPage, limit: 12,
      });
      setResources(data.resources);
      setTotal(data.pagination.total);
      setTotalPages(data.pagination.totalPages);
    } catch {
      // fallback silently
    } finally {
      setLoading(false);
    }
  }, [selectedLevel, selectedGrade, selectedSubject, selectedType, search, currentPage]);

  useEffect(() => { fetchResources(); }, [fetchResources]);

  useEffect(() => {
    resourcesApi.levels().then(d => setLevels(d.levels)).catch(() => {});
  }, []);

  const toggleCart = (resource: Resource) => {
    setCart(prev => {
      const exists = prev.find(c => c.id === resource.id);
      if (exists) return prev.filter(c => c.id !== resource.id);
      return [...prev, { ...resource, quantity: 1 }];
    });
  };

  const inCart = (id: string) => cart.some(c => c.id === id);
  const cartTotal = cart.reduce((s, c) => s + (c.isFree ? 0 : c.priceKes), 0);

  const handleCheckout = async () => {
    const items = checkoutItem ? [checkoutItem] : cart;
    if (!items.length || !phone) return;
    setPaying(true);
    setPayMsg("");
    try {
      const token = localStorage.getItem("getrij_token");
      if (!token) { setPayMsg("Please log in to checkout."); setPaying(false); return; }
      const amount = items.reduce((s, i) => s + (i.isFree ? 0 : i.priceKes), 0);
      const res = await paymentsApi.stkPush({
        phone,
        amount,
        resourceId: items.length === 1 ? items[0].id : undefined,
      });
      setPayMsg(`✅ ${res.message}`);
      setCart([]);
      setCheckoutItem(null);
    } catch (err: unknown) {
      setPayMsg(err instanceof Error ? `❌ ${err.message}` : "❌ Payment failed");
    } finally {
      setPaying(false);
    }
  };

  const currentLevel = levels.find(l => l.slug === selectedLevel);
  const availableGrades = currentLevel?.grades ?? [];
  const allSubjects = levels.flatMap(l => l.grades.flatMap(g =>
    (g as unknown as { gradeSubjects?: { subject: { name: string; slug: string } }[] }).gradeSubjects?.map(gs => gs.subject) ?? []
  ));
  const uniqueSubjects = Array.from(new Map(allSubjects.map(s => [s.slug, s])).values());

  const resetFilters = () => {
    setSelectedLevel(""); setSelectedGrade(""); setSelectedSubject("");
    setSelectedType(""); setSearch(""); setCurrentPage(1);
  };

  const Sidebar = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="font-bold" style={{ color: "var(--text-primary)" }}>🔍 Filters</h2>
        <button onClick={resetFilters} className="text-xs font-bold transition-colors"
          style={{ color: "var(--green-dark)" }}>Reset all</button>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>Search</label>
        <input type="text" placeholder="Search resources..." value={search}
          onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} className="input-dark text-sm" />
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>Level</label>
        <div className="space-y-1">
          {[{ label: "All Levels", slug: "" }, ...levels.map(l => ({ label: l.name, slug: l.slug }))].map(l => (
            <button key={l.slug} onClick={() => { setSelectedLevel(l.slug); setSelectedGrade(""); setCurrentPage(1); }}
              className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-all"
              style={{
                background: selectedLevel === l.slug ? "var(--green)" : "transparent",
                color: selectedLevel === l.slug ? "var(--text-inverse)" : "var(--text-secondary)",
              }}>
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {availableGrades.length > 0 && (
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>Grade / Form</label>
          <select value={selectedGrade} onChange={e => { setSelectedGrade(e.target.value); setCurrentPage(1); }} className="input-dark text-sm">
            <option value="">All Grades</option>
            {availableGrades.map(g => <option key={g.id} value={g.slug}>{g.name}</option>)}
          </select>
        </div>
      )}

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>Subject</label>
        <select value={selectedSubject} onChange={e => { setSelectedSubject(e.target.value); setCurrentPage(1); }} className="input-dark text-sm">
          <option value="">All Subjects</option>
          {uniqueSubjects.map(s => <option key={s.slug} value={s.slug}>{s.name}</option>)}
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>Type</label>
        <div className="space-y-1">
          <button onClick={() => { setSelectedType(""); setCurrentPage(1); }}
            className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-all"
            style={{
              background: !selectedType ? "var(--green)" : "transparent",
              color: !selectedType ? "var(--text-inverse)" : "var(--text-secondary)",
            }}>
            📄 All Types
          </button>
          {Object.entries(TYPE_LABELS).map(([key, label]) => (
            <button key={key} onClick={() => { setSelectedType(key); setCurrentPage(1); }}
              className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-all"
              style={{
                background: selectedType === key ? "var(--green)" : "transparent",
                color: selectedType === key ? "var(--text-inverse)" : "var(--text-secondary)",
              }}>
              {TYPE_ICONS[key]} {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const SkeletonCard = () => (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
      <div className="skeleton h-24" />
      <div className="p-5 space-y-3">
        <div className="skeleton h-4 rounded w-3/4" />
        <div className="skeleton h-3 rounded w-full" />
        <div className="skeleton h-3 rounded w-1/2" />
        <div className="skeleton h-9 rounded-xl mt-2" />
      </div>
    </div>
  );

  return (
    <main className="min-h-screen" style={{ background: "var(--bg-page)" }}>

      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b backdrop-blur-xl"
        style={{ background: "color-mix(in srgb, var(--bg-surface) 95%, transparent)", borderColor: "var(--border)" }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex justify-between items-center gap-4">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-white text-lg"
              style={{ background: "var(--green)" }}>G</div>
            <span className="font-display text-xl font-bold" style={{ color: "var(--text-primary)" }}>Getrij</span>
          </Link>
          <div className="hidden md:flex gap-6 text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
            <Link href="/" className="hover:text-current transition-colors">Home</Link>
            <Link href="/resources" className="font-bold" style={{ color: "var(--green-dark)" }}>Resources</Link>
            <Link href="/quizzes" className="hover:text-current transition-colors">Quizzes</Link>
            <Link href="/pricing" className="hover:text-current transition-colors">Pricing</Link>
            <Link href="/ai-assistant" className="hover:text-current transition-colors">✨ AI Tutor</Link>
          </div>
          <div className="flex gap-2 items-center">
            <ThemeToggle className="hidden sm:inline-flex" />
            <button onClick={() => setShowCart(true)}
              className="relative flex items-center gap-2 text-sm font-bold px-4 py-2 rounded-xl transition-all"
              style={{ background: "var(--green)", color: "var(--text-inverse)" }}>
              🛒 Cart
              {cart.length > 0 && (
                <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-black"
                  style={{ background: "var(--bg-page)", color: "var(--text-primary)" }}>{cart.length}</span>
              )}
            </button>
            <Link href="/login" className="hidden sm:block text-sm font-semibold px-3 py-2 rounded-xl border transition-all"
              style={{ color: "var(--text-secondary)", borderColor: "var(--border)" }}>
              Log in
            </Link>
          </div>
        </div>
      </nav>

      {/* Header */}
      <div className="border-b py-10 px-4 sm:px-6"
        style={{ background: "linear-gradient(135deg, var(--bg-surface-alt), rgba(16,185,129,0.04))", borderColor: "var(--border)" }}>
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-black mb-1" style={{ color: "var(--text-primary)", fontSize: "30px" }}>Browse Resources</h1>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              <span className="font-bold" style={{ color: "var(--green-dark)" }}>{total}</span> resources — notes, past papers, CATs &amp; more
            </p>
          </div>
          <button onClick={() => setShowFilter(true)}
            className="md:hidden flex items-center gap-2 text-sm font-semibold px-4 py-2.5 rounded-xl border self-start"
            style={{ background: "var(--bg-surface)", borderColor: "var(--border)", color: "var(--text-secondary)" }}>
            ⚙️ Filters {(selectedLevel || selectedGrade || selectedSubject || selectedType || search) &&
              <span className="w-2 h-2 rounded-full" style={{ background: "var(--green)" }} />}
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex gap-8">

        {/* Desktop Sidebar */}
        <aside className="hidden md:block w-64 shrink-0">
          <div className="sticky top-24 rounded-2xl p-6 border" style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
            <Sidebar />
          </div>
        </aside>

        {/* Grid */}
        <div className="flex-1 min-w-0">
          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array(6).fill(0).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : resources.length === 0 ? (
            <div className="text-center py-24">
              <p className="text-5xl mb-4">🔍</p>
              <p className="text-lg mb-2 font-semibold" style={{ color: "var(--text-primary)" }}>No resources found</p>
              <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>Try adjusting your filters</p>
              <button onClick={resetFilters} className="btn-green">Reset Filters</button>
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {resources.map(r => {
                  const added = inCart(r.id);
                  return (
                    <div key={r.id} className="card group overflow-hidden">
                      <div className={`bg-gradient-to-br ${TYPE_COLORS[r.resourceType] || "from-slate-700 to-slate-800"} p-5`}>
                        <span className="text-3xl">{TYPE_ICONS[r.resourceType] || "📄"}</span>
                        <div className="flex justify-between items-center mt-3">
                          <span className="text-xs font-bold px-2.5 py-1 rounded-full text-white/80"
                            style={{ background: "rgba(0,0,0,0.3)" }}>
                            {TYPE_LABELS[r.resourceType] || r.resourceType}
                          </span>
                          {r.isFree && (
                            <span className="text-xs font-black px-2.5 py-1 rounded-full text-white"
                              style={{ background: "var(--green-dark)" }}>FREE</span>
                          )}
                          {r.year && !r.isFree && (
                            <span className="text-xs px-2 py-1 rounded-full text-white/70"
                              style={{ background: "rgba(0,0,0,0.3)" }}>{r.year}</span>
                          )}
                        </div>
                      </div>

                      <div className="p-5">
                        <h3 className="font-bold mb-1.5 leading-snug text-sm" style={{ color: "var(--text-primary)" }}>
                          {r.title}
                        </h3>
                        {r.description && (
                          <p className="text-xs mb-3 line-clamp-2" style={{ color: "var(--text-muted)" }}>{r.description}</p>
                        )}
                        <div className="flex flex-wrap gap-1.5 mb-4">
                          {r.gradeSubject?.grade?.educationLevel && (
                            <span className="text-xs px-2.5 py-1 rounded-full font-medium"
                              style={{ background: "rgba(16,185,129,0.12)", color: "var(--green-dark)", border: "1px solid rgba(16,185,129,0.2)" }}>
                              {r.gradeSubject.grade.educationLevel.name}
                            </span>
                          )}
                          {r.gradeSubject?.grade && (
                            <span className="text-xs px-2.5 py-1 rounded-full" style={{ background: "var(--bg-hover)", color: "var(--text-secondary)" }}>
                              {r.gradeSubject.grade.name}
                            </span>
                          )}
                          {r.gradeSubject?.subject && (
                            <span className="text-xs px-2.5 py-1 rounded-full" style={{ background: "var(--bg-hover)", color: "var(--text-secondary)" }}>
                              {r.gradeSubject.subject.name}
                            </span>
                          )}
                        </div>
                        <div className="flex justify-between items-center">
                          <p className="text-xl font-black" style={{ color: "var(--green-dark)" }}>
                            {r.isFree ? "FREE" : `KES ${r.priceKes}`}
                          </p>
                          <button onClick={() => toggleCart(r)}
                            className="px-4 py-2 rounded-xl font-bold text-sm transition-all"
                            style={{
                              background: added ? "rgba(16,185,129,0.12)" : "var(--green)",
                              color: added ? "var(--green-dark)" : "var(--text-inverse)",
                              border: added ? "1px solid rgba(16,185,129,0.3)" : "none",
                            }}>
                            {added ? "✓ Added" : r.isFree ? "Download" : "Add to Cart"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-10">
                  <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}
                    className="px-4 py-2 rounded-xl text-sm font-bold border transition-all disabled:opacity-40"
                    style={{ background: "var(--bg-surface)", borderColor: "var(--border)", color: "var(--text-secondary)" }}>
                    ← Prev
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => i + 1).map(p => (
                    <button key={p} onClick={() => setCurrentPage(p)}
                      className="w-10 h-10 rounded-xl text-sm font-bold transition-all"
                      style={{
                        background: currentPage === p ? "var(--green)" : "var(--bg-surface)",
                        color: currentPage === p ? "var(--text-inverse)" : "var(--text-secondary)",
                        border: `1px solid ${currentPage === p ? "var(--green)" : "var(--border)"}`,
                      }}>
                      {p}
                    </button>
                  ))}
                  <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}
                    className="px-4 py-2 rounded-xl text-sm font-bold border transition-all disabled:opacity-40"
                    style={{ background: "var(--bg-surface)", borderColor: "var(--border)", color: "var(--text-secondary)" }}>
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {showFilter && (
        <div className="fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowFilter(false)} />
          <div className="relative z-10 w-80 max-w-[90vw] border-r overflow-y-auto p-5"
            style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
            <div className="flex justify-between items-center mb-5">
              <span className="font-bold text-lg" style={{ color: "var(--text-primary)" }}>Filters</span>
              <button onClick={() => setShowFilter(false)} className="text-2xl leading-none" style={{ color: "var(--text-secondary)" }}>×</button>
            </div>
            <Sidebar />
            <button onClick={() => setShowFilter(false)} className="btn-green w-full justify-center mt-6">Apply Filters</button>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {showCart && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowCart(false)} />
          <div className="relative z-10 w-96 max-w-[95vw] border-l flex flex-col"
            style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}>
            <div className="p-5 border-b flex justify-between items-center" style={{ borderColor: "var(--border)" }}>
              <span className="font-bold text-lg" style={{ color: "var(--text-primary)" }}>🛒 Cart ({cart.length})</span>
              <button onClick={() => setShowCart(false)} className="text-2xl leading-none" style={{ color: "var(--text-secondary)" }}>×</button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {cart.length === 0 ? (
                <div className="text-center py-16" style={{ color: "var(--text-muted)" }}>
                  <p className="text-4xl mb-3">🛒</p><p>Your cart is empty</p>
                </div>
              ) : cart.map(r => (
                <div key={r.id} className="rounded-xl p-4 border flex justify-between items-start gap-3"
                  style={{ background: "var(--bg-surface-alt)", borderColor: "var(--border)" }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold leading-snug truncate" style={{ color: "var(--text-primary)" }}>{r.title}</p>
                    <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                      {r.gradeSubject?.grade?.name} · {r.gradeSubject?.subject?.name}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-sm" style={{ color: "var(--green-dark)" }}>
                      {r.isFree ? "FREE" : `KES ${r.priceKes}`}
                    </p>
                    <button onClick={() => toggleCart(r)} className="text-xs mt-1 transition-colors" style={{ color: "#dc2626" }}>Remove</button>
                  </div>
                </div>
              ))}
            </div>

            {cart.length > 0 && (
              <div className="p-5 border-t" style={{ borderColor: "var(--border)" }}>
                <div className="flex justify-between items-center mb-4">
                  <span className="font-semibold" style={{ color: "var(--text-secondary)" }}>Total</span>
                  <span className="font-black text-xl" style={{ color: "var(--green-dark)" }}>KES {cartTotal}</span>
                </div>
                <div className="mb-3">
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--text-muted)" }}>M-Pesa Phone</label>
                  <div className="flex gap-2">
                    <div className="rounded-xl px-3 py-3 text-sm font-semibold shrink-0"
                      style={{ background: "var(--bg-surface-alt)", border: "1.5px solid var(--border)", color: "var(--text-faint)" }}>+254</div>
                    <input type="tel" placeholder="7XX XXX XXX" value={phone} onChange={e => setPhone(e.target.value)} className="input-dark flex-1 text-sm" />
                  </div>
                </div>
                {payMsg && (
                  <p className="text-xs mb-3 font-semibold" style={{ color: payMsg.startsWith("✅") ? "var(--green-dark)" : "#dc2626" }}>{payMsg}</p>
                )}
                <button onClick={handleCheckout} disabled={paying || !phone}
                  className="btn-green w-full justify-center py-3.5 text-base disabled:opacity-50">
                  {paying ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Processing...</> : "Pay with M-Pesa →"}
                </button>
                <Link href="/login">
                  <button className="w-full mt-2 text-sm py-2 transition-colors" style={{ color: "var(--text-muted)" }}>
                    Login to continue
                  </button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
