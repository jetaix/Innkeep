import { type LucideIcon, Monitor, Moon, Sun } from "lucide-react";
import { LOCALE_NAMES, LOCALES, THEMES, type Theme } from "@/i18n/config";
import { setLocale, useI18n } from "../i18n";
import { setTheme, useTheme } from "../theme";
import { Segmented } from "../ui/segmented";

const THEME_ICON: Record<Theme, LucideIcon> = { system: Monitor, light: Sun, dark: Moon };

/** System, light or dark. Kept in this browser; "system" follows the device. */
export function ThemeSwitch({ withLabels = false }: { withLabels?: boolean }) {
  const { m } = useI18n();
  const theme = useTheme();
  return (
    <Segmented
      label={m.common.preferences.theme}
      value={theme}
      onChange={setTheme}
      options={THEMES.map((value) => ({
        value,
        label: m.common.preferences[value],
        icon: THEME_ICON[value],
        short: withLabels ? m.common.preferences[value] : undefined,
      }))}
    />
  );
}

/** English or French. Kept in a cookie, so the server can answer in it too. */
export function LanguageSwitch({ withLabels = false }: { withLabels?: boolean }) {
  const { m, locale } = useI18n();
  return (
    <Segmented
      label={m.common.preferences.language}
      value={locale}
      onChange={setLocale}
      options={LOCALES.map((value) => ({
        value,
        label: LOCALE_NAMES[value],
        short: withLabels ? LOCALE_NAMES[value] : value.toUpperCase(),
      }))}
    />
  );
}
