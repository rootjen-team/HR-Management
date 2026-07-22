/**
 * Hex (#RRGGBB) → CSS HSL components without hsl()/deg wrappers,
 * matching the format used by shadcn CSS variables.
 */
export function hexToHslComponents(hex: string): string | null {
  const cleaned = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return null;

  const r = parseInt(cleaned.slice(0, 2), 16) / 255;
  const g = parseInt(cleaned.slice(2, 4), 16) / 255;
  const b = parseInt(cleaned.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      default:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export function buildTenantThemeStyle(
  primaryHex: string,
  secondaryHex?: string
): Record<string, string> {
  const primary = hexToHslComponents(primaryHex) ?? "142 76% 36%";
  const secondary = secondaryHex
    ? hexToHslComponents(secondaryHex) ?? "240 4.8% 95.9%"
    : undefined;

  const style: Record<string, string> = {
    "--primary": primary,
    "--ring": primary,
  };
  if (secondary) {
    style["--secondary"] = secondary;
  }
  return style;
}
