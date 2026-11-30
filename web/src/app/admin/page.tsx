"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { adminApi, resourcesApi, uploadFile, type User, type Resource, type Order, type AdminStats } from "@/lib/api";
import { useRouter } from "next/navigation";

type Section = "dashboard" | "resources" | "upload" | "users" | "orders" | "quizzes" | "curriculum" | "packs" | "revenue";

const RESOURCE_TYPES = ["NOTES","PAST_PAPER","CAT","EXAM","REVISION","Q_BANK","MARKING_SCHEME","ACTIVITY_SHEET"];
const TYPE_LABELS: Record<string,string> = { NOTES:"Notes",PAST_PAPER:"Past Paper",CAT:"CAT",EXAM:"Exam",REVISION:"Revision",Q_BANK:"Q-Bank",MARKING_SCHEME:"Marking Scheme",ACTIVITY_SHEET:"Activity Sheet" };
const STATUS_STYLE: Record<string,string> = { COMPLETED:"rgba(16,185,129,0.12)–var(--green-light)",PENDING:"rgba(245,158,11,0.12)–var(--gold-light)",FAILED:"rgba(239,68,68,0.12)–#fca5a5" };
const ROLE_COLORS: Record<string,{bg:string,color:string}> = {
  SUPER_ADMIN: { bg:"rgba(245,158,11,0.15)", color:"var(--gold-light)" },
  ADMIN:       { bg:"rgba(239,68,68,0.12)",  color:"#fca5a5" },
  TEACHER:     { bg:"rgba(59,130,246,0.12)", color:"#93c5fd" },
  STUDENT:     { bg:"rgba(16,185,129,0.12)", color:"var(--green-light)" },
  PARENT:      { bg:"rgba(168,85,247,0.12)", color:"#c4b5fd" },
};

