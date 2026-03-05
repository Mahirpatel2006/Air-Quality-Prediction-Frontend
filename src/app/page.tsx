"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import ForecastCard from "@/components/ForecastCard";
import ForecastChart from "@/components/ForecastChart";

// ─── Types ─────────────────────────────────────────────────────────────────

interface GeoCity {
  id: number;
  name: string;
  country: string;
  country_code: string;
  latitude: number;
  longitude: number;
  admin1?: string;
}

interface Pollutants {
  "PM2.5": number;
  PM10: number;
  CO: number;
  NO2: number;
  SO2: number;
  O3: number;
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function countryFlag(code: string): string {
  if (!code || code.length !== 2) return "🌍";
  return String.fromCodePoint(
    ...code.toUpperCase().split("").map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)
  );
}

function getAqiInfo(aqi: number) {
  if (aqi <= 50) return { label: "Good", color: "#3ecf8e", border: "rgba(62,207,142,0.3)" };
  if (aqi <= 100) return { label: "Moderate", color: "#f5a623", border: "rgba(245,166,35,0.3)" };
  if (aqi <= 150) return { label: "Sensitive Groups", color: "#ff7d3f", border: "rgba(255,125,63,0.3)" };
  if (aqi <= 200) return { label: "Unhealthy", color: "#ff4d4d", border: "rgba(255,77,77,0.3)" };
  if (aqi <= 300) return { label: "Very Unhealthy", color: "#cf6ee4", border: "rgba(207,110,228,0.3)" };
  return { label: "Hazardous", color: "#e83a3a", border: "rgba(232,58,58,0.3)" };
}

// ─── Static Data ────────────────────────────────────────────────────────────

const AQI_SCALE = [
  { range: "0–50", label: "Good", color: "#3ecf8e", desc: "Air quality is satisfactory and poses little or no risk.", icon: "○" },
  { range: "51–100", label: "Moderate", color: "#f5a623", desc: "Acceptable quality; some concern for unusually sensitive people.", icon: "◐" },
  { range: "101–150", label: "Sensitive Groups", color: "#ff7d3f", desc: "Sensitive individuals should limit prolonged outdoor exertion.", icon: "◑" },
  { range: "151–200", label: "Unhealthy", color: "#ff4d4d", desc: "Everyone may begin to experience adverse health effects.", icon: "●" },
  { range: "201–300", label: "Very Unhealthy", color: "#cf6ee4", desc: "Health alert: emergency conditions for the general public.", icon: "⬛" },
  { range: "300+", label: "Hazardous", color: "#e83a3a", desc: "Serious risk of health effects. Avoid all outdoor activity.", icon: "✕" },
];

const HOW_IT_WORKS = [
  { step: "01", title: "City Lookup", desc: "Type any city name. The Open-Meteo geocoding API resolves it to exact latitude and longitude instantly — no manual coordinates needed." },
  { step: "02", title: "Live Data Pull", desc: "The backend fetches PM2.5, PM10, NO₂, SO₂, O₃ and CO hourly readings from the Open-Meteo Air Quality API for the past 3 days + today." },
  { step: "03", title: "Feature Build", desc: "Daily averages and 3-day AQI lag features (AQI_lag1, AQI_lag2, AQI_lag3, AQI_roll3) are computed to feed the model." },
  { step: "04", title: "RF Inference", desc: "A trained Random Forest regressor predicts the next 3 days of US AQI. The ensemble of 100+ decision trees handles non-linear pollutant interactions." },
];

const STATS = [
  { value: "10K+", label: "Cities" },
  { value: "6", label: "Pollutants" },
  { value: "3-Day", label: "Forecast" },
  { value: "Random Forest", label: "Model" },
];

// ─── Component ─────────────────────────────────────────────────────────────

