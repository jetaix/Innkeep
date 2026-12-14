import { french } from "../typography";
/**
 * Requests a host hands to an AI assistant, written to be pasted as they are.
 * The assistant reads them, so they are plain text: capitals for the parts,
 * dashes for the lists, and the rules last.
 */

/** What the assistant must settle before it connects: nothing, or where the token comes from. */
export type McpBefore =
  /** The address and the token are in the request. */
  | "ready"
  /** A token is set on the server, but Innkeep never shows it. */
  | "ask"
  /** No token yet, on an Innkeep that runs from its folder. */
  | "createSelf"
  /** No token yet, on an Innkeep deployed to Vercel. */
  | "createHosted"
  /** The public page: neither the address nor the token is known. */
  | "unknown";

type McpRequest = {
  /** The address of the MCP server. */
  url: string;
  /** The `claude mcp add` command, complete. */
  command: string;
  /** The configuration for an assistant that takes an MCP server over HTTP. */
  config: string;
  before: McpBefore;
};

const en = {
  mcp: {
    label: "Let your assistant connect itself",
    intro:
      "This request tells an assistant that can act on your computer (Claude Code, Codex and similar) how to add Innkeep to its own tools, and to check that it works.",
    request: ({ url, command, config, before }: McpRequest): string => {
      const first: Record<McpBefore, string | null> = {
        ready: null,
        ask: "Ask me for my token: it is the value I gave MCP_TOKEN on my Innkeep server. Use it in place of YOUR_MCP_TOKEN below.",
        createSelf:
          'No token is set on my Innkeep yet. Make one with "openssl rand -hex 32", then add it to the .env file of my Innkeep folder as MCP_TOKEN (ask me where the folder is if you cannot find it) and tell me to restart Innkeep. Use that token in place of YOUR_MCP_TOKEN below.',
        createHosted:
          'No token is set on my Innkeep yet. Make one with "openssl rand -hex 32", then guide me to add it in Vercel as MCP_TOKEN (my project, Settings, Environment Variables) and to redeploy. Use that token in place of YOUR_MCP_TOKEN below.',
        unknown:
          'Ask me for the address of my Innkeep and use it in place of https://your-innkeep below. Then ask me whether I already gave Innkeep an MCP_TOKEN. If I did, ask me for it. If I did not, make one with "openssl rand -hex 32" and help me add it to the .env file of my Innkeep folder as MCP_TOKEN, then tell me to restart Innkeep. Use the token in place of YOUR_MCP_TOKEN below.',
      };
      return [
        'I want you to connect yourself to Innkeep, the app where I keep the calendar, cleanings and revenue of the places I rent out. Innkeep has an MCP server. Add it to your own MCP servers under the name "innkeep".',
        first[before] && `FIRST\n${first[before]}`,
        `THE SERVER\n- Address: ${url}\n- Transport: HTTP\n- It expects the header "Authorization: Bearer" followed by my token.`,
        `HOW\n- If you are Claude Code, run this command:\n${command}\n- Otherwise add this to your own MCP configuration and change nothing else in it:\n${config}\n- If you cannot change your own configuration, tell me where to paste it, one step at a time.`,
        'THEN\nCheck that it works: list the tools of the "innkeep" server and tell me my next arrivals. If the server only appears after a restart, tell me how to restart you.',
        "RULES\n- The token is a secret: whoever has it can read my calendar and my revenue. Do not repeat it in your answers, and write it nowhere but your MCP configuration and, if you created it, my Innkeep settings.\n- Never put it in a file that is shared or committed to git.\n- While checking, only read. Do not add, change or delete anything in Innkeep.",
      ]
        .filter(Boolean)
        .join("\n\n");
    },
  },
};

const fr: typeof en = {
  mcp: {
    label: "Laisser votre assistant se connecter lui-même",
    intro:
      "Cette demande explique à un assistant capable d’agir sur votre ordinateur (Claude Code, Codex et d’autres) comment ajouter Innkeep à ses propres outils, puis vérifier que cela fonctionne.",
    request: ({ url, command, config, before }) => {
      const first: Record<McpBefore, string | null> = {
        ready: null,
        ask: "Demande-moi mon jeton : c’est la valeur que j’ai donnée à MCP_TOKEN sur mon serveur Innkeep. Utilise-le à la place de YOUR_MCP_TOKEN ci-dessous.",
        createSelf:
          "Aucun jeton n’est encore défini sur mon Innkeep. Fabriques-en un avec « openssl rand -hex 32 », puis ajoute-le au fichier .env de mon dossier Innkeep sous le nom MCP_TOKEN (demande-moi où se trouve le dossier si tu ne le trouves pas) et dis-moi de redémarrer Innkeep. Utilise ce jeton à la place de YOUR_MCP_TOKEN ci-dessous.",
        createHosted:
          "Aucun jeton n’est encore défini sur mon Innkeep. Fabriques-en un avec « openssl rand -hex 32 », puis guide-moi pour l’ajouter dans Vercel sous le nom MCP_TOKEN (mon projet, Settings, Environment Variables) et pour redéployer. Utilise ce jeton à la place de YOUR_MCP_TOKEN ci-dessous.",
        unknown:
          "Demande-moi l’adresse de mon Innkeep et utilise-la à la place de https://your-innkeep ci-dessous. Demande-moi ensuite si j’ai déjà donné un MCP_TOKEN à Innkeep. Si oui, demande-le-moi. Sinon, fabriques-en un avec « openssl rand -hex 32 » et aide-moi à l’ajouter au fichier .env de mon dossier Innkeep sous le nom MCP_TOKEN, puis dis-moi de redémarrer Innkeep. Utilise le jeton à la place de YOUR_MCP_TOKEN ci-dessous.",
      };
      return [
        "Je veux que tu te connectes toi-même à Innkeep, l’application où je tiens le calendrier, les ménages et les revenus des logements que je loue. Innkeep a un serveur MCP. Ajoute-le à tes propres serveurs MCP sous le nom « innkeep ».",
        first[before] && `D’ABORD\n${first[before]}`,
        `LE SERVEUR\n- Adresse : ${url}\n- Transport : HTTP\n- Il attend l’en-tête « Authorization: Bearer » suivi de mon jeton.`,
        `COMMENT\n- Si tu es Claude Code, lance cette commande :\n${command}\n- Sinon, ajoute ceci à ta propre configuration MCP sans rien y changer d’autre :\n${config}\n- Si tu ne peux pas modifier ta propre configuration, dis-moi où la coller, une étape à la fois.`,
        "ENSUITE\nVérifie que cela fonctionne : liste les outils du serveur « innkeep » et donne-moi mes prochaines arrivées. Si le serveur n’apparaît qu’après un redémarrage, dis-moi comment te redémarrer.",
        "RÈGLES\n- Le jeton est un secret : quiconque le possède peut lire mon calendrier et mes revenus. Ne le répète pas dans tes réponses, et ne l’écris nulle part ailleurs que dans ta configuration MCP et, si tu l’as créé, dans les réglages de mon Innkeep.\n- Ne le mets jamais dans un fichier partagé ou enregistré dans git.\n- Pendant la vérification, contente-toi de lire. N’ajoute, ne modifie et ne supprime rien dans Innkeep.",
      ]
        .filter(Boolean)
        .join("\n\n");
    },
  },
};

export const handoff = { en, fr: french(fr) };
