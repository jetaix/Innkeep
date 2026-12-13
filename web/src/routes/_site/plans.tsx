import { createFileRoute } from "@tanstack/react-router";
import { PlansPage } from "../../features/marketing/plans-page";
import { loadMessages, readMessages } from "../../i18n";
import { pageHead } from "../../site";

export const Route = createFileRoute("/_site/plans")({
  loader: () => loadMessages("billing"),
  head: () => {
    const t = readMessages("billing").billing.plans;
    return pageHead({ title: t.title, description: t.description, path: "/plans" });
  },
  component: PlansPage,
});
