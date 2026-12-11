import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter, type RouterHistory } from "@tanstack/react-router";
import { ApiError } from "./api/client";
import { routeTree } from "./routeTree.gen";
import { NotFound } from "./shell/not-found";
import { PageError } from "./shell/page-error";
import { refused } from "./shell/refused";
import { deleteWave } from "./ui/delete-wave";

/** The hosted version's free trial ended while a page was open: the page to subscribe, once. */
const trialOver = (error: unknown) => {
  if (error instanceof ApiError && error.status === 402 && window.location.pathname !== "/subscribe") {
    window.location.assign("/subscribe");
  }
};

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: false } },
  queryCache: new QueryCache({ onError: trialOver }),
  mutationCache: new MutationCache({
    // A deletion is marked `meta: { wave: true }`: a wave runs over the page as it is sent.
    onMutate: (_variables, mutation) => {
      if (mutation.meta?.wave) void deleteWave();
    },
    // The server refuses a change from a visitor of the demo: say so, once, for every form.
    onError: (error) => {
      if (error instanceof ApiError && error.status === 403) refused();
      trialOver(error);
    },
  }),
});

/** The app's router. The browser gets one on its own history; the static-HTML step makes one per page. */
export function makeRouter(history?: RouterHistory) {
  return createRouter({
    routeTree,
    history,
    context: { queryClient },
    // Warm a destination when the pointer, the keyboard or a finger shows intent.
    defaultPreload: "intent",
    defaultPreloadDelay: 50,
    // The query cache decides what is fresh, not the router.
    defaultPreloadStaleTime: 0,
    // A page that fails is replaced by a message inside the frame; the rest of the app keeps working.
    defaultErrorComponent: PageError,
    defaultNotFoundComponent: NotFound,
  });
}

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: { wave?: boolean };
  }
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof makeRouter>;
  }
}
