import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

export type LuxLogoVariant = "full" | "mark" | "mono";

// Los assets salen del CDN de WeFaber (VITE_CDN_URL). Sin la variable se
// sirven las copias optimizadas de public/branding, para que dev y los builds
// sin CDN no queden con la marca rota.
const CDN_BASE = (import.meta.env.VITE_CDN_URL || "/branding").replace(/\/+$/, "");

/**
 * Archivo segun variante y tema. La version "-alt" es la de fondo oscuro.
 * En alto contraste la marca bicolor se reemplaza por la monocromatica: un
 * solo color contra el fondo, sin depender de que dos tonos se distingan.
 */
export function logoFile(variant: LuxLogoVariant, dark: boolean, highContrast: boolean): string {
  const base = variant === "full" ? "full" : variant === "mono" || highContrast ? "mono" : "mark";
  return `${base}${dark ? "-alt" : ""}.png`;
}

interface LuxLogoProps {
  variant?: LuxLogoVariant;
  /** Alto con utilidades de Tailwind (h-7, h-16...); el ancho sale de la proporcion. */
  className?: string;
  /** Vacio cuando el nombre ya esta al lado como texto. */
  alt?: string;
}

export function LuxLogo({ variant = "mark", className, alt = "Lux" }: LuxLogoProps) {
  const { theme, highContrast } = useTheme();
  const src = `${CDN_BASE}/${logoFile(variant, theme === "dark", highContrast)}`;

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      decoding="async"
      className={cn("w-auto select-none object-contain", className)}
    />
  );
}
