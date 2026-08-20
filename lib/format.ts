// Formatage partagé entre les tableaux de bord (admin + entreprise) pour
// éviter d'avoir la même logique dupliquée dans plusieurs composants.

export function timeAgo(iso: string, locale: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const hours = Math.floor(diffMs / 3600000);
  if (locale === 'en') {
    if (hours < 1) return 'just now';
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  }
  if (hours < 1) return "à l'instant";
  if (hours < 24) return `il y a ${hours}h`;
  const days = Math.floor(hours / 24);
  return `il y a ${days} jour${days > 1 ? 's' : ''}`;
}

export function formatDateTime(iso: string, locale: string) {
  return new Date(iso).toLocaleString(locale === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMonthYear(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale === 'en' ? 'en-CA' : 'fr-CA', { year: 'numeric', month: 'long' });
}

export function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// Enrobe un texte de guillemets adaptés à la langue (« » en FR, " " en EN).
// Utilisé partout où on affiche un nom d'entreprise ou un extrait de message
// dynamique — évite de laisser des guillemets français figés dans l'UI
// anglaise (un bug récurrent dans ce codebase).
export function quote(text: string, locale: string) {
  return locale === 'en' ? `"${text}"` : `« ${text} »`;
}
