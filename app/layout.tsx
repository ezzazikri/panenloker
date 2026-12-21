import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'PanenLoker — Ekstensi Pengumpul Lowongan Kerja Indonesia',
  description:
    'Ekstensi peramban WebExtensions Manifest V3 dan studio simulasi untuk mengumpulkan lowongan kerja dari 12 portal Indonesia ke penyimpanan lokal, Google Sheets, dan Telegram.',
  openGraph: {
    title: 'PanenLoker — Ekstensi Pengumpul Lowongan Kerja Indonesia',
    description:
      'Ekstensi peramban WebExtensions Manifest V3 dan studio simulasi untuk mengumpulkan lowongan kerja dari 12 portal Indonesia ke penyimpanan lokal, Google Sheets, dan Telegram.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PanenLoker — Ekstensi Pengumpul Lowongan Kerja Indonesia',
    description:
      'Ekstensi peramban WebExtensions Manifest V3 dan studio simulasi untuk mengumpulkan lowongan kerja dari 12 portal Indonesia ke penyimpanan lokal, Google Sheets, dan Telegram.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body
        suppressHydrationWarning
        className="bg-slate-50 text-slate-900 antialiased font-sans selection:bg-emerald-600 selection:text-white"
      >
        {children}
      </body>
    </html>
  );
}
