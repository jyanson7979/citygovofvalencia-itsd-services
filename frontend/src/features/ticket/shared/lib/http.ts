// Empty in development (Vite proxies /ticket-api to the ticketing API). Set the full URL in production.
export const TICKET_API_BASE =
  (import.meta.env.VITE_TICKET_API_URL as string | undefined)?.replace(/\/$/, '') || '/ticket-api'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Calls the ticketing API (ticket-api). The document-tracker API is never used from here. */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${TICKET_API_BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(body?.message ?? `Request failed (${res.status})`, res.status)
  return body as T
}

/** Form -> API payload: empty strings are left out so the server stores NULL. */
export function toPayload(form: object): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(form)) {
    if (typeof value === 'string') {
      const v = value.trim()
      if (v !== '') out[key] = v
    } else {
      out[key] = value
    }
  }
  return out
}
