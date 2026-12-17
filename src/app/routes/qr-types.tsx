import { useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { MarketingPage } from "../components/marketing-page";
import { Field, Input } from "../ui/field";
import { MenuSelect } from "../ui/menu";
import { Switch } from "../ui/switch";
import { QrCard, QrFaq, type QrTypePath } from "./qr-generator";
import type { QrValues } from "../lib/qr-look";
import {
  vcardPayload,
  whatsappPayload,
  wifiPayload,
  type Contact,
  type WifiSecurity,
} from "../lib/qr-payloads";

const EMPTY_QR: QrValues = {
  qrStyle: "",
  qrColor: "",
  qrLogo: "",
  qrCorner: "",
  qrBg: "",
  qrEyeColor: "",
  qrLogoSize: "",
};

function QrTypePage({
  path,
  title,
  intro,
  encoded,
  label,
  name,
  values,
  setValues,
  fields,
  explainer,
  faqs,
}: {
  path: QrTypePath;
  title: string;
  intro: string;
  encoded: string;
  label?: string;
  name: string;
  values: QrValues;
  setValues: Dispatch<SetStateAction<QrValues>>;
  fields: ReactNode;
  explainer: ReactNode;
  faqs: { q: string; a: string }[];
}) {
  return (
    <MarketingPage
      path={path}
      title={title}
      intro={intro}
      hero={
        <QrCard
          encoded={encoded}
          label={label}
          values={values}
          setValues={setValues}
          name={name}
          current={path}
        >
          {fields}
        </QrCard>
      }
    >
      <div className="flex flex-col items-center gap-12 py-12">
        <section className="flex w-full flex-col gap-3 text-sm">{explainer}</section>

        <QrFaq faqs={faqs} />
      </div>
    </MarketingPage>
  );
}

const WIFI_SECURITY: { value: WifiSecurity; label: string }[] = [
  { value: "WPA", label: "WPA, WPA2 ou WPA3" },
  { value: "WEP", label: "WEP" },
  { value: "nopass", label: "Nenhuma (rede aberta)" },
];
export function WifiQrPage() {
  const [values, setValues] = useState<QrValues>(EMPTY_QR);
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [security, setSecurity] = useState<WifiSecurity>("WPA");
  const [hidden, setHidden] = useState(false);
  return (
    <QrTypePage
      path="/wifi-qr-code"
      title="Gerador de código QR de Wi-Fi"
      intro="Crie um código QR que conecta à sua rede Wi-Fi quando um convidado aponta a câmera do celular para ele. Sem digitar a senha, sem conta, e a senha nunca sai do seu navegador."
      // The name as typed: a network called " Home" is not "Home". The image is named for the network,
      // since the code holds the password and a screen reader would read it out.
      encoded={wifiPayload({ ssid, password, security, hidden })}
      label={`Código QR para conectar a ${ssid.trim()}`}
      name="wifi-qr"
      values={values}
      setValues={setValues}
      fields={
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome da rede">
              <Input
                value={ssid}
                onChange={(e) => setSsid(e.target.value)}
                placeholder="Convidados do café"
                autoComplete="off"
              />
            </Field>
            <Field label="Senha">
              <Input
                value={security === "nopass" ? "" : password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={security === "nopass"}
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
          </div>
          <Field label="Segurança">
            <MenuSelect
              label="Segurança"
              value={security}
              onChange={(next) =>
                setSecurity(WIFI_SECURITY.find((s) => s.value === next)?.value ?? "WPA")
              }
              options={WIFI_SECURITY}
            />
          </Field>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span>Rede oculta</span>
            <Switch checked={hidden} onCheckedChange={setHidden} label="Rede oculta" />
          </div>
        </>
      }
      explainer={
        <>
          <h2 className="text-xl font-bold text-balance">Como funciona um código QR de Wi-Fi</h2>
          <p className="text-muted">
            O código guarda o nome da rede, a senha e o tipo de segurança em uma linha de texto. A
            câmera de um iPhone ou de um celular Android lê e oferece a conexão. Nada passa pelo
            EliLink nem por mais ninguém: o celular fala direto com seu roteador.
          </p>
          <p className="text-muted">
            Mude a senha e o código para de funcionar, então crie um novo. Imprima onde os
            convidados esperam, como um cartão na mesa, um cardápio ou a porta da geladeira.
          </p>
        </>
      }
      faqs={[
        {
          q: "É seguro colocar minha senha de Wi-Fi em um código QR?",
          a: "Quem escanear o código pode conectar, igual a quem você conta a senha. Use para uma rede de convidados, não aquela em que estão seus computadores de trabalho. O código é criado no seu navegador, então o EliLink nunca vê a senha.",
        },
        {
          q: "Qual opção de segurança eu escolho?",
          a: "WPA, WPA2 ou WPA3 para quase todo roteador feito nos últimos quinze anos. Escolha Nenhuma só para uma rede aberta, sem senha.",
        },
        {
          q: "Um código QR de Wi-Fi expira?",
          a: "Não. Ele funciona até você mudar o nome da rede ou a senha.",
        },
        {
          q: "Preciso de um aplicativo para escanear?",
          a: "Não. O aplicativo de câmera dos iPhones (iOS 11 em diante) e da maioria dos celulares Android lê códigos de Wi-Fi e oferece a conexão.",
        },
      ]}
    />
  );
}

const EMPTY_CONTACT: Contact = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  company: "",
  jobTitle: "",
  website: "",
};

const CONTACT_FIELDS: [key: keyof Contact, label: string, type: string, autoComplete: string][] = [
  ["phone", "Telefone", "tel", "tel"],
  ["email", "E-mail", "email", "email"],
  ["company", "Empresa", "text", "organization"],
  ["jobTitle", "Cargo", "text", "organization-title"],
  ["website", "Site", "url", "url"],
];
export function VcardQrPage() {
  const [values, setValues] = useState<QrValues>(EMPTY_QR);
  const [contact, setContact] = useState<Contact>(EMPTY_CONTACT);
  const set = (key: keyof Contact) => (e: { target: { value: string } }) =>
    setContact((current) => ({ ...current, [key]: e.target.value }));
  return (
    <QrTypePage
      path="/vcard-qr-code"
      title="Gerador de código QR vCard para cartões de visita"
      intro="Coloque seus dados de contato em um código QR para um cartão de visita, um crachá ou uma assinatura de e-mail. Um escaneamento salva você nos contatos de alguém. Grátis, sem conta, e nada do que você digita sai do seu navegador."
      encoded={vcardPayload(contact)}
      name="vcard-qr"
      values={values}
      setValues={setValues}
      fields={
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nome">
              <Input
                value={contact.firstName}
                onChange={set("firstName")}
                autoComplete="given-name"
              />
            </Field>
            <Field label="Sobrenome">
              <Input
                value={contact.lastName}
                onChange={set("lastName")}
                autoComplete="family-name"
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {CONTACT_FIELDS.map(([key, label, type, autoComplete]) => (
              <Field key={key} label={label}>
                <Input
                  type={type}
                  value={contact[key]}
                  onChange={set(key)}
                  autoComplete={autoComplete}
                />
              </Field>
            ))}
          </div>
        </>
      }
      explainer={
        <>
          <h2 className="text-xl font-bold text-balance">O que um código QR vCard guarda</h2>
          <p className="text-muted">
            Um vCard é o formato de contato que a agenda de todo celular lê. O código guarda seus
            dados como texto, em vCard 3.0, então a câmera do celular oferece salvá-los como um novo
            contato, sem aplicativo nem site no meio.
          </p>
          <p className="text-muted">
            Quanto mais você preencher, mais denso o código fica. Em um cartão de visita, fique com
            nome, telefone e e-mail, imprima o código com pelo menos 2 cm de largura e escaneie uma
            prova antes de encomendar o lote.
          </p>
        </>
      }
      faqs={[
        {
          q: "Posso mudar os dados depois de imprimir?",
          a: "Não. Os dados estão no próprio código, então um novo telefone significa um novo código. Para manter um único código impresso, coloque um link para uma página com seus dados em um código QR feito para um link curto que você possa redirecionar.",
        },
        {
          q: "Funciona no iPhone e no Android?",
          a: "Sim. As duas câmeras leem códigos vCard e oferecem adicionar o contato.",
        },
        {
          q: "O código QR vCard é grátis?",
          a: "Sim, sem conta, sem marca d’água e sem expiração. O código é criado no seu navegador.",
        },
      ]}
    />
  );
}
export function WhatsappQrPage() {
  const [values, setValues] = useState<QrValues>(EMPTY_QR);
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  return (
    <QrTypePage
      path="/whatsapp-qr-code"
      title="Gerador de código QR de WhatsApp"
      intro="Crie um código QR que abre uma conversa de WhatsApp com seu número, com uma mensagem já digitada se você quiser. Grátis, sem conta, e criado no seu navegador."
      encoded={whatsappPayload(phone, message)}
      name="whatsapp-qr"
      values={values}
      setValues={setValues}
      fields={
        <>
          <Field label="Telefone, com código do país">
            <Input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+55 27 99999-9999"
              autoComplete="tel"
            />
          </Field>
          <Field label="Mensagem (opcional)">
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Oi, vi seu cartaz"
              autoComplete="off"
            />
          </Field>
        </>
      }
      explainer={
        <>
          <h2 className="text-xl font-bold text-balance">Como funciona um código QR de WhatsApp</h2>
          <p className="text-muted">
            O código guarda um link wa.me, o endereço do próprio WhatsApp para iniciar uma conversa.
            Escanear abre o WhatsApp em uma conversa com seu número, com sua mensagem digitada e
            pronta para enviar. Quem escaneia não precisa salvar seu número antes.
          </p>
          <p className="text-muted">
            Escreva o número com o código do país e sem o zero inicial: +55 27 99999-9999, não 027
            99999-9999.
          </p>
        </>
      }
      faqs={[
        {
          q: "Quem escaneia precisa ter meu número salvo?",
          a: "Não. O link wa.me abre uma conversa com qualquer número de WhatsApp.",
        },
        {
          q: "Posso contar quantas pessoas escaneiam?",
          a: "Não com um código que guarda o próprio link wa.me. Crie um link curto para o endereço wa.me no EliLink e um código QR para ele: cada escaneamento é contado, e você pode mudar o número depois sem reimprimir.",
        },
        {
          q: "Funciona com WhatsApp Business?",
          a: "Sim. Links wa.me abrem números de WhatsApp Business do mesmo jeito.",
        },
      ]}
    />
  );
}
