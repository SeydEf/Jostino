import "dotenv/config";
import { beforeAll } from "vitest";

// Point integration tests exclusively to the dedicated test database
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}
process.env.SMS_PROVIDER = "mock";

beforeAll(async () => {
  const { prisma } = await import("@/lib/db/prisma");
  const { seedDatabase } = await import("../../prisma/seed");
  await seedDatabase(prisma);
});
