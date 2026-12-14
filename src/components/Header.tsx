"use client";

import { useLocale, useTranslations } from "next-intl";
import { History } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { useHistory } from "./HistoryProvider";

const SHORT: Record<Locale, string> = { "pt-BR": "PT", es: "ES", en: "EN" };
const NAMES: Record<Locale, string> = { "pt-BR": "Português (Brasil)", es: "Español", en: "English" };

export function Header() {
  const t = useTranslations("header");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const { entries, ready } = useHistory();

  return (
    <header className="border-b-2 border-ink bg-board">
      <a
        href="#calculator"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-led-amber focus:px-4 focus:py-3 focus:border-2 focus:border-ink t-label"
      >
        {t("skip")}
      </a>
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
        <Link href="/" className="t-title uppercase no-underline" style={{ fontVariationSettings: '"wdth" 70', fontWeight: 800 }}>
          {t("wordmark")}
        </Link>
        <div className="flex items-center gap-4">
          <nav aria-label={t("language")}>
            <ul className="flex items-center gap-2">
              {routing.locales.map((l) => (
                <li key={l}>
                  <Link
                    href={pathname}
                    locale={l}
                    lang={l}
                    hrefLang={l}
                    aria-current={l === locale ? "true" : undefined}
                    aria-label={NAMES[l]}
                    className={`t-label inline-flex min-h-11 min-w-11 items-center justify-center px-2 ${
                      l === locale ? "border-2 border-ink" : "underline decoration-2 underline-offset-4"
                    }`}
                  >
                    {SHORT[l]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Link href="/#history" className="btn-quiet">
            <History aria-hidden size={20} strokeWidth={2} />
            <span>{t("history")}</span>
            <span className="num t-data normal-case tracking-normal" aria-live="polite">
              {ready ? `(${entries.length})` : ""}
              <span className="sr-only">{ready ? t("historyCount", { count: entries.length }) : ""}</span>
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
