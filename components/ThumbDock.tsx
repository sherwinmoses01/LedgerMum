"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, CalendarClock, ReceiptText, Target, Menu } from "lucide-react";
import { useHand } from "@/lib/handedness";
import { useT } from "@/lib/i18n";

/**
 * Persistent one-hand bottom navigation dock.
 * Automatically mirrors the Menu trigger onto the user's dominant thumb side (left or right).
 */
export function ThumbDock({
  onOpenMenu,
}: {
  onOpenMenu: () => void;
}) {
  const pathname = usePathname();
  const { hand, haptic } = useHand();
  const { t } = useT();

  const navItems = [
    { href: "/", label: t("dock.home"), icon: Home, active: pathname === "/" },
    { href: "/plan", label: t("dock.plan"), icon: CalendarClock, active: pathname.startsWith("/plan") },
    { href: "/spend", label: t("dock.spend"), icon: ReceiptText, active: pathname.startsWith("/spend") },
    { href: "/goals", label: t("dock.goals"), icon: Target, active: pathname.startsWith("/goals") },
  ];

  const menuButton = (
    <button
      type="button"
      onClick={() => {
        haptic(10);
        onOpenMenu();
      }}
      className="flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-muted transition active:scale-95 hover:text-ink"
      aria-label={t("home.menu")}
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-surface text-ink">
        <Menu className="h-4.5 w-4.5" />
      </span>
      <span className="text-[10px] font-semibold leading-none">{t("dock.menu")}</span>
    </button>
  );

  const orderedNav = hand === "left" ? [menuButton, ...navItems.map(renderNav)] : [...navItems.map(renderNav), menuButton];

  function renderNav(item: (typeof navItems)[number]) {
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => haptic(6)}
        className={`flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl transition active:scale-95 ${
          item.active ? "text-brand" : "text-muted hover:text-ink"
        }`}
      >
        <span
          className={`flex h-7 w-10 items-center justify-center rounded-xl transition ${
            item.active ? "bg-ok-bg text-brand" : ""
          }`}
        >
          <Icon className="h-4.5 w-4.5" strokeWidth={item.active ? 2.4 : 2} />
        </span>
        <span className={`text-[10px] leading-none ${item.active ? "font-bold" : "font-semibold"}`}>
          {item.label}
        </span>
      </Link>
    );
  }

  return (
    <nav
      aria-label="Primary bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center pointer-events-none"
    >
      <div className="pointer-events-auto flex w-full max-w-[480px] items-center gap-1 border-t border-line bg-card/95 px-2 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+6px)] backdrop-blur-md shadow-[0_-4px_20px_rgba(23,33,28,0.05)]">
        {orderedNav}
      </div>
    </nav>
  );
}
