import * as stylex from "@stylexjs/stylex";
import { ExternalLink, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "../i18n";
import { buttonStyle } from "./button";
import { Hidden } from "./primitives";

/**
 * A small button that opens one of the host's platform pages in a new tab so the
 * Innkeep extension can read it and update Innkeep: reservations on the
 * Reservations page, prices on the Pricing page. The sync arrow says what it is
 * for, the arrow out says it opens a tab.
 *
 * Deliberately not `noreferrer`: the extension recognises a tab opened from
 * Innkeep by its referrer.
 */
export function SyncLink({ href, title, children }: { href: string; title: string; children: ReactNode }) {
  const { m } = useI18n();
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      title={title}
      {...stylex.props(buttonStyle({ size: "sm" }))}
    >
      <RefreshCw aria-hidden size={14} />
      {children}
      <ExternalLink aria-hidden size={14} />
      <Hidden>{m.common.actions.newTab}</Hidden>
    </a>
  );
}
