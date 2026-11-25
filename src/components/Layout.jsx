import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Store, Menu, X, Globe2, MapPin, Heart, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18n';
import { isConfigured } from '../lib/supabase';

export function Brand() { const { t } = useI18n(); return <Link to="/" className="brand" aria-label={t('ShopNear home')}><span className="brand-icon"><Store size={23} strokeWidth={1.8} /></span><span>Shop<span className="brand-near">Near</span><span className="brand-period">.</span></span></Link>; }
export default function Layout() {
  const { t, language, setLanguage } = useI18n(); const { user, profile } = useAuth(); const [menu, setMenu] = useState(false);
  return <><a href="#main-content" className="skip-link">{t('Skip to content')}</a>
    {!isConfigured && <div className="demo-bar"><span>{t('Interactive demo · Sample shops, not live business information.')}</span><Link to="/login">{t('Explore dashboards')}</Link></div>}
    <header className="site-header"><div className="container header-inner"><Brand />
      <nav className={`main-nav ${menu ? 'is-visible' : ''}`} aria-label={t('Main navigation')} onClick={() => setMenu(false)}>
        <NavLink to="/search">{t('Explore shops')}</NavLink><NavLink to="/categories">{t('Categories')}</NavLink><NavLink to="/about">{t('How it works')}</NavLink>
        {user ? <NavLink className="nav-mobile-only" to={profile?.role === 'admin' ? '/admin/dashboard' : '/owner/dashboard'}>{t('Dashboard')}</NavLink> : <><NavLink className="nav-mobile-only" to="/login">{t('Log in')}</NavLink><NavLink className="nav-mobile-only" to="/register">{t('List your shop')}</NavLink></>}
      </nav>
      <div className="header-actions"><button className="language-switch" onClick={() => setLanguage(language === 'en' ? 'kn' : 'en')} aria-label={t(language === 'en' ? 'Switch to Kannada' : 'Switch to English')}><Globe2 size={16} /><span>{language === 'en' ? 'ಕನ್ನಡ' : 'English'}</span></button>{user ? <Link to={profile?.role === 'admin' ? '/admin/dashboard' : '/owner/dashboard'} className="button primary header-cta"><LayoutDashboard size={16} />{t('Dashboard')}</Link> : <><Link to="/login" className="sign-in-link">{t('Log in')}</Link><Link to="/register" className="button primary header-cta"><Store size={16} />{t('List your shop')}</Link></>}<button className="menu-toggle icon-button" aria-label={t('Toggle menu')} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button></div></div></header>
    <main id="main-content"><Outlet /></main>
    <footer className="site-footer"><div className="container footer-top"><div><Brand /><p>{t('A little closer to your neighborhood.')}</p></div><div className="footer-links"><Link to="/search">{t('Explore shops')}</Link><Link to="/about">{t('How it works')}</Link><Link to="/register">{t('For shop owners')}</Link></div><span className="footer-local"><MapPin size={17} />{t('Local shops. Real connections.')}</span></div><div className="container footer-bottom"><span>© {new Date().getFullYear()} ShopNear. {t('Made for your neighborhood.')}</span><span>{t('Shop local. Support a dream.')} <Heart size={13} /></span></div></footer>
  </>;
}
