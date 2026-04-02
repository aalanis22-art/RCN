
'use client';

import { useState, useMemo, useEffect, useTransition } from 'react';
import { SimpleCalendar } from '@/components/ui/simple-calendar';
import { add, format, parse, isBefore, isSameDay, startOfDay, isValid, parseISO, isAfter } from 'date-fns';
import { es } from 'date-fns/locale';
import {
  getAppointmentsForDay,
  getBusinessSettings,
  createAppointment,
  getAppointmentsForUser,
  cancelAppointment,
  addToWaitingList,
} from '@/lib/actions/booking';
import { findUserByPhone } from '@/lib/actions/auth';
import type { Appointment, BusinessSettings, User } from '@/lib/types';
import { useAuth } from '@/hooks/use-auth';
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
import { Loader2, X, ArrowLeft, CalendarPlus, Phone, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ToastAction } from '@/components/ui/toast';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useFirebase } from '@/hooks/use-firebase';
import Link from 'next/link';
import { getServiceDuration, serviceNames as services } from '@/lib/services';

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

function UpcomingAppointments({
  appointments,
  onCancel,
}: {
  appointments: Appointment[];
  onCancel: (id: string) => void;
}) {
  const [isCancelling, startTransition] = useTransition();
  const [appointmentToCancel, setAppointmentToCancel] = useState<string | null>(null);

  const handleCancelClick = (id: string) => {
    setAppointmentToCancel(id);
  };

  const handleConfirmCancel = () => {
    if (appointmentToCancel) {
      startTransition(async () => {
        await onCancel(appointmentToCancel);
        setAppointmentToCancel(null);
      });
    }
  };

  const handleSaveToCalendar = (appt: Appointment) => {
    if (!appt.date || !appt.time) return;
    const calendarLink = generateGoogleCalendarLink(
        parseISO(appt.date),
        appt.time,
        getServiceDuration(appt.serviceType),
        appt.serviceType
    );
    window.open(calendarLink, '_blank');
  };

  if (appointments.length === 0) {
    return null;
  }

  return (
    <div className="w-full max-w-4xl mx-auto mb-8">
       <Card>
        <CardHeader>
          <CardTitle>Tus Próximas Citas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {appointments.map((appt) => (
            <div
              key={appt.id}
              className="flex items-center justify-between p-3 rounded-md bg-muted/50"
            >
              <div>
                 <p className="font-semibold">{appt.serviceType}</p>
                <p className="text-sm text-muted-foreground">
                  {appt.date && appt.time ? format(parseISO(appt.date), "EEEE, d 'de' MMMM, yyyy", { locale: es }) + ` a las ${appt.time}` : 'Fecha y hora por confirmar'}
                </p>
              </div>
              <div className="flex items-center">
                 <Button variant="ghost" size="icon" onClick={() => handleSaveToCalendar(appt)} aria-label="Guardar en Calendario" disabled={!appt.date || !appt.time}>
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
    </div>
  );
}

const adminBookingSchema = z.object({
  name: z.string().min(2, { message: 'El nombre es obligatorio.' }),
  lastName: z.string().min(2, { message: 'El apellido es obligatorio.' }),
  phone: z.string().min(9, { message: 'El teléfono es obligatorio.' }),
  email: z.string().email({ message: 'Email no válido' }).optional().or(z.literal('')),
});

const forceBookingSchema = adminBookingSchema.extend({
  date: z.string().min(1, 'La fecha es obligatoria.'),
  time: z.string().min(1, 'La hora es obligatoria.'),
});

type AdminBookingFormValues = z.infer<typeof adminBookingSchema>;
type ForceBookingFormValues = z.infer<typeof forceBookingSchema>;

export default function BookPage() {
  const [step, setStep] = useState<'service' | 'datetime'>('service');
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [selectedShift, setSelectedShift] = useState<'morning' | 'afternoon' | null>(null);
  const [dayAppointments, setDayAppointments] = useState<Appointment[]>([]);
  const [userAppointments, setUserAppointments] = useState<Appointment[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBooking, setIsBooking] = useState(false);
  const [isConfirmOpen, setConfirmOpen] = useState(false);
  const [isAdminBookingOpen, setAdminBookingOpen] = useState(false);
  const [isWaitingListOpen, setWaitingListOpen] = useState(false);
  const [isForceBookingOpen, setForceBookingOpen] = useState(false);
  const [isSearchingClient, setIsSearchingClient] = useState(false);
  
  const { user } = useAuth();
  const { db } = useFirebase();
  const { toast } = useToast();

  const adminBookingForm = useForm<AdminBookingFormValues>({
    resolver: zodResolver(adminBookingSchema),
    defaultValues: {
      name: '',
      lastName: '',
      phone: '',
      email: '',
    },
  });

  const forceBookingForm = useForm<ForceBookingFormValues>({
      resolver: zodResolver(forceBookingSchema),
      defaultValues: {
          name: '',
          lastName: '',
          phone: '',
          email: '',
          date: format(new Date(), 'yyyy-MM-dd'),
          time: '',
      },
  });
  
  const handleServiceSelect = (service: string) => {
    setSelectedService(service);
    setStep('datetime');
  };

  const handleBackToServiceSelection = () => {
      setStep('service');
      setSelectedService(null);
      setSelectedTime(null);
  };


  useEffect(() => {
    async function fetchData() {
      if (!db) return;
      setIsLoading(true);
      
      // Fetch user appointments regardless of the step to check for active appointments.
      const userAppointmentsPromise = user && user.phone !== '611077997' 
        ? getAppointmentsForUser(db, user.id) 
        : Promise.resolve([]);
      
      const settingsPromise = getBusinessSettings(db);
      
      const dayAppointmentsPromise = date && step === 'datetime'
        ? getAppointmentsForDay(db, format(date, 'yyyy-MM-dd'))
        : Promise.resolve([]);

      const [fetchedSettings, fetchedDayAppointments, fetchedUserAppointments] = await Promise.all([
        settingsPromise,
        dayAppointmentsPromise,
        userAppointmentsPromise
      ]);
      
      setSettings(fetchedSettings);
      if (step === 'datetime') {
          setDayAppointments(fetchedDayAppointments);
      }
      setUserAppointments(fetchedUserAppointments);
      
      setIsLoading(false);
    }
    fetchData();
  }, [date, user, db, step]);
  
  const today = startOfDay(new Date());

  const { closedDays, isDayClosed } = useMemo(() => {
    if (!settings) return { closedDays: [], isDayClosed: () => false };

    const closureDates = settings.specialClosures.map(d => {
        const parsedDate = parse(d, 'yyyy-MM-dd', new Date());
        return isValid(parsedDate) ? startOfDay(parsedDate) : null;
    }).filter(d => d !== null) as Date[];

    const closedWeekDays = Object.entries(settings.days)
      .filter(([, daySetting]) => !daySetting.isOpen)
      .map(([dayName]) => {
        const dayMap: { [key: string]: number } = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
        return dayMap[dayName];
      });

    const isClosed = (day: Date) => {
        const dayOfWeek = day.getDay();
        if (closedWeekDays.includes(dayOfWeek)) return true;
        if (closureDates.some(closureDate => isSameDay(closureDate, day))) return true;
        return false;
    }
    
    const allClosedDays = [...closureDates, { dayOfWeek: closedWeekDays }];
  
    return { closedDays: allClosedDays, isDayClosed: isClosed };
  }, [settings]);

  const timeSlots = useMemo(() => {
    if (!date || !settings || isDayClosed(date) || !selectedService) return [];

    const isNewLogicActive = isAfter(startOfDay(date), new Date('2026-03-29'));
    const serviceDurationForSelected = getServiceDuration(selectedService);

    const bookedSlots = dayAppointments.map(appt => {
        const start = parse(appt.time!, 'HH:mm', date);
        const duration = getServiceDuration(appt.serviceType);
        const end = add(start, { minutes: duration });
        return { start, end };
    });

    let potentialSlots: Date[] = [];
    const dayOfWeek = format(date, 'eeee').toLowerCase();
    const daySettings = settings.days[dayOfWeek as keyof BusinessSettings['days']];
    if (!daySettings.isOpen) return [];

    if (isNewLogicActive) {
        // NEW LOGIC: Fixed 45-minute intervals from March 30, 2026
        const interval = 45;
        const addSlotsForShift = (shift: { isOpen: boolean; start: string; end: string }) => {
            if (!shift.isOpen || !shift.start || !shift.end) return;
            
            let slot = parse(shift.start, 'HH:mm', date);
            const endOfShift = parse(shift.end, 'HH:mm', date);
            
            while (isBefore(slot, endOfShift)) {
                potentialSlots.push(new Date(slot));
                slot = add(slot, { minutes: interval });
            }
        };

        addSlotsForShift(daySettings.morning);
        addSlotsForShift(daySettings.afternoon);

    } else {
        // OLD LOGIC: Dynamic intervals based on settings
        const interval = settings.serviceDuration;
        const addSlotsForShift = (shift: { isOpen: boolean; start: string; end: string }) => {
            if (!shift.isOpen || !shift.start || !shift.end) return;
            
            let slot = parse(shift.start, 'HH:mm', date);
            const endOfShift = parse(shift.end, 'HH:mm', date);
            
            while (true) {
                const potentialEnd = add(slot, { minutes: serviceDurationForSelected });
                if (isBefore(endOfShift, potentialEnd)) {
                    break;
                }
                potentialSlots.push(new Date(slot));
                slot = add(slot, { minutes: interval });
            }
        };
        addSlotsForShift(daySettings.morning);
        addSlotsForShift(daySettings.afternoon);
    }
    
    const now = new Date();
    const isToday = isSameDay(date, now);

    const availableSlots = potentialSlots.filter(potentialStart => {
        if (isToday && isBefore(potentialStart, now)) {
            return false;
        }

        const potentialEnd = add(potentialStart, { minutes: serviceDurationForSelected });

        const overlapsWithBooked = bookedSlots.some(({ start, end }) => {
            return isBefore(potentialStart, end) && isBefore(start, potentialEnd);
        });

        if (overlapsWithBooked) {
            return false;
        }
        
        return true;
    });

    return availableSlots.map(slot => format(slot, 'HH:mm'));

  }, [date, settings, dayAppointments, isDayClosed, selectedService]);

  const filteredTimeSlots = useMemo(() => {
    if (!selectedShift) {
      return [];
    }
  
    if (selectedShift === 'morning') {
      return timeSlots.filter(time => parse(time,'HH:mm', new Date()).getHours() < 14);
    }
  
    if (selectedShift === 'afternoon') {
      return timeSlots.filter(time => parse(time,'HH:mm', new Date()).getHours() >= 14);
    }
  
    return [];
  }, [timeSlots, selectedShift, date]);


  const handleBookAppointment = async (customerData?: AdminBookingFormValues) => {
    if (!date || !selectedTime || !selectedService || !user || !settings || !db) return;
    setIsBooking(true);
    setConfirmOpen(false);
    setAdminBookingOpen(false);

    try {
      const isUserAdmin = user.phone === '611077997';
      
      const appointmentPayload = {
        userId: isUserAdmin ? undefined : user.id, // Let backend handle user creation/finding for admin
        customerName: isUserAdmin && customerData ? customerData.name : `${user.name}`,
        customerLastName: isUserAdmin && customerData ? customerData.lastName : `${user.lastName}`,
        date: format(date, 'yyyy-MM-dd'),
        time: selectedTime,
        serviceType: selectedService,
        customerEmail: isUserAdmin && customerData ? customerData.email : user.email,
        customerPhoneNumber: isUserAdmin && customerData ? customerData.phone : user.phone,
      };

      const result = await createAppointment(db, appointmentPayload as any);

      if (result.success && result.appointment) {
        setDayAppointments(prev => [...prev, result.appointment!]);

        if (user.phone !== '611077997') {
            setUserAppointments(prev => [...prev, result.appointment!]);
        }
        
        setSelectedTime(null);
        
        const calendarLink = generateGoogleCalendarLink(date, selectedTime, getServiceDuration(result.appointment.serviceType), result.appointment.serviceType);

        toast({
          title: '¡Cita Reservada!',
          description: `La cita para ${result.appointment.customerName} (${result.appointment.serviceType}) está programada para el ${format(date, "d 'de' MMMM", { locale: es })} a las ${selectedTime}.`,
          action: (
            <ToastAction altText="Guardar en Calendario" onClick={() => window.open(calendarLink, '_blank')}>
              Guardar en Calendario
            </ToastAction>
          ),
        });
        adminBookingForm.reset();

      } else {
        throw new Error(result.error || 'No se pudo reservar la cita');
      }
    } catch (error) {
      console.error('Error in handleBookAppointment:', error);
      toast({
        title: 'Error en la reserva',
        description: (error as Error).message,
        variant: 'destructive',
      });
    } finally {
      setIsBooking(false);
    }
  };

  const handleForceBookingSubmit = async (data: ForceBookingFormValues) => {
      if (!selectedService || !user || !settings || !db) return;
      setIsBooking(true);
      setForceBookingOpen(false);

      try {
          const appointmentPayload = {
              userId: undefined,
              customerName: data.name,
              customerLastName: data.lastName,
              date: data.date,
              time: data.time,
              serviceType: selectedService,
              customerEmail: data.email,
              customerPhoneNumber: data.phone,
          };

          const result = await createAppointment(db, appointmentPayload as any);

          if (result.success && result.appointment) {
              if (date && isSameDay(date, parseISO(result.appointment.date!))) {
                  setDayAppointments(prev => [...prev, result.appointment!]);
              }
              
              toast({
                  title: '¡Cita Forzada Creada!',
                  description: `La cita para ${result.appointment.customerName} (${result.appointment.serviceType}) está programada para el ${format(parseISO(data.date), "d 'de' MMMM", { locale: es })} a las ${data.time}.`,
              });
              forceBookingForm.reset();
          } else {
              throw new Error(result.error || 'No se pudo forzar la cita');
          }
      } catch (error) {
          console.error('Error in handleForceBookingSubmit:', error);
          toast({
              title: 'Error al forzar cita',
              description: (error as Error).message,
              variant: 'destructive',
          });
      } finally {
          setIsBooking(false);
      }
  };

    const handleWaitingListSubmit = async (customerData: AdminBookingFormValues) => {
        if (!selectedService || !db) return;

        setIsBooking(true);
        setWaitingListOpen(false);

        try {
            const payload = {
              customerName: customerData.name,
              customerLastName: customerData.lastName,
              serviceType: selectedService,
              customerEmail: customerData.email,
              customerPhoneNumber: customerData.phone,
            };
            const result = await addToWaitingList(db, payload as any);

            if (result.success && result.appointment) {
              toast({
                title: 'Cliente añadido a la lista de espera',
                description: `${result.appointment.customerName} está ahora en la lista "Llamar en hueco".`,
              });
              adminBookingForm.reset();
            } else {
              throw new Error(result.error || 'No se pudo añadir a la lista de espera.');
            }
        } catch (error) {
          console.error('Error in handleWaitingListSubmit:', error);
          toast({
            title: 'Error',
            description: (error as Error).message,
            variant: 'destructive',
          });
        } finally {
          setIsBooking(false);
        }
    };

  const handleCancelAppointment = async (id: string) => {
    if (!db) return;
    const result = await cancelAppointment(db, id);
    if (result.success) {
      setUserAppointments(prev => prev.filter(appt => appt.id !== id));
      // Also update dayAppointments if the cancelled appointment was for the selected day
      if (date && result.cancelledDate && isSameDay(date, parse(result.cancelledDate, 'yyyy-MM-dd', new Date()))) {
        setDayAppointments(prev => prev.filter(appt => appt.id !== id));
      }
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
  };

  const handleBookingTrigger = () => {
    if (user?.phone === '611077997') {
      adminBookingForm.reset();
      setAdminBookingOpen(true);
    } else {
      setConfirmOpen(true);
    }
  };

  const handlePhoneBlur = async (e: React.FocusEvent<HTMLInputElement>, formType: 'admin' | 'force' | 'waitlist') => {
    if (!db) return;
    const phone = e.target.value;
    if (phone.length >= 9) {
      setIsSearchingClient(true);
      try {
        const client = await findUserByPhone(db, phone);
        const formInstance = formType === 'force' ? forceBookingForm : adminBookingForm;

        if (client) {
          formInstance.setValue('name', client.name, { shouldValidate: true });
          formInstance.setValue('lastName', client.lastName, { shouldValidate: true });
          formInstance.setValue('email', client.email || '', { shouldValidate: true });
          toast({
            title: 'Cliente Encontrado',
            description: `Datos de ${client.name} ${client.lastName} cargados.`,
          });
        } else {
          // Clear fields if no user is found, except for the phone
          formInstance.setValue('name', '');
          formInstance.setValue('lastName', '');
          formInstance.setValue('email', '');
          toast({
            title: 'Cliente Nuevo',
            description: 'Introduce los datos para registrar a este nuevo cliente.',
          });
        }
      } catch (error) {
        console.error('Error in handleBookingTrigger:', error);
        toast({
          title: 'Error de Búsqueda',
          description: 'No se pudo buscar al cliente.',
          variant: 'destructive',
        });
      } finally {
        setIsSearchingClient(false);
      }
    }
  };

  const hasReachedAppointmentLimit = user && user.phone !== '611077997' && userAppointments.length >= 3;
  const isUserBlocked = user?.isBlocked;

  return (
    <div className="container mx-auto py-8 px-4">
       {user?.phone === '611077997' && (
        <div className="mb-8">
          <Link href="/admin/appointments">
            <Button variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Volver al Panel
            </Button>
          </Link>
        </div>
      )}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold font-headline">Reserva tu Cita</h1>
        {!hasReachedAppointmentLimit && !isUserBlocked && (
          <p className="text-muted-foreground">
            {step === 'service' ? 'Selecciona un Servicio' : `${selectedService}`}
          </p>
        )}
      </div>

      {user && user.phone !== '611077997' && (
        <UpcomingAppointments appointments={userAppointments} onCancel={handleCancelAppointment} />
      )}
      
      {isUserBlocked ? (
        <Card className="max-w-2xl mx-auto mt-8">
            <CardHeader>
                <CardTitle>Citas Próximas</CardTitle>
            </CardHeader>
            <CardContent>
                <p className="text-muted-foreground">
                No tenemos citas a la vista. Por favor, contacta con nosotros por teléfono o WhatsApp en el <a href="https://wa.me/34611021188" target="_blank" rel="noopener noreferrer" className="text-primary underline font-semibold">611021188</a> para agilizar tu proxima cita.
                </p>
            </CardContent>
        </Card>
      ) : hasReachedAppointmentLimit ? (
        <Card className="max-w-2xl mx-auto mt-8">
          <CardHeader>
            <CardTitle>Ya tienes 3 citas reservadas</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Has alcanzado el límite de 3 citas activas. Para reservar una nueva, primero debes cancelar alguna de las existentes.
            </p>
             <p className="mt-4 text-muted-foreground">
              Puedes gestionar tus citas en la sección <Link href="/my-appointments" className="text-primary underline">Mis Citas</Link>.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {step === 'service' && (
            <div className="max-w-2xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
              {services.map((service) => (
                <Card
                  key={service}
                  className="cursor-pointer hover:bg-accent transition-colors"
                  onClick={() => handleServiceSelect(service)}
                >
                  <CardHeader>
                    <CardTitle className="text-lg">{service}</CardTitle>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}
          
          {step === 'datetime' && (
            <div className="max-w-md mx-auto space-y-8">
              <div className="flex justify-center">
                <Button variant="outline" onClick={handleBackToServiceSelection}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Cambiar Servicio
                </Button>
              </div>
              <div className="flex justify-center w-full">
                <SimpleCalendar
                  selected={date}
                  onSelect={(newDate) => {
                    if (newDate) {
                      setDate(newDate);
                      setSelectedTime(null);
                      setSelectedShift(null);
                    }
                  }}
                  modifiers={{
                      closed: closedDays,
                  }}
                />
              </div>
              <div className="space-y-4 w-full">
                <h3 className="text-lg font-semibold text-center">
                  Horas disponibles para {date ? format(date, "d 'de' MMMM 'de' yyyy", { locale: es }) : '...'}
                </h3>

                <div className="flex justify-center gap-2">
                    <Button
                        variant={selectedShift === 'morning' ? 'default' : 'outline'}
                        onClick={() => setSelectedShift(prev => prev === 'morning' ? null : 'morning')}
                        disabled={isLoading || timeSlots.length === 0}
                    >
                        Mañana
                    </Button>
                    <Button
                        variant={selectedShift === 'afternoon' ? 'default' : 'outline'}
                        onClick={() => setSelectedShift(prev => prev === 'afternoon' ? null : 'afternoon')}
                        disabled={isLoading || timeSlots.length === 0}
                    >
                        Tarde
                    </Button>
                </div>

                {isLoading ? (
                  <div className="flex justify-center items-center h-48">
                    <Loader2 className="h-8 w-8 animate-spin text-primary"/>
                  </div>
                ) : filteredTimeSlots.length > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {filteredTimeSlots.map((time) => (
                      <Button
                        key={time}
                        variant={selectedTime === time ? 'default' : 'outline'}
                        onClick={() => setSelectedTime(time)}
                        className="transition-all duration-200 ease-in-out transform hover:scale-105"
                      >
                        {time}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground pt-4">
                    {(() => {
                        if (!date) return '';
                        if (isDayClosed(date)) return 'La barbería está cerrada este día.';
                        if (timeSlots.length === 0) return 'No hay horas disponibles para este día.';
                        if (selectedShift) return `No hay horas disponibles por la ${selectedShift === 'morning' ? 'mañana' : 'tarde'}.`;
                        return 'Selecciona un turno para ver los horarios disponibles.';
                    })()}
                  </p>
                )}
    
                <Button 
                  className="w-full mt-4" 
                  disabled={!selectedTime || isBooking}
                  onClick={handleBookingTrigger}
                >
                  {isBooking ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                  Reservar Ahora
                </Button>
                {user?.phone === '611077997' && (
                    <>
                        <Button
                            className="w-full mt-2"
                            variant="destructive"
                            onClick={() => {
                                forceBookingForm.reset({
                                    name: '',
                                    lastName: '',
                                    phone: '',
                                    email: '',
                                    date: format(date || new Date(), 'yyyy-MM-dd'),
                                    time: '',
                                });
                                setForceBookingOpen(true);
                            }}
                            disabled={isBooking}
                        >
                            <AlertTriangle className="mr-2 h-4 w-4" />
                            Forzar Hora
                        </Button>
                        <Button 
                        className="w-full mt-2" 
                        variant="secondary"
                        disabled={isBooking}
                        onClick={() => {
                            adminBookingForm.reset();
                            setWaitingListOpen(true);
                        }}
                        >
                        <Phone className="mr-2 h-4 w-4" />
                        Llamar en hueco
                        </Button>
                    </>
                )}
              </div>
            </div>
          )}
        </>
      )}


       <AlertDialog open={isConfirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirma tu reserva</AlertDialogTitle>
            <AlertDialogDescription>
              <span>
                Estás a punto de reservar una cita para <span className="font-semibold text-foreground">{selectedService}</span> el{' '}
                <span className="font-semibold text-foreground">{date && format(date, "d 'de' MMMM, yyyy", { locale: es })}</span> a las{' '}
                <span className="font-semibold text-foreground">{selectedTime}</span>.
              </span>
              <span className="mt-4 font-semibold text-destructive/90 block">
                Importante: No se podrán cancelar ni modificar citas con menos de 24 horas de antelación.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleBookAppointment()}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isAdminBookingOpen} onOpenChange={(isOpen) => {
        setAdminBookingOpen(isOpen);
        if (!isOpen) {
            adminBookingForm.reset();
        }
      }}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Reservar para Cliente</DialogTitle>
                <DialogDescription>
                    <span>
                        Introduce los datos del cliente para la cita de <span className="font-semibold text-foreground">{selectedService}</span> del {' '}
                        <span className="font-semibold text-foreground">{date && format(date, "d 'de' MMMM, yyyy", { locale: es })}</span> a las{' '}
                        <span className="font-semibold text-foreground">{selectedTime}</span>.
                    </span>
                    <span className="mt-4 font-semibold text-destructive/90 block">
                        Recuerda al cliente: No se podrán cancelar ni modificar citas con menos de 24 horas de antelación.
                    </span>
                </DialogDescription>
            </DialogHeader>
            <Form {...adminBookingForm}>
                <form onSubmit={adminBookingForm.handleSubmit(handleBookAppointment)} className="space-y-4">
                     <FormField
                        control={adminBookingForm.control}
                        name="phone"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Teléfono</FormLabel>
                                <FormControl>
                                    <div className="relative">
                                      <Input {...field} onBlur={(e) => handlePhoneBlur(e, 'admin')} />
                                      {isSearchingClient && <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin" />}
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <div className="grid grid-cols-2 gap-4">
                        <FormField
                            control={adminBookingForm.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Nombre</FormLabel>
                                    <FormControl>
                                        <Input placeholder="John" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={adminBookingForm.control}
                            name="lastName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Apellidos</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Doe" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                     <FormField
                        control={adminBookingForm.control}
                        name="email"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Email (Opcional)</FormLabel>
                                <FormControl>
                                    <Input placeholder="john.doe@example.com" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => {
                            setAdminBookingOpen(false);
                            adminBookingForm.reset();
                        }}>Cancelar</Button>
                        <Button type="submit" disabled={isBooking || isSearchingClient}>
                            {(isBooking || isSearchingClient) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Confirmar Reserva
                        </Button>
                    </DialogFooter>
                </form>
            </Form>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isWaitingListOpen} onOpenChange={(isOpen) => {
        setWaitingListOpen(isOpen);
        if (!isOpen) {
            adminBookingForm.reset();
        }
        }}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Añadir a "Llamar en hueco"</DialogTitle>
                <DialogDescription>
                    Introduce los datos del cliente para añadirlo a la lista de espera para el servicio de <span className="font-semibold text-foreground">{selectedService}</span>. Se le notificará si queda un hueco libre.
                </DialogDescription>
            </DialogHeader>
            <Form {...adminBookingForm}>
                <form onSubmit={adminBookingForm.handleSubmit(handleWaitingListSubmit)} className="space-y-4">
                     <FormField
                        control={adminBookingForm.control}
                        name="phone"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Teléfono</FormLabel>
                                <FormControl>
                                    <div className="relative">
                                      <Input {...field} onBlur={(e) => handlePhoneBlur(e, 'waitlist')} />
                                      {isSearchingClient && <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin" />}
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <div className="grid grid-cols-2 gap-4">
                        <FormField
                            control={adminBookingForm.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Nombre</FormLabel>
                                    <FormControl>
                                        <Input placeholder="John" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={adminBookingForm.control}
                            name="lastName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Apellidos</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Doe" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                     <FormField
                        control={adminBookingForm.control}
                        name="email"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Email (Opcional)</FormLabel>
                                <FormControl>
                                    <Input placeholder="john.doe@example.com" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => {
                            setWaitingListOpen(false);
                            adminBookingForm.reset();
                        }}>Cancelar</Button>
                        <Button type="submit" disabled={isBooking || isSearchingClient}>
                            {(isBooking || isSearchingClient) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Añadir a la lista
                        </Button>
                    </DialogFooter>
                </form>
            </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isForceBookingOpen} onOpenChange={(isOpen) => {
        setForceBookingOpen(isOpen);
        if (!isOpen) {
            forceBookingForm.reset();
        }
      }}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Forzar Cita</DialogTitle>
                <DialogDescription>
                    <span>
                        Introduce los datos del cliente y la fecha/hora para la cita de <span className="font-semibold text-foreground">{selectedService}</span>. Esta acción ignorará la disponibilidad.
                    </span>
                </DialogDescription>
            </DialogHeader>
            <Form {...forceBookingForm}>
                <form onSubmit={forceBookingForm.handleSubmit(handleForceBookingSubmit)} className="space-y-4">
                     <FormField
                        control={forceBookingForm.control}
                        name="phone"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Teléfono</FormLabel>
                                <FormControl>
                                    <div className="relative">
                                        <Input {...field} onBlur={(e) => handlePhoneBlur(e, 'force')} />
                                        {isSearchingClient && <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin" />}
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <div className="grid grid-cols-2 gap-4">
                        <FormField
                            control={forceBookingForm.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Nombre</FormLabel>
                                    <FormControl>
                                        <Input placeholder="John" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={forceBookingForm.control}
                            name="lastName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Apellidos</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Doe" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                     <FormField
                        control={forceBookingForm.control}
                        name="email"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Email (Opcional)</FormLabel>
                                <FormControl>
                                    <Input placeholder="john.doe@example.com" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <div className="grid grid-cols-2 gap-4">
                        <FormField
                            control={forceBookingForm.control}
                            name="date"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Fecha</FormLabel>
                                    <FormControl>
                                        <Input type="date" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={forceBookingForm.control}
                            name="time"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Hora</FormLabel>
                                    <FormControl>
                                        <Input type="time" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => {
                            setForceBookingOpen(false);
                            forceBookingForm.reset();
                        }}>Cancelar</Button>
                        <Button type="submit" disabled={isBooking || isSearchingClient}>
                            {(isBooking || isSearchingClient) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Confirmar Cita Forzada
                        </Button>
                    </DialogFooter>
                </form>
            </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

    



    