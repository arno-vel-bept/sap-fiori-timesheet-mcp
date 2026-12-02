---
title: So funktioniert die Authentifizierung
description: Warum das Tool Ihr Passwort nie braucht, was „Verlängerung im Hintergrund“ bedeutet und wozu die beiden Dateien auf Ihrer Festplatte dienen.
---

Das SAP-Portal hat keine eigenen Passwörter. Es liegt hinter dem Identitätsanbieter des Unternehmens (bei BearingPoint: Microsoft Entra ID mit Zwei-Faktor-Authentifizierung) und nutzt SAML: Der Browser wird von SAP zum Identitätsanbieter weitergeleitet, Sie melden sich dort an, und der Identitätsanbieter schickt eine signierte Assertion zurück an SAP, das daraufhin eigene Sitzungscookies ausstellt. Jeder OData-Aufruf des Tools wird über diese SAP-Cookies authentifiziert.

Die spannende Frage ist nicht, wie man die Cookies einmal bekommt, sondern wie man sie immer wieder bekommt, ohne Sie alle paar Stunden zur Anmeldung aufzufordern.

## Zwei Cookies, zwei Lebensdauern

| Cookie | Liegt auf | Typische Lebensdauer | Aufgabe |
| --- | --- | --- | --- |
| SAP-Sitzung (`SAP_SESSIONID_<SID>_<client>`) | dem SAP-Host | Stunden | authentifiziert OData-Aufrufe |
| Sitzung beim Identitätsanbieter | dem Host des Identitätsanbieters | Tage bis Wochen, mit „Stay signed in?“ („Angemeldet bleiben?“) länger | erlaubt dem Identitätsanbieter, erneut eine SAML-Assertion auszustellen, **ohne ein Anmeldeformular anzuzeigen** |

Läuft die SAP-Sitzung ab, kann ein Browser, der noch ein gültiges Cookie des Identitätsanbieters besitzt, die ganze Kette von Weiterleitungen erneut durchlaufen und mit frischen Cookies wieder bei SAP landen – ohne Formular und ohne zweiten Faktor. Genau das macht Ihr normaler Browser, wenn Sie morgens das Portal öffnen. Das Tool tut exakt dasselbe, in einem eigenen Browser.

Aufbewahren sollte man also das Cookie des Identitätsanbieters, nicht das von SAP. Die SAP-Cookies sind ein Nebenprodukt, das sich jederzeit neu erzeugen lässt.

## Warum ein Browserprofil statt einer Cookie-Datei

Ein früherer Entwurf sammelte die Cookies in einer Datei und spielte sie in einen frischen Browser zurück. In der Praxis scheitert das: Der von Playwright exportierte Zustand enthält nur Cookies für Origins, die die Seite tatsächlich besucht hat, `HttpOnly` und die Bindung an einen einzelnen Host (host-only) gehen unterwegs kaputt, und manche Identitätsanbieter lehnen ein Cookie ab, das scheinbar von einem neuen Client kommt.

Stattdessen hält das Tool ein vollständiges, eigenes Chromium-**Profil** auf der Festplatte (`~/.config/xflow-timesheet/profile`, Modus 0700) und öffnet es mit dem persistenten Kontext von Playwright. Der Cookie-Speicher, einschließlich des Cookies des Identitätsanbieters, bleibt so von selbst über mehrere Läufe hinweg erhalten. Das Tool verwaltet keine Cookies mehr, sondern ein Browserprofil – genau wie die Single-Sign-On-Tools, die „sofort“ anmelden.

Das Profil gehört ausschließlich diesem Tool. Es ist nie Ihr alltägliches Chrome-Profil; das Tool kann Ihre anderen Sitzungen also nicht berühren und diese das Tool ebenso wenig.

## Was bei jedem Befehl passiert

Jeder CLI-Befehl und jedes MCP-Tool durchläuft dieselben vier Schritte und hält beim ersten an, der funktioniert:

