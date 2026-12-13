import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface TableSkeletonProps {
  rows?: number;
  cols?: number;
  /** Tablas con celdas py-2 (TicketList, OolList); por defecto py-3 como el resto */
  dense?: boolean;
  /** Alto de linea del contenido de cada fila (h-5 = una linea text-sm; h-10 = dos lineas) */
  rowHeight?: "h-5" | "h-10";
}

// Mismo contenedor, padding y alto de linea que las tablas reales: encabezado
// text-xs (16px) y filas text-sm (20px). Los filtros y botones de cada pantalla
// se dibujan fuera del skeleton, por eso aca no hay barra de filtros: duplicarla
// movia todo al llegar los datos.
export function TableSkeleton({
  rows = 6,
  cols = 5,
  dense = false,
  rowHeight = "h-5",
}: TableSkeletonProps) {
  const cellPad = dense ? "px-4 py-2" : "px-4 py-3";
  return (
    <div className="w-full rounded-2xl border border-border/70 overflow-x-auto bg-card/20 backdrop-blur-sm">
      <div className={cn("flex gap-4 border-b border-border", cellPad)}>
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="flex h-4 flex-1 items-center">
            <Skeleton className="h-3 w-full rounded" />
          </div>
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className={cn("flex gap-4 border-b border-border last:border-0", cellPad)}>
          {Array.from({ length: cols }).map((_, j) => (
            <div
              key={j}
              className={cn("flex flex-1 items-center", rowHeight)}
              style={{ maxWidth: j === 0 ? "120px" : undefined }}
            >
              <Skeleton className="h-4 w-full rounded" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
