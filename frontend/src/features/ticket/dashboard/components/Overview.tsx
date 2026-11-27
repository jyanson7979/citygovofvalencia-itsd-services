import { serviceTicketsApi } from '@/features/ticket/service-req/services/serviceRequest.service'
import { borrowAdminApi } from '@/features/ticket/borrow-slip/services/borrowSlip.service'
import { useAutoRefresh } from '@/features/ticket/shared/hooks/useAutoRefresh'
import { LogoLoader } from '@/features/ticket/shared/components/LogoLoader'
import { useEffect, useState } from 'react'
import { BR_STATUS_LABELS, SR_STATUS_LABELS } from '@/features/ticket/shared/types/Tickets'
import type { BorrowRequestRow, ServiceTicket, StaffUser } from '@/features/ticket/shared/types/Tickets'
import { Icon } from '@/features/ticket/shared/components/Icon'
import type { IconName } from '@/features/ticket/shared/components/Icon'

type Target = 'tickets' | 'borrow'
interface Stat {
  label: string
  value: number
  target: Target
  icon: IconName
  hint?: string
}
interface Attn {
  key: string
  tag: string
  title: string
  sub: string
  when: string
  target: Target
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })

/** Monthly counts for the last 9 months (current month included). */
function monthly(dates: string[]) {
  const now = new Date()
  const slots = Array.from({ length: 9 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (8 - i), 1)
    return { key: d.getFullYear() * 12 + d.getMonth(), label: MONTHS[d.getMonth()]!, count: 0 }
  })
  for (const iso of dates) {
    const d = new Date(iso)
    const slot = slots.find((s) => s.key === d.getFullYear() * 12 + d.getMonth())
    if (slot) slot.count += 1
  }
  return slots
}

