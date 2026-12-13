import { describe, expect, test } from "bun:test";
import { mockChecklistTemplates } from "./data/checklist-templates";
import { mockRoomPreparations } from "./data/room-preparations";
import { mockServices } from "./data/services";
import { mockTickets } from "./data/tickets";
import { FORBIDDEN, gqlAs, useMockServer, USERS } from "@/test/graphql";

useMockServer();

const { ADMIN, TECNICO, SOLICITANTE } = USERS;
const TECNICO_2 = "u-tec-2";

const TEMPLATES = `query ChecklistTemplates($status: String, $locationKind: String, $locationId: ID) { checklistTemplates(status: $status, locationKind: $locationKind, locationId: $locationId) { id status } }`;
const TEMPLATE = `query ChecklistTemplate($id: ID!) { checklistTemplate(id: $id) { id status } }`;
const RESOLVED = `query ResolvedChecklist($locationId: ID!) { resolvedChecklist(locationId: $locationId) { id } }`;
const CREATE_TPL = `mutation CreateChecklistTemplate($input: ChecklistTemplateInput!) { createChecklistTemplate(input: $input) { id status items { key label required } } }`;
const UPDATE_TPL = `mutation UpdateChecklistTemplate($id: ID!, $input: ChecklistTemplateInput!) { updateChecklistTemplate(id: $id, input: $input) { id items { key label } } }`;
const SUBMIT_TPL = `mutation SubmitChecklistTemplate($id: ID!) { submitChecklistTemplate(id: $id) { id status } }`;
const APPROVE_TPL = `mutation ApproveChecklistTemplate($id: ID!) { approveChecklistTemplate(id: $id) { id status } }`;
const PREPARATIONS = `query RoomPreparations($status: String, $assignedToId: ID, $locationId: ID) { roomPreparations(status: $status, assignedToId: $assignedToId, locationId: $locationId) { id } }`;
const PREPARATION = `query RoomPreparation($id: ID!) { roomPreparation(id: $id) { id } }`;
const CREATE_PREP = `mutation CreateRoomPreparation($input: RoomPreparationInput!) { createRoomPreparation(input: $input) { id status items { key } assignedTo { id } } }`;
const CLAIM_PREP = `mutation ClaimRoomPreparation($id: ID!) { claimRoomPreparation(id: $id) { id assignedTo { id } } }`;
const TOGGLE = `mutation ToggleChecklistItem($preparationId: ID!, $itemKey: String!, $checked: Boolean!) { toggleChecklistItem(preparationId: $preparationId, itemKey: $itemKey, checked: $checked) { id status checks { itemKey } } }`;
const COMPLETE = `mutation CompleteRoomPreparation($id: ID!, $input: CompletePreparationInput!) { completeRoomPreparation(id: $id, input: $input) { id status enforceRequired completedBy { id } responsibilityAckBy { id } } }`;
const CANCEL = `mutation CancelRoomPreparation($id: ID!, $reason: String!) { cancelRoomPreparation(id: $id, reason: $reason) { id status } }`;
const ROOM_STATUSES = `query RoomStatuses($kind: String) { roomStatuses(kind: $kind) { location { id kind } lastPreparation { id } pendingPreparations openServiceRequests { id } openTickets { id } } }`;
const ROOM_STATUS = `query RoomStatus($locationId: ID!) { roomStatus(locationId: $locationId) { location { id } lastPreparation { id status } pendingPreparations } }`;
const CREATE_SVC = `mutation CreateServiceRequest($input: ServiceRequestInput!) { createServiceRequest(input: $input) { id locationId location { id } } }`;

// Cada test usa su propio alcance o sus propias preparaciones para no depender del orden
function msg(res: { errors?: Array<{ message: string }> }): string | undefined {
  return res.errors?.[0]?.message;
}

async function newPreparation(
  locationId: string,
  assignedToId: string | null = null,
  serviceRequestId: string | null = null,
): Promise<string> {
  const res = await gqlAs<{ createRoomPreparation: { id: string } }>(ADMIN, CREATE_PREP, {
    input: { locationId, assignedToId, serviceRequestId },
  });
  expect(res.errors).toBeUndefined();
  return res.data!.createRoomPreparation.id;
}

