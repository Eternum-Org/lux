import { isPreparationOpen } from "./constants";
import type { ChecklistItem, PreparationStatus } from "./types";

// Calculos compartidos por las pantallas de preparaciones de sala (telefono y
// escritorio): avance del checklist y vencimiento.

export interface PreparationProgress {
  done: number;
  total: number;
  /** Items obligatorios que todavia no se marcaron */
  missingRequired: number;
}

export function preparationProgress(prep: {
  items: Array<Pick<ChecklistItem, "key" | "required">>;
  checks: Array<{ itemKey: string }>;
}): PreparationProgress {
  const checked = new Set(prep.checks.map((c) => c.itemKey));
  return {
    done: prep.items.filter((i) => checked.has(i.key)).length,
    total: prep.items.length,
    missingRequired: prep.items.filter((i) => i.required && !checked.has(i.key)).length,
  };
}

/** Vencida: sigue abierta y su fecha limite ya paso */
export function isOverdue(
  prep: { dueAt: string | null; status: PreparationStatus },
  now = Date.now(),
): boolean {
  return !!prep.dueAt && isPreparationOpen(prep.status) && new Date(prep.dueAt).getTime() < now;
}

/** Orden por vencimiento: la mas proxima (o ya vencida) primero, sin fecha al final */
export function compareByDue(a: { dueAt: string | null }, b: { dueAt: string | null }): number {
  if (a.dueAt === b.dueAt) return 0;
  if (!a.dueAt) return 1;
  if (!b.dueAt) return -1;
  return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
}
