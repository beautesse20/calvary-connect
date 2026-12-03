-- Calvary Connect — verrouillage des colonnes sensibles (audit du 27 novembre 2026)
-- À exécuter dans Supabase Dashboard > SQL Editor > New query > Run
-- Sans danger : peut être exécuté plusieurs fois, ne modifie aucune donnée existante.
--
-- POURQUOI : les policies RLS décident QUELLES LIGNES on peut modifier, jamais
-- QUELLES COLONNES. Sans ces triggers, n'importe quel membre connecté peut,
-- depuis la console de son navigateur (clé "anon" publique + sa session) :
--   - se donner le rôle 'admin' / 'super_admin' (profiles.role)
--   - publier sa propre fiche sans validation (businesses.status = 'approved')
--   - se marquer comme ayant payé (businesses.payment_status = 'active')
--   - republier un avis retiré par un administrateur (reviews.status)
--   - réécrire le contenu d'un message reçu ou usurper un expéditeur
-- Chaque trigger laisse passer les administrateurs et le service_role
-- (auth.uid() est NULL côté serveur avec la clé service_role).

-- ============================================================
-- 1. profiles : un membre ne peut pas changer son propre rôle,
--    sauf le passage automatique 'user' -> 'business' fait par
--    l'inscription d'une entreprise (registerBusiness).
-- ============================================================
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if new.role is distinct from old.role
     and not (old.role = 'user' and new.role = 'business') then
    new.role := old.role;
  end if;
  new.id := old.id;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ============================================================
-- 2. businesses : statut, paiement, motif de refus et propriétaire
--    ne sont modifiables que par un administrateur. Seule exception :
--    une fiche approuvée ou refusée que sa propriétaire modifie
--    repasse en 'pending' (nouvelle validation admin).
-- ============================================================
create or replace function public.protect_business_admin_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.owner_id := auth.uid();
    new.status := 'pending';
    new.payment_status := 'none';
    new.rejection_reason := null;
    return new;
  end if;

  new.owner_id := old.owner_id;
  new.payment_status := old.payment_status;
  new.rejection_reason := old.rejection_reason;
  new.created_at := old.created_at;
  if new.status is distinct from old.status
     and not (new.status = 'pending' and old.status in ('approved', 'rejected')) then
    new.status := old.status;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_business_admin_columns on public.businesses;
create trigger protect_business_admin_columns
  before insert or update on public.businesses
  for each row execute function public.protect_business_admin_columns();

-- ============================================================
-- 3. reviews : un avis est toujours créé 'visible', et son auteur ne
--    peut jamais changer son statut (un avis retiré reste retiré même
--    si l'auteur le modifie).
-- ============================================================
create or replace function public.protect_review_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
    new.status := 'visible';
    return new;
  end if;

  new.author_id := old.author_id;
  new.business_id := old.business_id;
  new.status := old.status;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_review_columns on public.reviews;
create trigger protect_review_columns
  before insert or update on public.reviews
  for each row execute function public.protect_review_columns();

-- ============================================================
-- 4. messages : l'expéditeur et son courriel viennent toujours du
--    compte connecté ; la propriétaire de l'entreprise ne peut
--    modifier que le statut (lu) et sa réponse.
-- ============================================================
create or replace function public.protect_message_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.sender_id := auth.uid();
    new.sender_email := (select email from auth.users where id = auth.uid());
    new.status := 'unread';
    new.reply_content := null;
    new.replied_at := null;
    return new;
  end if;

  new.business_id := old.business_id;
  new.sender_id := old.sender_id;
  new.sender_name := old.sender_name;
  new.sender_email := old.sender_email;
  new.content := old.content;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_message_columns on public.messages;
create trigger protect_message_columns
  before insert or update on public.messages
  for each row execute function public.protect_message_columns();
