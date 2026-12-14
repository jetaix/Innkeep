/** The keyboard shortcuts window: a keyboard to play with, and the list of every shortcut. */
const en = {
  /** The button at the foot of the menu that opens the window. */
  open: "Keyboard shortcuts",
  title: "Keyboard shortcuts",
  intro: "Press a key, or click one, to see what it does.",
  /** The switch for the click each key makes (the same switch as the setup guide's sounds). */
  sounds: "Key sounds",
  groups: {
    everywhere: "Everywhere",
    goTo: "Go to",
  },
  search: "Search or jump to a page",
  help: "Show these shortcuts",
  close: "Close the open panel",
  add: "Add a booking",
  move: "Four weeks back or ahead",
  today: "Back to today",
  /** The line under the keyboard, which says what the keys just pressed do. */
  caption: {
    idle: "Try G, then C.",
    thenWord: "then",
    waiting: "Now the key of a page",
    go: "Enter to go there",
    goButton: (page: string) => `Go to ${page}`,
    onPage: (page: string) => `on the ${page} page`,
    nothing: (key: string) => `${key} has no shortcut`,
    thisWindow: "This window",
  },
  /** Names printed on the keys that have no letter. */
  keys: {
    esc: "esc",
    tab: "tab",
    caps: "caps lock",
    shift: "shift",
    enter: "return",
    backspace: "delete",
    space: "space",
    option: "option",
    alt: "alt",
    control: "control",
    ctrl: "ctrl",
    win: "win",
  },
};

const fr: typeof en = {
  open: "Raccourcis clavier",
  title: "Raccourcis clavier",
  intro: "Appuyez sur une touche, ou cliquez dessus, pour voir à quoi elle sert.",
  sounds: "Son des touches",
  groups: {
    everywhere: "Partout",
    goTo: "Aller à",
  },
  search: "Chercher ou aller à une page",
  help: "Afficher ces raccourcis",
  close: "Fermer le panneau ouvert",
  add: "Ajouter une réservation",
  move: "Reculer ou avancer de quatre semaines",
  today: "Revenir à aujourd’hui",
  caption: {
    idle: "Essayez G, puis C.",
    thenWord: "puis",
    waiting: "Puis la touche d’une page",
    go: "Entrée pour y aller",
    goButton: (page) => `Aller à ${page}`,
    onPage: (page) => `sur la page ${page}`,
    nothing: (key) => `La touche ${key} n’a pas de raccourci`,
    thisWindow: "Cette fenêtre",
  },
  keys: {
    esc: "esc",
    tab: "tab",
    caps: "verr. maj",
    shift: "maj",
    enter: "entrée",
    backspace: "effacer",
    space: "espace",
    option: "option",
    alt: "alt",
    control: "contrôle",
    ctrl: "ctrl",
    win: "win",
  },
};

export const shortcuts = { en, fr };
