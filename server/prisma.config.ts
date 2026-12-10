import { defineConfig } from "prisma/config";

// Prisma 7 CLI configuration. The application connects through @prisma/adapter-pg
// (src/lib/prisma.ts); the CLI only needs a URL for commands that touch the database,
// and `prisma generate` must work without one.
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
