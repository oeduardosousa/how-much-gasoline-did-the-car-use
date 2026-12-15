import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function Footer({ minYear, maxYear }: { minYear: number; maxYear: number }) {
  const t = useTranslations("footer");
  return (
    <footer className="wrap mt-20">
      <div className="grid gap-x-10 gap-y-3 border-t border-hair pt-6 pb-10 text-sm text-ink-2 sm:grid-cols-2">
        <div className="space-y-3">
          <p className="text-ink">{t("estimate")}</p>
          <p>
            <Link href="/how-it-works" className="link">
              {t("method")}
            </Link>
          </p>
          <p>{t("credit")}</p>
        </div>
        <div className="space-y-3">
          <p>{t("sources", { min: minYear, max: maxYear })}</p>
          <p>{t("routes")}</p>
          <p>{t("gemini")}</p>
        </div>
      </div>
    </footer>
  );
}
