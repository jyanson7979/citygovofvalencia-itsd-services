/** All ticketing URLs live under /ticketing inside the single CityDocs DMS site. */
export const TICKET_ROUTES = {
  // Staff pages (inside the DMS layout)
  dashboard: '/ticketing/dashboard',
  serviceRequests: '/ticketing/service-requests',
  borrowRequests: '/ticketing/borrow-requests',
  accounts: '/ticketing/accounts',
  password: '/ticketing/change-password',
  // Public pages for requesters (no login)
  serviceRequestForm: '/ticketing/forms/service-request',
  borrowSlipForm: '/ticketing/forms/borrow-slip',
  track: '/ticketing/track',
} as const

export const trackPath = (ref: string) => `${TICKET_ROUTES.track}/${encodeURIComponent(ref)}`
