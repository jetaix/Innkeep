/** Test emails: the layout of real Airbnb emails, with names and numbers changed. */
const C = "c=.pi80.pkTUVTU0FHSU5HX05FV19NRVNTQUdFX0VNQUlMX0RJR0VTVA%3D%3D";

/** The plain-text part of Airbnb's French "new message" email, names and numbers changed. */
export const FRENCH = `%opentrack%
https://www.airbnb.fr/?${C}


RÉSERVATION POUR T2 BALCON, 10–13 JANV.

Pour votre protection et votre sécurité, communiquez toujours via Airbnb
[https://www.airbnb.fr/help/article/209?${C}].

   CLARA
   
   Responsable de la réservation
   
   Hi! Can we drop the bags at noon?
   
   Traduit automatiquement à partir du message original :
   
   Hallo! Können wir die Taschen um 12 Uhr abstellen?

Répondre
[https://www.airbnb.fr/hosting/thread/1234567890?thread_type=home_booking&inbox_type=host&${C}]

Vous pouvez également répondre directement à cet e-mail.


https://www.airbnb.fr/rooms/9876543210?${C}

T2 BALCON

Ensemble de logements - Logement entier - Hôte : Sam



Arrivée      Départ
             
SAMEDI       MARDI
             
10 janv. 2027   13 janv. 2027
             
16:00        10:00


VOYAGEURS

2 adultes
`;


/** The French message as a whole email, as it reaches Innkeep after forwarding. */
export const rawEmail = (text = FRENCH, date = "Mon, 14 Dec 2026 09:41:00 +0100") =>
  [
    "From: Airbnb <express@airbnb.com>",
    "Reply-To: abc123@reply.airbnb.com",
    "To: host@example.com",
    "Subject: =?UTF-8?Q?R=C3=A9servation?= pour T2 balcon",
    `Date: ${date}`,
    "X-Template: MESSAGING_NEW_MESSAGE_EMAIL_DIGEST",
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    text,
  ].join("\r\n");
