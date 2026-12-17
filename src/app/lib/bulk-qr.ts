import type { LinkDTO } from "@/shared/types";
import { qrDataUrl } from "../components/qr";
import { resolveLook } from "./qr-look";
import { resolveQrLook, type OrgQr } from "./org-qr";
import { downloadBlob } from "./csv";
import { zipStored } from "./zip";

function fileName(link: LinkDTO): string {
  const host = new URL(link.url).host;
  return `${host}-${link.slug}`.replace(/[^\w.-]+/g, "-") + ".png";
}

function bytesOf(dataUrl: string): Uint8Array {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// One after another: each is a 1024px canvas, and twenty-five together is
// memory a phone refuses.
export async function downloadQrCodes(links: LinkDTO[], orgQr: OrgQr): Promise<void> {
  const files: { name: string; data: Uint8Array }[] = [];
  for (const link of links) {
    const look = resolveLook(resolveQrLook(link, orgQr));
    // react-doctor-disable-next-line react-doctor/async-await-in-loop -- one canvas at a time on purpose, see above.
    files.push({ name: fileName(link), data: bytesOf(await qrDataUrl(link.url, look, "png")) });
  }
  if (files.length === 1) {
    downloadBlob(files[0].name, new Blob([files[0].data.slice().buffer], { type: "image/png" }));
    return;
  }
  downloadBlob(`qr-codes-${files.length}.zip`, zipStored(files));
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Folha de impressão com os QR selecionados, título e endereço curto. */
export async function printQrCodes(links: LinkDTO[], orgQr: OrgQr): Promise<void> {
  const cards: string[] = [];
  for (const link of links) {
    const look = resolveLook(resolveQrLook(link, orgQr));
    // react-doctor-disable-next-line react-doctor/async-await-in-loop -- um canvas por vez, como no download.
    const img = await qrDataUrl(link.url, look, "png");
    cards.push(
      `<figure><img src="${img}" alt=""><figcaption><strong>${esc(link.title || link.slug)}</strong><span>${esc(link.url.replace(/^https?:\/\//, ""))}</span></figcaption></figure>`,
    );
  }
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Códigos QR · EliLink</title><style>body{font-family:system-ui,sans-serif;margin:16mm;color:#1a2b22}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(42mm,1fr));gap:8mm}figure{margin:0;text-align:center;break-inside:avoid}img{width:100%;aspect-ratio:1}figcaption{display:flex;flex-direction:column;gap:1mm;font-size:10pt}span{color:#43584b;font-size:8.5pt;overflow-wrap:anywhere}@media print{button{display:none}}</style></head><body><button onclick="print()">Imprimir</button><main>${cards.join("")}</main><script>addEventListener('load',()=>setTimeout(()=>print(),250))</script></body></html>`;
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const opened = window.open(url, "_blank", "noopener,noreferrer");
  if (!opened) throw new Error("popup bloqueado");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
