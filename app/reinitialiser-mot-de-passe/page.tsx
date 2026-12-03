'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { createClient } from '@/lib/supabase/client';
import { useLocale } from '@/components/LocaleProvider';

// Page d'arrivée du lien reçu par courriel. Le client Supabase du navigateur
// échange automatiquement le "?code=..." de l'URL contre une session
// (detectSessionInUrl) ; on attend donc simplement que cette session existe
// avant de proposer le nouveau mot de passe.
export default function ReinitialiserMotDePassePage() {
  const supabase = createClient();
  const { dict } = useLocale();
  const [ready, setReady] = useState<'checking' | 'ok' | 'invalid'>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (session && (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN')) setReady('ok');
    });
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setReady((prev) => (prev === 'ok' || data.session ? 'ok' : 'invalid'));
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError(dict.auth.passwordTooShort);
      return;
    }
    if (password !== confirm) {
      setError(dict.auth.passwordMismatch);
      return;
    }
    setPending(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setError(dict.auth.resetError);
        return;
      }
      setDone(true);
    } catch {
      setError(dict.auth.resetError);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <SiteHeader />
      <div className="auth-wrap">
        <div className="auth-card">
          <div className="mark" style={{ width: 48, height: 48, borderRadius: 12, margin: '0 auto 18px', fontSize: 18 }}>
            CC
          </div>
          <h1>{dict.auth.newPasswordTitle}</h1>

          {ready === 'checking' && (
            <div style={{ textAlign: 'center', padding: 20 }}>
              <span className="spinner dark" />
            </div>
          )}

          {ready === 'invalid' && (
            <>
              <div className="form-alert">{dict.auth.resetLinkInvalid}</div>
              <Link href="/mot-de-passe-oublie" className="btn btn-primary btn-block">
                {dict.auth.resetButton}
              </Link>
            </>
          )}

          {ready === 'ok' && done && (
            <>
              <div className="form-success">{dict.auth.passwordChanged}</div>
              <a href="/" className="btn btn-primary btn-block">
                {dict.nav.home}
              </a>
            </>
          )}

          {ready === 'ok' && !done && (
            <form onSubmit={handleSubmit}>
              {error && <div className="form-alert">{error}</div>}
              <div className="form-group">
                <label htmlFor="new-password">{dict.account.newPassword}</label>
                <input
                  id="new-password"
                  type="password"
                  className="form-control"
                  placeholder={dict.auth.passwordHint}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                />
              </div>
              <div className="form-group">
                <label htmlFor="confirm-password">{dict.auth.confirmPassword}</label>
                <input
                  id="confirm-password"
                  type="password"
                  className="form-control"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  autoComplete="new-password"
                />
              </div>
              <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={pending}>
                {pending ? <span className="spinner" /> : dict.auth.savePassword}
              </button>
            </form>
          )}
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
