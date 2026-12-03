'use client';

import Link from 'next/link';
import { useState } from 'react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { createClient } from '@/lib/supabase/client';
import { useLocale } from '@/components/LocaleProvider';

export default function MotDePasseOubliePage() {
  const supabase = createClient();
  const { dict } = useLocale();
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reinitialiser-mot-de-passe`,
      });
      // On affiche le même message que le courriel existe ou non, pour ne pas
      // révéler quelles adresses ont un compte. Seule la limite d'envoi
      // (trop de demandes) est signalée.
      if (error && /rate limit|too many|security purposes/i.test(error.message)) {
        setError(dict.auth.resetTooMany);
        return;
      }
      setSent(true);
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
          <h1>{dict.auth.resetTitle}</h1>
          <p className="sub">{dict.auth.resetSub}</p>

          {sent ? (
            <div className="form-success">{dict.auth.resetSent}</div>
          ) : (
            <form onSubmit={handleSubmit}>
              {error && <div className="form-alert">{error}</div>}
              <div className="form-group">
                <label htmlFor="reset-email">{dict.auth.email}</label>
                <input
                  id="reset-email"
                  type="email"
                  className="form-control"
                  placeholder={dict.contact.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
              <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={pending}>
                {pending ? <span className="spinner" /> : dict.auth.resetButton}
              </button>
            </form>
          )}

          <div className="auth-foot">
            <Link href="/connexion">{dict.auth.backToLogin}</Link>
          </div>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
