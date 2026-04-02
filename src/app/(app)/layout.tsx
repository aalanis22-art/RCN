'use client';

import { SiteHeader } from '@/components/site-header';
import { useAuth } from '@/hooks/use-auth';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading) {
      return; // Wait until authentication status is resolved
    }

    if (!user) {
      // If no user, and we are not on a public page, redirect to home.
      const publicPages = ['/', '/privacy'];
      if (!publicPages.includes(pathname)) {
          router.push('/');
      }
      return;
    }
    
    // This is the manager's phone number
    const managerPhone = '611077997';
    const isManager = user.phone === managerPhone;
    const isAdminRoute = pathname.startsWith('/admin');

    if (isManager && !isAdminRoute && pathname !== '/book') {
      // If manager is not in an admin route (and not trying to book), redirect to the main admin page
      router.push('/admin/appointments');
    } else if (!isManager && isAdminRoute) {
      // If a customer tries to access an admin route, redirect to the booking page
      router.push('/book');
    }

  }, [user, isLoading, router, pathname]);

  if (isLoading || !user) {
     const publicPages = ['/', '/privacy'];
     if (publicPages.includes(pathname)) {
        return <>{children}</>;
     }
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Do not render the site header for the manager, as they have the sidebar
  if (user.phone === '611077997') {
    return (
      <div className="relative flex min-h-screen flex-col">
        {children}
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
    </div>
  );
}
