import { BorrowRequestsPanel } from '@/features/ticket/borrow-slip/components/BorrowRequestsPanel'
import { useStaffUser } from '@/features/ticket/accounts/hooks/useStaffAuth'

export function BorrowRequestsPage() {
  const user = useStaffUser()
  if (user.role !== 'general_admin') {
    return (
      <>
        <h1>Borrow Slips</h1>
        <p className="sub">Only the General Administrator handles Borrow Slips.</p>
      </>
    )
  }
  return (
    <>
      <h1>Borrow Slips</h1>
      <p className="sub">Review request letters, release items and sign as the receiver.</p>
      <BorrowRequestsPanel />
    </>
  )
}
