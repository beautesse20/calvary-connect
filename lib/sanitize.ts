// Les noms de fichiers avec espaces, accents ou parenthèses (photo prise
// depuis un téléphone, ex: "IMG (1).jpeg") peuvent poser problème comme clé
// de stockage Supabase : on ne garde que des caractères sûrs. Utilisé par
// tous les Server Actions qui uploadent un fichier (logo, documents,
// avatar).
export function sanitizeFileName(name: string) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9.\-]/g, '_');
}

// Coupe et nettoie un champ texte libre venant d'un formulaire.
export function cleanText(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// Un site web est affiché comme lien cliquable sur la fiche : on n'accepte
// que http(s) (jamais "javascript:" ou autre schéma) et on ajoute https://
// quand l'utilisateur a tapé "monsite.ca". Renvoie null si l'adresse est
// inutilisable.
export function normalizeWebsite(value: string): string | null {
  const v = value.trim();
  if (!v) return '';
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.')) return null;
    return url.toString();
  } catch {
    return null;
  }
}
