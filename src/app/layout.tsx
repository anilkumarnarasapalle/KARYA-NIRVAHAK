import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/components/AppProvider';
import { HelpAssistant } from '@/components/HelpAssistant';
import { Navbar } from '@/components/Navbar';
import { WelcomeSplash } from '@/components/WelcomeSplash';

export const metadata: Metadata = {
  title: 'Karya Nirvahak — Rent Event Supplies Nearby | Tents, Chairs, Decor, Sound & Catering',
  description:
    'Karya Nirvahak local event rental marketplace. Discover verified rental shops near you, check live date availability, customize measurements, pay advance, and track delivery & return.',
  manifest: '/manifest.json',
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased pb-20 md:pb-8">
        <AppProvider>
          <WelcomeSplash />
          <Navbar />
          <main>{children}</main>
          <HelpAssistant />
        </AppProvider>
      </body>
    </html>
  );
}
