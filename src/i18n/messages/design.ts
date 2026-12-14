import { french } from "../typography";
/** The public page that shows `DESIGN.md`, the record of how Innkeep's public pages look. */
const en = {
  nav: "Design",
  title: "Innkeep's design system",
  heading: "How Innkeep looks, and why.",
  lead: "This is the design file the project works from, published as it is. It records the colours, the type, the shapes and the rules behind the public pages, so anyone can reuse them or hold us to them.",
  english: "The document itself is written in English.",
  raw: "Read the file as Markdown",
  source: "See it on GitHub",
  colors: "Colours",
  light: "Light",
  dark: "Dark",
  type: "Type",
  sample: "One calendar for every place you rent.",
};

const fr: typeof en = {
  nav: "Design",
  title: "Le système de design d’Innkeep",
  heading: "L’apparence d’Innkeep, et ses raisons.",
  lead: "Voici le fichier de design sur lequel s’appuie le projet, publié tel quel. Il consigne les couleurs, la typographie, les formes et les règles des pages publiques, pour que chacun puisse les réutiliser ou nous y tenir.",
  english: "Le document lui-même est rédigé en anglais.",
  raw: "Lire le fichier en Markdown",
  source: "Le voir sur GitHub",
  colors: "Couleurs",
  light: "Clair",
  dark: "Sombre",
  type: "Typographie",
  sample: "Un seul calendrier pour tous vos logements.",
};

export const design = { en, fr: french(fr) };
