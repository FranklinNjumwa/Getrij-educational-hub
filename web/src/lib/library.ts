export type SavedDoc = {
  id: string;
  title: string;
  type?: string;
  subject?: string;
  grade?: string;
  savedAt: number;
};

const SAVED_KEY = "getrij_saved";
const RECENT_KEY = "getrij_recent";

function readList(key: string): SavedDoc[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeList(key: string, items: SavedDoc[]) {
  localStorage.setItem(key, JSON.stringify(items));
}

export function getSavedDocs(): SavedDoc[] {
  return readList(SAVED_KEY);
}

export function isSaved(id: string): boolean {
  return getSavedDocs().some(d => d.id === id);
}

export function toggleSaved(doc: SavedDoc): boolean {
  const current = getSavedDocs();
  const exists = current.some(d => d.id === doc.id);
  writeList(
    SAVED_KEY,
    exists ? current.filter(d => d.id !== doc.id) : [{ ...doc, savedAt: Date.now() }, ...current].slice(0, 80)
  );
  return !exists;
}

export function getRecentDocs(): SavedDoc[] {
  return readList(RECENT_KEY);
}

export function pushRecent(doc: SavedDoc) {
  const rest = getRecentDocs().filter(d => d.id !== doc.id);
  writeList(RECENT_KEY, [{ ...doc, savedAt: Date.now() }, ...rest].slice(0, 12));
}

export function hubForRole(role?: string) {
  if (role === "TEACHER") return "/teacher-hub";
  if (role === "PARENT") return "/parent-hub";
  if (role === "ADMIN" || role === "SUPER_ADMIN") return "/admin";
  return "/student-hub";
}

export async function downloadResourceFile(resourceId: string) {
  const { paymentsApi } = await import("./api");
  const data = await paymentsApi.download(resourceId);
  if (data.fileUrl) {
    window.open(data.fileUrl, "_blank", "noopener,noreferrer");
    return;
  }
  throw new Error("This document is unlocked. Open it in the reader to study.");
}