function preparation(id: string) {
  return mockRoomPreparations.find((p) => p.id === id)!;
}

describe("#99 plantillas de checklist: roles y visibilidad", () => {
  test("el solicitante no ve plantillas", async () => {
    const res = await gqlAs(SOLICITANTE, TEMPLATES);
    expect(msg(res)).toBe(FORBIDDEN);
  });

  test("el técnico ve las aprobadas y las propias; el admin ve todas", async () => {
    const ids = async (user: string) =>
      (await gqlAs<{ checklistTemplates: Array<{ id: string }> }>(user, TEMPLATES)).data!
        .checklistTemplates.map((t) => t.id);
    // ckt-004 es de un técnico y esta en prueba
    expect(await ids(TECNICO_2)).toContain("ckt-001");
    expect(await ids(TECNICO_2)).not.toContain("ckt-004");
    expect(await ids(TECNICO)).toContain("ckt-004");
    expect(await ids(ADMIN)).toContain("ckt-004");
  });

  test("un técnico no abre la plantilla en prueba de otro", async () => {
    const res = await gqlAs(TECNICO_2, TEMPLATE, { id: "ckt-004" });
    expect(msg(res)).toBe(FORBIDDEN);
  });

  test("filtra por alcance: el override de una sala aparece solo para esa sala", async () => {
    const res = await gqlAs<{ checklistTemplates: Array<{ id: string }> }>(ADMIN, TEMPLATES, {
      locationId: "loc-1",
    });
    expect(res.data!.checklistTemplates.map((t) => t.id)).toEqual(["ckt-003"]);
  });
});

describe("#99 resolución de la plantilla de una sala", () => {
  test("el override aprobado de la sala gana a la plantilla de su tipo", async () => {
    const res = await gqlAs<{ resolvedChecklist: { id: string } }>(TECNICO, RESOLVED, {
      locationId: "loc-1",
    });
    expect(res.data!.resolvedChecklist.id).toBe("ckt-003");
  });

  test("una sala sin override usa la aprobada de su tipo", async () => {
    const res = await gqlAs<{ resolvedChecklist: { id: string } }>(TECNICO, RESOLVED, {
      locationId: "loc-5",
    });
    expect(res.data!.resolvedChecklist.id).toBe("ckt-001");
  });

  test("un tipo sin plantilla aprobada no tiene checklist", async () => {
    const res = await gqlAs<{ resolvedChecklist: unknown }>(TECNICO, RESOLVED, {
      locationId: "loc-3",
    });
    expect(res.data!.resolvedChecklist).toBeNull();
  });
});

