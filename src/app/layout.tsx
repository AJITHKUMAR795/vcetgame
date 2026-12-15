import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VCET 3D Campus Explorer | Digital Twin of Velalar College of Engineering & Technology',
  description:
    'Explore Velalar College of Engineering and Technology (VCET), Erode in an interactive 3D digital twin. Search buildings, departments, facilities, and calculate walking routes with A* pathfinding.',
  keywords: [
    'VCET',
    'Velalar College of Engineering and Technology',
    '3D Campus',
    'Digital Twin',
    'Erode',
    'Engineering College',
    'Virtual Tour',
    'Campus Navigation',
  ],
  authors: [{ name: 'VCET 3D Digital Twin Team' }],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-slate-950 text-slate-100 overflow-hidden w-screen h-[100dvh]">
        {children}
      </body>
    </html>
  );
}
