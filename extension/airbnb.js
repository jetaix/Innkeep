/**
 * Airbnb host pages. Reads only what is on screen, when the host clicks.
 * Makes no requests to Airbnb and never reads the phone number column.
 */
InnkeepUI.reservations({
  source: "airbnb",
  isActive: () => location.pathname.startsWith("/hosting/reservations"),
  rowSelector: 'tr[data-testid="host-reservations-table-row"]',
  readRow: InnkeepParse.parseAirbnbRow,
  lang: () => document.documentElement.lang || navigator.language,
});

// The Today page ("/hosting", Upcoming tab), where Airbnb now sends every old reservations
// address. Its cards carry no confirmation code, so the stays are read from the data the
// page is built from: code, dates and the guest's first name.
(() => {
  const read = () => {
    const text = document.getElementById("data-injector-instances")?.textContent;
    if (!text) return [];
    try {
      const now = new Date();
      const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
      return InnkeepParse.parseAirbnbUpcoming(
        JSON.parse(text),
        document.documentElement.lang || navigator.language,
        today,
      );
    } catch {
      return [];
    }
  };

  InnkeepUI.mount({
    isActive: () => /^\/hosting\/?$/.test(location.pathname) && read().length > 0,
    prompt: "Innkeep can add the guests' names to your coming stays.",
    button: "Send to Innkeep",
    autoKey: () => {
      if (!/^\/hosting\/?$/.test(location.pathname)) return null;
      return (
        read()
          .map((stay) => stay.code)
          .join(",") || null
      );
    },
    collect() {
      const stays = read();
      return stays.length
        ? {
            path: "/api/ingest/reservations",
            payload: { source: "airbnb", listingId: null, reservations: stays },
          }
        : { error: "Could not read any reservation on this page." };
    },
    describe(result) {
      const parts = [`${result.updated} updated`];
      if (result.unchanged) parts.push(`${result.unchanged} already up to date`);
      if (result.unmatched.length) parts.push(`${result.unmatched.length} not in your Innkeep calendar`);
      if (result.cancelled) parts.push(`${result.cancelled} cancelled`);
      return { text: `${parts.join(", ")}.`, tone: result.unmatched.length ? "neutral" : "good" };
    },
  });
})();

// One stay's page ("/hosting/stay/<code>"): what the host earns for it, which the Today
// page does not show.
(() => {
  const STAY = /^\/hosting\/stay\/([A-Z0-9]{6,12})\/?$/;
  /** Airbnb's check-in instant as a day on the host's own calendar. */
  const dayOf = (iso) => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
      ? ""
      : new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  };
  const read = () => {
    const code = STAY.exec(location.pathname)?.[1];
    const text = document.getElementById("data-injector-instances")?.textContent;
    if (!code || !text) return null;
    try {
      return InnkeepParse.parseAirbnbStay(
        JSON.parse(text),
        code,
        document.documentElement.lang || navigator.language,
        dayOf,
      );
    } catch {
      return null;
    }
  };

  InnkeepUI.mount({
    isActive: () => read() !== null,
    prompt: "Innkeep can add this stay's payout.",
    button: "Send to Innkeep",
    autoKey: () => {
      const stay = read();
      return stay ? `${stay.code}:${stay.payout}` : null;
    },
    collect() {
      const stay = read();
      return stay
        ? {
            path: "/api/ingest/reservations",
            payload: { source: "airbnb", listingId: null, reservations: [stay] },
          }
        : { error: "Could not read this stay's payout." };
    },
    describe(result) {
      if (result.unmatched.length)
        return { text: "This stay is not in your Innkeep calendar.", tone: "neutral" };
      return { text: result.updated ? "Payout saved." : "Already up to date.", tone: "good" };
    },
  });
})();