describe("#99 crear, editar y aprobar plantillas", () => {
  const item = (label: string, required = true) => ({ label, required });

  test("un técnico crea en borrador aunque pida publicar", async () => {
    const res = await gqlAs<{ createChecklistTemplate: { status: string } }>(TECNICO, CREATE_TPL, {
      input: { name: "Otro: revisión", locationKind: "other", publish: true, items: [item("Revisar equipos")] },
    });
    expect(res.data!.createChecklistTemplate.status).toBe("draft");
  });

  test("un admin publica directo y la aprobada anterior del mismo alcance se retira", async () => {
    const input = { name: "Otro: primera", locationKind: "other", publish: true, items: [item("Revisar")] };
    const first = await gqlAs<{ createChecklistTemplate: { id: string; status: string } }>(
      ADMIN,
      CREATE_TPL,
      { input },
    );
    expect(first.data!.createChecklistTemplate.status).toBe("approved");
    const second = await gqlAs<{ createChecklistTemplate: { id: string; status: string } }>(
      ADMIN,
      CREATE_TPL,
      { input: { ...input, name: "Otro: segunda" } },
    );
    expect(second.data!.createChecklistTemplate.status).toBe("approved");
    const firstId = first.data!.createChecklistTemplate.id;
    const retired = mockChecklistTemplates.find((t) => t.id === firstId)!;
    expect(retired.status).toBe("retired");
  });

  test("los ítems sin clave reciben una nueva y los existentes conservan la suya", async () => {
    const created = await gqlAs<{ createChecklistTemplate: { id: string; items: Array<{ key: string }> } }>(
      ADMIN,
      CREATE_TPL,
      { input: { name: "Claves estables", locationKind: "special", items: [item("Primero")] } },
    );
    const { id, items } = created.data!.createChecklistTemplate;
    const kept = items[0].key;
    expect(kept).toBeTruthy();

    const updated = await gqlAs<{ updateChecklistTemplate: { items: Array<{ key: string; label: string }> } }>(
      ADMIN,
      UPDATE_TPL,
      {
        id,
        input: {
          name: "Claves estables",
          locationKind: "special",
          items: [{ key: kept, label: "Primero editado", required: true }, item("Segundo", false)],
        },
      },
    );
    const keys = updated.data!.updateChecklistTemplate.items.map((i) => i.key);
    expect(keys[0]).toBe(kept);
    expect(keys[1]).not.toBe(kept);
    expect(new Set(keys).size).toBe(2);
  });

  test("valida nombre, alcance, cantidad de ítems y textos", async () => {
    const base = { name: "Nombre válido", locationKind: "other", items: [item("Revisar")] };
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ ...base, name: "ab" }, "entre 3 y 80"],
      [{ ...base, locationId: "loc-1" }, "no las dos"],
      [{ ...base, locationKind: null }, "no las dos"],
      [{ ...base, items: [] }, "entre 1 y 50"],
      [{ ...base, items: [item("x")] }, "entre 2 y 120"],
    ];
    for (const [input, expected] of cases) {
      const res = await gqlAs(ADMIN, CREATE_TPL, { input });
      expect(msg(res)).toContain(expected);
    }
  });

  test("borrador → prueba → aprobada, y no se aprueba dos veces", async () => {
    const created = await gqlAs<{ createChecklistTemplate: { id: string; status: string } }>(
      TECNICO_2,
      CREATE_TPL,
      { input: { name: "Ciclo completo", locationKind: "other", items: [item("Revisar")] } },
    );
    const id = created.data!.createChecklistTemplate.id;
    expect(created.data!.createChecklistTemplate.status).toBe("draft");

    const submitted = await gqlAs<{ submitChecklistTemplate: { status: string } }>(TECNICO_2, SUBMIT_TPL, { id });
    expect(submitted.data!.submitChecklistTemplate.status).toBe("testing");

    const approved = await gqlAs<{ approveChecklistTemplate: { status: string } }>(ADMIN, APPROVE_TPL, { id });
    expect(approved.data!.approveChecklistTemplate.status).toBe("approved");

    const again = await gqlAs(ADMIN, APPROVE_TPL, { id });
    expect(msg(again)).toBeTruthy();
  });

  test("un técnico no edita la plantilla en prueba de otro", async () => {
    const res = await gqlAs(TECNICO_2, UPDATE_TPL, {
      id: "ckt-004",
      input: { name: "Cambio ajeno", locationKind: "laboratory", items: [item("Revisar")] },
    });
    expect(msg(res)).toBe(FORBIDDEN);
  });
});

