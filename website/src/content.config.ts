import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { docsLoader, i18nLoader } from "@astrojs/starlight/loaders";
import { docsSchema, i18nSchema } from "@astrojs/starlight/schema";

export const collections = {
  docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
  // UI strings of our own components, one file per language in src/content/i18n/ (en, fr, de).
  // Starlight's own UI strings (search, "Edit page", ...) are already translated upstream.
  i18n: defineCollection({
    loader: i18nLoader(),
    schema: i18nSchema({
      extend: z.object({
        "client.needs": z.string().optional(),
        "client.badge.easiest": z.string().optional(),
        "client.blurb.claude-desktop": z.string().optional(),
        "client.blurb.claude-code": z.string().optional(),
        "client.blurb.cursor": z.string().optional(),
        "client.blurb.vscode": z.string().optional(),
        "client.blurb.opencode": z.string().optional(),
        "client.blurb.terminal": z.string().optional(),
      }),
    }),
  }),
};
