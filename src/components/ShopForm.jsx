import { useState, useEffect, useRef } from 'react'
import { Camera, MapPin, LocateFixed, X, Save } from 'lucide-react'
import { MapContainer, TileLayer, CircleMarker, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18n'
import { useToast } from '../context/ToastContext'
import { api } from '../lib/api'

const blank = { shop_name: '', owner_name: '', mobile_number: '', category_id: '', description: '', state: 'Karnataka', district: '', taluk: '', village: '', full_address: '', latitude: '', longitude: '', opening_time: '09:00', closing_time: '21:00' }

function LocationPicker({ latitude, longitude, onSelect }) {
  const map = useMap()
  const valid = latitude !== '' && longitude !== '' && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude)) && Math.abs(Number(latitude)) <= 90 && Math.abs(Number(longitude)) <= 180
  useMapEvents({ click: e => onSelect(e.latlng.lat.toFixed(6), e.latlng.lng.toFixed(6)) })
  useEffect(() => { if (valid) map.setView([Number(latitude), Number(longitude)], map.getZoom()) }, [latitude, longitude, valid, map])
  return valid ? <CircleMarker center={[Number(latitude), Number(longitude)]} radius={10} pathOptions={{ color: '#fff', fillColor: '#17634b', fillOpacity: 1, weight: 3 }} /> : null
}

