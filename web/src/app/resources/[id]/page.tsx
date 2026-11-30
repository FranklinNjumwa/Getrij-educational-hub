"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import DocumentPreview from "@/components/DocumentPreview";
import ResourceCard from "@/components/ResourceCard";
import { paymentsApi, resourcesApi, type Resource } from "@/lib/api";
import { downloadResourceFile, isSaved, pushRecent, toggleSaved } from "@/lib/library";

export default function ResourceDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [resource, setResource] = useState<Resource | null>(null);
  const [related, setRelated] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [msg, setMsg] = useState("");
  const [phone, setPhone] = useState("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      setLoading(true);
      try {
        const data = await resourcesApi.get(params.id);
        if (!live) return;
        setResource(data.resource);
        setRelated((data as { related?: Resource[] }).related ?? []);
        setSaved(isSaved(data.resource.id));
        pushRecent({
          id: data.resource.id,
          title: data.resource.title,
          type: data.resource.resourceType,
          subject: data.resource.gradeSubject?.subject?.name,
          grade: data.resource.gradeSubject?.grade?.name,
        });
        if (data.resource.isFree) setUnlocked(true);
        else {
          try {
            await paymentsApi.download(data.resource.id);
            if (live) setUnlocked(true);
          } catch {
            if (live) setUnlocked(false);
          }
        }
      } catch {
        if (live) setResource(null);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => { live = false; };
  }, [params.id]);

  const buy = async () => {
    const token = localStorage.getItem("getrij_token");
    if (!token) { router.push(`/login?next=/resources/${params.id}`); return; }
    if (!phone) { setMsg("Enter your M-Pesa number to unlock."); return; }
    setPaying(true);
    setMsg("");
    try {
      const res = await paymentsApi.stkPush({ phone, amount: resource!.priceKes, resourceId: resource!.id });
      setMsg(res.message);
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : "Payment failed");
    } finally {
      setPaying(false);
    }
  };

  const download = async () => {
    try {
      await downloadResourceFile(resource!.id);
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : "Download unavailable");
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen" style={{ background: "var(--black)" }}>
        <Navbar />
        <div className="max-w-5xl mx-auto px-6 py-20">
          <div className="skeleton h-10 w-2/3 mb-6" />
          <div className="skeleton h-[420px] rounded-2xl" />
        </div>
      </main>
    );
  }

  if (!resource) {
    return (
      <main className="min-h-screen" style={{ background: "var(--black)" }}>
        <Navbar />
        <div className="text-center py-24">
          <p className="text-white font-bold text-xl mb-3">Document not found</p>
          <Link href="/resources" className="btn-green">Back to library</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col" style={{ background: "var(--black)" }}>
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid lg:grid-cols-[1fr_320px] gap-8 w-full flex-1">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: "var(--green-light)" }}>
            {resource.gradeSubject?.grade?.educationLevel?.name} · {resource.gradeSubject?.grade?.name} · {resource.gradeSubject?.subject?.name}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-black text-white mb-4 leading-tight">{resource.title}</h1>
          {resource.description && (
            <p className="mb-6 leading-relaxed" style={{ color: "var(--white-muted)" }}>{resource.description}</p>
          )}
          <div className="flex flex-wrap gap-2 mb-6">
            <button
              onClick={() => setSaved(toggleSaved({
                id: resource.id, title: resource.title, type: resource.resourceType,
                subject: resource.gradeSubject?.subject?.name, grade: resource.gradeSubject?.grade?.name,
              }))}
              className="px-4 py-2 rounded-xl text-sm font-bold border"
              style={{ borderColor: "var(--black-border)", color: saved ? "var(--gold-light)" : "var(--white-muted)", background: "var(--black-card)" }}
            >
              {saved ? "Saved" : "Save"}
            </button>
            <Link href={`/ai-assistant?topic=${encodeURIComponent(resource.title)}`} className="btn-outline-green text-sm py-2">
              Ask AI Tutor
            </Link>
            {unlocked && (
              <button onClick={download} className="btn-green text-sm py-2">Download</button>
            )}
          </div>
          <DocumentPreview title={resource.title} locked={!unlocked} />
        </div>

        <aside className="space-y-4">
          <div className="card p-5 sticky top-24">
            <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: "var(--white-faint)" }}>Access</p>
            <p className="font-display text-3xl font-black mb-1" style={{ color: "var(--green-light)" }}>
              {resource.isFree ? "Free" : `KES ${resource.priceKes}`}
            </p>
            <p className="text-sm mb-5" style={{ color: "var(--white-muted)" }}>
              {unlocked ? "You can read and download this document." : "Preview is open. Unlock for the full reader and PDF."}
            </p>
            {!unlocked && (
              <>
                <label className="block text-xs font-bold uppercase mb-1.5" style={{ color: "var(--white-muted)" }}>M-Pesa phone</label>
                <input className="input-dark mb-3" placeholder="7XX XXX XXX" value={phone} onChange={e => setPhone(e.target.value)} />
                <button onClick={buy} disabled={paying} className="btn-green w-full justify-center mb-2">
                  {paying ? "Sending STK..." : "Unlock with M-Pesa"}
                </button>
                <Link href="/pricing" className="btn-outline-green w-full justify-center text-sm">Get unlimited with Basic</Link>
              </>
            )}
            {msg && <p className="text-xs mt-3" style={{ color: "var(--green-light)" }}>{msg}</p>}
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 w-full">
          <h2 className="font-display text-xl font-bold text-white mb-4">Related documents</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {related.map(r => <ResourceCard key={r.id} r={r} />)}
          </div>
        </section>
      )}
      <Footer />
    </main>
  );
}
