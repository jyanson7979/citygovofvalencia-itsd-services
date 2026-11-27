import {
  ClipboardList,
  FilePlus2,
  KeyRound,
  LayoutDashboard,
  PackageOpen,
  PackagePlus,
  ScanSearch,
  Ticket,
  Users,
} from 'lucide-react'
import type { Role } from '@/features/ticket/shared/types/Tickets'
import { TICKET_ROUTES } from '@/features/ticket/routes'

export type TicketSection = 'overview' | 'operations' | 'forms' | 'admin' | 'personal'

export interface TicketNavItem {
  id: string
  label: string
  to: string
  icon: string
  section: TicketSection
  /** Staff roles that see this item. Everyone (also before the login) when omitted. */
  roles?: Role[]
}

const items = (role: Role | null): TicketNavItem[] => [
  { id: 'dashboard', label: 'Dashboard', to: TICKET_ROUTES.dashboard, icon: 'LayoutDashboard', section: 'overview' },
  {
    id: 'service-requests',
    label: role === 'it_technician' ? 'My Jobs' : 'Service Requests',
    to: TICKET_ROUTES.serviceRequests,
    icon: 'ClipboardList',
    section: 'operations',
  },
  { id: 'borrow-requests', label: 'Borrow Slips', to: TICKET_ROUTES.borrowRequests, icon: 'PackageOpen', section: 'operations', roles: ['general_admin'] },
  { id: 'service-request-form', label: 'Service Request Form', to: TICKET_ROUTES.serviceRequestForm, icon: 'FilePlus2', section: 'forms' },
  { id: 'borrow-slip-form', label: 'Borrow Slip Form', to: TICKET_ROUTES.borrowSlipForm, icon: 'PackagePlus', section: 'forms' },
  { id: 'track', label: 'Track Request', to: TICKET_ROUTES.track, icon: 'ScanSearch', section: 'forms' },
  { id: 'accounts', label: 'Accounts', to: TICKET_ROUTES.accounts, icon: 'Users', section: 'admin', roles: ['general_admin'] },
  { id: 'password', label: 'Change Password', to: TICKET_ROUTES.password, icon: 'KeyRound', section: 'personal', roles: ['general_admin', 'section_supervisor', 'it_technician'] },
]

/** Sidebar entries for the Ticketing system. `role` is the ticketing staff role (null before the staff login). */
export function getTicketNavigation(role: Role | null): TicketNavItem[] {
  return items(role).filter((i) => !i.roles || (role !== null && i.roles.includes(role)) || (role === null && i.id !== 'password'))
}

export const ticketSections: Array<{ key: TicketSection; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'operations', label: 'Operations' },
  { key: 'forms', label: 'Public Forms' },
  { key: 'admin', label: 'Administration' },
  { key: 'personal', label: 'Personal' },
]

export const ticketIconMap = {
  LayoutDashboard,
  ClipboardList,
  PackageOpen,
  FilePlus2,
  PackagePlus,
  ScanSearch,
  Users,
  KeyRound,
  Ticket,
} as const
