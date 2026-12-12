import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarClock, ChevronRight, HandHelping, User } from "lucide-react";
import { useAsync } from "@/hooks/useSkeleton";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { cn, errorMessage, formatDateTime, gql } from "@/lib/utils";
import { PREPARATION_STATUS_CONFIG, ROUTES, isPreparationOpen } from "@/lib/constants";
import { compareByDue, isOverdue, preparationProgress } from "@/lib/preparations";
import type { RoomPreparation } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorAlert } from "@/components/ui/error-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { CLAIM_PREPARATION_MUTATION, ROOM_PREPARATIONS_QUERY } from "./queries";
import { RoomsNav } from "./RoomsNav";

type View = "active" | "completed";

// Tareas de preparacion de sala del tecnico: las asignadas a el y las que nadie
// tomo todavia ("Tomar"). El servidor ya limita la lista al tecnico; para el
// administrador, que recibe todas, se filtra aca.
export function MyPreparations() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [view, setView] = useState<View>("active");
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimError, setClaimError] = useState("");

  const { data, isLoading, error, refetch } = useAsync<{ roomPreparations: RoomPreparation[] }>(
    () => gql(ROOM_PREPARATIONS_QUERY, { status: view === "completed" ? "completed" : undefined }),
    [view],
  );

  const mineOrFree = (data?.roomPreparations ?? []).filter(
    (p) => !p.assignedTo || p.assignedTo.id === user?.id,
  );
  const open = mineOrFree.filter((p) => isPreparationOpen(p.status));
  const mine = open.filter((p) => p.assignedTo).sort(compareByDue);
  const free = open.filter((p) => !p.assignedTo).sort(compareByDue);
  const completed = mineOrFree
    .filter((p) => p.status === "completed")
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));

  const claim = async (id: string) => {
    setClaimingId(id);
    setClaimError("");
    try {
      await gql(CLAIM_PREPARATION_MUTATION, { id });
      navigate(`${ROUTES.MOBILE_ROOMS}/${id}`);
    } catch (err) {
      setClaimError(errorMessage(err, t("rooms.claim.failed")));
      refetch();
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("rooms.title")}
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">{t("rooms.mine.subtitle")}</p>
      </div>

      <RoomsNav />

      <div
        role="group"
        aria-label={t("rooms.mine.view")}
        className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
      >
        {(["active", "completed"] as const).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={cn(
              "min-h-11 rounded-lg text-sm font-medium transition-colors",
              view === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            {id === "active" ? t("rooms.mine.active") : t("rooms.mine.completed")}
          </button>
        ))}
      </div>

      {error && <ErrorAlert>{t("common.error", { error })}</ErrorAlert>}
      <ErrorAlert>{claimError}</ErrorAlert>

      {isLoading && !data ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : view === "completed" ? (
        completed.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("rooms.mine.emptyCompleted")}
          </p>
        ) : (
          <ul className="space-y-2">
            {completed.map((p) => (
              <li key={p.id}>
                <PreparationCard prep={p} />
              </li>
            ))}
          </ul>
        )
      ) : mine.length === 0 && free.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t("rooms.mine.empty")}</p>
      ) : (
        <>
          {mine.length > 0 && (
            <section aria-labelledby="rooms-mine" className="space-y-2">
              <h2
                id="rooms-mine"
                className="text-xs font-medium uppercase tracking-widest text-muted-foreground"
              >
                {t("rooms.mine.assigned", { count: mine.length })}
              </h2>
              <ul className="space-y-2">
                {mine.map((p) => (
                  <li key={p.id}>
                    <PreparationCard prep={p} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {free.length > 0 && (
            <section aria-labelledby="rooms-free" className="space-y-2">
              <h2
                id="rooms-free"
                className="text-xs font-medium uppercase tracking-widest text-muted-foreground"
              >
                {t("rooms.mine.unassigned", { count: free.length })}
              </h2>
              <ul className="space-y-2">
                {free.map((p) => (
                  <li key={p.id}>
                    <PreparationCard
                      prep={p}
                      onClaim={() => void claim(p.id)}
                      claiming={claimingId === p.id}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

interface PreparationCardProps {
  prep: RoomPreparation;
  /** Con esto la tarjeta es de una tarea sin asignar: ofrece "Tomar" */
  onClaim?: () => void;
  claiming?: boolean;
}

function PreparationCard({ prep, onClaim, claiming }: PreparationCardProps) {
  const { t } = useI18n();
  const status = PREPARATION_STATUS_CONFIG[prep.status];
  const progress = preparationProgress(prep);
  const overdue = isOverdue(prep);

  const body = (
    <span className="min-w-0 flex-1 space-y-1.5">
      <span className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-muted-foreground">{prep.location.code}</span>
        <span className="text-xs tabular-nums text-muted-foreground">
          {t("rooms.progress", { done: progress.done, total: progress.total })}
        </span>
      </span>
      <span className="block text-sm font-semibold text-foreground">{prep.location.name}</span>
      <span className="flex flex-wrap items-center gap-1.5">
        <Badge color={status.color} withDot>
          {status.label}
        </Badge>
        {overdue && <Badge color="destructive">{t("rooms.overdue")}</Badge>}
        {prep.dueAt && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarClock className="h-3.5 w-3.5" />
            {formatDateTime(prep.dueAt)}
          </span>
        )}
      </span>
      {prep.assignedTo && prep.status === "completed" && (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <User className="h-3.5 w-3.5" />
          {prep.assignedTo.name}
        </span>
      )}
    </span>
  );

  if (onClaim) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card/60 p-3">
        {body}
        <Button onClick={onClaim} disabled={claiming} className="shrink-0">
          <HandHelping className="h-4 w-4" />
          {claiming ? t("rooms.claim.claiming") : t("rooms.claim")}
        </Button>
      </div>
    );
  }
  return (
    <Link
      to={`${ROUTES.MOBILE_ROOMS}/${prep.id}`}
      className="flex min-h-11 items-center gap-3 rounded-2xl border border-border/70 bg-card/60 p-3 active:bg-muted/60"
    >
      {body}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
