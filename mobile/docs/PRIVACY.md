# Privacy policy: Innkeep for iPhone and Android

Last updated: 5 December 2026

Innkeep for iPhone and Android ("the app") is the phone app of Innkeep, a
channel manager you can run yourself or use hosted at innkeep.club. This page
says what the app does with data.

## In short

The app has no analytics, no advertising, no tracking and no third-party SDK.
It talks to one server only: the Innkeep you sign in to. That is innkeep.club,
which the Innkeep project runs, unless you type the address of your own.

## What the app keeps on your phone

- **The address of the Innkeep you signed in to** and your role there, so you
  do not sign in at every launch.
- **A session token.** Your email and password are sent once to that Innkeep,
  which answers with the token; the app keeps the token in the system keychain
  (iOS) or the system's encrypted store (Android), and never keeps the
  password.
- **How you last looked at your stays** (list or calendar), and whether you
  asked for the lock.

Signing out under More, or deleting the app, removes them.

## What the app sends, and where

The app sends requests to the Innkeep you signed in to, and to no one else:

- **Your email address and password**, to sign in or to change your password.
- **Your email address alone**, when you ask for access from the welcome
  screen. The Innkeep keeps it so its host can answer you.
- **What you add or change**: a stay, blocked dates, a cleaning, a cost, a
  dismissed suggestion, an invitation, a member's role.

Everything else is read: figures, stays, cleanings, properties, reviews,
prices and members. What that server keeps is up to whoever runs it. If you
run it yourself, that is you; the data stays in the database you own.

Apart from notifications, which you turn on yourself (below), the app sends
nothing to Expo, to Apple or Google beyond what the operating system itself
does for any app, or to anyone else.

## Notifications

