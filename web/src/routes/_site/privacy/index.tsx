import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage } from "../../../features/marketing/policy-page";
import { loadMessages, readMessages } from "../../../i18n";
import { pageHead } from "../../../site";

/** The website's own privacy policy, with the way to the app's and the extension's. */
export const Route = createFileRoute("/_site/privacy/")({
  loader: () => loadMessages("privacy"),
  head: () => {
    const t = readMessages("privacy").privacy.site;
    return pageHead({ title: t.title, description: t.description, path: "/privacy" });
  },
  component: () => <PolicyPage />,
});