1. **Aus dem Cache.** Die Cookies aus `session.json` werden an den OData-Service des Standard-Arbeitszeitblatts geschickt. Antwortet SAP mit Daten, ist der Vorgang abgeschlossen. Einer erfolgreichen Prüfung wird eine Minute lang vertraut, bevor sie wiederholt wird.
2. **Im Hintergrund.** Das Profil wird headless geöffnet und ruft das Launchpad auf. Erkennt der Identitätsanbieter sein Cookie noch, schickt er automatisch eine frische Assertion, und die Seite landet innerhalb von etwa zwanzig Sekunden bei SAP. Die neuen SAP-Cookies werden nach `session.json` exportiert, fertig. Auf dem Bildschirm erscheint nichts. Taucht stattdessen ein Anmeldeformular auf, gibt dieser Schritt sofort auf.
3. **Mit Zugangsdaten** (nur wenn Sie diesen Modus gewählt haben). Das Formular wird mit E-Mail-Adresse und Passwort aus der Umgebung ausgefüllt, und Sie werden live nach dem zweiten Faktor gefragt.
4. **Interaktiv.** Dasselbe Profil wird mit sichtbarem Fenster auf der Launchpad-URL geöffnet. Sie melden sich auf der echten Seite des Identitätsanbieters an; das Tool tippt nichts ein. Sobald die Seite SAP erreicht, werden die Cookies exportiert und das Fenster schließt sich. Nur der CLI-Befehl `sso` und das MCP-Tool `sso_login` dürfen diesen Schritt auslösen; ein gewöhnlicher Datenbefehl schlägt stattdessen mit Exit-Code 3 fehl, damit mitten in einem Skript nichts aufpoppt.

Schritt 4 ist der einzige, den Sie je zu sehen bekommen, und er kommt etwa einmal pro Sitzung beim Identitätsanbieter vor, außerdem jedes Mal, wenn Sie Ihr Passwort ändern.

## Zwei wichtige Details

**Ob eine Sitzung lebt, wird auf der OData-Ebene gemessen.** Der SAP-Endpunkt `/sap/bc/ui2/start_up` akzeptiert eine Sitzung, die die OData-Services noch ablehnen, weil er allein anhand des SSO-Tickets authentifiziert. Das Tool prüft deshalb die Stamm-URL des Arbeitszeitblatt-Service und exportiert die Cookies nach einer frischen Anmeldung mehrmals erneut, bis sie einen echten Datenaufruf authentifizieren. So wird eine nur halb ausgestellte Sitzung nie als „angemeldet“ gespeichert.

**„Stay signed in?“ wird mit *Ja* beantwortet.** Das Kontrollkästchen wird über seine Element-ID erkannt, die sich mit der Sprache der Seite nicht ändert, und erst das Anhaken verlängert das Cookie des Identitätsanbieters von einem Tag auf Wochen.

## Was das für Sie bedeutet

- Sie melden sich einmal in einem Fenster an. Danach arbeitet das Tool wochenlang, ohne etwas anzuzeigen.
- Ihr Passwort geben Sie nur auf der Seite des Identitätsanbieters selbst ein, in einem Browserfenster auf Ihrem Bildschirm. Es läuft nie durch das Tool, den Assistenten oder eine Konfigurationsdatei (es sei denn, Sie entscheiden sich ausdrücklich für den Modus mit Zugangsdaten).
- Zwei Dinge auf Ihrer Festplatte sind sensibel: die SAP-Sitzungsdatei und das Browserprofil. Beide sind so viel wert wie ein angemeldeter Browser. Unter [Sicherheit](/sap-fiori-timesheet-mcp/de/explanation/security/) sind die Folgen im Einzelnen beschrieben.
- Das Profil kann immer nur ein Prozess gleichzeitig nutzen. Zwei Hosts, die das Tool parallel ausführen, brauchen zwei Profile.
