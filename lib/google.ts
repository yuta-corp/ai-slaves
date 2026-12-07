import { google } from "googleapis"

import { decryptSecret, encryptSecret } from "@/lib/google-crypto"
import { prisma } from "@/lib/prisma"

// The scopes the platform asks for: read and sort the mails, send them and
// create the documents the user owns.
export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/drive.file",
]

// The state of the OAuth dance: it lives in a short lived cookie and the
// callback checks it, so a link cannot connect somebody else's account.
export const GOOGLE_STATE_COOKIE = "ai-slaves:google-oauth"

// Long enough for a real mail, short enough for the context of the model.
const MAX_EMAIL_BODY = 8000

export type GoogleErrorCode =
  "not_connected" | "revoked" | "quota" | "not_found" | "unavailable"

export class GoogleError extends Error {
  constructor(
    readonly code: GoogleErrorCode,
    message: string
  ) {
    super(message)
    this.name = "GoogleError"
  }
}

// The redirect URI of the callback: it follows the deployment when the
// environment does not pin it.
export function redirectUri(origin?: string) {
  return (
    process.env.GOOGLE_REDIRECT_URI ||
    `${origin ?? "http://localhost:3000"}/api/auth/google/callback`
  )
}

export function oauthClient(origin?: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    throw new GoogleError(
      "unavailable",
      "Google OAuth n'est pas configuré sur ce serveur."
    )
  }
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri(origin))
}

// The URL the user follows to connect his Google account.
export function authorizationUrl(origin: string, state: string) {
  return oauthClient(origin).generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: true,
    scope: GOOGLE_SCOPES,
    state,
  })
}

// The code of the callback buys a refresh token: it is encrypted before it
// touches the database and never travels to the browser.
export async function exchangeCode(code: string, origin?: string) {
  const client = oauthClient(origin)
  const { tokens } = await client.getToken(code)
  if (!tokens.refresh_token) {
    throw new GoogleError(
      "unavailable",
      "Google n'a pas renvoyé de jeton de rafraîchissement. Reconnectez votre compte."
    )
  }
  return {
    refreshToken: tokens.refresh_token,
    scopes: tokens.scope ?? GOOGLE_SCOPES.join(" "),
    accessToken: tokens.access_token ?? "",
  }
}

export async function saveGoogleConnection(
  userId: string,
  tokens: { refreshToken: string; scopes: string }
) {
  return prisma.googleConnection.upsert({
    where: { userId },
    create: {
      userId,
      encryptedToken: encryptSecret(tokens.refreshToken),
      scopes: tokens.scopes,
    },
    update: {
      encryptedToken: encryptSecret(tokens.refreshToken),
      scopes: tokens.scopes,
      revokedAt: null,
    },
  })
}

export function googleConnection(userId: string) {
  return prisma.googleConnection.findUnique({ where: { userId } })
}

export async function revokeGoogleConnection(userId: string) {
  await prisma.googleConnection.deleteMany({ where: { userId } })
}

// The clients of a member: the refresh token is decrypted on the server and
// the OAuth client renews the access token by itself when it expires.
export async function googleClients(userId: string) {
  const connection = await prisma.googleConnection.findUnique({
    where: { userId },
  })
  if (!connection || connection.revokedAt) {
    throw new GoogleError(
      "not_connected",
      "Google n'est pas connecté à ce compte. Connectez-le pour continuer."
    )
  }

  const client = oauthClient()
  client.setCredentials({
    refresh_token: decryptSecret(connection.encryptedToken),
  })
  return {
    client,
    gmail: google.gmail({ version: "v1", auth: client }),
    drive: google.drive({ version: "v3", auth: client }),
  }
}

// The errors of Google are turned into messages the user understands. The
// details stay on the server: they can carry account information.
function toGoogleError(error: unknown): GoogleError {
  const failure = error as {
    code?: number
    response?: { data?: { error?: string } }
  }
  const reason = failure.response?.data?.error
  const status = failure.code

  if (reason === "invalid_grant" || status === 401) {
    return new GoogleError(
      "revoked",
      "L'accès Google a expiré ou a été révoqué. Reconnectez votre compte Google."
    )
  }
  if (
    reason === "rateLimitExceeded" ||
    reason === "userRateLimitExceeded" ||
    status === 429
  ) {
    return new GoogleError(
      "quota",
      "La limite d'API Google est atteinte. Réessayez plus tard."
    )
  }
  if (reason === "accessNotConfigured") {
    return new GoogleError(
      "unavailable",
      "L'API Google n'est pas activée dans la console Google Cloud."
    )
  }
  if (status === 403) {
    return new GoogleError(
      "unavailable",
      "Google a refusé l'accès à cette ressource. Vérifiez les scopes et les quotas du projet."
    )
  }
  if (status === 404) {
    return new GoogleError(
      "not_found",
      "Cette ressource Google n'existe pas ou n'est pas accessible."
    )
  }
  return new GoogleError(
    "unavailable",
    "L'appel à Google a échoué. Réessayez plus tard."
  )
}

async function call<T>(action: () => Promise<{ data: T }>): Promise<T> {
  try {
    const response = await action()
    return response.data
  } catch (error) {
    throw toGoogleError(error)
  }
}

function headerOf(
  headers: { name?: string | null; value?: string | null }[] | undefined,
  name: string
) {
  return (
    headers?.find((header) => header.name?.toLowerCase() === name.toLowerCase())
      ?.value ?? ""
  )
}

type GmailPart = {
  mimeType?: string | null
  body?: { data?: string | null } | null
  parts?: GmailPart[] | null
}

