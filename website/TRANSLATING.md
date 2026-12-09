# Translating the documentation

The site is published in English, French and German. English is the source: it lives at the root of
`src/content/docs/` and is served without a language prefix. French and German mirror it file for file under
`src/content/docs/fr/` and `src/content/docs/de/`, and are served under `/fr/` and `/de/`.

**When you change an English page, change its French and German twins in the same pull request.**
`pnpm build` fails when a page is missing in a language, when a translated page links to a page of another
language, or when a link or `#anchor` is broken (see `scripts/check-i18n.mjs` and the links validator in
`astro.config.mjs`).

What lives where:

| Text | Where |
| --- | --- |
| Page content, title, description, hero | `src/content/docs/{,fr/,de/}**` |
| Sidebar group and item labels, the "Easiest" badge | `translations` / `badge.text` in `astro.config.mjs` |
| Texts of our own components (client cards, "Needs …") | `src/content/i18n/{en,fr,de}.json` |
| Starlight's own UI (search, "Edit page", "On this page"…) | built into Starlight, nothing to do |
| Quotation marks around the home page prompts | `:lang(fr)` / `:lang(de)` rules in `src/styles/custom.css` |

## Rules for every language

- **Write like a native colleague, not a translation.** Rephrase freely so the sentence is natural; keep the
  meaning, the facts, the structure (headings, lists, tables, components) and the level of detail.
- **Never translate** commands, flags, file names, paths, environment variables, MCP tool names (`std_set`),
  JSON keys and values, SAP codes (`0010`, `YACTION`), and anything the CLI or the tools actually print: the reader
  sees that output in English, so quoted output stays verbatim. Product names stay as they are (Claude Desktop,
  Claude Code, Cursor, VS Code, OpenCode, GitHub Copilot, SAP Fiori, Microsoft Entra ID, xflow). Never name the company behind the xflow portal; write "the xflow portal" (« le portail xflow », „das xflow-Portal“).
- **Do translate** comments inside code blocks (`# preview: …`), table headers and prose cells, alt texts and
  `aria-label`s, `<summary>` texts, `Aside` titles, `Card` titles, `TabItem` labels and component props that are
  prose (`time`, `needs` on `<ClientHeader>`).