// Listing editor: add the listing to Innkeep, or bring its details up to date.
(() => {
  /** The text of every editor card on screen, keyed by the section it links to. */
  const readCards = () => {
    const cards = {};
    for (const link of document.querySelectorAll("a[href]")) {
      const url = new URL(link.href);
      const section = /\/editor\/\d+\/(?:details|arrival)\/([a-z0-9-]+)$/.exec(url.pathname)?.[1];
      // "Skip to content" links point at the open section too; they carry a fragment.
      if (!section || url.hash) continue;
      // The link is an empty overlay; the card around it holds the text.
      const text = link.innerText.trim() ? link.innerText : (link.parentElement?.innerText ?? "");
      const lines = text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length > (cards[section]?.length ?? 0)) cards[section] = lines;
    }
    return cards;
  };
  const read = () => InnkeepParse.parseAirbnbListing(location.pathname, location.origin, readCards());

  InnkeepUI.mount({
    isActive: () => location.pathname.startsWith("/hosting/listings/editor/") && read() !== null,
    prompt: "Innkeep can read this listing's details.",
    button: "Send to Innkeep",
    autoKey: () => {
      const listing = read();
      return listing ? JSON.stringify(listing).length + location.pathname.split("/")[5] : null;
    },
    collect() {
      const listing = read();
      return listing
        ? { path: "/api/ingest/listing", payload: { source: "airbnb", ...listing } }
        : { error: "Could not read this listing." };
    },
    describe: (result) => ({
      tone: "good",
      text:
        result.status === "created"
          ? "Added to Innkeep. Now paste its calendar link there."
          : result.status === "linked"
            ? "Linked to the matching property in Innkeep."
            : result.status === "updated"
              ? "Innkeep now has this listing's details."
              : "Innkeep already has these details.",
    }),
  });
})();

// Listing calendar: the nightly price of every free day the host scrolls past.
(() => {
  const listingId = () => /^\/multicalendar\/(\d{5,25})(\/|$)/.exec(location.pathname)?.[1] ?? null;
  // The calendar only keeps a few months in the page, so days are remembered as they appear.
  const seen = new Map();
  let seenFor = null;

  const collect = () => {
    const id = listingId();
    if (id !== seenFor) {
      seen.clear();
      seenFor = id;
    }
    if (!id) return;
    for (const day of document.querySelectorAll("button[data-date]")) {
      const lines = day.innerText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const parsed = InnkeepParse.parseAirbnbDay(day.dataset.date, lines);
      if (parsed) seen.set(parsed.date, parsed);
    }
  };

  InnkeepUI.mount({
    isActive: () => {
      collect();
      return listingId() !== null && seen.size > 0;
    },
    prompt: "Innkeep can read these nightly prices. Scroll to cover more months.",
    button: "Send to Innkeep",
    // The host scrolls to reveal more months, so the tab is never closed for them.
    keepOpen: true,
    autoKey: () => (seen.size ? `${seenFor}:${seen.size}` : null),
    collect: () => ({
      path: "/api/ingest/prices",
      payload: { source: "airbnb", listingId: seenFor, prices: [...seen.values()] },
    }),
    describe: (result) => ({
      tone: "good",
      text: `${result.saved} nightly prices in Innkeep, up to ${result.until}. Scroll down for later months.`,
    }),
  });
})();