// The body of a mail: the first plain text part of the message.
function bodyOf(payload: GmailPart | undefined): string {
  if (!payload) {
    return ""
  }
  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return Buffer.from(payload.body.data, "base64url").toString("utf8")
  }
  for (const part of payload.parts ?? []) {
    const text = bodyOf(part)
    if (text) {
      return text
    }
  }
  return payload.body?.data
    ? Buffer.from(payload.body.data, "base64url").toString("utf8")
    : ""
}

export type EmailSummary = {
  id: string
  from: string
  to: string
  subject: string
  date: string
  snippet: string
}

export async function searchEmails(
  userId: string,
  args: { query: string; maxResults?: number }
): Promise<{ messages: EmailSummary[] }> {
  const { gmail } = await googleClients(userId)
  const list = await call(() =>
    gmail.users.messages.list({
      userId: "me",
      q: args.query,
      maxResults: args.maxResults ?? 5,
    })
  )
  const ids = (list.messages ?? [])
    .map((message) => message.id)
    .filter((id): id is string => Boolean(id))
  if (ids.length === 0) {
    return { messages: [] }
  }

  const details = await Promise.all(
    ids.map((id) =>
      call(() =>
        gmail.users.messages.get({
          userId: "me",
          id,
          format: "metadata",
          metadataHeaders: ["From", "To", "Subject", "Date"],
        })
      )
    )
  )

  return {
    messages: details.map((message) => ({
      id: message.id ?? "",
      from: headerOf(message.payload?.headers, "From"),
      to: headerOf(message.payload?.headers, "To"),
      subject: headerOf(message.payload?.headers, "Subject"),
      date: headerOf(message.payload?.headers, "Date"),
      snippet: (message.snippet ?? "").slice(0, 300),
    })),
  }
}

export async function readEmail(userId: string, args: { messageId: string }) {
  const { gmail } = await googleClients(userId)
  const message = await call(() =>
    gmail.users.messages.get({
      userId: "me",
      id: args.messageId,
      format: "full",
    })
  )
  return {
    id: message.id ?? args.messageId,
    from: headerOf(message.payload?.headers, "From"),
    to: headerOf(message.payload?.headers, "To"),
    subject: headerOf(message.payload?.headers, "Subject"),
    date: headerOf(message.payload?.headers, "Date"),
    body: bodyOf(message.payload ?? undefined).slice(0, MAX_EMAIL_BODY),
  }
}

export async function labelEmails(
  userId: string,
  args: {
    messageIds: string[]
    addLabelIds?: string[]
    removeLabelIds?: string[]
  }
) {
  const { gmail } = await googleClients(userId)
  const messageIds = args.messageIds
  const addLabelIds = args.addLabelIds ?? []
  const removeLabelIds = args.removeLabelIds ?? []
  await call(() =>
    gmail.users.messages.batchModify({
      userId: "me",
      requestBody: { ids: messageIds, addLabelIds, removeLabelIds },
    })
  )
  return { updated: messageIds.length, addLabelIds, removeLabelIds }
}

function rawMessage(args: { to: string[]; subject: string; body: string }) {
  // The headers never carry a newline: it would close the block and add a
  // recipient the user never confirmed.
  const header = (value: string) => value.replace(/[\r\n]+/g, " ").trim()
  return [
    `To: ${args.to.map(header).join(", ")}`,
    `Subject: ${header(args.subject)}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    args.body,
  ].join("\r\n")
}

export async function createDraft(
  userId: string,
  args: { to: string[]; subject: string; body: string }
) {
  const { gmail } = await googleClients(userId)
  const draft = await call(() =>
    gmail.users.drafts.create({
      userId: "me",
      requestBody: {
        message: { raw: Buffer.from(rawMessage(args)).toString("base64url") },
      },
    })
  )
  return { id: draft.id ?? "", to: args.to, subject: args.subject }
}

export async function sendEmail(
  userId: string,
  args: { to: string[]; subject: string; body: string }
) {
  const { gmail } = await googleClients(userId)
  const sent = await call(() =>
    gmail.users.messages.send({
      userId: "me",
      requestBody: { raw: Buffer.from(rawMessage(args)).toString("base64url") },
    })
  )
  return {
    id: sent.id ?? "",
    threadId: sent.threadId ?? "",
    to: args.to,
  }
}

export async function createGoogleDoc(
  userId: string,
  args: { title: string; content: string }
) {
  const { drive } = await googleClients(userId)
  const file = await call(() =>
    drive.files.create({
      requestBody: {
        name: args.title,
        mimeType: "application/vnd.google-apps.document",
      },
      media: { mimeType: "text/plain", body: args.content },
      fields: "id,name,webViewLink",
    })
  )
  const id = file.id ?? ""
  return {
    id,
    title: file.name ?? args.title,
    url: file.webViewLink ?? `https://docs.google.com/document/d/${id}/edit`,
  }
}

export async function listFiles(
  userId: string,
  args: { query?: string; maxResults?: number }
) {
  const { drive } = await googleClients(userId)
  const files = await call(() =>
    drive.files.list({
      q: args.query ?? "mimeType='application/vnd.google-apps.document'",
      pageSize: args.maxResults ?? 10,
      fields: "files(id,name,mimeType,webViewLink,modifiedTime)",
    })
  )
  return {
    files: (files.files ?? []).map((file) => ({
      id: file.id ?? "",
      name: file.name ?? "",
      mimeType: file.mimeType ?? "",
      url: file.webViewLink ?? "",
      modifiedTime: file.modifiedTime ?? "",
    })),
  }
}

export async function readDoc(userId: string, args: { fileId: string }) {
  const { drive } = await googleClients(userId)
  const file = await call(() =>
    drive.files.export({ fileId: args.fileId, mimeType: "text/plain" })
  )
  return {
    id: args.fileId,
    content: String(file ?? "").slice(0, MAX_EMAIL_BODY),
  }
}
