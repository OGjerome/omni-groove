import Link from "next/link";
import { ArrowLeft, Music } from "lucide-react";
import type React from "react";

/** Mise en page commune des pages publiques (confidentialité, mentions, aide). */
export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-gray-950 text-gray-300">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Link href="/" className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-8">
          <ArrowLeft className="w-4 h-4" />
          <Music className="w-4 h-4" /> OmniGroove
        </Link>
        <h1 className="text-3xl font-bold text-white mb-2">{title}</h1>
        {updated && <p className="text-sm text-gray-500 mb-8">Dernière mise à jour : {updated}</p>}
        <div className="space-y-6 leading-relaxed [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-white [&_h2]:mt-8 [&_h2]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1 [&_a]:text-violet-400 [&_a:hover]:text-violet-300 [&_table]:w-full [&_td]:border [&_td]:border-gray-800 [&_td]:p-2 [&_th]:border [&_th]:border-gray-800 [&_th]:p-2 [&_th]:text-left [&_th]:text-white">
          {children}
        </div>
      </div>
    </main>
  );
}

export function Contact() {
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  return email ? <a href={`mailto:${email}`}>{email}</a> : <span>l&apos;équipe OmniGroove (adresse de support à venir)</span>;
}
