// components/Navbar.tsx (Server Component - NO 'use client')
import { getCurrentUser } from '@/lib/server-auth';
import { NavbarClient } from './NavClient';

export default async function Navbar() {
  // Public pages must still render when the auth service is unavailable:
  // treat lookup failures as signed-out rather than failing the whole page.
  const user = await getCurrentUser().catch(() => null);

  return <NavbarClient authenticated={!!user} />;
}
