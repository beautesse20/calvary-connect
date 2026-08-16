// URL canonique du site, utilisée par sitemap.ts, robots.ts et les
// métadonnées Open Graph. Vercel expose automatiquement VERCEL_URL en
// production ; on garde une valeur de repli explicite pour le dev local
// et au cas où la variable ne serait pas encore définie.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://calvary-connect-sand.vercel.app');
