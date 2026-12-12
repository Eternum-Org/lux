import type {
  ChecklistItem,
  ChecklistTemplate,
  Location,
  LocationKind,
  RoomPreparation,
  RoomStatus,
  User,
} from "@/lib/types";
import { isAdmin } from "@/lib/roles";
import { mockChecklistTemplates } from "./data/checklist-templates";
import { mockLocations } from "./data/locations";
import { mockRoomPreparations } from "./data/room-preparations";
import { mockServices } from "./data/services";
import { mockTickets } from "./data/tickets";

// Reglas de salas (#99) que comparten los handlers: validacion, plantilla que
// rige para una sala, visibilidad y estado de la sala. Las mutaciones van en
// handlers.ts, como el resto de los modulos del mock.

export const LOCATION_KINDS: LocationKind[] = [
  "laboratory",
  "classroom",
  "administration",
  "special",
  "other",
];

export const CLOSED_PREPARATION_STATUSES = ["completed", "cancelled"] as const;

export interface ChecklistItemInput {
  key?: string | null;
  label: string;
  required: boolean;
}

export interface ChecklistTemplateInput {
  name: string;
  locationKind?: string | null;
  locationId?: string | null;
  items: ChecklistItemInput[];
  publish?: boolean | null;
}

export function activeRoom(id: string): Location | undefined {
  return mockLocations.find((l) => l.id === id && !l.deletedAt);
}

// Primer error de la plantilla, en espanol (el mock responde siempre en espanol)
export function checklistTemplateError(input: ChecklistTemplateInput): string | null {
  const name = input.name?.trim() ?? "";
  if (name.length < 3 || name.length > 80) {
    return "El nombre tiene que tener entre 3 y 80 caracteres";
  }
  const byKind = !!input.locationKind;
  const byRoom = !!input.locationId;
  if (byKind === byRoom) return "Elegí un tipo de sala o una sala, no las dos cosas";
  if (byKind && !LOCATION_KINDS.includes(input.locationKind as LocationKind)) {
    return "Tipo de sala inválido";
  }
  if (byRoom && !activeRoom(input.locationId!)) return "Sala no encontrada";
  const items = input.items ?? [];
  if (items.length < 1 || items.length > 50) {
    return "La checklist tiene que tener entre 1 y 50 ítems";
  }
  const keys = new Set<string>();
  for (const item of items) {
    const label = item.label?.trim() ?? "";
    if (label.length < 2 || label.length > 120) {
      return "Cada ítem tiene que tener entre 2 y 120 caracteres";
    }
    if (item.key) {
      if (keys.has(item.key)) return "Hay ítems con la misma clave";
      keys.add(item.key);
    }
  }
  return null;
}

// Las claves de los ítems son estables: un item que llega con clave la conserva,
// y uno nuevo recibe una que no usa la plantilla (ni siquiera las ya quitadas)
export function itemsWithKeys(
  items: ChecklistItemInput[],
  existing: ChecklistItem[],
): ChecklistItem[] {
  const taken = new Set<string>([
    ...existing.map((item) => item.key),
    ...items.flatMap((item) => (item.key ? [item.key] : [])),
  ]);
  let next = 1;
  return items.map((item, position) => {
    let key = item.key ?? "";
    if (!key) {
      while (taken.has(`item-${next}`)) next++;
      key = `item-${next++}`;
      taken.add(key);
    }
    return { key, label: item.label.trim(), required: item.required, position };
  });
}

// Mismo alcance: misma sala puntual, o mismo tipo de sala
export function sameScope(a: ChecklistTemplate, b: Pick<ChecklistTemplate, "locationKind" | "locationId">) {
  return a.locationKind === b.locationKind && a.locationId === b.locationId;
}

// Al aprobar una plantilla, la aprobada anterior de su mismo alcance queda retirada
export function retireApprovedInScope(template: ChecklistTemplate, at: string): void {
  for (const other of mockChecklistTemplates) {
    if (other.id === template.id || other.status !== "approved" || !sameScope(other, template)) {
      continue;
    }
    other.status = "retired";
    other.updatedAt = at;
  }
}

// La plantilla que rige para una sala: su override aprobado, o la aprobada de su tipo
export function resolveChecklist(location: Location): ChecklistTemplate | null {
  const approved = mockChecklistTemplates.filter((t) => t.status === "approved");
  return (
    approved.find((t) => t.locationId === location.id) ??
    approved.find((t) => t.locationKind === location.kind) ??
    null
  );
}

// Admin ve todas; el personal, las aprobadas y las propias
export function canSeeChecklist(caller: User, template: ChecklistTemplate): boolean {
  return isAdmin(caller.role) || template.status === "approved" || template.author.id === caller.id;
}

// Admin ve todas; el tecnico, las asignadas a el y las sin asignar
export function canSeePreparation(caller: User, preparation: RoomPreparation): boolean {
  return isAdmin(caller.role) || !preparation.assignedTo || preparation.assignedTo.id === caller.id;
}

// Marcar items y completar: el asignado, o un admin
export function canOperatePreparation(caller: User, preparation: RoomPreparation): boolean {
  return isAdmin(caller.role) || preparation.assignedTo?.id === caller.id;
}

export function isClosedPreparation(preparation: RoomPreparation): boolean {
  return (CLOSED_PREPARATION_STATUSES as readonly string[]).includes(preparation.status);
}

export function roomStatus(location: Location): RoomStatus {
  const preparations = mockRoomPreparations.filter((p) => p.locationId === location.id);
  const lastPreparation =
    preparations
      .filter((p) => p.status === "completed")
      .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))[0] ?? null;
  return {
    location,
    lastPreparation,
    pendingPreparations: preparations.filter(
      (p) => p.status === "pending" || p.status === "in_progress",
    ).length,
    openServiceRequests: mockServices.filter(
      (s) => s.locationId === location.id && s.status !== "completed" && s.status !== "rejected",
    ),
    openTickets: mockTickets.filter(
      (t) => t.locationId === location.id && t.status !== "resolved" && !t.deletedAt,
    ),
  };
}
