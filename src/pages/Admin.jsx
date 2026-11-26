import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Check, X, Eye, Pencil, Trash2, Plus, ShieldCheck, Store, MapPin, Users, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18n'
import { useToast } from '../context/ToastContext'
import { useShops } from '../hooks/useShops'
import { api, STALE_SHOP_MESSAGE } from '../lib/api'
import DashboardShell, { DashboardStats, ApprovalBadge, DashboardLoading, ConfirmDialog, DashboardDialog, LastUpdated } from '../components/DashboardShell'
import ShopForm from '../components/ShopForm'

export default function Admin() {
  const { pathname } = useLocation()
  const { profile, isDemo } = useAuth()
  const { t, language } = useI18n()
  const { toast } = useToast()
  const { shops, categories, loading, error, refresh } = useShops('admin')
  const [profiles, setProfiles] = useState([])
  const [profilesError, setProfilesError] = useState('')
  const [profilesLoading, setProfilesLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [approvalFilter, setApprovalFilter] = useState('ALL')
  const [review, setReview] = useState(null)
  const [edit, setEdit] = useState(null)
  const [editingBusy, setEditingBusy] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [categoryName, setCategoryName] = useState('')
  const [editingCategory, setEditingCategory] = useState(null)
  const [categoryError, setCategoryError] = useState('')
  const loadProfiles = async () => {
    setProfilesLoading(true); setProfilesError('')
    try { setProfiles(await api.getProfiles()) } catch (err) { setProfilesError(t(err.message || 'Unable to load shop owners.')) } finally { setProfilesLoading(false) }
  }
  useEffect(() => { loadProfiles() }, [])
  useEffect(() => { setQuery(''); setApprovalFilter('ALL') }, [pathname])
  useEffect(() => { setReview(current => current ? shops.find(shop => shop.id === current.id) || null : null) }, [shops])
  const owners = profiles.filter(person => person.role === 'shop_owner')
  const pendingShops = shops.filter(shop => shop.approval_status === 'PENDING')
  const overview = pathname === '/admin/dashboard' || pathname === '/admin'
  const approvals = pathname === '/admin/approvals'
  const allShops = pathname === '/admin/shops'
  const ownersPage = pathname === '/admin/owners'
  const categoriesPage = pathname === '/admin/categories'
  const date = value => new Date(value).toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  const categoryFor = shop => shop.category || categories.find(category => category.id === shop.category_id)?.name || 'Other'
  const confirmAction = (type, item) => { setReason(''); setConfirm({ type, item }) }
  const executeAction = async () => {
    if (!confirm) return
    const current = (confirm.type === 'category' ? categories : shops).find(item => item.id === confirm.item.id)
    if (!current || JSON.stringify(current) !== JSON.stringify(confirm.item)) {
      setConfirm(null)
      toast(t('Shop information changed. Review it before continuing.'), 'error')
      return
    }
    setPending(true)
    try {
      if (confirm.type === 'approve') await api.moderateShop(confirm.item.id, 'APPROVED', null, confirm.item.updated_at)
      else if (confirm.type === 'reject') await api.moderateShop(confirm.item.id, 'REJECTED', reason.trim() || null, confirm.item.updated_at)
      else if (confirm.type === 'toggle') await api.setShopActive(confirm.item.id, !confirm.item.is_active)
      else if (confirm.type === 'delete') await api.deleteShop(confirm.item.id)
      else if (confirm.type === 'category') await api.deleteCategory(confirm.item.id)
      await refresh()
      setConfirm(null); setReview(null)
      toast(t('Changes saved.'), 'success')
    } catch (err) {
      if (err.message === STALE_SHOP_MESSAGE) { setConfirm(null); setReview(null); await refresh() }
      toast(t(err.message || 'Unable to save changes.'), 'error')
    } finally { setPending(false) }
  }
  const saveCategory = async e => {
    e.preventDefault(); setCategoryError('')
    if (!categoryName.trim()) { setCategoryError(t('Enter a category name.')); return }
    if (categories.some(category => category.name.toLowerCase() === categoryName.trim().toLowerCase() && category.id !== editingCategory?.id)) { setCategoryError(t('This category already exists.')); return }
    setPending(true)
    try { await api.saveCategory({ ...(editingCategory ? { id: editingCategory.id } : {}), name: categoryName.trim() }); await refresh(); setCategoryName(''); setEditingCategory(null); toast(t('Category saved.'), 'success') } catch (err) { setCategoryError(t(err.message || 'Unable to save category.')) } finally { setPending(false) }
  }
  const tableShops = (approvals || overview ? pendingShops : shops).filter(shop => (approvalFilter === 'ALL' || shop.approval_status === approvalFilter) && `${shop.shop_name} ${shop.owner_name} ${shop.mobile_number} ${shop.village} ${shop.district}`.toLowerCase().includes(query.toLowerCase()))
  const renderTable = list => list.length ? <div className="table-wrap card"><table className="data-table"><thead><tr><th>{t('Shop / Owner')}</th><th>{t('Category')}</th><th>{t('Location')}</th><th>{t('Mobile')}</th><th>{t('Submitted')}</th><th>{t('Approval')}</th><th>{t('Actions')}</th></tr></thead><tbody>{list.map(shop => <tr key={shop.id}><td><strong>{shop.shop_name}</strong><small>{shop.owner_name || profiles.find(person => person.id === shop.owner_id)?.full_name || '—'}</small>{allShops && <span className={`badge badge-${shop.status.toLowerCase()}`}>{t(shop.status === 'OPEN' ? 'Open' : 'Closed')}</span>}</td><td>{t(categoryFor(shop))}</td><td>{shop.village}<small>{shop.district}, {shop.state}</small></td><td><a href={`tel:${shop.mobile_number}`}>{shop.mobile_number}</a></td><td>{date(shop.created_at)}</td><td><ApprovalBadge status={shop.approval_status} />{!shop.is_active && <span className="badge badge-closed">{t('Disabled')}</span>}</td><td><div className="table-actions"><button className="icon-button" title={t('View shop')} aria-label={`${t('View shop')}: ${shop.shop_name}`} onClick={() => setReview(shop)}><Eye size={17} /></button>{shop.approval_status === 'PENDING' ? <><button className="icon-button action-approve" title={t('Approve')} aria-label={`${t('Approve')}: ${shop.shop_name}`} onClick={() => confirmAction('approve', shop)}><Check size={17} /></button><button className="icon-button action-reject" title={t('Reject')} aria-label={`${t('Reject')}: ${shop.shop_name}`} onClick={() => confirmAction('reject', shop)}><X size={17} /></button></> : null}{allShops && <><button className="icon-button" title={t('Edit shop')} aria-label={`${t('Edit shop')}: ${shop.shop_name}`} onClick={() => setEdit(shop)}><Pencil size={17} /></button><button className="button secondary small" onClick={() => confirmAction('toggle', shop)}>{t(shop.is_active ? 'Disable' : 'Enable')}</button><button className="icon-button action-reject" title={t('Remove shop')} aria-label={`${t('Remove shop')}: ${shop.shop_name}`} onClick={() => confirmAction('delete', shop)}><Trash2 size={17} /></button></>}</div></td></tr>)}</tbody></table></div> : <div className="empty-state card"><ShieldCheck size={34} /><h2>{t(approvals || overview ? 'All caught up' : 'No shops found')}</h2><p>{t(approvals || overview ? 'New shop submissions will appear here for review.' : 'Try another search or filter.')}</p></div>
  let content
  if (loading) content = <DashboardLoading />
  else if (error) content = <div className="empty-state"><h2>{t('Unable to load shops')}</h2><p>{error.message || String(error)}</p><button className="button secondary" onClick={refresh}>{t('Try again')}</button></div>
  else if (overview || approvals || allShops) content = <>
    <div className="page-heading"><div><p className="eyebrow">{t('A TRUSTED LOCAL DIRECTORY')}</p><h1>{t(overview ? 'Admin overview' : approvals ? 'Shop approvals' : 'All shops')}</h1><p>{t(overview ? 'Keep your community connected to accurate, reliable shop information.' : approvals ? 'Review each shop before it appears in the public directory.' : 'Manage shop details, visibility, and approval status.')}</p></div><button className="button secondary" onClick={refresh}><RefreshCw size={17} />{t('Refresh')}</button></div>
    {isDemo && <div className="notice">{t('Demo workspace. Changes are saved in this browser only.')}</div>}
    {overview && <DashboardStats shops={shops} owners={profilesLoading || profilesError ? undefined : owners.length} />}
    <div className="section-heading"><h2>{t(overview || approvals ? 'Waiting for your review' : 'Shop directory')} <span className="count-pill">{tableShops.length}</span></h2>{overview ? <Link className="text-link" to="/admin/approvals">{t('View all approvals')}</Link> : <div className="row"><label className="field"><span className="sr-only">{t('Search shops')}</span><input className="input" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t('Search shops')} /></label>{allShops && <label className="field"><span className="sr-only">{t('Approval status')}</span><select className="select" value={approvalFilter} onChange={e => setApprovalFilter(e.target.value)}><option value="ALL">{t('All approval statuses')}</option><option value="PENDING">{t('Pending review')}</option><option value="APPROVED">{t('Approved')}</option><option value="REJECTED">{t('Rejected')}</option></select></label>}</div>}</div>
    {renderTable(overview ? tableShops.slice(0, 5) : tableShops)}
  </>
  else if (ownersPage) content = <><div className="page-heading"><div><h1>{t('Shop owners')}</h1><p>{t('The people bringing your local directory to life.')}</p></div><button className="button secondary" onClick={loadProfiles}><RefreshCw size={17} />{t('Refresh')}</button></div><label className="field dashboard-search"><span className="sr-only">{t('Search owners')}</span><input className="input" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t('Search owners')} /></label>{profilesLoading ? <DashboardLoading /> : profilesError ? <div className="notice error" role="alert">{profilesError}</div> : <div className="table-wrap card"><table className="data-table"><thead><tr><th>{t('Owner')}</th><th>{t('Email address')}</th><th>{t('Mobile')}</th><th>{t('Shops')}</th><th>{t('Registered')}</th></tr></thead><tbody>{owners.filter(owner => `${owner.full_name} ${owner.email} ${owner.mobile_number}`.toLowerCase().includes(query.toLowerCase())).map(owner => <tr key={owner.id}><td><strong>{owner.full_name || '—'}</strong></td><td>{owner.email}</td><td>{owner.mobile_number || '—'}</td><td>{shops.filter(shop => shop.owner_id === owner.id).length}</td><td>{date(owner.created_at)}</td></tr>)}</tbody></table>{!owners.length && <div className="empty-state"><Users size={30} /><p>{t('No shop owners have registered yet.')}</p></div>}</div>}</>
  else if (categoriesPage) content = <><div className="page-heading"><div><h1>{t('Categories')}</h1><p>{t('Organise shops so customers can find what they need.')}</p></div></div><form className="card form-section category-form" onSubmit={saveCategory}><label className="field"><span>{t(editingCategory ? 'Edit category' : 'New category')}</span><input className="input" value={categoryName} onChange={e => setCategoryName(e.target.value)} maxLength={60} required placeholder={t('Category name')} /></label><button className="button primary" disabled={pending}><Plus size={17} />{t(pending ? 'Saving…' : editingCategory ? 'Save category' : 'Add category')}</button>{editingCategory && <button type="button" className="button secondary" onClick={() => { setCategoryName(''); setEditingCategory(null); setCategoryError('') }}>{t('Cancel')}</button>}{categoryError && <div className="notice error span-2" role="alert">{categoryError}</div>}</form><div className="table-wrap card"><table className="data-table"><thead><tr><th>{t('Category')}</th><th>{t('Shops')}</th><th>{t('Actions')}</th></tr></thead><tbody>{categories.map(category => <tr key={category.id}><td><strong>{t(category.name)}</strong></td><td>{shops.filter(shop => shop.category_id === category.id).length}</td><td><div className="table-actions"><button className="icon-button" aria-label={`${t('Edit category')}: ${category.name}`} onClick={() => { setCategoryName(category.name); setEditingCategory(category); setCategoryError('') }}><Pencil size={17} /></button><button className="icon-button action-reject" aria-label={`${t('Delete category')}: ${category.name}`} onClick={() => confirmAction('category', category)} disabled={shops.some(shop => shop.category_id === category.id)} title={t(shops.some(shop => shop.category_id === category.id) ? 'Move shops to another category before deleting it.' : 'Delete category')}><Trash2 size={17} /></button></div></td></tr>)}</tbody></table></div></>
  else content = <><div className="page-heading"><div><h1>{t('Workspace settings')}</h1><p>{t('Your account and directory configuration.')}</p></div></div><section className="card form-section stack"><div className="section-heading"><h2>{t('Administrator account')}</h2><ShieldCheck size={24} /></div><dl className="detail-list"><div><dt>{t('Full name')}</dt><dd>{profile?.full_name}</dd></div><div><dt>{t('Email address')}</dt><dd>{profile?.email}</dd></div><div><dt>{t('Role')}</dt><dd>{t('Administrator')}</dd></div><div><dt>{t('Workspace')}</dt><dd>{t(isDemo ? 'Demo workspace' : 'Live workspace')}</dd></div></dl><p className="notice">{t('Only approved, active shops are visible to visitors. Owners cannot approve their own shops or change account roles.')}</p><Link className="button secondary" to="/owner/profile">{t('Edit profile')}</Link></section></>
  const actionText = confirm && ({ approve: 'Approve shop', reject: 'Reject shop', toggle: confirm.item.is_active ? 'Disable shop' : 'Enable shop', delete: 'Remove shop', category: 'Delete category' })[confirm.type]
  const actionMessage = confirm && ({ approve: 'This shop will become visible to everyone in the directory if it is active.', reject: 'The shop will be hidden from the public directory. You can include a reason for the owner.', toggle: confirm.item.is_active ? 'This shop will be hidden from the public directory until you enable it again.' : 'This shop will appear in the directory if it has been approved.', delete: 'This permanently removes the shop record. This action cannot be undone.', category: 'This permanently removes this unused category.' })[confirm.type]
  return <DashboardShell admin>{content}
    {review && !confirm && <DashboardDialog title={review.shop_name} onClose={() => setReview(null)} large><div className="review-shop stack">{review.shop_image_url && <img className="review-shop-image" src={review.shop_image_url} alt={review.shop_name} />}<div className="row"><ApprovalBadge status={review.approval_status} /><span className={`badge badge-${review.status.toLowerCase()}`}>{t(review.status === 'OPEN' ? 'Open' : 'Closed')}</span><LastUpdated value={review.status_updated_at} /></div><p>{review.description}</p><dl className="detail-list"><div><dt>{t('Owner name')}</dt><dd>{review.owner_name}</dd></div><div><dt>{t('Category')}</dt><dd>{t(categoryFor(review))}</dd></div><div><dt>{t('Mobile number')}</dt><dd><a href={`tel:${review.mobile_number}`}>{review.mobile_number}</a></dd></div><div><dt>{t('Full address')}</dt><dd>{review.full_address}</dd></div><div><dt>{t('Location')}</dt><dd>{review.village}, {review.taluk}, {review.district}, {review.state}</dd></div><div><dt>{t('Business hours')}</dt><dd>{review.opening_time?.slice(0, 5)} – {review.closing_time?.slice(0, 5)}</dd></div><div><dt>{t('Submitted')}</dt><dd>{date(review.created_at)}</dd></div></dl>{review.rejection_reason && <p className="notice error">{review.rejection_reason}</p>}<div className="row"><a className="button secondary" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${review.latitude},${review.longitude}`)}`} target="_blank" rel="noreferrer"><MapPin size={16} />{t('View location')}</a><button className="button secondary" onClick={() => setReview(null)}>{t('Close')}</button>{review.approval_status !== 'APPROVED' && <button className="button primary" onClick={() => confirmAction('approve', review)}><Check size={16} />{t('Approve')}</button>}{review.approval_status !== 'REJECTED' && <button className="button danger" onClick={() => confirmAction('reject', review)}>{t('Reject')}</button>}</div></div></DashboardDialog>}
    {edit && <DashboardDialog title={t('Edit shop')} onClose={() => setEdit(null)} busy={editingBusy} large><ShopForm key={edit.id} initialShop={edit} categories={categories} onBusyChange={setEditingBusy} onCancel={() => setEdit(null)} onSaved={async () => { await refresh(); setEdit(null) }} /></DashboardDialog>}
    {confirm && <ConfirmDialog title={`${t(actionText)}: ${confirm.item.shop_name || confirm.item.name}`} message={t(actionMessage)} actionLabel={t(actionText)} onConfirm={executeAction} onCancel={() => setConfirm(null)} pending={pending} destructive={['reject', 'delete', 'category'].includes(confirm.type)}>{confirm.type === 'reject' && <label className="field"><span>{t('Reason for rejection (optional)')}</span><textarea className="textarea" maxLength={1000} rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder={t('Explain what the owner needs to change.')} /></label>}</ConfirmDialog>}
  </DashboardShell>
}
