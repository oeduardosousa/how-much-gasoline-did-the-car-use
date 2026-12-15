"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useHistory } from "./HistoryProvider";
import { LanguageMenu } from "./LanguageMenu";

export function Header() {
  const t = useTranslations("header");
  const { entries, ready } = useHistory();

  return (
    <header className="wrap">
      <a href="#calculator" className="skip">
        {t("skip")}
      </a>
      <div className="site-header">
        <Link href="/" className="brand">
          {t("wordmark")}
        </Link>
        <div className="site-nav">
          <nav aria-label={t("language")}>
            <LanguageMenu />
          </nav>
          <Link href="/#history" className="link link-ink action">
            {t("trips")}
            <span className="num ml-1" aria-hidden="true">
              {ready ? `(${entries.length})` : ""}
            </span>
            <span className="sr-only" aria-live="polite">
              {ready ? t("tripsCount", { count: entries.length }) : ""}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
