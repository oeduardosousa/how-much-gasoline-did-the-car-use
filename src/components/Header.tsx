"use client";

import { useTranslations } from "next-intl";
import { History } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useHistory } from "./HistoryProvider";
import { LanguageMenu } from "./LanguageMenu";

export function Header() {
  const t = useTranslations("header");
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
        {/* Same face as the step headings below, not a separate condensed logotype. */}
        <Link href="/" className="t-title uppercase no-underline">
          {t("wordmark")}
        </Link>
        <div className="flex items-center gap-4">
          <nav aria-label={t("language")}>
            <LanguageMenu />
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
