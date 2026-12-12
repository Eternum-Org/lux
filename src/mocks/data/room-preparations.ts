import type { ChecklistItem, PreparationCheck, RoomPreparation } from "@/lib/types";
import { mockUsers } from "./users";
import { mockLocations } from "./locations";
import { mockChecklistTemplates } from "./checklist-templates";

const [, admin1, , tec1, tec2] = mockUsers;

const room = (id: string) => mockLocations.find((l) => l.id === id)!;

// La preparacion copia los items de la plantilla: no comparte objetos con ella
function copyItems(templateId: string): ChecklistItem[] {
  return mockChecklistTemplates.find((t) => t.id === templateId)!.items.map((item) => ({ ...item }));
}

function checksFor(items: ChecklistItem[], keys: string[], by: typeof tec1, at: string): PreparationCheck[] {
  return items
    .filter((item) => keys.includes(item.key))
    .map((item) => ({ itemKey: item.key, checkedBy: by, checkedAt: at }));
}

const labItems = copyItems("ckt-001");
const labOverrideItems = copyItems("ckt-003");

export const mockRoomPreparations: RoomPreparation[] = [
  {
    // Completa: todos los obligatorios y opcionales marcados
    id: "prp-001",
    locationId: "loc-1",
    location: room("loc-1"),
    serviceRequestId: "svc-019",
    templateId: "ckt-003",
    items: labOverrideItems,
    checks: checksFor(labOverrideItems, labOverrideItems.map((i) => i.key), tec1, "2026-10-12T09:10:00Z"),
    status: "completed",
    assignedTo: tec1,
    createdBy: admin1,
    dueAt: "2026-10-12T08:00:00Z",
    enforceRequired: true,
    responsibilityAckBy: null,
    responsibilityAckAt: null,
    note: "Equipos probados uno por uno. Packet Tracer 8.2 en todos los puestos.",
    completedBy: tec1,
    completedAt: "2026-10-12T09:30:00Z",
    createdAt: "2026-10-11T16:00:00Z",
    updatedAt: "2026-10-12T09:30:00Z",
  },
  {
    // Completa sin obligatoriedad: falta el software, el responsable lo asume
    id: "prp-002",
    locationId: "loc-5",
    location: room("loc-5"),
    serviceRequestId: "svc-023",
    templateId: "ckt-001",
    items: labItems,
    checks: checksFor(labItems, ["equipos", "proyector", "red", "estaciones", "ventilacion"], tec2, "2026-10-25T11:00:00Z"),
    status: "completed",
    assignedTo: tec2,
    createdBy: admin1,
    dueAt: null,
    enforceRequired: false,
    responsibilityAckBy: tec2,
    responsibilityAckAt: "2026-10-25T11:40:00Z",
    note: "El software de la materia no abre; se derivó a la solicitud de instalación.",
    completedBy: tec2,
    completedAt: "2026-10-25T11:40:00Z",
    createdAt: "2026-10-24T10:00:00Z",
    updatedAt: "2026-10-25T11:40:00Z",
  },
  {
    // En curso, con checks parciales
    id: "prp-003",
    locationId: "loc-1",
    location: room("loc-1"),
    serviceRequestId: null,
    templateId: "ckt-003",
    items: labOverrideItems,
    checks: checksFor(labOverrideItems, ["packet-tracer", "servidor"], tec2, "2026-11-02T08:20:00Z"),
    status: "in_progress",
    assignedTo: tec2,
    createdBy: admin1,
    dueAt: "2026-11-04T08:00:00Z",
    enforceRequired: true,
    responsibilityAckBy: null,
    responsibilityAckAt: null,
    note: null,
    completedBy: null,
    completedAt: null,
    createdAt: "2026-11-01T17:00:00Z",
    updatedAt: "2026-11-02T08:20:00Z",
  },
  {
    // Pendiente y sin asignar: queda para que un técnico la tome
    id: "prp-004",
    locationId: "loc-2",
    location: room("loc-2"),
    serviceRequestId: null,
    templateId: "ckt-002",
    items: copyItems("ckt-002"),
    checks: [],
    status: "pending",
    assignedTo: null,
    createdBy: admin1,
    dueAt: "2026-11-10T08:00:00Z",
    enforceRequired: true,
    responsibilityAckBy: null,
    responsibilityAckAt: null,
    note: null,
    completedBy: null,
    completedAt: null,
    createdAt: "2026-11-03T09:00:00Z",
    updatedAt: "2026-11-03T09:00:00Z",
  },
];
