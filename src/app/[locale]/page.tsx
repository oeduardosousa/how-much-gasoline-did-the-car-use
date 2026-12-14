import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Calculator } from "@/components/Calculator";
import { Hero } from "@/components/Hero";
import { HistorySection } from "@/components/HistorySection";
import { coverage } from "@/lib/cars/catalogue";

export default function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations();

  return (
    <main>
      <p className="border-b-2 border-ink bg-slat">
        <span className="mx-auto flex max-w-[1280px] items-start gap-2 px-4 py-2 t-body-sm sm:px-6">
          <span className="sample-tag shrink-0">{t("sample.tag")}</span>
          <span>{t("sample.banner")}</span>
        </span>
      </p>

      <Calculator
        coverage={{ min: coverage.minYear, max: coverage.maxYear }}
        intro={<Hero question={t("hero.question")} lead={t("hero.lead")} />}
      />

      <div className="border-t-2 border-ink">
        <div className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 md:py-24">
          <HistorySection />
        </div>
      </div>

      <div className="border-t-2 border-ink bg-slat">
        <div className="mx-auto grid max-w-[1280px] gap-6 px-4 py-16 sm:px-6 md:grid-cols-12 md:items-end md:py-24">
          <h2 className="t-display uppercase md:col-span-7">{t("storyTeaser.heading")}</h2>
          <div className="md:col-span-5">
            <p className="max-w-[52ch]">{t("storyTeaser.body")}</p>
            <Link href="/how-it-works" className="btn btn-secondary mt-4">
              {t("storyTeaser.link")}
              <ArrowRight aria-hidden size={20} strokeWidth={2} />
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
