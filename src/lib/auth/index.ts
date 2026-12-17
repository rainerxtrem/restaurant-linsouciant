import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { loginSchema } from "@/lib/validation/auth";
import { authConfig } from "@/lib/auth/config";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";

// L'augmentation de types « next-auth » vit dans src/types/next-auth.d.ts et
// est chargée automatiquement par tsconfig — pas d'import runtime ici.

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_IP = 10;
const MAX_ATTEMPTS_PER_EMAIL = 5;

/** Adresse IP cliente derrière le proxy Railway (en-têtes de transfert). */
function clientIp(request?: Request): string {
  const xff = request?.headers?.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "unknown";
  return request?.headers?.get("x-real-ip")?.trim() || "unknown";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(rawCredentials, request) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        // Rate limiting au point de passage commun des deux chemins de
        // connexion : l'action loginAction ET l'appel direct à
        // /api/auth/callback/credentials (qui court-circuitait la limite
        // posée dans l'action). Par IP et par email.
        const ipKey = `login:ip:${clientIp(request)}`;
        const emailKey = `login:email:${email}`;
        if (!checkRateLimit(ipKey, MAX_ATTEMPTS_PER_IP, WINDOW_MS)) return null;
        if (!checkRateLimit(emailKey, MAX_ATTEMPTS_PER_EMAIL, WINDOW_MS)) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.isActive) return null;

        const isValidPassword = await bcrypt.compare(password, user.passwordHash);
        if (!isValidPassword) return null;

        // Connexion réussie : on efface les compteurs pour ne pas pénaliser
        // un admin légitime ayant fait quelques essais avant.
        resetRateLimit(ipKey);
        resetRateLimit(emailKey);

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
});
