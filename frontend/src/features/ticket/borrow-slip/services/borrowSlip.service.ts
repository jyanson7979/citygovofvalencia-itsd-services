import type { BorrowSlip } from '@/features/ticket/borrow-slip/types/BorrowSlip'
import type { BorrowRequestRow } from '@/features/ticket/shared/types/Tickets'
import { request, toPayload } from '@/features/ticket/shared/lib/http'
import { authed, send } from '@/features/ticket/accounts/services/staff.service'

/** Public: the client's request letter (step 1) and the filled-out Borrow Slip (step 2). */
export const borrowSlipApi = {
  async submitBorrowSlip(slip: BorrowSlip): Promise<void> {
    await request('/api/borrow-slips', { method: 'POST', body: JSON.stringify(toPayload(slip)) })
  },
  /** Request letter (step 1 of the Borrow Slip process). Returns the reference number. */
  async submitBorrowRequest(letter: Record<string, string>): Promise<string> {
    const res = await request<{ data: { refNo: string } }>('/api/borrow-requests', { method: 'POST', body: JSON.stringify(toPayload(letter)) })
    return res.data.refNo
  },
}

/** Staff (General Administrator): review, release, return and sign. */
export const borrowAdminApi = {
  async borrowRequests(): Promise<BorrowRequestRow[]> {
    return (await authed<{ data: BorrowRequestRow[] }>('/api/admin/borrow-requests')).data
  },
  async borrowAction(id: string, action: string, body?: unknown): Promise<BorrowRequestRow> {
    return (await send<{ data: BorrowRequestRow }>('POST', `/api/admin/borrow-requests/${id}/${action}`, body)).data
  },
}
