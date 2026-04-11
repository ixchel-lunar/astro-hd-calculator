import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Astrology + Human Design Calculator',
  description: 'Calculate your natal astrology chart and Human Design bodygraph from birth date, time, and place.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
