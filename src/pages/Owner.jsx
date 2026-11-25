import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Plus, MapPin, Pencil, ExternalLink, Store, Check, CircleHelp, Save } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18n'
import { useToast } from '../context/ToastContext'
import { useShops } from '../hooks/useShops'
import { api } from '../lib/api'
import DashboardShell, { DashboardStats, ApprovalBadge, DashboardLoading, LastUpdated } from '../components/DashboardShell'
import ShopForm from '../components/ShopForm'

function ProfileForm() {
  const { profile, user, refreshProfile } = useAuth()
  const { t } = useI18n()
  const { toast } = useToast()
  const [name, setName] = useState(profile?.full_name || '')
  const [mobile, setMobile] = useState(profile?.mobile_number || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { setName(profile?.full_name || ''); setMobile(profile?.mobile_number || '') }, [profile])
  const save = async e => {
    e.preventDefault(); setError('')
    if (!name.trim()) { setError(t('Enter your full name.')); return }
    if (mobile && (mobile.replace(/\D/g, '').length < 10 || mobile.replace(/\D/g, '').length > 15)) { setError(t('Enter a valid mobile number with 10 to 15 digits.')); return }
    setSaving(true)
    try { await api.updateProfile({ full_name: name.trim(), mobile_number: mobile.trim() }); await refreshProfile(); toast(t('Profile updated.'), 'success') } catch (err) { setError(t(err.message || 'Unable to save your profile.')) } finally { setSaving(false) }
  }
  return <><div className="page-heading"><div><h1>{t('Your profile')}</h1><p>{t('Keep your contact information up to date.')}</p></div></div><form className="card form-section stack" onSubmit={save}>{error && <p className="notice error" role="alert">{error}</p>}<div className="form-grid"><label className="field"><span>{t('Full name')}</span><input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={100} autoComplete="name" /></label><label className="field"><span>{t('Mobile number')}</span><input className="input" value={mobile} onChange={e => setMobile(e.target.value)} type="tel" autoComplete="tel" maxLength={20} /></label><label className="field span-2"><span>{t('Email address')}</span><input className="input" value={profile?.email || user?.email || ''} disabled /><small>{t('Your email is used to sign in to your account.')}</small></label></div><div><button className="button primary" disabled={saving}><Save size={18} />{t(saving ? 'Saving…' : 'Save profile')}</button></div></form></>
}

