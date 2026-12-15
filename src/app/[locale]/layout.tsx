import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { HistoryProvider } from "@/components/HistoryProvider";
import { coverage } from "@/lib/cars/catalogue";
import "../globals.css";

const overpass = Overpass({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  variable: "--font-overpass",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: { languages: Object.fromEntries(routing.locales.map((l) => [l, `/${l}`])) },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <html lang={locale} className={overpass.variable}>
      <body className="flex min-h-dvh flex-col">
        <NextIntlClientProvider>
          <HistoryProvider>
            <Header />
            <div className="flex-1">{children}</div>
            <Footer minYear={coverage.minYear} maxYear={coverage.maxYear} />
          </HistoryProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
