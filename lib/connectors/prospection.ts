import { z } from "zod"

import { scoreLead } from "@/lib/jev"
import type {
  ActionDefinition,
  ConnectorDefinition,
} from "@/lib/connectors/types"

// Phase 3: the source of the prospects is a choice of the company (a CRM, a
// list, or the emails of the user). The stub keeps the contract, the action
// stays planned until the source is chosen.
const notReady = (connector: string) => () => {
  throw new Error(
    `Le connecteur ${connector} n'est pas encore branché : c'est la phase 3 du projet.`
  )
}

const leadSchema = z.object({
  email: z.string().min(1).max(320),
  name: z.string().max(200).optional(),
  company: z.string().max(200).optional(),
  source: z.string().max(200).optional().describe("L'origine du prospect."),
})

export const prospectionActions: ActionDefinition[] = [
  {
    id: "prospection_find_leads",
    connector: "prospection",
    description:
      "Trouve des prospects potentiels dans la source configurée (CRM, liste, ou emails de l'utilisateur).",
    inputSchema: z.object({
      query: z.string().min(1).max(400).describe("Ce que le prospect cherche."),
      limit: z.number().int().min(1).max(50).optional(),
    }),
    risk: "read",
    handler: notReady("Prospection"),
  },
  {
    id: "prospection_score_lead",
    connector: "prospection",
    description:
      "Note un prospect de 0 à 1 avec Jev et explique les raisons de la note.",
    inputSchema: leadSchema,
    risk: "read",
    handler: async (_ctx, input) => {
      const lead = leadSchema.parse(input)
      const score = await scoreLead(lead)
      return {
        lead,
        score: score?.score ?? null,
        confidence: score?.confidence ?? 0,
      }
    },
  },
  {
    id: "prospection_draft_outreach",
    connector: "prospection",
    description:
      "Rédige un message de prospection. Le message n'est jamais envoyé sans confirmation.",
    inputSchema: leadSchema.extend({
      message: z.string().min(1).max(20_000).describe("Le message rédigé."),
    }),
    risk: "write_safe",
    handler: notReady("Prospection"),
  },
]

export const prospectionConnector: ConnectorDefinition = {
  id: "prospection",
  name: "Prospection",
  description:
    "Trouve, note et prépare des messages pour les prospects de l'entreprise.",
  auth: { kind: "api_key", env: ["PROSPECTION_API_URL"] },
  status: "planned",
  actions: prospectionActions,
}
