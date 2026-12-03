'use server';

import { createClient, createAdminClient } from '@/lib/supabase/server';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Le formulaire de contact général est ouvert aux visiteurs NON connectés.
// Or la policy RLS "messages_user_insert" exige auth.uid() = sender_id : avec
// le client normal, l'insert échouait donc systématiquement (le visiteur
// voyait toujours "Une erreur est survenue"). On insère donc via le client
// service_role, côté serveur uniquement, après validation des champs — la
// policy reste stricte pour tous les appels directs à l'API.
export async function sendContactMessage(formData: {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string; // champ piège anti-robot, toujours vide pour un humain
}) {
  if (formData.website) return { success: true };

  const name = (formData.name || '').trim().slice(0, 120);
  const email = (formData.email || '').trim().slice(0, 200);
  const subject = (formData.subject || '').trim().slice(0, 120);
  const message = (formData.message || '').trim().slice(0, 5000);

  if (!name || !message || !EMAIL_RE.test(email)) {
    return { error: 'invalid' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const admin = createAdminClient();
  const { error } = await admin.from('messages').insert({
    business_id: null,
    sender_id: user?.id ?? null,
    sender_name: name,
    sender_email: email,
    content: subject ? `[${subject}] ${message}` : message,
  });
  if (error) return { error: 'db' };
  return { success: true };
}
