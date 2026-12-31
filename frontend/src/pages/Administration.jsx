import { useEffect, useState, Fragment } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api/index.js'
import { useStore } from '../store/useStore.jsx'
import { Modal, fmtDate } from '../components/ui.jsx'

// Shared section list — also consumed by the sidebar to render the submenu.
export const ADMIN_SECTIONS = [
  { id: 'users', label: 'Users', ico: '👤' },
  { id: 'roles', label: 'Roles & Permissions', ico: '🛡️' },
  { id: 'keywords', label: 'Keywords', ico: '🔑' },
  { id: 'machine_make', label: 'Machine Make', ico: '🏭' },
  { id: 'model', label: 'Model', ico: '🧩' },
  { id: 'machine', label: 'Machine', ico: '⚙️' },
  { id: 'enquiry', label: 'Enquiry Channels', ico: '📥' },
  { id: 'proposal', label: 'Proposal Channels', ico: '📤' },
  { id: 'templates', label: 'Templates', ico: '📝' },
  { id: 'integrations', label: 'Integrations', ico: '🔌' },
]

/* ---------------- Keywords ---------------- */
function Keywords() {
  const { flash } = useStore()
  const [rows, setRows] = useState([])
  const [word, setWord] = useState('')
  const load = () => api.keywords().then((d) => setRows(d.rows))
  useEffect(() => { load() }, [])
  const add = async () => { if (!word.trim()) return; await api.addKeyword(word.trim()); setWord(''); flash('Keyword added'); load() }
  const del = async (id) => { await api.deleteKeyword(id); flash('Keyword removed'); load() }
  return (
    <div className="card">
      <div className="card-pad">
        <div className="toolbar" style={{ marginBottom: 14 }}>
          <input className="search-input" placeholder="Add a keyword (e.g. CNC machine, quotation)…"
            value={word} onChange={(e) => setWord(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add() }} />
          <button className="btn btn-primary" onClick={add}>＋ Add</button>
        </div>
        <div className="kw-chips">
          {rows.map((k) => (
            <span className="kw-chip" key={k.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {k.word}
              <button className="chip-x" onClick={() => del(k.id)} title="Remove">×</button>
            </span>
          ))}
          {!rows.length && <span className="muted">No keywords yet — add one above.</span>}
        </div>
      </div>
    </div>
  )
}

/* ---------------- Users ---------------- */
function Users() {
  const { flash } = useStore()
  const [rows, setRows] = useState([])
  const [roleOptions, setRoleOptions] = useState([])
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  const load = () => api.users().then((d) => setRows(d.rows || []))
  useEffect(() => {
    load()
    api.roles?.().then((d) => setRoleOptions((d.rows || []).filter((r) => r.active))).catch(() => {})
  }, [])

  const save = async () => {
    if (!form.name?.trim()) { flash('Name is required', 'err'); return }
    if (!form.id && !form.email?.trim()) { flash('Email is required', 'err'); return }
    const pw = form.password || ''
    const cpw = form.confirmPassword || ''
    if (!form.id) {
      if (pw.length < 4) { flash('Password must be at least 4 characters', 'err'); return }
      if (pw !== cpw) { flash('Passwords do not match', 'err'); return }
    } else if (pw || cpw) {
      if (pw.length < 4) { flash('New password must be at least 4 characters', 'err'); return }
      if (pw !== cpw) { flash('Passwords do not match', 'err'); return }
    }
    const payload = { ...form }
    delete payload.confirmPassword
    await api.saveUser(form.id, payload)
    setForm(null); flash(form.id ? 'User updated' : 'User added'); load()
  }
  const ql = q.trim().toLowerCase()
  const shown = rows.filter((u) => !ql || (u.name || '').toLowerCase().includes(ql) || (u.email || '').toLowerCase().includes(ql) || (u.role || '').toLowerCase().includes(ql))
  return (
    <div className="stack">
      <div className="page-actions">
        <div className="toolbar-uniform">
          <input className="search-input" placeholder="🔍 Search name / email / role…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="toolbar-end">
            <button className="btn btn-primary" onClick={() => setForm({ name: '', email: '', phone: '', role: 'operator', password: '', confirmPassword: '' })}>＋ Add user</button>
          </div>
        </div>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th className="col-sno">S.No</th><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Status</th><th>Created</th><th style={{ width: 84, textAlign: 'center' }}>Action</th></tr></thead>
            <tbody>
              {shown.map((u, i) => (
                <tr key={u.id}>
                  <td className="t-sub col-sno">{i + 1}</td>
                  <td className="t-main">{u.name}</td><td>{u.email}</td><td className="t-sub">{u.phone || '—'}</td>
                  <td><span className="chip">{u.role}</span></td>
                  <td><span className={`badge ${u.status === 'active' ? 'b-ok' : 'b-muted'}`}>{u.status}</span></td>
                  <td className="t-sub">{fmtDate(u.created_at)}</td>
                  <td style={{ textAlign: 'center' }}><button className="btn btn-outline btn-sm" onClick={() => setForm({ ...u, password: '', confirmPassword: '' })}>Edit</button></td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan="8" className="muted" style={{ textAlign: 'center', padding: 24 }}>No users found.</td></tr>}
            </tbody>
          </table>
        </div>
        {form && (
          <Modal title={form.id ? 'Edit user' : 'Add user'} onClose={() => setForm(null)}>
            <form className="form-grid" autoComplete="off" onSubmit={(e) => { e.preventDefault(); save() }}>
              <div className="row-2">
                <div className="field"><label>Name</label><input name="vg_user_name" autoComplete="off" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div className="field"><label>Email</label><input name="vg_user_email" autoComplete="off" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={!!form.id} /></div>
              </div>
              <div className="row-2">
                <div className="field"><label>Phone</label><input name="vg_user_phone" type="tel" autoComplete="new-password" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                <div className="field"><label>Role</label>
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                    {roleOptions.length ? roleOptions.map((r) => (
                      <option key={r.slug} value={r.slug}>{r.name}</option>
                    )) : (
                      <>
                        <option value="operator">Operator</option>
                        <option value="admin">Admin</option>
                        <option value="super_admin">Super Admin</option>
                      </>
                    )}
                  </select>
                </div>
              </div>
              <div className="row-2">
                <div className="field">
                  <label>{form.id ? 'New password (blank = keep)' : 'Password *'}</label>
                  <input name="vg_new_pw" type="password" autoComplete="new-password" value={form.password || ''} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={form.id ? 'Leave blank to keep' : 'Min 4 characters'} />
                </div>
                <div className="field">
                  <label>{form.id ? 'Confirm new password' : 'Confirm password *'}</label>
                  <input name="vg_confirm_pw" type="password" autoComplete="new-password" value={form.confirmPassword || ''} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} placeholder="Re-enter password" />
                </div>
              </div>
              {form.id && <div className="field"><label>Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">active</option><option value="disabled">disabled</option></select></div>}
              <div className="modal-foot">
                <button type="button" className="btn btn-outline" onClick={() => setForm(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save</button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    </div>
  )
}

/* ---------------- Channels (enquiry / proposal) ---------------- */
function Channels({ purpose, title }) {
  const { flash } = useStore()
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  const load = () => api.channels(purpose).then((d) => setRows(d.rows || []))
  useEffect(() => { load() }, [purpose])

  const save = async () => { await api.saveChannel({ ...form, purpose }); setForm(null); flash('Channel saved'); load() }
  const del = async (id) => { await api.deleteChannel(id); flash('Channel removed'); load() }
  const ql = q.trim().toLowerCase()
  const shown = rows.filter((c) => !ql || (c.label || '').toLowerCase().includes(ql) || (c.address || '').toLowerCase().includes(ql))

  return (
    <div className="stack">
      <div className="page-actions">
        <div className="toolbar-uniform">
          <input className="search-input" placeholder="🔍 Search label / address…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="toolbar-end">
            <button className="btn btn-primary" onClick={() => setForm({ type: 'email', label: '', address: '', active: 1 })}>＋ Add channel</button>
          </div>
        </div>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th className="col-sno">S.No</th><th>Type</th><th>Label</th><th>Address / Number</th><th>Active</th><th style={{ width: 140, textAlign: 'center' }}>Action</th></tr></thead>
            <tbody>
              {shown.map((c, i) => (
                <tr key={c.id}>
                  <td className="t-sub col-sno">{i + 1}</td>
                  <td><span className="badge b-chan">{c.type}</span></td>
                  <td className="t-main">{c.label}</td><td>{c.address}</td>
                  <td><span className={`badge ${c.active ? 'b-ok' : 'b-muted'}`}>{c.active ? 'yes' : 'no'}</span></td>
                  <td style={{ textAlign: 'center' }}><div className="flex" style={{ justifyContent: 'center', gap: 6 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => setForm(c)}>Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={() => del(c.id)}>Delete</button>
                  </div></td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan="6" className="muted" style={{ textAlign: 'center', padding: 24 }}>No channels configured.</td></tr>}
            </tbody>
          </table>
        </div>
        {form && (
          <Modal title={form.id ? 'Edit channel' : 'Add channel'} onClose={() => setForm(null)}>
            <div className="form-grid">
              <div className="field"><label>Type</label>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="email">Email</option></select></div>
              <div className="field"><label>Label</label><input value={form.label || ''} onChange={(e) => setForm({ ...form, label: e.target.value })} /></div>
              <div className="field"><label>{form.type === 'whatsapp' ? 'WhatsApp number' : 'Email address'}</label>
                <input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
              <label className="flex"><input type="checkbox" checked={!!form.active} onChange={(e) => setForm({ ...form, active: e.target.checked ? 1 : 0 })} /> Active</label>
              <div className="modal-foot"><button className="btn btn-outline" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></div>
            </div>
          </Modal>
        )}
      </div>
    </div>
  )
}

/* ---------------- Templates ---------------- */
/* Every message the app sends, grouped as on the page. Bot replies go out inside the
   buyer's 24-hour WhatsApp window, so they never need an approved Meta template. */
const TEMPLATE_GROUPS = [
  {
    title: 'Buyer messages', kinds: [
      ['buyer_quotation', 'Buyer Quotation'], ['quotation_prompt', 'Quotation Prompt'], ['followup', 'Follow-up'],
    ]
  },
  {
    title: 'WhatsApp bot replies to buyers', reply: true, kinds: [
      ['interested_reply', 'Interested'], ['photos_reply', 'Send Photos'], ['photos_sent_reply', 'Photos Sent'],
      ['not_interested_reply', 'Not Interested'], ['thanks_reply', 'Thanks / Ok'], ['greeting_pending_reply', 'Hello (pending)'],
      ['greeting_interested_reply', 'Hello (interested)'], ['greeting_reply', 'Hello'], ['bye_reply', 'Bye'],
      ['support_reply', 'Need Support'], ['price_reply', 'Price'], ['photos_wait_reply', 'Photos Again'],
      ['visit_reply', 'Location'], ['delivery_reply', 'Delivery'], ['payment_reply', 'Payment'],
      ['details_reply', 'Details'], ['generic_reply', 'Other Question'], ['noted_reply', 'More Messages'],
    ]
  },
  {
    title: 'Supplier messages', kinds: [
      ['photo_request', 'Photo Request'], ['details_request', 'Details Request'], ['details_followup', 'Details Follow-up'],
    ]
  },
  { title: 'Other', kinds: [['whatsapp_response', 'WhatsApp Response']] },
]
const KIND = Object.fromEntries(TEMPLATE_GROUPS.flatMap((g) => g.kinds))
const REPLY_KINDS = new Set(['quotation_prompt', ...TEMPLATE_GROUPS.filter((g) => g.reply).flatMap((g) => g.kinds.map(([k]) => k))])
const preview = (t) => (t.subject || (t.body || '').split('\n').find((l) => l.trim()) || '—')

const slugifyMeta = (s) => (s || '').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')

function MetaStatusBadge({ meta }) {
  if (!meta) return <span className="badge b-muted" title="Could not reach Meta or WA_WABA_ID not set">unknown</span>
  if (meta.found === false) return <span className="badge b-muted">not in Meta</span>
  const st = (meta.status || '').toUpperCase()
  const cls = st === 'APPROVED' ? 'b-ok' : st === 'PENDING' ? 'b-ai' : 'b-reject'
  return <span className={`badge ${cls}`}>{st || 'UNKNOWN'}</span>
}

function Templates() {
  const { flash } = useStore()
  const [rows, setRows] = useState([])
  const [edit, setEdit] = useState(null)
  const [adding, setAdding] = useState(null)
  const [metaModal, setMetaModal] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [metaError, setMetaError] = useState('')
  const load = (refresh = false) => {
    if (refresh) setRefreshing(true)
    return api.templates(refresh).then((d) => setRows(d.rows)).finally(() => setRefreshing(false))
  }
  useEffect(() => { load() }, [])
  const save = async () => { await api.saveTemplate(edit.id, edit); setEdit(null); flash('Template saved'); load() }
  const create = async () => { await api.createTemplate(adding); setAdding(null); flash('Template added'); load() }
  const openSendToMeta = (t) => {
    setMetaError('')
    setMetaModal({
      id: t.id,
      label: t.name,
      body: t.body,
      name: slugifyMeta(t.wa_template || t.kind || t.name),
      lang: t.wa_lang || 'en',
      category: 'UTILITY',
    })
  }
  const submitMeta = async () => {
    setSubmitting(true)
    setMetaError('')
    try {
      const res = await api.submitTemplateMeta(metaModal.id, {
        name: metaModal.name,
        lang: metaModal.lang,
        category: metaModal.category,
      })
      if (!res.ok) {
        setMetaError(res.error || 'Meta rejected the template.')
        return
      }
      setMetaModal(null)
      flash(`Sent to Meta (${res.name}) — Status: ${res.status}`)
      load(true)
    } catch (e) {
      setMetaError(e.message || 'Could not submit template to Meta.')
    } finally {
      setSubmitting(false)
    }
  }
  // Rows in page order: by group, then by the kind order inside it; unknown kinds last.
  const order = TEMPLATE_GROUPS.flatMap((g) => g.kinds.map(([k]) => k))
  const groups = TEMPLATE_GROUPS.map((g) => ({
    ...g, rows: rows.filter((t) => g.kinds.some(([k]) => k === t.kind)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)),
  }))
  const other = rows.filter((t) => !order.includes(t.kind))
  if (other.length) groups.push({ title: 'Other', rows: other })
  const needsMeta = (t) => t.channel !== 'email' && !REPLY_KINDS.has(t.kind)
  const metaCell = (t) => {
    if (t.channel === 'email') return '—'
    if (REPLY_KINDS.has(t.kind)) return <span className="t-sub">not needed</span>
    if (!t.wa_template) return <span className="badge b-muted">not set</span>
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
        <code style={{ fontSize: 12 }}>{t.wa_template}</code>
        <MetaStatusBadge meta={t.meta} />
      </div>
    )
  }
  const fields = (t, set) => (
    <>
      <div className="field"><label>Name</label><input value={t.name} onChange={(e) => set({ ...t, name: e.target.value })} /></div>
      {t.channel !== 'whatsapp' && (
        <div className="field"><label>Subject (email)</label><input value={t.subject || ''} onChange={(e) => set({ ...t, subject: e.target.value })} /></div>
      )}
      <div className="field"><label>Message</label><textarea style={{ minHeight: 140 }} value={t.body} onChange={(e) => set({ ...t, body: e.target.value })} /></div>
      {t.channel !== 'email' && !REPLY_KINDS.has(t.kind) && <WaTemplateFields t={t} set={set} />}
    </>
  )
  return (
    <div className="card">
      <div className="card-actions">
        <div><span className="hint">placeholders: {'{{buyer}}'} {'{{company}}'} {'{{city}}'} {'{{machine}}'} {'{{model}}'} {'{{details}}'} {'{{machine_list}}'} {'{{qty}}'} {'{{price}}'} {'{{total}}'} {'{{quotation_no}}'} {'{{pro_no}}'} {'{{date}}'} {'{{ref}}'} {'{{supplier}}'} · supplier details: {'{{missing}}'}</span></div>
        <div className="toolbar" style={{ flexWrap: 'nowrap' }}>
          <button className="btn btn-outline" disabled={refreshing} onClick={() => load(true)}>
            {refreshing ? 'Checking…' : '↻ Check Meta status'}
          </button>
          <button className="btn btn-primary" onClick={() => setAdding({ kind: 'buyer_quotation', channel: 'any', name: '', subject: '', body: '' })}>＋ Add template</button>
        </div>
      </div>
      <div className="table-wrap">
        <table className="wrap">
          <thead><tr><th className="col-sno">S.No</th><th>Kind</th><th>Name</th><th>Channel</th><th>Subject / message</th><th>Meta template</th><th style={{ width: 170, textAlign: 'center' }}>Action</th></tr></thead>
          <tbody>
            {groups.filter((g) => g.rows.length).map((g) => (
              <Fragment key={g.title}>
                <tr><td colSpan="7" className="t-main" style={{ background: 'var(--brand-050)', fontWeight: 700 }}>{g.title}</td></tr>
                {g.rows.map((t, i) => (
                  <tr key={t.id}>
                    <td className="t-sub col-sno">{i + 1}</td>
                    <td><span className="chip">{KIND[t.kind] || t.kind}</span></td>
                    <td className="t-main">{t.name}</td><td>{t.channel}</td>
                    <td className="t-sub" style={{ maxWidth: 380, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={t.body}>{preview(t)}</td>
                    <td className="t-sub">{metaCell(t)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <div className="flex" style={{ gap: 6, justifyContent: 'center', flexWrap: 'nowrap' }}>
                        <button className="btn btn-outline btn-sm" onClick={() => setEdit(t)}>Edit</button>
                        {needsMeta(t) && (
                          <button className="btn btn-primary btn-sm" onClick={() => openSendToMeta(t)}>
                            {t.meta?.found ? 'Resubmit' : 'Send to Meta'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {metaModal && (
        <Modal title={`Send to Meta — ${metaModal.label}`} onClose={() => !submitting && setMetaModal(null)}>
          <div className="form-grid">
            <div className="row-2">
              <div className="field">
                <label>Meta template name</label>
                <input
                  placeholder="e.g. buyer_quotation"
                  value={metaModal.name}
                  onChange={(e) => setMetaModal({ ...metaModal, name: slugifyMeta(e.target.value) })}
                />
              </div>
              <div className="field">
                <label>Language</label>
                <input
                  placeholder="en"
                  value={metaModal.lang}
                  onChange={(e) => setMetaModal({ ...metaModal, lang: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label>Category</label>
              <select
                value={metaModal.category}
                onChange={(e) => setMetaModal({ ...metaModal, category: e.target.value })}
              >
                <option value="UTILITY">UTILITY</option>
                <option value="MARKETING">MARKETING</option>
              </select>
            </div>
            <div className="field">
              <label>Message body preview</label>
              <textarea readOnly style={{ minHeight: 110, background: 'var(--bg)' }} value={metaModal.body} />
            </div>
            {metaError && (
              <div className="badge b-reject" style={{ whiteSpace: 'normal', padding: '8px 12px', lineHeight: 1.4 }}>
                {metaError}
              </div>
            )}
            <div className="modal-foot">
              <button className="btn btn-outline" disabled={submitting} onClick={() => setMetaModal(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={submitting || !metaModal.name} onClick={submitMeta}>
                {submitting ? 'Submitting…' : 'Send to Meta'}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {edit && (
        <Modal title={`Edit — ${KIND[edit.kind] || edit.kind}`} onClose={() => setEdit(null)}>
          <div className="form-grid">
            {fields(edit, setEdit)}
            <div className="modal-foot"><button className="btn btn-outline" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></div>
          </div>
        </Modal>
      )}
      {adding && (
        <Modal title="Add template" onClose={() => setAdding(null)}>
          <div className="form-grid">
            <div className="row-2">
              <div className="field"><label>Kind</label>
                <select value={adding.kind} onChange={(e) => setAdding({ ...adding, kind: e.target.value })}>
                  {TEMPLATE_GROUPS.map((g) => (
                    <optgroup key={g.title} label={g.title}>
                      {g.kinds.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                    </optgroup>
                  ))}
                </select></div>
              <div className="field"><label>Channel</label>
                <select value={adding.channel} onChange={(e) => setAdding({ ...adding, channel: e.target.value })}>
                  <option value="any">Any</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option>
                </select></div>
            </div>
            {fields(adding, setAdding)}
            <div className="modal-foot"><button className="btn btn-outline" onClick={() => setAdding(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={!adding.name || !adding.body} onClick={create}>Add template</button></div>
          </div>
        </Modal>
      )}
    </div>
  )
}

/* Approved Meta template used when the recipient hasn't messaged in the last 24h. */
function WaTemplateFields({ t, set }) {
  const params = [...new Set([...(t.body || '').matchAll(/\{\{\s*([a-z_][a-z0-9_]*)\s*\}\}/g)].map((m) => m[1]))]
  return (
    <>
      <div className="row-2">
        <div className="field"><label>Meta template name (WhatsApp)</label>
          <input placeholder="e.g. buyer_quotation" value={t.wa_template || ''} onChange={(e) => set({ ...t, wa_template: e.target.value })} /></div>
        <div className="field"><label>Template language</label>
          <input placeholder="en" value={t.wa_lang || ''} onChange={(e) => set({ ...t, wa_lang: e.target.value })} /></div>
      </div>
      <div className="t-sub">
        WhatsApp only delivers free text to people who messaged you in the last 24 hours. For anyone else this approved
        Meta template is sent instead. Create it in WhatsApp Manager with the same body and <b>named</b> variables
        {params.length ? <>: {params.map((p) => <code key={p} style={{ marginRight: 4 }}>{`{{${p}}}`}</code>)}</> : '.'}
      </div>
    </>
  )
}

/* ---------------- Integrations ---------------- */
function Integrations() {
  const { flash } = useStore()
  const [info, setInfo] = useState(null)
  const [testing, setTesting] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [result, setResult] = useState(null)
  useEffect(() => { api.integrations().then(setInfo) }, [])
  const test = async () => {
    setTesting(true)
    const r = await api.testEmail()
    setResult(r); setTesting(false)
    flash(r.ok ? 'Email login OK (send + fetch)' : 'Email login failed', r.ok ? 'ok' : 'err')
  }
  const fetchNow = async () => {
    setFetching(true)
    try {
      const r = await api.fetchEmails()
      flash(r.detail || `Fetched ${r.fetched} new email(s) from ${r.matched} matched`, r.fetched ? 'ok' : 'err')
    } catch (err) { flash(err.message || 'Fetch failed', 'err') } finally { setFetching(false) }
  }
  if (!info) return <div className="card card-pad muted">Loading…</div>
  const e = info.email
  const w = info.whatsapp
  const copy = (txt) => { try { navigator.clipboard.writeText(txt); flash('Copied', 'ok') } catch { /* ignore */ } }
  return (
    <div className="stack">
      <div className="card">
        <div className="card-head"><h3>✉️ Supplier-Proposal Email</h3>
          <span className={`badge ${e.configured ? 'b-ok' : 'b-muted'}`}>{e.configured ? 'Connected' : 'Not connected'}</span></div>
        <div className="card-pad">
          <dl className="kv">
            <dt>Account</dt><dd>{e.account || '—'}</dd>
            <dt>Sending (SMTP)</dt><dd>{e.smtp_host || '—'} · <span className={`badge ${e.send_ready ? 'b-ok' : 'b-muted'}`}>{e.send_ready ? 'ready' : 'off'}</span></dd>
            <dt>Fetching (IMAP)</dt><dd>{e.imap_host || '—'} · <span className={`badge ${e.fetch_ready ? 'b-ok' : 'b-muted'}`}>{e.fetch_ready ? 'ready' : 'off'}</span></dd>
            <dt>Auto-fetch</dt><dd>{e.auto_fetch ? <span className="badge b-ok">every {Math.max(1, Math.round((e.fetch_interval || 180) / 60))} min</span> : <span className="badge b-muted">off (manual)</span>}</dd>
          </dl>
          <div className="flex" style={{ marginTop: 14, flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-sm" disabled={testing} onClick={test}>{testing ? 'Testing…' : '✓ Test login'}</button>
            <button className="btn btn-teal btn-sm" disabled={fetching} onClick={fetchNow}>{fetching ? 'Fetching…' : '📩 Fetch emails now'}</button>
            {result && <span className={`badge ${result.ok ? 'b-ok' : 'b-reject'}`} style={{ whiteSpace: 'normal', maxWidth: 640 }}>{result.detail}</span>}
          </div>
          <div className="t-sub" style={{ marginTop: 12 }}>
            Supplier emails matching your <b>Keywords</b> are fetched from this inbox into the Supplier Proposal screen.
            Configured in <code>backend/.env</code> (SMTP_* to send, IMAP_* to fetch) with a Gmail App Password.
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>💬 WhatsApp (Meta Cloud API)</h3>
          <span className={`badge ${w.configured ? 'b-ok' : 'b-muted'}`}>{w.configured ? 'Connected' : 'Not connected'}</span></div>
        <div className="card-pad">
          <dl className="kv">
            <dt>Business number</dt><dd>{w.number || '—'}</dd>
            <dt>Provider</dt><dd>{w.provider} · API {w.api_version}</dd>
            <dt>Sending</dt><dd><span className={`badge ${w.send_ready ? 'b-ok' : 'b-muted'}`}>{w.send_ready ? 'ready' : 'off'}</span></dd>
            <dt>Phone Number ID</dt><dd><span className={`badge ${w.phone_id_set ? 'b-ok' : 'b-reject'}`}>{w.phone_id_set ? 'set' : 'missing'}</span></dd>
            <dt>Access token</dt><dd><span className={`badge ${w.token_set ? 'b-ok' : 'b-reject'}`}>{w.token_set ? 'set' : 'missing'}</span></dd>
            <dt>Templates (24h+)</dt><dd>
              {(w.templates || []).length === 0 ? '—' : (w.templates || []).map((t) => (
                <div key={t.name} style={{ marginBottom: 4 }}>{t.name} → {t.wa_template
                  ? <>
                    <span className={`badge ${t.meta?.found === false || (t.meta?.status && t.meta.status !== 'APPROVED') ? 'b-reject' : 'b-ok'}`}>{t.wa_template} · {t.wa_lang || 'en'}</span>
                    {t.meta?.found === false && <span className="t-sub"> not found in Meta (check name/language)</span>}
                    {t.meta?.found && (
                      <span className="t-sub"> {t.meta.status}
                        {t.meta.header === 'IMAGE' && ' · photo header'}
                        {t.meta.buttons?.length ? ` · buttons: ${t.meta.buttons.join(' / ')}` : ''}
                        {t.meta.header === 'IMAGE' && !w.fallback_image && ' · rows without photos need WA_FALLBACK_IMAGE'}
                      </span>
                    )}
                  </>
                  : <span className="badge b-reject">no Meta template</span>}</div>
              ))}
            </dd>
          </dl>
          <div className="field" style={{ marginTop: 10 }}>
            <label>Webhook callback URL (set this in the Meta app dashboard)</label>
            <div className="flex" style={{ gap: 8 }}>
              <input className="cell-input" readOnly value={w.webhook_url} style={{ flex: 1, minWidth: 0 }} />
              <button className="btn btn-outline btn-sm" onClick={() => copy(w.webhook_url)}>Copy</button>
            </div>
          </div>
          <div className="field" style={{ marginTop: 8 }}>
            <label>Verify token</label>
            <div className="flex" style={{ gap: 8 }}>
              <input className="cell-input" readOnly value={w.verify_token} style={{ flex: 1, minWidth: 0 }} />
              <button className="btn btn-outline btn-sm" onClick={() => copy(w.verify_token)}>Copy</button>
            </div>
          </div>
          <div className="t-sub" style={{ marginTop: 12 }}>
            Quotations and follow-ups go out over WhatsApp for buyers whose channel is <b>WhatsApp</b>.
            Incoming supplier quotes and buyer replies arrive via the webhook above — Meta needs a <b>public HTTPS URL</b>,
            so on localhost run a tunnel (e.g. <code>ngrok http 8000</code>) and set <code>PUBLIC_BASE</code> in <code>backend/.env</code>.
            Add <code>WA_PHONE_ID</code> and <code>WA_TOKEN</code> (from Meta) to <code>backend/.env</code> to go live.
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Machine masters (Make / Model / Machine) ----------------
   Reference lists used to recognize machines in supplier email & WhatsApp intake. */
function MasterList({ title, loader, saver, hasCategory }) {
  const { flash } = useStore()
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  const load = () => loader().then((d) => setRows(d.rows || []))
  useEffect(() => { load() }, [])
  const save = async () => {
    if (!form.name?.trim()) { flash('Name is required', 'err'); return }
    const r = await saver(form)
    if (r && r.ok === false) { flash(r.error || 'Could not save', 'err'); return }
    setForm(null); flash('Saved'); load()
  }
  const toggle = async (row) => { await saver({ ...row, active: row.active ? 0 : 1 }); load() }
  const ql = q.trim().toLowerCase()
  const shown = rows.filter((r) => !ql || r.name.toLowerCase().includes(ql) || (r.category || '').toLowerCase().includes(ql))
  return (
    <div className="stack">
      <div className="page-actions">
        <div className="toolbar-uniform">
          <input className="search-input" placeholder={`🔍 Search ${title.toLowerCase()}…`} value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="toolbar-end">
            <button className="btn btn-primary" onClick={() => setForm(hasCategory ? { name: '', category: '', active: 1 } : { name: '', active: 1 })}>＋ Add {title}</button>
          </div>
        </div>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th className="col-sno">S.No</th><th>Name</th>{hasCategory && <th>Category</th>}<th style={{ width: 130, textAlign: 'center' }}>Status</th><th style={{ width: 84, textAlign: 'center' }}>Action</th></tr></thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={r.id}>
                  <td className="t-sub col-sno">{i + 1}</td>
                  <td className="t-main">{r.name}</td>
                  {hasCategory && <td>{r.category || '—'}</td>}
                  <td style={{ textAlign: 'center' }}><button className={`badge ${r.active ? 'b-ok' : 'b-muted'}`} style={{ cursor: 'pointer', border: 'none' }} onClick={() => toggle(r)} title="Toggle active">{r.active ? '✓ active' : 'inactive'}</button></td>
                  <td style={{ textAlign: 'center' }}><button className="btn btn-outline btn-sm" onClick={() => setForm(r)}>Edit</button></td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={hasCategory ? 5 : 4} className="muted" style={{ textAlign: 'center', padding: 24 }}>No entries.</td></tr>}
            </tbody>
          </table>
        </div>
        {form && (
          <Modal title={form.id ? `Edit ${title}` : `Add ${title}`} onClose={() => setForm(null)}>
            <div className="form-grid">
              <div className="field"><label>Name</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              {hasCategory && <div className="field"><label>Category</label><input value={form.category || ''} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>}
              <label className="flex"><input type="checkbox" checked={!!form.active} onChange={(e) => setForm({ ...form, active: e.target.checked ? 1 : 0 })} /> Active</label>
              <div className="modal-foot"><button className="btn btn-outline" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save</button></div>
            </div>
          </Modal>
        )}
      </div>
    </div>
  )
}

/* ---------------- Roles & Permissions (Two-Panel Split Layout) ---------------- */
const PERM_GROUPS = [
  { label: 'CORE', keys: ['dashboard', 'buyer_enquiry', 'supplier_proposal', 'buyer_quotation'] },
  { label: 'ADMINISTRATION', keys: ['users', 'roles', 'keywords', 'masters', 'channels', 'templates', 'integrations'] },
]
const PERM_COLS = [
  { key: 'view', label: 'VIEW' },
  { key: 'create', label: 'ADD' },
  { key: 'edit', label: 'EDIT' },
  { key: 'delete', label: 'FULL' },
]

function RolesPermissions() {
  const { flash } = useStore()
  const [rows, setRows] = useState([])
  const [modules, setModules] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [draft, setDraft] = useState({})
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [addForm, setAddForm] = useState(null)

  const blankPerms = (mods) => Object.fromEntries(
    (mods || modules).map((m) => [m.key, { view: false, create: false, edit: false, delete: false }])
  )

  const load = (selectId = null) => api.roles().then((d) => {
    const r = d.rows || []
    const m = d.modules || []
    setRows(r)
    setModules(m)
    const target = r.find((x) => x.id === (selectId ?? selectedId)) || r[0]
    if (target) {
      setSelectedId(target.id)
      setDraft({ ...blankPerms(m), ...(target.permissions || {}) })
      setDirty(false)
    }
  })

  useEffect(() => { load() }, [])

  const selected = rows.find((r) => r.id === selectedId) || null
  const isFixed = selected?.slug === 'super_admin'

  const selectRole = (r) => {
    setSelectedId(r.id)
    setDraft({ ...blankPerms(modules), ...(r.permissions || {}) })
    setDirty(false)
  }

  const toggle = (modKey, colKey) => {
    if (isFixed) return
    setDraft((prev) => {
      const cur = prev[modKey] || { view: false, create: false, edit: false, delete: false }
      if (colKey === 'delete') {
        const nextFull = !cur.delete
        return { ...prev, [modKey]: { view: nextFull, create: nextFull, edit: nextFull, delete: nextFull } }
      }
      return { ...prev, [modKey]: { ...cur, [colKey]: !cur[colKey] } }
    })
    setDirty(true)
  }

  const saveSelected = async () => {
    if (!selected || isFixed) return
    setSaving(true)
    try {
      await api.saveRole({ ...selected, permissions: draft })
      flash(`Permissions saved for ${selected.name}`)
      setDirty(false)
      load(selected.id)
    } catch (err) {
      flash(err.message || 'Could not save permissions', 'err')
    } finally {
      setSaving(false)
    }
  }

  const createRole = async () => {
    if (!addForm.name?.trim()) { flash('Role name is required', 'err'); return }
    const res = await api.saveRole({ ...addForm, permissions: blankPerms(modules) })
    if (res && res.ok === false) { flash(res.error || 'Could not add role', 'err'); return }
    setAddForm(null)
    flash('Role added')
    load(res.id)
  }

  const removeSelected = async () => {
    if (!selected || selected.is_system) return
    if (!window.confirm(`Delete role "${selected.name}"?`)) return
    const res = await api.deleteRole(selected.id)
    if (res && res.ok === false) { flash(res.error || 'Could not delete role', 'err'); return }
    flash('Role deleted')
    load()
  }

  const modMap = Object.fromEntries(modules.map((m) => [m.key, m]))
  const groups = PERM_GROUPS.map((g) => ({
    label: g.label,
    items: g.keys.map((k) => modMap[k]).filter(Boolean),
  })).filter((g) => g.items.length)

  return (
    <div className="stack">
      <p className="rp-subtitle">Select a role on the left, set what it can access on the right</p>

      <div className="rp-layout">
        {/* Left panel: Roles list */}
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head">
            <h3>Roles ({rows.length})</h3>
            <button
              className="btn btn-primary btn-sm"
              style={{ padding: '6px 12px' }}
              onClick={() => setAddForm({ name: '', slug: '', description: '', active: 1 })}
            >
              ＋ Add
            </button>
          </div>
          <div className="rp-role-list">
            {rows.map((r) => {
              const allScope = r.slug === 'super_admin' || r.slug === 'admin'
              const cnt = r.user_count ?? 0
              return (
                <button
                  key={r.id}
                  type="button"
                  className={'rp-role-item' + (r.id === selectedId ? ' active' : '')}
                  onClick={() => selectRole(r)}
                >
                  <div className="rp-role-name">{r.name}</div>
                  <div className="rp-role-desc">{r.description || '—'}</div>
                  <div style={{ marginBottom: 5 }}>
                    <span className={`rp-scope-pill ${allScope ? 'all' : 'own'}`}>
                      {allScope ? 'All records' : '🔒 Own records only'}
                    </span>
                  </div>
                  <div className="rp-role-meta">
                    <span>{cnt} {cnt === 1 ? 'user' : 'users'}</span>
                    {r.slug === 'super_admin' && <span>· 🔒 Fixed</span>}
                  </div>
                </button>
              )
            })}
            {!rows.length && <div className="muted" style={{ padding: 20, textAlign: 'center' }}>No roles yet.</div>}
          </div>
        </div>

        {/* Right panel: Permissions matrix */}
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head">
            <div className="flex" style={{ gap: 8 }}>
              <h3>Permissions ·</h3>
              <span className="chip" style={{ margin: 0 }}>{selected?.name || '—'}</span>
            </div>
            {selected && (isFixed ? (
              <span className="badge b-ok">🔒 Fixed · Full access</span>
            ) : (
              <div className="flex" style={{ gap: 6 }}>
                {!selected.is_system && (
                  <button className="btn btn-danger btn-sm" onClick={removeSelected}>Delete</button>
                )}
                <button className="btn btn-primary btn-sm" disabled={!dirty || saving} onClick={saveSelected}>
                  {saving ? 'Saving…' : dirty ? 'Save Permissions' : 'Saved'}
                </button>
              </div>
            ))}
          </div>

          {isFixed && (
            <div className="rp-fixed-banner">
              The <strong>{selected.name}</strong> role always has full access to every module. Its permissions are fixed and can&apos;t be changed, so the system can never be locked out.
            </div>
          )}

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Module / Screen</th>
                  {PERM_COLS.map((c) => (
                    <th key={c.key} style={{ width: 88, textAlign: 'center' }}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <Fragment key={g.label}>
                    <tr className="rp-group-row">
                      <td colSpan={5}>{g.label}</td>
                    </tr>
                    {g.items.map((m) => {
                      const p = isFixed
                        ? { view: true, create: true, edit: true, delete: true }
                        : (draft[m.key] || { view: false, create: false, edit: false, delete: false })
                      return (
                        <tr key={m.key}>
                          <td className="t-main" style={{ fontWeight: 500 }}>{m.label.replace(/^Administration — /, '')}</td>
                          {PERM_COLS.map((c) => (
                            <td key={c.key} style={{ textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                className="rp-check"
                                checked={!!p[c.key]}
                                disabled={isFixed}
                                onChange={() => toggle(m.key, c.key)}
                              />
                            </td>
                          ))}
                        </tr>
                      )
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {addForm && (
        <Modal title="Add Role" onClose={() => setAddForm(null)}>
          <div className="form-grid">
            <div className="row-2">
              <div className="field">
                <label>Role Name *</label>
                <input
                  value={addForm.name}
                  placeholder="e.g. Sales Executive"
                  onChange={(e) => setAddForm({
                    ...addForm,
                    name: e.target.value,
                    slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
                  })}
                />
              </div>
              <div className="field">
                <label>Role Key</label>
                <input value={addForm.slug} onChange={(e) => setAddForm({ ...addForm, slug: e.target.value })} placeholder="sales_executive" />
              </div>
            </div>
            <div className="field">
              <label>Description</label>
              <input value={addForm.description || ''} onChange={(e) => setAddForm({ ...addForm, description: e.target.value })} placeholder="Short description of what this role can access…" />
            </div>
            <div className="modal-foot">
              <button className="btn btn-outline" onClick={() => setAddForm(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={createRole}>Add Role</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

export default function Administration() {
  const { section } = useParams()
  const tab = ADMIN_SECTIONS.some((s) => s.id === section) ? section : 'users'
  return (
    <div className="stack">
      {tab === 'users' && <Users />}
      {tab === 'roles' && <RolesPermissions />}
      {tab === 'keywords' && <Keywords />}
      {tab === 'machine_make' && <MasterList title="Machine Make" loader={api.machineMakes} saver={api.saveMachineMake} hasCategory />}
      {tab === 'model' && <MasterList title="Model" loader={api.models} saver={api.saveModel} />}
      {tab === 'machine' && <MasterList title="Machine" loader={api.machines} saver={api.saveMachine} />}
      {tab === 'enquiry' && <Channels purpose="buyer_enquiry" title="Buyer-Enquiry Receiving Channels" />}
      {tab === 'proposal' && <Channels purpose="supplier_proposal" title="Supplier-Proposal Receiving Channels" />}
      {tab === 'templates' && <Templates />}
      {tab === 'integrations' && <Integrations />}
    </div>
  )
}
