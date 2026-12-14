import * as stylex from "@stylexjs/stylex";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { signOut } from "../../api/mutations";
import { useI18n } from "../../i18n";
import { color, text } from "../../tokens.stylex";
import { Spinner } from "../../ui/spinner";

export const signOutStyles = stylex.create({
  // A button that is signing out stays legible: it is busy, not unavailable.
  busy: { opacity: 1, cursor: "progress" },
});

const styles = stylex.create({
  status: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.5rem",
    margin: 0,
    paddingBlock: "1.5rem",
    color: color.muted,
    fontSize: text.base,
  },
});

/** Said on the sign-in page while the hosted version's Clerk session is still being closed. */
export function SigningOut() {
  const { m } = useI18n();
  return (
    <p role="status" {...stylex.props(styles.status)}>
      <Spinner />
      {m.common.account.signingOut}
    </p>
  );
}

/**
 * The way out, for every "Sign out" button. It stays pending from the press until the sign-in
 * page is open, so the button can say "Signing out…" the whole time and cannot be pressed twice.
 * The previous person's data is dropped once their pages have closed, not refetched first:
 * every page of the app would otherwise ask the server again, and be refused, before leaving.
 */
export function useSignOut() {
  const navigate = useNavigate();
  const client = useQueryClient();
  return useMutation({
    ...signOut,
    onSuccess: async () => {
      await navigate({ to: "/login", search: { out: true } });
      client.removeQueries({
        predicate: (query) => query.queryKey[0] === "session" || !query.getObserversCount(),
      });
    },
  });
}
