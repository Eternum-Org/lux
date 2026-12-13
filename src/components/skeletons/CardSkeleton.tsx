import { Skeleton } from "@/components/ui/skeleton";

interface CardSkeletonProps {
  count?: number;
  /** Clases de la grilla: tienen que ser las de la grilla real que reemplaza */
  className?: string;
  /** Reserva la linea de aclaracion que lleva la tarjeta real (hint) */
  withHint?: boolean;
}

// Mismo borde, padding, alto del icono, etiqueta y valor que MetricCard:
// al llegar los datos la tarjeta no cambia de tamano.
export function MetricCardSkeleton({ withHint = false }: { withHint?: boolean }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card/40 backdrop-blur-xl p-4 sm:p-6">
      <Skeleton className="mb-3 h-9 w-9 rounded-xl sm:mb-4 sm:h-10 sm:w-10" />
      <div className="mb-1 flex h-[12.5px] items-center sm:h-[15px]">
        <Skeleton className="h-2.5 w-20 rounded sm:w-24" />
      </div>
      <div className="flex h-8 items-center sm:h-9">
        <Skeleton className="h-6 w-12 rounded sm:h-7" />
      </div>
      {withHint && (
        <div className="mt-1 flex h-4 items-center">
          <Skeleton className="h-3 w-32 rounded" />
        </div>
      )}
    </div>
  );
}

// Variante sin icono y mas compacta: las tarjetas de LoansPage (p-3 sm:p-6,
// valor text-xl sm:text-3xl).
export function CompactMetricCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border/70 bg-card/40 backdrop-blur-xl p-3 sm:p-6">
      <div className="mb-1 flex h-[12.5px] items-center sm:h-[15px]">
        <Skeleton className="h-2.5 w-14 rounded sm:w-24" />
      </div>
      <div className="flex h-7 items-center sm:h-9">
        <Skeleton className="h-5 w-10 rounded sm:h-7 sm:w-12" />
      </div>
    </div>
  );
}

export function CardSkeleton({
  count = 4,
  className = "grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4",
  withHint = false,
}: CardSkeletonProps) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <MetricCardSkeleton key={i} withHint={withHint} />
      ))}
    </div>
  );
}

// Mismas medidas que LuxPieChart / LuxBarChart: p-6, titulo de una linea
// (text-sm, 20px) con mb-6 y grafico de 200px.
export function ChartSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card/40 backdrop-blur-xl p-6">
      <div className="mb-6 flex h-5 items-center">
        <Skeleton className="h-4 w-36 rounded" />
      </div>
      <Skeleton className="h-[200px] w-full rounded-xl" />
    </div>
  );
}

// Mismas medidas que la fila de contadores de WorkQueue: px-5 py-4, numero
// text-2xl (32px) y etiqueta text-xs (16px) con gap-1.
export function WorkQueueSkeleton() {
  return (
    <div className="space-y-3">
      <div className="flex h-5 items-center">
        <Skeleton className="h-4 w-40 rounded" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col gap-1 rounded-2xl border border-border/70 bg-card/40 backdrop-blur-xl px-5 py-4 max-lg:last:col-span-2"
          >
            <div className="flex h-8 items-center">
              <Skeleton className="h-6 w-10 rounded" />
            </div>
            <div className="flex h-4 items-center">
              <Skeleton className="h-3 w-24 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
