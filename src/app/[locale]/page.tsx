import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { Link } from "@/i18n/navigation";
import { Calculator } from "@/components/Calculator";
import { HistorySection } from "@/components/HistorySection";
import { coverage } from "@/lib/cars/catalogue";

export default function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations("storyTeaser");

  return (
    <main>
      <Calculator coverage={{ min: coverage.minYear, max: coverage.maxYear }} />

      <div className="wrap">
        <div className="band">
          <HistorySection />
        </div>
        <div className="band">
          <h2 className="h-section">{t("heading")}</h2>
          <p className="mt-2 max-w-[60ch]">{t("body")}</p>
          <Link href="/how-it-works" className="link action mt-1">
            {t("link")}
          </Link>
        </div>
      </div>
    </main>
  );
}
