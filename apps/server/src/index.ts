#!/usr/bin/env bun
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import {
  WeatherError,
  getCurrentWeather,
  getForecast,
  weatherPrompts,
  weatherResources,
} from "@demo-mcp/weather";

function log(event: string, details?: Record<string, unknown>) {
  const entry = { ts: new Date().toISOString(), event, ...details };
  process.stderr.write(JSON.stringify(entry) + "\n");
}

function errorResult(err: unknown) {
  const message =
    err instanceof WeatherError
      ? err.message
      : err instanceof Error
        ? err.message
        : String(err);
  return {
    isError: true,
    content: [{ type: "text" as const, text: `Error: ${message}` }],
  };
}

function createServer(): McpServer {
  const server = new McpServer({
    name: "demo-mcp-weather",
    version: "0.1.0",
  });

  server.registerTool(
    "get_current_weather",
    {
      title: "Get current weather",
      description:
        "Get the current weather conditions for a city or place name (e.g. 'San Francisco', 'Tokyo, Japan').",
      inputSchema: {
        location: z
          .string()
          .min(1)
          .describe("City or place name to look up (e.g. 'New York')."),
      },
    },
    async ({ location }) => {
      log("tool_call", { tool: "get_current_weather", location });
      try {
        const w = await getCurrentWeather(location);
        const lines = [
          `Weather for ${w.location.name}${w.location.admin1 ? ", " + w.location.admin1 : ""}, ${w.location.country}`,
          `Observed at: ${w.observedAt} (${w.location.timezone})`,
          `Condition: ${w.condition} (${w.isDay ? "day" : "night"})`,
          `Temperature: ${w.temperatureC}°C (feels like ${w.apparentTemperatureC}°C)`,
          `Humidity: ${w.humidity}%`,
          `Wind: ${w.windSpeedKmh} km/h @ ${w.windDirectionDeg}°`,
        ];
        return { content: [{ type: "text", text: lines.join("\n") }] };
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.registerTool(
    "get_weather_forecast",
    {
      title: "Get weather forecast",
      description:
        "Get a daily weather forecast for a city or place name. Default 5 days, max 16.",
      inputSchema: {
        location: z.string().min(1).describe("City or place name to look up."),
        days: z
          .number()
          .int()
          .min(1)
          .max(16)
          .optional()
          .describe("Number of forecast days (1–16). Defaults to 5."),
      },
    },
    async ({ location, days }) => {
      log("tool_call", { tool: "get_weather_forecast", location, days: days ?? 5 });
      try {
        const f = await getForecast(location, days ?? 5);
        const header = `Forecast for ${f.location.name}${f.location.admin1 ? ", " + f.location.admin1 : ""}, ${f.location.country} (${f.location.timezone})`;
        const rows = f.days.map(
          (d) =>
            `${d.date}: ${d.condition}, ${d.tempMinC}°C–${d.tempMaxC}°C, precip ${d.precipitationMm} mm (${d.precipitationProbability}%), wind ≤ ${d.windSpeedMaxKmh} km/h`,
        );
        return {
          content: [{ type: "text", text: [header, "", ...rows].join("\n") }],
        };
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  for (const r of weatherResources) {
    server.registerResource(
      r.name,
      r.uri,
      { title: r.title, description: r.description, mimeType: r.mimeType },
      async (uri) => {
        log("resource_read", { name: r.name, uri: uri.href });
        return {
          contents: [{ uri: uri.href, mimeType: r.mimeType, text: r.read() }],
        };
      },
    );
  }

  for (const p of weatherPrompts) {
    const argsSchema: Record<string, z.ZodTypeAny> = {};
    for (const a of p.arguments) {
      const base = z.string().describe(a.description);
      argsSchema[a.name] = a.required ? base : base.optional();
    }
    server.registerPrompt(
      p.name,
      { title: p.title, description: p.description, argsSchema },
      (args) => {
        log("prompt_request", { name: p.name, args });
        return {
          messages: p.build(args as Record<string, string | undefined>).map((m) => ({
            role: m.role,
            content: { type: "text", text: m.text },
          })),
        };
      },
    );
  }

  return server;
}

async function handleMcpRequest(req: Request): Promise<Response> {
  const server = createServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  const res = await transport.handleRequest(req);
  req.signal.addEventListener("abort", () => transport.close());
  return res;
}

const port = Number(process.env.PORT ?? 3333);
const host = process.env.HOST ?? "127.0.0.1";

Bun.serve({
  port,
  hostname: host,
  async fetch(req) {
    const url = new URL(req.url);
    log("http_request", { method: req.method, path: url.pathname });
    if (url.pathname === "/healthz") {
      return new Response("ok", { status: 200 });
    }
    if (url.pathname === "/mcp") {
      return handleMcpRequest(req);
    }
    return new Response("Not found", { status: 404 });
  },
});

log("server_listening", {
  name: "demo-mcp-weather",
  version: "0.1.0",
  url: `http://${host}:${port}/mcp`,
});
