import { ServiceTicketsPanel } from '@/features/ticket/service-req/components/ServiceTicketsPanel'
import { useStaffUser } from '@/features/ticket/accounts/hooks/useStaffAuth'

export function ServiceRequestsPage() {
  const user = useStaffUser()
  const tech = user.role === 'it_technician'
  return (
    <>
      <h1>{tech ? 'My Jobs' : 'Service Requests'}</h1>
      <p className="sub">
        {tech
          ? 'Tickets assigned to you. Start the work, then complete it with your remarks.'
          : 'Review, assign and follow up ICT service requests.'}
      </p>
      <ServiceTicketsPanel user={user} />
    </>
  )
}
