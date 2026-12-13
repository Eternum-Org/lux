import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

// Duracion del cruce skeleton -> contenido (segundos). Con reduced motion el
// cambio es instantaneo: el contenido aparece sin fade.
export const SWAP_DURATION = 0.28;

export function swapTransition(reduceMotion: boolean | null) {
  return { duration: reduceMotion ? 0 : SWAP_DURATION, ease: "easeOut" as const };
}

interface SkeletonSwapProps {
  /** true mientras no hay datos: se muestra el skeleton */
  loading: boolean;
  /** Placeholder con las mismas medidas, padding y borde que el contenido real */
  skeleton: ReactNode;
  children: ReactNode;
  className?: string;
  /** Clases del contenedor del contenido (p. ej. para que siga siendo flex-1 dentro de un flex) */
  contentClassName?: string;
}

// Cruce suave skeleton -> contenido. El contenido entra con fade y ocupa su
// lugar de inmediato; el skeleton sale con fade pero sacado del flujo
// (popLayout), asi nunca suma altura mientras cruza. Si el skeleton tiene las
// medidas del contenido real, el layout no se mueve.
export function SkeletonSwap({
  loading,
  skeleton,
  children,
  className,
  contentClassName,
}: SkeletonSwapProps) {
  const reduceMotion = useReducedMotion();
  const transition = swapTransition(reduceMotion);
  return (
    <div className={cn("relative", className)} aria-busy={loading}>
      <AnimatePresence initial={false} mode="popLayout">
        {loading ? (
          <motion.div
            key="skeleton"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition}
          >
            {skeleton}
          </motion.div>
        ) : (
          <motion.div
            key="content"
            className={contentClassName}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={transition}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
