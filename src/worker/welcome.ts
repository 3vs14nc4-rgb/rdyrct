import { and, eq, isNull } from "drizzle-orm";
import * as schema from "./db/schema";
import { emailConfigured, sendEmail } from "./email";
import { renderEmail } from "./email-layout";
import type { DB, Env } from "./env";
import { captureAlert } from "./sentry";

/**
 * A service message: no promotion, unsubscribe link or consent. A pitch is marketing and
 * goes through the newsletter (EliLink-email skill). "Once" is a claim on `welcome_sent_at`:
 * the UPDATE matches only while null. A failed send is not retried.
 */
export async function sendWelcomeOnce(
  env: Env,
  db: DB,
  user: { id: string; email: string; emailVerified: boolean },
): Promise<void> {
  if (!user.emailVerified || !emailConfigured(env) || !env.WELCOME_FROM) return;
  const claimed = await db
    .update(schema.user)
    .set({ welcomeSentAt: new Date() })
    .where(and(eq(schema.user.id, user.id), isNull(schema.user.welcomeSentAt)))
    .returning({ id: schema.user.id });
  if (claimed.length === 0) return;
  try {
    await sendEmail(
      env,
      user.email,
      "Bem-vindo ao EliLink",
      renderEmail(
        {
          preheader: "Você já pode encurtar links de graça.",
          heading: "Obrigado por criar sua conta",
          paragraphs: [
            "Sou a Andrea, fundadora do EliLink, e fico feliz de você estar aqui.",
            "Você já pode encurtar links de graça.",
          ],
          hero: {
            sample: {
              long: "https://example.com/um/link/bem/longo?utm_source=noticias",
              short: `${env.SHARED_LINK_HOST || new URL(env.APP_URL).host}/ola`,
            },
          },
          cta: { label: "Encurtar um link", url: `${env.APP_URL}/dashboard` },
          note: "P.S. Quer dizer alguma coisa? Responda a este e-mail. Eu leio todos.",
          footer: false,
        },
        env.APP_URL,
        user.email,
      ),
      { from: env.WELCOME_FROM },
    );
  } catch (cause) {
    // No address: this log would otherwise be a list of registered emails.
    captureAlert([{ event: "welcome_email_failed", error: String(cause) }]);
  }
}
