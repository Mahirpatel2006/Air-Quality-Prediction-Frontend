"use client";

import { useState, useRef, useEffect } from "react";
import ForecastCard from "@/components/ForecastCard";
import ForecastChart from "@/components/ForecastChart";

// ─── City Data ─────────────────────────────────────────────────────────────

interface City {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  emoji: string;
}

const CITIES: City[] = [
  { name: "Delhi", country: "India", latitude: 28.6139, longitude: 77.2090, emoji: "🇮🇳" },
  { name: "Mumbai", country: "India", latitude: 19.0760, longitude: 72.8777, emoji: "🇮🇳" },
  { name: "Kolkata", country: "India", latitude: 22.5726, longitude: 88.3639, emoji: "🇮🇳" },
  { name: "Chennai", country: "India", latitude: 13.0827, longitude: 80.2707, emoji: "🇮🇳" },
  { name: "Bangalore", country: "India", latitude: 12.9716, longitude: 77.5946, emoji: "🇮🇳" },
  { name: "Hyderabad", country: "India", latitude: 17.3850, longitude: 78.4867, emoji: "🇮🇳" },
  { name: "Ahmedabad", country: "India", latitude: 23.0225, longitude: 72.5714, emoji: "🇮🇳" },
  { name: "Pune", country: "India", latitude: 18.5204, longitude: 73.8567, emoji: "🇮🇳" },
  { name: "Jaipur", country: "India", latitude: 26.9124, longitude: 75.7873, emoji: "🇮🇳" },
  { name: "Lucknow", country: "India", latitude: 26.8467, longitude: 80.9462, emoji: "🇮🇳" },
  { name: "Kanpur", country: "India", latitude: 26.4499, longitude: 80.3319, emoji: "🇮🇳" },
  { name: "New York", country: "USA", latitude: 40.7128, longitude: -74.0060, emoji: "🇺🇸" },
  { name: "Los Angeles", country: "USA", latitude: 34.0522, longitude: -118.2437, emoji: "🇺🇸" },
  { name: "London", country: "UK", latitude: 51.5074, longitude: -0.1278, emoji: "🇬🇧" },
  { name: "Beijing", country: "China", latitude: 39.9042, longitude: 116.4074, emoji: "🇨🇳" },
  { name: "Shanghai", country: "China", latitude: 31.2304, longitude: 121.4737, emoji: "🇨🇳" },
  { name: "Tokyo", country: "Japan", latitude: 35.6762, longitude: 139.6503, emoji: "🇯🇵" },
  { name: "Dubai", country: "UAE", latitude: 25.2048, longitude: 55.2708, emoji: "🇦🇪" },
  { name: "Paris", country: "France", latitude: 48.8566, longitude: 2.3522, emoji: "🇫🇷" },
  { name: "Berlin", country: "Germany", latitude: 52.5200, longitude: 13.4050, emoji: "🇩🇪" },
];

// ─── AQI Helpers ───────────────────────────────────────────────────────────

function getAqiLabel(aqi: number) {
  if (aqi <= 50) return { label: "Good", color: "#22c55e", bg: "rgba(34,197,94,0.12)" };
  if (aqi <= 100) return { label: "Moderate", color: "#eab308", bg: "rgba(234,179,8,0.12)" };
  if (aqi <= 150) return { label: "Unhealthy (Sensitive)", color: "#f97316", bg: "rgba(249,115,22,0.12)" };
  if (aqi <= 200) return { label: "Unhealthy", color: "#ef4444", bg: "rgba(239,68,68,0.12)" };
  if (aqi <= 300) return { label: "Very Unhealthy", color: "#a855f7", bg: "rgba(168,85,247,0.12)" };
  return { label: "Hazardous", color: "#7f1d1d", bg: "rgba(127,29,29,0.2)" };
}

// ─── Types ─────────────────────────────────────────────────────────────────

interface Pollutants {
  "PM2.5": number;
  PM10: number;
  CO: number;
  NO2: number;
  SO2: number;
  O3: number;
  NH3: number;
}

