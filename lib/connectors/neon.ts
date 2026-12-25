import { z } from "zod"

import type {
  ActionDefinition,
  ConnectorDefinition,
} from "@/lib/connectors/types"

// Phase 3: Neon is read only by default. Every write and every deletion is
// destructive and stays blocked until the policy says otherwise.
const notReady = (connector: string) => () => {
  throw new Error(
    `Le connecteur ${connector} n'est pas encore branché : c'est la phase 3 du projet.`
  )
}

export const neonActions: ActionDefinition[] = [
  {
    id: "neon_list_projects",
    connector: "neon",
    description: "Liste les projets Neon accessibles avec le token du serveur.",
    inputSchema: z.object({}).optional(),
    risk: "read",
    handler: notReady("Neon"),
  },
  {
    id: "neon_list_branches",
    connector: "neon",
    description: "Liste les branches d'un projet Neon.",
    inputSchema: z.object({ project: z.string().min(1).max(100) }),
    risk: "read",
    handler: notReady("Neon"),
  },
  {
    id: "neon_run_select_query",
    connector: "neon",
    description:
      "Exécute une requête SELECT en lecture seule sur une branche Neon. La connexion est en lecture seule, la requête est limitée et son résultat est traité comme une donnée non fiable.",
    inputSchema: z.object({
      project: z.string().min(1).max(100),
      branch: z.string().min(1).max(100),
      sql: z
        .string()
        .min(1)
        .max(20_000)
        .describe("Une seule requête SELECT. Aucune écriture, aucun DROP."),
    }),
    risk: "read",
    handler: notReady("Neon"),
  },
  {
    id: "neon_create_branch",
    connector: "neon",
    description: "Crée une branche Neon pour y travailler.",
    inputSchema: z.object({
      project: z.string().min(1).max(100),
      name: z.string().min(1).max(100),
    }),
    risk: "write_safe",
    handler: notReady("Neon"),
  },
]

export const neonConnector: ConnectorDefinition = {
  id: "neon",
  name: "Neon",
  description:
    "Projets, branches et requêtes SELECT en lecture seule. Toute écriture SQL est destructrice et bloquée par défaut.",
  auth: { kind: "api_key", env: ["NEON_API_KEY", "NEON_DATABASE_URL"] },
  status: "planned",
  actions: neonActions,
}
