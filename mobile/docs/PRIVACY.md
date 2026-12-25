# Privacy policy: Innkeep for iPhone and Android

Last updated: 22 December 2026

The same policy is published at <https://www.innkeep.club/privacy/app>
(`src/i18n/messages/privacy.ts`); keep both saying the same thing.

Innkeep for iPhone and Android is the phone app of Innkeep, a channel manager you can run yourself or use hosted at innkeep.club. This page says what the app does with data, and which outside services see what.

## In short

The app has no analytics, no advertising, no tracking and no crash reporting. Your data goes to one server: the Innkeep you sign in to, which is innkeep.club unless you type the address of your own.

A few outside services help that server do its job, each for one thing: Clerk to sign in to innkeep.club, Apple and RevenueCat for an App Store subscription, and Apple, Google and Expo for notifications once you turn them on. Each is described below, with what it receives.

## What the app keeps on your phone

- The address of the Innkeep you signed in to and your role there, so you do not sign in at every launch.
- A session token, kept in the system keychain (iOS) or the system's encrypted store (Android). The app never keeps your password.
- How you last looked at your stays (list or calendar), and whether you asked for the Face ID lock.

Signing out under More, or deleting the app, removes them.

## What the app sends to your Innkeep

- What you sign in with: your email address and password on an Innkeep you run yourself, or the session Clerk gives on innkeep.club (below).
- What you add or change: a stay, blocked dates, a cleaning, a cost, a dismissed suggestion, an invitation, a member's role.
- Apple's signed receipt, when you subscribe from the iPhone (below).

Everything else is read: figures, stays, cleanings, places, reviews, prices and members.

On innkeep.club, the Innkeep project runs that server: it is served by Vercel, and your data is kept in a database in the European Union (Supabase, in Ireland), apart from every other account's. If you run your own Innkeep, the data stays in the database you own.

## Signing in to innkeep.club

Signing in to innkeep.club goes through Clerk, the sign-in service, which keeps your name and email address. With Sign in with Apple, Apple's own sheet checks that it is you and gives Clerk your email address (or a private relay address, if you choose to hide yours) and, the first time only, your name. With Google, Google's page opens in a browser sheet and Google gives Clerk your name and email address. With an email code, Clerk sends a six-digit code to your address. The app never sees your Apple or Google password.

## The subscription

Innkeep hosted can be bought in the iPhone app through Apple: payment is charged to your Apple Account, and neither the app nor Innkeep ever sees your card. The app sends Apple's signed receipt to innkeep.club, which passes it to RevenueCat, the service that keeps track of subscriptions. RevenueCat knows your space by an identifier (innkeep-space- and a number), not by your name or email address, and receives your purchase history for Innkeep only.

Under More, Manage Subscription opens RevenueCat's subscription screen, which asks RevenueCat about that same identifier.

## Notifications

They are off until you allow them on your phone. The phone then gets an address from Apple's or Google's push service; the app exchanges it with Expo's push service for a token and hands that token to your Innkeep. When a booking arrives or is cancelled on Airbnb or Booking.com, your Innkeep sends the notification (the platform, the guest's name, the dates and the place) through Expo, which passes it to Apple or Google to show on your phone. The evening cleaning reminder goes the same way.

Today's Live Activity on the Lock Screen is kept up to date by your Innkeep through Apple's push service, with a token iOS gives the app for it. It shows the day's departures and arrivals, never a guest's name.

Turning notifications off, or signing out, takes the tokens back from your Innkeep.

## The Safari extension

The iPhone app comes with Innkeep's extension for Safari. It does nothing until you turn it on in Settings and allow it on a site. It then reads the pages of your own Airbnb and Booking.com host accounts that you open in Safari, and sends what they show (reservations, prices, your listing) to your Innkeep, and to no one else. It reads no password, cookie, guest phone number or message. Its own policy lists everything it reads.

## The invitation App Clip

An invitation link to a team can open a small part of the app, an App Clip, without installing it. It sends the invitation to the Innkeep that made it, shows the next two stays and lets you join. It keeps nothing once closed.

## The lock, and the rating

