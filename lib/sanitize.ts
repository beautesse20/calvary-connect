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
