# Manthos Habit Tracker: update

**Doel:** binnen één bezoek van een pad kiezen naar je eerste registratie. De
tracker blijft los van het Manthos-lidmaatschap: gratis, zonder account, met
voortgang op het apparaat.

- **Start:** kies Krijger, Hoeder of Vakman, één concrete actie en je weekdoel.
- **Vandaag:** registreer je actie en zie meteen je weekvoortgang. Je kunt een
  registratie ongedaan maken. De uitnodiging voor Manthos verschijnt pas nadat
  de tracker waarde heeft laten zien, en blijft ook te vinden onder Mijn pad.
- **Mijn pad:** uitleg, installatiehulp en optionele herinneringen op één plek.
- **Mobiel en offline:** lichtere padkaarten, bestaande opslag en het huidige
  installatieadres blijven behouden. Verwijder bij een update geen browserdata.

## Test voor publicatie

Gebruik een apart browserprofiel voor een nieuwe gebruiker en controleer ook een
bestaande installatie. Kies een pad, maak een eigen gewoonte, registreer en
herlaad. Controleer Voortgang, de optionele link naar Manthos.nl en de
agenda-herinnering onder Mijn pad. Na de eerste online open werkt de kern van
de tracker offline. Controleer op een echte Android en iPhone de installatie
en het behouden van voortgang.

## Push

Zonder extra server werkt een terugkerende agenda-herinnering. Echte webpush bij
een gesloten app is voorbereid, maar standaard uit. Zie [push/README.md](push/README.md)
voor activering met een HTTPS-server en test op de echte toestellen. Zet
`push-config.json` pas om als de server beschikbaar en getest is.

## 3.6: Dashboard en herinneringen

- **Dashboard** opent het overzicht met je actieve pad, weekdoel, actieve dagen
  en opgeslagen 30-, 90- en 365-dagendoelen. **Vandaag** blijft de plek om te
  registreren. Nieuwe gebruikers komen na de introductie eerst bij Vandaag.
- De Dashboard-knop is groter en herkenbaar aan tekst en een pictogram.
  Voortgang, dagboek, plan en herinneringen hebben elk een eigen ingang.
- Bij **Mijn pad → Dagelijkse herinnering** kies je of je actieve gewoonte
  zichtbaar mag zijn. Standaard blijft die verborgen. Kalenderbestanden kunnen
  door je agenda worden gesynchroniseerd; al geïmporteerde herinneringen wijzig
  je in je agenda. Open de tracker via de link in het kalenderitem.
- Voor latere webpush blijft de persoonlijke tekst op het apparaat. De
  meldingsserver krijgt deze tekst niet. Echte webpush blijft uit zolang er
  geen meldingsserver is aangesloten en op echte apparaten is getest.

## 3.6.1: Mobiele reparatie

- Mobiele navigatie en vormgeving laden samen onder nieuwe bestandsnamen. Zo
  kan een eerder geïnstalleerde versie het nieuwe ontwerp niet met een oude
  Dashboard-knop combineren.
- De bovenbalk is compacter. De Dashboard-knop heeft tekst naast het icoon;
  het originele Manthos NU-logo wordt volledig weergegeven.
- Aanscherpingen voor gebruiksgemak: beter leesbare labels, duidelijke
  opslagbevestiging voor doelen en een weekkeuze bij Voortgang.

## 3.7: Weekdoel, eerste registratie en back-up

- Dashboard zegt ook hoeveel registraties er deze week nog nodig zijn, of
  bevestigt dat het doel is gehaald.
- Vandaag toont de Manthos-uitnodiging één keer na de eerste registratie.
  De link blijft beschikbaar onder Mijn pad.
- Exporteer en herstel je gegevens op het apparaat via **Mijn pad** of zet
  op het beginscherm een eigen back-up terug. Geen account, upload of server.
  Terugzetten vraagt een bevestiging en vervangt de lokale gegevens. Bewaar
  het bestand veilig: het kan persoonlijke doelen, notities en foto's bevatten.
