"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

export function SplashScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-gradient-to-br from-green-50 to-emerald-100 dark:from-gray-900 dark:to-gray-950">
      <Image
        src="/logo-spin.png"
        alt="Dine n Me"
        width={120}
        height={120}
        priority
        unoptimized
        className="h-28 w-28 animate-spin object-contain"
      />
      <p className="mt-6 text-lg font-semibold tracking-wide text-green-800 dark:text-green-300">
        Dine n Me
      </p>
      <p className="text-sm text-muted-foreground mt-1">Loading attendance system...</p>
    </div>
  );
}
