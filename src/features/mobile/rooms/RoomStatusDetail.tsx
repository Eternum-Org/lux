import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ChevronRight } from "lucide-react";
import { useAsync } from "@/hooks/useSkeleton";
import { useI18n } from "@/hooks/useI18n";
import { formatDate, formatDateTime, gql, truncate } from "@/lib/utils";
import {
  LOCATION_KIND_LABELS,
  ROUTES,
  SERVICE_STATUS_CONFIG,
  SERVICE_TYPE_LABELS,
  TICKET_PRIORITY_CONFIG,
  TICKET_STATUS_CONFIG,
} from "@/lib/constants";
import { preparationProgress } from "@/lib/preparations";
import type { RoomStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorAlert } from "@/components/ui/error-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { ROOM_STATUS_QUERY } from "./queries";

// Detalle de una sala: ultima preparacion completada (con quien y si se omitieron
// obligatorios), preparaciones pendientes, solicitudes e incidencias abiertas.
export function RoomStatusDetail() {
  const { locationId = "" } = useParams();
  const { t } = useI18n();
  const { data, isLoading, error } = useAsync<{ roomStatus: RoomStatus | null }>(
    () => gql(ROOM_STATUS_QUERY, { locationId }),
    [locationId],
  );
  const room = data?.roomStatus ?? null;

  const back = (
    <Link
      to={ROUTES.MOBILE_ROOM_STATUS}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground active:opacity-60"
    >
      <ArrowLeft className="h-4 w-4" />
      {t("rooms.status.back")}
    </Link>
  );

  if (isLoading && !data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="space-y-4">
        {back}
        {error ? (
          <ErrorAlert>{t("common.error", { error })}</ErrorAlert>
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("rooms.status.notFound")}
          </p>
        )}
      </div>
    );
  }

  const last = room.lastPreparation;
  const lastProgress = last ? preparationProgress(last) : null;

  return (
    <div className="space-y-5">
      {back}

      <div>
        <p className="font-mono text-xs text-muted-foreground">
          {room.location.code} · {LOCATION_KIND_LABELS[room.location.kind]}
        </p>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {room.location.name}
        </h1>
      </div>

      <section aria-labelledby="room-last" className="space-y-2">
        <h2
          id="room-last"
          className="text-xs font-medium uppercase tracking-widest text-muted-foreground"
        >
          {t("rooms.detail.last")}
        </h2>
        {last ? (
          <div className="space-y-2 rounded-2xl border border-border/70 bg-card/60 p-3">
            <p className="text-sm font-semibold text-foreground">
              {last.completedAt ? formatDateTime(last.completedAt) : ""}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("rooms.detail.by", { name: last.completedBy?.name ?? "" })}
              {lastProgress &&
                ` · ${t("rooms.progress", { done: lastProgress.done, total: lastProgress.total })}`}
            </p>
            {!last.enforceRequired && (
              <p className="flex items-start gap-1.5 rounded-xl bg-warning/10 p-2 text-xs text-warning">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {t("rooms.checklist.waived", {
                  name: last.responsibilityAckBy?.name ?? last.completedBy?.name ?? "",
                })}
              </p>
            )}
            {last.note && (
              <p className="whitespace-pre-wrap text-sm text-foreground">{last.note}</p>
            )}
            <Button variant="secondary" className="min-h-11 w-full" asChild>
              <Link to={`${ROUTES.MOBILE_ROOMS}/${last.id}`}>{t("rooms.detail.viewChecklist")}</Link>
            </Button>
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-border/70 p-4 text-center text-sm text-muted-foreground">
            {t("rooms.status.never")}
          </p>
        )}
      </section>

      <section aria-labelledby="room-pending" className="space-y-2">
        <h2
          id="room-pending"
          className="text-xs font-medium uppercase tracking-widest text-muted-foreground"
        >
          {t("rooms.detail.pending")}
        </h2>
        <Link
          to={ROUTES.MOBILE_ROOMS}
          className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/60 p-3 active:bg-muted/60"
        >
          <span className="text-sm text-foreground">
            {t("rooms.status.pending", { count: room.pendingPreparations })}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      </section>

      <section aria-labelledby="room-requests" className="space-y-2">
        <h2
          id="room-requests"
          className="text-xs font-medium uppercase tracking-widest text-muted-foreground"
        >
          {t("rooms.detail.requests", { count: room.openServiceRequests.length })}
        </h2>
        {room.openServiceRequests.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("rooms.detail.noRequests")}</p>
        ) : (
          <ul className="space-y-2">
            {room.openServiceRequests.map((req) => {
              const status = SERVICE_STATUS_CONFIG[req.status];
              return (
                <li
                  key={req.id}
                  className="space-y-1.5 rounded-2xl border border-border/70 bg-card/60 p-3"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      {SERVICE_TYPE_LABELS[req.type]}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(req.createdAt)}
                    </span>
                  </span>
                  <p className="text-sm text-foreground">{truncate(req.description, 90)}</p>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge color={status.color} withDot>
                      {status.label}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{req.requestedBy.name}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="room-tickets" className="space-y-2">
        <h2
          id="room-tickets"
          className="text-xs font-medium uppercase tracking-widest text-muted-foreground"
        >
          {t("rooms.detail.tickets", { count: room.openTickets.length })}
        </h2>
        {room.openTickets.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("rooms.detail.noTickets")}</p>
        ) : (
          <ul className="space-y-2">
            {room.openTickets.map((tk) => {
              const status = TICKET_STATUS_CONFIG[tk.status];
              return (
                <li key={tk.id}>
                  <Link
                    to={`${ROUTES.MOBILE_TICKETS}/${tk.id}`}
                    className="flex min-h-11 items-center gap-3 rounded-2xl border border-border/70 bg-card/60 p-3 active:bg-muted/60"
                  >
                    <span className="min-w-0 flex-1 space-y-1.5">
                      <span className="block text-sm font-semibold text-foreground">
                        {truncate(tk.title, 60)}
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Badge color={status.color} withDot>
                          {status.label}
                        </Badge>
                        <Badge color={TICKET_PRIORITY_CONFIG[tk.priority].color}>
                          {TICKET_PRIORITY_CONFIG[tk.priority].label}
                        </Badge>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
