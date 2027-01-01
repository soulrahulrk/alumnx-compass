import "./style.css";
import "./conversation.css";
import "./insights.css";
import localFont from "next/font/local";
import Performance from "./Performance";

const sans = localFont({
  src: "../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  variable: "--sans",
  weight: "100 900",
  display: "swap",
});
const serif = localFont({
  src: "../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2",
  variable: "--serif",
  weight: "200 900",
  display: "swap",
});
export const metadata = {
  title: "Compass • Alumnx career assistant",
  description:
    "Explore Alumnx programs, review your résumé and find relevant jobs.",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable + " " + serif.variable}>
      <body>
        {children}
        {process.env.VERCEL_ENV === "production" && <Performance />}
      </body>
    </html>
  );
}
