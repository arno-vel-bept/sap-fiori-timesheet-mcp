---
title: Was heute unterstützt wird
description: Die Umgebung, für die das Tool gebaut wurde, was allgemein gilt, was BearingPoint-spezifisch ist und was sich für einen anderen Identitätsanbieter ändern müsste.
---

Das Tool wurde für das „xflow“-Portal von BearingPoint gebaut und dort geprüft. Diese Seite trennt das, was für die Timesheet-Apps von SAP Fiori allgemein gilt, von dem, was nur für diese Installation gilt, damit alle, die das Tool auf ein anderes System bringen, wissen, was sie erwartet.

## Die Umgebung, für die es gebaut wurde

| Aspekt | Bei BearingPoint |
| --- | --- |
| SAP-System | `https://xflow.bearingpoint.com`, Mandant `006`, Fiori-Launchpad `…/fiori/shells/abap/FioriLaunchpad.html#Shell-home` |
| Apps | Standard Timesheet (`ZHCM_TIMESHEET_MAN_SRV`) und Multiproject Timesheet (`ZHCM_TIMESHEET_MAN_V2_SRV_01` + `ZB_LOCK_SRV`) |
| Datenerfassungsprofil | `MA-FACHL` (Frankreich, Buchungskreis 0810): Einträge werden beim Speichern sofort genehmigt, daher bewirkt die Option `--no-release` nichts Sichtbares |
| Identitätsanbieter | Microsoft Entra ID mit Zwei-Faktor-Authentifizierung (Code aus der Authenticator-App, SMS-Code oder Nummernabgleich); „Angemeldet bleiben?“ (*Stay signed in?*) wird angeboten |
| Codes | `0077` Administration, `0010` Urlaub, `0800` abrechenbare Stunden, `0081` Stunden auf nicht abrechenbare Aufträge, `F035` RTT |
| Client-Plattformen | macOS und Windows für das Claude-Desktop-Bundle; macOS, Windows und Linux für die CLI und das npm-Paket (die CI führt die Testsuite auf allen dreien aus) |

## Was allgemein gilt

- **Die SAP-Seite.** Alles wird über die Launchpad-URL (`XFLOW_LAUNCHPAD_URL`), den SAP-Mandanten und die Sprache gesteuert. Jedes System, auf dem dieselben beiden kundeneigenen Apps mit denselben OData-Services und Entitätsmengen laufen, funktioniert. Die Feldcodes (`AWART`, `RAUFNR`, `RKDAUF`, `RKDPOS`) sind Standard-CATS; die *Werte* der Codes werden aus dem System abgefragt, nie fest im Code hinterlegt. Die Beispiele auf diesen Seiten verwenden die Werte von BearingPoint, und die eingebauten Anweisungen des MCP-Servers nennen sie dem Assistenten als Hinweise, was auf anderen Systemen nicht schadet.
- **Die interaktive Anmeldung.** `sso` / `sso_login` öffnet ein Fenster auf der Launchpad-URL und wartet, bis die Seite auf dem SAP-Host ankommt, ohne dass ein Anmeldeformular zu sehen ist. Die Anmeldung selbst übernehmen Sie. Das funktioniert mit **jedem** Identitätsanbieter, jedem zweiten Faktor und in jeder Sprache.
- **Verlängerung im Hintergrund.** Auch der Headless-Durchlauf kennt den Identitätsanbieter nicht: Er ruft das Launchpad auf und wartet auf SAP. Er gibt früh auf, sobald er ein ihm bekanntes Anmeldeformular sieht (Elemente von Entra ID oder ADFS); bei einem unbekannten Anbieter, der ein Formular anzeigt, wartet er einfach die vollen zwanzig Sekunden, bevor er auf den interaktiven Schritt zurückfällt. In diesem einen Fall langsamer, aber korrekt.
- **Die Sitzungsverwaltung** (Prüfung, Export, Erkennung des Ablaufs am Ergebnis statt am Ablaufdatum der Cookies, das Hin und Her um das CSRF-Token, Wiederholung von Lesezugriffen) ist SAP-generisch.

## Was Entra-ID-spezifisch ist

Die **Anmeldung mit Zugangsdaten** (`login`, `login_start`) ist ein Zustandsautomat, der auf die Anmeldeseiten von Microsoft zugeschnitten ist. Er erkennt anhand der Element-ID:

