import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Story } from "@/components/Story";
import { getCar } from "@/lib/cars/catalogue";

/** The example car: the first row of the 2026 Inmetro table, a common flex hatch. */
const EXAMPLE_CAR_ID = "2026-fiat-mobi-trekking-1-0-6v-m-5-flex";

export async function generateMetadata({ params }: PageProps<"/[locale]/how-it-works">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("storyTitle") };
}

export default async function HowItWorks({ params }: PageProps<"/[locale]/how-it-works">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const car = getCar(EXAMPLE_CAR_ID);
  if (!car) notFound();
  return <Story car={car} />;
}
