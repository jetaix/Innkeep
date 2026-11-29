// The app's only screen: what the extension does and how to set it up, in
// English or French after the system's language. The Swift side calls show().

const TEXT = {
    en: {
        title: "Innkeep for Safari",
        intro: "Reads your own Airbnb and Booking.com host pages in Safari and sends what they show to your Innkeep. Nothing goes anywhere else.",
        iosOnTitle: "Turn it on.",
        iosOn: "In the Settings app, open Apps → Safari → Extensions and switch on Innkeep.",
        allowTitle: "Let it read the sites.",
        iosAllow: "On Airbnb and Booking.com, open the page menu in Safari’s address bar, choose Innkeep and allow it on that website.",
        macAllow: "On Airbnb and Booking.com, click Innkeep’s icon in Safari’s toolbar and choose Always Allow on This Website.",
        connectTitle: "Connect it.",
        iosConnect: "Same menu → Innkeep → Settings. Enter your Innkeep’s address and token, then “Save and test”. The address must be one this iPhone can reach: “localhost” here is the phone itself.",
        macConnect: "Innkeep’s icon → Settings. Enter your Innkeep’s address and token, then “Save and test”.",
        macUnknown: "You can turn on Innkeep in the Extensions section of Safari Settings.",
        macOn: "Innkeep is on. You can turn it off in the Extensions section of Safari Settings.",
        macOff: "Innkeep is off. You can turn it on in the Extensions section of Safari Settings.",
        macOpen: "Quit and Open Safari Settings…",
        needInnkeep: "The extension works with an Innkeep you run yourself: it is free and open source, at github.com/jetaix/Innkeep. Its Browser extension page gives the address and the token.",
    },
    fr: {
        title: "Innkeep pour Safari",
        intro: "Lit vos propres pages d’hôte Airbnb et Booking.com dans Safari et envoie ce qu’elles affichent à votre Innkeep. Rien ne part ailleurs.",
        iosOnTitle: "Activez-la.",
        iosOn: "Dans l’app Réglages, ouvrez Apps → Safari → Extensions et activez Innkeep.",
        allowTitle: "Laissez-la lire les sites.",
        iosAllow: "Sur Airbnb et Booking.com, ouvrez le menu de la page dans la barre d’adresse de Safari, choisissez Innkeep et autorisez-la sur ce site.",
        macAllow: "Sur Airbnb et Booking.com, cliquez sur l’icône d’Innkeep dans la barre d’outils de Safari et choisissez Toujours autoriser sur ce site web.",
        connectTitle: "Connectez-la.",
        iosConnect: "Même menu → Innkeep → Réglages. Saisissez l’adresse et le jeton de votre Innkeep, puis « Save and test ». L’adresse doit être joignable depuis cet iPhone : « localhost » y désigne le téléphone lui-même.",
        macConnect: "Icône d’Innkeep → Réglages. Saisissez l’adresse et le jeton de votre Innkeep, puis « Save and test ».",
        macUnknown: "Vous pouvez activer Innkeep dans la section Extensions des réglages de Safari.",
        macOn: "Innkeep est activée. Vous pouvez la désactiver dans la section Extensions des réglages de Safari.",
        macOff: "Innkeep est désactivée. Vous pouvez l’activer dans la section Extensions des réglages de Safari.",
        macOpen: "Quitter et ouvrir les réglages de Safari…",
        needInnkeep: "L’extension fonctionne avec un Innkeep que vous hébergez : il est libre et gratuit, sur github.com/jetaix/Innkeep. Sa page Extension de navigateur donne l’adresse et le jeton.",
    },
};

const language = (navigator.languages || [navigator.language]).some((tag) => /^fr\b/i.test(tag)) ? "fr" : "en";
document.documentElement.lang = language;
for (const node of document.querySelectorAll("[data-text]")) {
    node.textContent = TEXT[language][node.dataset.text];
}

function show(platform, enabled) {
    document.body.classList.add(`platform-${platform}`);

    if (typeof enabled === "boolean") {
        document.body.classList.toggle("state-on", enabled);
        document.body.classList.toggle("state-off", !enabled);
    } else {
        document.body.classList.remove("state-on");
        document.body.classList.remove("state-off");
    }
}

function openPreferences() {
    webkit.messageHandlers.controller.postMessage("open-preferences");
}

document.querySelector("button.open-preferences").addEventListener("click", openPreferences);
