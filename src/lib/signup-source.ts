export const SOURCE_COOKIE = "kx_source"
export const SOURCE_COOKIE_MAX_AGE = 60 * 60 * 24 * 30
export const HEARD_FROM_OPTIONS = ["Reddit", "Facebook", "TikTok/Instagram", "Newsletter", "Friend", "Other"] as const

// Parent marketing pages only: never add a child-facing path here.
export const SOURCE_PATHS = new Set(["/", "/pricing", "/faq", "/signup", "/privacy", "/terms"])

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const
const MAX_LENGTH = 100

export type SignupSource = Partial<Record<`signup_${(typeof UTM_KEYS)[number]}`, string>>

export function sourceCookieValue(params: URLSearchParams): string | null {
  const kept = new URLSearchParams()
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim().slice(0, MAX_LENGTH)
    if (value) kept.set(key, value)
  }
  return kept.size > 0 ? kept.toString() : null
}

export function parseSourceCookie(value: string | undefined): SignupSource {
  const params = new URLSearchParams(value ?? "")
  const source: SignupSource = {}
  for (const key of UTM_KEYS) {
    const entry = params.get(key)?.slice(0, MAX_LENGTH)
    if (entry) source[`signup_${key}`] = entry
  }
  return source
}

export function readHeardFrom(value: unknown): string | null {
  return HEARD_FROM_OPTIONS.find((option) => option === value) ?? null
}
