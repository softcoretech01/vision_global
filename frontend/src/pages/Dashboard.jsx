import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/index.js'
import { StatusBadge, SegBadge, DateFilter, money, fmtDate } from '../components/ui.jsx'

const PAGE_SIZE = 20

const QT_BADGE = {
  sent: ['Awaiting', 'b-muted'],
  interested: ['Interested', 'b-ok'],
  photos_requested: ['Photos Req', 'b-pend'],
  photos_sent: ['Photos Sent', 'b-sent'],
  not_interested: ['Not Int.', 'b-reject'],
}

const VIEW_TITLES = {
  enquiries: ['Recent Enquiries', '/buyer-enquiry'],
  proposals: ['Supplier Proposals', '/supplier-proposal'],
  hot: ['Hot Deals', '/buyer-enquiry'],
  warm: ['Warm Deals', '/buyer-enquiry'],
  quotations: ['Buyer Quotations', '/buyer-quotation'],
  channels: ['Enquiries by Channel', '/buyer-enquiry'],
}

export default function Dashboard() {
  const [d, setD] = useState(null)
  const [activeView, setActiveView] = useState('enquiries')
  const [list, setList] = useState({ rows: [], total: 0 })
  const [loadingList, setLoadingList] = useState(true)
  const [q, setQ] = useState('')
  const [channel, setChannel] = useState('')
  const [range, setRange] = useState(null)
  const [page, setPage] = useState(1)

  const loadDash = () => {
    api.dashboard().then(setD).catch(() => setD({
      enquiries: 0, proposals: 0, quotations: 0,
      byChannel: { whatsapp: 0, email: 0 },
      dealPriority: { hot: 0, warm: 0 },
      pipeline: [], actionQueue: [], recent: [],
    }))
  }

  useEffect(() => { loadDash() }, [])

  useEffect(() => {
    setLoadingList(true)
    const common = { q, page, pageSize: PAGE_SIZE, from: range?.fromDate, to: range?.toDate }
    let req
    if (activeView === 'proposals') {
      req = api.proposals({ ...common, state: 'active' })
    } else if (activeView === 'quotations') {
      req = api.quotations({ ...common, tab: 'all' })
    } else {
      req = api.enquiries({ ...common, channel })
    }
    req
      .then((res) => {
        let rows = res?.rows || []
        let total = res?.total ?? rows.length
        if (activeView === 'hot') {
          rows = rows.filter((e) => ['hot', 'very_hot'].includes((e.segment || '').toLowerCase()))
          total = rows.length
        } else if (activeView === 'warm') {
          rows = rows.filter((e) => ['cold', 'warm'].includes((e.segment || '').toLowerCase()))
          total = rows.length
        }
        setList({ rows, total })
        setLoadingList(false)
      })
      .catch(() => { setList({ rows: [], total: 0 }); setLoadingList(false) })
  }, [activeView, channel, q, range, page])

  if (!d) return <div className="empty"><div className="big">⏳</div>Loading…</div>

  const waTotal = d.byChannel?.whatsapp || 0
  const emTotal = d.byChannel?.email || 0
  const hotCount = d.dealPriority?.hot || 0
  const warmCount = d.dealPriority?.warm || 0
  const pages = Math.max(1, Math.ceil((list.total || 0) / PAGE_SIZE))

  const kpis = [
    { key: 'enquiries', title: 'Buyer Enquiries', sub: 'total captured', val: d.enquiries || 0, color: '#0f2958' },
    { key: 'proposals', title: 'Proposals', sub: 'per-machine quotes', val: d.proposals || 0, color: '#0d9488' },
    { key: 'hot', title: 'Hot Deals', sub: 'hot & very hot', val: hotCount, color: '#dc2626' },
    { key: 'warm', title: 'Warm Deals', sub: 'cold / warm', val: warmCount, color: '#d97706' },
    { key: 'quotations', title: 'Quotations', sub: 'sent to buyers', val: d.quotations || 0, color: '#16a34a' },
    { key: 'channels', title: 'Enquiry Channels', sub: `WA ${waTotal} · Email ${emTotal}`, val: waTotal + emTotal, color: '#0284c7' },
  ]

  const selectView = (key) => {
    setActiveView(key)
    setPage(1)
  }

  const [panelTitle, panelLink] = VIEW_TITLES[activeView] || VIEW_TITLES.enquiries

  return (
    <div className="stack">
      {/* Compact single-bar filter row */}
      <div className="dash-filter-card">
        <span className="dash-filter-tag">▽ Filter:</span>
        <input
          className="search-input"
          style={{ minWidth: 210, padding: '5px 10px', fontSize: 12.5 }}
          placeholder="Search buyer, machine, ref…"
          value={q}
          onChange={(e) => { setPage(1); setQ(e.target.value) }}
        />
        <DateFilter
          onFilter={(r) => { setPage(1); setRange(r) }}
          onReset={() => { setPage(1); setRange(null) }}
        />
        <select
          className="filter-select"
          style={{ padding: '5px 8px', fontSize: 12.5 }}
          value={channel}
          onChange={(e) => { setPage(1); setChannel(e.target.value) }}
        >
          <option value="">All Channels</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="email">Email</option>
        </select>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          <button className="btn btn-outline btn-sm" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => { loadDash(); setPage(1) }}>↻ Refresh</button>
          <Link to="/buyer-enquiry" className="btn btn-primary btn-sm" style={{ padding: '5px 10px', fontSize: 12 }}>Enquiries</Link>
        </div>
      </div>

      {/* Ultra-compact 6-box single-line KPI strip — clicking filters list in place (no redirect) */}
      <div className="dash-kpi-row">
        {kpis.map((k) => {
          const isActive = activeView === k.key
          return (
            <button
              key={k.key}
              type="button"
              onClick={() => selectView(k.key)}
              className="dash-kpi"
              style={{
                borderTopColor: k.color,
                cursor: 'pointer',
                textAlign: 'left',
                fontFamily: 'inherit',
                boxShadow: isActive ? `0 0 0 2px ${k.color}` : undefined,
                background: isActive ? '#f5fbfe' : undefined,
              }}
            >
              <div className="dash-kpi-left">
                <div className="dash-kpi-title">{k.title}</div>
                <div className="dash-kpi-sub">{k.sub}</div>
              </div>
              <div className="dash-kpi-val" style={{ color: k.color }}>{k.val}</div>
            </button>
          )
        })}
      </div>

      {/* Compact Pipeline Pills Strip */}
      {d.pipeline?.length > 0 && (
        <div className="dash-pipeline-card">
          <div className="dash-sec-head">
            <span className="dash-sec-title">📊 Enquiry &amp; Quotation Pipeline</span>
            <Link to="/buyer-quotation" className="dash-sec-link">Open Quotations →</Link>
          </div>
          <div className="dash-pipe-pills">
            {d.pipeline.map((p) => (
              <Link key={p.key} to={p.to} className="dash-pill">
                <span>{p.label}</span>
                <strong style={{ color: p.color }}>{p.count}</strong>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Two-column bottom split: Dynamic List Table (left) + Action Queue (right) */}
      <div className="dash-split">
        <div className="card">
          <div className="card-head">
            <h3>{panelTitle}</h3>
            <Link to={panelLink} className="dash-sec-link">View all →</Link>
          </div>
          <div className="table-wrap">
            {activeView === 'proposals' ? (
              <table>
                <thead>
                  <tr>
                    <th className="col-sno">S.No</th>
                    <th>Date</th>
                    <th>Supplier</th>
                    <th>Machine</th>
                    <th>Through</th>
                    <th style={{ textAlign: 'right' }}>Price</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((r, i) => (
                    <tr key={r.id}>
                      <td className="t-sub col-sno">{(page - 1) * PAGE_SIZE + i + 1}</td>
                      <td className="t-sub">{fmtDate(r.received_at || r.created_at)}</td>
                      <td className="t-main">{r.supplier_name || '—'}</td>
                      <td>{r.machine || '—'}</td>
                      <td><span className="badge b-chan" style={{ fontSize: 11, padding: '2px 8px' }}>{r.source_channel || '—'}</span></td>
                      <td className="money" style={{ textAlign: 'right' }}>{money(r.price)}</td>
                      <td><span className="badge b-ok" style={{ fontSize: 11, padding: '2px 8px' }}>{r.state || 'active'}</span></td>
                    </tr>
                  ))}
                  {!loadingList && !list.rows.length && (
                    <tr><td colSpan="7" className="muted" style={{ textAlign: 'center', padding: 24 }}>No proposals found.</td></tr>
                  )}
                </tbody>
              </table>
            ) : activeView === 'quotations' ? (
              <table>
                <thead>
                  <tr>
                    <th className="col-sno">S.No</th>
                    <th>Date</th>
                    <th>Buyer</th>
                    <th>Machine</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((r, i) => {
                    const [stLabel, stCls] = r.support_open
                      ? ['Need Support', 'b-reject']
                      : (QT_BADGE[r.buyer_status] || QT_BADGE.sent)
                    return (
                      <tr key={r.id}>
                        <td className="t-sub col-sno">{(page - 1) * PAGE_SIZE + i + 1}</td>
                        <td className="t-sub">{fmtDate(r.sent_at)}</td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{r.buyer_name || '—'}</div>
                          <div className="t-sub" style={{ fontSize: 11 }}>{r.buyer_company || '—'}</div>
                        </td>
                        <td>{r.machine || '—'}</td>
                        <td className="money" style={{ textAlign: 'right' }}>{money(r.amount)}</td>
                        <td><span className={`badge ${stCls}`} style={{ fontSize: 11, padding: '2px 8px' }}>{stLabel}</span></td>
                      </tr>
                    )
                  })}
                  {!loadingList && !list.rows.length && (
                    <tr><td colSpan="6" className="muted" style={{ textAlign: 'center', padding: 24 }}>No quotations found.</td></tr>
                  )}
                </tbody>
              </table>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th className="col-sno">S.No</th>
                    <th>Ref</th>
                    <th>Buyer</th>
                    <th>Machine</th>
                    <th>Channel</th>
                    <th>Segment</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((e, i) => (
                    <tr key={e.id}>
                      <td className="t-sub col-sno">{(page - 1) * PAGE_SIZE + i + 1}</td>
                      <td className="t-main" style={{ color: 'var(--brand-700)', fontSize: 12.5 }}>{e.ref}</td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{e.buyer_name || '—'}</div>
                        <div className="t-sub" style={{ fontSize: 11 }}>{e.buyer_company || '—'} · {fmtDate(e.received_at)}</div>
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        {e.model || e.machine || '—'}
                        <span className="t-sub" style={{ marginLeft: 4 }}>×{e.quantity || 1}</span>
                      </td>
                      <td><span className="badge b-chan" style={{ fontSize: 11, padding: '2px 8px' }}>{e.channel}</span></td>
                      <td>{e.segment ? <SegBadge seg={e.segment} /> : '—'}</td>
                      <td><StatusBadge status={e.status} /></td>
                    </tr>
                  ))}
                  {!loadingList && !list.rows.length && (
                    <tr>
                      <td colSpan="7" className="muted" style={{ textAlign: 'center', padding: 24 }}>
                        No enquiries found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
          <div className="pager">
            <span className="t-sub">Page {page} of {pages}</span>
            <div className="toolbar">
              <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(1)}>« First</button>
              <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>‹ Prev</button>
              <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next ›</button>
              <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => setPage(pages)}>Last »</button>
            </div>
          </div>
        </div>

        {/* Right panel: Need Support & Recent Buyer Responses */}
        <div className="card">
          <div className="card-head">
            <h3>Quotations &amp; Support</h3>
            <Link to="/buyer-quotation?tab=support" className="dash-sec-link">Review →</Link>
          </div>
          <div className="dash-queue">
            {(d.actionQueue || []).map((qItem) => {
              const [stLabel, stCls] = qItem.support_open
                ? ['Need Support', 'b-reject']
                : (QT_BADGE[qItem.buyer_status] || QT_BADGE.sent)
              return (
                <Link
                  key={qItem.id}
                  to={qItem.support_open ? '/buyer-quotation?tab=support' : '/buyer-quotation'}
                  className="dash-queue-item"
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="dash-queue-title">{qItem.ref} — {qItem.buyer_name}</div>
                    <div className="dash-queue-sub">{qItem.machine}{qItem.buyer_company ? ` · ${qItem.buyer_company}` : ''}</div>
                  </div>
                  <div className="dash-queue-right">
                    <div className="dash-queue-amt">{money(qItem.amount)}</div>
                    <span className={`badge ${stCls}`} style={{ fontSize: 10.5, padding: '2px 7px', marginTop: 2 }}>{stLabel}</span>
                  </div>
                </Link>
              )
            })}
            {!(d.actionQueue || []).length && (
              <div className="muted" style={{ textAlign: 'center', padding: 18, fontSize: 12.5 }}>
                No active quotations yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