function VolumeChart({ series }: { series: { name: string; color: string; fill: boolean; points: { label: string; count: number }[] }[] }) {
  const W = 640, H = 240, L = 34, R = 14, T = 12, B = 28
  const peak = Math.max(0, ...series.flatMap((s) => s.points.map((p) => p.count)))
  const max = Math.max(4, Math.ceil(peak / 4) * 4)
  const n = series[0]!.points.length
  const x = (i: number) => L + (i * (W - L - R)) / (n - 1)
  const y = (v: number) => T + (H - T - B) * (1 - v / max)
  const ticks = [0, 1, 2, 3, 4].map((k) => (max / 4) * k)
  return (
    <>
      <svg className="chart-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Monthly request volume">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid-line" />
            <text x={L - 8} y={y(t) + 4} textAnchor="end">{t}</text>
          </g>
        ))}
        {series[0]!.points.map((p, i) => (
          <text key={p.label + i} x={x(i)} y={H - 8} textAnchor="middle">{p.label}</text>
        ))}
        {series.map((s) => {
          const line = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.count).toFixed(1)}`).join(' ')
          const area = `${line} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`
          return (
            <g key={s.name}>
              {s.fill && <path d={area} fill={s.color} opacity="0.1" />}
              <path d={line} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              {s.points.map((p, i) => p.count > 0 && <circle key={i} cx={x(i)} cy={y(p.count)} r="3" fill={s.color} />)}
            </g>
          )
        })}
      </svg>
      {series.length > 1 && (
        <div className="chart-legend">
          {series.map((s) => (
            <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>
          ))}
        </div>
      )}
    </>
  )
}

/** Counts from the same lists the panels use. Read-only. */
export function Overview({ user, onGo }: { user: StaffUser; onGo: (t: Target) => void }) {
  const [tickets, setTickets] = useState<ServiceTicket[] | null>(null)
  const [borrow, setBorrow] = useState<BorrowRequestRow[]>([])
  const isAdmin = user.role === 'general_admin'

  useEffect(() => {
    serviceTicketsApi.tickets().then(setTickets).catch(() => setTickets([]))
    if (isAdmin) borrowAdminApi.borrowRequests().then(setBorrow).catch(() => undefined)
  }, [isAdmin])

  // Keep the cards, chart and "Needs attention" list current.
  useAutoRefresh(async () => {
    try {
      setTickets(await serviceTicketsApi.tickets())
      if (isAdmin) setBorrow(await borrowAdminApi.borrowRequests())
    } catch {
      /* keep what is shown */
    }
  })

  if (tickets === null) return <LogoLoader compact size={72} />

  const sr = (...s: string[]) => tickets.filter((t) => s.includes(t.status)).length
  const br = (...s: string[]) => borrow.filter((r) => s.includes(r.status)).length

  const stats: Stat[] =
    user.role === 'general_admin'
      ? [
          { label: 'Service requests to review', value: sr('pending'), target: 'tickets', icon: 'inbox', hint: 'Pending' },
          { label: 'Being worked on', value: sr('assigned', 'in_progress'), target: 'tickets', icon: 'wrench', hint: 'Assigned or in progress' },
          { label: 'Done, waiting for the client', value: sr('completed'), target: 'tickets', icon: 'check' },
          { label: 'Borrow requests to review', value: br('pending'), target: 'borrow', icon: 'inbox', hint: 'Pending' },
          { label: 'Slips ready to release', value: br('slip_submitted'), target: 'borrow', icon: 'send' },
          { label: 'Items currently borrowed', value: br('released'), target: 'borrow', icon: 'box' },
          { label: 'Waiting for your signature', value: br('client_signed'), target: 'borrow', icon: 'pen' },
          { label: 'Items returned (to sign)', value: br('returned'), target: 'borrow', icon: 'undo' },
        ]
      : user.role === 'section_supervisor'
        ? [
            { label: 'Waiting for assignment', value: sr('accepted'), target: 'tickets', icon: 'clock', hint: 'Accepted' },
            { label: 'Assigned or in progress', value: sr('assigned', 'in_progress'), target: 'tickets', icon: 'wrench' },
            { label: 'Completed', value: sr('completed', 'received'), target: 'tickets', icon: 'check' },
          ]
        : [
            { label: 'Assigned to you', value: sr('assigned'), target: 'tickets', icon: 'inbox' },
            { label: 'In progress', value: sr('in_progress'), target: 'tickets', icon: 'wrench' },
            { label: 'Completed', value: sr('completed', 'received'), target: 'tickets', icon: 'check' },
          ]

  // Items waiting for this person's action.
  const watch = user.role === 'general_admin' ? ['pending'] : user.role === 'section_supervisor' ? ['accepted'] : ['assigned']
  const brWatch = ['pending', 'slip_submitted', 'client_signed', 'returned']
  const attn: (Attn & { at: number })[] = [
    ...tickets.filter((t) => watch.includes(t.status)).map((t) => ({
      key: `s${t.id}`,
      tag: SR_STATUS_LABELS[t.status] ?? t.status,
      title: `${t.ticketNo} · ${t.name ?? 'Client'}`,
      sub: `Service request${t.office ? ` · ${t.office}` : ''}`,
      when: fmtDate(t.createdAt),
      target: 'tickets' as Target,
      at: new Date(t.createdAt).getTime(),
    })),
    ...(isAdmin
      ? borrow.filter((r) => brWatch.includes(r.status)).map((r) => ({
          key: `b${r.id}`,
          tag: BR_STATUS_LABELS[r.status] ?? r.status,
          title: `${r.refNo} · ${r.name}`,
          sub: `Borrow request · ${r.office}`,
          when: fmtDate(r.createdAt),
          target: 'borrow' as Target,
          at: new Date(r.createdAt).getTime(),
        }))
      : []),
  ].sort((a, b) => b.at - a.at)

  const series = [
    { name: 'Service requests', color: '#1F4F86', fill: true, points: monthly(tickets.map((t) => t.createdAt)) },
    ...(isAdmin ? [{ name: 'Borrow requests', color: '#E0A800', fill: false, points: monthly(borrow.map((r) => r.createdAt)) }] : []),
  ]

  return (
    <>
      <div className="stat-grid">
        {stats.map((s) => (
          <button key={s.label} type="button" className="stat-card" onClick={() => onGo(s.target)}>
            <div className="sc-top">
              <span className="sc-label">{s.label}</span>
              <span className="sc-icon"><Icon name={s.icon} size={18} /></span>
            </div>
            <strong>{s.value}</strong>
            {s.hint && <small>{s.hint}</small>}
          </button>
        ))}
      </div>

      <div className="ov-grid">
        <section className="panel-card">
          <h2>Request volume</h2>
          <p className="pc-sub">Monthly count for the last 9 months.</p>
          <VolumeChart series={series} />
        </section>

        <section className="panel-card">
          <h2>
            Needs attention
            {attn.length > 0 && <span className="new-badge">{attn.length} new</span>}
          </h2>
          <p className="pc-sub">Requests waiting for your action.</p>
          {attn.length === 0 ? (
            <p className="attn-empty">You are all caught up.</p>
          ) : (
            <ul className="attn-list">
              {attn.slice(0, 6).map((a) => (
                <li key={a.key}>
                  <button type="button" className="attn-item" onClick={() => onGo(a.target)}>
                    <span className="attn-tag">{a.tag}</span>
                    <span className="attn-main">
                      <b>{a.title}</b>
                      <small>{a.sub}</small>
                    </span>
                    <span className="attn-date">{a.when}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
