
'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function LocationPage() {
  const { user } = useAuth();
  const isManager = user?.phone === '611077997';

  return (
    <div className="container py-12">
      {isManager && (
        <div className="mb-8">
          <Link href="/admin/appointments">
            <Button variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Volver al Panel
            </Button>
          </Link>
        </div>
      )}
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold font-headline">Nuestra Ubicación</h1>
        <p className="text-muted-foreground">
          Encuéntranos fácilmente en el corazón de Villajoyosa.
        </p>
      </div>

      <Card className="max-w-4xl mx-auto">
        <CardHeader>
          <CardTitle>RCN Barber Shop</CardTitle>
          <p className="text-muted-foreground">Calle Sella, 17, Local 2, 03570 Villajoyosa, Alicante</p>
        </CardHeader>
        <CardContent>
          <div className="aspect-w-16 aspect-h-9 rounded-md overflow-hidden border">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3129.563385220674!2d-0.239634!3d38.508569!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0xd623971e4e11e8b%3A0x1b4b3b1a7a02c98c!2sC.%20Sella%2C%2017%2C%2003570%20La%20Vila%20Joiosa%2C%20Alicante!5e0!3m2!1ses!2ses!4v1678886400000"
              width="100%"
              height="450"
              style={{ border: 0 }}
              allowFullScreen={true}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="Ubicación de RCN Barber Shop"
            ></iframe>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

    