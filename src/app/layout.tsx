import "./style.css";
export const metadata = { title: "ASALvest · Livestock management" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
