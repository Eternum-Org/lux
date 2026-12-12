import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Ban, Check, Pencil, Plus, Send, Trash2, X } from "lucide-react";
import { useAsync } from "@/hooks/useSkeleton";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { useLocations } from "@/hooks/useLocations";
import { cn, errorMessage, formatDate, gql } from "@/lib/utils";
import {
  LOCATION_KIND_LABELS,
  LOCATION_KIND_ORDER,
  TEMPLATE_STATUS_CONFIG,
} from "@/lib/constants";
import { ADMIN_ROLES } from "@/lib/roles";
import {
  CHECKLIST_ITEM_MAX,
  validateChecklistTemplate,
  type ChecklistTemplateFields,
  type FieldErrors,
} from "@/lib/validation";
import type { ChecklistTemplate, LocationKind, TemplateStatus } from "@/lib/types";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import { TableSkeleton } from "@/components/skeletons/TableSkeleton";
import { LocationSearchSelect } from "@/components/search-pickers";

const TEMPLATES_QUERY = `
  query ChecklistTemplates($status: String, $locationKind: String, $locationId: ID) {
    checklistTemplates(status: $status, locationKind: $locationKind, locationId: $locationId) {
      id name locationKind locationId
      location { id kind number name code }
      items { key label required position }
      status
      author { id name }
      approvedBy { id name }
      approvedAt createdAt updatedAt
    }
  }
`;

const CREATE_MUTATION = `
  mutation CreateChecklistTemplate($input: ChecklistTemplateInput!) {
    createChecklistTemplate(input: $input) { id status }
  }
`;

const UPDATE_MUTATION = `
  mutation UpdateChecklistTemplate($id: ID!, $input: ChecklistTemplateInput!) {
    updateChecklistTemplate(id: $id, input: $input) { id status }
  }
`;

const SUBMIT_MUTATION = `
  mutation SubmitChecklistTemplate($id: ID!) {
    submitChecklistTemplate(id: $id) { id status }
  }
`;

const APPROVE_MUTATION = `
  mutation ApproveChecklistTemplate($id: ID!) {
    approveChecklistTemplate(id: $id) { id status }
  }
`;

const REJECT_MUTATION = `
  mutation RejectChecklistTemplate($id: ID!, $reason: String!) {
    rejectChecklistTemplate(id: $id, reason: $reason) { id status }
  }
`;

const RETIRE_MUTATION = `
  mutation RetireChecklistTemplate($id: ID!) {
    retireChecklistTemplate(id: $id) { id status }
  }
`;

const REASON_MIN = 3;

type Pending =
  | { kind: "form"; template: ChecklistTemplate | null }
  | { kind: "reject"; template: ChecklistTemplate }
  | { kind: "retire"; template: ChecklistTemplate };

