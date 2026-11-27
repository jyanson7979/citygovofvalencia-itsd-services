import type { Section, StaffUser } from '@/features/ticket/shared/types/Tickets'
import { ApiError, request } from '@/features/ticket/shared/lib/http'

const KEY = 'itsd-admin-token'

/** The ticketing staff login lives in sessionStorage, so it ends when the browser tab is closed.
 *  It is separate from the document-tracker login. */
export const adminSession = {
  get(): string | null {
    try {
      return window.sessionStorage.getItem(KEY)
    } catch {
      return null
    }
  },
  set(token: string): void {
    try {
      window.sessionStorage.setItem(KEY, token)
    } catch {
      /* ignore */
    }
  },
  clear(): void {
    try {
      window.sessionStorage.removeItem(KEY)
    } catch {
      /* ignore */
    }
  },
}

export const SESSION_EXPIRED = 'ticket-staff-session-expired'

/** Request with the staff token. A 401 clears the session and tells the app to show the login again. */
export async function authed<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await request<T>(path, { ...init, headers: { Authorization: `Bearer ${adminSession.get() ?? ''}` } })
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      adminSession.clear()
      window.dispatchEvent(new Event(SESSION_EXPIRED))
    }
    throw e
  }
}

export const send = <T>(method: string, path: string, body?: unknown) =>
  authed<T>(path, { method, body: JSON.stringify(body ?? {}) })

export const staffApi = {
  async login(username: string, password: string): Promise<StaffUser> {
    const res = await request<{ data: { token: string; user: StaffUser } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    })
    adminSession.set(res.data.token)
    return res.data.user
  },
  async me(): Promise<StaffUser> {
    return (await authed<{ data: StaffUser }>('/api/auth/me')).data
  },
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await send('POST', '/api/auth/change-password', { currentPassword, newPassword })
  },
  async sections(): Promise<Section[]> {
    return (await authed<{ data: Section[] }>('/api/admin/sections')).data
  },
  async technicians(): Promise<StaffUser[]> {
    return (await authed<{ data: StaffUser[] }>('/api/admin/technicians')).data
  },
  async users(): Promise<StaffUser[]> {
    return (await authed<{ data: StaffUser[] }>('/api/admin/users')).data
  },
  async createUser(body: { username: string; fullName: string; role: string; sectionId: string | null; password: string }): Promise<void> {
    await send('POST', '/api/admin/users', body)
  },
  async updateUser(id: string, body: { isActive?: boolean; password?: string }): Promise<void> {
    await send('PATCH', `/api/admin/users/${id}`, body)
  },
}