export default function ShopForm({ initialShop, categories = [], onSaved, onCancel, onBusyChange }) {
  const { user, profile } = useAuth()
  const { t } = useI18n()
  const { toast } = useToast()
  const [form, setForm] = useState(() => ({ ...blank, owner_name: profile?.full_name || '', mobile_number: profile?.mobile_number || '', ...Object.fromEntries(Object.keys(blank).map(k => [k, initialShop?.[k] ?? (k === 'owner_name' ? profile?.full_name || '' : k === 'mobile_number' ? profile?.mobile_number || '' : blank[k])])) }))
  const [imageFile, setImageFile] = useState(null)
  const [preview, setPreview] = useState(initialShop?.shop_image_url || '')
  const [removeImage, setRemoveImage] = useState(false)
  const [saving, setSaving] = useState(false)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState('')
  const active = useRef(true)
  const saveInProgress = useRef(false)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
  useEffect(() => { if (!imageFile) return; const url = URL.createObjectURL(imageFile); setPreview(url); return () => URL.revokeObjectURL(url) }, [imageFile])
  const change = e => setForm(current => ({ ...current, [e.target.name]: e.target.value }))
  const chooseLocation = (latitude, longitude) => { if (!saveInProgress.current) setForm(current => ({ ...current, latitude, longitude })) }
  const chooseImage = e => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError(t('Choose a JPG, PNG, or WebP image smaller than 5 MB.')); e.target.value = ''; return
    }
    setImageFile(file); setRemoveImage(false); setError('')
  }
  const locate = () => {
    if (!navigator.geolocation) { setError(t('Location is unavailable. Select a point on the map or enter coordinates.')); return }
    setLocating(true); setError('')
    navigator.geolocation.getCurrentPosition(position => { if (!active.current) return; chooseLocation(position.coords.latitude.toFixed(6), position.coords.longitude.toFixed(6)); setLocating(false) }, () => { if (!active.current) return; setError(t('Could not access your location. Select a point on the map or enter coordinates.')); setLocating(false) }, { timeout: 10000, enableHighAccuracy: true })
  }
  const submit = async e => {
    e.preventDefault(); setError('')
    const digits = form.mobile_number.replace(/\D/g, '')
    if (digits.length < 10 || digits.length > 15 || !/^[+\d\s()-]+$/.test(form.mobile_number)) { setError(t('Enter a valid mobile number with 10 to 15 digits.')); return }
    if (form.latitude === '' || form.longitude === '' || !Number.isFinite(Number(form.latitude)) || !Number.isFinite(Number(form.longitude)) || Math.abs(Number(form.latitude)) > 90 || Math.abs(Number(form.longitude)) > 180) { setError(t('Select a location on the map or enter valid coordinates.')); return }
    if (Object.keys(blank).some(key => !String(form[key]).trim())) { setError(t('Complete all required fields.')); return }
    saveInProgress.current = true; setSaving(true); onBusyChange?.(true)
    let uploaded
    let committed = false
    try {
      if (imageFile) uploaded = await api.uploadImage(imageFile, initialShop?.owner_id || user.id)
      const payload = { ...Object.fromEntries(Object.entries(form).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])), latitude: Number(form.latitude), longitude: Number(form.longitude), owner_id: initialShop?.owner_id || user.id, shop_image_url: uploaded?.url ?? (removeImage ? null : initialShop?.shop_image_url || null), shop_image_path: uploaded?.path ?? (removeImage ? null : initialShop?.shop_image_path || null) }
      if (initialShop?.id) payload.id = initialShop.id
      const saved = await api.saveShop(payload)
      committed = true
      if ((uploaded || removeImage) && initialShop?.shop_image_path && initialShop.shop_image_path !== uploaded?.path) {
        try { await api.deleteImage(initialShop.shop_image_path) } catch { /* A saved shop stays valid if old-image cleanup is unavailable. */ }
      }
      toast(t(initialShop ? 'Shop changes saved.' : 'Shop submitted for approval.'), 'success')
      await onSaved(saved)
    } catch (err) {
      if (!committed && uploaded?.path) { try { await api.deleteImage(uploaded.path) } catch { /* Retain the original save error. */ } }
      setError(t(err.message || 'Unable to save the shop. Please try again.'))
    } finally { saveInProgress.current = false; if (active.current) setSaving(false); onBusyChange?.(false) }
  }
  const input = (key, label, options = {}) => <label className={`field${options.wide ? ' span-2' : ''}`} key={key}><span>{t(label)} <span aria-hidden="true">*</span></span><input className="input" required name={key} value={form[key]} onChange={change} minLength={options.minLength || (options.type ? undefined : 2)} maxLength={options.maxLength || 80} type={options.type || 'text'} {...(options.type === 'number' ? { step: 'any', min: key === 'latitude' ? -90 : -180, max: key === 'latitude' ? 90 : 180 } : {})} {...(key === 'mobile_number' ? { inputMode: 'tel', autoComplete: 'tel' } : {})} placeholder={options.placeholder ? t(options.placeholder) : undefined} /></label>
  return <form className="shop-form stack" onSubmit={submit}><fieldset className="shop-form-fields stack" disabled={saving}>
    {initialShop?.approval_status === 'APPROVED' && <div className="notice">{t('Changes to shop information will be reviewed again before appearing publicly. Status changes are immediate.')}</div>}
    {error && <div className="notice error" role="alert">{error}</div>}
    <section className="card form-section"><div className="section-heading"><div><h2>{t('Basic information')}</h2><p>{t('Help your neighbours get to know your shop.')}</p></div></div><div className="form-grid">
      {input('shop_name', 'Shop name', { placeholder: 'e.g. Sri Lakshmi Stores', maxLength: 140 })}
      {input('owner_name', 'Owner name', { maxLength: 120 })}
      {input('mobile_number', 'Mobile number', { type: 'tel', maxLength: 20 })}
      <label className="field"><span>{t('Shop category')} <span aria-hidden="true">*</span></span><select className="select" name="category_id" value={form.category_id} onChange={change} required><option value="">{t('Select a category')}</option>{categories.map(category => <option key={category.id} value={category.id}>{t(category.name)}</option>)}</select></label>
      <label className="field span-2"><span>{t('Shop description')} <span aria-hidden="true">*</span></span><textarea className="textarea" name="description" value={form.description} onChange={change} required minLength={10} maxLength={1500} rows={4} placeholder={t('Tell customers what they can find at your shop.')} /><small>{form.description.length}/1500</small></label>
      <div className="field span-2"><span>{t('Shop image')}</span><div className="image-upload">{preview ? <div className="image-upload-preview"><img src={preview} alt={t('Shop image preview')} /><button className="icon-button" type="button" aria-label={t('Remove image')} onClick={() => { setImageFile(null); setPreview(''); setRemoveImage(true) }}><X size={18} /></button></div> : <Camera size={28} />}<label className="image-upload-control"><strong>{t(preview ? 'Replace shop image' : 'Upload a shop image')}</strong><small>{t('JPG, PNG, or WebP. Maximum 5 MB.')}</small><input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage} aria-label={t('Shop image')} /></label></div></div>
    </div></section>
    <section className="card form-section"><div className="section-heading"><div><h2>{t('Shop location')}</h2><p>{t('Add the address customers will use to find you.')}</p></div><MapPin size={23} /></div><div className="form-grid">
      {input('state', 'State')}{input('district', 'District')}{input('taluk', 'Taluk')}{input('village', 'Village / Area', { maxLength: 120 })}
      {input('full_address', 'Full address', { wide: true, minLength: 5, maxLength: 500 })}
      <div className="field span-2"><div className="section-heading"><span>{t('Select your shop on the map')}</span><button type="button" className="button secondary small" onClick={locate} disabled={locating}><LocateFixed size={16} />{t(locating ? 'Locating…' : 'Use my location')}</button></div><p className="field-help">{t('Click the map to place your shop. You can also enter exact coordinates below.')}</p><div className="location-picker"><MapContainer center={[Number(initialShop?.latitude) || 12.3051, Number(initialShop?.longitude) || 76.6551]} zoom={13} scrollWheelZoom={false} style={{ height: 300, width: '100%' }}><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><LocationPicker latitude={form.latitude} longitude={form.longitude} onSelect={chooseLocation} /></MapContainer></div></div>
      {input('latitude', 'Latitude', { type: 'number' })}{input('longitude', 'Longitude', { type: 'number' })}
    </div></section>
    <section className="card form-section"><div className="section-heading"><div><h2>{t('Business hours')}</h2><p>{t('Your regular hours help customers plan. Update your live status separately.')}</p></div></div><div className="form-grid">{input('opening_time', 'Opening time', { type: 'time' })}{input('closing_time', 'Closing time', { type: 'time' })}</div></section>
    <div className="row form-actions"><button type="button" className="button secondary" onClick={onCancel} disabled={saving}>{t('Cancel')}</button><button type="submit" className="button primary" disabled={saving || !categories.length}><Save size={18} />{t(saving ? 'Saving…' : initialShop ? 'Save changes' : 'Submit for approval')}</button></div>
  </fieldset></form>
}
