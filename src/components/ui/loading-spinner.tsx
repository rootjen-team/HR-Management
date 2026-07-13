import { cn } from "@/lib/utils";
import { LogoLoader } from "@/components/brand/logo-loader";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
  useLogo?: boolean;
}

export function LoadingSpinner({ size = "md", label, className, useLogo = false }: LoadingSpinnerProps) {
  if (useLogo) {
    return <LogoLoader size={size} label={label} className={className} />;
  }

  const sizes = {
    sm: "h-4 w-4",
    md: "h-8 w-8",
    lg: "h-16 w-16",
  };

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div
        className={cn(
          "animate-spin rounded-full border-2 border-primary border-t-transparent",
          sizes[size]
        )}
      />
      {label && <p className="text-sm text-muted-foreground">{label}</p>}
    </div>
  );
}
