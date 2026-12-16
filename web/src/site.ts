/**
 * What Innkeep is called and where this copy of it lives, for the public
 * pages and their head tags.
 */
export const site = {
  name: "Innkeep",
  tagline: "The open-source channel manager for hosts with one or two places",
  description:
    "Innkeep keeps your Airbnb and Booking.com calendars in sync, shows what you will earn after costs and tells you what to fix. Free, open source and self-hosted.",
  repo: "https://github.com/jetaix/Innkeep",
  license: "MIT",
  /** Innkeep for iPhone, on the App Store. */
  appStore: "https://apps.apple.com/app/innkeep-club/id6839398035",
} as const;

/** The public address of this deployment, without a trailing slash. */
export const siteUrl = __SITE__.url;

/** The version of Innkeep this build was made from (`package.json`, `bun run release:web`). */
export const version = __SITE__.version;

/**
 * What changed in this version: its GitHub Release, on the public repository,
 * so a self-hosted server links to the same notes as innkeep.club.
 */
export const releaseUrl = `${site.repo}/releases/tag/web-v${version}`;

/** True when only the public pages are published: links into the dashboard are then left out. */
export const landingOnly = __SITE__.landingOnly;

/** The public website presents the hosted version: its calls to action open the free trial's sign-up. */
export const hostedSite = __SITE__.hostedSite;

/** True when visitors who are not signed in get a dashboard on sample data. */
export const hasPublicDemo = __SITE__.demo;

/** The extension's page on the Chrome Web Store, or null while it is not published there. */
export const extensionStore = __SITE__.extensionStore;

/**
 * Where to get the Safari extension: it comes inside Innkeep for iPhone, so
 * the App Store page, unless `SAFARI_EXTENSION_URL` names another address.
 */
export const safariStore: string = __SITE__.safariStore ?? site.appStore;

/** The brand's glass colours, for the places the tokens do not reach (structured data, link previews). */
export const brand = {
  ground: "#f3f4ef",
  ink: "#15171c",
  muted: "#555a61",
  coral: "#ff5d73",
  blue: "#3d6df2",
  green: "#10a88f",
  overlap: "#4b2bbd",
} as const;

/** The picture a link preview shows (a message, a social post), the same for every page. */
function previewImage() {
  const image = `${siteUrl}/og.png`;
  const alt = `${site.name}: one calendar for every place you rent.`;
  return [
    { property: "og:image", content: image },
    { property: "og:image:type", content: "image/png" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: alt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: alt },
  ];
}

/**
 * The head tags of every address that is not a public page (the sign-in
 * page, the dashboard, a link that leads nowhere): written into the empty
 * shell, so a link to any of them still previews as Innkeep. No address of
 * its own: the shell does not know which page it will become.
 */
export function shellHead() {
  const title = `${site.name} · ${site.tagline}`;
  return {
    meta: [
      { title },
      { name: "description", content: site.description },
      { property: "og:title", content: title },
      { property: "og:description", content: site.description },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: site.name },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: site.description },
      ...previewImage(),
    ],
  };
}

/**
 * The head tags of a public page, in the shape a route's `head` returns:
 * its title and description, its one true address, what a link preview
 * shows, and structured data for search engines when the page has some.
 *
 * `title` is completed with the site's name; pass `absolute` to use it as it is.
 */
export function pageHead(page: {
  title: string;
  description: string;
  /** The page's address on the site, starting with "/". */
  path: string;
  absolute?: boolean;
  /** One or more schema.org objects. */
  structured?: object | object[];
}) {
  const title = page.absolute ? page.title : `${page.title} · ${site.name}`;
  const url = `${siteUrl}${page.path === "/" ? "/" : page.path}`;
  const structured = page.structured ? [page.structured].flat() : [];
  return {
    meta: [
      { title },
      { name: "description", content: page.description },
      { property: "og:title", content: title },
      { property: "og:description", content: page.description },
      { property: "og:url", content: url },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: site.name },
      { property: "og:locale", content: "en" },
      { property: "og:locale:alternate", content: "fr" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: page.description },
      ...previewImage(),
    ],
    links: [{ rel: "canonical", href: url }],
    // "<" is written as an escape, so nothing in a text can close the script early.
    scripts: structured.map((data) => ({
      type: "application/ld+json",
      children: JSON.stringify(data).replace(/</g, "\\u003c"),
    })),
  };
}
