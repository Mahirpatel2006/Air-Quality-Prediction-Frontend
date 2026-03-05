"use client";

interface ForecastCardProps {
    day: number;
    aqi: number;
}

function getAQIInfo(aqi: number) {
    if (aqi <= 50) return { label: "Good", color: "#3ecf8e" };
    if (aqi <= 100) return { label: "Moderate", color: "#f5a623" };
    if (aqi <= 150) return { label: "Sensitive Groups", color: "#ff7d3f" };
    if (aqi <= 200) return { label: "Unhealthy", color: "#ff4d4d" };
    if (aqi <= 300) return { label: "Very Unhealthy", color: "#cf6ee4" };
    return { label: "Hazardous", color: "#e83a3a" };
}

const DAY_LABELS = ["Tomorrow", "Day After", "In 3 Days"];

export default function ForecastCard({ day, aqi }: ForecastCardProps) {
    const info = getAQIInfo(aqi);
    const rounded = Math.round(aqi);
    const label = DAY_LABELS[day - 1] ?? `Day ${day}`;

    return (
        <div
            style={{
                background: "#0e0e0e",
                padding: "1.5rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.75rem",
                borderLeft: `3px solid ${info.color}`,
                transition: "background 0.15s",
                cursor: "default",
            }}
            onMouseEnter={e => (e.currentTarget.style.background = "#141414")}
            onMouseLeave={e => (e.currentTarget.style.background = "#0e0e0e")}
        >
            {/* Day label */}
            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.6rem", color: "#666", letterSpacing: "0.12em", textTransform: "uppercase" }}>
                {label}
            </span>

            {/* AQI value */}
            <span style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "3rem", lineHeight: 1, color: info.color }}>
                {rounded}
            </span>

            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.55rem", color: "#555", letterSpacing: "0.1em", textTransform: "uppercase" }}>
                AQI
            </span>

            {/* Badge */}
            <span style={{ display: "inline-block", fontSize: "0.7rem", fontWeight: 600, padding: "0.2rem 0.5rem", border: `1px solid ${info.color}30`, color: info.color, background: `${info.color}10`, alignSelf: "flex-start", letterSpacing: "0.02em" }}>
                {info.label}
            </span>
        </div>
    );
}
