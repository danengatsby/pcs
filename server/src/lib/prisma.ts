import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "./env.js";

declare global {
  var __pcsPrismaClient: PrismaClient | undefined;
}

// Prisma 7 connects through a driver adapter (node-postgres) instead of the Rust engine.
function createAdapter(connectionString: string): PrismaPg {
  return new PrismaPg({ connectionString, connectionTimeoutMillis: 5000 });
}

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    adapter: createAdapter(env.databaseUrl),
    log: env.nodeEnv === "development"
      ? ["warn", "error"]
      : ["error"],
  });
}

export const prisma = globalThis.__pcsPrismaClient ?? createPrismaClient();
let demoPrisma: PrismaClient | undefined;

// The database account configured here has SELECT permissions only.
export function getAdminDemoPrisma(): PrismaClient {
  if (!env.adminDemoDatabaseUrl) { throw new Error("Baza demo nu este configurată."); }
  demoPrisma ??= new PrismaClient({
    adapter: createAdapter(env.adminDemoDatabaseUrl),
    log: [],
  });
  return demoPrisma;
}

if (env.nodeEnv !== "production") {
  globalThis.__pcsPrismaClient = prisma;
}

export async function closePrisma(): Promise<void> {
  await Promise.all([prisma.$disconnect(), demoPrisma?.$disconnect()]);
}
