import { drizzle } from "drizzle-orm/d1";
import * as schema from "./db/schema";
import type { Env } from "./env";
import { uid } from "./util";

// Log do sistema visível pro admin. Sem segredo: só nível, evento e mensagem curta.
export async function appLog(
  env: Env,
  level: "info" | "aviso" | "erro",
  event: string,
  message = "",
  orgId?: string,
  userId?: string,
): Promise<void> {
  try {
    await drizzle(env.DB, { schema })
      .insert(schema.appLogs)
      .values({
        id: uid(),
        level,
        event,
        message: message.slice(0, 500),
        orgId: orgId ?? null,
        userId: userId ?? null,
        createdAt: Date.now(),
      });
  } catch {
    // Log nunca derruba a ação principal.
  }
}
