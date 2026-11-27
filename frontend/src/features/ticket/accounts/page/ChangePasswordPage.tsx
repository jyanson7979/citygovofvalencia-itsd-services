import { useNavigate } from 'react-router-dom'
import { ChangePasswordForm } from '@/features/ticket/accounts/components/ChangePasswordForm'
import { useStaffAuth } from '@/features/ticket/accounts/hooks/useStaffAuth'
import { TICKET_ROUTES } from '@/features/ticket/routes'

export function ChangePasswordPage() {
  const { user, setUser } = useStaffAuth()
  const navigate = useNavigate()
  if (!user) return null
  return (
    <>
      <h1>Change Password</h1>
      <p className="sub">Use at least 8 characters.</p>
      <ChangePasswordForm
        onDone={() => {
          setUser({ ...user, mustChangePassword: false })
          navigate(TICKET_ROUTES.dashboard)
        }}
      />
    </>
  )
}
