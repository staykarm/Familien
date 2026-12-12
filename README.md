# Familien

Familieapp for planlegging for Ingvild, Marius, Edvard og Olav (+ Felles): kalender med Outlook-synk, værvarsel fra Yr, oppgaver, handleliste i sanntid, filinnlesning med AI-forslag og Oda.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (database, auth, storage, realtime) · Vercel (hosting og cron) · Zod · Vitest. Appen er en PWA og kan installeres på hjemskjermen.

## Status

| Fase | Innhold | Status |
|---|---|---|
| 1 | Oppsett, innlogging, «Hvem er jeg?», profiler med bilde | ✅ |
| 2 | Kalender (dag/uke/måned, per person) med lokal data | ✅ |
| 3 | Synk med delt Outlook-kalender (Microsoft Graph) | ✅ |
| 4 | Oppgaver | ✅ |
| 5 | Værvarsel fra Yr / MET Norway | ✅ |
| 6 | Handleliste i sanntid og faste lister | ✅ |
| 6b | Notater (som iOS Notater) | ✅ |
| 7 | Filinnlesning med forslag (Claude API) | ✅ |
| 8 | Oda-handlekurv med Claude-agent | ✅ |
| 9 | «I dag»-oversikt og «Angre» i stedet for «Er du sikker?» | ✅ |
| 10 | Handlemodus i butikken, butikkrekkefølge, og levering/henting i barnehagen | ✅ |
| 11 | Pushvarsler, styrt fra Innstillinger | ✅ |
| 12 | Levering og henting av Olav: fast ukeplan og unntak for perioder, vist i kalenderen | ✅ |
| 13 | «Si det»: legg inn aktiviteter, oppgaver og handlevarer med tale | ✅ |
| 14 | Levering og henting registreres dag for dag | ✅ |
| 15 | «Henting» som egen side i hovedmenyen | ✅ |

## Kom i gang lokalt

```bash
npm install
cp .env.example .env.local   # fyll inn Supabase-verdiene
npm run dev                  # http://localhost:3000
```

Sjekker: `npm run lint`, `npm run typecheck`, `npm test` og `npm run build`.

## Oppsett – det du må gjøre manuelt

