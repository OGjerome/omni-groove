"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlatformDonut } from "@/components/playlist/platform-availability";
import { PLATFORMS } from "@/components/playlist/platform-icon";
import { usePlatforms } from "@/lib/use-platforms";
import type { PlatformCode } from "@/lib/platforms";
import type { UserStats } from "@/lib/stats";

const pct = (r: number) => `${Math.round(r * 100)} %`;

function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card className="bg-gray-900/50 border-violet-500/20">
      <CardContent className="p-4">
        <p className="text-sm text-gray-400">{label}</p>
        <p className="text-2xl font-bold text-white mt-1">{value}</p>
        {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
      </CardContent>
    </Card>
  );
}

export default function StatsPage() {
  const [stats, setStats] = useState<UserStats | null>(null);
  const [error, setError] = useState("");
  const { matched } = usePlatforms();
  const shown = (["SPOTIFY", "DEEZER", "TIDAL", "APPLE_MUSIC"] as const).filter((p) =>
    matched.includes(p as PlatformCode)
  );

  useEffect(() => {
    fetch("/api/stats")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Erreur");
        setStats(data);
      })
      .catch((e) => setError(e.message));
  }, []);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-2">
          <BarChart3 className="w-7 h-7" /> Statistiques
        </h1>
        <p className="text-gray-400 mt-2">Répartition de vos morceaux par plateforme et suivi des exports.</p>
      </div>

      {error && <p className="text-red-400">{error}</p>}
      {!stats && !error && <p className="text-gray-400">Chargement...</p>}

      {stats && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi label="Playlists" value={stats.playlists} hint={`${stats.publicPlaylists} publiques`} />
            <Kpi label="Morceaux uniques" value={stats.tracks} />
            <Kpi label="Correspondance Spotify ↔ Deezer" value={pct(stats.matching.rate)} hint="Objectif CDC : 85 %" />
            <Kpi label="Playlists exportées" value={pct(stats.exports.rate)} hint={`${stats.exports.playlistsExported}/${stats.playlists} (objectif CDC : 70 %)`} />
          </div>

          <Card className="bg-gray-900/50 border-violet-500/20">
            <CardHeader>
              <CardTitle className="text-white">Disponibilité de vos morceaux par plateforme</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap justify-around gap-8">
              {shown.map((code) => (
                <PlatformDonut key={code} platform={code} available={stats.availability[code]} total={stats.tracks} size={140} />
              ))}
            </CardContent>
          </Card>

          <Card className="bg-gray-900/50 border-violet-500/20">
            <CardHeader>
              <CardTitle className="text-white">Par playlist</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {stats.perPlaylist.length === 0 && <p className="text-gray-500">Aucune playlist.</p>}
              {stats.perPlaylist.map((p) => (
                <div key={p.id} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <Link href={`/dashboard/playlists/${p.id}`} className="text-white hover:text-violet-300">
                      {p.title}
                    </Link>
                    <span className="text-gray-500">
                      {p.total} morceaux{p.exported ? " • exportée" : ""}
                    </span>
                  </div>
                  {shown.map((code) => {
                    const n = p.by[code];
                    const w = p.total ? (n / p.total) * 100 : 0;
                    return (
                      <div key={code} className="flex items-center gap-2">
                        <span className="w-16 text-xs text-gray-400">{PLATFORMS[code].name}</span>
                        <div
                          className="flex-1 h-2 bg-gray-800 rounded-full"
                          role="meter"
                          aria-valuenow={Math.round(w)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${PLATFORMS[code].name} : ${n}/${p.total}`}
                        >
                          <div className="h-2 rounded-full" style={{ width: `${w}%`, background: PLATFORMS[code].color }} />
                        </div>
                        <span className="w-12 text-right text-xs text-gray-400">{Math.round(w)} %</span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
