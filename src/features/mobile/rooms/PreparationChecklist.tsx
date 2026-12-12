import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, CalendarClock, HandHelping } from "lucide-react";
import { useAsync } from "@/hooks/useSkeleton";
import { useAuth } from "@/hooks/useAuth";
import { useHaptics } from "@/hooks/useHaptics";
import { useI18n } from "@/hooks/useI18n";
import { cn, errorMessage, formatDateTime, gql } from "@/lib/utils";
import { PREPARATION_STATUS_CONFIG, ROUTES, isPreparationOpen } from "@/lib/constants";
import { flush, sendOrQueue } from "@/lib/outbox";
import { isOverdue } from "@/lib/preparations";
import type { PreparationStatus, RoomPreparation } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorAlert } from "@/components/ui/error-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  CLAIM_PREPARATION_MUTATION,
  COMPLETE_PREPARATION_MUTATION,
  ROOM_PREPARATION_QUERY,
  TOGGLE_ITEM_MUTATION,
} from "./queries";

// Checklist de una preparacion de sala. Marcar un item es optimista y va por la
// cola offline (una pasada sin red no pierde el avance). Completar exige red:
// primero se vacia la cola, para que el servidor vea todas las marcas.
export function PreparationChecklist() {
  const { id = "" } = useParams();
  const { t } = useI18n();
  const { user } = useAuth();
  const { trigger } = useHaptics();

  const { data, isLoading, error, refetch } = useAsync<{ roomPreparation: RoomPreparation | null }>(
    () => gql(ROOM_PREPARATION_QUERY, { id }),
    [id],
  );
  const prep = data?.roomPreparation ?? null;

  // Lo marcado en esta sesion, por encima de lo que dice el servidor
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [liveStatus, setLiveStatus] = useState<PreparationStatus | null>(null);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState("");
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState("");
  const [warning, setWarning] = useState(false);
  const [accepted, setAccepted] = useState(false);

  if (isLoading && !data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-40" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (!prep) {
    return (
      <div className="space-y-4">
        <BackLink />
        {error ? (
          <ErrorAlert>{t("common.error", { error })}</ErrorAlert>
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {t("rooms.checklist.notFound")}
          </p>
        )}
      </div>
    );
  }

  const status = liveStatus ?? prep.status;
  const open = isPreparationOpen(status);
  const statusConf = PREPARATION_STATUS_CONFIG[status];
  const serverChecks = new Map(prep.checks.map((c) => [c.itemKey, c]));
  const isChecked = (key: string) => (key in overrides ? overrides[key] : serverChecks.has(key));
  const items = [...prep.items].sort((a, b) => a.position - b.position);
  const doneCount = items.filter((i) => isChecked(i.key)).length;
  const missing = items.filter((i) => i.required && !isChecked(i.key));
  const percent = items.length === 0 ? 0 : Math.round((doneCount / items.length) * 100);
  const note = noteDraft ?? prep.note ?? "";
  const overdue = isOverdue({ dueAt: prep.dueAt, status });
  const unassigned = !prep.assignedTo;

  const toggle = async (key: string, next: boolean) => {
    trigger(20);
    setOverrides((o) => ({ ...o, [key]: next }));
    setToggleError("");
    try {
      const sent = await sendOrQueue<{ toggleChecklistItem: { status: PreparationStatus } }>({
        op: "ToggleChecklistItem",
        query: TOGGLE_ITEM_MUTATION,
        // Un toque nuevo sobre el mismo item reemplaza al pendiente
        key: `toggle:${prep.id}:${key}`,
        variables: { preparationId: prep.id, itemKey: key, checked: next },
      });
      if (sent.status === "sent") setLiveStatus(sent.data.toggleChecklistItem.status);
    } catch (err) {
      setOverrides((o) => {
        const copy = { ...o };
        delete copy[key];
        return copy;
      });
      setToggleError(errorMessage(err, t("rooms.checklist.toggleFailed")));
    }
  };

  const claim = async () => {
    setClaiming(true);
    setClaimError("");
    try {
      await gql(CLAIM_PREPARATION_MUTATION, { id: prep.id });
      refetch();
    } catch (err) {
      setClaimError(errorMessage(err, t("rooms.claim.failed")));
    } finally {
      setClaiming(false);
    }
  };

  const complete = async (waiveRequired: boolean) => {
    setCompleting(true);
    setCompleteError("");
    try {
      await flush();
      await gql(COMPLETE_PREPARATION_MUTATION, {
        id: prep.id,
        input: {
          enforceRequired: !waiveRequired,
          acknowledgeResponsibility: waiveRequired ? true : undefined,
          note: note.trim() || undefined,
        },
      });
      setWarning(false);
      setAccepted(false);
      setLiveStatus("completed");
      refetch();
    } catch (err) {
      setCompleteError(errorMessage(err, t("rooms.complete.failed")));
    } finally {
      setCompleting(false);
    }
  };

  const handleComplete = () => {
    if (missing.length > 0) {
      setAccepted(false);
      setCompleteError("");
      setWarning(true);
    } else {
      void complete(false);
    }
  };

  return (
    <div className="space-y-4">
      <BackLink />

      <div>
        <p className="font-mono text-xs text-muted-foreground">{prep.location.code}</p>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {prep.location.name}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge color={statusConf.color} withDot>
            {statusConf.label}
          </Badge>
          {overdue && <Badge color="destructive">{t("rooms.overdue")}</Badge>}
          {prep.dueAt && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarClock className="h-3.5 w-3.5" />
              {formatDateTime(prep.dueAt)}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{t("rooms.checklist.progress")}</span>
          <span className="tabular-nums">
            {t("rooms.progress", { done: doneCount, total: items.length })}
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={t("rooms.checklist.progress")}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-all motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {open && unassigned && (
        <div className="space-y-2 rounded-xl bg-info/10 p-3">
          <p className="text-sm text-info">{t("rooms.checklist.unassigned")}</p>
          <Button className="w-full" onClick={() => void claim()} disabled={claiming}>
            <HandHelping className="h-4 w-4" />
            {claiming ? t("rooms.claim.claiming") : t("rooms.claim")}
          </Button>
          <ErrorAlert>{claimError}</ErrorAlert>
        </div>
      )}

      {status === "completed" && (
        <div className="space-y-1 rounded-xl bg-success/10 p-3 text-sm text-success">
          <p className="font-medium">
            {t("rooms.checklist.completedBy", {
              name: prep.completedBy?.name ?? "",
              date: prep.completedAt ? formatDateTime(prep.completedAt) : "",
            })}
          </p>
          {!prep.enforceRequired && (
            <p className="flex items-start gap-1.5 text-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {t("rooms.checklist.waived", {
                name: prep.responsibilityAckBy?.name ?? prep.completedBy?.name ?? "",
              })}
            </p>
          )}
        </div>
      )}
      {status === "cancelled" && (
        <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
          {t("rooms.checklist.cancelled")}
        </p>
      )}

      <ErrorAlert>{toggleError}</ErrorAlert>

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {t("rooms.checklist.noItems")}
        </p>
      ) : (
        // Contenedor rounded-2xl con p-1 -> filas rounded-xl (radios concentricos)
        <ul
          aria-label={t("rooms.checklist.items")}
          className="space-y-1 rounded-2xl border border-border/70 bg-card/40 p-1"
        >
          {items.map((item) => {
            const checked = isChecked(item.key);
            const check = serverChecks.get(item.key);
            return (
              <li key={item.key}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  disabled={!open}
                  onClick={() => void toggle(item.key, !checked)}
                  className={cn(
                    "flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors",
                    checked ? "bg-success/10" : "active:bg-muted/60",
                    !open && "opacity-80",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 transition-colors",
                      checked
                        ? "border-success bg-success text-white"
                        : "border-muted-foreground/40",
                    )}
                  >
                    {checked && <Check className="h-4 w-4" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block text-sm font-medium text-foreground",
                        checked && "text-muted-foreground line-through",
                      )}
                    >
                      {item.label}
                    </span>
                    {(item.required || (checked && (check || item.key in overrides))) && (
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        {item.required && (
                          <span className="font-medium text-destructive">
                            {t("rooms.checklist.required")}
                          </span>
                        )}
                        {checked && (
                          <span>
                            {check && !(item.key in overrides)
                              ? t("rooms.checklist.checkedBy", { name: check.checkedBy.name })
                              : t("rooms.checklist.checkedBy", { name: user?.name ?? "" })}
                          </span>
                        )}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {status === "completed" || status === "cancelled" ? (
        prep.note && (
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              {t("rooms.checklist.note")}
            </p>
            <p className="whitespace-pre-wrap rounded-xl bg-muted/40 p-3 text-sm text-foreground">
              {prep.note}
            </p>
          </div>
        )
      ) : (
        <div className="space-y-1.5">
          <label htmlFor="prep-note" className="text-sm font-medium text-foreground">
            {t("rooms.checklist.note")}
          </label>
          <Textarea
            id="prep-note"
            value={note}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder={t("rooms.checklist.notePlaceholder")}
            className="h-24"
          />
        </div>
      )}

      {open && (
        <div className="space-y-2">
          {missing.length > 0 && (
            <p className="text-center text-xs text-muted-foreground">
              {t("rooms.complete.missing", { count: missing.length })}
            </p>
          )}
          {!warning && <ErrorAlert>{completeError}</ErrorAlert>}
          <Button
            className="min-h-12 w-full"
            onClick={handleComplete}
            disabled={completing || items.length === 0}
          >
            <Check className="h-4 w-4" />
            {completing && !warning ? t("rooms.complete.completing") : t("rooms.complete")}
          </Button>
        </div>
      )}

      <Dialog open={warning} onOpenChange={(next) => !next && !completing && setWarning(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("rooms.warn.title")}</DialogTitle>
            <DialogDescription>
              {t("rooms.warn.description", { count: missing.length })}
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-1 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            {missing.map((item) => (
              <li key={item.key} className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {item.label}
              </li>
            ))}
          </ul>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded"
            />
            <span className="text-sm text-foreground">{t("rooms.warn.accept")}</span>
          </label>
          <ErrorAlert>{completeError}</ErrorAlert>
          <DialogFooter>
            <Button
              variant="secondary"
              className="min-h-11"
              onClick={() => setWarning(false)}
              disabled={completing}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              className="min-h-11"
              onClick={() => void complete(true)}
              disabled={!accepted || completing}
            >
              {completing ? t("rooms.complete.completing") : t("rooms.warn.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BackLink() {
  const { t } = useI18n();
  return (
    <Link
      to={ROUTES.MOBILE_ROOMS}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground active:opacity-60"
    >
      <ArrowLeft className="h-4 w-4" />
      {t("rooms.back")}
    </Link>
  );
}
