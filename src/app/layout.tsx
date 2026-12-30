import type { Metadata } from 'next';
import './globals.css';
import './partners.css';
import '@/components/materials/market.css';

export const metadata: Metadata = {
  title: 'RealHouz',
  description: 'From finding land to building dreams. Explore plots, architectural plans, and construction estimates.',
  icons: {
    icon: '/images/realhouz-icon.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
