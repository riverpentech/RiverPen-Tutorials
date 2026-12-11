// components/Navbar.tsx (Server Component - NO 'use client')
import { getCurrentUser } from '@/lib/server-auth';
import { NavbarClient } from './NavClient';

export default async function Navbar() {
  const user = await getCurrentUser();

  return <NavbarClient authenticated={!!user} />;
}