You can ask the app to open only to you (More, Require Face ID). The phone itself recognises you: the app learns that it did, never your face, your fingerprint or your passcode.

After a good month, the app may ask iOS to show Apple's rating prompt. Apple shows it and receives your rating; the app learns nothing about it.

## What appears on screen

The stays you see may include guests' names, dates and confirmation codes. They come from your Innkeep, are shown on your phone, and are not stored by the app beyond what the screen needs while it is open. Notifications can show a guest's name on the Lock Screen; widgets and the Live Activity do not.

## Deleting your account

On innkeep.club you can delete your account at any time in Settings, Account, on the website: your Innkeep's data and your sign-in go with it. An App Store subscription is cancelled in your Apple Account settings.

## Children

The app is a tool for people who rent out a place. It is not directed at children.

## Changes

A change to this policy is a change to this page, with the date at the top. Its history is public in the project's repository.

## Contact

Open an issue at https://github.com/jetaix/Innkeep/issues.

---

# Français

Dernière mise à jour : 22 décembre 2026

Innkeep pour iPhone et Android est l’application mobile d’Innkeep, un channel manager que vous pouvez héberger vous-même ou utiliser hébergé sur innkeep.club. Cette page dit ce que l’application fait des données, et quel service extérieur voit quoi.

## En bref

L’application n’a ni mesure d’audience, ni publicité, ni suivi, ni rapport de plantage. Vos données vont à un seul serveur : l’Innkeep auquel vous vous connectez, c’est-à-dire innkeep.club, sauf si vous saisissez l’adresse du vôtre.

Quelques services extérieurs aident ce serveur, chacun pour une seule chose : Clerk pour la connexion à innkeep.club, Apple et RevenueCat pour l’abonnement App Store, et Apple, Google et Expo pour les notifications, une fois que vous les avez activées. Chacun est décrit plus bas, avec ce qu’il reçoit.

## Ce que l’application garde sur votre téléphone

- L’adresse de l’Innkeep auquel vous êtes connecté et votre rôle, pour ne pas vous reconnecter à chaque lancement.
- Un jeton de session, gardé dans le trousseau du système (iOS) ou le stockage chiffré du système (Android). L’application ne garde jamais votre mot de passe.
- Votre dernière façon de voir les séjours (liste ou calendrier), et si vous avez demandé le verrouillage par Face ID.

Se déconnecter depuis Plus, ou supprimer l’application, les efface.

## Ce que l’application envoie à votre Innkeep

- De quoi vous connecter : votre adresse e-mail et votre mot de passe sur un Innkeep que vous hébergez vous-même, ou la session que Clerk délivre sur innkeep.club (voir plus bas).
- Ce que vous ajoutez ou modifiez : un séjour, des dates bloquées, un ménage, une charge, une suggestion écartée, une invitation, le rôle d’un membre.
- Le reçu signé d’Apple, quand vous vous abonnez depuis l’iPhone (voir plus bas).

Tout le reste est lu : chiffres, séjours, ménages, logements, avis, tarifs et membres.

Sur innkeep.club, c’est le projet Innkeep qui exploite ce serveur : il est servi par Vercel, et vos données sont conservées dans une base de données située dans l’Union européenne (Supabase, en Irlande), séparée de celles des autres comptes. Si vous hébergez votre propre Innkeep, les données restent dans la base qui vous appartient.

## Se connecter à innkeep.club

La connexion à innkeep.club passe par Clerk, le service de connexion, qui conserve votre nom et votre adresse e-mail. Avec « Se connecter avec Apple », la fenêtre d’Apple vérifie que c’est bien vous et transmet à Clerk votre adresse e-mail (ou une adresse relais privée, si vous choisissez de masquer la vôtre) et, la première fois seulement, votre nom. Avec Google, la page de Google s’ouvre dans une fenêtre de navigateur et Google transmet à Clerk votre nom et votre adresse e-mail. Avec un code par e-mail, Clerk envoie un code à six chiffres à votre adresse. L’application ne voit jamais votre mot de passe Apple ou Google.

## L’abonnement

