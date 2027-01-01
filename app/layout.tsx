import "./style.css";
export const metadata = {
  title: "Compass • Alumnx career assistant",
  description:
    "Explore Alumnx programs, review your résumé and find relevant jobs.",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
