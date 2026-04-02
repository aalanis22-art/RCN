
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { useEffect, useState } from 'react';
import { getBusinessSettings, updateBusinessSettings } from '@/lib/actions/booking';
import { seedDatabase } from '@/lib/actions/seed';
import type { BusinessSettings } from '@/lib/types';
import { Loader2, Save } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { format, isValid, parse, isSameDay } from 'date-fns';
import { es } from 'date-fns/locale';
import { Trash2 } from 'lucide-react';
import { SimpleCalendar } from '@/components/ui/simple-calendar';
import { useFirebase } from '@/hooks/use-firebase';


const timeRegex = /^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/;

const shiftSchema = z.object({
    isOpen: z.boolean(),
    start: z.string().regex(timeRegex, { message: 'Formato no válido.' }).or(z.literal('')),
    end: z.string().regex(timeRegex, { message: 'Formato no válido.' }).or(z.literal('')),
});

const daySchema = z.object({
    isOpen: z.boolean(),
    morning: shiftSchema,
    afternoon: shiftSchema,
});

const settingsFormSchema = z.object({
  serviceDuration: z.coerce.number().int().min(5, 'El intervalo debe ser de al menos 5 minutos.'),
  days: z.object({
    monday: daySchema,
    tuesday: daySchema,
    wednesday: daySchema,
    thursday: daySchema,
    friday: daySchema,
    saturday: daySchema,
    sunday: daySchema,
  }),
  specialClosures: z.array(z.object({ value: z.string() })),
}).refine(data => {
    for (const day of Object.values(data.days)) {
        if (day.isOpen) {
            if (day.morning.isOpen && (day.morning.start === '' || day.morning.end === '')) return false;
            if (day.afternoon.isOpen && (day.afternoon.start === '' || day.afternoon.end === '')) return false;
        }
    }
    return true;
}, {
    message: "Las horas de inicio y fin son obligatorias si el turno está abierto.",
    path: ["days"],
});


type SettingsFormValues = z.infer<typeof settingsFormSchema>;

const dayNames = {
  monday: 'lunes',
  tuesday: 'martes',
  wednesday: 'miércoles',
  thursday: 'jueves',
  friday: 'viernes',
  saturday: 'sábado',
  sunday: 'domingo',
} as const;


function DayShifts({ dayKey, control, form }: { dayKey: keyof typeof dayNames; control: any; form: any}) {
    const dayIsOpen = useWatch({ control, name: `days.${dayKey}.isOpen` });
    const morningIsOpen = useWatch({ control, name: `days.${dayKey}.morning.isOpen` });
    const afternoonIsOpen = useWatch({ control, name: `days.${dayKey}.afternoon.isOpen` });

    useEffect(() => {
        if (!morningIsOpen) {
            form.setValue(`days.${dayKey}.morning.start`, '');
            form.setValue(`days.${dayKey}.morning.end`, '');
        }
    }, [morningIsOpen, dayKey, form]);

    useEffect(() => {
        if (!afternoonIsOpen) {
            form.setValue(`days.${dayKey}.afternoon.start`, '');
            form.setValue(`days.${dayKey}.afternoon.end`, '');
        }
    }, [afternoonIsOpen, dayKey, form]);
    
    if (!dayIsOpen) return null;

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
            <div className="space-y-2 rounded-md border p-4">
                <FormField
                    control={control}
                    name={`days.${dayKey}.morning.isOpen`}
                    render={({ field }) => (
                        <FormItem className="flex items-center justify-between space-y-0">
                            <FormLabel>Mañana</FormLabel>
                            <FormControl>
                                <Switch checked={field.value} onCheckedChange={field.onChange} />
                            </FormControl>
                        </FormItem>
                    )}
                />
                <div className="flex items-center gap-2">
                    <FormField control={control} name={`days.${dayKey}.morning.start`} render={({ field }) => <FormItem className="flex-1"><FormControl><Input type="time" {...field} disabled={!morningIsOpen} /></FormControl></FormItem>} />
                    <FormField control={control} name={`days.${dayKey}.morning.end`} render={({ field }) => <FormItem className="flex-1"><FormControl><Input type="time" {...field} disabled={!morningIsOpen} /></FormControl></FormItem>} />
                </div>
                 <FormMessage>{(form.formState.errors?.days as any)?.[dayKey]?.morning?.start?.message}</FormMessage>
                 <FormMessage>{(form.formState.errors?.days as any)?.[dayKey]?.morning?.end?.message}</FormMessage>
            </div>
            <div className="space-y-2 rounded-md border p-4">
                <FormField
                    control={control}
                    name={`days.${dayKey}.afternoon.isOpen`}
                    render={({ field }) => (
                        <FormItem className="flex items-center justify-between space-y-0">
                            <FormLabel>Tarde</FormLabel>
                            <FormControl>
                                <Switch checked={field.value} onCheckedChange={field.onChange} />
                            </FormControl>
                        </FormItem>
                    )}
                />
                <div className="flex items-center gap-2">
                    <FormField control={control} name={`days.${dayKey}.afternoon.start`} render={({ field }) => <FormItem className="flex-1"><FormControl><Input type="time" {...field} disabled={!afternoonIsOpen} /></FormControl></FormItem>} />
                    <FormField control={control} name={`days.${dayKey}.afternoon.end`} render={({ field }) => <FormItem className="flex-1"><FormControl><Input type="time" {...field} disabled={!afternoonIsOpen} /></FormControl></FormItem>} />
                </div>
                <FormMessage>{(form.formState.errors?.days as any)?.[dayKey]?.afternoon?.start?.message}</FormMessage>
                <FormMessage>{(form.formState.errors?.days as any)?.[dayKey]?.afternoon?.end?.message}</FormMessage>
            </div>
        </div>
    );
}