- die Felder für E-Mail-Adresse und Passwort und die primäre Schaltfläche (`loginfmt`, `passwd`, `idSIButton9`);
- die Codeeingabe (`otc`) samt Fehlertext sowie den Nummernabgleich (`idRichContext_DisplaySign`);
- die Methodenauswahl „Verify your identity“ mit ihren Kacheln (bevorzugt Code, sonst die Push-Benachrichtigung des Authenticators);
- Tenants, die zuerst die passwortlose Anmeldung anbieten („Use your password instead“), die Kachel „Use another account“ und die Weiterleitung zum Nachregistrieren bei „more information required“;
- föderierte Formulare im ADFS-Stil (`passwordInput`, `submitButton`, `errorText`), womit auch Tenants abgedeckt sind, die Entra ID an ein lokales ADFS föderieren;
- „Angemeldet bleiben?“ anhand der ID seines Kontrollkästchens, die sprachunabhängig ist (geprüft mit einem französischen Tenant).

Alles andere wird nach drei Sekunden als unbekannte Seite gemeldet und kann mit `--debug-dir` gespeichert werden.

## Anbindung an einen anderen Identitätsanbieter

Was sich ändern müsste, hängt davon ab, welchen Weg Sie brauchen.

| Sie brauchen | Aufwand |
| --- | --- |
| Nur interaktive Anmeldung und Verlängerung im Hintergrund (die meisten Teams) | **Keinen.** Setzen Sie die Launchpad-URL. Melden Sie sich einmal im Fenster an. Die Verlängerung funktioniert, solange der Identitätsanbieter ein Sitzungscookie im Browser hält, was jeder SAML-Anbieter tut. |
| Schnelleren Wechsel zum interaktiven Schritt, wenn der Anbieter ein Formular zeigt | Ergänzen Sie die Selektoren des Anmeldeformulars dieses Anbieters in der Liste, die der Hintergrundschritt als „ein Formular wird angezeigt“ wertet (die Liste `LOGIN_UI` in `src/auth/sso-login.ts`), damit er nach einer Sekunde statt nach zwanzig aufgibt. |
| Anmeldung mit Zugangsdaten bei Okta, Ping, Keycloak, der SAP-eigenen Anmeldeseite, … | Ergänzen Sie die Schritte dieses Anbieters im Zustandsautomaten in `src/auth/sso-login.ts` (Selektoren für Felder, Schaltflächen, Fehler und die Seiten für den zweiten Faktor) sowie eine Nachbildung seiner Seiten in `test/fixtures/fake-idp.ts`, damit die Testsuite den Ablauf abdeckt. Pro Anbieter sind das ein paar Dutzend Zeilen. |
| Kerberos / integrierte Windows-Authentifizierung (ADFS auf domänengebundenen Rechnern) | Ein ganz anderer Mechanismus: einen `Negotiate`-Header aus dem Kerberos-Ticket des Rechners senden, statt einen Browser zu steuern. Nicht umgesetzt; in `specs/mcp-sso-design.md` als künftige Arbeit skizziert. Er könnte neben dem Browserablauf bestehen und zuerst versucht werden. |
| Einfache SAP-Anmeldung ganz ohne Identitätsanbieter (Basic Authentication) | Nicht unterstützt. Der HTTP-Client authentifiziert sich ausschließlich mit Cookies. Ein Basic-Auth-Modus in `src/sap/client.ts` samt passender CLI-Option wäre eine kleine, in sich geschlossene Änderung. |
| Einen Anbieter, der Headless-Chromium blockiert | Setzen Sie `XFLOW_BROWSER_CHANNEL=chrome`, um das installierte Google Chrome zu verwenden; das Tool nutzt bereits den neuen Headless-Modus von Chromium, der sich wie ein Browser mit sichtbarem Fenster verhält. |

## Bekannte Einschränkungen

- Ein Browserprofil kann immer nur in einem Prozess gleichzeitig geöffnet sein. Zwei Hosts, die das Tool gleichzeitig ausführen, brauchen unterschiedliche Werte für `XFLOW_PROFILE_DIR`.
- Die Sperre von Multiproject Timesheet wird respektiert, nicht umgangen: Hält die App oder eine andere Instanz sie, werden Schreibvorgänge abgelehnt.
- Die Suche in der Wertehilfe unterscheidet beim Text zwischen Groß- und Kleinschreibung, weil der SAP-Service das tut.
- Bei der ersten Anmeldung wird ein Browser heruntergeladen (etwa 150 MB). In Claude Desktop kann das länger dauern als ein einzelner Tool-Aufruf; der zweite Versuch gelingt.
- Funktionen der Zeiterfassung, die die beiden Apps nicht bereitstellen (Genehmigungs-Workflows, zusätzliche Felder anderer CATS-Profile wie Land und Bundesland), sind nicht abgedeckt.
