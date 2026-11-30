import Link from "next/link";
import Logo from "./Logo";

export default function Footer() {
  return (
    <footer className="px-6 py-14 border-t mt-auto" style={{ background: "var(--black)", borderColor: "var(--black-border)" }}>
      <div className="max-w-7xl mx-auto">
        <div className="grid md:grid-cols-4 gap-10 mb-10">
          <div className="md:col-span-2">
            <Logo />
            <p className="text-sm leading-relaxed max-w-sm mt-4" style={{ color: "var(--white-faint)" }}>
              Kenya&apos;s study library for notes, past papers, CATs and revision packs — with AI tutoring, quizzes and parent/teacher hubs.
            </p>
            <p className="text-xs font-bold mt-3" style={{ color: "var(--green)" }}>Made in Kenya</p>
          </div>
          <div>
            <p className="text-white font-bold text-sm mb-4">Study</p>
            <ul className="space-y-2.5">
              {[
                ["Document library", "/resources"],
                ["Courses", "/courses"],
                ["Quizzes", "/quizzes"],
                ["Saved documents", "/library"],
              ].map(([label, href]) => (
                <li key={href}><Link href={href} className="text-sm" style={{ color: "var(--white-faint)" }}>{label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-white font-bold text-sm mb-4">Platform</p>
            <ul className="space-y-2.5">
              {[
                ["AI Tutor", "/ai-assistant"],
                ["Pricing", "/pricing"],
                ["Teacher hub", "/teacher-hub"],
                ["Student hub", "/student-hub"],
              ].map(([label, href]) => (
                <li key={href}><Link href={href} className="text-sm" style={{ color: "var(--white-faint)" }}>{label}</Link></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="pt-6 flex flex-col md:flex-row justify-between gap-3 border-t" style={{ borderColor: "var(--black-border)" }}>
          <p className="text-sm" style={{ color: "var(--white-faint)" }}>© 2026 Getrij. All rights reserved.</p>
          <p className="text-sm" style={{ color: "var(--white-faint)" }}>CBC · KCSE · KICD-aligned</p>
        </div>
      </div>
    </footer>
  );
}