function ClosuresTab({ fields, append, remove }: { fields: any[], append: any, remove: any }) {
    const [selectedDate, setSelectedDate] = useState<Date | undefined>();

    const handleDateSelect = (date: Date) => {
        const dateString = format(date, 'yyyy-MM-dd');
        const existingIndex = fields.findIndex(field => field.value === dateString);

        if (existingIndex > -1) {
            remove(existingIndex);
        } else {
            append({ value: dateString });
        }
        setSelectedDate(date);
    };

    const closedDates = fields.map(field => parse(field.value, 'yyyy-MM-dd', new Date()));

    return (
        <Card className="max-w-4xl mx-auto mt-6">
            <CardHeader>
                <CardTitle>Cierres Especiales</CardTitle>
                <CardDescription>
                    Selecciona fechas en el calendario para marcar como festivos, vacaciones u otros cierres especiales. La tienda estará cerrada en estos días.
                </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                <div>
                     <SimpleCalendar
                        selected={selectedDate}
                        onSelect={handleDateSelect}
                        modifiers={{
                            closed: closedDates,
                        }}
                    />
                </div>
                <div className="w-full">
                    <h4 className="font-semibold mb-2">Fechas de Cierre Seleccionadas</h4>
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-2">
                        {fields.length > 0 ? (
                            fields
                                .slice()
                                .sort((a, b) => new Date(a.value).getTime() - new Date(b.value).getTime())
                                .map((field, index) => {
                                    const originalIndex = fields.findIndex(f => f.id === field.id);
                                    return (
                                        <div key={field.id} className="flex items-center justify-between p-2 rounded-md bg-muted">
                                            <span>{format(parse(field.value, 'yyyy-MM-dd', new Date()), 'd MMMM, yyyy', { locale: es })}</span>
                                            <Button variant="ghost" size="icon" onClick={() => remove(originalIndex)}>
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        </div>
                                    );
                                })
                        ) : (
                            <p className="text-sm text-muted-foreground">No hay cierres especiales seleccionados.</p>
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

export default function AdminSettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const { db } = useFirebase();
  
  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: {
        serviceDuration: 30,
        days: {
          sunday: { isOpen: false, morning: { isOpen: false, start: '', end: '' }, afternoon: { isOpen: false, start: '', end: '' } },
          monday: { isOpen: true, morning: { isOpen: true, start: '10:00', end: '13:30' }, afternoon: { isOpen: true, start: '16:30', end: '20:00' } },
          tuesday: { isOpen: true, morning: { isOpen: true, start: '10:00', end: '13:30' }, afternoon: { isOpen: true, start: '16:30', end: '20:00' } },
          wednesday: { isOpen: true, morning: { isOpen: true, start: '10:00', end: '13:30' }, afternoon: { isOpen: true, start: '16:30', end: '20:00' } },
          thursday: { isOpen: true, morning: { isOpen: true, start: '10:00', end: '13:30' }, afternoon: { isOpen: true, start: '16:30', end: '20:00' } },
          friday: { isOpen: true, morning: { isOpen: true, start: '10:00', end: '13:30' }, afternoon: { isOpen: true, start: '16:30', end: '20:00' } },
          saturday: { isOpen: true, morning: { isOpen: true, start: '10:00', end: '14:00' }, afternoon: { isOpen: false, start: '', end: '' } },
        },
        specialClosures: [],
    }
  });

  useEffect(() => {
    async function loadSettings() {
        if (!db) return;
        setIsLoading(true);
        const settings = await getBusinessSettings(db);
        form.reset({
          ...settings,
          specialClosures: settings.specialClosures.map(date => ({ value: date })),
        });
        setIsLoading(false);
    }
    loadSettings();
  }, [db, form]);

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'specialClosures',
  });

  async function onSubmit(data: SettingsFormValues) {
    if (!db) return;
    setIsSaving(true);
    const dataToSave = {
        ...data,
        specialClosures: data.specialClosures.map(field => field.value),
    };
    const result = await updateBusinessSettings(db, dataToSave as any);
    if (result.success) {
      toast({
        title: 'Ajustes Guardados',
        description: 'La configuración de tu negocio ha sido actualizada.',
      });
    } else {
      toast({
        title: 'Error',
        description: 'No se pudo guardar la configuración.',
        variant: 'destructive',
      });
    }
    setIsSaving(false);
  }


  if (isLoading) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="container py-12">
       <div className="mb-8">
        <h1 className="text-3xl font-bold font-headline">Configuración del Negocio</h1>
        <p className="text-muted-foreground">Configura la disponibilidad, servicios y copias de seguridad de tu barbería.</p>
      </div>

      <Tabs defaultValue="hours" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-sm mx-auto">
          <TabsTrigger value="hours">Horario Comercial</TabsTrigger>
          <TabsTrigger value="closures">Cierres</TabsTrigger>
        </TabsList>
        <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <TabsContent value="hours">
          <Card className="max-w-4xl mx-auto mt-6">
            <CardHeader>
              <CardTitle>Horario y Servicio</CardTitle>
              <CardDescription>Establece tu horario semanal y el tiempo de servicio predeterminado.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              <FormField
                control={form.control}
                name="serviceDuration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Intervalo de los huecos para citas (minutos)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                     <FormDescription>
                      Define la granularidad de los huecos de tiempo disponibles para reservar (p. ej. 15, 30 minutos). La duración real se basa en el servicio.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {(Object.keys(dayNames) as Array<keyof typeof dayNames>).map((dayKey) => (
                <div key={dayKey} className="space-y-4 rounded-md border p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold capitalize">{dayNames[dayKey]}</h4>
                    <FormField
                      control={form.control}
                      name={`days.${dayKey}.isOpen`}
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-2 space-y-0">
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                          <FormLabel>{form.watch(`days.${dayKey}.isOpen`) ? 'Abierto' : 'Cerrado'}</FormLabel>
                        </FormItem>
                      )}
                    />
                  </div>
                  <DayShifts dayKey={dayKey} control={form.control} form={form} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="closures">
            <ClosuresTab fields={fields} append={append} remove={remove} />
         </TabsContent>
        <div className="flex justify-end mt-8 max-w-4xl mx-auto">
          <Button type="submit" disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Guardar Configuración
          </Button>
        </div>
        </form>
        </Form>
      </Tabs>
    </div>
  );
}
