import { z } from "zod";

export const collectSiteVisitSchema = z.object({
  pagePath: z.string().trim().min(1).max(180)
    .refine((path) => path.startsWith("/") && !/[?#]/.test(path) && !Array.from(path).some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    }), "Pagina vizitată este invalidă."),
  consentVersion: z.literal(1),
}).strict();

export function isPublicTrackablePath(path: string): boolean {
  const normalized = path.toLowerCase();
  return !["/admin", "/profil", "/auth", "/parola"].some((prefix) =>
    normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}
