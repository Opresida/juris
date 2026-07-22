/**
 * Onboarding de escritório (molde de "abrir um novo tenant") — reutilizável.
 * Executado diretamente, cria o primeiro cliente real: Oliva, Veloso & Alecrim.
 *
 *   npx tsx server/scripts/onboardOrg.ts
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { storage } from "../storage";
import { defaultFeatures } from "../routes/auth";
import type { OrgBranding } from "../../shared/schema";

export async function onboardOrg(opts: {
  slug: string;
  name: string;
  branding: OrgBranding;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}) {
  let org = await storage.orgs.getBySlug(opts.slug);
  if (!org) {
    org = await storage.orgs.create({
      slug: opts.slug,
      name: opts.name,
      branding: opts.branding,
      features: defaultFeatures(),
    });
  }
  let user = await storage.users.getByEmail(opts.adminEmail);
  if (!user) {
    user = await storage.users.create({
      email: opts.adminEmail,
      name: opts.adminName,
      passwordHash: await bcrypt.hash(opts.adminPassword, 10),
    });
  }
  const m = await storage.memberships.forUserOrg(user.id, org.id);
  if (!m) await storage.memberships.create(org.id, user.id, "socio");
  return { org, user };
}

// Paleta proposta: verde profundo (rosemary/alecrim) + grafite + dourado sóbrio.
const OLIVA_BRANDING: OrgBranding = {
  primary: "#1f3d34",
  primarySoft: "#2f5c4e",
  secondary: "#14261f",
  background: "#f6f7f5",
  card: "#ffffff",
  foreground: "#1a2420",
  accent: "#b08d3f",
  fontHeading: '"Plus Jakarta Sans", system-ui, sans-serif',
  fontBody: '"Inter", system-ui, sans-serif',
};

onboardOrg({
  slug: "oliva-veloso-alecrim",
  name: "Oliva, Veloso & Alecrim Advogados Associados",
  branding: OLIVA_BRANDING,
  adminName: "Sócio Administrador",
  adminEmail: "socio@oliva-veloso-alecrim.adv.br",
  adminPassword: "oliva1234",
})
  .then((r) => {
    console.log(`✅ Onboard OK: ${r.org.name}`);
    console.log(`   slug: ${r.org.slug} | login: socio@oliva-veloso-alecrim.adv.br / oliva1234`);
    process.exit(0);
  })
  .catch((e) => {
    console.error("❌ Onboard falhou:", e);
    process.exit(1);
  });
