import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, ClipboardCheck, Siren, Wrench } from "lucide-react";
import { useAsync } from "@/hooks/useSkeleton";
import { useI18n } from "@/hooks/useI18n";
import { cn, formatDateTime, gql } from "@/lib/utils";
import { LOCATION_KIND_LABELS, LOCATION_KIND_ORDER, ROUTES } from "@/lib/constants";
import type { LocationKind, RoomStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { ErrorAlert } from "@/components/ui/error-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { ROOM_STATUSES_QUERY } from "./queries";
import { RoomsNav } from "./RoomsNav";

// Estado de cada sala: cuando se preparo por ultima vez y quien, y cuanto hay
// abierto (preparaciones pendientes, solicitudes de servicio, incidencias).
export function RoomStatusList() {
  const { t } = useI18n();
  const [kind, setKind] = useState<LocationKind | "">("");

  const { data, isLoading, error } = useAsync<{ roomStatuses: RoomStatus[] }>(
    () => gql(ROOM_STATUSES_QUERY, { kind: kind || undefined }),
    [kind],
  );
  const rooms = data?.roomStatuses ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("rooms.title")}
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">{t("rooms.status.subtitle")}</p>
      </div>

      <RoomsNav />

      <div
        role="group"
        aria-label={t("rooms.status.filterKind")}
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
      >
        {([["", t("common.all")], ...LOCATION_KIND_ORDER.map((k) => [k, LOCATION_KIND_LABELS[k]])] as Array<
          [LocationKind | "", string]
        >).map(([value, label]) => (
          <button
            key={value || "all"}
            type="button"
            aria-pressed={kind === value}
            onClick={() => setKind(value)}
            className={cn(
              "min-h-11 shrink-0 rounded-xl border px-4 text-sm font-medium transition-colors",
              kind === value
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-border/70 bg-card/60 text-muted-foreground active:bg-muted/60",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <ErrorAlert>{t("common.error", { error })}</ErrorAlert>}

      {isLoading && !data ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t("rooms.status.empty")}</p>
      ) : (
        <ul className="space-y-2">
          {rooms.map((room) => (
            <li key={room.location.id}>
              <Link
                to={`${ROUTES.MOBILE_ROOM_STATUS}/${room.location.id}`}
                className="flex min-h-11 items-center gap-3 rounded-2xl border border-border/70 bg-card/60 p-3 active:bg-muted/60"
              >
                <span className="min-w-0 flex-1 space-y-1.5">
                  <span className="flex items-baseline gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {room.location.code}
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                      {room.location.name}
                    </span>
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {room.lastPreparation?.completedAt
                      ? t("rooms.status.last", {
                          date: formatDateTime(room.lastPreparation.completedAt),
                          name: room.lastPreparation.completedBy?.name ?? "",
                        })
                      : t("rooms.status.never")}
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Counter
                      icon={ClipboardCheck}
                      count={room.pendingPreparations}
                      label={t("rooms.status.pending", { count: room.pendingPreparations })}
                    />
                    <Counter
                      icon={Wrench}
                      count={room.openServiceRequests.length}
                      label={t("rooms.status.requests", { count: room.openServiceRequests.length })}
                    />
                    <Counter
                      icon={Siren}
                      count={room.openTickets.length}
                      label={t("rooms.status.tickets", { count: room.openTickets.length })}
                    />
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface CounterProps {
  icon: React.ComponentType<{ className?: string }>;
  count: number;
  label: string;
}

// Contador con texto: el color solo refuerza, nunca es la unica senal
function Counter({ icon: Icon, count, label }: CounterProps) {
  return (
    <Badge color={count > 0 ? "warning" : "muted"} className="gap-1">
      <Icon className="h-3 w-3" />
      {label}
    </Badge>
  );
}
