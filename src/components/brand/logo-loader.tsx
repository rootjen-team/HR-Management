import { cn } from "@/lib/utils";
import Image from "next/image";

const sizeConfig = {
  sm: { box: 40, logo: 24, ring: 2 },
  md: { box: 56, logo: 36, ring: 2.5 },
  lg: { box: 112, logo: 72, ring: 3 },
};

interface LogoLoaderProps {
  size?: keyof typeof sizeConfig;
  label?: string;
  className?: string;
  showLabel?: boolean;
}

export function LogoLoader({ size = "md", label, className, showLabel = true }: LogoLoaderProps) {
  const config = sizeConfig[size];

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div
        className="relative flex items-center justify-center"
        style={{ width: config.box, height: config.box }}
      >
        {/* Outer glow pulse */}
        <div
          className="absolute inset-0 rounded-full bg-primary/10 logo-loader-glow"
          aria-hidden
        />

        {/* Counter-rotating soft ring */}
        <div
          className="absolute inset-0 rounded-full logo-loader-ring-slow"
          style={{ padding: config.ring }}
          aria-hidden
        >
          <div className="h-full w-full rounded-full border border-primary/20 border-dashed" />
        </div>

        {/* Main rotating accent ring */}
        <div
          className="absolute inset-0 rounded-full logo-loader-ring"
          style={{ padding: config.ring + 1 }}
          aria-hidden
        />

        {/* Static logo with gentle breathe */}
        <div className="relative z-10 logo-loader-logo rounded-full bg-background/80 p-1 shadow-sm">
          <Image
            src="/logo-spin.png"
            alt="Loading"
            width={config.logo}
            height={config.logo}
            unoptimized
            priority={size === "lg"}
            className="object-contain"
            style={{ width: config.logo, height: config.logo }}
          />
        </div>
      </div>

      {showLabel && label && (
        <p className="text-sm text-muted-foreground animate-pulse">{label}</p>
      )}
    </div>
  );
}
