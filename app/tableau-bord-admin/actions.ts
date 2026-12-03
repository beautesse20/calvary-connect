'use server';

import { revalidatePath } from 'next/cache';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { friendlyDbError } from '@/lib/errors';

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Non connecté.' as const };
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!profile || (profile.role !== 'admin' && profile.role !== 'super_admin')) {
    return { error: 'Accès réservé aux administrateurs.' as const };
  }
  return { supabase, user };
}

export async function approveBusiness(businessId: string) {
  const ctx = await requireAdmin();
  if ('error' in ctx) return ctx;
  const { error } = await ctx.supabase
    .from('businesses')
    .update({ status: 'approved', rejection_reason: null })
    .eq('id', businessId);
  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath('/tableau-bord-admin');
  return { success: true };
  // Note : l'envoi d'un courriel automatique ("votre fiche est approuvée, procédez au paiement")
  // nécessite un fournisseur transactionnel (ex. Resend) à brancher ici — voir README.
}

export async function rejectBusiness(businessId: string, reason: string) {
  const ctx = await requireAdmin();
  if ('error' in ctx) return ctx;
  const { error } = await ctx.supabase
    .from('businesses')
    .update({ status: 'rejected', rejection_reason: reason || null })
    .eq('id', businessId);
  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath('/tableau-bord-admin');
  return { success: true };
}

export async function deactivateBusiness(businessId: string, reason: string) {
  const ctx = await requireAdmin();
  if ('error' in ctx) return ctx;
  const { error } = await ctx.supabase
    .from('businesses')
    .update({ status: 'deactivated', rejection_reason: reason || null })
    .eq('id', businessId);
  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath('/tableau-bord-admin');
  return { success: true };
  // Note : un courriel automatique au contact de l'entreprise nécessite aussi un
  // fournisseur transactionnel — voir README pour brancher Resend/SendGrid.
}

export async function reactivateBusiness(businessId: string) {
  const ctx = await requireAdmin();
  if ('error' in ctx) return ctx;
  const { error } = await ctx.supabase.from('businesses').update({ status: 'approved', rejection_reason: null }).eq('id', businessId);
  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath('/tableau-bord-admin');
  return { success: true };
}

// payment_status était fixé à 'none' à l'inscription et n'était ensuite
// jamais modifié nulle part dans l'app : aucune fiche ne pouvait jamais
// passer à 'active', alors que le dashboard business teste déjà cette
// valeur pour afficher "Abonnement actif". Le paiement n'étant pas encore
// intégré (pas de passerelle branchée), l'admin le confirme manuellement
// une fois le paiement reçu par un autre moyen (virement, chèque, etc.).
export async function setPaymentStatus(businessId: string, paymentStatus: 'none' | 'active' | 'expired') {
  const ctx = await requireAdmin();
  if ('error' in ctx) return ctx;
  const { error } = await ctx.supabase.from('businesses').update({ payment_status: paymentStatus }).eq('id', businessId);
  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath('/tableau-bord-admin');
  revalidatePath('/tableau-bord-entreprise');
  return { success: true };
}

export async function promoteToAdmin(email: string) {
  const ctx = await requireAdmin();
  if ('error' in ctx) return ctx;

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) return { error: friendlyDbError(error.message) };

  const target = data.users.find((u: { email?: string }) => u.email?.toLowerCase() === email.toLowerCase());
  if (!target) {
    return { error: "Aucun compte trouvé avec ce courriel. La personne doit d'abord créer un compte gratuit." };
  }

  const { error: updateError } = await admin.from('profiles').update({ role: 'admin' }).eq('id', target.id);
  if (updateError) return { error: friendlyDbError(updateError.message) };

  revalidatePath('/tableau-bord-admin');
  return { success: true };
}

export async function setContactMessageRead(messageId: string, read: boolean) {
  const ctx = await requireAdmin();
  if ('error' in ctx) return ctx;
  const { error } = await ctx.supabase
    .from('messages')
    .update({ status: read ? 'read' : 'unread' })
    .eq('id', messageId)
    .is('business_id', null);
  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath('/tableau-bord-admin');
  return { success: true };
}

// Modération des avis : la colonne reviews.status supporte déjà
// 'flagged'/'removed' et la policy RLS reviews_admin_all autorise l'admin à
// tout modifier, mais rien dans l'app ne s'en servait — un avis abusif ne
// pouvait jamais être retiré autrement qu'en base directement.
export async function setReviewStatus(reviewId: string, status: 'visible' | 'flagged' | 'removed') {
  const ctx = await requireAdmin();
  if ('error' in ctx) return ctx;
  const { error } = await ctx.supabase.from('reviews').update({ status }).eq('id', reviewId);
  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath('/tableau-bord-admin/moderation');
  revalidatePath('/entreprises');
  return { success: true };
}
