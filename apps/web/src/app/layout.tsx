import type { Metadata, Viewport } from 'next';
import { Instrument_Sans, Alata, Source_Code_Pro } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-instrument-sans',
  display: 'swap',
});

const alata = Alata({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-alata',
  display: 'swap',
});

const sourceCodePro = Source_Code_Pro({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-source-code-pro',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'CareDose — Medication Management',
    template: '%s | CareDose',
  },
  description:
    'CareDose is a medication reminder and administration recordkeeping platform for care homes and NGOs. It is not a clinical decision-support system.',
  applicationName: 'CareDose',
  keywords: ['medication management', 'care home', 'NGO', 'India', 'reminder'],
  authors: [{ name: 'CareDose Team' }],
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  minimumScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F9FAF6' },
    { media: '(prefers-color-scheme: dark)', color: '#0E1512' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${instrumentSans.variable} ${alata.variable} ${sourceCodePro.variable}`}
    >
      <body className="bg-background text-on-surface antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
