export {
  weatherResources,
  type WeatherResource,
} from "./resources/index.ts";
export {
  weatherPrompts,
  type WeatherPrompt,
  type PromptArg,
  type PromptMessage,
} from "./prompts/index.ts";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

export interface GeocodedLocation {
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface CurrentWeather {
  location: GeocodedLocation;
  temperatureC: number;
  apparentTemperatureC: number;
  humidity: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  isDay: boolean;
  condition: string;
  observedAt: string;
}

export interface DailyForecast {
  date: string;
  condition: string;
  tempMaxC: number;
  tempMinC: number;
  precipitationMm: number;
  precipitationProbability: number;
  windSpeedMaxKmh: number;
  sunrise: string;
  sunset: string;
}

export interface ForecastResult {
  location: GeocodedLocation;
  days: DailyForecast[];
}

export class WeatherError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = "WeatherError";
  }
}

export async function geocode(query: string): Promise<GeocodedLocation> {
  const url = `${GEOCODING_URL}?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new WeatherError(`Geocoding failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
  const first = data.results?.[0];
  if (!first) {
    throw new WeatherError(`No location found for "${query}"`);
  }
  return {
    name: String(first.name),
    country: String(first.country ?? ""),
    admin1: first.admin1 ? String(first.admin1) : undefined,
    latitude: Number(first.latitude),
    longitude: Number(first.longitude),
    timezone: String(first.timezone ?? "UTC"),
  };
}

export async function getCurrentWeather(query: string): Promise<CurrentWeather> {
  const location = await geocode(query);
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: location.timezone,
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,wind_speed_10m,wind_direction_10m",
  });
  const res = await fetch(`${FORECAST_URL}?${params}`);
  if (!res.ok) {
    throw new WeatherError(`Weather fetch failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as { current?: Record<string, number | string> };
  const c = data.current;
  if (!c) throw new WeatherError("Weather response missing current data");
  return {
    location,
    temperatureC: Number(c.temperature_2m),
    apparentTemperatureC: Number(c.apparent_temperature),
    humidity: Number(c.relative_humidity_2m),
    windSpeedKmh: Number(c.wind_speed_10m),
    windDirectionDeg: Number(c.wind_direction_10m),
    isDay: Number(c.is_day) === 1,
    condition: describeWeatherCode(Number(c.weather_code)),
    observedAt: String(c.time),
  };
}

export async function getForecast(query: string, days = 5): Promise<ForecastResult> {
  const clamped = Math.max(1, Math.min(16, Math.floor(days)));
  const location = await geocode(query);
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: location.timezone,
    forecast_days: String(clamped),
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset",
  });
  const res = await fetch(`${FORECAST_URL}?${params}`);
  if (!res.ok) {
    throw new WeatherError(`Forecast fetch failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as { daily?: Record<string, Array<number | string>> };
  const d = data.daily;
  if (!d) throw new WeatherError("Forecast response missing daily data");
  const dates = d.time as string[];
  const result: DailyForecast[] = dates.map((date, i) => ({
    date,
    condition: describeWeatherCode(Number(d.weather_code[i])),
    tempMaxC: Number(d.temperature_2m_max[i]),
    tempMinC: Number(d.temperature_2m_min[i]),
    precipitationMm: Number(d.precipitation_sum[i]),
    precipitationProbability: Number(d.precipitation_probability_max[i]),
    windSpeedMaxKmh: Number(d.wind_speed_10m_max[i]),
    sunrise: String(d.sunrise[i]),
    sunset: String(d.sunset[i]),
  }));
  return { location, days: result };
}

// WMO weather interpretation codes — https://open-meteo.com/en/docs
export const WEATHER_CODES: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  56: "Light freezing drizzle",
  57: "Dense freezing drizzle",
  61: "Slight rain",
  63: "Moderate rain",
  65: "Heavy rain",
  66: "Light freezing rain",
  67: "Heavy freezing rain",
  71: "Slight snow fall",
  73: "Moderate snow fall",
  75: "Heavy snow fall",
  77: "Snow grains",
  80: "Slight rain showers",
  81: "Moderate rain showers",
  82: "Violent rain showers",
  85: "Slight snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with slight hail",
  99: "Thunderstorm with heavy hail",
};

export function describeWeatherCode(code: number): string {
  return WEATHER_CODES[code] ?? `Unknown (code ${code})`;
}
