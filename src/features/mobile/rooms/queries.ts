// Documentos GraphQL de salas y checklists (#99). Texto plano sin interpolar:
// api/scripts/check-frontend-docs.ts los valida contra el SDL del backend leyendo
// el codigo fuente. El nombre de operacion es el campo en PascalCase (los mocks
// resuelven por ese nombre).

export const ROOM_PREPARATIONS_QUERY = `
  query RoomPreparations($status: String, $assignedToId: ID, $locationId: ID) {
    roomPreparations(status: $status, assignedToId: $assignedToId, locationId: $locationId) {
      id locationId
      location { id kind number name code }
      serviceRequestId status dueAt
      assignedTo { id name }
      items { key label required position }
      checks { itemKey checkedAt }
      createdAt updatedAt completedAt
    }
  }
`;

export const ROOM_PREPARATION_QUERY = `
  query RoomPreparation($id: ID!) {
    roomPreparation(id: $id) {
      id locationId
      location { id kind number name code }
      serviceRequestId templateId status dueAt enforceRequired note
      items { key label required position }
      checks { itemKey checkedAt checkedBy { id name } }
      assignedTo { id name }
      createdBy { id name }
      responsibilityAckBy { id name }
      responsibilityAckAt
      completedBy { id name }
      completedAt createdAt updatedAt
    }
  }
`;

export const CLAIM_PREPARATION_MUTATION = `
  mutation ClaimRoomPreparation($id: ID!) {
    claimRoomPreparation(id: $id) { id status assignedTo { id name } }
  }
`;

export const TOGGLE_ITEM_MUTATION = `
  mutation ToggleChecklistItem($preparationId: ID!, $itemKey: String!, $checked: Boolean!) {
    toggleChecklistItem(preparationId: $preparationId, itemKey: $itemKey, checked: $checked) {
      id status
      checks { itemKey checkedAt checkedBy { id name } }
    }
  }
`;

export const COMPLETE_PREPARATION_MUTATION = `
  mutation CompleteRoomPreparation($id: ID!, $input: CompletePreparationInput!) {
    completeRoomPreparation(id: $id, input: $input) { id status completedAt }
  }
`;

export const ROOM_STATUSES_QUERY = `
  query RoomStatuses($kind: String) {
    roomStatuses(kind: $kind) {
      location { id kind number name code }
      lastPreparation {
        id completedAt enforceRequired
        completedBy { id name }
      }
      pendingPreparations
      openServiceRequests { id }
      openTickets { id }
    }
  }
`;

export const ROOM_STATUS_QUERY = `
  query RoomStatus($locationId: ID!) {
    roomStatus(locationId: $locationId) {
      location { id kind number name code }
      lastPreparation {
        id completedAt enforceRequired note
        completedBy { id name }
        responsibilityAckBy { id name }
        items { key required }
        checks { itemKey }
      }
      pendingPreparations
      openServiceRequests {
        id type status description createdAt
        requestedBy { id name }
      }
      openTickets {
        id title priority status createdAt
        submittedBy { id name }
      }
    }
  }
`;
