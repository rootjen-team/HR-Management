import Image from "next/image";
import { cn } from "@/lib/utils";

const variants = {
  full: {
    src: "/logo-full.png",
    alt: "Dine n Me Restaurant",
    sizes: {
      md: { width: 200, height: 200, className: "h-44 w-auto max-w-[220px]" },
      lg: { width: 240, height: 240, className: "h-52 w-auto max-w-[260px]" },
    },
  },
  text: {
    src: "/logo-text.png",
    alt: "Dine n Me",
    sizes: {
      sm: { width: 180, height: 44, className: "h-9 w-auto max-w-[160px]" },
      md: { width: 220, height: 54, className: "h-11 w-auto max-w-[200px]" },
    },
  },
} as const;

type LogoVariant = keyof typeof variants;

type LogoProps = {
  variant?: LogoVariant;
  size?: "sm" | "md" | "lg";
  className?: string;
  priority?: boolean;
};

export function Logo({ variant = "text", size, className, priority }: LogoProps) {
  const config = variants[variant];
  const resolvedSize =
    size ?? (variant === "full" ? "md" : "sm");
  const dimensions = config.sizes[resolvedSize as keyof typeof config.sizes];

  if (!dimensions) {
    throw new Error(`Logo size "${resolvedSize}" is not available for variant "${variant}"`);
  }

  return (
    <Image
      src={config.src}
      alt={config.alt}
      width={dimensions.width}
      height={dimensions.height}
      priority={priority}
      unoptimized
      className={cn("object-contain object-left", dimensions.className, className)}
    />
  );
}
