import { createFileRoute } from "@tanstack/react-router";
import { WEB_PRICE } from "@/features/billing/rules";
import { createFormat } from "@/i18n/format";
import { PlansPage } from "../../features/marketing/plans-page";
import { currentLocale, loadMessages, readMessages } from "../../i18n";
import { pageHead } from "../../site";

export const Route = createFileRoute("/_site/plans")({
  loader: () => loadMessages("billing"),
  head: () => {
    const t = readMessages("billing").billing.plans;
    const price = createFormat(currentLocale()).money(WEB_PRICE.amount, WEB_PRICE.currency);
    return pageHead({ title: t.title, description: t.description(price), path: "/plans" });
  },
  component: PlansPage,
});
