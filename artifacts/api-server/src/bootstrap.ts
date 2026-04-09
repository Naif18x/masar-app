import bcrypt from "bcryptjs";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { isNull } from "drizzle-orm";
import { logger } from "./lib/logger";

export async function bootstrap() {
  try {
    const usersWithoutPassword = await db
      .select()
      .from(usersTable)
      .where(isNull(usersTable.passwordHash));

    if (usersWithoutPassword.length === 0) return;

    const hash = await bcrypt.hash("masar123", 10);
    for (const user of usersWithoutPassword) {
      await db
        .update(usersTable)
        .set({ passwordHash: hash })
        .where(isNull(usersTable.passwordHash));
    }
    logger.info(
      { count: usersWithoutPassword.length },
      "Bootstrap: default password 'masar123' set for users without a password"
    );
  } catch (err) {
    logger.warn({ err }, "Bootstrap: could not set default passwords");
  }
}
