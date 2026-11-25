import { Component, Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { I18nProvider, useI18n } from './context/I18n';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import Explore from './pages/Explore';
import { demoAllowed, isConfigured } from './lib/supabase';
const Auth = lazy(() => import('./pages/Auth'));
const Owner = lazy(() => import('./pages/Owner'));
const Admin = lazy(() => import('./pages/Admin'));
const ShopDetails = lazy(() => import('./pages/ShopDetails'));
const Info = lazy(() => import('./pages/Info'));

function RouteEffects() { const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0); document.title = `ShopNear — ${pathname.startsWith('/owner') ? 'Owner workspace' : pathname.startsWith('/admin') ? 'Admin workspace' : 'Know before you go'}`; }, [pathname]); return null; }
function Loading() { const { t } = useI18n(); return <div className="route-loading" role="status"><span className="spinner" />{t('Loading…')}</div>; }
function Guard({ admin = false, children }) {
  const { user, profile, loading, authError, refreshProfile, logout } = useAuth(); const { t } = useI18n(); const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (authError || !profile) return <div className="empty-state"><h1>{t('Unable to load your profile')}</h1><p>{t('Please try again or sign in again.')}</p><button className="button primary" onClick={() => refreshProfile().catch(() => {})}>{t('Try again')}</button><button className="button secondary" onClick={logout}>{t('Log out')}</button></div>;
  if (admin && profile.role !== 'admin') return <Navigate to="/owner/dashboard" replace />;
  if (!admin && !['shop_owner', 'admin'].includes(profile.role)) return <div className="empty-state"><h1>{t('Shop owner access required')}</h1><Link to="/">{t('Back to home')}</Link></div>;
  return children;
}
function NotFound() { const { t } = useI18n(); return <div className="empty-state container"><Store size={40} /><h1>{t('This page took a wrong turn.')}</h1><p>{t('Let’s get you back to your neighborhood.')}</p><Link to="/" className="button primary">{t('Back to home')}</Link></div>; }
function ErrorFallback() {
  const { t } = useI18n();
  return <div className="empty-state"><h1>{t('Something went wrong')}</h1><p>{t('Please reload the page to try again.')}</p><button className="button primary" onClick={() => window.location.reload()}>{t('Reload page')}</button></div>;
}
class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() { return this.state.error ? <ErrorFallback /> : this.props.children; }
}
export default function App() {
  if (!isConfigured && !demoAllowed) return <div className="setup-page"><Store size={42} /><h1>ShopNear is getting ready.</h1><p>This deployment needs its Supabase connection. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then rebuild.</p><p>For a portfolio demo, explicitly set VITE_DEMO_MODE=true.</p></div>;
  return <BrowserRouter><I18nProvider><ErrorBoundary><ToastProvider><AuthProvider><RouteEffects /><Suspense fallback={<Loading />}><Routes><Route element={<Layout />}><Route index element={<Explore />} /><Route path="search" element={<Explore />} /><Route path="shop/:id" element={<ShopDetails />} /><Route path="categories" element={<Info />} /><Route path="about" element={<Info />} />{['login', 'register', 'forgot-password', 'reset-password'].map(path => <Route key={path} path={path} element={<Auth />} />)}<Route path="owner/*" element={<Guard><Owner /></Guard>} /><Route path="admin/*" element={<Guard admin><Admin /></Guard>} /><Route path="*" element={<NotFound />} /></Route></Routes></Suspense></AuthProvider></ToastProvider></ErrorBoundary></I18nProvider></BrowserRouter>;
}