// ─── Component ─────────────────────────────────────────────────────────────

export default function Home() {
  const [query, setQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState<City | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forecast, setForecast] = useState<number[] | null>(null);
  const [currentAqi, setCurrentAqi] = useState<number | null>(null);
  const [pollutants, setPollutants] = useState<Pollutants | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filtered = query.trim().length > 0
    ? CITIES.filter(c =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.country.toLowerCase().includes(query.toLowerCase())
    )
    : CITIES;

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current && !inputRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selectCity = (city: City) => {
    setSelectedCity(city);
    setQuery(city.name);
    setShowDropdown(false);
    setForecast(null);
    setCurrentAqi(null);
    setPollutants(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCity) {
      setError("Please select a city from the dropdown.");
      return;
    }

    setError(null);
    setForecast(null);
    setCurrentAqi(null);
    setPollutants(null);
    setLoading(true);

    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: selectedCity.latitude,
          longitude: selectedCity.longitude,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Prediction failed. Please try again.");
      }

      const values: number[] = Array.isArray(data.forecast) ? data.forecast : [];
      if (values.length === 0) throw new Error("Unexpected response from server.");

      setForecast(values.slice(0, 3));
      setCurrentAqi(data.currentAqi ?? null);
      setPollutants(data.pollutants ?? null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const aqiInfo = currentAqi !== null ? getAqiLabel(currentAqi) : null;

  return (
    <main className="relative min-h-screen overflow-x-hidden pb-20">
      {/* Animated background blobs */}
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div className="blob blob-3" />

      <div className="relative z-10 mx-auto max-w-3xl px-4 pt-16 sm:px-6">
        {/* ── Hero ── */}
        <div className="mb-12 text-center animate-fade-in-up">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-indigo-300">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" />
            Live Data · ML-Powered Forecasting
          </div>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl md:text-6xl">
            <span className="bg-gradient-to-r from-indigo-400 via-sky-400 to-emerald-400 bg-clip-text text-transparent">
              AI-Powered AQI
            </span>
            <br />
            <span className="text-white">3-Day Forecast</span>
          </h1>
          <p className="mt-4 text-base text-white/50 sm:text-lg">
            Select a city — real-time air quality data fetches automatically
          </p>
        </div>

        {/* ── Search Form ── */}
        <form
          onSubmit={handleSubmit}
          className="glass rounded-3xl p-6 shadow-2xl sm:p-8 animate-fade-in-up delay-100"
        >
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-white/40">
            Choose a City
          </h2>

          {/* City search input */}
          <div className="relative">
            <div className="relative flex items-center">
              <span className="absolute left-4 text-lg pointer-events-none">🔍</span>
              <input
                ref={inputRef}
                id="city-search"
                type="text"
                placeholder="Search city (e.g. Delhi, Mumbai, London...)"
                className="input-field w-full pl-11 pr-4"
                value={query}
                onChange={e => {
                  setQuery(e.target.value);
                  setSelectedCity(null);
                  setShowDropdown(true);
                }}
                onFocus={() => setShowDropdown(true)}
                autoComplete="off"
              />
              {selectedCity && (
                <span className="absolute right-4 text-emerald-400 text-sm font-medium">✓ Selected</span>
              )}
            </div>

            {/* Dropdown */}
            {showDropdown && filtered.length > 0 && (
              <div
                ref={dropdownRef}
                className="absolute z-50 mt-2 w-full rounded-xl border border-white/10 bg-[#0f1117] shadow-2xl overflow-hidden"
                style={{ maxHeight: "280px", overflowY: "auto" }}
              >
                {filtered.slice(0, 12).map(city => (
                  <button
                    key={`${city.name}-${city.country}`}
                    type="button"
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-white/8 transition-colors"
                    onClick={() => selectCity(city)}
                  >
                    <span className="text-xl">{city.emoji}</span>
                    <span className="flex flex-col">
                      <span className="text-sm font-semibold text-white">{city.name}</span>
                      <span className="text-xs text-white/40">{city.country}</span>
                    </span>
                    <span className="ml-auto text-xs text-white/25 font-mono">
                      {city.latitude.toFixed(2)}, {city.longitude.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selected city pill */}
          {selectedCity && (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-4 py-2.5">
              <span className="text-xl">{selectedCity.emoji}</span>
              <div>
                <p className="text-sm font-semibold text-white">{selectedCity.name}, {selectedCity.country}</p>
                <p className="text-xs text-indigo-300/60">
                  {selectedCity.latitude.toFixed(4)}° N, {selectedCity.longitude.toFixed(4)}° E
                </p>
              </div>
              <span className="ml-auto text-xs text-indigo-300/50 italic">Data fetched automatically</span>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              <span className="mt-0.5 text-lg leading-none">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* Submit button */}
          <button
            id="predict-button"
            type="submit"
            disabled={loading || !selectedCity}
            className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/30 transition-all duration-300 hover:scale-[1.02] hover:shadow-indigo-500/50 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 disabled:scale-100"
          >
            {loading ? (
              <>
                <span className="spinner" />
                Fetching live data &amp; forecasting…
              </>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                </svg>
                Fetch Live Data &amp; Predict 3-Day AQI
              </>
            )}
          </button>
        </form>

        {/* ── Results ── */}
        {(currentAqi !== null || (forecast && forecast.length > 0)) && (
          <div className="mt-10 animate-fade-in-up space-y-6">

            {/* Current AQI banner */}
            {currentAqi !== null && aqiInfo && (
              <div
                className="rounded-2xl border p-5 flex items-center gap-5"
                style={{ borderColor: `${aqiInfo.color}40`, background: aqiInfo.bg }}
              >
                <div className="flex flex-col">
                  <span className="text-xs font-semibold uppercase tracking-widest text-white/40">
                    Current AQI — {selectedCity?.name}
                  </span>
                  <span className="mt-1 text-5xl font-extrabold" style={{ color: aqiInfo.color }}>
                    {currentAqi}
                  </span>
                  <span className="mt-1 text-sm font-semibold" style={{ color: aqiInfo.color }}>
                    {aqiInfo.label}
                  </span>
                </div>

                {/* Pollutant pills */}
                {pollutants && (
                  <div className="ml-auto grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {([
                      { k: "PM2.5", u: "µg/m³" },
                      { k: "PM10", u: "µg/m³" },
                      { k: "NO2", u: "µg/m³" },
                      { k: "SO2", u: "µg/m³" },
                      { k: "O3", u: "µg/m³" },
                      { k: "NH3", u: "µg/m³" },
                      { k: "CO", u: "mg/m³" },
                    ] as { k: keyof Pollutants; u: string }[]).map(({ k, u }) => (
                      <div key={k} className="flex flex-col items-center rounded-lg border border-white/10 bg-white/5 px-2 py-1.5">
                        <span className="text-xs text-white/40">{k}</span>
                        <span className="text-sm font-bold text-white">{pollutants[k]}</span>
                        <span className="text-[10px] text-white/30">{u}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Forecast */}
            {forecast && forecast.length > 0 && (
              <>
                <h2 className="text-center text-sm font-semibold uppercase tracking-widest text-white/40">
                  3-Day Forecast
                </h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {forecast.map((aqi, idx) => (
                    <ForecastCard key={idx} day={idx + 1} aqi={aqi} />
                  ))}
                </div>

                <div className="mt-2">
                  <ForecastChart data={forecast} />
                </div>
              </>
            )}
          </div>
        )}

        {/* Footer */}
        <p className="mt-16 text-center text-xs text-white/20">
          Live data from{" "}
          <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white/40">
            Open-Meteo Air Quality API
          </a>{" "}
          · Forecast by ML model · For informational purposes only
        </p>
      </div>
    </main>
  );
}
