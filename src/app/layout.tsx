import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AQI Forecast — AI-Powered 3-Day Air Quality Prediction",
  description:
    "Real-time 3-day Air Quality Index forecasts for any city, powered by a Random Forest ML model trained on live atmospheric data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
