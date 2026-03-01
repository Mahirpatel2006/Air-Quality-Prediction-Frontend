import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL =
  "https://air-quality-prediction-swmk.onrender.com/predict";

// Open-Meteo Air Quality API
const OPEN_METEO_URL =
  "https://air-quality-api.open-meteo.com/v1/air-quality";

/** Average an array, skipping nulls */
function avg(arr: (number | null)[]): number {
  const valid = arr.filter((v): v is number => v !== null && !isNaN(v));
  if (valid.length === 0) return 0;
  return valid.reduce((s, v) => s + v, 0) / valid.length;
}

/** Split an hourly array into daily averages (24 values per day) */
function toDailyAvg(values: (number | null)[], numDays: number): number[] {
  const out: number[] = [];
  for (let d = 0; d < numDays; d++) {
    const slice = values.slice(d * 24, (d + 1) * 24);
    out.push(avg(slice));
  }
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { latitude, longitude } = body as {
      latitude: number;
      longitude: number;
    };

    if (!latitude || !longitude) {
      return NextResponse.json(
        { error: "latitude and longitude are required" },
        { status: 400 }
      );
    }

    // ── 1. Fetch from Open-Meteo ──────────────────────────────────────────
    // past_days=3 gives us 72 hours of history + today
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      hourly:
        "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,ammonia,us_aqi",
      current: "us_aqi",
      past_days: "3",
      forecast_days: "1",
      timezone: "auto",
    });

    const meteoRes = await fetch(`${OPEN_METEO_URL}?${params}`);
    if (!meteoRes.ok) {
      const txt = await meteoRes.text();
      return NextResponse.json(
        { error: `Open-Meteo error: ${meteoRes.status} — ${txt}` },
        { status: 502 }
      );
    }

    const meteo = await meteoRes.json();
    const hourly = meteo.hourly as {
      time: string[];
      pm10: (number | null)[];
      pm2_5: (number | null)[];
      carbon_monoxide: (number | null)[];
      nitrogen_dioxide: (number | null)[];
      sulphur_dioxide: (number | null)[];
      ozone: (number | null)[];
      ammonia: (number | null)[];
      us_aqi: (number | null)[];
    };

    // We have 4 days of data (3 past + today). We use the past 3 days for lags.
    // Hours: [0..23] = day-3 ago, [24..47] = day-2 ago, [48..71] = day-1 ago, [72..95] = today
    const PM25_daily = toDailyAvg(hourly.pm2_5, 4);
    const PM10_daily = toDailyAvg(hourly.pm10, 4);
    // CO: Open-Meteo sends µg/m³, model trained on mg/m³ → divide by 1000
    const CO_daily = toDailyAvg(hourly.carbon_monoxide.map(v => v !== null ? v / 1000 : null), 4);
    const NO2_daily = toDailyAvg(hourly.nitrogen_dioxide, 4);
    const SO2_daily = toDailyAvg(hourly.sulphur_dioxide, 4);
    const O3_daily = toDailyAvg(hourly.ozone, 4);
    const NH3_daily = toDailyAvg(hourly.ammonia, 4);
    const AQI_daily = toDailyAvg(hourly.us_aqi, 4);

    // Current pollutant snapshot = today's (day index 3) values
    const pollutants = {
      "PM2.5": +PM25_daily[3].toFixed(1),
      PM10: +PM10_daily[3].toFixed(1),
      CO: +CO_daily[3].toFixed(3),
      NO2: +NO2_daily[3].toFixed(1),
      SO2: +SO2_daily[3].toFixed(1),
      O3: +O3_daily[3].toFixed(1),
      NH3: +NH3_daily[3].toFixed(1),
    };

    // Current US AQI (from current conditions or today's average)
    const currentAqi: number =
      typeof meteo.current?.us_aqi === "number"
        ? meteo.current.us_aqi
        : +AQI_daily[3].toFixed(0);

    // Lag features from past 3 days' daily AQI averages
    const AQI_lag1 = AQI_daily[2]; // yesterday
    const AQI_lag2 = AQI_daily[1]; // 2 days ago
    const AQI_lag3 = AQI_daily[0]; // 3 days ago
    const AQI_roll3 = (AQI_lag1 + AQI_lag2 + AQI_lag3) / 3;

    // Use today's pollutants as baseline for forecast
    const payload = {
      "PM2.5": pollutants["PM2.5"],
      PM10: pollutants.PM10,
      CO: pollutants.CO,
      NO2: pollutants.NO2,
      SO2: pollutants.SO2,
      O3: pollutants.O3,
      NH3: pollutants.NH3,
      AQI_lag1: +AQI_lag1.toFixed(1),
      AQI_lag2: +AQI_lag2.toFixed(1),
      AQI_lag3: +AQI_lag3.toFixed(1),
      AQI_roll3: +AQI_roll3.toFixed(2),
    };

    // ── 2. Call ML Model Backend ──────────────────────────────────────────
    const modelRes = await fetch(BACKEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!modelRes.ok) {
      const errText = await modelRes.text();
      return NextResponse.json(
        { error: `Model backend error: ${modelRes.status} — ${errText}` },
        { status: modelRes.status }
      );
    }

    const modelData = await modelRes.json();

    return NextResponse.json({
      forecast: modelData.forecast,
      currentAqi,
      pollutants,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Internal error: ${message}` },
      { status: 500 }
    );
  }
}
