import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

// The refresh token of Google is encrypted with AES-256-GCM: the key stays
// in the environment of the server, the token never reaches the database in
// clear and never leaves it.
const ALGORITHM = "aes-256-gcm"

function key() {
  const secret = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY
  if (!secret) {
    throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY is not set")
  }
  const bytes = Buffer.from(secret, "base64")
  if (bytes.length !== 32) {
    throw new Error(
      "GOOGLE_TOKEN_ENCRYPTION_KEY must be 32 bytes, base64 encoded (openssl rand -base64 32)"
    )
  }
  return bytes
}

// The payload keeps the initialisation vector and the tag: the three parts
// are joined, the token is never printed.
export function encryptSecret(value: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv(ALGORITHM, key(), iv)
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ])
  return [iv, cipher.getAuthTag(), encrypted]
    .map((part) => part.toString("base64url"))
    .join(".")
}

export function decryptSecret(payload: string) {
  const parts = payload.split(".").map((part) => Buffer.from(part, "base64url"))
  const [iv, tag, encrypted] = parts
  if (!iv || !tag || !encrypted) {
    throw new Error("the encrypted token is malformed")
  }
  const decipher = createDecipheriv(ALGORITHM, key(), iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString(
    "utf8"
  )
}
