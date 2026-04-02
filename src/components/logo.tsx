import { cn } from "@/lib/utils";
import Image from "next/image";

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 text-foreground", className)}>
      <Image src="https://i.postimg.cc/9MXgww7L/barber-shop.png" alt="RCN Barber Shop Logo" width={50} height={50} className="h-12 w-12" />
      <div>
        <span className="font-headline text-2xl font-bold">RCN Barber Shop</span>
        <p className="text-sm text-muted-foreground">C/ Sella 17 Villajoyosa</p>
      </div>
    </div>
  );
}
