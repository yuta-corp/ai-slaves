// The sign-up is open to everybody, but the access to the platform is
// reserved to the members of the company: an administrator grants the role.
export const USER_ROLES = ["PENDING", "EMPLOYEE", "ADMIN"] as const

export type UserRole = (typeof USER_ROLES)[number]

export function isUserRole(value: unknown): value is UserRole {
  return USER_ROLES.includes(value as UserRole)
}

// Only the employees and the administrators reach the chat.
export function canChat(role: unknown): boolean {
  return role === "EMPLOYEE" || role === "ADMIN"
}
