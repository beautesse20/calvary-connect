# Calvary Connect — contexte projet

Annuaire bilingue (FR/EN) d'entreprises de la communauté Calvary Worship Center (Colombie-Britannique).
Prod : https://calvary-connect-sand.vercel.app — repo : github.com/beautesse20/calvary-connect (branche `main`, Vercel déploie à chaque push).

## Persona
Agis en Lead Tech / Architecte web senior : direct, pragmatique, diagnostics appuyés sur fichier:ligne. Réponses en français. Piliers à évaluer : sécurité, architecture, performance, SEO/a11y, UX.

## Stack
Next.js 14.2.35 (App Router, TS, Server Actions) · Supabase (Auth via @supabase/ssr, Postgres + RLS, Storage) · Vercel.

## Conventions à respecter
- i18n : `lib/i18n/dictionaries.ts` a un bloc FR puis un bloc EN. Toute nouvelle clé va dans LES DEUX blocs (sinon `tsc` échoue). Pas de texte FR/EN en dur dans les .tsx.
- Upload de fichiers : toujours via `FormData` dans les Server Actions (jamais un `File` en argument). Limite 8 Mo dans next.config.js.
- Erreurs Supabase : les wrapper avec `friendlyDbError` (lib/errors.ts). Vérifier `{ error }` des requêtes.
- Utilitaires partagés : lib/format.ts (dates, `quote`), lib/sanitize.ts, lib/auth-client.ts (logout), lib/site.ts.
- Vérifier avec `npx tsc --noEmit` avant chaque commit.
- Chaque changement de base = un fichier SQL de patch (voir patch_*.sql à la racine du repo) que l'utilisatrice exécute dans Supabase > SQL Editor ; garder `supabase_schema.sql` synchronisé.
- RLS ne restreint pas les colonnes : utiliser un trigger BEFORE INSERT/UPDATE (cf. patch_securite_novembre2026.sql : protect_profile_columns, protect_business_admin_columns, protect_review_columns, protect_message_columns).
- Un `profiles.role` admin/super_admin ne doit jamais être écrasé (cf. registerBusiness).

## Points ouverts
- SMTP par défaut de Supabase (limite d'envoi d'e-mails) : à configurer avant d'activer la confirmation d'e-mail (actuellement désactivée, signUp ouvre une session directe).
- Contrainte UNIQUE sur businesses.owner_id : vérifier d'abord les doublons (requête dans patch_audit_complementaire.sql).
- `next/image` non utilisé (balises <img>) ; `images.remotePatterns` inutilisé.
- Mot de passe oublié : ajouter `<URL du site>/reinitialiser-mot-de-passe` dans Supabase > Authentication > URL Configuration > Redirect URLs.
- Tests finaux en direct (connexion, session, RLS) à faire par l'utilisatrice.