- **Example data stays identical** to the code next to it: NovaLabs, Globex, the `Holiday` favorite, order
  `900140`, sales order `3141993`, dates. If a prompt names the favorite `Holiday`, keep `Holiday` (it is the
  favorite's name in SAP, not a word to translate).
- **Every blockquote is a prompt** (it renders as a chat bubble). Translate the prompt into what a French or German
  user would actually type to their assistant. Never use a blockquote for anything else.
- **Links** to pages of this site get the language prefix: `/sap-fiori-timesheet-mcp/fr/how-to/book-days/`,
  `/sap-fiori-timesheet-mcp/de/how-to/book-days/`. Anchors (`#…`) must point at the *translated* heading's slug:
  lowercase, spaces to `-`, punctuation dropped, accents and umlauts **kept** (github-slugger). Example:
  `## 3. Regardez quels jours manquent` → `#3-regardez-quels-jours-manquent`; `## Häufige Fehler` →
  `#häufige-fehler`. The build checks every anchor. External links stay as they are.
- **Imports** from `fr/` and `de/` pages go one level deeper: `../../../../components/ClientHeader.astro` for a page
  in `fr/install/`, `../../components/…` becomes `../../../components/…` for `fr/index.mdx`.
- **Fixed UI wordings** (keep them identical on every page; `TabItem` labels drive the `syncKey` tab sync, so a
  label that varies breaks it):

  | English | Français | Deutsch |
  | --- | --- | --- |
  | `TabItem` "Ask your assistant" | Demander à votre assistant | Ihren Assistenten fragen |
  | `TabItem` "Terminal" | Terminal | Terminal |
  | `<summary>Under the hood</summary>` | Sous le capot | Hinter den Kulissen |
  | "Prefer to edit the configuration file?" | Vous préférez modifier le fichier de configuration ? | Lieber die Konfigurationsdatei bearbeiten? |
  | "The first sign-in is slower" (Aside) | La première connexion est plus lente | Die erste Anmeldung dauert länger |
  | `time="About 2 minutes"` | Environ 2 minutes | Etwa 2 Minuten |
  | `needs="Node.js 20 or newer"` | Node.js 20 ou version ultérieure | Node.js 20 oder neuer |
  | "Next" (closing section heading) | Et ensuite | Wie geht es weiter? |

## Français

**Registre.** On vouvoie le lecteur (« vous »). Les prompts adressés à l'assistant sont écrits comme on parle
réellement à un assistant IA : à l'impératif, en tutoyant (« Quels jours de mes *times* sont encore vides ce mois-ci ? »,
« Impute le 15 en congés, journée complète. Fais d'abord une simulation. »).

**Typographie.**

- Espace insécable (U+00A0) avant `:` et à l'intérieur des guillemets `« … »` ; espace fine insécable (U+202F)
  avant `;`, `!` et `?`. Jamais dans le code ni dans les blocs de code.
- Guillemets français « … » pour citer ; pas de guillemets droits `"` dans la prose.
- Majuscules accentuées : « État », « À propos », « Étape ».
- Titres en minuscules sauf le premier mot et les noms propres (« Configurer votre assistant », pas « Configurer
  Votre Assistant »).
- Nombres : virgule décimale dans la prose (« 7,5 h », « 0,5 jour ») ; espace insécable entre le nombre et l'unité
  (« 8 h », « 150 Mo », « 2 minutes »). Dates : « le 15 septembre 2026 », « lun. 15 ». Pourcentages : « 60 % ».
- Les valeurs passées aux outils et à la CLI gardent leur forme (`--hours 7.5`, `2026-09-15`).
- Points de suspension : « … » (un seul caractère).

**Glossaire.**

| Anglais | Français |
| --- | --- |
| timesheet | les *times* (masculin pluriel : « vos *times* », « vos *times* sont complets ») — c'est le mot des consultants ; jamais « feuille de temps ». En italique dans la prose (anglicisme), en romain dans les titres, intertitres, textes de liens et le frontmatter |
| Standard timesheet / Multiproject timesheet (the SAP apps) | Standard Timesheet / Multiproject Timesheet (noms des tuiles SAP, non traduits : « l'application Standard Timesheet ») |
| fill in a timesheet | faire / saisir / remplir ses *times* ; « saisie des temps » pour l'activité si besoin |
| book (hours, a day) on X | imputer (des heures, une journée) sur X ; « saisir » quand il n'y a pas de cible |
| booking, entry | imputation, saisie ; entry (CATS) = entrée |
| jobcode | jobcode (terme maison, invariable en genre : un jobcode) |
| item (what time is booked on) | élément d'imputation |
| attendance type / absence type | type de présence / type d'absence |
| order (non-chargeable) | ordre (ordre interne) |
| sales order / sales order item | commande client / poste de commande client |
| chargeable / non-chargeable | facturable / non facturable |
| favorite | favori |
| staffing plan | plan de staffing |
| holiday (absence) / public holiday | congés / jour férié |
| working day | jour ouvré |
| target hours / missing hours | heures théoriques / heures manquantes |
| open / closed period | période ouverte / période clôturée |
| release / approve (CATS) | libérer / approuver |
| counter (CATS) | compteur |
| short text / long text | texte court / texte long |
| dry run | simulation (« dry run » entre parenthèses à la première occurrence d'une page si utile) |
| preview | aperçu |
| sign in / sign out | se connecter / se déconnecter ; sign-in = connexion |
| single sign-on (SSO) | authentification unique (SSO) |
| two-factor prompt | demande de double authentification |
| identity provider | fournisseur d'identité |
| session, cookie | session, cookie |
| AI assistant | assistant IA |
| MCP server / MCP tool / MCP client | serveur MCP / outil MCP / client MCP |
| setup / set up | installation, configuration / configurer |
| settings | paramètres |
| environment variable | variable d'environnement |
| exit code | code de sortie |
| troubleshooting | dépannage |
| launchpad | launchpad (Fiori) |
| release (software) | version, publication d'une version |
| pull request | pull request |
| contributor | contributeur, contributrice |
| SAP client / personnel number / data-entry profile | mandant / matricule / profil de saisie |
| company code | société |
| value help / worklist | aide à la saisie / liste de travail |
| Multiproject slot (`--slot`) | ligne de répartition |
| share (of a project) / grid / lock | part / grille / verrou |
| a day still open in SAP | jour encore ouvert (à ne pas confondre avec « jour ouvré ») |
| token | jeton (jeton CSRF, jeton npm), jamais « token » |
| headless browser | navigateur headless |
| silent renewal | renouvellement silencieux |
| repository checkout | clone du dépôt |
| state machine | machine à états |

## Deutsch

**Anrede.** Den Leser siezen wir („Sie“). Prompts an den Assistenten stehen so da, wie man einem KI-Assistenten
tatsächlich schreibt: im Imperativ, geduzt („Welche Tage in meinem Timesheet sind diesen Monat noch leer?“, „Trag am 15.
einen ganzen Urlaubstag ein. Zuerst als Probelauf.“).

**Typografie.**

- Deutsche Anführungszeichen „…“ in der Prosa; keine geraden `"` im Fließtext.
- Abkürzungen mit Leerzeichen: „z. B.“, „d. h.“, „u. a.“.
- Zahlen: Dezimalkomma im Fließtext („7,5 Stunden“), Leerzeichen zwischen Zahl und Einheit („8 h“, „150 MB“,
  „60 %“). Datum: „15. September 2026“, „Mo., 15.“. Werte für Tools und CLI bleiben unverändert (`--hours 7.5`).
- Zusammensetzungen mit Fremdwörtern und Codes mit Bindestrich: „MCP-Server“, „SAP-System“, „Dry-Run-Modus“,
  „OData-Service“, „`std_set`-Aufruf“.
- Überschriften im normalen Satzbau, nur Substantive groß.
- Gedankenstrich „–“ mit Leerzeichen, nicht „-“.

**Glossar.**

| Englisch | Deutsch |
| --- | --- |
| timesheet | das Timesheet, die Timesheets (so sagen es Beraterinnen und Berater; nie „Arbeitszeitblatt“); Komposita mit Bindestrich: „Timesheet-Eintrag“; die Tätigkeit: Zeiten erfassen, Zeiterfassung |
| Standard timesheet / Multiproject timesheet (the SAP apps) | Standard Timesheet / Multiproject Timesheet (Kachelnamen in SAP, nicht übersetzt: „die App Standard Timesheet“) |
| fill in a timesheet | das Timesheet ausfüllen |
| book (hours, a day) on X | (Stunden, einen Tag) auf X buchen |
| booking, entry | Buchung; entry (CATS) = Eintrag |
| jobcode | Jobcode (der Jobcode) |
| item (what time is booked on) | Kontierungsobjekt |
| attendance type / absence type | Anwesenheitsart / Abwesenheitsart |
| order (non-chargeable) | Auftrag (Innenauftrag) |
| sales order / sales order item | Kundenauftrag / Kundenauftragsposition |
| chargeable / non-chargeable | abrechenbar / nicht abrechenbar |
| favorite | Favorit |
| staffing plan | Staffing-Plan |
| holiday (absence) / public holiday | Urlaub / Feiertag |
| working day | Arbeitstag |
| target hours / missing hours | Sollstunden / fehlende Stunden |
| open / closed period | offene / abgeschlossene Periode |
| release / approve (CATS) | freigeben / genehmigen |
| counter (CATS) | Zähler |
| short text / long text | Kurztext / Langtext |
| dry run | Probelauf (bei Bedarf „Dry Run“ in Klammern beim ersten Vorkommen auf einer Seite) |
| preview | Vorschau |
| sign in / sign out | anmelden / abmelden; sign-in = Anmeldung |
| single sign-on (SSO) | Single Sign-On (SSO) |
| two-factor prompt | Abfrage des zweiten Faktors, Zwei-Faktor-Bestätigung |
| identity provider | Identitätsanbieter |
| AI assistant | KI-Assistent |
| MCP server / MCP tool / MCP client | MCP-Server / MCP-Tool / MCP-Client |
| setup / set up | Einrichtung / einrichten |
| settings | Einstellungen |
| environment variable | Umgebungsvariable |
| exit code | Exit-Code |
| troubleshooting | Fehlerbehebung |
| launchpad | Launchpad (Fiori) |
| release (software) | Release, Version |
| pull request | Pull Request |
| contributor | Mitwirkende |
| SAP client / personnel number / data-entry profile | Mandant (SAP-Mandant) / Personalnummer / Datenerfassungsprofil |
| company code | Buchungskreis |
| value help / worklist | Wertehilfe / Arbeitsvorrat |
| range (`a..b`, `--from`/`--to`) | Zeitraum |
| share (of a project) / grid / lock / lock service | Anteil / Raster / Sperre / Sperrservice |
| save (CATS) | speichern (nicht „sichern“) |
| CLI flag / binary | Option / Programm |
| silent renewal | Verlängerung im Hintergrund |
| number matching (Microsoft Authenticator) | Nummernabgleich |
| state machine | Zustandsautomat |
| read-only | schreibgeschützt |

## What stays in English, in both languages

The reader sees these on screen in English, so the docs quote them verbatim:

- SAP app tile, button and field labels (**Retrieve staffing**, `Att./Abs. type`), SAP code descriptions
  (`Holiday (full day)`) and status values (Approved, Planned);
- menu paths and settings of the assistants (**Settings → Extensions → Advanced settings**, **Cursor Settings**,
  **MCP: Open User Configuration**) and the field names of the `.mcpb` settings form (**Fiori launchpad URL** …);
- anything the CLI or the MCP tools print, including error messages quoted in prose or used as headings;
- the changelog section names release-please generates (Features, Bug Fixes …).

**Microsoft sign-in screens** follow the reader's own language: write the localized wording first and the English
in parentheses at its first mention on a page — « Rester connecté ? » (*Stay signed in?*) / *Oui*;
„Angemeldet bleiben?“ (*Stay signed in?*) / *Ja*. The other screens ("Verify your identity", "Use your password
instead", "Use another account") stay in English until someone confirms Microsoft's exact localized wording.
