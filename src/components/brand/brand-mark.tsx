import Image from "next/image";
import { cn } from "@/lib/utils";

type BrandMarkProps = {
  name: string;
  logoUrl?: string | null;
  color?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** When true and no logo, show letter avatar only (no text) */
  avatarOnly?: boolean;
};

const sizeMap = {
  sm: { box: "h-9 w-9 text-sm", text: "text-sm", img: 36 },
  md: { box: "h-12 w-12 text-lg", text: "text-base", img: 48 },
  lg: { box: "h-20 w-20 text-3xl", text: "text-xl", img: 80 },
};

export function BrandMark({
  name,
  logoUrl,
  color = "#16a34a",
  size = "sm",
  className,
  avatarOnly = false,
}: BrandMarkProps) {
  const dims = sizeMap[size];
  const letter = (name?.trim()?.[0] || "A").toUpperCase();

  if (logoUrl) {
    return (
      <div className={cn("flex items-center gap-2 min-w-0", className)}>
        <Image
          src={logoUrl}
          alt={name}
          width={dims.img}
          height={dims.img}
          unoptimized
          className={cn("rounded-md object-contain", dims.box)}
        />
        {!avatarOnly && (
          <span className={cn("font-semibold truncate", dims.text)}>{name}</span>
        )}
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-2 min-w-0", className)}>
      <div
        className={cn(
          "flex items-center justify-center rounded-md font-bold text-white shrink-0",
          dims.box
        )}
        style={{ backgroundColor: color }}
        aria-hidden
      >
        {letter}
      </div>
      {!avatarOnly && (
        <span className={cn("font-semibold truncate", dims.text)}>{name}</span>
      )}
    </div>
  );
}