// Plantillas de checklist de sala, por tipo de sala o para una sala puntual. Mismo
// ciclo que las de incidencia: el tecnico crea y envia a prueba; el administrador
// aprueba, rechaza (con motivo) o retira, y puede publicar directo.
export function ChecklistTemplates() {
  const { t } = useI18n();
  const { user, hasRole } = useAuth();
  const isAdmin = hasRole(...ADMIN_ROLES);
  const [statusFilter, setStatusFilter] = useState<TemplateStatus | "">("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const { data, isLoading, error, refetch } = useAsync<{ checklistTemplates: ChecklistTemplate[] }>(
    () => gql(TEMPLATES_QUERY, { status: statusFilter || undefined }),
    [statusFilter],
  );
  const templates = data?.checklistTemplates ?? [];

  const run = async (id: string, mutation: string, variables: Record<string, unknown>) => {
    setBusyId(id);
    setActionError("");
    try {
      await gql(mutation, variables);
      refetch();
    } catch (err) {
      setActionError(errorMessage(err, t("templates.actionFailed")));
    } finally {
      setBusyId(null);
    }
  };

  const can = (tpl: ChecklistTemplate) => {
    const own = tpl.author.id === user?.id;
    const open = tpl.status === "draft" || tpl.status === "testing";
    return {
      edit: tpl.status !== "retired" && (isAdmin || (own && open)),
      submit: tpl.status === "draft" && (own || isAdmin),
      review: tpl.status === "testing" && isAdmin,
      retire: tpl.status !== "retired" && (isAdmin || (own && tpl.status !== "approved")),
    };
  };

  const done = () => {
    setPending(null);
    refetch();
  };

  return (
    <div className="space-y-4 max-w-full">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {t("checklists.title")}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {isAdmin ? t("checklists.subtitleAdmin") : t("checklists.subtitleTech")}
          </p>
        </div>
        <Button size="sm" onClick={() => setPending({ kind: "form", template: null })}>
          <Plus className="h-3.5 w-3.5" />
          {t("checklists.new")}
        </Button>
      </div>

      <OptionSelect
        aria-label={t("common.filterStatus")}
        value={statusFilter}
        onValueChange={(v) => setStatusFilter(v as TemplateStatus | "")}
        options={[
          { value: "", label: t("common.allStatuses") },
          ...Object.entries(TEMPLATE_STATUS_CONFIG).map(([value, conf]) => ({
            value,
            label: conf.label,
          })),
        ]}
      />

      {error && <ErrorAlert>{t("common.error", { error })}</ErrorAlert>}
      <ErrorAlert>{actionError}</ErrorAlert>

      {isLoading && !data ? (
        <TableSkeleton rows={5} cols={6} />
      ) : templates.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">
          {t("checklists.empty")}
        </div>
      ) : (
        <div className="rounded-2xl border border-border/70 overflow-x-auto bg-card/20 backdrop-blur-sm">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                {(
                  [
                    "label.name",
                    "checklists.scope",
                    "label.status",
                    "templates.author",
                    "templates.updated",
                    "templates.actions",
                  ] as const
                ).map((h) => (
                  <th
                    key={h}
                    className="px-4 py-2 text-left text-xs font-medium uppercase tracking-widest text-muted-foreground"
                  >
                    {t(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {templates.map((tpl) => {
                const status = TEMPLATE_STATUS_CONFIG[tpl.status];
                const allowed = can(tpl);
                const busy = busyId === tpl.id;
                return (
                  <tr key={tpl.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-2 min-w-48 max-w-72 whitespace-normal">
                      <p className="text-sm font-semibold text-foreground">{tpl.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {t("checklists.itemCount", { count: tpl.items.length })}
                      </p>
                    </td>
                    <td className="px-4 py-2 text-sm text-muted-foreground whitespace-normal">
                      {tpl.locationKind
                        ? t("checklists.scope.kindValue", {
                            kind: LOCATION_KIND_LABELS[tpl.locationKind],
                          })
                        : t("checklists.scope.roomValue", {
                            name: tpl.location?.name ?? tpl.locationId ?? "",
                          })}
                    </td>
                    <td className="px-4 py-2">
                      <Badge color={status.color} withDot>
                        {status.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-2 text-sm text-muted-foreground whitespace-normal">
                      {tpl.author.name}
                    </td>
                    <td className="px-4 py-2 text-xs text-muted-foreground">
                      {formatDate(tpl.updatedAt)}
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex flex-wrap gap-1.5">
                        {allowed.edit && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            onClick={() => setPending({ kind: "form", template: tpl })}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            {t("common.edit")}
                          </Button>
                        )}
                        {allowed.submit && (
                          <Button
                            variant="info"
                            size="sm"
                            disabled={busy}
                            onClick={() => run(tpl.id, SUBMIT_MUTATION, { id: tpl.id })}
                          >
                            <Send className="h-3.5 w-3.5" />
                            {t("templates.submit")}
                          </Button>
                        )}
                        {allowed.review && (
                          <>
                            <Button
                              variant="success"
                              size="sm"
                              disabled={busy}
                              onClick={() => run(tpl.id, APPROVE_MUTATION, { id: tpl.id })}
                            >
                              <Check className="h-3.5 w-3.5" />
                              {t("templates.approve")}
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={busy}
                              onClick={() => setPending({ kind: "reject", template: tpl })}
                            >
                              <X className="h-3.5 w-3.5" />
                              {t("templates.reject")}
                            </Button>
                          </>
                        )}
                        {allowed.retire && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => setPending({ kind: "retire", template: tpl })}
                          >
                            <Ban className="h-3.5 w-3.5" />
                            {t("templates.retire")}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pending?.kind === "form" && (
        <TemplateFormDialog
          template={pending.template}
          isAdmin={isAdmin}
          onClose={() => setPending(null)}
          onSaved={done}
        />
      )}
      {pending?.kind === "reject" && (
        <RejectDialog template={pending.template} onClose={() => setPending(null)} onDone={done} />
      )}
      {pending?.kind === "retire" && (
        <RetireDialog template={pending.template} onClose={() => setPending(null)} onDone={done} />
      )}
    </div>
  );
}

interface DraftItem {
  /** Id de la fila en pantalla (React key); no viaja al servidor */
  uid: number;
  /** Se conserva al editar para no perder los checks de preparaciones en curso */
  key?: string;
  label: string;
  required: boolean;
}

interface TemplateFormDialogProps {
  template: ChecklistTemplate | null;
  isAdmin: boolean;
  onClose: () => void;
  onSaved: () => void;
}

function TemplateFormDialog({ template, isAdmin, onClose, onSaved }: TemplateFormDialogProps) {
  const { t } = useI18n();
  const { locations } = useLocations();
  const nextUid = useRef(0);
  const newUid = () => nextUid.current++;

  const [name, setName] = useState(template?.name ?? "");
  const [scope, setScope] = useState<"kind" | "location">(
    template?.locationId ? "location" : "kind",
  );
  const [locationKind, setLocationKind] = useState<LocationKind>(
    template?.locationKind ?? LOCATION_KIND_ORDER[0],
  );
  const [locationId, setLocationId] = useState(template?.locationId ?? "");
  const [items, setItems] = useState<DraftItem[]>(() =>
    template
      ? [...template.items]
          .sort((a, b) => a.position - b.position)
          .map((i) => ({ uid: newUid(), key: i.key, label: i.label, required: i.required }))
      : [{ uid: newUid(), label: "", required: true }],
  );
  const [publish, setPublish] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<"name" | "scope" | "items">>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const fieldError = (key: "name" | "scope" | "items") =>
    fieldErrors[key] && <p className="text-xs text-destructive">{fieldErrors[key]}</p>;

  const changeItem = (uid: number, patch: Partial<DraftItem>) => {
    setItems((list) => list.map((i) => (i.uid === uid ? { ...i, ...patch } : i)));
    setFieldErrors((e) => ({ ...e, items: undefined }));
  };

  const move = (index: number, delta: -1 | 1) =>
    setItems((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });

  const handleSave = async () => {
    const fields: ChecklistTemplateFields = { name, scope, locationKind, locationId, items };
    const errors = validateChecklistTemplate(fields);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setSaving(true);
    setError("");
    const input = {
      name: name.trim(),
      locationKind: scope === "kind" ? locationKind : undefined,
      locationId: scope === "location" ? locationId : undefined,
      items: items.map((i) => ({ key: i.key, label: i.label.trim(), required: i.required })),
      publish: isAdmin && publish ? true : undefined,
    };
    try {
      await (template
        ? gql(UPDATE_MUTATION, { id: template.id, input })
        : gql(CREATE_MUTATION, { input }));
      onSaved();
    } catch (err) {
      setError(errorMessage(err, t("checklists.saveFailed")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{template ? t("checklists.edit") : t("checklists.new")}</DialogTitle>
          <DialogDescription>{t("checklists.formHelp")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cl-name">{t("checklists.name")}</Label>
            <Input
              id="cl-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setFieldErrors((f) => ({ ...f, name: undefined }));
              }}
              placeholder={t("checklists.namePlaceholder")}
            />
            {fieldError("name")}
          </div>

          <div className="space-y-1.5">
            <Label>{t("checklists.scope")}</Label>
            <div
              role="group"
              aria-label={t("checklists.scope")}
              className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
            >
              {(["kind", "location"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={scope === value}
                  onClick={() => {
                    setScope(value);
                    setFieldErrors((f) => ({ ...f, scope: undefined }));
                  }}
                  className={cn(
                    "min-h-9 rounded-lg px-2 text-sm font-medium transition-colors cursor-pointer",
                    scope === value
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {value === "kind" ? t("checklists.scope.kind") : t("checklists.scope.room")}
                </button>
              ))}
            </div>
            {scope === "kind" ? (
              <OptionSelect
                aria-label={t("checklists.scope.kind")}
                className="w-full"
                value={locationKind}
                onValueChange={(v) => setLocationKind(v as LocationKind)}
                options={LOCATION_KIND_ORDER.map((value) => ({
                  value,
                  label: LOCATION_KIND_LABELS[value],
                }))}
              />
            ) : (
              <LocationSearchSelect
                items={locations}
                value={locationId}
                onChange={(v) => {
                  setLocationId(v);
                  setFieldErrors((f) => ({ ...f, scope: undefined }));
                }}
              />
            )}
            <p className="text-xs text-muted-foreground">
              {scope === "kind" ? t("checklists.scope.kindHelp") : t("checklists.scope.roomHelp")}
            </p>
            {fieldError("scope")}
          </div>

          <div className="space-y-2">
            <Label>{t("checklists.items")}</Label>
            <ul className="space-y-2">
              {items.map((item, index) => (
                <li key={item.uid} className="flex items-center gap-2">
                  <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <Input
                    aria-label={t("checklists.itemLabel", { n: index + 1 })}
                    value={item.label}
                    maxLength={CHECKLIST_ITEM_MAX}
                    onChange={(e) => changeItem(item.uid, { label: e.target.value })}
                    placeholder={t("checklists.itemPlaceholder")}
                    className="flex-1"
                  />
                  <label className="flex shrink-0 items-center gap-1.5 text-xs text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.required}
                      onChange={(e) => changeItem(item.uid, { required: e.target.checked })}
                      className="h-4 w-4 rounded"
                    />
                    {t("checklists.required")}
                  </label>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={t("checklists.moveUp")}
                    title={t("checklists.moveUp")}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={index === items.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={t("checklists.moveDown")}
                    title={t("checklists.moveDown")}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setItems((list) => list.filter((i) => i.uid !== item.uid))}
                    aria-label={t("checklists.removeItem")}
                    title={t("checklists.removeItem")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
            {fieldError("items")}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setItems((list) => [...list, { uid: newUid(), label: "", required: false }])}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("checklists.addItem")}
            </Button>
          </div>

          {isAdmin && (
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={publish}
                onChange={(e) => setPublish(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded"
              />
              <span className="text-sm text-foreground">
                {t("checklists.publish")}
                <span className="block text-xs text-muted-foreground">
                  {t("checklists.publishHelp")}
                </span>
              </span>
            </label>
          )}
        </div>
        <ErrorAlert>{error}</ErrorAlert>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ActionDialogProps {
  template: ChecklistTemplate;
  onClose: () => void;
  onDone: () => void;
}

function RejectDialog({ template, onClose, onDone }: ActionDialogProps) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleReject = async () => {
    const text = reason.trim();
    if (text.length < REASON_MIN) {
      setError(t("templates.reasonShort", { min: REASON_MIN }));
      return;
    }
    setSaving(true);
    setError("");
    try {
      await gql(REJECT_MUTATION, { id: template.id, reason: text });
      onDone();
    } catch (err) {
      setError(errorMessage(err, t("templates.actionFailed")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("checklists.rejectTitle")}</DialogTitle>
          <DialogDescription>
            {t("checklists.rejectHelp", { name: template.name })}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="cl-reason">{t("templates.reason")}</Label>
          <Textarea
            id="cl-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="h-24"
          />
        </div>
        <ErrorAlert>{error}</ErrorAlert>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="destructive" onClick={handleReject} disabled={saving}>
            {t("templates.reject")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RetireDialog({ template, onClose, onDone }: ActionDialogProps) {
  const { t } = useI18n();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleRetire = async () => {
    setSaving(true);
    setError("");
    try {
      await gql(RETIRE_MUTATION, { id: template.id });
      onDone();
    } catch (err) {
      setError(errorMessage(err, t("templates.actionFailed")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("checklists.retireTitle")}</DialogTitle>
          <DialogDescription>
            {t("checklists.retireHelp", { name: template.name })}
          </DialogDescription>
        </DialogHeader>
        <ErrorAlert>{error}</ErrorAlert>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="destructive" onClick={handleRetire} disabled={saving}>
            {t("templates.retire")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