Innkeep hébergé peut s’acheter dans l’application iPhone, par Apple : le paiement est débité sur votre compte Apple, et ni l’application ni Innkeep ne voient jamais votre carte. L’application envoie le reçu signé d’Apple à innkeep.club, qui le transmet à RevenueCat, le service qui tient le registre des abonnements. RevenueCat connaît votre espace par un identifiant (innkeep-space- suivi d’un numéro), pas par votre nom ni votre adresse e-mail, et ne reçoit que votre historique d’achats pour Innkeep.

Dans Plus, « Gérer l’abonnement » ouvre l’écran d’abonnement de RevenueCat, qui interroge RevenueCat avec ce même identifiant.

## Notifications

Elles restent désactivées tant que vous ne les avez pas autorisées sur votre téléphone. Le téléphone reçoit alors une adresse du service de notifications d’Apple ou de Google ; l’application l’échange contre un jeton auprès du service de notifications d’Expo et remet ce jeton à votre Innkeep. Quand une réservation arrive ou est annulée sur Airbnb ou Booking.com, votre Innkeep envoie la notification (la plateforme, le nom du voyageur, les dates et le logement) par Expo, qui la transmet à Apple ou Google pour l’afficher sur votre téléphone. Le rappel de ménage du soir suit le même chemin.

L’activité en direct du jour, sur l’écran verrouillé, est tenue à jour par votre Innkeep via le service de notifications d’Apple, avec un jeton qu’iOS donne à l’application pour cela. Elle affiche les départs et les arrivées du jour, jamais le nom d’un voyageur.

Désactiver les notifications, ou se déconnecter, reprend les jetons à votre Innkeep.

## L’extension Safari

L’application iPhone est fournie avec l’extension Innkeep pour Safari. Elle ne fait rien tant que vous ne l’avez pas activée dans Réglages et autorisée sur un site. Elle lit alors les pages de vos propres comptes d’hôte Airbnb et Booking.com que vous ouvrez dans Safari, et envoie ce qu’elles affichent (réservations, prix, votre annonce) à votre Innkeep, et à personne d’autre. Elle ne lit ni mot de passe, ni cookie, ni numéro de téléphone ou message de voyageur. Sa propre politique détaille tout ce qu’elle lit.

## L’App Clip d’invitation

Un lien d’invitation à une équipe peut ouvrir une petite partie de l’application, un App Clip, sans l’installer. Il envoie l’invitation à l’Innkeep qui l’a créée, affiche les deux prochains séjours et vous permet de rejoindre l’équipe. Il ne garde rien une fois fermé.

## Le verrouillage, et la note

Vous pouvez demander que l’application ne s’ouvre qu’à vous (Plus, Exiger Face ID). C’est le téléphone qui vous reconnaît : l’application apprend qu’il l’a fait, jamais votre visage, votre empreinte ni votre code.

Après un bon mois, l’application peut demander à iOS d’afficher la fenêtre de notation d’Apple. C’est Apple qui l’affiche et reçoit votre note ; l’application n’en apprend rien.

## Ce qui s’affiche

Les séjours affichés peuvent comporter le nom des voyageurs, des dates et des codes de confirmation. Ils viennent de votre Innkeep, s’affichent sur votre téléphone et ne sont pas conservés par l’application au-delà de ce dont l’écran a besoin tant qu’il est ouvert. Les notifications peuvent afficher le nom d’un voyageur sur l’écran verrouillé ; les widgets et l’activité en direct, non.

## Supprimer votre compte

Sur innkeep.club, vous pouvez supprimer votre compte à tout moment depuis le site, dans Réglages, Compte : les données de votre Innkeep et votre connexion disparaissent avec lui. Un abonnement App Store se résilie dans les réglages de votre compte Apple.

## Enfants

L’application est un outil pour les personnes qui louent un logement. Elle ne s’adresse pas aux enfants.

## Modifications

Toute modification de cette politique apparaît sur cette page, avec sa date en haut. Son historique est public dans le dépôt du projet.

## Contact

Ouvrez un ticket sur https://github.com/jetaix/Innkeep/issues.
