import Image from "next/image";

/** Plateformes visées par le CDC. Les autres sont affichées comme « bientôt ». */
export const PLATFORMS = {
  SPOTIFY: { key: "spotify", name: "Spotify", icon: "/spotify.png", color: "#1DB954" },
  DEEZER: { key: "deezer", name: "Deezer", icon: "/deezer.jpg", color: "#A238FF" },
} as const;

export type PlatformCode = keyof typeof PLATFORMS;

export function PlatformIcon({
  platform,
  size = 16,
  muted = false,
}: {
  platform: PlatformCode;
  size?: number;
  muted?: boolean;
}) {
  const p = PLATFORMS[platform];
  return (
    <span
      className={`inline-block rounded-full overflow-hidden ${muted ? "opacity-25 grayscale" : ""}`}
      style={{ width: size, height: size }}
      title={muted ? `Indisponible sur ${p.name}` : p.name}
    >
      <Image src={p.icon} alt={p.name} width={size} height={size} className="w-full h-full object-cover" />
    </span>
  );
}
