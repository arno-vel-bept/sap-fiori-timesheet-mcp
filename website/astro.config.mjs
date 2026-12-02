// @ts-check
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLinksValidator from "starlight-links-validator";

// The site is published with GitHub Pages under the repository name, so it is served from a
// sub-path (`base`). Internal links in the content are therefore written base-absolute
// (`/sap-fiori-timesheet-mcp/...`), the same form Starlight emits for its own navigation, so
// they resolve correctly regardless of whether the current URL has a trailing slash. If the
// base changes, update it here and in the content links (see website/README.md).
const BASE = "/sap-fiori-timesheet-mcp";

/**
 * Sidebar entry for an assistant's setup page; the class shows its logo (see custom.css).
 * Product names are not translated; pass `translations` only for generic labels.
 */
const client = (slug, label, id, { badge, translations } = {}) => ({
  slug,
  label,
  translations,
  badge,
  attrs: { class: `client-link client-${id}` },
});

export default defineConfig({
  site: "https://arno-vel-bept.github.io",
  base: BASE,
  integrations: [
    starlight({
      title: "SAP Fiori Timesheet",
      description: "Fill in SAP Fiori timesheets by asking your AI assistant, or from the terminal.",
      // English stays at the root so existing URLs keep working; French and German live under
      // /fr/ and /de/ and mirror the English tree file for file (see website/README.md).
      defaultLocale: "root",
      locales: {
        root: { label: "English", lang: "en" },
        fr: { label: "Français", lang: "fr" },
        de: { label: "Deutsch", lang: "de" },
      },
      logo: { src: "./src/assets/logo.svg" },
      favicon: "/favicon.svg",
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp" }],
      editLink: { baseUrl: "https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/edit/main/website/" },
      customCss: ["./src/styles/custom.css"],
      // Internal links are base-absolute; forbid relative ones so the base is never dropped.
      // A translated page must link to pages of its own language (errorOnInconsistentLocale),
      // and every linked page must exist in that language rather than fall back to English.
      plugins: [
        starlightLinksValidator({ errorOnRelativeLinks: true, errorOnInconsistentLocale: true, errorOnFallbackPages: true }),
      ],
      sidebar: [
        {
          label: "Get started",
          translations: { fr: "Bien démarrer", de: "Erste Schritte" },
          items: [
            { slug: "start/what-it-does", label: "What it is", translations: { fr: "Présentation", de: "Was es ist" } },
            { slug: "start/first-timesheet-claude-desktop", label: "Your first timesheet", translations: { fr: "Votre première feuille de temps", de: "Ihr erstes Arbeitszeitblatt" } },
            { slug: "start/first-timesheet-cli", label: "Your first timesheet (terminal)", translations: { fr: "Votre première feuille de temps (terminal)", de: "Ihr erstes Arbeitszeitblatt (Terminal)" } },
          ],
        },
        {
          label: "Set up your assistant",
          translations: { fr: "Configurer votre assistant", de: "Assistenten einrichten" },
          items: [
            client("install/claude-desktop", "Claude Desktop", "claude-desktop", {
              badge: { text: { en: "Easiest", fr: "Le plus simple", de: "Am einfachsten" }, variant: "success" },
            }),
            client("install/claude-code", "Claude Code", "claude-code"),
            client("install/cursor", "Cursor", "cursor"),
            client("install/vscode", "VS Code", "vscode"),
            client("install/opencode", "OpenCode", "opencode"),
            client("install/cli", "Terminal (CLI)", "terminal", { translations: { fr: "Terminal (CLI)", de: "Terminal (CLI)" } }),
            { slug: "install/other-mcp-clients", label: "Other MCP clients", translations: { fr: "Autres clients MCP", de: "Andere MCP-Clients" } },
            { slug: "install/other-sap-systems", label: "Another SAP system", translations: { fr: "Autre système SAP", de: "Anderes SAP-System" } },
          ],
        },
        {
          label: "Everyday tasks",
          translations: { fr: "Tâches courantes", de: "Alltägliche Aufgaben" },
          items: [
            { slug: "how-to/sign-in", label: "Sign in and out", translations: { fr: "Connexion et déconnexion", de: "An- und abmelden" } },
            { slug: "how-to/see-missing-days", label: "See what's missing", translations: { fr: "Voir ce qui manque", de: "Sehen, was fehlt" } },
            { slug: "how-to/book-days", label: "Book, change, delete", translations: { fr: "Saisir, modifier, supprimer", de: "Buchen, ändern, löschen" } },
            { slug: "how-to/fill-open-period", label: "Fill the rest of the month", translations: { fr: "Compléter le reste du mois", de: "Den Rest des Monats füllen" } },
            { slug: "how-to/apply-staffing", label: "Book your staffing plan", translations: { fr: "Saisir votre plan de staffing", de: "Staffing-Plan buchen" } },
            { slug: "how-to/favorites", label: "Use favorites", translations: { fr: "Utiliser les favoris", de: "Favoriten verwenden" } },
            { slug: "how-to/check-jobcodes", label: "Check booked jobcodes", translations: { fr: "Vérifier les jobcodes saisis", de: "Gebuchte Jobcodes prüfen" } },
            { slug: "how-to/troubleshoot", label: "Troubleshooting", translations: { fr: "Dépannage", de: "Fehlerbehebung" } },
          ],
        },
        {
          label: "Several projects a day",
          translations: { fr: "Plusieurs projets par jour", de: "Mehrere Projekte pro Tag" },
          items: [
            { slug: "how-to/several-projects-per-day", label: "Split days across projects", translations: { fr: "Répartir les journées entre projets", de: "Tage auf Projekte aufteilen" } },
            { slug: "how-to/project-proportions", label: "See each project's share", translations: { fr: "Voir la part de chaque projet", de: "Anteil je Projekt ansehen" } },
            { slug: "how-to/balance-proportions", label: "Rebalance to a target split", translations: { fr: "Rééquilibrer selon une répartition cible", de: "Auf eine Zielaufteilung ausgleichen" } },
          ],
        },
        {
          label: "Reference",
          translations: { fr: "Référence", de: "Referenz" },
          collapsed: true,
          items: [
            { slug: "reference/cli", label: "CLI commands", translations: { fr: "Commandes CLI", de: "CLI-Befehle" } },
            { slug: "reference/mcp-tools", label: "MCP tools", translations: { fr: "Outils MCP", de: "MCP-Tools" } },
            { slug: "reference/configuration", label: "Settings and variables", translations: { fr: "Paramètres et variables", de: "Einstellungen und Variablen" } },
            { slug: "reference/jobcodes", label: "Jobcodes and codes", translations: { fr: "Jobcodes et codes", de: "Jobcodes und Codes" } },
            { slug: "reference/files-and-exit-codes", label: "Files and exit codes", translations: { fr: "Fichiers et codes de sortie", de: "Dateien und Exit-Codes" } },
          ],
        },
        {
          label: "How it works",
          translations: { fr: "Fonctionnement", de: "So funktioniert es" },
          collapsed: true,
          items: [
            { slug: "explanation/timesheet-concepts", label: "Timesheet concepts", translations: { fr: "Notions de feuille de temps", de: "Grundbegriffe des Arbeitszeitblatts" } },
            { slug: "explanation/how-authentication-works", label: "How sign-in works", translations: { fr: "Fonctionnement de la connexion", de: "So funktioniert die Anmeldung" } },
            { slug: "explanation/security", label: "Security", translations: { fr: "Sécurité", de: "Sicherheit" } },
            { slug: "explanation/supported-today", label: "What's supported", translations: { fr: "Ce qui est pris en charge", de: "Was unterstützt wird" } },
          ],
        },
        {
          label: "For contributors",
          translations: { fr: "Pour les contributeurs", de: "Für Mitwirkende" },
          collapsed: true,
          items: [
            { slug: "explanation/architecture", label: "Architecture", translations: { fr: "Architecture", de: "Architektur" } },
            { slug: "reference/sap-odata", label: "SAP OData services", translations: { fr: "Services OData SAP", de: "SAP-OData-Services" } },
            { slug: "reference/testing", label: "Testing", translations: { fr: "Tests", de: "Tests" } },
            { slug: "reference/releases", label: "Releases", translations: { fr: "Publication des versions", de: "Releases" } },
          ],
        },
      ],
    }),
  ],
});
