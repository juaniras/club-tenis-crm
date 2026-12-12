import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Club de Tenis CRM · single source of truth",
  description: "A small CRM for a fictional tennis club: one person, one identifier, consented and ready to activate. All data is invented.",
};

const NAV = [
  { href: "/contacts", label: "Contacts" },
  { href: "/segments", label: "Segments" },
  { href: "/quality", label: "Data quality" },
  { href: "/activation", label: "Activation plan" },
  { href: "/identity", label: "Identity rule" },
  { href: "/data-model", label: "Data model" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center gap-8 px-6 py-3">
            <Link href="/contacts" className="font-semibold tracking-tight">
              Club de Tenis <span className="text-stone-400">CRM</span>
            </Link>
            <nav className="flex gap-5 text-sm text-stone-600">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="hover:text-stone-950">{n.label}</Link>
              ))}
            </nav>
            <span className="ml-auto rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
              Fictional club · 100% invented data
            </span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
