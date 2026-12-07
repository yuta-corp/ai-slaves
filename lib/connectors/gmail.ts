import { z } from "zod"

import {
  createDraft,
  labelEmails,
  readEmail,
  searchEmails,
  sendEmail,
  type EmailSummary,
} from "@/lib/google"
import { classifyEmail } from "@/lib/jev"
import type {
  ActionDefinition,
  ConnectorDefinition,
} from "@/lib/connectors/types"

const email = z.email("Cette adresse email n'est pas valide.")

const searchSchema = z.object({
  query: z
    .string()
    .min(1)
    .max(400)
    .describe(
      "La recherche dans Gmail, avec la syntaxe de Gmail (par exemple : from:claire@example.com is:unread)."
    ),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(20)
    .optional()
    .describe("Le nombre maximum de mails renvoyés (5 par défaut)."),
})

const readSchema = z.object({
  messageId: z
    .string()
    .min(1)
    .max(128)
    .describe(
      "L'identifiant du mail, celui renvoyé par gmail_search_emails (par exemple : 18c2a1b3d4e5f6a7)."
    ),
})

const labelSchema = z.object({
  messageIds: z
    .array(z.string().min(1).max(128))
    .min(1)
    .max(50)
    .describe("Les identifiants des mails à trier."),
  addLabelIds: z
    .array(z.string().min(1).max(128))
    .max(10)
    .optional()
    .describe(
      "Les libellés à ajouter (par exemple : STARRED pour « Favoris », IMPORTANT pour « Important », UNREAD pour « Non lu »)."
    ),
  removeLabelIds: z
    .array(z.string().min(1).max(128))
    .max(10)
    .optional()
    .describe(
      "Les libellés à retirer (par exemple : UNREAD pour marquer comme lu, SPAM pour signaler comme spam)."
    ),
})

const messageSchema = z.object({
  to: z.array(email).min(1).max(10).describe("Les destinataires du mail."),
  subject: z
    .string()
    .min(1)
    .max(200)
    // A newline in the subject would close the header block of the message
    // and add a recipient the user never confirmed.
    .refine(
      (value) => !/[\r\n]/.test(value),
      "L'objet ne peut pas contenir de retour à la ligne."
    )
    .describe("L'objet du mail."),
  body: z
    .string()
    .min(1)
    .max(50_000)
    .describe("Le corps du mail, en texte simple."),
})

const triageSchema = z.object({
  query: z
    .string()
    .min(1)
    .max(400)
    .optional()
    .describe(
      "La recherche Gmail à trier (par défaut : in:inbox newer_than:7d)."
    ),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(20)
    .optional()
    .describe("Le nombre maximum de mails à trier (10 par défaut)."),
})

// The triage classifies every mail with Jev: the category and its priority
// come from the decision model, not from the language model.
async function triageInbox(
  userId: string,
  args: { query?: string; maxResults?: number }
) {
  const { messages } = await searchEmails(userId, {
    query: args.query ?? "in:inbox newer_than:7d",
    maxResults: args.maxResults ?? 10,
  })

  const classified = await Promise.all(
    messages.map(async (message: EmailSummary) => {
      const verdict = await classifyEmail(
        `De: ${message.from}\nObjet: ${message.subject}\n${message.snippet}`
      )
      return {
        id: message.id,
        from: message.from,
        subject: message.subject,
        date: message.date,
        category: verdict?.choice ?? "Autre",
        confidence: verdict?.confidence ?? 0,
        suspect: verdict?.choice === "Spam",
      }
    })
  )

  return {
    messages: classified,
    urgent: classified.filter((message) => message.category === "Urgent"),
    clients: classified.filter((message) => message.category === "Client"),
    factures: classified.filter((message) => message.category === "Facture"),
  }
}

export const gmailActions: ActionDefinition[] = [
  {
    id: "gmail_search_emails",
    connector: "gmail",
    description:
      "Cherche des emails dans Gmail et renvoie leur expéditeur, leur objet et leur date. Utilise cet outil quand l'utilisateur demande de trouver, chercher ou lire ses emails.",
    inputSchema: searchSchema,
    risk: "read",
    handler: async (ctx, input) => {
      const args = searchSchema.parse(input)
      return searchEmails(ctx.userId, args)
    },
  },
  {
    id: "gmail_read_email",
    connector: "gmail",
    description:
      "Lit le contenu d'un email à partir de son identifiant. Utilise cet outil après gmail_search_emails, quand l'utilisateur demande le contenu d'un email précis.",
    inputSchema: readSchema,
    risk: "read",
    handler: async (ctx, input) => {
      const args = readSchema.parse(input)
      return readEmail(ctx.userId, args)
    },
  },
  {
    id: "gmail_triage_inbox",
    connector: "gmail",
    description:
      "Trie la boîte de réception : chaque email est classé par Jev (Client, Facture, Urgent, Spam, Autre) et les urgents sont mis en avant. Utilise cet outil quand l'utilisateur demande de trier sa boîte ou de résumé les urgences.",
    inputSchema: triageSchema,
    risk: "read",
    handler: async (ctx, input) => {
      const args = triageSchema.parse(input)
      return triageInbox(ctx.userId, args)
    },
  },
  {
    id: "gmail_label_emails",
    connector: "gmail",
    description:
      "Trie des emails : ajoute des libellés (STARRED, IMPORTANT, UNREAD) ou en retire (UNREAD pour marquer comme lu, SPAM pour signaler comme spam). L'utilisateur doit confirmer avant l'exécution.",
    inputSchema: labelSchema,
    risk: "write_sensitive",
    summary: (input) => {
      const args = labelSchema.parse(input)
      return {
        kind: "label_emails",
        messageIds: args.messageIds,
        addLabelIds: args.addLabelIds ?? [],
        removeLabelIds: args.removeLabelIds ?? [],
      }
    },
    handler: async (ctx, input) => {
      const args = labelSchema.parse(input)
      return labelEmails(ctx.userId, args)
    },
  },
  {
    id: "gmail_create_draft",
    connector: "gmail",
    description:
      "Crée un brouillon d'email dans Gmail, sans l'envoyer. Utilise cet outil quand l'utilisateur veut préparer un email avant de l'envoyer lui-même.",
    inputSchema: messageSchema,
    risk: "write_safe",
    summary: (input) => {
      const args = messageSchema.parse(input)
      return {
        kind: "create_draft",
        to: args.to,
        subject: args.subject,
        body: args.body,
      }
    },
    handler: async (ctx, input) => {
      const args = messageSchema.parse(input)
      return createDraft(ctx.userId, args)
    },
  },
  {
    id: "gmail_send_email",
    connector: "gmail",
    description:
      "Envoie un email au nom de l'utilisateur. L'utilisateur doit confirmer le destinataire, l'objet et le corps avant l'envoi. Un envoi par confirmation.",
    inputSchema: messageSchema,
    risk: "write_sensitive",
    summary: (input) => {
      const args = messageSchema.parse(input)
      return {
        kind: "send_email",
        to: args.to,
        subject: args.subject,
        body: args.body,
      }
    },
    handler: async (ctx, input) => {
      const args = messageSchema.parse(input)
      return sendEmail(ctx.userId, args)
    },
  },
]

export const gmailConnector: ConnectorDefinition = {
  id: "gmail",
  name: "Gmail",
  description:
    "Recherche et lecture des emails, tri par libellés, brouillons et envoi.",
  auth: {
    kind: "oauth",
    provider: "google",
    scopes: [
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/gmail.modify",
      "https://www.googleapis.com/auth/gmail.send",
    ],
  },
  status: "available",
  actions: gmailActions,
}