export default function Home() {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<GeoCity[]>([]);
  const [selectedCity, setSelectedCity] = useState<GeoCity | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forecast, setForecast] = useState<number[] | null>(null);
  const [currentAqi, setCurrentAqi] = useState<number | null>(null);
  const [pollutants, setPollutants] = useState<Pollutants | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // ── Geocoding ───────────────────────────────────────────────────────────
  const fetchSuggestions = useCallback(async (s: string) => {
    if (s.trim().length < 2) { setSuggestions([]); return; }
    setGeoLoading(true);
    try {
      const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(s)}&count=8&language=en&format=json`);
      const data = await res.json();
      // Filter out results that don't have coordinates
      const results = (data.results ?? []).filter((c: GeoCity) => typeof c.latitude === "number" && typeof c.longitude === "number");
      setSuggestions(results);
    } catch { setSuggestions([]); }
    finally { setGeoLoading(false); }
  }, []);

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    setSelectedCity(null);
    setShowDropdown(true);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => fetchSuggestions(val), 300);
  };

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current && !inputRef.current.contains(e.target as Node)
      ) setShowDropdown(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const selectCity = (city: GeoCity) => {
    setSelectedCity(city);
    setQuery(city.name);
    setShowDropdown(false);
    setSuggestions([]);
    setForecast(null); setCurrentAqi(null); setPollutants(null); setError(null);
  };

  // ── Predict ─────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCity) { setError("Select a city first."); return; }
    setError(null); setForecast(null); setCurrentAqi(null); setPollutants(null);
    setLoading(true);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ latitude: selectedCity.latitude, longitude: selectedCity.longitude }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Prediction failed.");
      const vals: number[] = Array.isArray(data.forecast) ? data.forecast : [];
      if (!vals.length) throw new Error("No forecast returned.");
      setForecast(vals.slice(0, 3));
      setCurrentAqi(data.currentAqi ?? null);
      setPollutants(data.pollutants ?? null);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally { setLoading(false); }
  };

  const aqiInfo = currentAqi !== null ? getAqiInfo(currentAqi) : null;
  const hasResults = currentAqi !== null || (forecast && forecast.length > 0);

  return (
    <div className="relative z-10">

      {/* ── NAV ─────────────────────────────────────────────────────────── */}
      <nav className="site-nav">
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 1.5rem", height: 52, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <span style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "0.9rem", color: "#f0f0f0", letterSpacing: "-0.02em" }}>AQI_FORECAST</span>
            <span className="tag tag-accent">BETA</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "2rem" }}>
            <a href="#how-it-works" style={{ fontSize: "0.8rem", color: "var(--muted-hi)", textDecoration: "none", letterSpacing: "0.02em" }} className="hover:text-[var(--text)] transition-colors">How it works</a>
            <a href="#aqi-scale" style={{ fontSize: "0.8rem", color: "var(--muted-hi)", textDecoration: "none", letterSpacing: "0.02em" }} className="hover:text-[var(--text)] transition-colors">AQI Scale</a>
            <a href="#predict" style={{ fontSize: "0.8rem", color: "var(--muted-hi)", textDecoration: "none", letterSpacing: "0.02em" }} className="hover:text-[var(--text)] transition-colors">Predict</a>
          </div>
        </div>
      </nav>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 1.5rem" }}>

        {/* ── HERO ────────────────────────────────────────────────────────── */}
        <section style={{ paddingTop: "5rem", paddingBottom: "5rem" }} className="fade-up">


          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "clamp(2.4rem, 6vw, 4.5rem)", lineHeight: 1.05, letterSpacing: "-0.03em", color: "#f0f0f0", maxWidth: 780, marginBottom: "1.5rem" }}>
            Air quality forecasts.<br />
            <span style={{ color: "var(--accent)" }}>Any city.</span> 3 days out.
          </h1>

          <p style={{ fontSize: "1rem", color: "var(--muted-hi)", maxWidth: 560, lineHeight: 1.7, marginBottom: "2.5rem" }}>
            Type a city name — we fetch live pollutant readings and run them through a
            trained Random Forest model to predict the next 3 days of AQI. No manual input. No sign-up.
          </p>

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <a href="#predict" className="sharp-btn" style={{ width: "auto", padding: "0.75rem 1.5rem", textDecoration: "none", fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "0.875rem", color: "#080808", display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
              Run Forecast →
            </a>
            <a href="#how-it-works" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.75rem 1.5rem", border: "1px solid var(--border-hi)", color: "var(--muted-hi)", fontSize: "0.875rem", textDecoration: "none", transition: "border-color 0.15s, color 0.15s" }}
              className="hover:border-[var(--text)] hover:text-[var(--text)]">
              How it works
            </a>
          </div>

          {/* Stats strip */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "1px", marginTop: "4rem", border: "1px solid var(--border)" }} className="d2 fade-up">
            {STATS.map((s) => (
              <div key={s.label} className="stat-tile">
                <p style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "1.25rem", color: "var(--accent)", marginBottom: "0.25rem" }}>{s.value}</p>
                <p style={{ fontSize: "0.7rem", color: "var(--muted)", letterSpacing: "0.06em", textTransform: "uppercase" }}>{s.label}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="section-divider" />

        {/* ── HOW IT WORKS ─────────────────────────────────────────────────── */}
        <section id="how-it-works" style={{ paddingBottom: "4rem" }}>
          <div className="eyebrow" style={{ marginBottom: "1.25rem" }}>
            <span className="dot" />
            Pipeline
          </div>
          <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "clamp(1.6rem, 3.5vw, 2.25rem)", letterSpacing: "-0.025em", marginBottom: "0.75rem", color: "var(--text)" }}>
            How it works
          </h2>
          <p style={{ color: "var(--muted-hi)", fontSize: "0.9rem", maxWidth: 520, lineHeight: 1.7, marginBottom: "2.5rem" }}>
            From city name to 3-day AQI forecast — fully automated in under 3 seconds.
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "1px", background: "var(--border)" }}>
            {HOW_IT_WORKS.map((s, i) => (
              <div key={s.step} className="step-card fade-up" style={{ animationDelay: `${i * 0.08}s`, background: "var(--bg-1)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
                  <span className="step-number">Step {s.step}</span>
                  {i < HOW_IT_WORKS.length - 1 && (
                    <span style={{ fontFamily: "'Space Mono', monospace", color: "var(--border-hi)", fontSize: "0.9rem" }}>→</span>
                  )}
                </div>
                <h3 style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--text)", marginBottom: "0.6rem" }}>{s.title}</h3>
                <p style={{ fontSize: "0.8rem", color: "var(--muted-hi)", lineHeight: 1.65 }}>{s.desc}</p>
              </div>
            ))}
          </div>

          {/* Model detail block */}
          <div className="card" style={{ marginTop: "1px", padding: "1.75rem 2rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "2rem" }}>
              <div style={{ flex: 1, minWidth: 240 }}>
                <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.65rem", color: "var(--muted)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: "0.75rem" }}>
                  // model details
                </p>
                <h3 style={{ fontWeight: 700, fontSize: "1rem", color: "var(--text)", marginBottom: "0.6rem" }}>
                  Random Forest Regressor
                </h3>
                <p style={{ fontSize: "0.8rem", color: "var(--muted-hi)", lineHeight: 1.65, maxWidth: 440 }}>
                  An ensemble of decision trees trained on historical atmospheric data.
                  Each tree independently predicts AQI; the final output is the mean
                  across all trees, reducing variance and handling the non-linear
                  interactions between pollutants and lag features.
                </p>
              </div>
              <div style={{ minWidth: 200 }}>
                {[
                  ["Model", "Random Forest"],
                  ["Task", "Regression"],
                  ["Output", "3-Day US AQI"],
                  ["Data Source", "Open-Meteo API"],
                  ["AQI Standard", "US EPA"],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.55rem 0", borderBottom: "1px solid var(--border)" }}>
                    <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{k}</span>
                    <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.75rem", color: "var(--text)", fontWeight: 700 }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* Feature tags */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
              <span style={{ fontSize: "0.65rem", color: "var(--muted)", fontFamily: "'Space Mono', monospace", marginRight: "0.25rem" }}>FEATURES:</span>
              {["PM2.5", "PM10", "NO₂", "SO₂", "O₃", "CO", "AQI_lag1", "AQI_lag2", "AQI_lag3", "AQI_roll3"].map(f => (
                <span key={f} className="tag">{f}</span>
              ))}
            </div>
          </div>
        </section>

        <div className="section-divider" />

        {/* ── AQI SCALE ────────────────────────────────────────────────────── */}
        <section id="aqi-scale" style={{ paddingBottom: "4rem" }}>
          <div className="eyebrow" style={{ marginBottom: "1.25rem" }}>
            <span className="dot" />
            Reference
          </div>
          <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "clamp(1.6rem, 3.5vw, 2.25rem)", letterSpacing: "-0.025em", marginBottom: "0.75rem" }}>
            US EPA AQI Scale
          </h2>
          <p style={{ color: "var(--muted-hi)", fontSize: "0.9rem", marginBottom: "2.5rem" }}>
            The standard used to interpret your forecast results.
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1px", background: "var(--border)" }}>
            {AQI_SCALE.map((item, i) => (
              <div key={item.label} className="aqi-level-card fade-up" style={{ animationDelay: `${i * 0.07}s`, background: "var(--bg-1)" }}>
                <div style={{ width: 28, height: 28, background: item.color, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.7rem", color: "#080808", fontWeight: 700 }}>{item.icon}</span>
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.3rem" }}>
                    <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.65rem", color: item.color, fontWeight: 700 }}>{item.range}</span>
                    <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text)" }}>{item.label}</span>
                  </div>
                  <p style={{ fontSize: "0.75rem", color: "var(--muted-hi)", lineHeight: 1.55 }}>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="section-divider" />

        {/* ── PREDICT ──────────────────────────────────────────────────────── */}
        <section id="predict" style={{ paddingBottom: "5rem" }}>
          <div className="eyebrow" style={{ marginBottom: "1.25rem" }}>
            <span className="dot" />
            Live Forecast
          </div>
          <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: "clamp(1.6rem, 3.5vw, 2.25rem)", letterSpacing: "-0.025em", marginBottom: "0.75rem" }}>
            Check your city
          </h2>
          <p style={{ color: "var(--muted-hi)", fontSize: "0.9rem", marginBottom: "2rem" }}>
            Search any city worldwide — live data fetched automatically.
          </p>

          <div style={{ maxWidth: 640 }}>
            <form onSubmit={handleSubmit}>
              {/* Search input */}
              <div style={{ marginBottom: "1rem" }}>
                <label htmlFor="city-search" style={{ display: "block", fontFamily: "'Space Mono', monospace", fontSize: "0.65rem", color: "var(--muted)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: "0.4rem" }}>
                  City Search
                </label>
                <div style={{ position: "relative" }}>
                  <span style={{ position: "absolute", left: "0.875rem", top: "50%", transform: "translateY(-50%)", color: "var(--muted)", fontSize: "0.85rem", pointerEvents: "none" }}>
                    {geoLoading
                      ? <span className="spinner" style={{ borderTopColor: "var(--accent)", borderColor: "var(--border-hi)" }} />
                      : "⌕"}
                  </span>
                  <input
                    ref={inputRef}
                    id="city-search"
                    type="text"
                    className="sharp-input"
                    placeholder="Type a city name — e.g. Delhi, London, Seoul…"
                    style={{ paddingLeft: "2.5rem", paddingRight: selectedCity ? "5rem" : "1rem" }}
                    value={query}
                    onChange={handleQueryChange}
                    onFocus={() => { if (suggestions.length > 0) setShowDropdown(true); }}
                    autoComplete="off"
                  />
                  {selectedCity && (
                    <span style={{ position: "absolute", right: "0.875rem", top: "50%", transform: "translateY(-50%)", fontFamily: "'Space Mono', monospace", fontSize: "0.65rem", color: "var(--accent)", letterSpacing: "0.05em" }}>
                      ✓ SET
                    </span>
                  )}

                  {/* Dropdown */}
                  {showDropdown && suggestions.length > 0 && (
                    <div ref={dropdownRef} className="dropdown" style={{ position: "absolute", zIndex: 50, top: "calc(100% + 2px)", left: 0, right: 0 }}>
                      {suggestions.map((city) => (
                        <button key={city.id} type="button" className="dropdown-item" onClick={() => selectCity(city)}>
                          <span style={{ fontSize: "1.1rem", flexShrink: 0 }}>{countryFlag(city.country_code)}</span>
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{city.name}</span>
                            <span style={{ display: "block", fontSize: "0.7rem", color: "var(--muted-hi)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {[city.admin1, city.country].filter(Boolean).join(", ")}
                            </span>
                          </span>
                          <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.6rem", color: "var(--muted)", flexShrink: 0 }}>
                            {city.latitude?.toFixed(1) ?? "0.0"}, {city.longitude?.toFixed(1) ?? "0.0"}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* No results */}
                  {showDropdown && !geoLoading && query.trim().length >= 2 && suggestions.length === 0 && (
                    <div className="dropdown" style={{ position: "absolute", zIndex: 50, top: "calc(100% + 2px)", left: 0, right: 0, padding: "0.875rem 1rem" }}>
                      <span style={{ fontSize: "0.8rem", color: "var(--muted-hi)" }}>No cities found for &quot;{query}&quot;</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Selected city row */}
              {selectedCity && (
                <div className="card" style={{ padding: "0.75rem 1rem", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.75rem", borderColor: "rgba(200,241,53,0.2)" }}>
                  <span style={{ fontSize: "1.1rem" }}>{countryFlag(selectedCity.country_code)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {selectedCity.name}{selectedCity.admin1 ? `, ${selectedCity.admin1}` : ""}, {selectedCity.country}
                    </p>
                    <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.65rem", color: "var(--muted)" }}>
                      {selectedCity.latitude?.toFixed(4) ?? "0.0000"}° N · {selectedCity.longitude?.toFixed(4) ?? "0.0000"}° E
                    </p>
                  </div>
                  <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.65rem", color: "var(--accent)", letterSpacing: "0.05em" }}>READY</span>
                </div>
              )}

              {/* Error */}
              {error && (
                <div style={{ padding: "0.75rem 1rem", marginBottom: "1rem", border: "1px solid rgba(255,77,77,0.3)", background: "rgba(255,77,77,0.06)", display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
                  <span style={{ color: "var(--red)", fontSize: "0.75rem", fontFamily: "'Space Mono', monospace", flexShrink: 0, marginTop: "0.05rem" }}>ERR</span>
                  <span style={{ fontSize: "0.8rem", color: "var(--red)" }}>{error}</span>
                </div>
              )}

              <button type="submit" disabled={loading || !selectedCity} className="sharp-btn">
                {loading
                  ? <><span className="spinner" />Fetching data &amp; running model…</>
                  : <>Run Forecast →</>
                }
              </button>
            </form>

            {/* ── Results ─────────────────────────────────────────────────── */}
            {hasResults && (
              <div ref={resultsRef} style={{ marginTop: "2.5rem" }} className="slide-in">

                {/* Current AQI */}
                {currentAqi !== null && aqiInfo && (
                  <div className="card" style={{ padding: "1.5rem", marginBottom: "1px", borderColor: aqiInfo.border }}>
                    <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.6rem", color: "var(--muted)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: "0.75rem" }}>
                      // current · {selectedCity?.name}
                    </p>
                    <div style={{ display: "flex", alignItems: "flex-end", gap: "1rem", flexWrap: "wrap" }}>
                      <div>
                        <span style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "3.5rem", lineHeight: 1, color: aqiInfo.color }}>{currentAqi}</span>
                        <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.65rem", color: "var(--muted)", marginLeft: "0.4rem" }}>AQI</span>
                      </div>
                      <span style={{ fontSize: "0.75rem", fontWeight: 700, padding: "0.3rem 0.75rem", border: `1px solid ${aqiInfo.border}`, color: aqiInfo.color, background: `${aqiInfo.color}10`, letterSpacing: "0.04em" }}>
                        {aqiInfo.label}
                      </span>
                    </div>

                    {/* Pollutant grid */}
                    {pollutants && (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "1px", marginTop: "1.25rem", background: "var(--border)" }}>
                        {([
                          { k: "PM2.5", u: "µg/m³" },
                          { k: "PM10", u: "µg/m³" },
                          { k: "NO2", u: "µg/m³" },
                          { k: "SO2", u: "µg/m³" },
                          { k: "O3", u: "µg/m³" },
                          { k: "CO", u: "mg/m³" },
                        ] as { k: keyof Pollutants; u: string }[]).map(({ k, u }) => (
                          <div key={k} className="pollutant-cell">
                            <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.55rem", color: "var(--muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "0.25rem" }}>{k}</p>
                            <p style={{ fontWeight: 700, fontSize: "0.875rem", color: "var(--text)" }}>{pollutants[k]}</p>
                            <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.5rem", color: "var(--muted)" }}>{u}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Forecast cards */}
                {forecast && forecast.length > 0 && (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1px", background: "var(--border)", marginBottom: "1px" }}>
                      {forecast.map((aqi, idx) => (
                        <ForecastCard key={idx} day={idx + 1} aqi={aqi} />
                      ))}
                    </div>
                    <ForecastChart data={forecast} />
                  </>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ── FOOTER ──────────────────────────────────────────────────────────── */}
      <footer style={{ borderTop: "1px solid var(--border)", padding: "1.5rem", marginTop: "1rem" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
          <span style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "0.8rem", color: "var(--text)", letterSpacing: "-0.01em" }}>AQI_FORECAST</span>
          <p style={{ fontSize: "0.72rem", color: "var(--muted)", textAlign: "center" }}>
            Data from{" "}
            <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)", textDecoration: "none" }}>
              Open-Meteo API
            </a>
            {" · "}Random Forest model{" · "}For informational purposes only
          </p>
          <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.65rem", color: "var(--muted)" }}>© 2025</span>
        </div>
      </footer>
    </div>
  );
}
