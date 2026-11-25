import { Link } from 'react-router-dom';
import { MapPin, Navigation, Clock3 } from 'lucide-react';
import { useI18n } from '../context/I18n';
import { directionsUrl, relativeTime, safeImageUrl } from '../lib/utils';

export function ShopStatus({ shop, compact = false }) {
  const { t, language } = useI18n();
  return <div className={`shop-status ${compact ? 'compact' : ''}`}><span className={`status-pill ${shop.status === 'OPEN' ? 'is-open' : 'is-closed'}`}><span className="status-dot" />{t(shop.status === 'OPEN' ? 'Open now' : 'Closed')}</span><span className="updated" title={new Date(shop.status_updated_at).toLocaleString(language === 'kn' ? 'kn-IN' : 'en-IN')}>{t('Updated {time}', { time: relativeTime(shop.status_updated_at, language) })}</span></div>;
}
export default function ShopCard({ shop }) {
  const { t } = useI18n();
  return <article className="shop-card">
    <Link to={`/shop/${shop.id}`} className="shop-photo" tabIndex={-1} aria-hidden="true"><img src={safeImageUrl(shop.shop_image_url)} alt="" loading="lazy" onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = '/images/shop-placeholder.svg'; }} /><span className="photo-category">{t(shop.category)}</span></Link>
    <div className="shop-card-content"><ShopStatus shop={shop} /><h3><Link to={`/shop/${shop.id}`}>{shop.shop_name}</Link></h3><p className="shop-location"><MapPin size={15} />{shop.village}, {shop.district}</p><p className="shop-description">{shop.description}</p><div className="shop-card-actions"><Link to={`/shop/${shop.id}`}>{t('View details')}</Link><a href={directionsUrl(shop)} target="_blank" rel="noreferrer"><Navigation size={15} />{t('Directions')}<span className="sr-only"> ({t('opens in a new tab')})</span></a></div></div>
  </article>;
}

export function ShopSkeletons() { return <div className="shop-grid" aria-busy="true" aria-label="Loading shops">{[1, 2, 3, 4, 5, 6].map(n => <div className="shop-card skeleton-card" key={n}><div className="skeleton skeleton-photo" /><div className="skeleton-content"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div></div>)}</div>; }
