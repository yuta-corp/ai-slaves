import { z } from "zod"

import type { NimTool } from "@/lib/nim"
import { driveConnector } from "@/lib/connectors/drive"
import { gmailConnector } from "@/lib/connectors/gmail"
import { githubConnector } from "@/lib/connectors/github"
import { neonConnector } from "@/lib/connectors/neon"
import { prospectionConnector } from "@/lib/connectors/prospection"
import { vercelConnector } from "@/lib/connectors/vercel"
import type {
  ActionDefinition,
  ConnectorDefinition,
  ConnectorId,
} from "@/lib/connectors/types"

// The registry is the single source of truth: the model only knows the
// actions that are declared here.
export const CONNECTORS: ConnectorDefinition[] = [
  gmailConnector,
  driveConnector,
  githubConnector,
  vercelConnector,
  neonConnector,
  prospectionConnector,
]

export const ACTIONS: ActionDefinition[] = CONNECTORS.flatMap(
  (connector) => connector.actions
)

export function actionById(id: string) {
  return ACTIONS.find((action) => action.id === id)
}

export function connectorById(id: string) {
  return CONNECTORS.find((connector) => connector.id === id)
}

// The action as the model sees it: a function with a JSON schema.
export function toTool(action: ActionDefinition): NimTool {
  return {
    type: "function",
    function: {
      name: action.id,
      description: action.description,
      parameters: z.toJSONSchema(action.inputSchema, {
        io: "input",
      }) as Record<string, unknown>,
    },
  }
}

// The tools of the connectors the member can use right now. A planned
// connector never reaches the model.
export function toolsFor(connectors: ConnectorId[]): NimTool[] {
  return ACTIONS.filter(
    (action) =>
      connectors.includes(action.connector) &&
      connectorById(action.connector)?.status === "available"
  ).map(toTool)
}
