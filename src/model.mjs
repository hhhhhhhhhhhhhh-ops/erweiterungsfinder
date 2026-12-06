export const PLATFORMS = Object.freeze({
  all: "Alle Plattformen", chatgpt: "ChatGPT", work: "ChatGPT Work",
  codex: "Codex CLI", desktop: "Codex Desktop", vscode: "VS Code", cloud: "Codex Cloud"
});

export const ROUTES = Object.freeze({
  direct: "direkt installierbar", github: "über GitHub verfügbar",
  other: "anderer Installationsweg", unknown: "nicht verifiziert"
});

export const TYPES = Object.freeze({app:"App", plugin:"Plugin", skill:"Skill"});
export const EVIDENCE = Object.freeze({
  verified:"Funktion belegt", catalog:"Katalognachweis", metadata:"Metadaten"
});
export const DIRECTORY = "https://chatgpt.com/plugins";
export const SKILL_DOCS = "https://learn.chatgpt.com/docs/build-skills";
export const MCP_DOCS = "https://learn.chatgpt.com/docs/extend/mcp";
export const PLUGIN_DOCS = "https://learn.chatgpt.com/docs/plugins";

export function normalize(value) {
  return String(value ?? "").toLowerCase().replace(/ß/g, "ss").normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function asKey(value) {
  return normalize(value).replaceAll(" ", "-");
}

export function httpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
