# Opt-in herinneringen voor Manthos Habits

De app blijft een statische PWA. GitHub Pages kan zelf geen meldingen op een gekozen tijd versturen. Daarom staat `push-config.json` standaard op `null`: de app vraagt dan geen toestemming en slaat niets op een meldingsserver op. Gebruikers kunnen wel een dagelijkse agenda-herinnering downloaden en zelf importeren. Dat is geen pushmelding; het resultaat hangt af van hun agenda-app.

De optionele server verstuurt echte Web Push via de pushdienst van de browser. Een echte desktop- of telefoonontvangst is pas afgetest met een eigen HTTPS-server en testtoestel.

## Activeren na een geslaagde acceptatietest

1. Kies een bestaande Node.js 24+-host met HTTPS en een blijvende opslagmap. Draai één instantie voor deze SQLite-database. Geen serverless host die de app automatisch stillegt; de planner controleert elke 30 seconden. Gebruik een TLS reverse proxy en geef de server toegang tot de pushdiensten van Apple/Google/Mozilla/Microsoft. Stel aan de proxy passende limieten per bezoeker in; de API hanteert daarnaast een limiet per directe verbinding/IP.
2. Draai in `push/` `npm ci` en maak aparte sleutels voor staging/productie via `npm run keys`. Bewaar de privésleutel alleen in de geheimen van de host; wijzig die niet zolang er abonnementen bestaan. Zet geen database of privésleutel in GitHub of GitHub Pages.
3. Stel op de server `APP_ORIGIN=https://armandomanthos.github.io`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:info@manthos.nl` en `PUSH_DB=/pad/naar/blijvende-opslag/reminders.sqlite` in. Pas desgewenst `HOST` en `PORT` aan. Start via `npm start`; controleer `GET /health`.
4. Stel `apiBase` in `push-config.json` van de juiste testomgeving in op de HTTPS-URL van die server. Gebruik voor lokale ontwikkeling `http://localhost:8080/` en dezelfde lokale frontend-origin in `APP_ORIGIN`. Publiceer de productieconfig pas na een acceptatietest, en pas de app-origin aan als de app een eigen domein krijgt.
5. Open de staging-app op Android en iPhone/iPad. Op iPhone/iPad (16.4 of hoger) moet de app op het beginscherm staan en vanaf daar geopend zijn. Ga naar **Dagelijkse herinnering**, kies een tijdstip en tik op **Push aanzetten**. De browser toont toestemming pas na die tik. Gebruik **Testmelding sturen** en tik de ontvangen melding aan. Zet daarna een echte herinnering enkele minuten vooruit, sluit de app, wacht en verifieer bezorging. Zet push uit en controleer dat een nieuwe melding uitblijft.

## Afbakening

- Alleen de browserabonnementsgegevens, gekozen tijd en tijdzone worden opgeslagen, plus een gehashte beheer-token, tijdstempels en technische afleverdagen. Geen e-mail, naam, gewoontes of voortgang. De browserabonnementsgegevens zijn gevoelig; beperk host- en back-uptoegang en neem deze functie op in het privacybericht vóór activatie.
- Eén vaste dagelijkse melding en één optionele testmelding per uur; geen advertenties of bulkberichten. Een melding opent alleen de Habit Tracker. Een beëindigd pushabonnement wordt bij HTTP 404/410 verwijderd. Records van 180 dagen zonder bezoek/aanpassing worden verwijderd.
- De gekozen tijd geldt in de tijdzone van het apparaat bij het opslaan. Als je van tijdzone wisselt kun je de tijd opnieuw opslaan. Er wordt maximaal één melding per dag ingepland; bij een lange storing of een tijdstip dat door de zomer-/wintertijd wordt overgeslagen kan een melding uitblijven. Systeeminstellingen en de pushleverancier kunnen afgifte vertragen of blokkeren.
- De test gebruikt een nagebootste pushleverancier: `npm test`. Daarmee worden toestemming op het toestel en echte aflevering niet getest.

Bronnen: [WebKit: push op iPhone/iPad](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) · [MDN: Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)
