import { cn } from "@/lib/utils";
import Image from "next/image";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
  useLogo?: boolean;
}

const sizes = {
  sm: { px: 16, className: "h-4 w-4" },
  md: { px: 32, className: "h-8 w-8" },
  lg: { px: 64, className: "h-16 w-16" },
};

export function LoadingSpinner({ size = "md", label, className, useLogo = false }: LoadingSpinnerProps) {
  const config = sizes[size];

  if (useLogo) {
    return (
      <div className={cn("flex flex-col items-center gap-3", className)}>
        <Image
          src="/logo-spin.png"
          alt="Loading"
          width={config.px}
          height={config.px}
          unoptimized
          className={cn("animate-spin object-contain", config.className)}
        />
        {label && <p className="text-sm text-muted-foreground">{label}</p>}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div
        className={cn(
          "animate-spin rounded-full border-2 border-primary border-t-transparent",
          config.className
        )}
      />
      {label && <p className="text-sm text-muted-foreground">{label}</p>}
    </div>
  );
}
