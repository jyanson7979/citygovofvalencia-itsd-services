import { useState } from 'react'
import { useAction } from '@/features/ticket/shared/hooks/useAction'

interface Props {
  label: string
  placeholder: string
  onReject: (reason: string) => Promise<void>
}

/** "Reject" button that asks for the reason first. */
export function RejectBox({ label, placeholder, onReject }: Props) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const { busy, error, run } = useAction()

  if (!open) {
    return (
      <button type="button" className="btn danger" onClick={() => setOpen(true)}>
        {label}
      </button>
    )
  }
  return (
    <div className="inline-form">
      <input type="text" value={reason} placeholder={placeholder} onChange={(e) => setReason(e.target.value)} aria-label="Reason" />
      <button type="button" className="btn danger" disabled={busy || !reason.trim()} onClick={() => run(() => onReject(reason.trim()))}>
        {busy ? 'Saving…' : 'Confirm'}
      </button>
      <button type="button" className="btn secondary" onClick={() => setOpen(false)}>
        Cancel
      </button>
      {error && <span className="submit-err" role="alert">{error}</span>}
    </div>
  )
}
