import { z } from "zod"

import type {
  ActionDefinition,
  ConnectorDefinition,
} from "@/lib/connectors/types"

// Phase 2: same contract as GitHub, waiting for its token and its scope.
const notReady = (connector: string) => () => {
  throw new Error(
    `Le connecteur ${connector} n'est pas encore branché : c'est la phase 2 du projet.`
  )
}

export const vercelActions: ActionDefinition[] = [
  {
    id: "vercel_list_deployments",
    connector: "vercel",
    description: "Liste les déploiements Vercel d'un projet.",
    inputSchema: z.object({
      project: z.string().min(1).max(100).describe("Le nom du projet Vercel."),
      limit: z.number().int().min(1).max(50).optional(),
    }),
    risk: "read",
    handler: notReady("Vercel"),
  },
  {
    id: "vercel_get_deployment_logs",
    connector: "vercel",
    description: "Lit les journaux d'un déploiement Vercel.",
    inputSchema: z.object({
      project: z.string().min(1).max(100),
      deploymentId: z.string().min(1).max(200),
    }),
    risk: "read",
    handler: notReady("Vercel"),
  },
  {
    id: "vercel_trigger_deploy",
    connector: "vercel",
    description:
      "Déclenche un déploiement Vercel. Un déploiement en production demande une confirmation.",
    inputSchema: z.object({
      project: z.string().min(1).max(100),
      production: z.boolean().optional().describe("Déployer en production."),
    }),
    risk: "write_sensitive",
    handler: notReady("Vercel"),
  },
]

export const vercelConnector: ConnectorDefinition = {
  id: "vercel",
  name: "Vercel",
  description: "Projets, déploiements et journaux de déploiement.",
  auth: { kind: "api_key", env: ["VERCEL_TOKEN"] },
  status: "planned",
  actions: vercelActions,
}
