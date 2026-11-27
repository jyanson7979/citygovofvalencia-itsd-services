import { UsersPanel } from '@/features/ticket/accounts/components/UsersPanel'
import { useStaffUser } from '@/features/ticket/accounts/hooks/useStaffAuth'

export function AccountsPage() {
  const user = useStaffUser()
  if (user.role !== 'general_admin') {
    return (
      <>
        <h1>Accounts</h1>
        <p className="sub">Only the General Administrator can manage staff accounts.</p>
      </>
    )
  }
  return (
    <>
      <h1>Accounts</h1>
      <p className="sub">Create and manage ticketing staff accounts.</p>
      <UsersPanel me={user} />
    </>
  )
}
