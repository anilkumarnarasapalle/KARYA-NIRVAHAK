import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/components/AppProvider';
import { HelpAssistant } from '@/components/HelpAssistant';
import { Navbar } from '@/components/Navbar';
import { PageFooter } from '@/components/PageFooter';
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
      <body className="min-h-screen antialiased pb-16 md:pb-0 flex flex-col">
        <AppProvider>
          <WelcomeSplash />
          <Navbar />
          <main className="flex-1">{children}</main>
          <PageFooter />
          <HelpAssistant />
        </AppProvider>
      </body>
    </html>
  );
}
