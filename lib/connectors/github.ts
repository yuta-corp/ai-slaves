import { z } from "zod"

import type {
  ActionDefinition,
  ConnectorDefinition,
} from "@/lib/connectors/types"

// Phase 2: the module is typed and registered, but it stays planned until
// its authentication is wired. The registry refuses to offer it to the model
// before that.
const repoSchema = z.object({
  owner: z
    .string()
    .min(1)
    .max(100)
    .describe("Le propriétaire du dépôt (par exemple : yuta-corp)."),
  repo: z.string().min(1).max(100).describe("Le nom du dépôt."),
  branch: z
    .string()
    .min(1)
    .max(200)
    .optional()
    .describe("La branche concernée (par défaut : la branche par défaut)."),
})

const issueSchema = z.object({
  owner: z.string().min(1).max(100).describe("Le propriétaire du dépôt."),
  repo: z.string().min(1).max(100).describe("Le nom du dépôt."),
  title: z.string().min(1).max(200).describe("Le titre de l'issue."),
  body: z.string().max(20_000).describe("Le corps de l'issue, en Markdown."),
})

const notReady = (connector: string) => () => {
  throw new Error(
    `Le connecteur ${connector} n'est pas encore branché : c'est la phase 2 du projet.`
  )
}

export const githubActions: ActionDefinition[] = [
  {
    id: "github_list_issues",
    connector: "github",
    description: "Liste les issues ouvertes d'un dépôt GitHub.",
    inputSchema: repoSchema,
    risk: "read",
    handler: notReady("GitHub"),
  },
  {
    id: "github_create_issue",
    connector: "github",
    description: "Crée une issue dans un dépôt GitHub.",
    inputSchema: issueSchema,
    risk: "write_safe",
    handler: notReady("GitHub"),
  },
  {
    id: "github_read_file",
    connector: "github",
    description: "Lit un fichier d'un dépôt GitHub.",
    inputSchema: z.object({
      owner: z.string().min(1).max(100),
      repo: z.string().min(1).max(100),
      path: z.string().min(1).max(500),
      branch: z.string().min(1).max(200).optional(),
    }),
    risk: "read",
    handler: notReady("GitHub"),
  },
]

export const githubConnector: ConnectorDefinition = {
  id: "github",
  name: "GitHub",
  description:
    "Issues, files and pull requests from the company's repositories.",
  auth: { kind: "api_key", env: ["GITHUB_TOKEN"] },
  status: "planned",
  actions: githubActions,
}
