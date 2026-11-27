import type { RequestForm } from '@/features/ticket/service-req/types/RequestForm'
import type { ServiceTicket } from '@/features/ticket/shared/types/Tickets'
import { request, toPayload } from '@/features/ticket/shared/lib/http'
import { authed, send } from '@/features/ticket/accounts/services/staff.service'

/** Public: the requester submits the Service Request Form. */
export const serviceRequestApi = {
  /** Returns the ticket number the requester uses on the Track page. */
  async submitRequest(form: RequestForm): Promise<string> {
    const res = await request<{ data: { ticketNo: string } }>('/api/service-requests', { method: 'POST', body: JSON.stringify(toPayload(form)) })
    return res.data.ticketNo
  },
}

/** Staff: review, assign, work and complete tickets. */
export const serviceTicketsApi = {
  async tickets(): Promise<ServiceTicket[]> {
    return (await authed<{ data: ServiceTicket[] }>('/api/admin/service-requests')).data
  },
  async ticketAction(id: string, action: string, body?: unknown): Promise<ServiceTicket> {
    return (await send<{ data: ServiceTicket }>('POST', `/api/admin/service-requests/${id}/${action}`, body)).data
  },
}
