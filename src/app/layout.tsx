import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Visa Letter Converter (AY → MN)',
  description: 'Convert Medical Visa Invitation AY PDFs into Manipal MN PDFs right in your browser.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
