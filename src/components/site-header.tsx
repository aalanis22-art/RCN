import Link from 'next/link';
import { Logo } from '@/components/logo';
import { MainNav } from '@/components/main-nav';
import { UserNav } from '@/components/user-nav';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 max-w-7xl items-center">
        <div className="flex flex-1 items-center justify-start">
            <Link href="/book" className="mr-6 flex items-center space-x-2">
              <Logo />
            </Link>
            <div className="hidden md:block">
              <MainNav />
            </div>
        </div>
        <div className="flex flex-1 items-center justify-end space-x-2">
          <div className="md:hidden">
             <MainNav />
          </div>
          <UserNav />
        </div>
      </div>
    </header>
  );
}