They are off until an admin turns them on, on their own phone (More, New and
Cancelled Bookings). The phone then gets an address from Apple's or Google's
push service; the app exchanges it with Expo's push service for a token and
hands that token to your Innkeep. When a booking arrives or is cancelled on
Airbnb or Booking.com, your Innkeep sends the notification (the platform, the
guest's name, the dates and the property) through Expo, which passes it to
Apple or Google to show on your phone. Turning notifications off, or signing
out, takes the token back from your Innkeep.

## The Safari extension

The iPhone app comes with Innkeep's extension for Safari. It does nothing
until you turn it on in Settings and allow it on a site. It then reads the
pages of your own Airbnb and Booking.com host accounts that you open in
Safari, and sends what they show (reservations, prices, your listing) to the
Innkeep whose address you typed in its settings, and to no one else. It keeps
that address and its token on the phone, and the moment it was last on, which
the app reads to tick that step of its setup. It reads no password, cookie, guest
phone number or message. Its own policy lists everything it reads:
[EXTENSION-PRIVACY.md](../../docs/EXTENSION-PRIVACY.md).

## Motion

The welcome screen moves its light as you tilt your phone. For that, the app
reads the phone's gravity sensor while that screen is open. The reading
moves the picture and nothing else: it is not kept and not sent anywhere. The
sensor is not read once you are signed in, nor when Reduce Motion is on.

## The lock

You can ask the app to open only to you (More, Require Face ID). The phone
itself recognises you: the app learns that it did, never your face, your
fingerprint or your passcode.

## What appears on screen

The stays you see may include guests' names, dates and confirmation codes.
They come from your Innkeep, are shown on your phone, and are not stored by
the app beyond what the screen needs while it is open.

## Children

The app is a tool for people who rent out a place. It is not directed at
children.

## Changes

A change to this policy is a change to this file; its history is public in
the repository.

## Contact

Open an issue at <https://github.com/jetaix/Innkeep/issues>.

---

# Français

Dernière mise à jour : 5 décembre 2026

Innkeep pour iPhone et Android (« l’application ») est l’application mobile
d’Innkeep, un channel manager que l’on peut héberger soi-même ou utiliser
hébergé sur innkeep.club. Cette page dit ce que l’application fait des
données.

## En bref

L’application n’a ni mesure d’audience, ni publicité, ni suivi, ni SDK tiers.
Elle ne parle qu’à un seul serveur : l’Innkeep auquel vous vous connectez.
C’est innkeep.club, exploité par le projet Innkeep, sauf si vous saisissez
l’adresse du vôtre.

## Ce que l’application garde sur votre téléphone

- **L’adresse de l’Innkeep auquel vous êtes connecté** et votre rôle, pour ne
  pas vous reconnecter à chaque lancement.
- **Un jeton de session.** Votre e-mail et votre mot de passe sont envoyés une
  fois à cet Innkeep, qui répond par ce jeton ; l’application garde le jeton
  dans le trousseau du système (iOS) ou le stockage chiffré du système
  (Android), et ne garde jamais le mot de passe.
- **Votre dernière façon de voir les séjours** (liste ou calendrier), et si
  vous avez demandé le verrou.

Se déconnecter depuis Plus, ou supprimer l’application, les efface.

## Ce que l’application envoie, et où

L’application n’envoie de requêtes qu’à l’Innkeep auquel vous êtes connecté :

- **Votre adresse e-mail et votre mot de passe**, pour vous connecter ou
  changer de mot de passe.
- **Votre adresse e-mail seule**, quand vous demandez un accès depuis l’écran
  d’accueil. L’Innkeep la conserve pour que son hôte vous réponde.
- **Ce que vous ajoutez ou modifiez** : un séjour, des dates bloquées, un
  ménage, une charge, une suggestion écartée, une invitation, le rôle d’un
  membre.

Tout le reste est lu : chiffres, séjours, ménages, logements, avis, tarifs et
membres. Ce que ce serveur conserve dépend de la personne qui l’exploite. Si
c’est vous, les données restent dans la base qui vous appartient.

En dehors des notifications, que vous activez vous-même (ci-dessous),
l’application n’envoie rien à Expo, à Apple ou Google au-delà de ce que le
système fait de lui-même pour toute application, ni à qui que ce soit d’autre.

## Notifications

Elles sont désactivées jusqu’à ce qu’un administrateur les active, sur son
propre téléphone (Plus, Réservations nouvelles et annulées). Le téléphone
reçoit alors une adresse du service de notifications d’Apple ou de Google ;
l’application l’échange contre un jeton auprès du service de notifications
d’Expo et remet ce jeton à votre Innkeep. Quand une réservation arrive ou est
annulée sur Airbnb ou Booking.com, votre Innkeep envoie la notification (la
plateforme, le nom du voyageur, les dates et le logement) par Expo, qui la
transmet à Apple ou Google pour l’afficher sur votre téléphone. Désactiver les
notifications, ou se déconnecter, reprend le jeton à votre Innkeep.

## L’extension Safari

L’application iPhone est fournie avec l’extension Innkeep pour Safari. Elle ne
fait rien tant que vous ne l’avez pas activée dans Réglages et autorisée sur
un site. Elle lit alors les pages de vos propres comptes d’hôte Airbnb et
Booking.com que vous ouvrez dans Safari, et envoie ce qu’elles affichent
(réservations, prix, votre annonce) à l’Innkeep dont vous avez saisi l’adresse
dans ses réglages, et à personne d’autre. Elle garde cette adresse et son
jeton sur le téléphone, ainsi que le moment où elle a été active pour la
dernière fois, que l’application lit pour cocher cette étape de sa
configuration. Elle ne lit ni mot de passe, ni cookie, ni numéro de
téléphone ou message de voyageur. Sa propre politique (en anglais) détaille
tout ce qu’elle lit : [EXTENSION-PRIVACY.md](../../docs/EXTENSION-PRIVACY.md).

## Mouvement

L’écran d’accueil déplace sa lumière quand vous inclinez votre téléphone.
Pour cela, l’application lit le capteur de gravité du téléphone tant que cet
écran est ouvert. Cette mesure déplace l’image et rien d’autre : elle n’est
ni conservée ni envoyée. Le capteur n’est plus lu une fois connecté, ni quand
« Réduire les animations » est activé.

## Le verrou

Vous pouvez demander que l’application ne s’ouvre qu’à vous (Plus, Exiger
Face ID). C’est le téléphone qui vous reconnaît : l’application apprend qu’il
l’a fait, jamais votre visage, votre empreinte ni votre code.

## Ce qui s’affiche

Les séjours affichés peuvent comporter le nom des voyageurs, des dates et des
codes de confirmation. Ils viennent de votre Innkeep, s’affichent sur votre
téléphone et ne sont pas conservés par l’application au-delà de ce dont
l’écran a besoin tant qu’il est ouvert.

## Enfants

L’application est un outil pour les personnes qui louent un logement. Elle
ne s’adresse pas aux enfants.

## Modifications

Une modification de cette politique est une modification de ce fichier ; son
historique est public dans le dépôt.

## Contact

Ouvrez un ticket sur <https://github.com/jetaix/Innkeep/issues>.
