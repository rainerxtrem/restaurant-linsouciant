import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Content-Security-Policy compatible avec les tiers réellement chargés par le
// site : SDK/réservation/commande Zenchef (*.zenchef.com), vidéo d'accueil
// YouTube (youtube-nocookie.com) et carte Google Maps (mapEmbedUrl). Les
// polices sont auto-hébergées par next/font (servies depuis /_next/static).
//
// `script-src`/`style-src` incluent 'unsafe-inline' car l'App Router de
// Next.js injecte des scripts/styles inline sans nonce ; durcir vers une CSP
// à nonce (via middleware) est un chantier séparé. L'apport principal ici est
// `frame-ancestors 'none'` (anti-clickjacking) + base-uri/object-src/form-action.
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://sdk.zenchef.com https://*.zenchef.com",
  // Le SDK Zenchef charge sa feuille de style (sdk.zenchef.com/v1/sdk.css) :
  // c'est elle qui fixe le bouton de réservation en bas à droite. Bloquée,
  // l'iframe du bouton retombe en fin de page.
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://sdk.zenchef.com https://*.zenchef.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://*.zenchef.com",
  "frame-src https://*.zenchef.com https://www.youtube-nocookie.com https://www.google.com https://maps.google.com",
  "worker-src 'self' blob:",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Ne pas annoncer la pile technique via l'en-tête `X-Powered-By`.
  poweredByHeader: false,
  // Pas de `output: "standalone"` : l'image Docker embarque `.next` + les
  // node_modules de production et démarre avec `next start` (voir Dockerfile),
  // pdfkit et ses fichiers de métriques de polices sont donc présents tels
  // quels dans node_modules.
  images: {
    // Seules les images du site passent par l'optimiseur (les médias sont
    // servis en relatif, /media/...). Avant : n'importe quel domaine, ce qui
    // laissait n'importe qui faire télécharger et redimensionner des images
    // extérieures par le serveur (coût mémoire/CPU).
    remotePatterns: [{ protocol: "https", hostname: "restaurant-linsouciant.fr" }],
    // Images optimisées gardées 30 jours en cache disque au lieu de 60 s :
    // évite de recalculer sans cesse les mêmes photos (pics de mémoire).
    minimumCacheTTL: 2592000,
    // Pas de variante 3840 px : inutile pour ce site, et la plus coûteuse
    // à générer en mémoire.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
  },
  // Pas de cache de rendu en mémoire (les pages sont dynamiques) : le cache
  // éventuel reste sur disque au lieu d'occuper jusqu'à 50 Mo de RAM.
  cacheMaxMemorySize: 0,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Anti-clickjacking : doublon volontaire de `frame-ancestors 'none'`
          // pour les navigateurs anciens qui ignorent la CSP.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
