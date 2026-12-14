import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function Footer({ minYear, maxYear }: { minYear: number; maxYear: number }) {
  const t = useTranslations("footer");
  return (
    <footer className="on-panel bg-panel text-panel-text border-t-4 border-ink">
      <div className="mx-auto grid max-w-[1280px] gap-6 px-4 py-12 sm:px-6 md:grid-cols-12">
        <div className="md:col-span-5">
          <Link href="/how-it-works" className="t-label text-led-amber underline decoration-2 underline-offset-4 inline-flex min-h-11 items-center">
            {t("method")}
          </Link>
          <p className="t-body-sm mt-3 text-panel-muted max-w-[68ch]">{t("estimate")}</p>
        </div>
        <div className="md:col-span-7 space-y-3 t-body-sm text-panel-muted max-w-[68ch]">
          <p>{t("sources", { min: minYear, max: maxYear })}</p>
          <p>{t("routes")}</p>
          <p>{t("gemini")}</p>
          <p>{t("credit")}</p>
        </div>
      </div>
    </footer>
  );
}
