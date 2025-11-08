import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Challan Generator',
  description: 'Generate GST-ready challans with itemized invoicing and PDF export.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
