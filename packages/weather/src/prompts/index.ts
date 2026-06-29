/// <reference path="../markdown.d.ts" />
// MCP prompt registry for the weather package. Each prompt lives in its own
// .md file with YAML frontmatter for metadata; this module loads them, parses
// the frontmatter, and exposes a render() that substitutes {{arg}} placeholders.

import weatherSummary from "./weather-summary.md" with { type: "text" };
import outfitAdvice from "./outfit-advice.md" with { type: "text" };
import travelForecast from "./travel-forecast.md" with { type: "text" };

export interface PromptArg {
  name: string;
  description: string;
  required: boolean;
}

export interface PromptMessage {
  role: "user" | "assistant";
  text: string;
}

export interface WeatherPrompt {
  name: string;
  title: string;
  description: string;
  arguments: PromptArg[];
  /** Render the prompt body into a user message, substituting {{arg}} placeholders. */
  build(args: Record<string, string | undefined>): PromptMessage[];
}

interface PromptFrontmatter {
  name: string;
  title: string;
  description: string;
  arguments: PromptArg[];
}

function loadPrompt(source: string): WeatherPrompt {
  const { frontmatter, body } = splitFrontmatter(source);
  const meta = parseFrontmatter(frontmatter);
  return {
    name: meta.name,
    title: meta.title,
    description: meta.description,
    arguments: meta.arguments,
    build: (args) => [{ role: "user", text: render(body, args) }],
  };
}

function splitFrontmatter(source: string): {
  frontmatter: string;
  body: string;
} {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error("Prompt file is missing YAML frontmatter (--- ... ---).");
  }
  return { frontmatter: match[1]!, body: match[2]!.trim() };
}

// Minimal YAML parser for the fixed shape we use: scalar strings plus an
// `arguments` list whose items have name/description/required keys.
function parseFrontmatter(text: string): PromptFrontmatter {
  const lines = text.split(/\r?\n/);
  const scalars: Record<string, string> = {};
  const args: PromptArg[] = [];
  let mode: "top" | "args" = "top";
  let current: Partial<PromptArg> | null = null;

  const pushCurrent = () => {
    if (current) {
      if (!current.name) throw new Error("Argument missing `name`.");
      args.push({
        name: current.name,
        description: current.description ?? "",
        required: current.required ?? false,
      });
      current = null;
    }
  };

  for (const raw of lines) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    if (mode === "top") {
      if (/^arguments:\s*$/.test(raw)) {
        mode = "args";
        continue;
      }
      const m = raw.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
      if (!m) throw new Error(`Unrecognized frontmatter line: ${raw}`);
      scalars[m[1]!] = unquote(m[2]!.trim());
    } else {
      const listItem = raw.match(/^\s*-\s*([A-Za-z_][\w-]*):\s*(.*)$/);
      const subItem = raw.match(/^\s+([A-Za-z_][\w-]*):\s*(.*)$/);
      if (listItem) {
        pushCurrent();
        current = {};
        applyArgField(current, listItem[1]!, unquote(listItem[2]!.trim()));
      } else if (subItem && current) {
        applyArgField(current, subItem[1]!, unquote(subItem[2]!.trim()));
      } else {
        throw new Error(`Unrecognized arguments line: ${raw}`);
      }
    }
  }
  pushCurrent();

  for (const key of ["name", "title", "description"] as const) {
    if (!scalars[key]) throw new Error(`Frontmatter missing required key: ${key}`);
  }
  return {
    name: scalars.name!,
    title: scalars.title!,
    description: scalars.description!,
    arguments: args,
  };
}

function applyArgField(target: Partial<PromptArg>, key: string, value: string) {
  if (key === "name") target.name = value;
  else if (key === "description") target.description = value;
  else if (key === "required") target.required = value === "true";
  else throw new Error(`Unknown argument field: ${key}`);
}

function unquote(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function render(body: string, args: Record<string, string | undefined>): string {
  return body.replace(/\{\{\s*([A-Za-z_][\w-]*)\s*\}\}/g, (_, name: string) => {
    const v = args[name];
    return v == null || v === "" ? `<${name}>` : v;
  });
}

export const weatherPrompts: WeatherPrompt[] = [
  loadPrompt(weatherSummary),
  loadPrompt(outfitAdvice),
  loadPrompt(travelForecast),
];
