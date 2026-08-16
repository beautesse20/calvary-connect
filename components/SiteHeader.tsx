'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { performLogout } from '@/lib/auth-client';
import type { ProfileRole } from '@/lib/types';
import { useLocale } from './LocaleProvider';
import UserMenu from './UserMenu';

export default function SiteHeader() {
  const pathname = usePathname();
  const supabase = createClient();
  const { locale, dict, setLocale } = useLocale();
  const NAV_LINKS = [
    { href: '/', label: dict.nav.home },
    { href: '/categories', label: dict.nav.categories },
    { href: '/tarifs', label: dict.nav.pricing },
    { href: '/a-propos', label: dict.nav.about },
    { href: '/contact', label: dict.nav.contact },
  ];
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<'loading' | 'out' | 'user' | 'business' | 'admin' | 'super_admin'>(
    'loading'
  );
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    let active = true;

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) {
        setSession('out');
        return;
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, full_name')
        .eq('id', user.id)
        .single();
      if (!active) return;
      const role = (profile?.role as ProfileRole) || 'user';
      setSession(role);

      if (role === 'business') {
        const { data: business } = await supabase
          .from('businesses')
          .select('name')
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!active) return;
        setDisplayName(business?.name || profile?.full_name || '');
      } else {
        const firstName = (profile?.full_name || '').trim().split(/\s+/)[0] || '';
        setDisplayName(firstName);
      }
    }
    load();

    const { data: sub } = supabase.auth.onAuthStateChange(() => load());
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLogout() {
    await performLogout(supabase);
  }

  const dashboardHref =
    session === 'admin' || session === 'super_admin' ? '/tableau-bord-admin' : '/tableau-bord-entreprise';

  return (
    <>
      <header className="site-header">
        <div className="container">
          <Link href="/" className="brand">
            <span className="mark">CC</span> Calvary Connect
          </Link>
          <nav className="main-nav">
            {NAV_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={pathname === l.href ? 'active' : ''}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <div className="lang-switch">
              <span
                className={locale === 'fr' ? 'active' : ''}
                role="button"
                tabIndex={0}
                aria-pressed={locale === 'fr'}
                onClick={() => setLocale('fr')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setLocale('fr');
                  }
                }}
              >
                FR
              </span>
              <span
                className={locale === 'en' ? 'active' : ''}
                role="button"
                tabIndex={0}
                aria-pressed={locale === 'en'}
                onClick={() => setLocale('en')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setLocale('en');
                  }
                }}
              >
                EN
              </span>
            </div>
            {session === 'out' || session === 'loading' ? (
              <>
                <Link href="/connexion" className="btn btn-ghost btn-sm">
                  {dict.header.login}
                </Link>
                <Link href="/inscription" className="btn btn-primary btn-sm">
                  {dict.header.registerBusiness}
                </Link>
              </>
            ) : (
              <UserMenu
                label={displayName || dict.header.myAccount}
                dashboardHref={dashboardHref}
                dashboardLabel={dict.header.dashboard}
                updateInfoLabel={dict.header.updateInfo}
                logoutLabel={dict.header.logout}
                onLogout={handleLogout}
              />
            )}
            <button className="hamburger" onClick={() => setOpen((v) => !v)} aria-label="Menu">
              <span></span>
              <span></span>
              <span></span>
            </button>
          </div>
        </div>
      </header>
      <div className={`mobile-nav${open ? ' open' : ''}`} id="mobileNav">
        {NAV_LINKS.map((l) => (
          <Link key={l.href} href={l.href} onClick={() => setOpen(false)}>
            {l.label}
          </Link>
        ))}
        <div className="mobile-actions">
          {session === 'out' || session === 'loading' ? (
            <>
              <Link href="/connexion" className="btn btn-outline btn-block" onClick={() => setOpen(false)}>
                {dict.header.login}
              </Link>
              <Link href="/inscription" className="btn btn-primary btn-block" onClick={() => setOpen(false)}>
                {dict.header.registerBusiness}
              </Link>
            </>
          ) : (
            <>
              <div className="mobile-account-name">{displayName || dict.header.myAccount}</div>
              <Link href={dashboardHref} className="btn btn-outline btn-block" onClick={() => setOpen(false)}>
                {dict.header.dashboard}
              </Link>
              <Link href="/mon-compte" className="btn btn-outline btn-block" onClick={() => setOpen(false)}>
                {dict.header.updateInfo}
              </Link>
              <button
                className="btn btn-primary btn-block"
                onClick={() => {
                  setOpen(false);
                  handleLogout();
                }}
              >
                {dict.header.logout}
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
