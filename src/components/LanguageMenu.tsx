"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

const SHORT: Record<Locale, string> = { "pt-BR": "PT", es: "ES", en: "EN" };
// Each language is named in itself, so these read the same in every locale.
const NAMES: Record<Locale, string> = { "pt-BR": "Português (Brasil)", es: "Español", en: "English" };

/**
 * One plate showing the current language; pressing it drops a short list of
 * the others. Disclosure pattern: a button with aria-expanded and a list of
 * plain links, so each language stays a real link to its page.
 */
export function LanguageMenu() {
  const t = useTranslations("header");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Opens toward the side with room: from the right edge, unless the header has wrapped the button to the left.
  const [align, setAlign] = useState<"start" | "end">("end");
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  function place() {
    const button = buttonRef.current?.getBoundingClientRect();
    const list = rootRef.current?.querySelector<HTMLElement>(".lang-menu");
    // Closed, the list has no width yet, so its CSS min-width stands in for it.
    const menu = list ? Math.max(list.offsetWidth, parseFloat(getComputedStyle(list).minWidth) || 0) : 0;
    setAlign(button && button.right < menu ? "start" : "end");
  }

  const links = () => Array.from(rootRef.current?.querySelectorAll<HTMLAnchorElement>("[data-lang-link]") ?? []);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = links();
    if (items.length === 0) return;
    e.preventDefault();
    if (!open) {
      // Render the open list now so its links are focusable before the next key press.
      place();
      flushSync(() => setOpen(true));
      links()[e.key === "ArrowDown" ? 0 : items.length - 1]?.focus();
      return;
    }
    const at = items.indexOf(document.activeElement as HTMLAnchorElement);
    const next = e.key === "ArrowDown" ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
    items[next]?.focus();
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        if (open && !rootRef.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="lang-trigger"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${t("language")}: ${NAMES[locale]}`}
        onClick={() => {
          if (!open) place();
          setOpen((o) => !o);
        }}
      >
        <span>
          <span className="sm:hidden">{SHORT[locale]}</span>
          <span className="max-sm:hidden">{NAMES[locale]}</span>
        </span>
        <ChevronDown aria-hidden size={16} strokeWidth={2} />
      </button>

      <ul id={listId} className="lang-menu" data-align={align} data-open={open || undefined}>
        {routing.locales.map((l) => {
          const current = l === locale;
          return (
            <li key={l}>
              <Link
                data-lang-link
                href={pathname}
                locale={l}
                lang={l}
                hrefLang={l}
                aria-current={current ? "true" : undefined}
                tabIndex={open ? undefined : -1}
                onClick={() => setOpen(false)}
                className="lang-option"
              >
                <span className="w-7 shrink-0 text-ink-2">{SHORT[l]}</span>
                <span className="flex-1">{NAMES[l]}</span>
                {current && <Check aria-hidden size={18} strokeWidth={2} />}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