describe("#99 preparaciones de sala", () => {
  test("solo un admin crea preparaciones", async () => {
    const res = await gqlAs(TECNICO, CREATE_PREP, { input: { locationId: "loc-2" } });
    expect(msg(res)).toBe(FORBIDDEN);
  });

  test("sin plantilla aprobada para la sala no se crea", async () => {
    const res = await gqlAs(ADMIN, CREATE_PREP, { input: { locationId: "loc-3" } });
    expect(msg(res)).toContain("plantilla aprobada");
  });

  test("copia los ítems de la plantilla que rige para la sala", async () => {
    const res = await gqlAs<{ createRoomPreparation: { items: Array<{ key: string }> } }>(
      ADMIN,
      CREATE_PREP,
      { input: { locationId: "loc-1" } },
    );
    expect(res.data!.createRoomPreparation.items.map((i) => i.key)).toEqual([
      "packet-tracer",
      "servidor",
      "switches",
      "cables",
    ]);
  });

  test("el técnico ve las suyas y las sin asignar, no las de otro", async () => {
    const ids = (await gqlAs<{ roomPreparations: Array<{ id: string }> }>(TECNICO_2, PREPARATIONS)).data!
      .roomPreparations.map((p) => p.id);
    expect(ids).toContain("prp-004");
    expect(ids).not.toContain("prp-001");
    const res = await gqlAs(TECNICO_2, PREPARATION, { id: "prp-001" });
    expect(msg(res)).toBe(FORBIDDEN);
  });

  test("solo el asignado o un admin marca ítems", async () => {
    const id = await newPreparation("loc-2", "u-tec-1");
    const res = await gqlAs(TECNICO_2, TOGGLE, { preparationId: id, itemKey: "proyector", checked: true });
    expect(msg(res)).toBe(FORBIDDEN);
    const mine = await gqlAs<{ toggleChecklistItem: { status: string } }>(TECNICO, TOGGLE, {
      preparationId: id,
      itemKey: "proyector",
      checked: true,
    });
    expect(mine.data!.toggleChecklistItem.status).toBe("in_progress");
  });

  test("marcar es idempotente, desmarcar quita el check y un ítem inexistente falla", async () => {
    const id = await newPreparation("loc-2", "u-tec-1");
    const vars = { preparationId: id, itemKey: "red", checked: true };
    await gqlAs(TECNICO, TOGGLE, vars);
    const again = await gqlAs<{ toggleChecklistItem: { checks: unknown[] } }>(TECNICO, TOGGLE, vars);
    expect(again.data!.toggleChecklistItem.checks).toHaveLength(1);

    const off = await gqlAs<{ toggleChecklistItem: { checks: unknown[] } }>(TECNICO, TOGGLE, {
      ...vars,
      checked: false,
    });
    expect(off.data!.toggleChecklistItem.checks).toHaveLength(0);

    const missing = await gqlAs(TECNICO, TOGGLE, { ...vars, itemKey: "no-existe" });
    expect(msg(missing)).toContain("no está en la checklist");
  });

  test("un técnico toma una preparación sin asignar y el segundo recibe error", async () => {
    const id = await newPreparation("loc-2");
    const first = await gqlAs<{ claimRoomPreparation: { assignedTo: { id: string } } }>(
      TECNICO_2,
      CLAIM_PREP,
      { id },
    );
    expect(first.data!.claimRoomPreparation.assignedTo.id).toBe(TECNICO_2);
    const second = await gqlAs(TECNICO, CLAIM_PREP, { id });
    expect(msg(second)).toContain("ya la tomó");
  });

  test("completar con obligatoriedad nombra los obligatorios que faltan", async () => {
    const id = await newPreparation("loc-1", "u-tec-1");
    const missing = await gqlAs(TECNICO, COMPLETE, { id, input: { enforceRequired: true } });
    expect(msg(missing)).toContain("Packet Tracer instalado");
    expect(msg(missing)).toContain("Acceso al servidor");
    expect(msg(missing)).toContain("Switches y routers");
    expect(msg(missing)).not.toContain("Cables de red");

    for (const itemKey of ["packet-tracer", "servidor", "switches"]) {
      await gqlAs(TECNICO, TOGGLE, { preparationId: id, itemKey, checked: true });
    }
    const done = await gqlAs<{ completeRoomPreparation: { status: string; enforceRequired: boolean } }>(
      TECNICO,
      COMPLETE,
      { id, input: { enforceRequired: true } },
    );
    expect(done.data!.completeRoomPreparation.status).toBe("completed");
    expect(done.data!.completeRoomPreparation.enforceRequired).toBe(true);
  });

  test("completar sin obligatoriedad exige aceptar la responsabilidad y la guarda", async () => {
    const id = await newPreparation("loc-1", "u-tec-1");
    const refused = await gqlAs(TECNICO, COMPLETE, {
      id,
      input: { enforceRequired: false, acknowledgeResponsibility: false },
    });
    expect(msg(refused)).toContain("aceptar la responsabilidad");

    const res = await gqlAs<{
      completeRoomPreparation: { enforceRequired: boolean; responsibilityAckBy: { id: string } | null };
    }>(TECNICO, COMPLETE, { id, input: { enforceRequired: false, acknowledgeResponsibility: true } });
    expect(res.data!.completeRoomPreparation.enforceRequired).toBe(false);
    expect(res.data!.completeRoomPreparation.responsibilityAckBy!.id).toBe(TECNICO);
  });

  test("completar una preparación de solicitud cierra la solicitud", async () => {
    const svc = await gqlAs<{ createServiceRequest: { id: string; locationId: string; location: { id: string } } }>(
      SOLICITANTE,
      CREATE_SVC,
      { input: { type: "lab_preparation", description: "Preparar laboratorio 1 para la práctica", locationId: "loc-1" } },
    );
    const serviceId = svc.data!.createServiceRequest.id;
    expect(svc.data!.createServiceRequest.location.id).toBe("loc-1");

    const id = await newPreparation("loc-1", "u-tec-1", serviceId);
    await gqlAs(TECNICO, COMPLETE, { id, input: { enforceRequired: false, acknowledgeResponsibility: true } });
    expect(mockServices.find((s) => s.id === serviceId)!.status).toBe("completed");
  });

  test("cancelar: solo admin, con motivo, y no una cerrada", async () => {
    const id = await newPreparation("loc-2");
    const byTech = await gqlAs(TECNICO, CANCEL, { id, reason: "No hace falta" });
    expect(msg(byTech)).toBe(FORBIDDEN);
    const cancelled = await gqlAs<{ cancelRoomPreparation: { status: string } }>(ADMIN, CANCEL, {
      id,
      reason: "Se reprogramó la clase",
    });
    expect(cancelled.data!.cancelRoomPreparation.status).toBe("cancelled");
    const again = await gqlAs(ADMIN, CANCEL, { id, reason: "Otra vez" });
    expect(msg(again)).toContain("ya está cerrada");
  });

  test("una preparación completada no se modifica", async () => {
    const res = await gqlAs(ADMIN, TOGGLE, { preparationId: "prp-001", itemKey: "equipos", checked: false });
    expect(msg(res)).toContain("ya está cerrada");
    expect(preparation("prp-001").status).toBe("completed");
  });
});

