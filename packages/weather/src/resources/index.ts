// MCP resource registry for the weather package. Each entry is backed by a
// .json file co-located in this folder, which keeps the schema authoritative
// and lets it be opened directly without round-tripping through TypeScript.

import currentWeatherSchema from "./schemas/current-weather.json" with { type: "json" };
import forecastSchema from "./schemas/forecast.json" with { type: "json" };
import weatherCodes from "./reference/weather-codes.json" with { type: "json" };
import units from "./reference/units.json" with { type: "json" };

export interface WeatherResource {
  uri: string;
  name: string;
  title: string;
  description: string;
  mimeType: string;
  read(): string;
}

export const weatherResources: WeatherResource[] = [
  {
    uri: "weather://schema/current-weather",
    name: "current-weather-schema",
    title: "Current weather response schema",
    description:
      "JSON Schema (draft-07) describing the object returned by the get_current_weather tool, with a description on every field.",
    mimeType: "application/schema+json",
    read: () => JSON.stringify(currentWeatherSchema, null, 2),
  },
  {
    uri: "weather://schema/forecast",
    name: "forecast-schema",
    title: "Forecast response schema",
    description:
      "JSON Schema (draft-07) describing the object returned by the get_weather_forecast tool, with a description on every field.",
    mimeType: "application/schema+json",
    read: () => JSON.stringify(forecastSchema, null, 2),
  },
  {
    uri: "weather://reference/weather-codes",
    name: "weather-codes",
    title: "WMO weather code reference",
    description:
      "Mapping from WMO weather interpretation code to human-readable condition. Use this to interpret raw codes from the upstream API.",
    mimeType: "application/json",
    read: () => JSON.stringify(weatherCodes, null, 2),
  },
  {
    uri: "weather://reference/units",
    name: "units",
    title: "Units reference",
    description:
      "Units used by every numeric and time field returned by the weather tools.",
    mimeType: "application/json",
    read: () => JSON.stringify(units, null, 2),
  },
];