export default function AdminPage() {
  const router = useRouter();
  const [section, setSection] = useState<Section>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [statsData, setStatsData] = useState<AdminStats | null>(null);
  const [resources, setResources] = useState<Resource[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{msg:string,type:"success"|"error"} | null>(null);

  const [metaLevels, setMetaLevels] = useState<{ id:string;name:string;slug:string;grades:{id:string;name:string;slug:string}[] }[]>([]);
  const [metaSubjects, setMetaSubjects] = useState<{ id:string;name:string;slug:string }[]>([]);

  const [uploadForm, setUploadForm] = useState({
    title:"",description:"",resourceType:"",level:"",grade:"",subject:"",
    priceKes:"",isFree:false,year:"",term:"",
  });
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submittingUpload, setSubmittingUpload] = useState(false);

  const [searchUsers, setSearchUsers] = useState("");
  const [searchResources, setSearchResources] = useState("");

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("getrij_token");
      if (!token) { router.push("/login"); return; }

      const [stats, usersData, resData, ordersData, levelsData, subjData] = await Promise.all([
        adminApi.stats(),
        adminApi.users({ limit: "100" }),
        adminApi.resources({ limit: "100" }),
        adminApi.orders({ limit: "100" }),
        resourcesApi.levels(),
        resourcesApi.subjects(),
      ]);

      setStatsData(stats);
      setUsers(usersData.users);
      setResources(resData.resources);
      setOrders(ordersData.orders);
      setMetaLevels(levelsData.levels);
      setMetaSubjects(subjData.subjects);
    } catch {
      showToast("Failed to connect to backend API", "error");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadForm.title || !uploadForm.resourceType || !uploadForm.grade || !uploadForm.subject) {
      return showToast("Fill all required fields", "error");
    }

    // Find gradeSubjectId
    const levelData = metaLevels.find(l => l.slug === uploadForm.level);
    const gradeData = levelData?.grades.find(g => g.slug === uploadForm.grade);
    const subjectData = metaSubjects.find(s => s.slug === uploadForm.subject);
    if (!gradeData || !subjectData) return showToast("Invalid level/grade/subject selection", "error");

    setSubmittingUpload(true);
    try {
      // Upload file first if selected
      let fileUrl = "";
      let fileName = "";
      if (uploadedFile) {
        setUploadingFile(true);
        const uploaded = await uploadFile(uploadedFile);
        fileUrl = uploaded.fileUrl;
        fileName = uploaded.fileName;
        setUploadingFile(false);
      }

      // Find gradeSubjectId via resource query
      let gradeSubjectId = "";
      const sampleRes = await resourcesApi.list({ grade: uploadForm.grade, subject: uploadForm.subject, limit: 1 });
      if (sampleRes.resources[0]?.gradeSubjectId) {
        gradeSubjectId = sampleRes.resources[0].gradeSubjectId;
      } else {
        // Fallback: try to get from gradeSubject relation
        gradeSubjectId = sampleRes.resources[0]?.gradeSubject?.grade?.id || "";
      }

      if (!gradeSubjectId) {
        return showToast("No GradeSubject record found. Ensure the database is seeded.", "error");
      }

      await resourcesApi.create({
        title: uploadForm.title,
        description: uploadForm.description,
        resourceType: uploadForm.resourceType,
        gradeSubjectId,
        fileUrl: fileUrl || undefined,
        fileName: fileName || undefined,
        priceKes: uploadForm.isFree ? 0 : parseFloat(uploadForm.priceKes) || 0,
        isFree: uploadForm.isFree,
        year: uploadForm.year ? parseInt(uploadForm.year) : undefined,
        term: uploadForm.term ? parseInt(uploadForm.term) : undefined,
      });

      showToast("Resource uploaded successfully!");
      setUploadForm({ title:"",description:"",resourceType:"",level:"",grade:"",subject:"",priceKes:"",isFree:false,year:"",term:"" });
      setUploadedFile(null);
      fetchAll();
      setSection("resources");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setSubmittingUpload(false);
      setUploadingFile(false);
    }
  };

  const deleteResource = async (id: string) => {
    if (!confirm("Delete this resource?")) return;
    try {
      await resourcesApi.delete(id);
      showToast("Resource deleted");
      setResources(prev => prev.filter(r => r.id !== id));
    } catch {
      showToast("Delete failed", "error");
    }
  };

  const updateRole = async (id: string, role: string) => {
    try {
      await adminApi.updateUserRole(id, role);
      showToast(`Role updated to ${role}`);
      setUsers(prev => prev.map(u => u.id === id ? { ...u, role: role as User["role"] } : u));
    } catch {
      showToast("Failed to update role", "error");
    }
  };

  const seedDB = async () => {
    try {
      await adminApi.seed();
      showToast("Database seeded successfully!");
      fetchAll();
    } catch {
      showToast("Seed failed", "error");
    }
  };

  const filteredUsers = users.filter(u =>
    u.name?.toLowerCase().includes(searchUsers.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchUsers.toLowerCase())
  );
  const filteredResources = resources.filter(r =>
    r.title?.toLowerCase().includes(searchResources.toLowerCase())
  );

  const stats = statsData?.stats;
  const recentOrders = statsData?.recentOrders || [];

  const NAV_ITEMS: { id: Section; icon: string; label: string }[] = [
    { id: "dashboard",  icon: "📊", label: "Dashboard" },
    { id: "resources",  icon: "📚", label: "Resources" },
    { id: "upload",     icon: "⬆️",  label: "Upload" },
    { id: "users",      icon: "👥", label: "Users" },
    { id: "orders",     icon: "💳", label: "Orders" },
    { id: "quizzes",    icon: "🧩", label: "Quizzes" },
    { id: "curriculum", icon: "🗺️", label: "Curriculum Map" },
    { id: "packs",      icon: "📦", label: "Resource Packs" },
    { id: "revenue",    icon: "💰", label: "Revenue" },
  ];

  return (
    <div className="min-h-screen flex" style={{ background: "#0d0d0d" }}>

      {/* Toast */}
      {toast && (
        <div className={`toast ${toast.type === "success" ? "toast-success" : "toast-error"}`}>
          {toast.type === "success" ? "✅" : "❌"} {toast.msg}
        </div>
      )}

      {/* Sidebar */}
      <aside className={`${sidebarOpen ? "w-60" : "w-16"} flex-shrink-0 flex flex-col h-screen sticky top-0 border-r transition-all duration-300`}
        style={{ background: "var(--black-soft)", borderColor: "var(--black-border)" }}>
        <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: "var(--black-border)" }}>
          {sidebarOpen && (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-black text-base"
                style={{ background: "var(--green)" }}>G</div>
              <span className="font-display font-bold text-white text-sm">Getrij Admin</span>
            </div>
          )}
          <button onClick={() => setSidebarOpen(!sidebarOpen)}
            className="ml-auto text-xs p-1.5 rounded-lg transition-colors"
            style={{ color: "var(--white-faint)", background: "var(--black-hover)" }}>
            {sidebarOpen ? "◀" : "▶"}
          </button>
        </div>

        <nav className="flex-1 p-2 space-y-1">
          {NAV_ITEMS.map(item => (
            <button key={item.id} onClick={() => setSection(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                section === item.id ? "nav-active" : ""
              }`}
              style={section !== item.id ? { color: "var(--white-muted)" } : {}}>
              <span className="text-base shrink-0">{item.icon}</span>
              {sidebarOpen && <span>{item.label}</span>}
            </button>
          ))}
        </nav>

        {sidebarOpen && (
          <div className="p-3 border-t space-y-1" style={{ borderColor: "var(--black-border)" }}>
            <button onClick={seedDB}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all"
              style={{ color: "var(--white-muted)" }}
              onMouseEnter={e => (e.currentTarget.style.color = "var(--green-light)")}
              onMouseLeave={e => (e.currentTarget.style.color = "var(--white-muted)")}>
              🌱 Seed Database
            </button>
            <Link href="/"
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all"
              style={{ color: "var(--white-muted)" }}
              onMouseEnter={e => (e.currentTarget.style.color = "white")}
              onMouseLeave={e => (e.currentTarget.style.color = "var(--white-muted)")}>
              🌐 View Site
            </Link>
          </div>
        )}
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto">
        <header className="border-b px-6 py-4 flex justify-between items-center sticky top-0 z-30 backdrop-blur-xl"
          style={{ background: "rgba(17,17,17,0.95)", borderColor: "var(--black-border)" }}>
          <h1 className="font-display font-bold text-white flex items-center gap-2">
            <span>{NAV_ITEMS.find(n => n.id === section)?.icon}</span>
            {NAV_ITEMS.find(n => n.id === section)?.label}
          </h1>
          <div className="flex items-center gap-3">
            <button onClick={() => setSection("upload")} className="btn-green text-sm py-2 px-4">+ Upload</button>
            <div className="w-9 h-9 rounded-full flex items-center justify-center font-black text-black text-sm"
              style={{ background: "var(--green)" }}>A</div>
          </div>
        </header>

        <div className="p-6 max-w-7xl mx-auto">

          {loading && section === "dashboard" ? (
            <div className="flex justify-center items-center h-64">
              <div className="w-10 h-10 border-2 border-t-transparent rounded-full animate-spin"
                style={{ borderColor: "var(--green)" }} />
            </div>
          ) : (
            <>
              {/* DASHBOARD */}
              {section === "dashboard" && (
                <div className="space-y-6 animate-fade-in">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: "Total Revenue", value: `KES ${stats?.totalRevenue?.toLocaleString() || 0}`, icon: "💰", color: "var(--green)" },
                      { label: "Total Users", value: stats?.totalUsers || 0, icon: "🎓", color: "#60a5fa" },
                      { label: "Resources", value: stats?.totalResources || 0, icon: "📚", color: "var(--gold)" },
                      { label: "Active Subs", value: stats?.activeSubscriptions || 0, icon: "⭐", color: "#c4b5fd" },
                    ].map(s => (
                      <div key={s.label} className="card p-6">
                        <div className="flex justify-between items-start mb-4">
                          <span className="text-3xl">{s.icon}</span>
                        </div>
                        <p className="font-display text-2xl font-black text-white">{s.value}</p>
                        <p className="text-sm mt-1 font-medium" style={{ color: "var(--white-faint)" }}>{s.label}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid lg:grid-cols-2 gap-6">
                    <div className="card overflow-hidden">
                      <div className="p-5 border-b flex justify-between items-center" style={{ borderColor: "var(--black-border)" }}>
                        <h2 className="font-bold text-white">Recent Orders</h2>
                        <button onClick={() => setSection("orders")} className="text-sm font-bold transition-colors" style={{ color: "var(--green-light)" }}>View all</button>
                      </div>
                      <div>
                        {recentOrders.slice(0, 5).map((order) => (
                          <div key={order.id} className="px-5 py-4 flex items-center justify-between hover:bg-white/[0.02] transition-colors border-b last:border-b-0" style={{ borderColor: "var(--black-border)" }}>
                            <div>
                              <p className="font-bold text-white text-sm">{order.user?.name || "Unknown"}</p>
                              <p className="text-xs mt-0.5" style={{ color: "var(--white-faint)" }}>{order.resource?.title || order.plan?.name || "Subscription"}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-black text-sm text-white">KES {order.amount}</p>
                              <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                                style={{
                                  background: order.paymentStatus === "COMPLETED" ? "rgba(16,185,129,0.12)" : order.paymentStatus === "PENDING" ? "rgba(245,158,11,0.12)" : "rgba(239,68,68,0.12)",
                                  color: order.paymentStatus === "COMPLETED" ? "var(--green-light)" : order.paymentStatus === "PENDING" ? "var(--gold-light)" : "#fca5a5",
                                }}>
                                {order.paymentStatus}
                              </span>
                            </div>
                          </div>
                        ))}
                        {recentOrders.length === 0 && <p className="p-6 text-center text-sm" style={{ color: "var(--white-faint)" }}>No orders yet</p>}
                      </div>
                    </div>

                    <div className="card p-6">
                      <h2 className="font-bold text-white mb-5">Quick Actions</h2>
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { label: "Upload Resource", icon: "⬆️", action: () => setSection("upload") },
                          { label: "View Users", icon: "👥", action: () => setSection("users") },
                          { label: "View Orders", icon: "💳", action: () => setSection("orders") },
                          { label: "Seed DB", icon: "🌱", action: seedDB },
                        ].map(a => (
                          <button key={a.label} onClick={a.action}
                            className="rounded-xl p-5 text-center transition-all hover:-translate-y-0.5 border"
                            style={{ background: "var(--black-hover)", borderColor: "var(--black-border)", color: "var(--white-muted)" }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor = "var(--green-border)"; e.currentTarget.style.color = "white"; }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--black-border)"; e.currentTarget.style.color = "var(--white-muted)"; }}>
                            <span className="text-2xl block mb-2">{a.icon}</span>
                            <span className="text-xs font-bold">{a.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* RESOURCES */}
              {section === "resources" && (
                <div className="space-y-5 animate-fade-in">
                  <div className="flex justify-between items-center p-4 rounded-2xl border"
                    style={{ background: "var(--black-card)", borderColor: "var(--black-border)" }}>
                    <input type="text" placeholder="Search resources..." value={searchResources}
                      onChange={e => setSearchResources(e.target.value)} className="input-dark w-80 text-sm" />
                    <button onClick={() => setSection("upload")} className="btn-green text-sm py-2 px-4">+ Upload New</button>
                  </div>
                  <div className="card overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="border-b text-left" style={{ borderColor: "var(--black-border)", background: "var(--black-hover)" }}>
                          <tr>
                            {["Title","Type","Subject","Price","Status","Actions"].map(h => (
                              <th key={h} className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--white-faint)" }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {filteredResources.map(r => (
                            <tr key={r.id} className="border-b hover:bg-white/[0.02] transition-colors" style={{ borderColor: "var(--black-border)" }}>
                              <td className="px-5 py-4">
                                <p className="font-bold text-white text-sm">{r.title}</p>
                                <p className="text-xs mt-0.5" style={{ color: "var(--white-faint)" }}>
                                  {r.gradeSubject?.grade?.name} · {r.gradeSubject?.grade?.educationLevel?.name}
                                </p>
                              </td>
                              <td className="px-5 py-4">
                                <span className="text-xs font-bold px-2.5 py-1 rounded-md"
                                  style={{ background: "rgba(16,185,129,0.12)", color: "var(--green-light)" }}>
                                  {TYPE_LABELS[r.resourceType] || r.resourceType}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-sm" style={{ color: "var(--white-muted)" }}>
                                {r.gradeSubject?.subject?.name || "—"}
                              </td>
                              <td className="px-5 py-4 font-black text-sm text-white">
                                {r.isFree ? <span style={{ color: "var(--green-light)" }}>FREE</span> : `KES ${r.priceKes}`}
                              </td>
                              <td className="px-5 py-4">
                                <span className="text-xs font-bold px-2 py-1 rounded-full"
                                  style={{ background: r.isActive ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)", color: r.isActive ? "var(--green-light)" : "#fca5a5" }}>
                                  {r.isActive ? "ACTIVE" : "HIDDEN"}
                                </span>
                              </td>
                              <td className="px-5 py-4">
                                <button onClick={() => deleteResource(r.id)}
                                  className="text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
                                  style={{ background: "rgba(239,68,68,0.1)", color: "#fca5a5" }}>
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* UPLOAD */}
              {section === "upload" && (
                <div className="max-w-3xl mx-auto animate-fade-in">
                  <div className="card overflow-hidden">
                    <div className="p-7 border-b" style={{ background: "linear-gradient(135deg, rgba(16,185,129,0.12), transparent)", borderColor: "var(--black-border)" }}>
                      <h2 className="font-display text-2xl font-black text-white mb-1">Upload New Resource</h2>
                      <p className="text-sm" style={{ color: "var(--white-muted)" }}>Add educational materials to the Getrij platform</p>
                    </div>
                    <form onSubmit={handleUploadSubmit} className="p-7 space-y-6">
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Resource Title *</label>
                          <input type="text" placeholder="e.g. Mathematics Form 3 Notes Term 1 2026" required
                            value={uploadForm.title} onChange={e => setUploadForm({...uploadForm,title:e.target.value})} className="input-dark" />
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Description</label>
                          <textarea placeholder="Brief description of this resource..." rows={3}
                            value={uploadForm.description} onChange={e => setUploadForm({...uploadForm,description:e.target.value})}
                            className="input-dark resize-none" />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Resource Type *</label>
                          <select required value={uploadForm.resourceType} onChange={e => setUploadForm({...uploadForm,resourceType:e.target.value})} className="input-dark">
                            <option value="">Select type...</option>
                            {RESOURCE_TYPES.map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Education Level *</label>
                          <select required value={uploadForm.level} onChange={e => setUploadForm({...uploadForm,level:e.target.value,grade:""})} className="input-dark">
                            <option value="">Select level...</option>
                            {metaLevels.map(l => <option key={l.id} value={l.slug}>{l.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Grade / Form *</label>
                          <select required value={uploadForm.grade} onChange={e => setUploadForm({...uploadForm,grade:e.target.value})} className="input-dark">
                            <option value="">Select grade...</option>
                            {metaLevels.find(l => l.slug === uploadForm.level)?.grades.map(g => <option key={g.id} value={g.slug}>{g.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Subject *</label>
                          <select required value={uploadForm.subject} onChange={e => setUploadForm({...uploadForm,subject:e.target.value})} className="input-dark">
                            <option value="">Select subject...</option>
                            {metaSubjects.map(s => <option key={s.id} value={s.slug}>{s.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Year</label>
                          <input type="number" placeholder="e.g. 2026" value={uploadForm.year}
                            onChange={e => setUploadForm({...uploadForm,year:e.target.value})} className="input-dark" />
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Term</label>
                          <select value={uploadForm.term} onChange={e => setUploadForm({...uploadForm,term:e.target.value})} className="input-dark">
                            <option value="">Any</option>
                            <option value="1">Term 1</option>
                            <option value="2">Term 2</option>
                            <option value="3">Term 3</option>
                          </select>
                        </div>
                      </div>

                      {/* Pricing */}
                      <div className="rounded-xl p-5 border space-y-4" style={{ background: "var(--black-hover)", borderColor: "var(--black-border)" }}>
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input type="checkbox" checked={uploadForm.isFree}
                            onChange={e => setUploadForm({...uploadForm,isFree:e.target.checked})}
                            className="w-5 h-5 rounded accent-green-500" />
                          <span className="font-bold text-white">This resource is FREE</span>
                        </label>
                        {!uploadForm.isFree && (
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Price (KES)</label>
                            <div className="flex gap-2">
                              <div className="rounded-xl px-3 py-3 text-sm font-bold shrink-0"
                                style={{ background: "var(--black-card)", border: "1.5px solid var(--black-border)", color: "var(--white-faint)" }}>KES</div>
                              <input type="number" placeholder="e.g. 80" min="10"
                                value={uploadForm.priceKes} onChange={e => setUploadForm({...uploadForm,priceKes:e.target.value})} className="input-dark flex-1" />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* File Upload */}
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Upload PDF / Document</label>
                        <div className="rounded-xl border-2 border-dashed p-6 text-center transition-all cursor-pointer"
                          style={{ borderColor: uploadedFile ? "var(--green)" : "var(--black-border)", background: uploadedFile ? "rgba(16,185,129,0.05)" : "transparent" }}>
                          <input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx" className="hidden" id="fileInput"
                            onChange={e => setUploadedFile(e.target.files?.[0] || null)} />
                          <label htmlFor="fileInput" className="cursor-pointer">
                            <p className="text-3xl mb-2">{uploadedFile ? "📄" : "📂"}</p>
                            <p className="text-sm font-semibold" style={{ color: uploadedFile ? "var(--green-light)" : "var(--white-muted)" }}>
                              {uploadedFile ? uploadedFile.name : "Click to upload PDF, DOC, PPTX (max 50MB)"}
                            </p>
                          </label>
                        </div>
                        {uploadingFile && <p className="text-xs mt-2 animate-pulse" style={{ color: "var(--green-light)" }}>Uploading file...</p>}
                      </div>

                      <div className="flex gap-4">
                        <button type="submit" disabled={submittingUpload}
                          className="btn-green flex-1 justify-center py-4 text-base disabled:opacity-50">
                          {submittingUpload ? <><span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />Uploading...</> : "Upload Resource"}
                        </button>
                        <button type="button" onClick={() => setSection("resources")}
                          className="px-8 py-4 rounded-xl font-bold transition-colors border text-sm"
                          style={{ background: "var(--black-hover)", borderColor: "var(--black-border)", color: "var(--white-muted)" }}>
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* USERS */}
              {section === "users" && (
                <div className="space-y-5 animate-fade-in">
                  <div className="flex justify-between items-center p-4 rounded-2xl border"
                    style={{ background: "var(--black-card)", borderColor: "var(--black-border)" }}>
                    <input type="text" placeholder="Search users by name or email..." value={searchUsers}
                      onChange={e => setSearchUsers(e.target.value)} className="input-dark w-80 text-sm" />
                  </div>
                  <div className="card overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="border-b text-left" style={{ borderColor: "var(--black-border)", background: "var(--black-hover)" }}>
                          <tr>
                            {["User","Phone","Role","Joined","Orders","Actions"].map(h => (
                              <th key={h} className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--white-faint)" }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {filteredUsers.map(u => (
                            <tr key={u.id} className="border-b hover:bg-white/[0.02] transition-colors" style={{ borderColor: "var(--black-border)" }}>
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-black shrink-0"
                                    style={{ background: "var(--green)" }}>{u.name?.[0]?.toUpperCase()}</div>
                                  <div>
                                    <p className="font-bold text-white text-sm">{u.name}</p>
                                    <p className="text-xs" style={{ color: "var(--white-faint)" }}>{u.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-4 text-sm" style={{ color: "var(--white-muted)" }}>{u.phone || "—"}</td>
                              <td className="px-5 py-4">
                                <span className="text-xs font-bold px-2.5 py-1 rounded-md uppercase"
                                  style={{ background: ROLE_COLORS[u.role]?.bg || "rgba(107,114,128,0.12)", color: ROLE_COLORS[u.role]?.color || "var(--white-muted)" }}>
                                  {u.role}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-sm" style={{ color: "var(--white-faint)" }}>
                                {new Date(u.createdAt).toLocaleDateString()}
                              </td>
                              <td className="px-5 py-4 text-sm font-bold text-white">{u._count?.orders || 0}</td>
                              <td className="px-5 py-4">
                                <div className="flex gap-2">
                                  {u.role !== "SUPER_ADMIN" && (
                                    <select value={u.role}
                                      onChange={e => updateRole(u.id, e.target.value)}
                                      className="text-xs font-bold px-2 py-1.5 rounded-lg border"
                                      style={{ background: "var(--black-hover)", borderColor: "var(--black-border)", color: "var(--white-muted)" }}>
                                      {["STUDENT","TEACHER","PARENT","ADMIN"].map(r => <option key={r} value={r}>{r}</option>)}
                                    </select>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ORDERS */}
              {section === "orders" && (
                <div className="animate-fade-in card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="border-b text-left" style={{ borderColor: "var(--black-border)", background: "var(--black-hover)" }}>
                        <tr>
                          {["Order ID","Student","Resource / Plan","Amount","Method","Status","Date"].map(h => (
                            <th key={h} className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--white-faint)" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {orders.map(o => (
                          <tr key={o.id} className="border-b hover:bg-white/[0.02] transition-colors" style={{ borderColor: "var(--black-border)" }}>
                            <td className="px-5 py-4 font-mono text-xs" style={{ color: "var(--white-faint)" }}>{o.id.slice(0,8)}...</td>
                            <td className="px-5 py-4 font-bold text-white text-sm">{o.user?.name}</td>
                            <td className="px-5 py-4 text-sm" style={{ color: "var(--white-muted)" }}>{o.resource?.title || o.plan?.name || "N/A"}</td>
                            <td className="px-5 py-4 font-black text-white text-sm">KES {o.amount}</td>
                            <td className="px-5 py-4">
                              <span className="text-xs font-bold px-2 py-1 rounded-md"
                                style={{ background: o.paymentMethod === "MPESA" ? "rgba(16,185,129,0.12)" : "rgba(59,130,246,0.12)", color: o.paymentMethod === "MPESA" ? "var(--green-light)" : "#93c5fd" }}>
                                {o.paymentMethod}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <span className="text-xs font-bold px-2.5 py-1 rounded-full"
                                style={{ background: o.paymentStatus === "COMPLETED" ? "rgba(16,185,129,0.12)" : o.paymentStatus === "PENDING" ? "rgba(245,158,11,0.12)" : "rgba(239,68,68,0.12)", color: o.paymentStatus === "COMPLETED" ? "var(--green-light)" : o.paymentStatus === "PENDING" ? "var(--gold-light)" : "#fca5a5" }}>
                                {o.paymentStatus}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-xs" style={{ color: "var(--white-faint)" }}>
                              {new Date(o.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* QUIZZES */}
              {section === "quizzes" && (
                <div className="animate-fade-in text-center py-16">
                  <p className="text-5xl mb-4">🧩</p>
                  <h2 className="font-display text-xl font-bold text-white mb-2">Quiz Management</h2>
                  <p className="text-sm mb-6" style={{ color: "var(--white-muted)" }}>Create and manage quizzes from the dedicated quiz builder</p>
                  <Link href="/quizzes/create" className="btn-green">Create a Quiz</Link>
                </div>
              )}

              {/* CURRICULUM MAP */}
              {section === "curriculum" && (
                <CurriculumMapSection showToast={showToast} />
              )}

              {/* RESOURCE PACKS */}
              {section === "packs" && (
                <ResourcePacksSection showToast={showToast} resources={resources} metaLevels={metaLevels} metaSubjects={metaSubjects} />
              )}

              {/* REVENUE */}
              {section === "revenue" && (
                <div className="animate-fade-in space-y-6">
                  <h2 className="font-display text-xl font-bold text-white">Subscription Revenue</h2>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { tier: "FREE", label: "Free", value: 0, color: "var(--white-faint)" },
                      { tier: "BASIC", label: "Basic (KES 299/mo)", value: statsData?.stats?.totalRevenue ? "—" : "—", color: "var(--green-light)" },
                      { tier: "TEACHER", label: "Teacher (KES 499/mo)", value: "—", color: "var(--gold-light)" },
                      { tier: "PREMIUM", label: "Premium (KES 999/mo)", value: "—", color: "var(--green-light)" },
                    ].map(t => (
                      <div key={t.tier} className="card p-5">
                        <p style={{ fontSize: 11, fontWeight: 700, color: "var(--white-faint)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>{t.label}</p>
                        <p className="font-display text-2xl font-black text-white">{t.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="card p-6">
                    <h3 className="font-bold text-white mb-4">Total Revenue (All Time)</h3>
                    <p className="font-display text-3xl font-black" style={{ color: "var(--green-light)" }}>KES {statsData?.stats?.totalRevenue?.toLocaleString() ?? 0}</p>
                    <p className="text-sm mt-2" style={{ color: "var(--white-faint)" }}>From {statsData?.stats?.completedOrders ?? 0} completed orders</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

// ─── Curriculum Map Section ───────────────────────────────────
function CurriculumMapSection({ showToast }: { showToast: (m: string, t?: "success" | "error") => void }) {
  const [strands, setStrands] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: "", gradeSubjectId: "", type: "strand", strandId: "", learningOutcome: "" });
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    const token = localStorage.getItem("getrij_token") || "";
    try {
      const res = await fetch("http://localhost:5000/api/curriculum/strands", { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setStrands((await res.json()).strands ?? []);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { showToast("Name is required", "error"); return; }
    setCreating(true);
    const token = localStorage.getItem("getrij_token") || "";
    try {
      const url = form.type === "strand"
        ? "http://localhost:5000/api/curriculum/strands"
        : "http://localhost:5000/api/curriculum/sub-strands";
      const body = form.type === "strand"
        ? { name: form.name.trim(), gradeSubjectId: form.gradeSubjectId }
        : { name: form.name.trim(), strandId: form.strandId, learningOutcome: form.learningOutcome || undefined };
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
      const data = await res.json();
      if (res.ok) { showToast(`${form.type === "strand" ? "Strand" : "Sub-strand"} created!`); setForm(f => ({ ...f, name: "", learningOutcome: "" })); load(); }
      else showToast(data.message || "Failed", "error");
    } finally { setCreating(false); }
  };

  const deactivate = async (id: string, type: "strand" | "sub-strand") => {
    const token = localStorage.getItem("getrij_token") || "";
    const url = `http://localhost:5000/api/curriculum/${type === "strand" ? "strands" : "sub-strands"}/${id}`;
    const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ isActive: false }) });
    if (res.ok) { showToast("Deactivated"); load(); }
    else showToast("Failed to deactivate", "error");
  };

  return (
    <div className="animate-fade-in space-y-6">
      <h2 className="font-display text-xl font-bold text-white">Curriculum Map Management</h2>
      <div className="card p-6">
        <h3 className="font-bold text-white mb-4">Add Strand or Sub-Strand</h3>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Type</label>
              <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))} className="input-dark">
                <option value="strand">Strand</option>
                <option value="sub-strand">Sub-Strand</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Name *</label>
              <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder={form.type === "strand" ? "e.g. Grammar (max 100 chars)" : "e.g. Direct Speech (max 150 chars)"} maxLength={form.type === "strand" ? 100 : 150} className="input-dark" />
            </div>
            {form.type === "strand" && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>GradeSubject ID</label>
                <input type="text" value={form.gradeSubjectId} onChange={e => setForm(f => ({ ...f, gradeSubjectId: e.target.value }))} placeholder="GradeSubject ID from DB" className="input-dark" />
              </div>
            )}
            {form.type === "sub-strand" && (
              <>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Parent Strand ID</label>
                  <input type="text" value={form.strandId} onChange={e => setForm(f => ({ ...f, strandId: e.target.value }))} placeholder="Strand ID" className="input-dark" />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Learning Outcome (optional)</label>
                  <input type="text" value={form.learningOutcome} onChange={e => setForm(f => ({ ...f, learningOutcome: e.target.value }))} className="input-dark" />
                </div>
              </>
            )}
          </div>
          <button type="submit" disabled={creating} className="btn-green text-sm py-2 px-5">{creating ? "Creating..." : "Create"}</button>
        </form>
      </div>

      <div className="card overflow-hidden">
        <div className="p-5 border-b" style={{ borderColor: "var(--black-border)" }}>
          <h3 className="font-bold text-white">Active Strands ({strands.length})</h3>
        </div>
        {loading ? <div className="p-8 text-center" style={{ color: "var(--white-faint)" }}>Loading...</div> :
          strands.length === 0 ? <div className="p-8 text-center" style={{ color: "var(--white-faint)" }}>No strands yet. Seed the database first.</div> :
          <div className="divide-y" style={{ borderColor: "var(--black-border)" }}>
            {strands.map((s: any) => (
              <div key={s.id} className="px-5 py-3">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-bold text-white text-sm">{s.name}</p>
                    <p className="text-xs mt-0.5" style={{ color: "var(--white-faint)" }}>{(s.subStrands ?? []).length} sub-strands</p>
                  </div>
                  <button onClick={() => deactivate(s.id, "strand")} className="text-xs px-3 py-1.5 rounded-lg" style={{ background: "rgba(239,68,68,0.1)", color: "#fca5a5" }}>Deactivate</button>
                </div>
                {(s.subStrands ?? []).length > 0 && (
                  <div className="mt-2 ml-4 space-y-1">
                    {s.subStrands.map((ss: any) => (
                      <div key={ss.id} className="flex justify-between items-center text-xs" style={{ color: "var(--white-muted)" }}>
                        <span>↳ {ss.name}</span>
                        <button onClick={() => deactivate(ss.id, "sub-strand")} style={{ color: "var(--white-faint)", background: "none", border: "none", cursor: "pointer", fontSize: 11 }}>Remove</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        }
      </div>
    </div>
  );
}

// ─── Resource Packs Section ───────────────────────────────────
function ResourcePacksSection({ showToast, resources, metaLevels, metaSubjects }: { showToast: (m: string, t?: "success" | "error") => void; resources: any[]; metaLevels: any[]; metaSubjects: any[] }) {
  const [packs, setPacks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ title: "", packType: "REVISION_PACK", gradeSubjectId: "", term: "1", minTier: "BASIC" });
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    const token = localStorage.getItem("getrij_token") || "";
    try {
      const res = await fetch("http://localhost:5000/api/packs", { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setPacks((await res.json()).packs ?? []);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.gradeSubjectId) { showToast("Title and GradeSubject are required", "error"); return; }
    setCreating(true);
    const token = localStorage.getItem("getrij_token") || "";
    try {
      const res = await fetch("http://localhost:5000/api/packs", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: form.title, packType: form.packType, gradeSubjectId: form.gradeSubjectId, term: parseInt(form.term), minTier: form.minTier }),
      });
      const data = await res.json();
      if (res.ok) { showToast("Pack created!"); setForm(f => ({ ...f, title: "" })); load(); }
      else showToast(data.message || "Failed", "error");
    } finally { setCreating(false); }
  };

  const deactivate = async (id: string) => {
    if (!confirm("Deactivate this pack?")) return;
    const token = localStorage.getItem("getrij_token") || "";
    const res = await fetch(`http://localhost:5000/api/packs/${id}`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ isActive: false }) });
    if (res.ok) { showToast("Pack deactivated"); load(); }
    else showToast("Failed", "error");
  };

  return (
    <div className="animate-fade-in space-y-6">
      <h2 className="font-display text-xl font-bold text-white">Resource Packs</h2>
      <div className="card p-6">
        <h3 className="font-bold text-white mb-4">Create New Pack</h3>
        <form onSubmit={handleCreate} className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Title *</label>
            <input type="text" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Grade 8 English Term 1 Revision Pack" className="input-dark" required />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Pack Type</label>
            <select value={form.packType} onChange={e => setForm(f => ({ ...f, packType: e.target.value }))} className="input-dark">
              <option value="REVISION_PACK">Revision Pack (Students)</option>
              <option value="TEACHER_PACK">Teacher Pack</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Min Tier</label>
            <select value={form.minTier} onChange={e => setForm(f => ({ ...f, minTier: e.target.value }))} className="input-dark">
              <option value="FREE">Free</option>
              <option value="BASIC">Basic</option>
              <option value="TEACHER">Teacher</option>
              <option value="PREMIUM">Premium</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>Term</label>
            <select value={form.term} onChange={e => setForm(f => ({ ...f, term: e.target.value }))} className="input-dark">
              <option value="1">Term 1</option>
              <option value="2">Term 2</option>
              <option value="3">Term 3</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--white-muted)" }}>GradeSubject ID</label>
            <input type="text" value={form.gradeSubjectId} onChange={e => setForm(f => ({ ...f, gradeSubjectId: e.target.value }))} placeholder="Paste GradeSubject ID" className="input-dark" />
          </div>
          <div className="col-span-2">
            <button type="submit" disabled={creating} className="btn-green text-sm py-2 px-5">{creating ? "Creating..." : "Create Pack"}</button>
          </div>
        </form>
      </div>

      <div className="card overflow-hidden">
        <div className="p-5 border-b flex justify-between items-center" style={{ borderColor: "var(--black-border)" }}>
          <h3 className="font-bold text-white">All Packs ({packs.length})</h3>
        </div>
        {loading ? <div className="p-8 text-center" style={{ color: "var(--white-faint)" }}>Loading...</div> :
          packs.length === 0 ? <div className="p-8 text-center" style={{ color: "var(--white-faint)" }}>No packs created yet.</div> :
          <div className="divide-y" style={{ borderColor: "var(--black-border)" }}>
            {packs.map((p: any) => (
              <div key={p.id} className="px-5 py-4 flex justify-between items-center">
                <div>
                  <p className="font-bold text-white text-sm">{p.title}</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--white-faint)" }}>
                    {p.packType === "REVISION_PACK" ? "📝 Revision" : "📚 Teacher"} · Term {p.term} · Min: {p.minTier}
                  </p>
                </div>
                <div className="flex gap-2 items-center">
                  <span className="text-xs font-bold px-2 py-1 rounded-full" style={{ background: p.isActive ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.1)", color: p.isActive ? "var(--green-light)" : "#fca5a5" }}>
                    {p.isActive ? "ACTIVE" : "INACTIVE"}
                  </span>
                  {p.isActive && <button onClick={() => deactivate(p.id)} className="text-xs px-3 py-1.5 rounded-lg" style={{ background: "rgba(239,68,68,0.1)", color: "#fca5a5" }}>Deactivate</button>}
                </div>
              </div>
            ))}
          </div>
        }
      </div>
    </div>
  );
}
