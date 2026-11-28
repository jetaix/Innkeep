import { createFileRoute } from "@tanstack/react-router";
import { MobilePage } from "../../features/marketing/mobile-page";
import { readMessages } from "../../i18n";
import { pageHead, site, siteUrl } from "../../site";

/** Innkeep for iPhone: what the app shows, and the way to the App Store. */
export const Route = createFileRoute("/_site/app")({
  head: () => {
    const t = readMessages("mobile").mobile.page;
    return pageHead({
      title: t.title,
      description: t.description,
      path: "/app",
      structured: {
        "@context": "https://schema.org",
        "@type": "MobileApplication",
        name: site.name,
        description: t.description,
        url: `${siteUrl}/app`,
        installUrl: site.appStore,
        applicationCategory: "BusinessApplication",
        operatingSystem: "iOS",
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      },
    });
  },
  component: MobilePage,
});
