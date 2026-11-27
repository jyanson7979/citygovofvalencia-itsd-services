const toCamel = (s: string) => s.replace(/_([a-z])/g, (_: string, c: string) => c.toUpperCase())

/** snake_case DB rows -> camelCase API objects (deep). */
export function camelize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelize)
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [toCamel(k), camelize(v)]))
  }
  return value
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

/** Trimmed string from an unknown body field ('' when missing or not text). */
export const text = (v: unknown, max = 5000): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v)
