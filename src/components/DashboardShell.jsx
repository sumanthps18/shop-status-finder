import { useEffect, useId, useRef, useState } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Store, PlusCircle, UserRound, LogOut, ClipboardCheck, Users, Shapes, Settings, Compass } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18n'
import { useToast } from '../context/ToastContext'

export default function DashboardShell({ admin = false, children }) {
  const { profile, logout } = useAuth()
  const { t } = useI18n()
  const { toast } = useToast()
  const [signingOut, setSigningOut] = useState(false)
  const navigate = useNavigate()
  const links = admin ? [
    ['/admin/dashboard', LayoutDashboard, 'Overview'],
    ['/admin/approvals', ClipboardCheck, 'Shop approvals'],
    ['/admin/shops', Store, 'All shops'],
    ['/admin/owners', Users, 'Shop owners'],
    ['/admin/categories', Shapes, 'Categories'],
    ['/admin/settings', Settings, 'Settings'],
  ] : [
    ['/owner/dashboard', LayoutDashboard, 'Overview'],
    ['/owner/shops', Store, 'My shops'],
    ['/owner/shops/new', PlusCircle, 'Add shop'],
    ['/owner/profile', UserRound, 'Profile'],
  ]
  return <div className="dashboard-layout">
    <aside className="dashboard-sidebar">
      <div className="dashboard-identity"><span className="dashboard-avatar">{(profile?.full_name || 'S').slice(0, 1).toUpperCase()}</span><div><strong>{profile?.full_name || t('Shop owner')}</strong><small>{t(admin ? 'Admin workspace' : 'Owner workspace')}</small></div></div>
      <nav aria-label={t(admin ? 'Admin navigation' : 'Owner navigation')} className="dashboard-nav">{links.map(([url, Icon, label]) => <NavLink key={url} to={url} end className={({ isActive }) => `dashboard-nav-link${isActive ? ' active' : ''}`}><Icon size={19} /><span>{t(label)}</span></NavLink>)}</nav>
      <div className="dashboard-sidebar-bottom"><Link className="dashboard-nav-link" to="/search"><Compass size={19} />{t('Browse shops')}</Link><button className="dashboard-nav-link" disabled={signingOut} onClick={async () => { setSigningOut(true); try { await logout(); navigate('/login') } catch (err) { toast(t(err.message || 'Unable to log out. Please try again.'), 'error') } finally { setSigningOut(false) } }}><LogOut size={19} />{t(signingOut ? 'Signing out…' : 'Log out')}</button></div>
    </aside>
    <main className="dashboard-main" id="dashboard-content">{children}</main>
  </div>
}

export function DashboardStats({ shops, owners }) {
  const { t } = useI18n()
  const stats = [
    ['Total shops', shops.length],
    ['Approved shops', shops.filter(s => s.approval_status === 'APPROVED').length],
    ['Pending shops', shops.filter(s => s.approval_status === 'PENDING').length],
    ['Rejected shops', shops.filter(s => s.approval_status === 'REJECTED').length],
    ['Open shops', shops.filter(s => s.status === 'OPEN').length],
    ['Closed shops', shops.filter(s => s.status === 'CLOSED').length],
  ]
  if (owners != null) stats.push(['Shop owners', owners])
  return <div className="stat-grid">{stats.map(([label, value]) => <div className="stat-card" key={label}><span>{t(label)}</span><strong>{value}</strong></div>)}</div>
}

export function ApprovalBadge({ status }) {
  const { t } = useI18n()
  return <span className={`badge badge-${status?.toLowerCase()}`}>{t(({ APPROVED: 'Approved', PENDING: 'Pending review', REJECTED: 'Rejected' })[status] || status)}</span>
}

export function LastUpdated({ value }) {
  const { t, language } = useI18n()
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer) }, [])
  const seconds = Math.max(0, Math.floor((now - new Date(value).getTime()) / 1000))
  const formatter = new Intl.RelativeTimeFormat(language === 'kn' ? 'kn' : 'en', { numeric: 'auto' })
  const label = !Number.isFinite(seconds) ? '—' : seconds < 60 ? t('just now') : seconds < 3600 ? formatter.format(-Math.floor(seconds / 60), 'minute') : seconds < 86400 ? formatter.format(-Math.floor(seconds / 3600), 'hour') : formatter.format(-Math.floor(seconds / 86400), 'day')
  return <small title={new Date(value).toLocaleString(language === 'kn' ? 'kn-IN' : 'en-IN')}>{t('Updated')} {Number.isFinite(seconds) ? label : '—'}</small>
}

export function DashboardLoading() {
  const { t } = useI18n()
  return <div className="dashboard-skeleton" role="status" aria-label={t('Loading shops')}><div className="skeleton" style={{ height: 90, marginBottom: 24 }} /><div className="skeleton" style={{ height: 280 }} /><span className="sr-only">{t('Loading shops')}</span></div>
}

export function DashboardDialog({ title, onClose, children, large = false, busy = false, alert = false }) {
  const titleId = useId()
  const panel = useRef(null)
  useEffect(() => {
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const target = panel.current?.querySelector('button:not([disabled]), input:not([disabled]), [tabindex="0"]') || panel.current
    target?.focus()
    return () => { document.body.style.overflow = overflow; previous?.focus?.() }
  }, [])
  const keydown = e => {
    if (e.key === 'Escape' && !busy) onClose()
    if (e.key !== 'Tab') return
    const nodes = [...panel.current.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')].filter(node => node.offsetParent !== null)
    if (!nodes.length) { e.preventDefault(); panel.current.focus(); return }
    const first = nodes[0], last = nodes[nodes.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
  }
  return <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget && !busy) onClose() }}><section ref={panel} tabIndex={-1} role={alert ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby={titleId} className={`modal-card${large ? ' modal-large' : ''}`} onKeyDown={keydown}><h2 id={titleId}>{title}</h2>{children}</section></div>
}

export function ConfirmDialog({ title, message, actionLabel, onConfirm, onCancel, pending, children, destructive = false }) {
  const { t } = useI18n()
  return <DashboardDialog title={title} onClose={onCancel} busy={pending} alert><p>{message}</p>{children}<div className="row modal-actions"><button autoFocus className="button secondary" disabled={pending} onClick={onCancel}>{t('Cancel')}</button><button className={`button ${destructive ? 'danger' : 'primary'}`} disabled={pending} onClick={onConfirm}>{pending ? t('Saving…') : actionLabel}</button></div></DashboardDialog>
}
