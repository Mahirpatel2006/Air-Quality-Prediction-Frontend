"use client";

interface ForecastCardProps {
    day: number;
    aqi: number;
}

interface AQIInfo {
    label: string;
    bgFrom: string;
    bgTo: string;
    textColor: string;
    badgeBg: string;
    icon: string;
}

function getAQIInfo(aqi: number): AQIInfo {
    if (aqi <= 50)
        return {
            label: "Good",
            bgFrom: "from-emerald-400/30",
            bgTo: "to-green-500/20",
            textColor: "text-emerald-300",
            badgeBg: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
            icon: "😊",
        };
    if (aqi <= 100)
        return {
            label: "Moderate",
            bgFrom: "from-yellow-400/30",
            bgTo: "to-amber-500/20",
            textColor: "text-yellow-300",
            badgeBg: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",
            icon: "😐",
        };
    if (aqi <= 200)
        return {
            label: "Unhealthy",
            bgFrom: "from-orange-400/30",
            bgTo: "to-orange-600/20",
            textColor: "text-orange-300",
            badgeBg: "bg-orange-500/20 text-orange-300 border-orange-500/40",
            icon: "😷",
        };
    if (aqi <= 300)
        return {
            label: "Very Unhealthy",
            bgFrom: "from-red-400/30",
            bgTo: "to-red-600/20",
            textColor: "text-red-300",
            badgeBg: "bg-red-500/20 text-red-300 border-red-500/40",
            icon: "🚨",
        };
    return {
        label: "Hazardous",
        bgFrom: "from-rose-800/40",
        bgTo: "to-red-900/30",
        textColor: "text-rose-300",
        badgeBg: "bg-rose-900/30 text-rose-300 border-rose-700/40",
        icon: "☠️",
    };
}

export default function ForecastCard({ day, aqi }: ForecastCardProps) {
    const info = getAQIInfo(aqi);
    const rounded = Math.round(aqi);

    return (
        <div
            className={`relative flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-gradient-to-br ${info.bgFrom} ${info.bgTo} p-6 backdrop-blur-md shadow-xl transition-transform duration-300 hover:-translate-y-1 hover:shadow-2xl`}
        >
            {/* Day label */}
            <span className="text-xs font-semibold uppercase tracking-widest text-white/50">
                Day {day}
            </span>

            {/* Icon */}
            <span className="text-4xl">{info.icon}</span>

            {/* AQI value */}
            <div className={`text-5xl font-extrabold tabular-nums ${info.textColor}`}>
                {rounded}
            </div>

            {/* AQI sub-label */}
            <span className="text-xs text-white/40 -mt-1">AQI</span>

            {/* Category badge */}
            <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${info.badgeBg}`}
            >
                {info.label}
            </span>
        </div>
    );
}