### 1. Supabase
1. Opprett et nytt prosjekt på [supabase.com](https://supabase.com/dashboard) med region **Stockholm (eu-north-1)**. Ta vare på database-passordet.
2. Gå til **Project Settings → API Keys** og kopier:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - Publishable key (eller anon) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - Secret key (eller service_role) → `SUPABASE_SECRET_KEY` (kun server)
3. Kjør migrasjonene. Velg ett av alternativene:
   - SQL Editor: lim inn og kjør filene i `supabase/migrations/` i rekkefølge (`0001_…`, `0002_…`, `0003_…` osv.).
   - CLI: `npx supabase link --project-ref <ref>` og så `npx supabase db push`.
4. Gå til **Authentication → Sign In / Providers → Email** og slå **av** «Allow new users to sign up». Bare brukere dere oppretter selv slipper inn.
5. Gå til **Authentication → URL Configuration**:
   - Site URL: `https://<vercel-domenet>`
   - Redirect URLs: `http://localhost:3000/**` og `https://<vercel-domenet>/**`
6. Gå til **Authentication → Emails → Magic Link** og legg til koden i malen, slik at innlogging fungerer i hjemskjerm-appen på iPhone, der lenker åpnes i Safari og ikke i appen:
   ```html
   <h2>Logg inn i Familien</h2>
   <p>Koden din: <strong>{{ .Token }}</strong></p>
   <p>Eller trykk her: <a href="{{ .ConfirmationURL }}">Logg inn</a></p>
   ```
7. Opprett brukere under **Authentication → Users → Add user**:
   - Ingvild og Marius med sine e-postadresser (passord trengs ikke, de bruker kode/lenke).
   - En delt familiebruker for barna, f.eks. `familie@<deres-domene>`, med passord. Huk av «Auto confirm».
8. Åpne `supabase/scripts/link_users.sql`, bytt til de riktige e-postadressene og kjør skriptet i SQL Editor. Det kobler brukerne til familien. Brukere som ikke er koblet, ser «Ingen tilgang».
9. (Valgfritt) Kjør `supabase/scripts/verify_rls.sql` for å se at anonyme ikke får lest noe.

### 2. Vercel
1. Gå til [vercel.com/new](https://vercel.com/new) og importer `staykarm/familien`. Framework: Next.js, standardinnstillinger.
2. Under **Settings → Environment Variables** legger du inn variablene fra `.env.example` (Production og Preview). `NEXT_PUBLIC_SITE_URL` = `https://<vercel-domenet>`.
3. Deploy, og oppdater Site URL og Redirect URLs i Supabase hvis domenet endret seg.
4. Serverkoden kjører i Frankfurt (`"regions": ["fra1"]` i `vercel.json`), samme sted som Supabase-databasen (eu-central-1). Uten dette kjører Vercel i USA, og hvert databasekall må over Atlanteren. Flyttes databasen, må regionen følge etter.
5. Fase 3 legger inn cron i `vercel.json`. Da må `CRON_SECRET` være satt. På Hobby-planen kjører cron maks én gang i døgnet, og det holder for å fornye Outlook-abonnementet.

### 3. Microsoft Entra / Azure (fase 3)
1. Gå til [entra.microsoft.com](https://entra.microsoft.com) og logg inn med en hvilken som helst Microsoft-konto. **App registrations → New registration**:
   - Navn: `Familien`
   - Supported account types: **Personal Microsoft accounts only** (eller «Accounts in any organizational directory and personal Microsoft accounts»)
   - Redirect URI, type **Web**: `https://<vercel-domenet>/api/outlook/callback`
2. Under **Authentication** legger du også til `http://localhost:3000/api/outlook/callback`.
3. Under **Certificates & secrets → New client secret** lager du en secret. Kopier *Value* til `MS_CLIENT_SECRET` og skriv ned utløpsdatoen.
4. Under **API permissions → Add → Microsoft Graph → Delegated** legger du til `Calendars.ReadWrite`, `offline_access`, `User.Read` og `MailboxSettings.ReadWrite` (det siste for fargede Outlook-kategorier).
5. Kopier **Application (client) ID** til `MS_CLIENT_ID`. `MS_AUTHORITY` er `https://login.microsoftonline.com/consumers`.
6. Generer `TOKEN_ENCRYPTION_KEY` (`openssl rand -base64 32`) og `OUTLOOK_WEBHOOK_CLIENT_STATE` (`openssl rand -hex 32`).
7. Legg `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_AUTHORITY`, `OUTLOOK_WEBHOOK_CLIENT_STATE` og `CRON_SECRET` inn i Vercel (Production).
8. Eieren av den delte kalenderen (outlook.com-kontoen) logger inn én gang via **Innstillinger → Outlook-kalender → Koble til Outlook** og velger kalenderen.

> Jobb-PC-er som er meldt inn i Intune kan stoppe innlogging med private Microsoft-kontoer. Gjør registreringen fra en privat enhet (det går fint fra mobilen via portal.azure.com).

### 4. Øvrig
- `MET_CONTACT_EMAIL` (fase 5, valgfri): legges til i User-Agent mot api.met.no. Uten den brukes GitHub-lenken som kontaktinfo.
- `ANTHROPIC_API_KEY` (fase 7 og 8): fra [console.anthropic.com](https://console.anthropic.com).
- `TOKEN_ENCRYPTION_KEY` (fase 3 og 8): `openssl rand -base64 32`. Krypterer Oda- og Outlook-tokenene, og signerer opplåsingen av appen (låsen med kode).

## Innlogging og tilgang
### Lås med felles kode og Face ID
Når innlogging er av, er appen låst med en felles kode (standard **0102**). Den endres under **Innstillinger → Lås**.
- Låsesiden er `/las`. Proxy-en (`src/proxy.ts`) sender alt annet dit til enheten er låst opp. `requireFamily` sjekker også at koden ikke er endret siden enheten ble låst opp.
- Opplåsingen huskes i en signert informasjonskapsel (`familien_las`, HMAC med `TOKEN_ENCRYPTION_KEY`). Man velger om koden skal tastes **hver gang appen åpnes**, **én gang i døgnet** eller **én gang i måneden**.
- Ny kode gjør at alle andre enheter må låse opp på nytt. Etter fem feil må man vente (30 s, så dobbelt så lenge for hver nye feil, maks 15 min).
- **Face ID / Touch ID** bruker passkeys (WebAuthn, `@simplewebauthn`). Det slås på per enhet under **Innstillinger → Lås**. Deretter spør låsesiden om Face ID med en gang, og koden er reserve. Passkeys er knyttet til adressen, så testversjonene (Preview) må slå det på for seg.
- Tabeller: `app_lock` (én rad: kodens hash, versjon, valg og feiltelling) og `passkeys`. Begge er hemmelige og har ingen RLS-policyer.

### Innlogging med brukere
> **Nå:** innlogging er slått av (`AUTH_ENABLED=false`, standard). Appen åpnes rett inn, og man velger «Hvem er du?». Serveren bruker service role-nøkkelen, så databasen er fortsatt stengt for den offentlige nøkkelen, men **alle som har lenken kan bruke appen**. Stegene om brukere, e-postmal og `link_users.sql` i Supabase-oppsettet kan vente til innlogging skrus på.
>
> **Skru på innlogging senere:** gjør stegene 4–8 i Supabase-oppsettet, sett `AUTH_ENABLED=true` i Vercel og redeploy.

Når innlogging er på:
- **Voksne** logger inn med e-post og får en kode eller lenke.
- **Familie-nettbrett/telefon** logger inn med den delte familiebrukeren (e-post og passord).
- Etter innlogging velger man **«Hvem er du?»**. Valget lagres per enhet og kan byttes ved å trykke på avataren øverst.
- All data er beskyttet med Supabase RLS: bare brukere i `app_users` (`public.is_family()`) har tilgang. Profilbilder ligger i en privat bucket og vises med signerte URL-er.

## Arkitektur

```
src/
  proxy.ts                 fornyer Supabase-sesjonen, sender uinnloggede til /logg-inn
  app/(auth)/logg-inn      innlogging (kode/lenke + passord)
  app/(app)/…              kalender, oppgaver, handleliste, profiler, innstillinger
  app/api/…                webhooks og cron (fra fase 3)
  actions/                 server actions (Zod-validert)
  components/              AppShell, Avatar, skjemaer
  lib/                     supabase-klienter, session, validering, tid (Europe/Oslo)
supabase/migrations/       SQL-migrasjoner (kjøres i rekkefølge)
supabase/scripts/          engangsskript (koble brukere, RLS-sjekk)
```

### Datamodell (fase 1)
- `members`: Ingvild, Marius, Edvard, Olav og Felles, med farge, ikon, profilbilde og fritekstdetaljer (`details` som liste av {label, value}).
- `app_users`: kobler Supabase-brukere til familien, med rolle `adult`/`shared`.
- `categories`: kategorier for aktiviteter, oppgaver og handlevarer, med ikon og farge.
- `settings`: nøkkel/verdi, f.eks. værsted.

Senere faser legger til `events`, `event_participants`, `tasks`, `shopping_*`, `outlook_connection`, `weather_cache`, `uploads` og `suggestions`. Hele arkitektur- og faseplanen står i [docs/plan.md](docs/plan.md).

### Outlook-synk (fase 3)
Koden ligger i `src/lib/outlook/`. Synken går begge veier mot én delt kalender.
- **Innlogging:** OAuth-kodeflyt mot Microsoft (`/api/outlook/connect` → `/api/outlook/callback`), uten MSAL. Access- og refresh-token lagres AES-256-GCM-kryptert i `outlook_connection`, som ikke har RLS-policyer. Eieren av kalenderen logger inn én gang under **Innstillinger → Outlook-kalender** og velger kalenderen.
- **App → Outlook:** etter hver lagring, flytting eller sletting sendes aktiviteten i bakgrunnen (`after()`). Appens id sendes som `transactionId`, så vi kjenner igjen våre egne hendelser og unngår duplikater. Tittelen blir «Fotball (Edvard, Olav)», kategorien blir Outlook-kategorien med samme navn, og fargede kategorier opprettes i Outlook ved oppstart.
- **Outlook → app:** Graph sender varsel til `/api/outlook/webhook`, som kjører en delta-spørring (`calendarView/delta`, fra 3 måneder bakover til 12 fremover). Hendelser laget i Outlook importeres. Deltakerne leses fra navnene i parentes, ellers blir det Felles. Våre egne endringer som kommer tilbake (samme `changeKey`) ignoreres.
- **Konflikter:** før vi endrer en hendelse i Outlook, sjekker vi at `changeKey` er den vi sist så. Er den endret begge steder, får aktiviteten ⚠️ i kalenderen, og familien velger «Behold min» eller «Bruk Outlook sin».
- **Gjentakende aktiviteter:** appen lager én vanlig aktivitet per gang og samler dem i en serie (`event_series`, regler i `src/lib/calendar/recurrence.ts`). I Outlook blir de derfor enkelthendelser, ikke en Outlook-serie. Hver forekomst kan endres for seg, eller «denne og alle senere» på en gang. Serier som lages i Outlook importeres som enkeltaktiviteter.
- **Reserve:** Vercel Cron (`/api/cron/outlook`, daglig kl. 03:17 UTC) fornyer varslene (de varer maks 7 døgn, vi ber om 4) og kjører en full synk i tilfelle et varsel har gått tapt. «Synk nå» i Innstillinger gjør det samme.
- **Gjentakende hendelser:** hver forekomst vises og kan endres eller slettes enkeltvis. Selve serien endres i Outlook.
- Synkloggen (`sync_log`) vises under Innstillinger.

### Oda (fase 8)
Appen bruker Odas offisielle MCP-server (`https://oda.com/mcp`) med Odas egen innlogging (OAuth). Se «Oda» under.

## Værvarsel
- Data fra MET Norway sitt Locationforecast 2.0 (`compact`), samme kilde som Yr. Serveren henter varselet og bufrer det i `weather_cache` etter `Expires`/`Last-Modified`. Nettleseren spør aldri MET direkte.
- Stedet lagres i `settings.weather_location`. Første gang slås «Vardeveien, Oslo» opp hos Kartverket (ws.geonorge.no). Det kan endres under **Innstillinger → Sted for værvarsel**.
- Værsymbolene er Yr sine offisielle (metno/weathericons, MIT-lisens) og ligger i `public/weather/`.

## Handleliste og sanntid
- Etter hver endring sender serveren et lite «endret»-signal på Supabase Realtime-kanalen `familien-handleliste` (broadcast via REST med service-nøkkelen). Åpne skjermer henter da listen på nytt via en server action. Selve listen går aldri over den åpne kanalen, så dette virker både med og uten innlogging.
- Reserve: listen hentes også når appen kommer i forgrunnen og hvert 30. sekund.
- Krever at **Realtime → Settings → «Allow public access»** er på i Supabase. Det er standard. Står det «Kobler til» i stedet for «Live» på handlelisten, er det den innstillingen du bør sjekke.
- Varer får butikkavdeling automatisk, i denne rekkefølgen:
  1. **Det familien har valgt før.** Flytter noen en vare til en annen avdeling (trykk på varen), huskes det i `shopping_category_memory`, og samme vare havner der neste gang.
  2. **Ordlisten** i `src/lib/shopping/categorize.ts` (vanlige varer og merkenavn).
  3. **Claude.** Ukjente varer sorteres i bakgrunnen et sekund etter at de er lagt til (`src/lib/ai/shoppingCategories.ts`, modell `ANTHROPIC_SHOPPING_MODEL`, standard `claude-haiku-5-5`). Familiens tidligere valg sendes med som eksempler, og svaret huskes, så hver vare bare spørres om én gang.
- Dette skjer automatisk hver gang noe legges inn. Varer som står i «Annet» fra før og ikke er vurdert, sorteres samtidig.

## Notater
- Fungerer som iOS Notater. Første linje blir tittel, og notatet lagres automatisk mens man skriver. Det har sjekklister, punktlister, nummererte lister, overskrift, fet og kursiv tekst, og angre/gjør om.
- Notater kan festes øverst og høre til én person (eller Felles). De gjenfinnes med søk og filter per person.
- «Sorter» lar Claude sortere linjene i et notat etter kategori, med en overskrift per kategori. Tittelen blir stående, og det kan angres.
- «Nylig slettet» beholder notater i 30 dager, og de kan gjenopprettes.
- Innholdet lagres som Tiptap-JSON i `notes.content`, med ren tekst i `plain_text` for søk og forhåndsvisning.
- Hvis to skjermer skriver i samme notat samtidig, avsløres det av `version`. Den som taper får beskjed og kan laste inn nyeste versjon. Endringer vises live via Realtime-kanalen `familien-notater`.

## Les inn fil (AI-forslag)
- Siden **Les inn fil** (📄-ikonet øverst på mobil, nederst i sidemenyen på PC) tar imot bilde (kamera), PDF, Word (.docx) eller tekst, opptil 20 MB. Store bilder krympes i nettleseren før opplasting.
- Filen lastes rett til den private bucketen `uploads` via en signert opplastingslenke. Vercel slipper ikke store filer gjennom serveren.
- `/api/uploads/[id]/analyze` sender filen til Claude (`claude-opus-5-5`, kan overstyres med `ANTHROPIC_MODEL`). Svaret kommer som strukturert JSON med sammendrag, aktiviteter, oppgaver og handlevarer. Prompten får dagens dato, Oslo-tid, familiemedlemmene med profildetaljer (skole/klasse o.l.) og kategoriene. Hvis forespørselen avvises av sikkerhetsfiltrene, tar en annen modell automatisk over (server-side fallback).
- Forslagene lagres i `suggestions` med status `pending`. **Ingenting legges i kalender, oppgaver eller handleliste før noen trykker ✓**, eventuelt etter å ha endret forslaget. «Godkjenn alle» finnes også.
- Krever `ANTHROPIC_API_KEY` i Vercel.

## Oda
- På **Handleliste** finnes «Send til Oda» (hele den åpne listen), og hver fast liste har «Til Oda».
- Appen snakker med **Odas offisielle MCP-server** (`https://oda.com/mcp`, `src/lib/oda/mcp.ts`), som en vanlig MCP-klient over HTTP. Den bruker verktøyene `product_search` (opptil 10 søk per kall), `get_orders` (kjøpshistorikk), `manipulate_cart` og `get_cart`. Verktøyene og skjemaene står i `https://oda.com/mcp/manifest/`. Bestilling og betaling finnes ikke i MCP.
- **Koble til** én gang under **Innstillinger → Oda**. «Koble til Oda» sender deg til oda.com, der du logger inn og godkjenner. Appen ser aldri passordet (Odas vilkår forbyr å lagre passord eller økter). Innloggingen bruker OAuth 2.1 med PKCE (`src/lib/oda/oauth.ts`): appen registrerer seg selv som klient hos Oda første gang («Familien», offentlig klient), og tilbakeadressen er hovedadressen (`NEXT_PUBLIC_SITE_URL` + `/api/oda/callback`), så Oda bare ser én klient også når man kobler til fra en testversjon. PKCE-nøkkelen ligger kryptert i `state`, så det trengs ingen informasjonskapsel.
- Tokenene lagres AES-256-GCM-kryptert med `TOKEN_ENCRYPTION_KEY` i `oda_mcp_connection` (ingen RLS-policyer, kun service role). Tokenet fornyes av seg selv før det går ut, og refresh-tokenet byttes ved hver fornyelse (`withOda` i `src/lib/oda/session.ts`). Avviser Oda fornyelsen, slettes tokenene, og man må koble til på nytt. «Koble fra» trekker tilbake tilgangen hos Oda. Tilgangen kan også fjernes hos Oda under Personvern og sikkerhet.
- `/api/oda/forslag` søker opp hver vare hos Oda og henter kjøpshistorikken. Deretter velger en Claude-agent (`src/lib/oda/agent.ts`) én vare per linje. Den foretrekker varer familien har kjøpt før, og kan søke selv med bedre søkeord. Agenten legger **aldri** noe i kurven, og bare produkt-id-er som faktisk kom fra Oda godtas.
- Forslaget vises for godkjenning: man kan endre antall, velge alternativ eller fjerne linjer. Først ved «Legg i handlekurven» legges varene i Oda-kurven. **Ingenting bestilles.** «Åpne Oda» går til handlekurven (lenken Oda gir), der man ser over og betaler. Varene kan hukes av på handlelisten samtidig.
- Familien virker med Oda, men er ikke laget av Oda (står i Innstillinger, som vilkårene krever).
- Den gamle koblingen med e-post og passord (`oda_connection`) brukes ikke lenger. Raden slettes når Oda kobles til på nytt.
- Krever `ANTHROPIC_API_KEY`, `TOKEN_ENCRYPTION_KEY` og `NEXT_PUBLIC_SITE_URL` i Vercel, og migrasjonen `0028_oda_mcp.sql`.

## Pushvarsler
Varsler på mobil, nettbrett og PC, også når appen er lukket (Web Push).

- **Slå på:** Innstillinger → **Varsler** → velg hvem enheten tilhører (eller «Hele familien» for et felles nettbrett) → **Slå på varsler**. På iPhone/iPad virker det bare når appen er lagt på Hjem-skjermen (iOS 16.4+).
- **Hver enhet har egne valg**, og alle enhetene kan endres fra listen i Innstillinger. Man velger hvilke typer enheten får:
  - endringer i kalenderen
  - nytt fra Outlook
  - påminnelse før aktiviteter
  - morgenoversikt
  - levering og henting
  - oppgaver
  - handlelisten
  - Les inn fil
  - feil i Outlook-synken

  I tillegg velger man hvor lenge før påminnelsene kommer, klokkeslett for morgenoversikten og «Stille tid» (standard 22–07).
- Den som gjør en endring, får ikke varsel om den selv. Felles-aktiviteter går til alle.
- **Nøkler:** VAPID-nøklene lages automatisk første gang. Den private nøkkelen lagres kryptert med `TOKEN_ENCRYPTION_KEY` i `push_keys`. Ingen nye miljøvariabler.
- **Påminnelser på tid** kjøres av `/api/cron/push`:
  - Vercel Cron på Hobby går bare én gang i døgnet (kl. 06 UTC, reserve for morgenoversikten).
  - Derfor kaller Supabase ruten hvert 5. minutt med `pg_cron` og `pg_net`, med `CRON_SECRET` lagret i Supabase Vault (se SQL-en i PR-en).
  - Uten dette kommer bare varslene som skjer straks (endringer, oppgaver, handleliste, filer, Outlook) og morgenoversikten.
- Tabeller: `push_subscriptions` (valgene per enhet i `prefs`), `push_keys` og `push_log`. Alle er hemmelige og har ingen RLS-policyer.

## Del til appen (skjermbilder, PDF-er, tekst)
Filer og tekst kan sendes rett til **Les inn fil** fra delingsmenyen på mobilen, uten å gå via filbehandleren. De lastes opp til `/api/del`, og «Les inn fil» åpnes og tolker dem med en gang.

- **Android og PC (Chrome/Edge):** installer appen («Legg til på startskjermen» / «Installer app»). Da står **Familien** i delingsmenyen. Dette er PWA «share_target» i `src/app/manifest.ts`.
- **iPhone/iPad:** Safari støtter ikke «share_target». Bruk i stedet en snarvei i Snarveier-appen:
  1. Lag en ny snarvei og kall den **Del til Familien**.
  2. Under snarveiens innstillinger (ⓘ) slår du på **Vis i delingsark**. Velg typene **Bilder**, **PDF-er** og **Filer**.
  3. Legg til handlingen **Hent innholdet i URL**:
     - URL: `https://familien-two.vercel.app/api/del`
     - Metode: **POST**
     - Forespørselsinnhold: **Skjema**, med ett felt av typen **Fil**. Navnet skal være `filer`, og verdien **Snarveiinndata**.
     - Overskrifter: `Accept` = `application/json` og `Authorization` = `Bearer <SHARE_TOKEN>` (verdien fra Vercel)
  4. Legg til **Hent ordbokverdi**. Nøkkel: `url`, fra «Innholdet i URL».
  5. Legg til **Åpne URL-er**.

  Nå står **Del til Familien** i delingsmenyen, for eksempel på et skjermbilde.
- Maks ca. 4 MB per deling, fordi det er grensen hos Vercel. Vanlige skjermbilder er godt under det. Er et bilde for stort, kan du legge **Konverter bilde → JPEG** inn i snarveien før opplastingen.
- Snarveien må sende `Authorization: Bearer <SHARE_TOKEN>`, fordi den ikke kan låse opp appen med koden. Lag nøkkelen med `openssl rand -hex 32` og legg den inn som `SHARE_TOKEN` i Vercel. Deling fra den installerte appen på Android/PC virker uten nøkkel når appen er låst opp.

