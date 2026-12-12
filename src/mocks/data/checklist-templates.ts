import type { ChecklistTemplate } from "@/lib/types";
import { mockUsers } from "./users";
import { mockLocations } from "./locations";

const [, admin1, admin2, tec1] = mockUsers;

const lab1 = mockLocations.find((l) => l.id === "loc-1")!;

export const mockChecklistTemplates: ChecklistTemplate[] = [
  {
    id: "ckt-001",
    name: "Laboratorio: preparación estándar",
    locationKind: "laboratory",
    locationId: null,
    location: null,
    items: [
      { key: "equipos", label: "Equipos encendidos y arrancando sin errores", required: true, position: 0 },
      { key: "proyector", label: "Proyector encendido y con imagen en pantalla", required: true, position: 1 },
      { key: "red", label: "Conexión a red e internet verificada en todos los equipos", required: true, position: 2 },
      { key: "software", label: "Software de la materia instalado y abre correctamente", required: true, position: 3 },
      { key: "estaciones", label: "Teclado, mouse y monitor conectados en cada puesto", required: true, position: 4 },
      { key: "ventilacion", label: "Aire acondicionado o ventilación funcionando", required: false, position: 5 },
      { key: "limpieza", label: "Mesas y sillas limpias, sin residuos", required: false, position: 6 },
      { key: "pizarra", label: "Pizarra y marcadores disponibles", required: false, position: 7 },
    ],
    status: "approved",
    author: admin1,
    approvedBy: admin2,
    approvedAt: "2026-09-14T10:00:00Z",
    createdAt: "2026-09-10T09:00:00Z",
    updatedAt: "2026-09-14T10:00:00Z",
  },
  {
    id: "ckt-002",
    name: "Aula: preparación estándar",
    locationKind: "classroom",
    locationId: null,
    location: null,
    items: [
      { key: "proyector", label: "Proyector encendido y con imagen en pantalla", required: true, position: 0 },
      { key: "pc-docente", label: "Equipo del docente encendido y con sesión iniciada", required: true, position: 1 },
      { key: "red", label: "Conexión a red verificada", required: true, position: 2 },
      { key: "mobiliario", label: "Bancos ordenados según la disposición de la clase", required: false, position: 3 },
      { key: "limpieza", label: "Pizarra limpia y sin residuos en el piso", required: false, position: 4 },
    ],
    status: "approved",
    author: admin1,
    approvedBy: admin1,
    approvedAt: "2026-09-20T12:00:00Z",
    createdAt: "2026-09-18T15:00:00Z",
    updatedAt: "2026-09-20T12:00:00Z",
  },
  {
    // Override de una sala puntual: gana sobre la plantilla de laboratorios
    id: "ckt-003",
    name: "Laboratorio 1: práctica de redes",
    locationKind: null,
    locationId: lab1.id,
    location: lab1,
    items: [
      { key: "packet-tracer", label: "Packet Tracer instalado con la versión del módulo", required: true, position: 0 },
      { key: "servidor", label: "Acceso al servidor de prácticas verificado", required: true, position: 1 },
      { key: "switches", label: "Switches y routers encendidos y etiquetados", required: true, position: 2 },
      { key: "cables", label: "Cables de red revisados en cada puesto", required: false, position: 3 },
    ],
    status: "approved",
    author: admin2,
    approvedBy: admin1,
    approvedAt: "2026-10-02T08:30:00Z",
    createdAt: "2026-09-28T11:00:00Z",
    updatedAt: "2026-10-02T08:30:00Z",
  },
  {
    // Un técnico la propone; sigue en prueba hasta que un admin la apruebe
    id: "ckt-004",
    name: "Laboratorio: cableado y switch",
    locationKind: "laboratory",
    locationId: null,
    location: null,
    items: [
      { key: "cableado", label: "Cableado de la mesa de trabajo ordenado", required: true, position: 0 },
      { key: "switch", label: "Switch del laboratorio con luces de enlace activas", required: true, position: 1 },
      { key: "etiquetas", label: "Puertos del switch etiquetados", required: false, position: 2 },
    ],
    status: "testing",
    author: tec1,
    approvedBy: null,
    approvedAt: null,
    createdAt: "2026-10-20T14:00:00Z",
    updatedAt: "2026-10-20T14:00:00Z",
  },
];
