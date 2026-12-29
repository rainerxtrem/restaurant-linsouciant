import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Pool de connexions borné. Par défaut Prisma ouvre (nb de CPU × 2 + 1)
 * connexions ; sur Railway le conteneur voit les 48 CPU de l'hôte, soit
 * 97 connexions quasi toutes inactives, chacune coûtant plusieurs Mo de
 * mémoire côté Postgres. Un petit site n'en a besoin que de quelques-unes.
 * Une valeur déjà présente dans DATABASE_URL est respectée.
 */
export function withPoolLimits(url: string | undefined, limit = 5): string | undefined {
  if (!url) return url;
  try {
    const u = new URL(url);
    if (!u.searchParams.has("connection_limit")) u.searchParams.set("connection_limit", String(limit));
    if (!u.searchParams.has("pool_timeout")) u.searchParams.set("pool_timeout", "20");
    return u.toString();
  } catch {
    return url;
  }
}

const url = withPoolLimits(process.env.DATABASE_URL);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    ...(url ? { datasources: { db: { url } } } : {}),
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
