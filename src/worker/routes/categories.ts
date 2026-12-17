import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { and, asc, eq, sql } from "drizzle-orm";
import * as schema from "../db/schema";
import type { AppEnv } from "../env";
import { requireOrgRole } from "../org-role";
import { uid } from "../util";
import { jsonBodyLimit } from "../body-limit";
import { CATEGORY_MODULES, type CategoryDTO, type CategoryModule } from "@/shared/types";
import { recordAdminAction } from "../audit";

export const categoryRoutes = new Hono<AppEnv>();
categoryRoutes.use("*", jsonBodyLimit());

interface CategoryInput {
  module?: string;
  name?: string;
  color?: string;
  icon?: string;
}

const isModule = (v: string): v is CategoryModule =>
  // SAFETY: CATEGORY_MODULES é a lista fechada de módulos válidos.
  (CATEGORY_MODULES as readonly string[]).includes(v);

async function counts(db: AppEnv["Variables"]["db"], orgId: string) {
  const rows = await db.all<{ category_id: string; n: number }>(sql`
    SELECT category_id, COUNT(*) AS n FROM (
      SELECT category_id FROM links WHERE org_id = ${orgId}
      UNION ALL SELECT category_id FROM domains WHERE org_id = ${orgId}
      UNION ALL SELECT category_id FROM bio_pages WHERE org_id = ${orgId}
      UNION ALL SELECT category_id FROM link_templates WHERE org_id = ${orgId}
      UNION ALL SELECT category_id FROM org_members WHERE org_id = ${orgId}
      UNION ALL SELECT category_id FROM invites WHERE org_id = ${orgId}
      UNION ALL SELECT pixel_category_id FROM orgs WHERE id = ${orgId}
      UNION ALL SELECT webhook_category_id FROM orgs WHERE id = ${orgId}
    ) WHERE category_id IS NOT NULL GROUP BY category_id`);
  return new Map(rows.map((r) => [r.category_id, r.n]));
}

