import { PLATFORMS, type PlatformCode } from "@/lib/platforms";

/**
 * Graphique en anneau (SVG, sans dépendance) : proportion des morceaux
 * disponibles sur une plateforme. Exigence « visualisation » du CDC.
 */
export function PlatformDonut({
  available,
  total,
  platform,
  size = 96,
}: {
  available: number;
  total: number;
  platform: PlatformCode;
  size?: number;
}) {
  const pct = total ? available / total : 0;
  const r = 40;
  const c = 2 * Math.PI * r;
  const p = PLATFORMS[platform];
  return (
    <figure className="flex flex-col items-center gap-2">
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        role="img"
        aria-label={`${p.name} : ${available} morceaux sur ${total} (${Math.round(pct * 100)} %)`}
      >
        <circle cx="50" cy="50" r={r} fill="none" stroke="#1f2937" strokeWidth="12" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={p.color}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`}
          transform="rotate(-90 50 50)"
        />
        <text x="50" y="55" textAnchor="middle" className="fill-white" fontSize="18" fontWeight="600">
          {Math.round(pct * 100)}%
        </text>
      </svg>
      <figcaption className="text-sm text-gray-300">
        {p.name} <span className="text-gray-500">({available}/{total})</span>
      </figcaption>
    </figure>
  );
}

type Linked = { links: { platform: string }[] };

/** Nombre de morceaux disponibles par plateforme. */
export function availabilityFrom(tracks: Linked[], platforms: PlatformCode[]) {
  const by = Object.fromEntries(
    platforms.map((p) => [p, tracks.filter((t) => t.links.some((l) => l.platform === p)).length])
  ) as Record<PlatformCode, number>;
  const both = tracks.filter(
    (t) => t.links.some((l) => l.platform === "SPOTIFY") && t.links.some((l) => l.platform === "DEEZER")
  ).length;
  return { total: tracks.length, by, both };
}

export function PlatformAvailability({ tracks, platforms }: { tracks: Linked[]; platforms: PlatformCode[] }) {
  const a = availabilityFrom(tracks, platforms);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-around gap-6">
        {platforms.map((p) => (
          <PlatformDonut key={p} platform={p} available={a.by[p]} total={a.total} />
        ))}
      </div>
      <p className="text-center text-sm text-gray-400">
        Taux de correspondance Spotify ↔ Deezer :{" "}
        <span className="text-white font-medium">{a.total ? Math.round((a.both / a.total) * 100) : 0} %</span>{" "}
        <span className="text-gray-500">(objectif CDC : 85 %)</span>
      </p>
    </div>
  );
}
