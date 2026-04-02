'use client';

import Image from 'next/image';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState, useTransition, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/use-auth';
import { findUserByPhone, createUser } from '@/lib/actions/auth';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useFirebase } from '@/hooks/use-firebase';
import { Checkbox } from '@/components/ui/checkbox';
import Link from 'next/link';

const phoneFormSchema = z.object({
  phone: z.string().min(9, { message: 'El número de teléfono debe tener al menos 9 dígitos.' }),
});

const signupFormSchema = z.object({
  name: z.string().min(2, { message: 'El nombre es obligatorio.' }),
  lastName: z.string().min(2, { message: 'El apellido es obligatorio.' }),
  phone: z.string().min(9, { message: 'El número de teléfono debe tener al menos 9 dígitos.' }),
  email: z.string().email({ message: 'Dirección de correo electrónico no válida.' }).optional().or(z.literal('')),
  privacyPolicy: z.boolean().refine(val => val === true, {
    message: 'Debes aceptar la política de privacidad.',
  }),
});

type PhoneFormValues = z.infer<typeof phoneFormSchema>;
type SignupFormValues = z.infer<typeof signupFormSchema>;

export default function Home() {
  const router = useRouter();
  const { login } = useAuth();
  const { toast } = useToast();
  const { db } = useFirebase();

  const [formStep, setFormStep] = useState<'phone' | 'signup'>('phone');
  const [isPending, startTransition] = useTransition();
  const [phoneForSignup, setPhoneForSignup] = useState('');

  const phoneForm = useForm<PhoneFormValues>({
    resolver: zodResolver(phoneFormSchema),
    defaultValues: { phone: '' },
  });

  const signupForm = useForm<SignupFormValues>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: { name: '', lastName: '', phone: '', email: '', privacyPolicy: false },
  });

  const handlePhoneSubmit = async (data: PhoneFormValues) => {
    if (!db) return;
    startTransition(async () => {
      // Normalize phone number: remove spaces and +34 prefix
      let normalizedPhone = data.phone.replace(/\s+/g, '');
      if (normalizedPhone.startsWith('+34')) {
        normalizedPhone = normalizedPhone.substring(3);
      }

      const user = await findUserByPhone(db, normalizedPhone);
      if (user) {
        login(user);
        toast({
          title: user.phone === '611077997' ? '¡Bienvenido, Gestor!' : '¡Bienvenido de nuevo!',
          description: 'Has iniciado sesión correctamente.',
        });
        router.push(user.phone === '611077997' ? '/admin/appointments' : '/book');
      } else {
        setPhoneForSignup(normalizedPhone);
        setFormStep('signup');
      }
    });
  };
  
  useEffect(() => {
    if (formStep === 'signup') {
        signupForm.reset({
            name: '',
            lastName: '',
            phone: phoneForSignup,
            email: '',
            privacyPolicy: false
        });
    }
  }, [formStep, signupForm, phoneForSignup]);

  const handleSignupSubmit = async (data: SignupFormValues) => {
    if (!db) return;
    startTransition(async () => {
      const result = await createUser(db, data);
      if (result.success && result.user) {
        login(result.user);
        toast({
          title: '¡Cuenta Creada!',
          description: 'Bienvenido a RCN Barber Shop.',
        });
        router.push('/book');
      } else {
        toast({
          title: 'Error',
          description: result.error || 'No se pudo crear tu cuenta. Es posible que el teléfono ya esté en uso.',
          variant: 'destructive',
        });
      }
    });
  };
  
  const heroImage = PlaceHolderImages.find(p => p.id === 'hero');

  return (
    <div className="w-full min-h-screen relative flex items-center justify-center p-4">
       {heroImage && (
         <>
            <Image
                src={heroImage.imageUrl}
                alt={heroImage.description}
                fill
                className="object-cover"
                data-ai-hint={heroImage.imageHint}
            />
            <div className="absolute inset-0 bg-black/50 z-10" />
         </>
        )}
      <div className="relative z-20 w-full max-w-sm">
        {formStep === 'phone' ? (
           <div className="text-white space-y-6 text-center">
             <div>
                <h1 className="text-xl font-bold">Bienvenido</h1>
                <p className="text-sm text-white/80 mx-auto">
                  Introduce tu teléfono para reservar o gestionar tus citas
                </p>
            </div>
            
              <Form {...phoneForm}>
                <form onSubmit={phoneForm.handleSubmit(handlePhoneSubmit)} className="grid gap-4">
                  <div className="w-full max-w-[200px] mx-auto">
                    <FormField
                      control={phoneForm.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="sr-only">Número de teléfono</FormLabel>
                          <FormControl>
                            <Input {...field} className="h-10 bg-white/10 border-white/20 text-white placeholder:text-white/60 focus:bg-white/20 text-center" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="w-full max-w-[200px] mx-auto">
                    <Button type="submit" className="w-full h-10 bg-white/90 text-black hover:bg-white" disabled={isPending || !db}>
                      {(isPending || !db) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Continuar
                    </Button>
                  </div>
                </form>
              </Form>
          </div>
        ) : (
          <div className="text-white space-y-4 text-center">
            <div>
              <h1 className="text-xl font-bold">Crea tu cuenta</h1>
              <p className="text-sm text-white/80 max-w-xs mx-auto">
                ¡Bienvenido! Rellena tus datos para empezar.
              </p>
            </div>
              <Form {...signupForm}>
                <form onSubmit={signupForm.handleSubmit(handleSignupSubmit)} className="space-y-3">
                  <FormField
                      control={signupForm.control}
                      name="name"
                      render={({ field }) => (
                      <FormItem>
                          <FormLabel>Nombre</FormLabel>
                          <FormControl>
                          <Input placeholder="John" {...field} className="h-9 bg-white/10 border-white/20 text-white" />
                          </FormControl>
                          <FormMessage/>
                      </FormItem>
                      )}
                  />
                    <FormField
                        control={signupForm.control}
                        name="lastName"
                        render={({ field }) => (
                        <FormItem>
                            <FormLabel>Apellido</FormLabel>
                            <FormControl>
                            <Input placeholder="Doe" {...field} className="h-9 bg-white/10 border-white/20 text-white" />
                            </FormControl>
                            <FormMessage/>
                        </FormItem>
                        )}
                    />
                  <FormField
                    control={signupForm.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Número de teléfono</FormLabel>
                        <FormControl>
                          <Input {...field} className="h-9 bg-white/10 border-white/20 text-white" />
                        </FormControl>
                        <FormMessage/>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={signupForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email (Opcional)</FormLabel>
                        <FormControl>
                          <Input placeholder="john.doe@example.com" {...field} className="h-9 bg-white/10 border-white/20 text-white" />
                        </FormControl>
                        <FormMessage/>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={signupForm.control}
                    name="privacyPolicy"
                    render={({ field }) => (
                      <FormItem className="flex flex-col items-start space-y-2 pt-2">
                         <div className='flex flex-row items-center space-x-2'>
                             <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                className="border-white data-[state=checked]:bg-white data-[state=checked]:text-black"
                              />
                            </FormControl>
                            <FormLabel className="text-sm !mt-0 text-white/80">He leído y acepto la política de privacidad.</FormLabel>
                         </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Dialog>
                    <DialogTrigger asChild>
                       <Button variant="link" className="text-white/80 h-auto p-0" type="button">
                            Ver política de privacidad
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px] bg-background text-foreground">
                        <DialogHeader>
                            <DialogTitle className="text-2xl font-bold font-headline">Política de privacidad – RCN Barber Shop</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-4">
                             <div>
                              <h3 className="font-semibold">Responsable del tratamiento</h3>
                              <p>RCN Barber Shop</p>
                              <p>Calle Sella 17, Villajoyosa Alicante</p>
                              <p>Email de contacto: barberrcn@gmail.com</p>
                            </div>
                            <div>
                              <h3 className="font-semibold">Datos recogidos</h3>
                              <p>
                                A través del sistema de citas se recogen los siguientes datos personales: nombre, número de teléfono y,
                                en su caso, correo electrónico.
                              </p>
                            </div>
                            <div>
                              <h3 className="font-semibold">Finalidad del tratamiento</h3>
                              <p>Los datos se utilizan exclusivamente para:</p>
                              <ul className="list-disc list-inside pl-4">
                                <li>Gestionar y confirmar citas.</li>
                                <li>Contactar con el cliente en relación con su cita (cambios, cancelaciones o recordatorios).</li>
                              </ul>
                            </div>
                            <div>
                              <h3 className="font-semibold">Base legal</h3>
                              <p>
                                La base legal para el tratamiento de los datos es el consentimiento del usuario y la ejecución del
                                servicio solicitado.
                              </p>
                            </div>
                            <div>
                              <h3 className="font-semibold">Cesión de datos</h3>
                              <p>RCN Barber Shop no cede datos personales a terceros, salvo obligación legal.</p>
                            </div>
                            <div>
                              <h3 className="font-semibold">Plazo de conservación</h3>
                              <p>
                                Los datos se conservarán mientras exista relación comercial y durante el tiempo necesario para cumplir
                                obligaciones legales.
                              </p>
                            </div>
                            <div>
                              <h3 className="font-semibold">Derechos del usuario</h3>
                              <p>
                                El cliente puede ejercer los derechos de acceso, rectificación, supresión, oposición, limitación y
                                portabilidad enviando una solicitud al email indicado.
                              </p>
                            </div>
                            <div>
                              <h3 className="font-semibold">Medidas de seguridad</h3>
                              <p>
                                RCN Barber Shop adopta las medidas técnicas y organizativas necesarias para garantizar la seguridad de
                                los datos personales.
                              </p>
                            </div>
                        </div>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button type="button">Volver</Button>
                            </DialogClose>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
                  
                  <div className="flex gap-3 pt-2">
                     <Button type="button" variant="outline" className="w-full bg-transparent border-white/20 hover:bg-white/10" onClick={() => setFormStep('phone')}>Volver</Button>
                     <Button type="submit" className="w-full bg-white/90 text-black hover:bg-white" disabled={isPending || !db || !signupForm.watch('privacyPolicy')}>
                       {(isPending || !db) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                       Crear cuenta
                     </Button>
                  </div>
                </form>
              </Form>
          </div>
        )}
      </div>
    </div>
  );
}
