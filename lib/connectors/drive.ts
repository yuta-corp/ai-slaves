import { z } from "zod"

import { createGoogleDoc, listFiles, readDoc } from "@/lib/google"
import type {
  ActionDefinition,
  ConnectorDefinition,
} from "@/lib/connectors/types"

const createSchema = z.object({
  title: z
    .string()
    .min(1)
    .max(200)
    .describe("Le titre du document Google Docs."),
  content: z
    .string()
    .min(1)
    .max(100_000)
    .describe("Le contenu du document, en texte simple."),
})

const listSchema = z.object({
  query: z
    .string()
    .min(1)
    .max(400)
    .optional()
    .describe(
      "La recherche Drive (par défaut : les Google Docs du connecteur)."
    ),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("Le nombre maximum de fichiers renvoyés (10 par défaut)."),
})

const readSchema = z.object({
  fileId: z
    .string()
    .min(1)
    .max(256)
    .describe(
      "L'identifiant du fichier Drive, celui renvoyé par drive_list_files."
    ),
})

export const driveActions: ActionDefinition[] = [
  {
    id: "drive_create_doc",
    connector: "drive",
    description:
      "Crée un document Google Docs dans le Drive de l'utilisateur. L'utilisateur doit confirmer le titre et le contenu avant la création.",
    inputSchema: createSchema,
    risk: "write_sensitive",
    summary: (input) => {
      const args = createSchema.parse(input)
      return { kind: "create_doc", title: args.title, content: args.content }
    },
    handler: async (ctx, input) => {
      const args = createSchema.parse(input)
      return createGoogleDoc(ctx.userId, args)
    },
  },
  {
    id: "drive_list_files",
    connector: "drive",
    description:
      "Liste les fichiers du Drive accessibles par le connecteur. Utilise cet outil quand l'utilisateur demande ce qu'il a dans son Drive.",
    inputSchema: listSchema,
    risk: "read",
    handler: async (ctx, input) => {
      const args = listSchema.parse(input)
      return listFiles(ctx.userId, args)
    },
  },
  {
    id: "drive_read_doc",
    connector: "drive",
    description:
      "Lit le contenu d'un document Google Docs à partir de son identifiant. Utilise cet outil après drive_list_files.",
    inputSchema: readSchema,
    risk: "read",
    handler: async (ctx, input) => {
      const args = readSchema.parse(input)
      return readDoc(ctx.userId, args)
    },
  },
]

export const driveConnector: ConnectorDefinition = {
  id: "drive",
  name: "Google Drive",
  description: "Création, liste et lecture des Google Docs du connecteur.",
  auth: {
    kind: "oauth",
    provider: "google",
    scopes: ["https://www.googleapis.com/auth/drive.file"],
  },
  status: "available",
  actions: driveActions,
}