function dto(row: typeof schema.categories.$inferSelect, count: Map<string, number>): CategoryDTO {
  return {
    id: row.id,
    module: isModule(row.module) ? row.module : "links",
    name: row.name,
    color: row.color,
    icon: row.icon,
    count: count.get(row.id) ?? 0,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function validate(body: CategoryInput, partial: boolean) {
  if (!partial || body.module !== undefined) {
    if (!body.module || !isModule(body.module))
      throw new HTTPException(400, { message: "Módulo da categoria inválido" });
  }
  if (!partial || body.name !== undefined) {
    if (!body.name?.trim()) throw new HTTPException(400, { message: "Dê um nome à categoria" });
    if (body.name.trim().length > 60)
      throw new HTTPException(400, { message: "Nome da categoria muito longo" });
  }
  if (body.color !== undefined && !/^#[0-9a-fA-F]{6}$/.test(body.color))
    throw new HTTPException(400, { message: "Cor da categoria inválida" });
  if (body.icon !== undefined && body.icon.length > 8)
    throw new HTTPException(400, { message: "Ícone da categoria muito longo" });
}

categoryRoutes.get("/", requireOrgRole("viewer"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const module = c.req.query("module");
  const where = module
    ? and(eq(schema.categories.orgId, orgId), eq(schema.categories.module, module))
    : eq(schema.categories.orgId, orgId);
  const [rows, count] = await Promise.all([
    c.var.db
      .select()
      .from(schema.categories)
      .where(where)
      .orderBy(asc(schema.categories.module), asc(schema.categories.name)),
    counts(c.var.db, orgId),
  ]);
  return c.json(rows.map((r) => dto(r, count)));
});

categoryRoutes.post("/", requireOrgRole("member"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const body = await c.req.json<CategoryInput>();
  validate(body, false);
  const now = Date.now();
  const row = {
    id: uid(),
    orgId,
    module: body.module!,
    name: body.name!.trim(),
    color: body.color ?? "#a63d22",
    icon: body.icon?.trim() || "🏷️",
    createdAt: now,
    updatedAt: now,
  };
  try {
    await c.var.db.insert(schema.categories).values(row);
  } catch {
    throw new HTTPException(409, { message: "Já existe categoria com esse nome neste módulo" });
  }
  c.executionCtx.waitUntil(
    recordAdminAction(c.env, {
      actorUserId: c.var.user!.id,
      action: "category.save",
      targetType: "category",
      targetId: row.id,
      orgId,
      detail: { modulo: row.module, nome: row.name },
    }),
  );
  return c.json(dto(row, new Map()), 201);
});

categoryRoutes.patch("/:categoryId", requireOrgRole("member"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const body = await c.req.json<CategoryInput>();
  validate(body, true);
  const patch: Partial<typeof schema.categories.$inferInsert> = { updatedAt: Date.now() };
  if (body.module !== undefined) patch.module = body.module;
  if (body.name !== undefined) patch.name = body.name.trim();
  if (body.color !== undefined) patch.color = body.color;
  if (body.icon !== undefined) patch.icon = body.icon.trim() || "🏷️";
  try {
    await c.var.db
      .update(schema.categories)
      .set(patch)
      .where(
        and(
          eq(schema.categories.id, c.req.param("categoryId")),
          eq(schema.categories.orgId, orgId),
        ),
      );
  } catch {
    throw new HTTPException(409, { message: "Já existe categoria com esse nome neste módulo" });
  }
  const rows = await c.var.db
    .select()
    .from(schema.categories)
    .where(
      and(eq(schema.categories.id, c.req.param("categoryId")), eq(schema.categories.orgId, orgId)),
    );
  if (!rows[0]) throw new HTTPException(404, { message: "Categoria não encontrada" });
  c.executionCtx.waitUntil(
    recordAdminAction(c.env, {
      actorUserId: c.var.user!.id,
      action: "category.save",
      targetType: "category",
      targetId: rows[0].id,
      orgId,
      detail: { modulo: rows[0].module, nome: rows[0].name },
    }),
  );
  return c.json(dto(rows[0], await counts(c.var.db, orgId)));
});

categoryRoutes.delete("/:categoryId", requireOrgRole("member"), async (c) => {
  const orgId = c.req.param("orgId")!;
  const id = c.req.param("categoryId");
  // Solta os recursos antes: apagar categoria nunca apaga link/domínio/etc.
  await c.var.db.batch([
    c.var.db.update(schema.links).set({ categoryId: null }).where(eq(schema.links.categoryId, id)),
    c.var.db
      .update(schema.domains)
      .set({ categoryId: null })
      .where(eq(schema.domains.categoryId, id)),
    c.var.db
      .update(schema.bioPages)
      .set({ categoryId: null })
      .where(eq(schema.bioPages.categoryId, id)),
    c.var.db
      .update(schema.linkTemplates)
      .set({ categoryId: null })
      .where(eq(schema.linkTemplates.categoryId, id)),
    c.var.db
      .update(schema.orgMembers)
      .set({ categoryId: null })
      .where(eq(schema.orgMembers.categoryId, id)),
    c.var.db
      .update(schema.invites)
      .set({ categoryId: null })
      .where(eq(schema.invites.categoryId, id)),
    c.var.db
      .update(schema.orgs)
      .set({ pixelCategoryId: null })
      .where(eq(schema.orgs.pixelCategoryId, id)),
    c.var.db
      .update(schema.orgs)
      .set({ webhookCategoryId: null })
      .where(eq(schema.orgs.webhookCategoryId, id)),
    c.var.db
      .delete(schema.categories)
      .where(and(eq(schema.categories.id, id), eq(schema.categories.orgId, orgId))),
  ]);
  c.executionCtx.waitUntil(
    recordAdminAction(c.env, {
      actorUserId: c.var.user!.id,
      action: "category.delete",
      targetType: "category",
      targetId: id,
      orgId,
    }),
  );
  return c.json({ ok: true });
});
