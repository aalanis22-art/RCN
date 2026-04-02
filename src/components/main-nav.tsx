'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from './ui/button';
import { Menu } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export function MainNav() {
  const pathname = usePathname();
  const { user, isLoading } = useAuth();

  const customerRoutes = [
    { href: '/book', label: 'Reservar Cita' },
    { href: '/my-appointments', label: 'Mis Citas' },
    { href: '/location', label: 'Ubicación' },
  ];

  const managerRoutes = [
    { href: '/admin/appointments', label: 'Citas' },
    { href: '/admin/clients', label: 'Clientes' },
    { href: '/admin/settings', label: 'Configuración' },
  ];
  
  if (isLoading) {
    return (
      <div className="hidden md:flex items-center gap-6">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-24" />
      </div>
    );
  }

  if (!user) {
    return null;
  }
  
  const routes = user.role === 'admin' ? managerRoutes : customerRoutes;

  return (
    <>
      <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
        {routes.map((route) => (
          <Link
            key={route.href}
            href={route.href}
            className={cn(
              'transition-colors hover:text-foreground/80',
              pathname?.startsWith(route.href)
                ? 'text-foreground'
                : 'text-foreground/60'
            )}
          >
            {route.label}
          </Link>
        ))}
      </nav>
      <div className="md:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-6 w-6" />
              <span className="sr-only">Abrir menú</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {routes.map((route) => (
              <DropdownMenuItem key={route.href} asChild>
                <Link href={route.href}>{route.label}</Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  );
}
