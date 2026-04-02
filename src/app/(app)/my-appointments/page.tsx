
'use client';

import { useState, useEffect, useTransition } from 'react';
import { format, parseISO, add, parse } from 'date-fns';
import { es } from 'date-fns/locale';
import { getAppointmentsForUser, cancelAppointment } from '@/lib/actions/booking';
import type { Appointment } from '@/lib/types';
import { useAuth } from '@/hooks/use-auth';
import { useFirebase } from '@/hooks/use-firebase';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Loader2, X, CalendarPlus } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import Link from 'next/link';
import { getServiceDuration } from '@/lib/services';

const generateGoogleCalendarLink = (appointmentDate: Date, time: string, duration: number, service: string) => {
    const startTime = parse(time, 'HH:mm', appointmentDate);
    const endTime = add(startTime, { minutes: duration });
    
    const formatForGoogle = (date: Date) => {
      return format(date, "yyyyMMdd'T'HHmmss");
    };
  
    const url = new URL('https://www.google.com/calendar/render');
    url.searchParams.append('action', 'TEMPLATE');
    url.searchParams.append('text', `Cita en RCN Barber Shop: ${service}`);
    url.searchParams.append('dates', `${formatForGoogle(startTime)}/${formatForGoogle(endTime)}`);
    url.searchParams.append('details', `Tu cita para ${service} está confirmada.`);
    url.searchParams.append('location', 'RCN Barber Shop');
    return url.toString();
}

export default function MyAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [appointmentToCancel, setAppointmentToCancel] = useState<string | null>(null);
  const [isCancelling, startTransition] = useTransition();

  const { user } = useAuth();
  const { db } = useFirebase();
  const { toast } = useToast();

  useEffect(() => {
    async function loadAppointments() {
      if (!user || !db || user.phone === '611077997') {
          setIsLoading(false);
          return;
      };
      setIsLoading(true);
      try {
        const userAppointments = await getAppointmentsForUser(db, user.id);
        setAppointments(userAppointments);
      } catch (error) {
        console.error('Error loading user appointments:', error);
        toast({
          title: 'Error al cargar citas',
          description: 'No se pudieron cargar tus próximas citas.',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    }
    loadAppointments();
  }, [user, db]);

  const handleCancelClick = (id: string) => {
    setAppointmentToCancel(id);
  };

  const handleSaveToCalendar = (appt: Appointment) => {
    const calendarLink = generateGoogleCalendarLink(
        parseISO(appt.date),
        appt.time,
        getServiceDuration(appt.serviceType),
        appt.serviceType
    );
    window.open(calendarLink, '_blank');
  };

  const handleConfirmCancel = () => {
    if (appointmentToCancel) {
      startTransition(async () => {
        if (!db) return;
        const result = await cancelAppointment(db, appointmentToCancel);
        if (result.success) {
          setAppointments(prev => prev.filter(appt => appt.id !== appointmentToCancel));
          toast({
            title: 'Cita Cancelada',
            description: 'Tu cita ha sido cancelada correctamente.',
          });
        } else {
          toast({
            title: 'Error',
            description: result.error,
            variant: 'destructive',
          });
        }
        setAppointmentToCancel(null);
      });
    }
  };
  
  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-12">
        <div className="flex justify-between items-center mb-8">
            <div>
                <h1 className="text-3xl font-bold font-headline">Mis Citas</h1>
                <p className="text-muted-foreground">Aquí puedes ver y gestionar tus próximas citas.</p>
            </div>
             <Link href="/book">
                <Button>
                    <CalendarPlus className="mr-2 h-4 w-4" />
                    Reservar Nueva Cita
                </Button>
            </Link>
        </div>

        {appointments.length > 0 ? (
             <Card>
                <CardContent className="p-6 space-y-4">
                {appointments.map((appt) => (
                    <div
                    key={appt.id}
                    className="flex items-center justify-between p-4 rounded-lg bg-muted/50"
                    >
                    <div>
                        <p className="font-semibold">{appt.serviceType}</p>
                        <p className="text-sm text-muted-foreground">
                        {format(parseISO(appt.date), "EEEE, d 'de' MMMM, yyyy", { locale: es })} a las {appt.time}
                        </p>
                    </div>
                    <div className="flex items-center">
                        <Button variant="ghost" size="icon" onClick={() => handleSaveToCalendar(appt)} aria-label="Guardar en Calendario">
                            <CalendarPlus className="h-5 w-5 text-primary" />
                        </Button>
                        <AlertDialog open={appointmentToCancel === appt.id} onOpenChange={(isOpen) => !isOpen && setAppointmentToCancel(null)}>
                            <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" onClick={() => handleCancelClick(appt.id)} aria-label="Cancelar Cita">
                                    <X className="h-5 w-5 text-destructive" />
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>¿Confirmas la cancelación?</AlertDialogTitle>
                                <AlertDialogDescription>
                                Esta acción no se puede deshacer. Tu cita será cancelada.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Volver</AlertDialogCancel>
                                <AlertDialogAction onClick={handleConfirmCancel} disabled={isCancelling} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                {isCancelling ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                Confirmar Cancelación
                                </AlertDialogAction>
                            </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </div>
                    </div>
                ))}
                </CardContent>
            </Card>
        ) : (
            <div className="text-center py-16 border-dashed border-2 rounded-lg bg-card">
                <h2 className="text-xl font-semibold">No tienes citas próximas</h2>
                <p className="text-muted-foreground mt-2">¿Listo para tu próximo corte? Reserva una cita ahora.</p>
                <Link href="/book" className="mt-4 inline-block">
                    <Button>Reservar Cita</Button>
                </Link>
            </div>
        )}
    </div>
  );
}
