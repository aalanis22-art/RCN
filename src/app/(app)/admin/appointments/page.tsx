'use client';

import { useEffect, useState, useMemo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { getAllAppointments, cancelAppointmentByAdmin, getBusinessSettings, deleteAppointment, updateAppointment } from '@/lib/actions/booking';
import type { Appointment, BusinessSettings } from '@/lib/types';
import { format, isSameDay, startOfDay, parse, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2, Download, Plus, XCircle, ChevronDown, Trash2, Edit, CreditCard, Wallet, UserX, MoreVertical, Phone } from 'lucide-react';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { SimpleCalendar } from '@/components/ui/simple-calendar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useFirebase } from '@/hooks/use-firebase';
import { getServicePrice, serviceNames } from '@/lib/services';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

type ViewType = 'active' | 'completed' | 'cancelled' | 'failed' | 'waiting-list';

const editAppointmentSchema = z.object({
  date: z.string().min(1, 'La fecha es obligatoria.'),
  time: z.string().min(1, 'La hora es obligatoria.'),
  serviceType: z.string().min(1, 'El servicio es obligatorio.'),
});
type EditAppointmentFormValues = z.infer<typeof editAppointmentSchema>;

export default function AdminAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCancelling, setIsCancelling] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState<string | null>(null);
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [view, setView] = useState<ViewType>('active');
  const { db } = useFirebase();

  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [failureDialogOpen, setFailureDialogOpen] = useState<string | null>(null);
  
  const editForm = useForm<EditAppointmentFormValues>({
    resolver: zodResolver(editAppointmentSchema),
  });
  
  useEffect(() => {
    if (editingAppointment) {
      editForm.reset({
        date: editingAppointment.date || '',
        time: editingAppointment.time || '',
        serviceType: editingAppointment.serviceType,
      });
    }
  }, [editingAppointment, editForm]);

  useEffect(() => {
    async function loadData() {
      if (!db) return;
      setIsLoading(true);
      try {
        const [appts, fetchedSettings] = await Promise.all([
          getAllAppointments(db),
          getBusinessSettings(db)
        ]);
        setAppointments(appts);
        setSettings(fetchedSettings);
      } catch (error) {
        console.error('Error loading admin appointments data:', error);
        toast({
          title: 'Error al cargar datos',
          description: 'No se pudieron cargar las citas o la configuración.',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [db]);
  
  const { closedDays } = useMemo(() => {
    if (!settings) return { closedDays: [] };

    const closureDates = settings.specialClosures.map(d => startOfDay(parse(d, 'yyyy-MM-dd', new Date())));

    const closedWeekDays = Object.entries(settings.days)
      .filter(([, daySetting]) => !daySetting.isOpen)
      .map(([dayName]) => {
        const dayMap: { [key: string]: number } = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
        return dayMap[dayName];
      });

    const allClosedDays = [...closureDates, { dayOfWeek: closedWeekDays }];
    
    return { closedDays: allClosedDays };
  }, [settings]);

  const sortedAppointments = useMemo(() => {
    return [...appointments].sort((a, b) => {
      if (!a.date || !a.time) return 1;
      if (!b.date || !b.time) return -1;
      const dateA = parseISO(`${a.date}T${a.time}`);
      const dateB = parseISO(`${b.date}T${b.time}`);
      return dateA.getTime() - dateB.getTime();
    });
  }, [appointments]);

  const activeAppointments = useMemo(() => 
    sortedAppointments.filter(a => a.status === 'active'), 
    [sortedAppointments]
  );
  const completedAppointments = useMemo(() =>
    sortedAppointments.filter(a => a.status === 'completed'),
    [sortedAppointments]
  );
  const cancelledAppointments = useMemo(() => 
    sortedAppointments.filter(a => a.status === 'cancelled'), 
    [sortedAppointments]
  );
  const failedAppointments = useMemo(() =>
    sortedAppointments.filter(a => a.status === 'failed'),
    [sortedAppointments]
  );
  const waitingListAppointments = useMemo(() =>
    sortedAppointments.filter(a => a.status === 'waiting-list'),
    [sortedAppointments]
  );

  const appointmentCounts = useMemo(() => {
    const listToCount =
      view === 'active'
        ? activeAppointments
        : view === 'completed'
        ? completedAppointments
        : view === 'cancelled'
        ? cancelledAppointments
        : failedAppointments;

    return listToCount.reduce((acc, appt) => {
      if (!appt.date) return acc;
      const date = appt.date;
      acc[date] = (acc[date] || 0) + 1;
      return acc;
    }, {} as { [key: string]: number });
  }, [view, activeAppointments, completedAppointments, cancelledAppointments, failedAppointments]);
  
  const filteredAppointments = useMemo(() => {
    let sourceAppts: Appointment[];
    switch (view) {
      case 'active':
        sourceAppts = activeAppointments;
        break;
      case 'completed':
        sourceAppts = completedAppointments;
        break;
      case 'cancelled':
        sourceAppts = cancelledAppointments;
        break;
      case 'failed':
        sourceAppts = failedAppointments;
        break;
      case 'waiting-list':
        sourceAppts = waitingListAppointments;
        break;
      default:
        sourceAppts = [];
    }

    if (selectedDate) {
      if (view === 'waiting-list') return sourceAppts;
      return sourceAppts.filter(a => a.date && isSameDay(parseISO(a.date), selectedDate));
    }
    
    return sourceAppts;
  }, [view, activeAppointments, completedAppointments, cancelledAppointments, failedAppointments, waitingListAppointments, selectedDate]);
  
  const dailyTotal = useMemo(() => {
    if (view !== 'completed') return 0;
    return filteredAppointments.reduce((total, appt) => {
      return total + getServicePrice(appt.serviceType);
    }, 0);
  }, [filteredAppointments, view]);

  const handleEditSubmit = async (values: EditAppointmentFormValues) => {
    if (!editingAppointment || !db) return;
    setIsEditing(true);

    const dataToUpdate: Partial<Appointment> = { ...values };
    if (editingAppointment.status === 'waiting-list') {
      dataToUpdate.status = 'active';
    }

    const result = await updateAppointment(db, editingAppointment.id, dataToUpdate);

    if (result.success && result.appointment) {
      setAppointments(prev => 
        prev.map(a => a.id === result.appointment!.id ? result.appointment! : a)
      );
      toast({ title: 'Cita Actualizada', description: 'Los datos de la cita se han guardado.' });
      setEditingAppointment(null);
    } else {
      toast({ title: 'Error', description: result.error, variant: 'destructive' });
    }
    setIsEditing(false);
  };
  
  const handleUpdateAppointmentDetails = async (id: string, data: Partial<Appointment>) => {
    if (!db) return;
    setIsUpdating(id);
    const result = await updateAppointment(db, id, data);
    if (result.success && result.appointment) {
      setAppointments(prev =>
        prev.map(a => (a.id === id ? result.appointment! : a))
      );
      toast({ title: 'Cita actualizada' });
    } else {
      toast({ title: 'Error', description: result.error, variant: 'destructive' });
    }
    setIsUpdating(null);
  };

  const handleCancel = async (id: string) => {
    if (!db) return;
    setIsCancelling(id);
    const result = await cancelAppointmentByAdmin(db, id);
    if (result.success) {
      setAppointments((prev) =>
        prev.map((appt) =>
          appt.id === id ? { ...appt, status: 'cancelled' } : appt
        )
      );
      toast({
        title: 'Cita Cancelada',
        description: 'La cita ha sido marcada como cancelada.',
      });
    } else {
      toast({
        title: 'Error',
        description: result.error,
        variant: 'destructive',
      });
    }
    setIsCancelling(null);
  };

  const handleDelete = async (id: string) => {
    if (!db) return;
    setIsDeleting(id);
    const result = await deleteAppointment(db, id);
    if (result.success) {
      setAppointments((prev) => prev.filter((appt) => appt.id !== id));
      toast({
        title: 'Cita Eliminada',
        description: 'La cita ha sido eliminada permanentemente.',
      });
    } else {
      toast({
        title: 'Error',
        description: result.error,
        variant: 'destructive',
      });
    }
    setIsDeleting(null);
  };

  const getStatusVariant = (status: Appointment['status']) => {
    switch (status) {
      case 'active':
        return 'default';
      case 'completed':
        return 'secondary';
      case 'cancelled':
      case 'failed':
        return 'destructive';
      case 'waiting-list':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const getStatusText = (status: Appointment['status']) => {
    switch (status) {
      case 'active':
        return 'Activa';
      case 'completed':
        return 'Completada';
      case 'cancelled':
        return 'Cancelada';
      case 'failed':
        return 'Fallida';
      case 'waiting-list':
        return 'En Espera';
      default:
        return 'Desconocido';
    }
  };
  
  const getViewTitle = () => {
    switch (view) {
        case 'active':
            return `Citas Activas (${activeAppointments.length})`;
        case 'completed':
            return `Citas Completadas (${completedAppointments.length})`;
        case 'cancelled':
            return `Citas Canceladas (${cancelledAppointments.length})`;
        case 'failed':
            return `Citas Fallidas (${failedAppointments.length})`;
        case 'waiting-list':
            return `Llamar en hueco (${waitingListAppointments.length})`;
    }
  };


  const convertToCSV = (data: Appointment[]) => {
    const headers = ['Cliente', 'Servicio', 'Precio', 'Fecha', 'Hora', 'Estado'];
    const rows = data.map((appt) =>
      [
        `"${appt.customerName}"`,
        `"${appt.serviceType}"`,
        `${getServicePrice(appt.serviceType).toFixed(2)}`,
        appt.date ? format(parseISO(appt.date), 'yyyy-MM-dd', { locale: es }) : 'N/A',
        appt.time || 'N/A',
        getStatusText(appt.status),
      ].join(',')
    );
    return [headers.join(','), ...rows].join('\n');
  };

  const handleExport = (data: Appointment[], type: string) => {
    if (data.length === 0) return;
    const csvData = convertToCSV(data);
    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute(
        'download',
        `citas_${type}_${format(new Date(), 'yyyyMMdd')}.csv`
      );
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };
  
  const AppointmentsTable = ({ appointments, view }: { appointments: Appointment[], view: ViewType }) => (
    <>
      <div className="rounded-lg border hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cliente</TableHead>
              <TableHead>Servicio</TableHead>
              <TableHead>Precio</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead>Hora</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Pago</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {appointments.length > 0 ? (
              appointments.map((appt) => (
                <TableRow
                  key={appt.id}
                  className={cn(
                    (appt.status === 'completed' || appt.status === 'cancelled' || appt.status === 'failed') && 'text-muted-foreground',
                  )}
                >
                  <TableCell>
                    <div className="flex flex-col">
                        <span>{appt.customerName}</span>
                        {view === 'waiting-list' && appt.customerPhoneNumber && (
                        <a href={`tel:${appt.customerPhoneNumber}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
                            <Phone className="h-3 w-3" />
                            {appt.customerPhoneNumber}
                        </a>
                        )}
                    </div>
                  </TableCell>
                  <TableCell>{appt.serviceType}</TableCell>
                  <TableCell>{getServicePrice(appt.serviceType).toFixed(2)}€</TableCell>
                  <TableCell>
                    {appt.date ? format(parseISO(appt.date), 'EEE, d MMM, yyyy', { locale: es }) : 'N/A'}
                  </TableCell>
                  <TableCell>{appt.time || 'N/A'}</TableCell>
                  <TableCell>
                    <Badge variant={getStatusVariant(appt.status)}>
                      {getStatusText(appt.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {appt.paymentMethod === 'card' && <Badge variant="outline">Tarjeta</Badge>}
                    {appt.paymentMethod === 'cash' && <Badge variant="outline">Efectivo</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    {appt.status === 'active' && (
                      <>
                        <Button variant="ghost" size="icon" onClick={() => setEditingAppointment(appt)}>
                          <Edit className="h-4 w-4 text-primary" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" disabled={isCancelling === appt.id}>
                               {isCancelling === appt.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4 text-destructive" />}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>¿Confirmas la cancelación?</AlertDialogTitle>
                              <AlertDialogDescription>
                                 Esta acción no se puede deshacer. Esto marcará la cita como cancelada y se notificará al cliente por correo electrónico si es posible.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Volver</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleCancel(appt.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Cancelar Cita
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </>
                    )}
                    {appt.status === 'completed' && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" disabled={isUpdating === appt.id}>
                            {isUpdating === appt.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                           <DropdownMenuItem onClick={() => handleUpdateAppointmentDetails(appt.id, { paymentMethod: 'card' })}>
                              <CreditCard className="mr-2 h-4 w-4 text-primary" />
                              <span>Pagado con Tarjeta</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleUpdateAppointmentDetails(appt.id, { paymentMethod: 'cash' })}>
                              <Wallet className="mr-2 h-4 w-4 text-green-600" />
                              <span>Pagado en Efectivo</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={(e) => e.preventDefault()}
                              onClick={() => setFailureDialogOpen(appt.id)}
                              className="text-destructive focus:text-destructive"
                            >
                              <UserX className="mr-2 h-4 w-4" />
                              <span>Marcar como Fallida</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    {(appt.status === 'cancelled' || appt.status === 'failed') && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                           <Button variant="ghost" size="icon" disabled={isDeleting === appt.id}>
                             {isDeleting === appt.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 text-destructive" />}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Confirmas la eliminación?</AlertDialogTitle>
                            <AlertDialogDescription>
                               Esta acción no se puede deshacer. La cita se eliminará permanentemente de la base de datos.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Volver</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(appt.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              disabled={isDeleting === appt.id}
                            >
                              {isDeleting === appt.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                              Eliminar Cita
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                    {appt.status === 'waiting-list' && (
                        <>
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button variant="ghost" size="icon" onClick={() => setEditingAppointment(appt)}>
                                            <Edit className="h-4 w-4 text-primary" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent><p>Convertir en Cita</p></TooltipContent>
                                </Tooltip>
                            </TooltipProvider>

                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" disabled={isDeleting === appt.id}>
                                    {isDeleting === appt.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 text-destructive" />}
                                </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>¿Confirmas la eliminación?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        Esta acción no se puede deshacer. La solicitud se eliminará permanentemente de la lista de espera.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Volver</AlertDialogCancel>
                                    <AlertDialogAction
                                    onClick={() => handleDelete(appt.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    disabled={isDeleting === appt.id}
                                    >
                                    {isDeleting === appt.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Eliminar Solicitud
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </>
                    )}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center">
                  No se encontraron citas para los filtros seleccionados.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="grid gap-4 md:hidden">
        {appointments.length > 0 ? (
          appointments.map((appt) => (
            <Card
              key={appt.id}
              className={cn(
                (appt.status === 'completed') && 'bg-muted/50',
                (appt.status === 'cancelled' || appt.status === 'failed') && 'border-destructive/50 bg-destructive/5'
              )}
            >
              <CardHeader className="flex flex-row items-start justify-between pb-2">
                 <div>
                    <CardTitle className="text-sm font-medium">{appt.customerName}</CardTitle>
                     <div
                      className={cn(
                        'text-sm space-y-1 pt-1',
                        appt.status === 'completed' ? 'text-muted-foreground' : 'text-foreground',
                        (appt.status === 'cancelled' || appt.status === 'failed') && 'text-destructive/90'
                      )}
                    >
                      {view === 'waiting-list' && appt.customerPhoneNumber && (
                          <a href={`tel:${appt.customerPhoneNumber}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
                              <Phone className="h-3 w-3" />
                              {appt.customerPhoneNumber}
                          </a>
                      )}
                      <div className="flex justify-between items-center">
                        <p className="font-semibold text-foreground">{appt.serviceType}</p>
                      </div>
                      <p>
                        {appt.date && appt.time ? `${format(parseISO(appt.date), 'EEE, d MMM', { locale: es })} - ${appt.time}`: 'Pendiente de hueco'}
                      </p>
                    </div>
                </div>
                 <div className="flex items-center flex-col">
                    <p className="font-semibold text-foreground whitespace-nowrap mb-1">{getServicePrice(appt.serviceType).toFixed(2)}€</p>
                    {appt.paymentMethod === 'card' && <Badge variant="outline">Tarjeta</Badge>}
                    {appt.paymentMethod === 'cash' && <Badge variant="outline">Efectivo</Badge>}
                 </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <Badge variant={getStatusVariant(appt.status)} className="mt-2">
                  {getStatusText(appt.status)}
                </Badge>
                <div className="flex items-center">
                  {appt.status === 'active' && (
                    <>
                      <Button variant="ghost" size="icon" onClick={() => setEditingAppointment(appt)}>
                          <Edit className="h-4 w-4 text-primary" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" disabled={isCancelling === appt.id}>
                            {isCancelling === appt.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4 text-destructive" />}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Confirmas la cancelación?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Esta acción no se puede deshacer. Esto marcará la cita como cancelada y se notificará al cliente por correo electrónico si es posible.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Volver</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleCancel(appt.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Cancelar Cita
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </>
                  )}
                  {appt.status === 'completed' && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" disabled={isUpdating === appt.id}>
                          {isUpdating === appt.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleUpdateAppointmentDetails(appt.id, { paymentMethod: 'card' })}>
                            <CreditCard className="mr-2 h-4 w-4 text-primary" />
                            <span>Pagado con Tarjeta</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleUpdateAppointmentDetails(appt.id, { paymentMethod: 'cash' })}>
                            <Wallet className="mr-2 h-4 w-4 text-green-600" />
                            <span>Pagado en Efectivo</span>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setFailureDialogOpen(appt.id)}
                            className="text-destructive focus:text-destructive"
                          >
                            <UserX className="mr-2 h-4 w-4" />
                            <span>Marcar como Fallida</span>
                          </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                  {(appt.status === 'cancelled' || appt.status === 'failed') && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" disabled={isDeleting === appt.id}>
                            {isDeleting === appt.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 text-destructive" />}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>¿Confirmas la eliminación?</AlertDialogTitle>
                          <AlertDialogDescription>
                              Esta acción no se puede deshacer. La cita se eliminará permanentemente de la base de datos.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Volver</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDelete(appt.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            disabled={isDeleting === appt.id}
                          >
                            {isDeleting === appt.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Eliminar Cita
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                  {appt.status === 'waiting-list' && (
                    <>
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" onClick={() => setEditingAppointment(appt)}>
                                        <Edit className="h-4 w-4 text-primary" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>Convertir en Cita</p></TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" disabled={isDeleting === appt.id}>
                                {isDeleting === appt.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 text-destructive" />}
                            </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>¿Confirmas la eliminación?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    Esta acción no se puede deshacer. La solicitud se eliminará permanentemente de la lista de espera.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Volver</AlertDialogCancel>
                                <AlertDialogAction
                                onClick={() => handleDelete(appt.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                disabled={isDeleting === appt.id}
                                >
                                {isDeleting === appt.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Eliminar Solicitud
                                </AlertDialogAction>
                            </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </>
                    )}
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="text-center text-muted-foreground pt-4">
            No se encontraron citas para los filtros seleccionados.
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="container py-12">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold font-headline">Gestionar Citas</h1>
          <p className="text-muted-foreground">
            Ver y gestionar todas las reservas de clientes.
          </p>
        </div>
        <Link href="/book">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Nueva Reserva
          </Button>
        </Link>
      </div>

      <div className="space-y-8">
        <div className="flex justify-center">
          <SimpleCalendar
              selected={selectedDate}
              onSelect={setSelectedDate}
              disablePastDates={false}
              modifiers={{
                  appointmentCounts: appointmentCounts,
                  closed: closedDays,
              }}
          />
        </div>
        <div>
            <div className="flex justify-between items-center mb-4">
                 <div>
                    <div className="flex items-baseline gap-4">
                      <h3 className="text-lg font-semibold">
                      {selectedDate && view !== 'waiting-list'
                          ? `Citas para ${format(selectedDate, 'd MMM, yyyy', { locale: es })}`
                          : getViewTitle()
                      }
                      </h3>
                      {view === 'completed' && dailyTotal > 0 && (
                          <p className="text-lg font-bold text-primary">Total: {dailyTotal.toFixed(2)}€</p>
                      )}
                    </div>
                    {selectedDate && <Button variant="link" className="p-0 h-auto" onClick={() => setSelectedDate(undefined)}>Mostrar Todas</Button>}
                </div>
                <div className="flex items-center gap-2">
                     <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline">
                          Filtrar por estado
                          <ChevronDown className="ml-2 h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => { setView('active'); setSelectedDate(undefined); }}>
                          Activas ({activeAppointments.length})
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setView('completed'); setSelectedDate(undefined); }}>
                          Completadas ({completedAppointments.length})
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setView('failed'); setSelectedDate(undefined); }}>
                          Fallidas ({failedAppointments.length})
                        </DropdownMenuItem>
                         <DropdownMenuItem onClick={() => { setView('waiting-list'); setSelectedDate(undefined); }}>
                          Llamar en hueco ({waitingListAppointments.length})
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setView('cancelled'); setSelectedDate(undefined); }}>
                          Canceladas ({cancelledAppointments.length})
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <Button
                        onClick={() => handleExport(filteredAppointments, view)}
                        disabled={filteredAppointments.length === 0}
                        variant="outline"
                    >
                        <Download className="mr-2 h-4 w-4" />
                        Exportar
                    </Button>
                </div>

            </div>
          {isLoading ? (
            <div className="flex justify-center items-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <AppointmentsTable appointments={filteredAppointments} view={view} />
          )}
        </div>
      </div>
       <Dialog open={!!editingAppointment} onOpenChange={(isOpen) => !isOpen && setEditingAppointment(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Cita</DialogTitle>
            <DialogDescription>
              {editingAppointment?.status === 'waiting-list' 
                ? `Asigna una fecha y hora para la cita de ${editingAppointment?.customerName}.`
                : `Modifica los detalles de la cita para ${editingAppointment?.customerName}.`}
            </DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(handleEditSubmit)} className="space-y-4">
              <FormField
                control={editForm.control}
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
                control={editForm.control}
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
              <FormField
                control={editForm.control}
                name="serviceType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Servicio</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecciona un servicio" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {serviceNames.map(service => (
                          <SelectItem key={service} value={service}>{service}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditingAppointment(null)}>Cancelar</Button>
                <Button type="submit" disabled={isEditing}>
                  {isEditing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Guardar Cambios
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!failureDialogOpen} onOpenChange={(isOpen) => !isOpen && setFailureDialogOpen(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Marcar como "No presentado"?</AlertDialogTitle>
            <AlertDialogDescription>
              Esto cambiará el estado de la cita a "Fallida".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (failureDialogOpen) {
                  handleUpdateAppointmentDetails(failureDialogOpen, { status: 'failed' });
                  setFailureDialogOpen(null);
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Marcar como Fallida
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