describe("#99 estado de salas", () => {
  test("una sala sin preparaciones no tiene última checklist", async () => {
    const res = await gqlAs<{ roomStatus: { lastPreparation: unknown; pendingPreparations: number } }>(
      TECNICO,
      ROOM_STATUS,
      { locationId: "loc-3" },
    );
    expect(res.data!.roomStatus.lastPreparation).toBeNull();
    expect(res.data!.roomStatus.pendingPreparations).toBe(0);
  });

  test("la última preparación es una completada; pendientes y abiertos salen de los datos", async () => {
    const res = await gqlAs<{
      roomStatus: {
        lastPreparation: { id: string; status: string } | null;
        pendingPreparations: number;
        openServiceRequests: Array<{ id: string }>;
        openTickets: Array<{ id: string }>;
      };
    }>(TECNICO, ROOM_STATUS, { locationId: "loc-1" });
    const status = res.data!.roomStatus;

    expect(status.lastPreparation!.status).toBe("completed");
    const pending = mockRoomPreparations.filter(
      (p) => p.locationId === "loc-1" && (p.status === "pending" || p.status === "in_progress"),
    );
    expect(status.pendingPreparations).toBe(pending.length);

    const openServices = mockServices.filter(
      (s) => s.locationId === "loc-1" && s.status !== "completed" && s.status !== "rejected",
    );
    expect(status.openServiceRequests.map((s) => s.id).sort()).toEqual(openServices.map((s) => s.id).sort());
    expect(status.openServiceRequests.map((s) => s.id)).toContain("svc-004");

    const openTickets = mockTickets.filter(
      (t) => t.locationId === "loc-1" && t.status !== "resolved" && !t.deletedAt,
    );
    expect(status.openTickets.map((t) => t.id).sort()).toEqual(openTickets.map((t) => t.id).sort());
  });

  test("el listado filtra por tipo de sala", async () => {
    const res = await gqlAs<{ roomStatuses: Array<{ location: { kind: string } }> }>(TECNICO, ROOM_STATUSES, {
      kind: "laboratory",
    });
    expect(res.data!.roomStatuses.length).toBeGreaterThan(0);
    expect(res.data!.roomStatuses.every((r) => r.location.kind === "laboratory")).toBe(true);
  });

  test("el solicitante no ve el estado de las salas", async () => {
    const res = await gqlAs(SOLICITANTE, ROOM_STATUSES);
    expect(msg(res)).toBe(FORBIDDEN);
  });
});
