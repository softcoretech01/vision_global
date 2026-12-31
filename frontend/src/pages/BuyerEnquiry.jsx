import { useEffect, useState } from 'react'
import { api } from '../api/index.js'
import { useStore } from '../store/useStore.jsx'
import { fmtDate, DateFilter, Modal, SegBadge } from '../components/ui.jsx'

const PAGE_SIZE = 25
const SHOW_ADD = false   // "Add Enquiry" is hidden for now — set true to bring the button back
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const PRIORITIES = ['Very high', 'High', 'Medium', 'Low']
const STATUSES = ['New', 'Junior List', 'Junior Hot List', 'Head Very Hot List', 'MD Pending Call List', 'Potential Deal List']
const BLANK = {
  company: '', city: '', make: '', model: '', priority: 'High', status: 'New',
  name: '', email: '', phone: '', quantity: 1, channel: 'whatsapp', segment: 'hot',
}

export default function BuyerEnquiry() {
  const { flash } = useStore()
  const [data, setData] = useState({ rows: [], total: 0 })
  const [loading, setLoading] = useState(true)
  const [channel, setChannel] = useState('')
  const [q, setQ] = useState('')
  const [range, setRange] = useState(null)
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [add, setAdd] = useState(null)
  const [view, setView] = useState(null)
  const [makes, setMakes] = useState([])
  const [models, setModels] = useState([])

  useEffect(() => {
    setLoading(true)
    api.enquiries({
      channel, q, page, pageSize: PAGE_SIZE,
      from: range?.fromDate, to: range?.toDate,
    }).then((d) => { setData(d); setLoading(false) }).catch(() => setLoading(false))
  }, [channel, q, range, page, reload])

  // Make / Model options for the Add form (active masters only).
  useEffect(() => {
    api.machineMakes().then((d) => setMakes((d.rows || []).filter((r) => r.active))).catch(() => { })
    api.models().then((d) => setModels((d.rows || []).filter((r) => r.active))).catch(() => { })
  }, [])

  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE))

  const submit = async () => {
    if (!add.company?.trim() || !add.model?.trim()) { flash('Company name and model are required', 'err'); return }
    const email = add.email?.trim()
    if (email && !EMAIL_RE.test(email)) { flash(`“${email}” is not a valid email — e.g. name@gmail.com`, 'err'); return }
    try {
      await api.createEnquiry(add)
    } catch (err) {
      flash(err.message || 'Failed to add enquiry', 'err'); return
    }
    setAdd(null)
    flash('Buyer enquiry added')
    setPage(1); setReload((r) => r + 1)
  }

  return (
    <div className="stack">
      <div className="page-actions">
        <div className="toolbar-uniform">
          <input className="search-input" placeholder="🔍 Search ref / machine / buyer…"
            value={q} onChange={(e) => { setPage(1); setQ(e.target.value) }} />
          <DateFilter onFilter={(r) => { setPage(1); setRange(r) }} onReset={() => { setPage(1); setRange(null) }} />
          <select className="filter-select" value={channel} onChange={(e) => { setPage(1); setChannel(e.target.value) }}>
            <option value="">All channels</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
          {SHOW_ADD && (
            <div className="toolbar-end">
              <button className="btn btn-primary" onClick={() => setAdd({ ...BLANK })}>＋ Add Enquiry</button>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th className="col-sno">S.No</th><th>Enq No</th><th>Enq Date</th><th>Company Name</th><th>Buyer</th><th>City</th><th>Make</th><th>Model</th><th>Priority</th><th>Segment</th><th style={{ textAlign: 'center' }}>View</th></tr>
            </thead>
            <tbody>
              {data.rows.map((e, i) => (
                <tr key={e.id}>
                  <td className="t-sub col-sno">{(page - 1) * PAGE_SIZE + i + 1}</td>
                  <td className="t-main">{e.ref}</td>
                  <td className="t-sub">{fmtDate(e.received_at)}</td>
                  <td>{e.buyer_company || '—'}</td>
                  <td>{e.buyer_name || '—'}</td>
                  <td>{e.buyer_city || '—'}</td>
                  <td>{e.make || '—'}</td>
                  <td>{e.model || e.machine || '—'}</td>
                  <td>{e.priority ? <span className="badge b-chan">{e.priority}</span> : '—'}</td>
                  <td>{e.segment ? <SegBadge seg={e.segment} /> : '—'}</td>
                  <td style={{ textAlign: 'center' }}>
                    <button className="btn btn-outline btn-sm" style={{ padding: '4px 10px' }}
                      onClick={() => setView(e)} title={`View details — ${e.ref}`}>🔍</button>
                  </td>
                </tr>
              ))}
              {!loading && !data.rows.length && <tr><td colSpan="11" className="muted" style={{ textAlign: 'center', padding: 30 }}>No enquiries yet{SHOW_ADD ? ' — click “Add Enquiry”' : ''}.</td></tr>}
            </tbody>
          </table>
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

      {view && (
        <Modal title={`Enquiry ${view.ref}`} onClose={() => setView(null)}>
          <div className="stack">
            <dl className="kv">
              <dt>Enq Date</dt><dd>{fmtDate(view.received_at)}</dd>
              <dt>Channel</dt><dd>{view.channel ? <span className="badge b-chan">{view.channel}</span> : '—'}</dd>
              <dt>Company Name</dt><dd>{view.buyer_company || '—'}</dd>
              <dt>Buyer</dt><dd>{view.buyer_name || '—'}</dd>
              <dt>Phone</dt><dd>{view.buyer_phone || '—'}</dd>
              <dt>Email</dt><dd>{view.buyer_email || '—'}</dd>
              <dt>City</dt><dd>{view.buyer_city || '—'}</dd>
              <dt>Make</dt><dd>{view.make || '—'}</dd>
              <dt>Model</dt><dd>{view.model || view.machine || '—'}</dd>
              <dt>Category</dt><dd>{view.category || '—'}</dd>
              <dt>Quantity</dt><dd>{view.quantity || '—'}</dd>
              <dt>Specs</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{view.specs || '—'}</dd>
              <dt>Priority</dt><dd>{view.priority ? <span className="badge b-chan">{view.priority}</span> : '—'}</dd>
              <dt>Status</dt><dd>{view.status || '—'}</dd>
              <dt>Segment</dt><dd>{view.segment ? <SegBadge seg={view.segment} /> : '—'}</dd>
            </dl>
            <div className="modal-foot"><button className="btn btn-primary" onClick={() => setView(null)}>Close</button></div>
          </div>
        </Modal>
      )}

      {add && (
        <Modal title="Add Buyer Enquiry" onClose={() => setAdd(null)} wide>
          <div className="form-grid">
            <div className="row-3">
              <div className="field"><label>Company Name *</label><input value={add.company} onChange={(e) => setAdd({ ...add, company: e.target.value })} placeholder="e.g. Murugan Spinners" /></div>
              <div className="field"><label>City</label><input value={add.city} onChange={(e) => setAdd({ ...add, city: e.target.value })} placeholder="Coimbatore" /></div>
              <div className="field"><label>Contact Name</label><input value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} placeholder="Contact person" /></div>
            </div>
            <div className="row-3">
              <div className="field"><label>Email</label><input value={add.email} onChange={(e) => setAdd({ ...add, email: e.target.value })} placeholder="buyer@example.com" /></div>
              <div className="field"><label>Phone</label><input value={add.phone} onChange={(e) => setAdd({ ...add, phone: e.target.value })} placeholder="+91…" /></div>
              <div className="field"><label>Channel</label>
                <select value={add.channel} onChange={(e) => setAdd({ ...add, channel: e.target.value })}>
                  <option value="email">Email</option><option value="whatsapp">WhatsApp</option>
                </select></div>
            </div>
            <div className="row-3">
              <div className="field"><label>Make</label>
                <select value={add.make} onChange={(e) => setAdd({ ...add, make: e.target.value })}>
                  <option value="">-- Select --</option>
                  {makes.map((m) => <option key={m.id} value={m.name}>{m.name}{m.category ? ` (${m.category})` : ''}</option>)}
                </select></div>
              <div className="field"><label>Model *</label>
                <select value={add.model} onChange={(e) => setAdd({ ...add, model: e.target.value })}>
                  <option value="">-- Select --</option>
                  {models.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
                </select></div>
              <div className="field"><label>Quantity</label><input type="number" min="1" value={add.quantity} onChange={(e) => setAdd({ ...add, quantity: e.target.value })} /></div>
            </div>
            <div className="row-3">
              <div className="field"><label>Priority</label>
                <select value={add.priority} onChange={(e) => setAdd({ ...add, priority: e.target.value })}>
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select></div>
              <div className="field"><label>Status</label>
                <select value={add.status} onChange={(e) => setAdd({ ...add, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select></div>
              <div className="field"><label>Segment</label>
                <select value={add.segment} onChange={(e) => setAdd({ ...add, segment: e.target.value })}>
                  <option value="cold">Cold</option><option value="hot">Hot</option><option value="very_hot">Very Hot</option>
                </select></div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-outline" onClick={() => setAdd(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={submit}>Add enquiry</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
