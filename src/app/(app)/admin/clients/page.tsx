'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { getAllClients, deleteUser, updateUser, createClient } from '@/lib/actions/users';
import { getAllAppointments } from '@/lib/actions/booking';
import { seedDatabase } from '@/lib/actions/seed';
import type { User, Appointment } from '@/lib/types';
import { Loader2, Trash2, Download, Plus, Edit, Database } from 'lucide-react';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { useFirebase } from '@/hooks/use-firebase';

const clientFormSchema = z.object({
  name: z.string().min(2, { message: 'El nombre es obligatorio.' }),
  lastName: z.string().min(2, { message: 'El apellido es obligatorio.' }),
  phone: z.string().min(9, { message: 'El teléfono es obligatorio.' }),
  email: z.string().email({ message: 'Email no válido.' }).optional().or(z.literal('')),
});

type ClientFormValues = z.infer<typeof clientFormSchema>;

export default function AdminClientsPage() {
  const [clients, setClients] = useState<User[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isTogglingBlock, setIsTogglingBlock] = useState<string | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [selectedClient, setSelectedClient] = useState<User | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const { toast } = useToast();
  const { db } = useFirebase();

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: { name: '', lastName: '', phone: '', email: ''}
  });

  async function loadData() {
    if (!db) return;
    setIsLoading(true);
    const [fetchedClients, fetchedAppointments] = await Promise.all([
      getAllClients(db),
      getAllAppointments(db),
    ]);
    const sortedClients = fetchedClients.sort((a, b) => a.lastName.localeCompare(b.lastName));
    setClients(sortedClients);
    setAppointments(fetchedAppointments);
    setIsLoading(false);
  }

  useEffect(() => {
    if (db) {
      loadData();
    }
  }, [db]);

  const completedAppointmentsByClient = useMemo(() => {
    return appointments
      .filter(appt => appt.status === 'completed')
      .reduce((acc, appt) => {
        acc[appt.userId] = (acc[appt.userId] || 0) + 1;
        return acc;
      }, {} as { [key: string]: number });
  }, [appointments]);

  useEffect(() => {
    if (isEditDialogOpen && selectedClient) {
      form.reset({
        name: selectedClient.name,
        lastName: selectedClient.lastName,
        phone: selectedClient.phone,
        email: selectedClient.email || '',
      });
    } else if (isAddDialogOpen) {
      form.reset({ name: '', lastName: '', phone: '', email: '' });
    }
  }, [selectedClient, isEditDialogOpen, isAddDialogOpen, form]);

  const handleDelete = async (id: string) => {
    if (!db) return;
    setIsProcessing(true);
    const result = await deleteUser(db, id);
    if (result.success) {
      setClients((prev) => prev.filter((client) => client.id !== id));
      toast({
        title: 'Cliente Eliminado',
        description: 'El cliente ha sido eliminado permanentemente.',
      });
    } else {
      toast({
        title: 'Error',
        description: result.error,
        variant: 'destructive',
      });
    }
    setIsProcessing(false);
  };
  
  const handleEditSubmit = async (data: ClientFormValues) => {
    if (!selectedClient || !db) return;
    setIsProcessing(true);
    const result = await updateUser(db, selectedClient.id, data);
    if (result.success && result.user) {
      setClients((prev) =>
        prev.map((client) =>
          client.id === selectedClient.id ? result.user! : client
        ).sort((a, b) => a.lastName.localeCompare(b.lastName))
      );
      toast({
        title: 'Cliente Actualizado',
        description: 'Los datos del cliente han sido guardados.',
      });
      setIsEditDialogOpen(false);
      setSelectedClient(null);
    } else {
      toast({
        title: 'Error',
        description: result.error,
        variant: 'destructive',
      });
    }
    setIsProcessing(false);
  };
  
  const handleAddSubmit = async (data: ClientFormValues) => {
    if (!db) return;
    setIsProcessing(true);
    const result = await createClient(db, data);
    if (result.success && result.user) {
        setClients((prev) => [result.user!, ...prev].sort((a,b) => a.lastName.localeCompare(b.lastName)));
        toast({
            title: 'Cliente Creado',
            description: 'El nuevo cliente ha sido añadido a la base de datos.',
        });
        setIsAddDialogOpen(false);
    } else {
        toast({
            title: 'Error',
            description: result.error || 'No se pudo crear el cliente.',
            variant: 'destructive',
        });
    }
    setIsProcessing(false);
  };
  
  const handleSeedDatabase = async () => {
    if (!db) return;
    setIsSeeding(true);
    try {
      await seedDatabase(db);
      toast({
        title: 'Base de Datos Poblada',
        description: 'Los datos de prueba se han cargado correctamente.',
      });
      await loadData();
    } catch (error) {
       console.error('Error in handleSeedDatabase:', error);
       toast({
        title: 'Error al poblar',
        description: error instanceof Error ? error.message : "Ocurrió un error desconocido.",
        variant: 'destructive',
      });
    } finally {
        setIsSeeding(false);
    }
  };

  const handleToggleBlock = async (client: User) => {
    if (!db) return;
    setIsTogglingBlock(client.id);
    const newBlockedStatus = !client.isBlocked;
    const result = await updateUser(db, client.id, { isBlocked: newBlockedStatus });

    if (result.success) {
      setClients(prev =>
        prev.map(c =>
          c.id === client.id ? { ...c, isBlocked: newBlockedStatus } : c
        )
      );
      toast({
        title: `Cliente ${newBlockedStatus ? 'Bloqueado' : 'Desbloqueado'}`,
        description: `${client.name} ${client.lastName} ha sido ${newBlockedStatus ? 'bloqueado' : 'desbloqueado'}.`,
      });
    } else {
      toast({
        title: 'Error',
        description: 'No se pudo cambiar el estado del cliente.',
        variant: 'destructive',
      });
    }
    setIsTogglingBlock(null);
  };

  const convertToCSV = (data: User[]) => {
    const headers = ['Nombre', 'Apellidos', 'Teléfono', 'Email', 'Fecha Alta', 'Citas Completadas'];
    const rows = data.map((client) =>
      [
        `"${client.name}"`,
        `"${client.lastName}"`,
        client.phone,
        client.email || '',
        client.createdAt ? format(parseISO(client.createdAt), 'yyyy-MM-dd') : '2026-01-01',
        completedAppointmentsByClient[client.id] || 0,
      ].join(',')
    );
    return [headers.join(','), ...rows].join('\n');
  };

  const handleExport = () => {
    const csvData = convertToCSV(clients);
    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute(
        'download',
        `clientes_${format(new Date(), 'yyyyMMdd')}.csv`
      );
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };


  const ClientsTable = ({ clients }: { clients: User[] }) => (
    <>
      <div className="rounded-lg border hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Apellidos</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Alta</TableHead>
              <TableHead className="text-center">Citas Comp.</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clients.length > 0 ? (
              clients.map((client) => (
                <TableRow key={client.id}>
                  <TableCell>{client.name}</TableCell>
                  <TableCell>{client.lastName}</TableCell>
                  <TableCell>{client.phone}</TableCell>
                  <TableCell>{client.email || '-'}</TableCell>
                  <TableCell>{client.createdAt ? format(parseISO(client.createdAt), 'dd/MM/yy') : '01/01/26'}</TableCell>
                  <TableCell className="text-center">{completedAppointmentsByClient[client.id] || 0}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="flex items-center">
                              <Switch
                                checked={client.isBlocked}
                                onCheckedChange={() => handleToggleBlock(client)}
                                disabled={isTogglingBlock === client.id}
                                id={`block-switch-${client.id}`}
                              />
                               {isTogglingBlock === client.id && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>{client.isBlocked ? 'Desbloquear cliente' : 'Bloquear cliente'}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>

                      <Dialog open={isEditDialogOpen && selectedClient?.id === client.id} onOpenChange={(isOpen) => {
                          setIsEditDialogOpen(isOpen);
                          if (!isOpen) setSelectedClient(null);
                        }}>
                          <DialogTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={() => setSelectedClient(client)}>
                              <Edit className="h-4 w-4 text-primary" />
                            </Button>
                          </DialogTrigger>
                        </Dialog>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" disabled={isProcessing}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Confirmas la eliminación?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Esta acción no se puede deshacer. Se eliminará permanentemente al cliente y todos sus datos asociados.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Volver</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(client.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              disabled={isProcessing}
                            >
                              {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                              Eliminar Cliente
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  No se encontraron clientes. Puedes poblar la base de datos con datos de prueba.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="grid gap-4 md:hidden">
        {clients.length > 0 ? (
          clients.map((client) => (
            <Card key={client.id}>
              <CardHeader className="flex flex-row items-start justify-between pb-2">
                <CardTitle className="text-sm font-medium">{`${client.name} ${client.lastName}`}</CardTitle>
                <div className='flex items-center'>
                    <Dialog open={isEditDialogOpen && selectedClient?.id === client.id} onOpenChange={(isOpen) => {
                        setIsEditDialogOpen(isOpen);
                        if (!isOpen) setSelectedClient(null);
                    }}>
                        <DialogTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={() => setSelectedClient(client)}>
                                <Edit className="h-4 w-4 text-primary" />
                            </Button>
                        </DialogTrigger>
                    </Dialog>
                    <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" disabled={isProcessing}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                        <AlertDialogTitle>¿Confirmas la eliminación?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción no se puede deshacer. Se eliminará permanentemente al cliente y todos sus datos asociados.
                        </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                        <AlertDialogCancel>Volver</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => handleDelete(client.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              disabled={isProcessing}
                        >
                            {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Eliminar Cliente
                        </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                    </AlertDialog>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>{client.phone}</p>
                  <p>{client.email || 'Sin email'}</p>
                  <p>Alta: {client.createdAt ? format(parseISO(client.createdAt), 'dd MMM yyyy', { locale: es }) : '01/01/2026'}</p>
                  <p>Citas completadas: {completedAppointmentsByClient[client.id] || 0}</p>
                </div>
                 <div className="flex items-center gap-2 mt-4 pt-4 border-t">
                    <Switch
                        id={`block-${client.id}`}
                        checked={client.isBlocked}
                        onCheckedChange={() => handleToggleBlock(client)}
                        disabled={isTogglingBlock === client.id}
                    />
                    <Label htmlFor={`block-${client.id}`}>{client.isBlocked ? 'Bloqueado' : 'Activo'}</Label>
                    {isTogglingBlock === client.id && <Loader2 className="h-4 w-4 animate-spin" />}
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="text-center text-muted-foreground pt-4">
            No se encontraron clientes. Puedes poblar la base de datos con datos de prueba.
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="container py-12">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold font-headline">Gestionar Clientes</h1>
        </div>
        <div className="flex items-center gap-2">
           <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
                <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Alta Cliente
                </Button>
            </DialogTrigger>
          </Dialog>
          <Button
            onClick={handleExport}
            disabled={clients.length === 0}
            variant="outline"
          >
            <Download className="mr-2 h-4 w-4" />
            Exportar a CSV
          </Button>
          <Button
            onClick={handleSeedDatabase}
            disabled={isSeeding}
            variant="secondary"
          >
            {isSeeding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Database className="mr-2 h-4 w-4" />}
            Poblar DB
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center items-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <ClientsTable clients={clients} />
      )}
      
      {/* Add Client Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Añadir Nuevo Cliente</DialogTitle>
            <DialogDescription>
              Introduce los datos del nuevo cliente. El teléfono es único.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleAddSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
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
                    <FormLabel>Teléfono</FormLabel>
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
                    <FormLabel>Email (Opcional)</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isProcessing}>
                  {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Guardar Cliente
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>


      {/* Edit Client Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={(isOpen) => {
        setIsEditDialogOpen(isOpen);
        if (!isOpen) setSelectedClient(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Cliente</DialogTitle>
            <DialogDescription>
              Modifica los datos del cliente. Haz clic en guardar cuando termines.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleEditSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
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
                    <FormLabel>Teléfono</FormLabel>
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
                    <FormLabel>Email (Opcional)</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isProcessing}>
                  {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Guardar Cambios
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
