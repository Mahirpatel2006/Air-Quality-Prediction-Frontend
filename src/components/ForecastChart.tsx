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
    if (aqi <= 50) return "#34d399";
    if (aqi <= 100) return "#fbbf24";
    if (aqi <= 200) return "#f97316";
    if (aqi <= 300) return "#ef4444";
    return "#9f1239";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CustomDot = (props: any) => {
    const { cx, cy, value } = props;
    const color = getAQIColor(value);
    return (
        <Dot
            cx={cx}
            cy={cy}
            r={6}
            fill={color}
            stroke="#0f172a"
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
            <div className="rounded-xl border border-white/10 bg-slate-900/90 px-4 py-3 shadow-xl backdrop-blur-md">
                <p className="mb-1 text-xs text-white/50">{label}</p>
                <p className="text-lg font-bold" style={{ color }}>
                    AQI: {Math.round(val)}
                </p>
            </div>
        );
    }
    return null;
};

export default function ForecastChart({ data }: ForecastChartProps) {
    const chartData = data.map((value, idx) => ({
        name: `Day ${idx + 1}`,
        AQI: value,
    }));

    return (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-md shadow-xl">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-widest text-white/50">
                3-Day AQI Forecast Trend
            </h3>
            <ResponsiveContainer width="100%" height={220}>
                <LineChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis
                        dataKey="name"
                        tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 12 }}
                        axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                        tickLine={false}
                    />
                    <YAxis
                        tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                    />
                    {/* AQI level reference lines */}
                    <ReferenceLine y={50} stroke="#34d399" strokeDasharray="4 4" strokeOpacity={0.4} />
                    <ReferenceLine y={100} stroke="#fbbf24" strokeDasharray="4 4" strokeOpacity={0.4} />
                    <ReferenceLine y={200} stroke="#f97316" strokeDasharray="4 4" strokeOpacity={0.4} />
                    <ReferenceLine y={300} stroke="#ef4444" strokeDasharray="4 4" strokeOpacity={0.4} />
                    <Tooltip content={<CustomTooltip />} />
                    <Line
                        type="monotone"
                        dataKey="AQI"
                        stroke="url(#lineGradient)"
                        strokeWidth={3}
                        dot={<CustomDot />}
                        activeDot={{ r: 8, stroke: "#fff", strokeWidth: 2 }}
                    />
                    <defs>
                        <linearGradient id="lineGradient" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#818cf8" />
                            <stop offset="100%" stopColor="#38bdf8" />
                        </linearGradient>
                    </defs>
                </LineChart>
            </ResponsiveContainer>
            {/* Legend */}
            <div className="mt-4 flex flex-wrap gap-3 justify-center">
                {[
                    { color: "#34d399", label: "Good (0–50)" },
                    { color: "#fbbf24", label: "Moderate (51–100)" },
                    { color: "#f97316", label: "Unhealthy (101–200)" },
                    { color: "#ef4444", label: "Very Unhealthy (201–300)" },
                    { color: "#9f1239", label: "Hazardous (300+)" },
                ].map((item) => (
                    <div key={item.label} className="flex items-center gap-1.5">
                        <span
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: item.color }}
                        />
                        <span className="text-xs text-white/40">{item.label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