// Public listing page, opened from Innkeep: the listing as guests see it, and, when
// the address carries dates, what a guest pays for that stay.
(() => {
  const listingId = () => /^\/rooms\/(\d{5,25})(\/|$)/.exec(location.pathname)?.[1] ?? null;
  const isReviews = () => /\/reviews\/?$/.test(location.pathname);
  const sectionLines = (id) => [
    ...new Set(
      (document.querySelector(`[data-section-id="${id}"]`)?.innerText ?? "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ];

  const readQuote = () => {
    const lines = sectionLines("BOOK_IT_SIDEBAR");
    return lines.length ? InnkeepParse.parseAirbnbQuote(location.pathname, location.search, lines) : null;
  };

  /** The page's own structured data, plus the sections that describe the place. */
  const readPreview = () => {
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')]
      .map((script) => {
        try {
          return JSON.parse(script.textContent);
        } catch {
          return null;
        }
      })
      .find((data) => data?.["@type"] === "VacationRental" || data?.["@type"] === "Product");
    if (!ld) return null;
    return InnkeepParse.buildPreview({
      ld,
      summary: sectionLines("OVERVIEW_DEFAULT_V2"),
      highlights: InnkeepParse.highlightLines(sectionLines("HIGHLIGHTS_DEFAULT")),
      amenities: InnkeepParse.amenityLines(sectionLines("AMENITIES_DEFAULT")),
    });
  };

  InnkeepUI.mount({
    // The reviews window has its own reader below.
    isActive: () =>
      InnkeepUI.trusted() && listingId() !== null && !isReviews() && (readQuote() ?? readPreview()) !== null,
    prompt: "Innkeep can read this listing as guests see it.",
    button: "Send to Innkeep",
    autoKey: () => {
      const quote = readQuote();
      const preview = readPreview();
      if (!quote && !preview) return null;
      return `${quote?.checkIn}:${quote?.total}:${preview?.images.length}:${preview?.amenities.length}`;
    },
    collect() {
      const quote = readQuote();
      const preview = readPreview();
      if (quote) return { path: "/api/ingest/quote", payload: { source: "airbnb", ...quote, preview } };
      return preview
        ? { path: "/api/ingest/preview", payload: { source: "airbnb", listingId: listingId(), preview } }
        : { error: "Could not read this page." };
    },
    describe: () => ({ tone: "good", text: "Saved in Innkeep." }),
  });
})();

// Public listing page with its reviews window open, opened from Innkeep: the reviews guests left.
(() => {
  const listingId = () => /^\/rooms\/(\d{5,25})\/reviews\/?$/.exec(location.pathname)?.[1] ?? null;
  const lines = (element) =>
    (element?.innerText ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  // The window loads more reviews as it is scrolled, so they are remembered as they appear.
  const seen = new Map();

  const collect = () => {
    const lang = document.documentElement.lang || navigator.language;
    for (const item of document.querySelectorAll('[role="dialog"][aria-modal="true"] [data-review-id]')) {
      const [header, body, reply] = item.children;
      const review = InnkeepParse.parseAirbnbReview(
        item.dataset.reviewId,
        lines(header),
        lines(body),
        lines(reply),
        lang,
      );
      if (review) seen.set(review.key, review);
    }
  };

  /** How many reviews the page says the listing has, from its structured data. */
  const total = () => {
    for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const count = Number(JSON.parse(script.textContent).aggregateRating?.ratingCount);
        if (count > 0) return count;
      } catch {
        // Not the block we are after.
      }
    }
    return null;
  };

  InnkeepUI.mount({
    isActive: () => {
      if (!InnkeepUI.trusted() || !listingId()) return false;
      collect();
      return seen.size > 0;
    },
    prompt: "Innkeep can read these reviews. Scroll the list to load them all.",
    button: "Send to Innkeep",
    // Stay open until every review has been seen; then the tab can go.
    keepOpen: () => seen.size < (total() ?? Infinity),
    autoKey: () => (seen.size ? `reviews:${seen.size}` : null),
    collect: () => ({
      path: "/api/ingest/reviews",
      payload: { source: "airbnb", listingId: listingId(), reviews: [...seen.values()] },
    }),
    describe: (result) => ({
      tone: "good",
      text: `${result.saved} reviews in Innkeep${seen.size < (total() ?? 0) ? `, of ${total()}. Scroll for the rest.` : "."}`,
    }),
  });
})();

// A search for places to stay, opened from a property's page in Innkeep: the
// rentals it shows for that stay, to set the host's own price against. Only
// what each card says: no card is opened, and nothing is read on a search the
// host started on their own.
(() => {
  const stay = () => InnkeepParse.parseAirbnbSearch(location.pathname, location.search);
  const linesOf = (element) =>
    element.innerText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  const roomOf = (link) => /\/rooms\/(?:plus\/)?(\d{5,25})/.exec(link.pathname)?.[1] ?? null;

  /** The card around a link to a rental: Airbnb's own container, else the largest box that holds no other rental. */
  const cardOf = (link) => {
    const marked = link.closest('[data-testid="card-container"], [itemprop="itemListElement"]');
    if (marked) return marked;
    const id = roomOf(link);
    let card = null;
    for (let box = link.parentElement, depth = 0; box && depth < 8; box = box.parentElement, depth++) {
      const others = [...box.querySelectorAll('a[href*="/rooms/"]')].some((other) => roomOf(other) !== id);
      if (others) break;
      card = box;
    }
    return card;
  };

  // More results come with each page of the search, so they are remembered as they appear.
  const seen = new Map();
  let seenFor = null;

  const collect = () => {
    const asked = stay();
    const key = asked ? `${asked.checkIn}:${asked.checkOut}:${asked.guests}` : null;
    if (key !== seenFor) {
      seen.clear();
      seenFor = key;
    }
    if (!asked) return;
    for (const link of document.querySelectorAll('a[href*="/rooms/"]')) {
      const id = roomOf(link);
      const card = id && !seen.has(id) ? cardOf(link) : null;
      if (!card) continue;
      const named = (testid) => card.querySelector(`[data-testid="${testid}"]`)?.innerText ?? "";
      const rental = InnkeepParse.parseAirbnbCard(link.href, linesOf(card), asked.nights, {
        title: named("listing-card-title"),
        name: named("listing-card-name"),
      });
      if (rental) seen.set(id, { ...rental, position: seen.size + 1 });
    }
  };

  InnkeepUI.mount({
    isActive: () => {
      if (!InnkeepUI.trusted()) return false;
      collect();
      return seen.size > 0;
    },
    prompt: "Innkeep can read these rentals to compare your price. Open the next page for more.",
    button: "Send to Innkeep",
    // The host may go through several pages of results.
    keepOpen: true,
    autoKey: () => (seen.size ? `${seenFor}:${seen.size}` : null),
    collect: () => {
      const asked = stay();
      return asked
        ? {
            path: "/api/ingest/similar",
            payload: { source: "airbnb", ...asked, rentals: [...seen.values()] },
          }
        : { error: "Could not read this search." };
    },
    describe: (result) => ({
      tone: "good",
      text: `${result.saved} rentals in Innkeep for these dates. Open the next page for more.`,
    }),
  });
})();

// Listing editor, one section open: that section as the editor shows it (every
// amenity, every rule, every photo), kept as a page. No control of its own.
(() => {
  const listingId = () => /\/hosting\/listings\/editor\/(\d{5,25})\//.exec(location.pathname)?.[1] ?? null;

  /** The open section's panel: the part of the editor that is not the list of cards. */
  const panel = () =>
    [...document.querySelectorAll("main#site-content section")].find(
      (section) => !section.querySelector("#navigation-tabs") && !section.parentElement.closest("section"),
    );

  const read = () => {
    const section = InnkeepParse.editorSection(location.pathname);
    const area = section && panel();
    if (!area) return null;
    return InnkeepParse.buildPage(
      `editor/${section}`,
      area.querySelector("h1, h2")?.innerText ?? section,
      area.innerText.split("\n"),
      [...area.querySelectorAll("img")].map((image) => image.currentSrc || image.src),
    );
  };

  InnkeepUI.mount({
    quiet: true,
    isActive: () => listingId() !== null && read() !== null,
    keepOpen: true,
    autoKey: () => {
      const page = read();
      return page ? `${page.key}:${page.lines.length}:${page.images.length}` : null;
    },
    collect: () => ({
      path: "/api/ingest/page",
      payload: { source: "airbnb", listingId: listingId(), page: read() },
    }),
  });
})();

// The calendar with no listing chosen ("/multicalendar"): the one Airbnb page that names
// the host's listings with their numbers. Innkeep learns its listing's number from it, so
// the editor, the calendar and the public page can be opened without reading anything else first.
(() => {
  const numbers = () => {
    const data = document.getElementById("data-injector-instances")?.textContent ?? "";
    return [...new Set([...data.matchAll(/"listingId":"?(\d{5,25})"?/g)].map((match) => match[1]))];
  };
  InnkeepUI.mount({
    quiet: true,
    keepOpen: true,
    isActive: () =>
      /^\/multicalendar\/?$/.test(location.pathname) && InnkeepUI.trusted() && numbers().length > 0,
    autoKey: () => numbers().join(","),
    collect: () => ({
      path: "/api/ingest/identify",
      payload: { source: "airbnb", listings: numbers().map((listingId) => ({ listingId })) },
    }),
  });
})();
