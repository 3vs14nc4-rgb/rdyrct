/**
 * A TipTap JSON document (@react-email/editor), never HTML, parsed against an
 * allow-list of nodes and marks. The admin editor is cut down to the same list,
 * so a refusal here means a client that is not that editor.
 */
import * as v from "valibot";
import type { EmailBlock, EmailInline } from "./email-layout";
import { safeUrl } from "./email-html";
import type { DocBlock, DocInline, DocMark, NewsletterDoc } from "@/shared/types";

export type { NewsletterDoc };

const MAX_LIST_DEPTH = 4;
const MAX_NODES = 5_000;
const MAX_TEXT = 20_000;

const notAllowed = (what: string) => (issue: v.BaseIssue<unknown>) =>
  `Uma newsletter não pode conter um ${issue.received} (${what})`;

const markSchema = v.variant(
  "type",
  [
    v.object({ type: v.picklist(["bold", "italic", "underline"]) }),
    v.object({
      type: v.literal("link"),
      attrs: v.object({
        href: v.pipe(v.string("Um link precisa de um endereço"), v.maxLength(2_000)),
      }),
    }),
  ],
  notAllowed("marcação"),
);

const inlineSchema = v.variant(
  "type",
  [
    v.object({
      type: v.literal("text"),
      text: v.pipe(v.string(), v.maxLength(MAX_TEXT)),
      marks: v.optional(v.pipe(v.array(markSchema), v.maxLength(8))),
    }),
    v.object({ type: v.literal("hardBreak") }),
  ],
  notAllowed("nó em linha"),
);

const inlineContent = v.optional(v.array(inlineSchema));

// Annotated: TypeScript cannot infer a list of blocks that may be lists through v.lazy.
const blockSchema: v.GenericSchema<DocBlock> = v.lazy(() =>
  v.variant(
    "type",
    [
      v.object({ type: v.literal("paragraph"), content: inlineContent }),
      v.object({
        type: v.literal("heading"),
        attrs: v.object({ level: v.picklist([2, 3], "Os títulos são só grandes ou pequenos") }),
        content: inlineContent,
      }),
      v.object({ type: v.literal("horizontalRule") }),
      v.object({
        type: v.literal("button"),
        attrs: v.object({
          href: v.pipe(v.string("Um botão precisa de um link"), v.maxLength(2_000)),
        }),
        content: inlineContent,
      }),
      v.object({ type: v.literal("bulletList"), content: v.array(listItemSchema) }),
      v.object({
        type: v.literal("orderedList"),
        attrs: v.optional(
          v.object({
            start: v.optional(
              v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100_000))),
            ),
          }),
        ),
        content: v.array(listItemSchema),
      }),
    ],
    notAllowed("bloco"),
  ),
);

const listItemSchema = v.object({
  type: v.literal("listItem", "Uma lista guarda só itens de lista"),
  content: v.pipe(v.array(blockSchema), v.minLength(1, "Um item da lista está vazio")),
});

function inlineRuns(blocks: DocBlock[]): DocInline[] {
  return blocks.flatMap((block): DocInline[] => {
    if (block.type === "bulletList" || block.type === "orderedList") {
      return block.content.flatMap((item) => inlineRuns(item.content));
    }
    return "content" in block ? (block.content ?? []) : [];
  });
}

const docText = (doc: NewsletterDoc) =>
  inlineRuns(doc.content)
    .map((run) => (run.type === "text" ? run.text : ""))
    .join("");

interface DocSize {
  depth: number;
  nodes: number;
}

function measure(blocks: DocBlock[], depth = 0): DocSize {
  let deepest = depth;
  let nodes = 0;
  for (const block of blocks) {
    nodes += 1;
    if (block.type === "bulletList" || block.type === "orderedList") {
      for (const item of block.content) {
        const inner = measure(item.content, depth + 1);
        deepest = Math.max(deepest, inner.depth);
        nodes += 1 + inner.nodes;
      }
    } else if ("content" in block) {
      nodes += block.content?.length ?? 0;
    }
  }
  return { depth: deepest, nodes };
}

const buttonLabel = (content: DocInline[] | undefined) =>
  (content ?? [])
    .map((run) => (run.type === "text" ? run.text : " "))
    .join("")
    .trim();

function buttons(blocks: DocBlock[]): Extract<DocBlock, { type: "button" }>[] {
  return blocks.flatMap((block) => {
    if (block.type === "button") return [block];
    if (block.type === "bulletList" || block.type === "orderedList") {
      return block.content.flatMap((item) => buttons(item.content));
    }
    return [];
  });
}

export const newsletterDocSchema = v.pipe(
  v.object(
    {
      type: v.literal("doc", "O e-mail não é um documento do editor"),
      content: v.array(blockSchema),
    },
    "O e-mail não é um documento do editor",
  ),
  v.check((doc) => docText(doc).trim().length > 0, "Escreva o e-mail"),
  v.check((doc) => docText(doc).length <= MAX_TEXT, "O e-mail é longo demais"),
  v.check((doc) => measure(doc.content).nodes <= MAX_NODES, "O e-mail é longo demais"),
  v.check(
    (doc) => measure(doc.content).depth <= MAX_LIST_DEPTH,
    `As listas aninham no máximo ${MAX_LIST_DEPTH} níveis`,
  ),
  v.check(
    (doc) =>
      buttons(doc.content).every((b) => buttonLabel(b.content) && safeUrl(b.attrs.href) !== "#"),
    "Um botão precisa de um rótulo e um link http(s)",
  ),
);

function toInline(run: DocInline): EmailInline {
  if (run.type === "hardBreak") return { lineBreak: true };
  const marks = run.marks ?? [];
  const has = (type: DocMark["type"]) => marks.some((mark) => mark.type === type);
  const link = marks.find((mark) => mark.type === "link");
  return {
    text: run.text,
    ...(has("bold") && { bold: true }),
    ...(has("italic") && { italic: true }),
    ...(has("underline") && { underline: true }),
    ...(link && "attrs" in link && { href: link.attrs.href }),
  };
}

const blank = (content: DocInline[] | undefined) =>
  !content?.some((run) => run.type === "text" && run.text.trim());

const runsOf = (content: DocInline[] | undefined): EmailInline[] | null =>
  content && !blank(content) ? content.map(toInline) : null;

type DocList = Extract<DocBlock, { type: "bulletList" | "orderedList" }>;

function toList(block: DocList): EmailBlock {
  const items = block.content.map((item) => item.content.flatMap(toBlock));
  if (block.type === "bulletList") return { kind: "list", ordered: false, items };
  const start = block.attrs?.start || 1;
  return { kind: "list", ordered: true, ...(start !== 1 && { start }), items };
}

function toBlock(block: DocBlock): EmailBlock[] {
  switch (block.type) {
    case "paragraph": {
      const content = runsOf(block.content);
      return content ? [{ kind: "paragraph", content }] : [];
    }
    case "heading": {
      const content = runsOf(block.content);
      return content ? [{ kind: "heading", level: block.attrs.level, content }] : [];
    }
    case "horizontalRule":
      return [{ kind: "divider" }];
    case "button":
      return [{ kind: "button", label: buttonLabel(block.content), url: block.attrs.href }];
    case "bulletList":
    case "orderedList":
      return [toList(block)];
  }
}

export function docToBlocks(doc: NewsletterDoc): EmailBlock[] {
  return doc.content.flatMap(toBlock);
}
