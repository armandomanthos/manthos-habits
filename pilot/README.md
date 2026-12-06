# Besloten Manthos Habits-meldingentest (Cloudflare Free)

Een aparte test naast de publieke GitHub Pages-app. Gebruikers van de live
app merken niets; laat in productie push-config.json op null staan.
Deze test gebruikt één Worker, één D1-database en één testtoestel. Gebruik een
dummygewoonte. De Worker krijgt geen doelen, voortgang, e-mailadres of foto's.
De deelnemer geeft zelf toestemming voor meldingen. De testcode beveiligt de
staging-app; de database bewaart een gehashte toestelcode, het pushadres met
sleutels, tijdstip/tijdzone en de verzendstatus. Zet geen codes of sleutels in
Git of observability. De test eindigt uiterlijk drie dagen na instellen; de
scheduler verwijdert de inschrijving na afloop.

## Gereedmaken

1. Alleen gebruiken in een Cloudflare-account op **Workers Free**, zonder
   betaalde producten, betaalkaart of betaalde proef. Geen domein nodig:
   gebruik de workers.dev-host van het account.
2. Gebruik Node 24+. Draai npm ci, npm test en npm run build in pilot/.
3. Kopieer wrangler.example.jsonc naar wrangler.jsonc, maak een eigen D1
   testdatabase met Wrangler en vul de database-id in. Pas de tabel toe met
   wrangler d1 execute manthos-habits-push-pilot --remote --file schema.sql.
4. Genereer een willekeurige geheime PIN van ten minste 16 bytes en een aparte
   VAPID-sleutelset voor de pilot. Sla beide VAPID-sleutels en de PIN op als
   Worker-secrets. Stel ook VAPID_SUBJECT (mailto: van het Manthos-contactadres)
   en PILOT_EXPIRES_AT (ISO-UTC, bijvoorbeeld 48 uur vooruit) in. Gebruik
   nooit dezelfde sleutels als voor een latere productieomgeving. Deploy alleen
   de pilot, niet de publieke tracker.
5. Check vóór het delen: zonder PIN geen hulpbestanden of registratie; na de
   PIN komt de testversie op hetzelfde HTTPS-adres en is Push aanzetten zichtbaar
   zodra het toestel de functie ondersteunt.

## Test op een Android

Open de link in Chrome, voer de code in, kies een dummygewoonte, ga naar
Mijn pad → Dagelijkse herinnering. Stel de tijd op drie minuten vooruit in,
tik op Push aanzetten, geef toestemming, sluit de app en vergrendel het
scherm. Controleer zowel de bezorging als tikken naar Vandaag. Herhaal
desgewenst met een normale dagelijkse tijd. Gebruikers kunnen Push uitzetten
onder Mijn pad. Op iPhone gebruik je eerst Toevoegen aan beginscherm.

De gratis Workers-laag heeft beperkingen, waaronder 10 ms CPU per cronrun.
Meet de test op Cloudflare zelf; verhoog geen limiet naar een betaald plan.
De lokale tests bewijzen planning, toestemming, opzeggen, isolatie, verval en
versleuteling van het bericht, geen bezorging op een fysiek toestel via
Cloudflare. Sluit een test altijd af met Push uitzetten of verwijder
de test-Worker en diens aparte database.
