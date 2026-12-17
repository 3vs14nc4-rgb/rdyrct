import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconPencil, IconPlus, IconTag, IconTrash } from "@tabler/icons-react";
import { api } from "../lib/api";
import { Button } from "../ui/button";
import { ConfirmDialog } from "../ui/confirm-dialog";
import { Field, Input, Select } from "../ui/field";
import { Helptip } from "../ui/misc";
import { ListPager, usePaged } from "../ui/pagination";
import { Segmented } from "../ui/segmented";
import { BusyContent } from "../ui/spinner";
import { useToast } from "../ui/toast";
import { withErrorToast } from "../lib/mutation-toast";
import type { CategoryDTO, CategoryModule } from "@/shared/types";

export const MODULE_LABEL = {
  links: "Links e QR",
  dominios: "Domínios",
  modelos: "Modelos",
  pagina: "Página",
  equipe: "Equipe",
  pixel: "Pixel",
  webhook: "Webhook",
} satisfies Record<CategoryModule, string>;

export function useCategories(orgId: string | undefined, module?: CategoryModule) {
  return useQuery({
    queryKey: ["categories", orgId, module ?? "all"],
    queryFn: () =>
      api<CategoryDTO[]>(`/orgs/${orgId}/categories${module ? `?module=${module}` : ""}`),
    enabled: Boolean(orgId),
  });
}

export function CategoryBadge({ category }: { category?: CategoryDTO }) {
  if (!category) return null;
  return (
    <span
      className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-white"
      style={{ backgroundColor: category.color }}
      title={`Categoria ${category.name}`}
    >
      <span aria-hidden>{category.icon}</span>
      <span className="truncate">{category.name}</span>
    </span>
  );
}

export function CategorySelect({
  orgId,
  module,
  value,
  onChange,
  label = "Categoria",
}: {
  orgId: string;
  module: CategoryModule;
  value: string | null;
  onChange: (id: string | null) => void;
  label?: string;
}) {
  const categories = useCategories(orgId, module);
  return (
    <Select
      aria-label={label}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value="">Sem categoria</option>
      {(categories.data ?? []).map((cat) => (
        <option key={cat.id} value={cat.id}>
          {cat.icon} {cat.name} ({cat.count})
        </option>
      ))}
    </Select>
  );
}

export function CategoriesManager({ orgId, canWrite }: { orgId: string; canWrite: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [module, setModule] = useState<CategoryModule>("links");
  const [editing, setEditing] = useState<CategoryDTO | null>(null);
  const [deleting, setDeleting] = useState<CategoryDTO | null>(null);
  const [form, setForm] = useState({ name: "", color: "#a63d22", icon: "🏷️" });
  const categories = useCategories(orgId);
  const rows = (categories.data ?? []).filter((c) => c.module === module);
  const paged = usePaged(rows, 10);
  const invalidate = () => qc.invalidateQueries({ queryKey: ["categories", orgId] });

  const save = useMutation({
    mutationFn: () =>
      editing
        ? api(`/orgs/${orgId}/categories/${editing.id}`, {
            method: "PATCH",
            body: { module, ...form },
          })
        : api(`/orgs/${orgId}/categories`, { method: "POST", body: { module, ...form } }),
    onSuccess: async () => {
      toast(editing ? "Categoria salva" : "Categoria criada");
      setEditing(null);
      setForm({ name: "", color: "#a63d22", icon: "🏷️" });
      await invalidate();
    },
    onError: withErrorToast(toast),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/orgs/${orgId}/categories/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast("Categoria apagada. Os itens ficaram sem categoria.");
      setDeleting(null);
      await invalidate();
    },
    onError: withErrorToast(toast),
  });

  return (
    <section className="rounded-2xl bg-surface p-4 smooth-shadow-ring-xs sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <IconTag size={18} className="text-accent" aria-hidden />
        <h2 className="text-sm font-semibold">Categorias</h2>
        <Helptip text="Organize links e QR, domínios, modelos, página, equipe, pixel e webhook por categoria com cor e ícone. Apagar uma categoria não apaga os itens." />
        <span className="ml-auto text-xs text-muted tnum">
          {(categories.data ?? []).length} no total
        </span>
      </div>
      <Segmented
        label="Módulo da categoria"
        value={module}
        onChange={(next) => {
          setModule(next);
          setEditing(null);
        }}
        items={
          // SAFETY: as chaves de MODULE_LABEL são exatamente os módulos.
          (Object.keys(MODULE_LABEL) as CategoryModule[]).map((id) => ({
            id,
            label: `${MODULE_LABEL[id]} (${(categories.data ?? []).filter((c) => c.module === id).length})`,
            icon: IconTag,
          }))
        }
      />
      {canWrite && (
        <form
          className="mt-4 grid gap-3 sm:grid-cols-[1fr_90px_90px_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <Field label={editing ? "Editar categoria" : `Nova categoria de ${MODULE_LABEL[module]}`}>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex.: Natal, Igreja, Clientes"
              required
            />
          </Field>
          <Field label="Cor">
            <Input
              type="color"
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
            />
          </Field>
          <Field label="Ícone">
            <Input
              value={form.icon}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
              maxLength={8}
            />
          </Field>
          <div className="flex items-end gap-2">
            <Button type="submit" disabled={save.isPending}>
              <BusyContent busy={save.isPending}>
                <IconPlus size={16} aria-hidden /> {editing ? "Salvar" : "Criar"}
              </BusyContent>
            </Button>
            {editing && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditing(null);
                  setForm({ name: "", color: "#a63d22", icon: "🏷️" });
                }}
              >
                Cancelar
              </Button>
            )}
          </div>
        </form>
      )}
      <div className="mt-4 flex flex-col divide-y divide-border">
        {paged.slice.map((cat) => (
          <div key={cat.id} className="flex min-h-11 flex-wrap items-center gap-2 py-2">
            <CategoryBadge category={cat} />
            <span className="text-xs text-muted tnum">{cat.count} itens</span>
            <span className="flex-1" />
            {canWrite && (
              <>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditing(cat);
                    setForm({ name: cat.name, color: cat.color, icon: cat.icon });
                  }}
                >
                  <IconPencil size={15} aria-hidden /> Editar
                </Button>
                <Button variant="ghost" onClick={() => setDeleting(cat)}>
                  <IconTrash size={15} aria-hidden /> Apagar
                </Button>
              </>
            )}
          </div>
        ))}
        {rows.length === 0 && (
          <p className="py-4 text-sm text-muted">Nenhuma categoria em {MODULE_LABEL[module]}.</p>
        )}
      </div>
      <ListPager
        page={paged.page}
        pageSize={paged.pageSize}
        rows={paged.slice.length}
        total={paged.total}
        onPage={paged.setPage}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Apagar categoria?"
        confirmLabel="Apagar"
        danger
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      >
        Os itens ficam sem categoria. Nada mais é apagado.
      </ConfirmDialog>
    </section>
  );
}
