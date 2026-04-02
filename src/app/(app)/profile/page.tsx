'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useState } from 'react';
import { Loader2, ArrowLeft } from 'lucide-react';
import { updateUser } from '@/lib/actions/users';
import { useFirebase } from '@/hooks/use-firebase';
import Link from 'next/link';

const profileFormSchema = z.object({
  name: z.string().min(2, { message: 'El nombre es obligatorio' }),
  lastName: z.string().min(2, { message: 'El apellido es obligatorio' }),
  phone: z.string().min(9, { message: 'El número de teléfono es obligatorio' }),
  email: z.string().email({ message: 'Email no válido' }).optional().or(z.literal('')),
  address: z.string().optional(),
  dni: z.string().optional(),
  poblacion: z.string().optional(),
  provincia: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export default function ProfilePage() {
  const { user, login } = useAuth();
  const { toast } = useToast();
  const { db } = useFirebase();
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: '',
      lastName: '',
      phone: '',
      email: '',
      address: '',
      dni: '',
      poblacion: '',
      provincia: '',
    },
  });

  useEffect(() => {
    if (user) {
      form.reset({
        name: user.name,
        lastName: user.lastName,
        phone: user.phone,
        email: user.email || '',
        address: user.address || '',
        dni: user.dni || '',
        poblacion: user.poblacion || '',
        provincia: user.provincia || '',
      });
    }
  }, [user, form]);
  
  const onSubmit = async (data: ProfileFormValues) => {
    if (!user || !db) return;
    setIsSaving(true);
    const result = await updateUser(db, user.id, data);
    if (result.success && result.user) {
        login({...user, ...result.user}); // This updates localStorage and context state
        toast({
          title: 'Perfil Actualizado',
          description: 'Tu información ha sido guardada exitosamente.',
        });
    } else {
        toast({
            title: 'Error',
            description: result.error || 'No se pudo actualizar el perfil.',
            variant: 'destructive',
        });
    }
    setIsSaving(false);
  };

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const isManager = user.phone === '611077997';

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
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle>Mi Perfil</CardTitle>
          <CardDescription>Gestiona tu información personal.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Apellidos</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Número de teléfono</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField
                  control={form.control}
                  name="dni"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>DNI (Opcional)</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="p. ej. 12345678A" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Dirección (Opcional)</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="p. ej. C/ Falsa, 123, 1ºA" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="poblacion"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Población (Opcional)</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="p. ej. Madrid" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="provincia"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Provincia (Opcional)</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="p. ej. Madrid" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={isSaving}>
                 {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                 Guardar Cambios
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

    