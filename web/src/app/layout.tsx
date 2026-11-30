import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Getrij — Kenya's Premier Educational Platform",
  description: "Access thousands of notes, past papers, CATs, revision materials and exam papers for Kenyan students. Pre-Primary, JSS and Secondary.",
  keywords: "Kenya education, KCSE past papers, CBC notes, study materials, Getrij",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Prevent flash of wrong theme — runs before first paint */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('getrij_theme');
                  if (theme === 'dark') {
                    document.documentElement.setAttribute('data-theme', 'dark');
                  }
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col antialiased">{children}</body>
    </html>
  );
}
