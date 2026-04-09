import bcrypt from "bcryptjs";
import { db } from "@workspace/db";
import { usersTable, companiesTable } from "@workspace/db";
import { isNull, eq } from "drizzle-orm";
import { logger } from "./lib/logger";

function generateUsername(name: string, id: number): string {
  const base = name
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 16) || "user";
  return `${base}_${id}`;
}

export async function bootstrap() {
  try {
    const usersWithoutPassword = await db
      .select()
      .from(usersTable)
      .where(isNull(usersTable.passwordHash));

    if (usersWithoutPassword.length > 0) {
      const hash = await bcrypt.hash("masar123", 10);
      for (const user of usersWithoutPassword) {
        await db
          .update(usersTable)
          .set({ passwordHash: hash })
          .where(eq(usersTable.id, user.id));
      }
      logger.info({ count: usersWithoutPassword.length }, "Bootstrap: default password set");
    }

    const usersWithoutUsername = await db
      .select()
      .from(usersTable)
      .where(isNull(usersTable.username));

    if (usersWithoutUsername.length > 0) {
      for (const user of usersWithoutUsername) {
        const username = generateUsername(user.name, user.id);
        await db
          .update(usersTable)
          .set({ username })
          .where(eq(usersTable.id, user.id));
      }
      logger.info({ count: usersWithoutUsername.length }, "Bootstrap: random usernames assigned");
    }

    const usersWithoutCompany = await db
      .select()
      .from(usersTable)
      .where(isNull(usersTable.companyId));

    if (usersWithoutCompany.length > 0) {
      const existingCompanies = await db.select().from(companiesTable).limit(1);
      let companyId: number;

      if (existingCompanies.length === 0) {
        const manager = usersWithoutCompany.find((u) => u.role === "manager") ?? usersWithoutCompany[0];
        const [company] = await db
          .insert(companiesTable)
          .values({ name: "شركة مسار", ownerId: manager.id })
          .returning();
        companyId = company.id;
        logger.info({ companyId }, "Bootstrap: default company created");
      } else {
        companyId = existingCompanies[0].id;
      }

      for (const user of usersWithoutCompany) {
        await db
          .update(usersTable)
          .set({ companyId })
          .where(eq(usersTable.id, user.id));
      }
      logger.info({ count: usersWithoutCompany.length }, "Bootstrap: users assigned to company");
    }
  } catch (err) {
    logger.warn({ err }, "Bootstrap error");
  }
}
