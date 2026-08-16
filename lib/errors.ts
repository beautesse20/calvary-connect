// Les erreurs Postgres/Supabase brutes (contraintes, RLS, syntaxe...) sont
// en anglais et pleines de jargon SQL — pas adaptées à un utilisateur final
// francophone. On ne les laisse remonter telles quelles que si elles NE
// ressemblent PAS à ce jargon technique ; sinon on retombe sur un message
// générique traduit. Évite d'exposer des détails d'implémentation (noms de
// colonnes, de contraintes) tout en gardant les messages métier utiles
// (ex: Supabase Auth renvoie déjà des messages lisibles pour "email déjà
// utilisé", etc., donc ceux-là passent tels quels).
const TECHNICAL_MARKERS = [
  'constraint',
  'duplicate key',
  'violates',
  'permission denied',
  'syntax error',
  'relation "',
  'column "',
  'null value in column',
  'row-level security',
];

export function friendlyDbError(raw: string): string {
  const lower = raw.toLowerCase();
  if (TECHNICAL_MARKERS.some((m) => lower.includes(m))) {
    return 'Une erreur est survenue. Réessayez ou contactez-nous si le problème persiste.';
  }
  return raw;
}
