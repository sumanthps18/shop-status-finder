import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, MapPin, ShieldCheck, Store, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18n';
import { useToast } from '../context/ToastContext';

function friendlyError(error) {
  const message = error?.message || '';
  if (/invalid login|invalid credentials/i.test(message)) return 'The email or password is incorrect.';
  if (/email not confirmed/i.test(message)) return 'Please confirm your email before signing in.';
  if (/already registered|already exists/i.test(message)) return 'An account with this email already exists.';
  if (/rate limit|too many|after \d+ seconds/i.test(message)) return 'Too many attempts. Please wait a moment and try again.';
  if (/network|fetch/i.test(message)) return 'Unable to connect. Check your internet connection and try again.';
  if (/expired|invalid.*token|session.*missing/i.test(message)) return 'This link has expired. Please request a new password reset email.';
  if (/password.*different|same_password/i.test(message)) return 'Choose a password different from your current password.';
  return 'We could not complete your request. Please try again.';
}

export default function Auth() {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const auth = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const mode = pathname === '/register' ? 'register' : pathname === '/forgot-password' ? 'forgot' : pathname === '/reset-password' ? 'reset' : 'login';
  const [form, setForm] = useState({ full_name: '', mobile_number: '', email: '', password: '', confirm: '' });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const set = (field) => (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));

  useEffect(() => { setError(''); setSuccess(''); setForm({ full_name: '', mobile_number: '', email: '', password: '', confirm: '' }); }, [mode]);
  useEffect(() => {
    if (!['login', 'register'].includes(mode) || !auth.profile || auth.loading) return;
    const fallback = auth.profile.role === 'admin' ? '/admin/dashboard' : auth.profile.role === 'shop_owner' ? '/owner/dashboard' : '/';
    const requested = typeof state?.from === 'string' ? state.from : state?.from?.pathname;
    const safeDestination = typeof requested === 'string' && ((['shop_owner', 'admin'].includes(auth.profile.role) && requested.startsWith('/owner/')) || (auth.profile.role === 'admin' && requested.startsWith('/admin/'))) ? requested : fallback;
    navigate(safeDestination, { replace: true });
  }, [auth.profile, auth.loading, mode, navigate, state]);

  async function submit(event) {
    event.preventDefault(); setError(''); setSuccess('');
    if (['register', 'reset'].includes(mode) && form.password !== form.confirm) { setError('The passwords do not match.'); return; }
    if (mode === 'register' && !form.full_name.trim()) { setError('Enter your full name.'); return; }
    if (mode === 'register' && (!/^[+\d][\d\s()-]{8,19}$/.test(form.mobile_number.trim()) || form.mobile_number.replace(/\D/g, '').length < 10 || form.mobile_number.replace(/\D/g, '').length > 15)) { setError('Enter a valid mobile number.'); return; }
    setPending(true);
    try {
      if (mode === 'login') await auth.login(form.email, form.password);
      if (mode === 'register') {
        const result = await auth.register(form);
        if (!result.session) setSuccess('Check your email to confirm your account, then sign in.');
      }
      if (mode === 'forgot') {
        await auth.resetPassword(form.email);
        setSuccess('If an account exists, a password reset link has been sent to your email.');
      }
      if (mode === 'reset') {
        await auth.updatePassword(form.password);
        toast(t('Your password has been updated.'), 'success');
        navigate(auth.profile?.role === 'admin' ? '/admin/dashboard' : auth.profile?.role === 'shop_owner' ? '/owner/dashboard' : '/', { replace: true });
      }
    } catch (failure) { setError(friendlyError(failure)); }
    finally { setPending(false); }
  }

  async function preview(role) {
    setPending(true); setError('');
    try {
      const selected = await auth.demoLogin(role);
      const requested = typeof state?.from === 'string' ? state.from : state?.from?.pathname;
      const allowed = typeof requested === 'string' && (requested.startsWith('/owner/') || (selected.role === 'admin' && requested.startsWith('/admin/')));
      navigate(allowed ? requested : selected.role === 'admin' ? '/admin/dashboard' : '/owner/dashboard', { replace: true });
    }
    catch { setError('We could not complete your request. Please try again.'); }
    finally { setPending(false); }
  }

  const title = { login: 'Welcome back', register: 'Bring your shop closer', forgot: 'Forgot your password?', reset: 'Choose a new password' }[mode];
  const subtitle = {
    login: 'Sign in to keep your neighborhood in the know.',
    register: 'Create an owner account and help customers find you.',
    forgot: 'Enter your email and we will send you a reset link.',
    reset: 'Use a strong password with at least 8 characters.',
  }[mode];
  const passwordField = ['login', 'register', 'reset'].includes(mode);

  return <div className="auth-page">
    <aside className="auth-aside">
      <div className="auth-art"><Store size={46} strokeWidth={1.5} /><span className="auth-art-pin"><MapPin size={22} /></span></div>
      <span className="eyebrow">{t('YOUR NEIGHBORHOOD, CONNECTED')}</span>
      <h2>{t('A little update. A better day.')}</h2>
      <p>{t('Let people know you are open before they step out. Manage all your shops from one simple dashboard.')}</p>
      <ul className="auth-benefits">
        <li><Check size={18} />{t('Instant status updates')}</li>
        <li><Check size={18} />{t('Multiple shops, one account')}</li>
        <li><Check size={18} />{t('Free to discover. Simple to manage.')}</li>
      </ul>
      <div className="auth-trust"><ShieldCheck size={19} /><span>{t('Every listed shop is reviewed before it goes live.')}</span></div>
    </aside>
    <section className="auth-card">
      <div className="auth-icon"><UserRound size={24} /></div>
      <h1>{t(title)}</h1><p className="muted">{t(subtitle)}</p>
      {auth.isDemo && <div className="notice">{t('Demo preview')}: {t('Explore with sample data. Connect Supabase to enable real accounts.')}</div>}
      {error && <div className="notice error-text" role="alert">{t(error)}</div>}
      {auth.authError && <div className="notice error-text" role="alert"><p>{t('Your profile could not be loaded. Please try again.')}</p><button type="button" className="button secondary" onClick={() => auth.refreshProfile().catch(() => setError('Your profile could not be loaded. Please try again.'))}>{t('Try again')}</button></div>}
      {success && <div className="notice notice-success" role="status"><Check size={18} />{t(success)}</div>}
      {mode === 'reset' && !auth.user && !auth.loading ? <div className="notice"><p>{t('Open the secure link in your password reset email to continue.')}</p><Link to="/forgot-password">{t('Request a new reset link')}</Link></div> : <form onSubmit={submit} className="stack auth-form">
        {mode === 'register' && <>
          <label className="field">{t('Full name')}<input className="input" required name="name" autoComplete="name" maxLength={100} value={form.full_name} onChange={set('full_name')} placeholder={t('Your full name')} /></label>
          <label className="field">{t('Mobile number')}<input className="input" required name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={18} value={form.mobile_number} onChange={set('mobile_number')} placeholder="98765 43210" /></label>
        </>}
        {mode !== 'reset' && <label className="field">{t('Email address')}<input className="input" required name="email" type="email" autoComplete="email" maxLength={254} value={form.email} onChange={set('email')} placeholder="you@example.com" /></label>}
        {passwordField && <label className="field">{t(mode === 'reset' ? 'New password' : 'Password')}<span className="password-field"><input className="input" required name="password" type={showPassword ? 'text' : 'password'} minLength={mode === 'login' ? 1 : 8} maxLength={128} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={set('password')} placeholder={t(mode === 'login' ? 'Enter your password' : 'At least 8 characters')} /><button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={t(showPassword ? 'Hide password' : 'Show password')}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></span></label>}
        {['register', 'reset'].includes(mode) && <label className="field">{t('Confirm password')}<input className="input" required name="confirm-password" type={showPassword ? 'text' : 'password'} minLength={8} maxLength={128} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} placeholder={t('Repeat your password')} /></label>}
        {mode === 'login' && <div className="auth-forgot"><Link to="/forgot-password">{t('Forgot password?')}</Link></div>}
        <button className="button primary full-width" type="submit" disabled={pending || auth.isDemo || (mode === 'reset' && auth.loading)}>{t(pending ? 'Please wait…' : { login: 'Sign in', register: 'Create account', forgot: 'Send reset link', reset: 'Update password' }[mode])}</button>
        {mode === 'register' && <p className="auth-note">{t('Your shop will appear in search after an administrator approves it.')}</p>}
      </form>}
      {auth.isDemo && <div className="demo-accounts"><span className="divider-label">{t('Explore the demo')}</span><div className="row"><button className="button secondary" disabled={pending} onClick={() => preview('shop_owner')}><Store size={17} />{t('Preview owner')}</button><button className="button secondary" disabled={pending} onClick={() => preview('admin')}><ShieldCheck size={17} />{t('Preview admin')}</button></div></div>}
      <div className="auth-footer">
        {mode === 'login' ? <>{t('New to ShopNear?')} <Link to="/register">{t('Create an account')}</Link></> : <Link to="/login">{t('Back to sign in')}</Link>}
      </div>
      <Link className="auth-browse" to="/">{t('Continue browsing shops')}</Link>
    </section>
  </div>;
}
