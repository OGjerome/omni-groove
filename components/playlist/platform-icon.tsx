import Image from "next/image";
import { PLATFORMS, type PlatformCode } from "@/lib/platforms";

export { PLATFORMS, type PlatformCode };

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
      className={`inline-block rounded-full overflow-hidden shrink-0 ${muted ? "opacity-25 grayscale" : ""}`}
      style={{ width: size, height: size }}
      title={muted ? `Introuvable sur ${p.name}` : p.name}
    >
      <Image
        src={p.icon}
        alt={p.name}
        width={size}
        height={size}
        unoptimized={p.icon.endsWith(".svg")}
        className="w-full h-full object-cover"
      />
    </span>
  );
}
