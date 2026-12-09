import type { Metadata } from "next";
import { GAME } from "@/lib/game/config";
import "./globals.css";

// A private group page: kept out of search engines, even if a link leaks.
export const metadata: Metadata = {
  title: { absolute: `${GAME.groupName} throwback` },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-paper text-ink">
        <div className="flex-1">{children}</div>
        <footer className="px-5 py-6 text-center text-xs text-muted">
          Throwback Guess Who by{" "}
          <a href="https://techtony.co" className="underline" target="_blank" rel="noopener">
            Tech Tony
          </a>
        </footer>
      </body>
    </html>
  );
}
