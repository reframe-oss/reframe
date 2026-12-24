import chinese from "./locales/zh-CN.json";
import privacy from "./locales/privacy.zh-CN.json";

export type Language = "en" | "zh-CN";
export const LANGUAGE_STORAGE_KEY = "reframe_language";
const messages: Record<string, string> = { ...chinese, ...privacy };
const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lookup = (key: string) => Object.hasOwn(messages, key) ? messages[key] : undefined;
// Only enum-like display values are translated inside a formatted message.
// User-provided names and paths in other placeholders are always preserved.
const localizedParameters = new Set([
  "{{0}} quality", "{{0}} quality, CRF value {{1}}", "{{0}}x speed, {{1}}",
  "Reset {{0}}", "Crop {{0}} in percent", "Onboarding step {{0}} of {{1}}: {{2}}",
]);
const templates = Object.entries(messages)
  .filter(([key]) => key.includes("{{"))
  .map(([key, translation]) => ({
    key,
    pattern: new RegExp(`^${key.split(/\{\{\d+\}\}/).map(escapeRegex).join("(.*?)")}$`, "u"),
    translation,
  }));

export function translateText(text: string, language: Language): string {
  if (language === "en" || !text.trim()) return text;
  const key = normalize(text);
  let translated = lookup(key);
  if (!translated) {
    for (const { key: template, pattern, translation } of templates) {
      const match = pattern.exec(key);
      if (!match) continue;
      if (/^(Export )?\{\{0\}\} video\{\{1\}\}$/.test(template)
        && (!/^\d+$/.test(match[1] ?? "") || !/^(s)?$/.test(match[2] ?? ""))) continue;
      if (/^\{\{0\}\} (clips|layers?)$/.test(template) && !/^\d+$/.test(match[1] ?? "")) continue;
      if (template.startsWith("{{0}} quality") && !["High", "Balanced", "Small file"].includes(match[1] ?? "")) continue;
      translated = translation.replace(/\{\{(\d+)\}\}/g, (_, index: string) => {
        const value = match[Number(index) + 1] ?? "";
        return localizedParameters.has(template) ? lookup(value) ?? value : value;
      });
      break;
    }
  }
  if (!translated) return text;
  return `${text.match(/^\s*/)?.[0] ?? ""}${translated}${text.match(/\s*$/)?.[0] ?? ""}`;
}

/** Translate display strings only; leave numbers, elements and editor data intact. */
export function translate<T>(value: T, language: Language): T {
  return (typeof value === "string" ? translateText(value, language) : value) as T;
}
