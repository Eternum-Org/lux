import type { ChecklistItemJson } from "../db/schema";
import type {
  Location,
  PreparationStatus,
  ServiceRequest,
  ServiceStatus,
  Ticket,
} from "@/lib/types";

// Reglas de las salas (#99) que no necesitan la base: que plantilla rige para una
// sala, que items faltan y como se arma el estado de cada sala. Se calculan aca,
// lejos de los resolvers, para poder probarlos sin Postgres (igual que requester.ts).

/** Lo que hace falta saber de una plantilla para elegir la que rige. */
export interface TemplateScope {
  status: string;
  locationKind: string | null;
  locationId: string | null;
  updatedAt: string;
}

/**
 * La plantilla que rige para una sala: su override aprobado, o la aprobada de su
 * tipo; null si no hay ninguna. Si por un cruce hubiera dos del mismo alcance,
 * gana la ultima modificada.
 */
export function pickChecklist<T extends TemplateScope>(
  templates: T[],
  location: { id: string; kind: string },
): T | null {
  const newest = (rows: T[]) => rows.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const approved = templates.filter((tpl) => tpl.status === "approved");
  return (
    newest(approved.filter((tpl) => tpl.locationId === location.id)) ??
    newest(approved.filter((tpl) => tpl.locationId === null && tpl.locationKind === location.kind)) ??
    null
  );
}

/** Dos plantillas compiten si cubren lo mismo: el mismo tipo de sala o la misma sala. */
export function sameScope(a: TemplateScope, b: TemplateScope): boolean {
  if (a.locationId !== null) return a.locationId === b.locationId;
  return a.locationKind !== null && a.locationKind === b.locationKind;
}

export const MAX_ITEM_KEY = 64;

/**
 * Items de una plantilla tal como se guardan: etiqueta sin espacios sobrantes,
 * posicion segun el orden recibido y una clave estable (la que traen, o una
 * nueva). Los checks de una preparacion se guardan por clave, por eso al editar
 * se conserva la de cada item.
 */
export function normalizeItems(
  items: Array<{ key?: string | null; label: string; required: boolean }>,
  newKey: () => string,
): ChecklistItemJson[] {
  return items.map((item, position) => ({
    key: item.key?.trim() || newKey(),
    label: item.label.trim(),
    required: item.required,
    position,
  }));
}

/** Items obligatorios que todavia no se marcaron. */
export function missingRequired(
  items: ChecklistItemJson[],
  checkedKeys: Iterable<string>,
): ChecklistItemJson[] {
  const checked = new Set(checkedKeys);
  return items.filter((item) => item.required && !checked.has(item.key));
}

export const OPEN_PREPARATION_STATUSES: PreparationStatus[] = ["pending", "in_progress"];
const CLOSED_SERVICE_STATUSES = new Set<ServiceStatus>(["completed", "rejected"]);

export function isClosedPreparation(status: string): boolean {
  return status === "completed" || status === "cancelled";
}

/** Solicitud todavia abierta: ni completada ni rechazada. */
export function isOpenService(status: ServiceStatus): boolean {
  return !CLOSED_SERVICE_STATUSES.has(status);
}

function groupBy<T>(rows: T[], keyOf: (row: T) => string | null): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    if (key === null) continue;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

export interface PreparationSummary {
  locationId: string;
  status: string;
  completedAt: string | null;
}

export interface RoomStatusParts<P> {
  location: Location;
  /** Ultima preparacion completada, o null si la sala nunca se preparo. */
  last: P | null;
  pendingPreparations: number;
  openServiceRequests: ServiceRequest[];
  openTickets: Ticket[];
}

/**
 * Estado de cada sala en una sola pasada: agrupa por sala una vez y despues arma
 * cada fila con lookups, sin recorrer las colecciones por cada sala.
 */
export function buildRoomStatuses<P extends PreparationSummary>(
  locations: Location[],
  preparations: P[],
  services: ServiceRequest[],
  tickets: Ticket[],
): Array<RoomStatusParts<P>> {
  const byLocation = groupBy(preparations, (p) => p.locationId);
  const servicesByLocation = groupBy(
    services.filter((s) => isOpenService(s.status)),
    (s) => s.locationId,
  );
  const ticketsByLocation = groupBy(
    tickets.filter((tk) => tk.status !== "resolved"),
    (tk) => tk.locationId,
  );
  return locations
    .map((location) => {
      const own = byLocation.get(location.id) ?? [];
      const completed = own
        .filter((p) => p.status === "completed" && p.completedAt)
        .toSorted((a, b) => b.completedAt!.localeCompare(a.completedAt!));
      return {
        location,
        last: completed[0] ?? null,
        pendingPreparations: own.filter((p) =>
          OPEN_PREPARATION_STATUSES.includes(p.status as PreparationStatus),
        ).length,
        openServiceRequests: servicesByLocation.get(location.id) ?? [],
        openTickets: ticketsByLocation.get(location.id) ?? [],
      };
    })
    .toSorted((a, b) => a.location.name.localeCompare(b.location.name));
}
