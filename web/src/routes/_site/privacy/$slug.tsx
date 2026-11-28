import { createFileRoute, notFound } from "@tanstack/react-router";
import { isPolicy } from "@/features/marketing/privacy";
import { PolicyPage } from "../../../features/marketing/policy-page";
import { loadMessages, readMessages } from "../../../i18n";
import { pageHead } from "../../../site";

/** The privacy policy of one thing a store lists: the phone app, or the browser extension. */
export const Route = createFileRoute("/_site/privacy/$slug")({
  loader: ({ params }) => {
    if (!isPolicy(params.slug)) throw notFound();
    return loadMessages("privacy");
  },
  head: ({ params: { slug } }) => {
    if (!isPolicy(slug)) return {};
    const policy = readMessages("privacy").privacy.policies[slug];
    return pageHead({ title: policy.title, description: policy.description, path: `/privacy/${slug}` });
  },
  component: Policy,
});

function Policy() {
  const { slug } = Route.useParams();
  return isPolicy(slug) ? <PolicyPage current={slug} /> : null;
}
