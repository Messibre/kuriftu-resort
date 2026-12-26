export const MIN_PASSWORD = 10
/** The login service cannot use more than 72 bytes. */
const MAX_BYTES = 72

export function passwordProblem(password: string): string | null {
  if ([...password].length < MIN_PASSWORD) return `Use ${MIN_PASSWORD} characters or more.`
  if (new TextEncoder().encode(password).length > MAX_BYTES) return 'This password is too long. Use 72 characters or fewer.'
  if (new Set(password).size < 4) return 'Use more different characters.'
  return null
}
