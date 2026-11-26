import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, isConfigured, demoAllowed } from '../lib/supabase';
import { api } from '../lib/api';

const AuthContext = createContext(null);
const SESSION_KEY = 'shopnear:session';
const isDemo = demoAllowed;

function readDemoSession() {
  if (!isDemo) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY));
    if (['demo-owner', 'demo-admin'].includes(saved?.user?.id)) return saved;
  } catch { /* An unavailable or cleared browser store starts a fresh session. */ }
  return null;
}

function persistDemoSession(value) {
  try {
    if (value) localStorage.setItem(SESSION_KEY, JSON.stringify(value));
    else localStorage.removeItem(SESSION_KEY);
  } catch { /* The current session still works when storage is unavailable. */ }
}

export function AuthProvider({ children }) {
  const [initialDemo] = useState(readDemoSession);
  const [user, setUser] = useState(initialDemo?.user || null);
  const [profile, setProfile] = useState(initialDemo?.profile || null);
  const [sessionRevision, setSessionRevision] = useState(0);
  const [loading, setLoading] = useState(isConfigured);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    if (!isConfigured) return;
    let active = true;
    let authEventReceived = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      // Supabase invokes this callback while holding its auth lock. Database
      // requests run in the effect below, never inside this callback.
      authEventReceived = true;
      if (!active) return;
      setUser(session?.user || null);
      setSessionRevision((revision) => revision + 1);
      setProfile(null);
      setAuthError(null);
      setLoading(Boolean(session?.user));
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active || authEventReceived) return;
      if (error) setAuthError(error.message);
      setUser(data?.session?.user || null);
      setLoading(Boolean(data?.session?.user));
    }).catch((error) => {
      if (active) { setAuthError(error.message); setLoading(false); }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!isConfigured || !user) return;
    let active = true;
    let request = 0;
    setLoading(true);
    const loadProfile = async () => {
      const current = ++request;
      try {
        const value = await api.getProfile(user.id);
        if (!active || current !== request) return;
        if (!value) throw new Error('Your profile could not be loaded. Please try again.');
        setProfile(value);
        setAuthError(null);
      } catch (error) {
        // Fail closed: do not retain a previously privileged profile after a
        // failed revalidation. RLS independently checks every database action.
        if (active && current === request) { setProfile(null); setAuthError(error.message); }
      } finally {
        if (active && current === request) setLoading(false);
      }
    };
    loadProfile();
    const channel = supabase.channel(`profile:${user.id}:${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` }, loadProfile)
      .subscribe(status => { if (status === 'SUBSCRIBED' && active) loadProfile(); });
    const onFocus = () => { if (!document.hidden) loadProfile(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    const interval = setInterval(onFocus, 30000);
    return () => {
      active = false;
      request++;
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      supabase.removeChannel(channel);
    };
  }, [user?.id, sessionRevision]);

  const refreshProfile = useCallback(async () => {
    if (!user) return null;
    const next = await api.getProfile(user.id);
    if (!next) throw new Error('Your profile could not be loaded. Please try again.');
    setProfile(next);
    setAuthError(null);
    if (isDemo) persistDemoSession({ user, profile: next });
    return next;
  }, [user]);

  const login = useCallback(async (email, password) => {
    if (!isConfigured) throw new Error('Use a preview account to explore the demo.');
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    return data;
  }, []);

  const register = useCallback(async ({ email, password, full_name, mobile_number }) => {
    if (!isConfigured) throw new Error('Connect Supabase to create a real account.');
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password,
      options: {
        data: { full_name: full_name.trim(), mobile_number: mobile_number.trim() },
        emailRedirectTo: `${window.location.origin}/owner/dashboard`,
      },
    });
    if (error) throw error;
    return data;
  }, []);

  const logout = useCallback(async () => {
    if (isConfigured) {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } else persistDemoSession(null);
    setUser(null); setProfile(null); setAuthError(null); setLoading(false);
  }, []);

  const resetPassword = useCallback(async (email) => {
    if (!isConfigured) throw new Error('Connect Supabase to reset a password.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password) => {
    if (!isConfigured) throw new Error('Connect Supabase to reset a password.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  }, []);

  const demoLogin = useCallback(async (role) => {
    if (!isDemo) throw new Error('Preview accounts are only available in demo mode.');
    const id = role === 'admin' ? 'demo-admin' : 'demo-owner';
    const nextProfile = await api.getProfile(id);
    if (!nextProfile) throw new Error('Your profile could not be loaded. Please try again.');
    const nextUser = { id, email: nextProfile.email };
    persistDemoSession({ user: nextUser, profile: nextProfile });
    setUser(nextUser); setProfile(nextProfile); setLoading(false); setAuthError(null);
    return nextProfile;
  }, []);

  const value = useMemo(() => ({ user, profile, loading, authError, isDemo,
    login, register, logout, resetPassword, updatePassword, refreshProfile, demoLogin,
  }), [user, profile, loading, authError, login, register, logout, resetPassword, updatePassword, refreshProfile, demoLogin]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
