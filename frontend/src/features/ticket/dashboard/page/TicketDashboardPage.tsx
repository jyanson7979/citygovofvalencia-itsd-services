import { useNavigate } from 'react-router-dom'
import { Overview } from '@/features/ticket/dashboard/components/Overview'
import { useStaffUser } from '@/features/ticket/accounts/hooks/useStaffAuth'
import { TICKET_ROUTES } from '@/features/ticket/routes'

export function TicketDashboardPage() {
  const user = useStaffUser()
  const navigate = useNavigate()
  return (
    <>
      <h1>Ticketing Overview</h1>
      <p className="sub">Welcome, {user.fullName}. Here is what needs attention.</p>
      <Overview
        user={user}
        onGo={(t) => navigate(t === 'borrow' ? TICKET_ROUTES.borrowRequests : TICKET_ROUTES.serviceRequests)}
      />
    </>
  )
}
