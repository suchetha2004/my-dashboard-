import './globals.css';

export const metadata = {
  title: "Suchi's Dashboard",
  description: "Suchi's personal life dashboard",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
