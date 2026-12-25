"use client";

import { useEffect, useState } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Clock3,
  LocateFixed,
  MapPin,
  Sun
} from "lucide-react";

type Weather = {
  temperature: number;
  apparentTemperature: number;
  code: number;
  isDay: boolean;
  timezone: string;
};

function cityFromTimezone(timezone: string) {
  const city = timezone.split("/").at(-1)?.replaceAll("_", " ");
  return city && !city.startsWith("GMT") ? city : "Local time";
}

function weatherDetails(code: number, isDay: boolean) {
  if (code === 0) return { label: "Clear sky", Icon: isDay ? Sun : Cloud };
  if ([1, 2].includes(code)) return { label: "Partly cloudy", Icon: CloudSun };
  if (code === 3) return { label: "Overcast", Icon: Cloud };
  if ([45, 48].includes(code)) return { label: "Foggy", Icon: CloudFog };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: "Drizzle", Icon: CloudDrizzle };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: "Rain", Icon: CloudRain };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: "Snow", Icon: CloudSnow };
  if ([95, 96, 99].includes(code)) return { label: "Thunderstorm", Icon: CloudLightning };
  return { label: "Current conditions", Icon: Cloud };
}

export function LocalWeatherCard({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);
  const [city, setCity] = useState("Your local area");
  const [timezone, setTimezone] = useState("UTC");
  const [weather, setWeather] = useState<Weather | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setTimezone(localTimezone);
    setCity(cityFromTimezone(localTimezone));
    setNow(new Date());
    const interval = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  function loadWeather() {
    if (!navigator.geolocation) {
      setError("Location access is not available in this browser.");
      return;
    }

    setError("");
    setLoading(true);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const weatherResponse = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}&current=temperature_2m,apparent_temperature,is_day,weather_code&timezone=auto`);
        if (!weatherResponse.ok) throw new Error("Weather service is temporarily unavailable.");
        const weatherData = await weatherResponse.json();
        const current = weatherData.current;
        if (!current || typeof current.temperature_2m !== "number" || typeof current.weather_code !== "number") {
          throw new Error("Weather data was unavailable for this location.");
        }

        const resolvedTimezone = weatherData.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
        setTimezone(resolvedTimezone);
        let resolvedCity = cityFromTimezone(resolvedTimezone);
        let cityLookupFailed = false;
        try {
          const locationResponse = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${coords.latitude}&longitude=${coords.longitude}&localityLanguage=en`);
          if (!locationResponse.ok) throw new Error("City lookup failed.");
          const locationData = await locationResponse.json();
          resolvedCity = locationData.city || locationData.locality || resolvedCity;
        } catch {
          cityLookupFailed = true;
        }
        setCity(resolvedCity);
        setWeather({
          temperature: current.temperature_2m,
          apparentTemperature: current.apparent_temperature,
          code: current.weather_code,
          isDay: current.is_day === 1,
          timezone: resolvedTimezone
        });
        if (cityLookupFailed) setError("Weather loaded; using your timezone to identify the city.");
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Could not load local weather.");
      } finally {
        setLoading(false);
      }
    }, reason => {
      setLoading(false);
      setError(reason.code === reason.PERMISSION_DENIED
        ? "Allow location access in your browser to see local weather."
        : "Your location could not be determined. Please try again.");
    }, { enableHighAccuracy: false, maximumAge: 15 * 60 * 1000, timeout: 10_000 });
  }

  const weatherInfo = weather ? weatherDetails(weather.code, weather.isDay) : null;
  const WeatherIcon = weatherInfo?.Icon ?? (now && now.getHours() >= 6 && now.getHours() < 18 ? Sun : CloudSun);
  const time = now
    ? new Intl.DateTimeFormat("en", { timeZone: timezone, hour: "numeric", minute: "2-digit" }).format(now)
    : "--:--";
  const date = now
    ? new Intl.DateTimeFormat("en", { timeZone: timezone, weekday: "long", month: "long", day: "numeric" }).format(now)
    : "Your local time";

  if (compact) {
    return (
      <section aria-label="Local time and weather" className="min-w-0 max-w-[360px] flex-1 rounded-2xl border border-white/10 bg-[#111522] px-4 py-3.5 shadow-lg shadow-black/10 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 truncate text-xs font-medium text-slate-400">
              <MapPin size={13} className="shrink-0 text-violet-300" /> {city}
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <Clock3 size={14} className="text-slate-500" />
              <span className="text-xl font-semibold tabular-nums tracking-tight">{time}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5 border-l border-white/10 pl-3">
            <WeatherIcon size={23} className="text-violet-200" strokeWidth={1.6} />
            {weather ? (
              <div>
                <div className="text-lg font-semibold leading-5">{Math.round(weather.temperature)}°</div>
                <div className="max-w-24 truncate text-[10px] text-slate-500">{weatherInfo?.label}</div>
              </div>
            ) : (
              <button onClick={loadWeather} disabled={loading} title="Use your location to load the weather" className="max-w-24 text-left text-[11px] leading-4 text-violet-200 hover:text-white disabled:opacity-60">
                {loading ? "Loading…" : "Enable weather"}
              </button>
            )}
          </div>
        </div>
        {error && <p role="status" className="mt-1.5 text-[10px] leading-4 text-amber-200">{error}</p>}
      </section>
    );
  }

  return (
    <section aria-label="Local time and weather" className="relative mb-8 overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#161b2a_0%,#111522_48%,#151b26_100%)] p-5 shadow-[0_20px_70px_-45px_rgba(124,92,255,0.5)] sm:p-7">
      <div aria-hidden className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />
      <div className="relative flex flex-col justify-between gap-7 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[.18em] text-slate-400">
            <MapPin size={14} className="text-violet-300" /> Your local snapshot
          </div>
          <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">{city}</h2>
          <p className="mt-1 text-sm text-slate-400">{date} <span className="text-slate-600">·</span> {timezone.replaceAll("_", " ")}</p>
          <div className="mt-5 flex items-baseline gap-2">
            <span className="text-5xl font-light tracking-tight text-white sm:text-6xl">{time}</span>
            <span className="text-xs text-slate-500">local time</span>
          </div>
        </div>

        <div className="flex min-h-32 items-center gap-5 rounded-2xl border border-white/[.07] bg-black/15 px-5 py-4 md:min-w-64">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-400/10 text-violet-200">
            <WeatherIcon size={28} strokeWidth={1.5} />
          </div>
          {weather ? (
            <div>
              <div className="text-4xl font-semibold tracking-tight">{Math.round(weather.temperature)}°</div>
              <div className="mt-1 text-sm text-slate-300">{weatherInfo?.label}</div>
              <div className="mt-1 text-xs text-slate-500">Feels like {Math.round(weather.apparentTemperature)}°</div>
            </div>
          ) : (
            <div>
              <div className="font-medium">Local weather</div>
              <p className="mt-1 max-w-48 text-xs leading-5 text-slate-400">Use your location to see current conditions.</p>
              <button onClick={loadWeather} disabled={loading} className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-violet-200 hover:text-white disabled:opacity-60">
                <LocateFixed size={13} /> {loading ? "Finding your weather…" : "Enable local weather"}
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
        <span>{weather ? "Weather by Open-Meteo · City lookup by BigDataCloud" : "Your location is shared only after you enable weather."}</span>
        {error && <span role="status" className="text-amber-200">{error}</span>}
        {weather && <button onClick={loadWeather} disabled={loading} className="text-violet-200 hover:text-white disabled:opacity-60">{loading ? "Updating…" : "Refresh weather"}</button>}
      </div>
    </section>
  );
}
