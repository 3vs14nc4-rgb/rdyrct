import type { ComponentType } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Calendar,
  Check,
  Copy,
  CreditCard,
  Download,
  Eye,
  Globe,
  Key,
  Link,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "./icons";

// Ícone único de ação (design system 1.0.2): todo botão de ação tem ícone,
// sempre do mesmo conjunto (ui/icons.tsx), tamanho e traço únicos. O Button
// escolhe pelo rótulo quando a tela não passa um; `icon={null}` desliga.
type IconType = ComponentType<{ size?: number; className?: string; "aria-hidden"?: boolean }>;

const RULES: [RegExp, IconType][] = [
  [/cancelar|fechar|negar|descartar|não, obrigado|reject/i, X],
  [/apagar|excluir|remover|delete/i, Trash2],
  [/banir|bloquear|suspender/i, Ban],
  [/salvar|aplicar/i, Save],
  [/pronto|permitir|aceitar|confirmar/i, Check],
  [/criar|adicionar|novo|nova/i, Plus],
  [/editar|alterar|renomear/i, Pencil],
  [/enviar|convidar/i, Send],
  [/copiar/i, Copy],
  [/baixar|exportar|download/i, Download],
  [/importar|enviar arquivo|upload/i, Upload],
  [/tentar de novo|recarregar|atualizar|redefinir/i, RefreshCw],
  [/voltar/i, ArrowLeft],
  [/continuar|próximo|começar|entrar|ir para|ver planos|upgrade|mudar para/i, ArrowRight],
  [/buscar|pesquisar/i, Search],
  [/ver|pré-visualizar|mostrar/i, Eye],
  [/senha|chave/i, Key],
  [/sair|desconectar/i, LogOut],
  [/domínio/i, Globe],
  [/qr/i, QrCode],
  [/link/i, Link],
  [/equipe|membro|pessoa/i, UserPlus],
  [/plano|pagamento|assinatura/i, CreditCard],
  [/agendar|calendário/i, Calendar],
  [/e-mail|email/i, Mail],
  [/ajustes|configura/i, Settings],
  [/proteger|segurança/i, ShieldCheck],
  [/travar|bloqueio/i, Lock],
];

export function actionIconFor(label: string, variant?: string): IconType {
  for (const [pattern, Icon] of RULES) if (pattern.test(label)) return Icon;
  if (variant === "danger") return Trash2;
  if (variant === "primary") return Check;
  return ArrowRight;
}

export function ActionIcon({
  label,
  variant,
  size = 15,
}: {
  label: string;
  variant?: string;
  size?: number;
}) {
  const Icon = actionIconFor(label, variant);
  return <Icon aria-hidden size={size} className="shrink-0" />;
}
