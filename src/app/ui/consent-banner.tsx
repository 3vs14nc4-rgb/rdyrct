import { Link } from "@tanstack/react-router";
import { Button } from "./button";
import { cn } from "./cn";
import { openConsentBanner, useConsentBannerVisible } from "../lib/consent";
import { grantAnalyticsConsent, revokeAnalyticsConsent } from "../lib/posthog";
import { ELILINK_SITE } from "@/shared/site";

const OPERATOR_PRIVACY_URL = import.meta.env.VITE_PRIVACY_URL;

// PostHog stays off (nothing loads, nothing is sent) until the visitor picks "Accept".
// The session cookie is strictly necessary and needs no consent.
export function ConsentBanner() {
  const visible = useConsentBannerVisible();
  if (!visible) return null;
  return (
    <div
      role="region"
      aria-label="Consentimento de cookies"
      data-consent-banner
      className="fixed right-4 bottom-4 z-50 max-w-xs max-sm:left-4 max-sm:max-w-none rounded-xl bg-surface/95 p-4 text-xs text-muted smooth-shadow-ring-xl backdrop-blur"
    >
      <p className="leading-relaxed">
        Um cookie mantém você conectado. Com seu consentimento, também medimos o uso do EliLink,
        incluindo esta visita. Sem publicidade.
        <PrivacyLink />
      </p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="outline" className="flex-1" onClick={revokeAnalyticsConsent}>
          Recusar
        </Button>
        {/* Same variant on purpose: the Garante and the EDPB treat a bright
           Accept next to a muted Reject as steering the answer. */}
        <Button size="sm" variant="outline" className="flex-1" onClick={grantAnalyticsConsent}>
          Aceitar
        </Button>
      </div>
    </div>
  );
}

export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    // Tailwind v4 gives buttons the default cursor, so the pointer has to be asked for.
    <button type="button" onClick={openConsentBanner} className={cn("cursor-pointer", className)}>
      Ajustes de cookies
    </button>
  );
}

function PrivacyLink() {
  const className =
    "text-accent underline decoration-accent/40 underline-offset-2 [@media(hover:hover)]:hover:decoration-accent";
  if (ELILINK_SITE) {
    return (
      <>
        {" "}
        <Link to="/privacy" hash="cookies" className={className}>
          Política de privacidade
        </Link>
      </>
    );
  }
  if (!OPERATOR_PRIVACY_URL) return null;
  return (
    <>
      {" "}
      <a href={OPERATOR_PRIVACY_URL} className={className}>
        Política de privacidade
      </a>
    </>
  );
}
