import { Link } from "@tanstack/react-router";
import { Search } from "@/app/ui/icons";
import { buttonClass } from "../ui/button-class";
import { Shortcut } from "../ui/kbd";
import { MOD_KEY } from "../lib/shortcut";
import { openCommandMenu } from "../lib/shortcut";
import { ActionIcon } from "@/app/ui/action-icon";

export function AppNotFound() {
  return (
    <div className="mx-auto mt-16 flex max-w-[440px] flex-col items-center gap-3 text-center md:mt-[120px]">
      <span className="font-mono text-[0.8125rem] text-muted">404</span>
      <h1 className="text-[22px] font-semibold text-balance">Esta página não existe</h1>
      <p className="text-pretty text-muted">
        O endereço pode estar digitado errado, ou a página mudou. Seus links e dados estão bem.
      </p>
      <div className="mt-1.5 flex flex-wrap justify-center gap-2">
        <Link to="/dashboard" className={buttonClass({ variant: "primary" })}>
          <ActionIcon label="Ir para o painel" /> Ir para o painel
        </Link>
        <button
          type="button"
          onClick={openCommandMenu}
          className={buttonClass({ variant: "ghost" })}
        >
          <Search size={15} aria-hidden />
          Buscar
          <Shortcut keys={[MOD_KEY, "K"]} className="gap-0.5 max-md:hidden" />
        </button>
      </div>
    </div>
  );
}