export default function Owner() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { profile, isDemo } = useAuth()
  const { t } = useI18n()
  const { toast } = useToast()
  const { shops, categories, loading, error, refresh } = useShops('owner')
  const [busyId, setBusyId] = useState(null)
  const [query, setQuery] = useState('')
  const isOverview = pathname === '/owner/dashboard' || pathname === '/owner'
  const isNew = pathname === '/owner/shops/new'
  const editId = pathname.match(/^\/owner\/shops\/([^/]+)\/edit\/?$/)?.[1]
  const currentShop = editId ? shops.find(shop => shop.id === editId) : null
  const changeStatus = async shop => {
    setBusyId(shop.id)
    try { await api.setStatus(shop.id, shop.status === 'OPEN' ? 'CLOSED' : 'OPEN'); await refresh(); toast(t('Shop status updated.'), 'success') } catch (err) { toast(t(err.message || 'Unable to update shop status.'), 'error') } finally { setBusyId(null) }
  }
  const visibleShops = shops.filter(shop => `${shop.shop_name} ${shop.village} ${shop.district}`.toLowerCase().includes(query.toLowerCase()))
  let content
  if (pathname === '/owner/profile') content = <ProfileForm />
  else if (loading) content = <DashboardLoading />
  else if (error) content = <div className="empty-state"><h2>{t('Unable to load your shops')}</h2><p>{error.message || String(error)}</p><button className="button secondary" onClick={refresh}>{t('Try again')}</button></div>
  else if (isNew || editId) content = <><div className="page-heading"><div><h1>{t(isNew ? 'Add your shop' : 'Edit shop')}</h1><p>{t('A few details bring your business closer to your neighbourhood.')}</p></div></div>{!isNew && !currentShop ? <div className="empty-state"><h2>{t('Shop not found')}</h2><Link to="/owner/shops" className="button secondary">{t('Back to my shops')}</Link></div> : <ShopForm key={editId || 'new'} initialShop={currentShop} categories={categories} onCancel={() => navigate('/owner/shops')} onSaved={async () => { await refresh(); navigate('/owner/shops') }} />}</>
  else content = <>
    <div className="page-heading"><div><p className="eyebrow">{t('YOUR BUSINESS, CONNECTED')}</p><h1>{isOverview ? `${t('Hello')}, ${(profile?.full_name || t('Shop owner')).split(' ')[0]}.` : t('My shops')}</h1><p>{t(isOverview ? 'A little update makes a big difference to your neighbours.' : 'One account. All your shops, in one place.')}</p></div><Link className="button primary" to="/owner/shops/new"><Plus size={18} />{t('Add shop')}</Link></div>
    {isDemo && <div className="notice">{t('Demo workspace. Changes are saved in this browser only.')}</div>}
    {isOverview && <DashboardStats shops={shops} />}
    <div className="section-heading"><div><h2>{t(isOverview ? 'Your shops at a glance' : 'Manage your shops')}</h2><p>{t('Keep your open or closed status accurate throughout the day.')}</p></div>{!isOverview && <label className="field dashboard-search"><span className="sr-only">{t('Search your shops')}</span><input type="search" className="input" placeholder={t('Search your shops')} value={query} onChange={e => setQuery(e.target.value)} /></label>}</div>
    {!visibleShops.length ? <div className="empty-state card"><Store size={34} /><h2>{t(query ? 'No matching shops' : 'Your next customer is nearby')}</h2><p>{t(query ? 'Try a different shop name or location.' : 'Register your first shop and help your neighbourhood find you.')}</p>{!query && <Link to="/owner/shops/new" className="button primary"><Plus size={18} />{t('Add your first shop')}</Link>}</div> : <div className="owner-shop-list">{visibleShops.map(shop => <article className="card owner-shop-card" key={shop.id}>
      <div className="owner-shop-summary"><div className="owner-shop-image">{shop.shop_image_url ? <img src={shop.shop_image_url} alt="" /> : <Store size={30} />}</div><div className="owner-shop-info"><div className="row"><h3>{shop.shop_name}</h3><ApprovalBadge status={shop.approval_status} />{!shop.is_active && <span className="badge badge-closed">{t('Disabled')}</span>}</div><p>{t(shop.category || categories.find(c => c.id === shop.category_id)?.name || 'Other')}</p><span className="location-line"><MapPin size={15} />{shop.village}, {shop.district}</span></div></div>
      {shop.approval_status === 'REJECTED' && <div className="notice error">{t('Your shop needs a few changes before approval.')} {shop.rejection_reason && <strong>{shop.rejection_reason}</strong>}</div>}
      {shop.approval_status === 'PENDING' && <div className="notice">{t('Under review. Your shop will appear in search after admin approval.')}</div>}
      <div className="owner-shop-controls"><div><span className={`badge badge-${shop.status.toLowerCase()}`}>{shop.status === 'OPEN' && <Check size={14} />}{t(shop.status === 'OPEN' ? 'Open' : 'Closed')}</span><LastUpdated value={shop.status_updated_at} /></div><div className="row"><Link className="button secondary small" to={`/owner/shops/${shop.id}/edit`}><Pencil size={15} />{t('Edit shop')}</Link><Link className="button secondary small" to={`/shop/${shop.id}`}><ExternalLink size={15} />{t('View shop')}</Link><button className={`button small ${shop.status === 'OPEN' ? 'secondary' : 'primary'}`} onClick={() => changeStatus(shop)} disabled={busyId === shop.id || !shop.is_active}>{t(busyId === shop.id ? 'Updating…' : shop.status === 'OPEN' ? 'Mark closed' : 'Mark open')}</button></div></div>
    </article>)}</div>}
    {isOverview && <div className="dashboard-tip"><CircleHelp size={22} /><div><strong>{t('A quick update goes a long way')}</strong><p>{t('Your status updates reach customers automatically. Set your shop to closed when you leave for the day.')}</p></div></div>}
  </>
  return <DashboardShell>{content}</DashboardShell>
}
