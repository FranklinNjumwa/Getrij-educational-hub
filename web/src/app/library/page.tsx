"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getRecentDocs, getSavedDocs, type SavedDoc } from "@/lib/library";

export default function LibraryPage() {
  const [saved, setSaved] = useState<SavedDoc[]>([]);
  const [recent, setRecent] = useState<SavedDoc[]>([]);

  useEffect(() => {
    setSaved(getSavedDocs());
    setRecent(getRecentDocs());
  }, []);

  return (
    <main className="min-h-screen flex flex-col" style={{ background: "var(--black)" }}>
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full">
        <h1 className="font-display text-4xl font-black text-white mb-2">Your library</h1>
        <p className="mb-10" style={{ color: "var(--white-muted)" }}>Saved and recently opened documents stay on this device until you clear them.</p>

        <h2 className="font-bold text-white mb-4">Recently opened</h2>
        {recent.length === 0 ? (
          <p className="text-sm mb-10" style={{ color: "var(--white-faint)" }}>Open a document from the library to see it here.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3 mb-12">
            {recent.map(d => (
              <Link key={d.id} href={`/resources/${d.id}`} className="card p-4 block">
                <p className="font-semibold text-white text-sm">{d.title}</p>
                <p className="text-xs mt-1" style={{ color: "var(--white-faint)" }}>{d.grade} · {d.subject}</p>
              </Link>
            ))}
          </div>
        )}

        <h2 className="font-bold text-white mb-4">Saved documents</h2>
        {saved.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="text-white font-semibold mb-2">Nothing saved yet</p>
            <Link href="/resources" className="btn-green inline-flex mt-2">Browse documents</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {saved.map(d => (
              <Link key={d.id} href={`/resources/${d.id}`} className="card p-4 flex justify-between items-center">
                <div>
                  <p className="font-semibold text-white">{d.title}</p>
                  <p className="text-xs" style={{ color: "var(--white-faint)" }}>{d.type} · {d.grade}</p>
                </div>
                <span className="text-sm font-bold" style={{ color: "var(--green-light)" }}>Open</span>
              </Link>
            ))}
          </div>
        )}
      </div>
      <Footer />
    </main>
  );
}
