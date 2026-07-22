/**
 * Seed de desenvolvimento: cria 2 escritórios (tenants) com marcas distintas,
 * um sócio em cada, e clientes/processos próprios. Serve para PROVAR o isolamento
 * multi-tenant e o whitelabel. Idempotente.
 *
 *   Escritório A → slug "silva-advogados"  | sócio: socio@silva.adv.br     / senha1234
 *   Escritório B → slug "costa-lima"        | sócio: socio@costalima.adv.br / senha1234
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { storage } from "./storage";
import { defaultFeatures } from "./routes/auth";
import type { OrgBranding } from "../shared/schema";

const brandA: OrgBranding = {
  primary: "#12305a",
  primarySoft: "#2f5691",
  secondary: "#0b1f3d",
  background: "#ffffff",
  card: "#f4f7fb",
  foreground: "#16202e",
  accent: "#c9a24b",
  fontHeading: '"Plus Jakarta Sans", system-ui, sans-serif',
  fontBody: '"Inter", system-ui, sans-serif',
};

const brandB: OrgBranding = {
  primary: "#6b1f2e",
  primarySoft: "#9a3547",
  secondary: "#3f0f18",
  background: "#ffffff",
  card: "#faf5f5",
  foreground: "#2a1418",
  accent: "#b8873b",
  fontHeading: '"Plus Jakarta Sans", system-ui, sans-serif',
  fontBody: '"Inter", system-ui, sans-serif',
};

async function ensureOrg(
  slug: string,
  name: string,
  branding: OrgBranding,
  adminEmail: string,
  adminName: string,
  password: string,
) {
  let org = await storage.orgs.getBySlug(slug);
  if (!org) {
    org = await storage.orgs.create({ slug, name, branding, features: defaultFeatures() });
  }
  let user = await storage.users.getByEmail(adminEmail);
  if (!user) {
    user = await storage.users.create({
      email: adminEmail,
      name: adminName,
      passwordHash: await bcrypt.hash(password, 10),
    });
  }
  const m = await storage.memberships.forUserOrg(user.id, org.id);
  if (!m) await storage.memberships.create(org.id, user.id, "socio");
  return { org, user };
}

async function main() {
  const a = await ensureOrg(
    "silva-advogados",
    "Silva & Associados Advogados",
    brandA,
    "socio@silva.adv.br",
    "Dra. Ana Silva",
    "senha1234",
  );
  const b = await ensureOrg(
    "costa-lima",
    "Costa Lima Sociedade de Advogados",
    brandB,
    "socio@costalima.adv.br",
    "Dr. Bruno Costa",
    "senha1234",
  );

  if ((await storage.clients.list(a.org.id)).length === 0) {
    const c1 = await storage.clients.create(a.org.id, {
      type: "PJ",
      name: "Banco Norte S.A.",
      document: "12.345.678/0001-90",
      email: "juridico@banconorte.com.br",
    });
    await storage.processes.create(a.org.id, {
      clientId: c1.id,
      cnjNumber: "0001234-56.2025.8.04.0001",
      court: "TJAM",
      area: "Cível",
      status: "ativo",
      valueCents: 15_000_000,
    });
  }

  if ((await storage.clients.list(b.org.id)).length === 0) {
    const c2 = await storage.clients.create(b.org.id, {
      type: "PF",
      name: "Maria Oliveira",
      document: "123.456.789-00",
    });
    await storage.processes.create(b.org.id, {
      clientId: c2.id,
      cnjNumber: "0007654-32.2025.8.04.0002",
      court: "TJAM",
      area: "Trabalhista",
      status: "ativo",
      valueCents: 5_000_000,
    });
  }

  console.log("✅ Seed concluído:");
  console.log(`   A → ${a.org.slug} (socio@silva.adv.br / senha1234)`);
  console.log(`   B → ${b.org.slug} (socio@costalima.adv.br / senha1234)`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Seed falhou:", err);
    process.exit(1);
  });
