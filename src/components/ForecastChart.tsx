"use client";

import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    ReferenceLine,
    Dot,
} from "recharts";

interface ForecastChartProps {
    data: number[];
}

function getAQIColor(aqi: number): string {
    if (aqi <= 50) return "#3ecf8e";
    if (aqi <= 100) return "#f5a623";
    if (aqi <= 150) return "#ff7d3f";
    if (aqi <= 200) return "#ff4d4d";
    if (aqi <= 300) return "#cf6ee4";
    return "#e83a3a";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CustomDot = (props: any) => {
    const { cx, cy, value } = props;
    return (
        <Dot
            cx={cx} cy={cy} r={5}
            fill={getAQIColor(value)}
            stroke="#0e0e0e"
            strokeWidth={2}
        />
    );
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        const val = payload[0].value;
        const color = getAQIColor(val);
        return (
            <div style={{ background: "#141414", border: "1px solid #242424", padding: "0.75rem 1rem" }}>
                <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.6rem", color: "#666", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.35rem" }}>{label}</p>
                <p style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "1.1rem", color }}>{Math.round(val)} AQI</p>
            </div>
        );
    }
    return null;
};

const DAY_LABELS = ["Tomorrow", "Day After", "In 3 Days"];

export default function ForecastChart({ data }: ForecastChartProps) {
    const chartData = data.map((value, idx) => ({
        name: DAY_LABELS[idx] ?? `Day ${idx + 1}`,
        AQI: value,
    }));

    return (
        <div style={{ background: "#0e0e0e", border: "1px solid #242424", padding: "1.5rem 1.25rem" }}>
            <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.6rem", color: "#555", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: "1.25rem" }}>
        // 3-day aqi trend
            </p>

            <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData} margin={{ top: 8, right: 16, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="0" stroke="#181818" vertical={false} />
                    <XAxis
                        dataKey="name"
                        tick={{ fill: "#555", fontSize: 10, fontFamily: "'Space Mono', monospace" }}
                        axisLine={{ stroke: "#242424" }}
                        tickLine={false}
                    />
                    <YAxis
                        tick={{ fill: "#555", fontSize: 10, fontFamily: "'Space Mono', monospace" }}
                        axisLine={false}
                        tickLine={false}
                    />
                    {/* Breakpoint reference lines */}
                    <ReferenceLine y={50} stroke="#3ecf8e" strokeDasharray="3 3" strokeOpacity={0.2} />
                    <ReferenceLine y={100} stroke="#f5a623" strokeDasharray="3 3" strokeOpacity={0.2} />
                    <ReferenceLine y={150} stroke="#ff7d3f" strokeDasharray="3 3" strokeOpacity={0.2} />
                    <ReferenceLine y={200} stroke="#ff4d4d" strokeDasharray="3 3" strokeOpacity={0.2} />
                    <Tooltip content={<CustomTooltip />} cursor={{ stroke: "#333", strokeWidth: 1 }} />
                    <Line
                        type="linear"
                        dataKey="AQI"
                        stroke="#c8f135"
                        strokeWidth={2}
                        dot={<CustomDot />}
                        activeDot={{ r: 6, fill: "#c8f135", stroke: "#0e0e0e", strokeWidth: 2 }}
                    />
                </LineChart>
            </ResponsiveContainer>

            {/* Legend */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid #1a1a1a" }}>
                {[
                    { color: "#3ecf8e", label: "Good (0–50)" },
                    { color: "#f5a623", label: "Moderate (51–100)" },
                    { color: "#ff7d3f", label: "Sensitive (101–150)" },
                    { color: "#ff4d4d", label: "Unhealthy (151–200)" },
                    { color: "#cf6ee4", label: "Very Unhealthy (201–300)" },
                    { color: "#e83a3a", label: "Hazardous (300+)" },
                ].map((item) => (
                    <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                        <span style={{ display: "inline-block", width: 8, height: 8, background: item.color, flexShrink: 0 }} />
                        <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "0.6rem", color: "#555" }}>{item.label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
