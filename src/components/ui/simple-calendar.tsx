'use client';

import React, { useState } from 'react';
import { format, addMonths, subMonths, getDaysInMonth, startOfMonth, getDay, isSameDay, isBefore, startOfDay, parse } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type DayModifier = Date | { dayOfWeek: number[] };

interface SimpleCalendarProps {
  selected?: Date;
  onSelect: (date: Date) => void;
  modifiers?: {
    hasAppointment?: Date[];
    appointmentCounts?: { [key: string]: number };
    closed?: DayModifier[];
  };
  disablePastDates?: boolean;
}

export function SimpleCalendar({ selected, onSelect, modifiers, disablePastDates = true }: SimpleCalendarProps) {
  const [currentDate, setCurrentDate] = useState(selected || new Date());

  const today = startOfDay(new Date());

  const isDayClosed = (date: Date): boolean => {
    if (!modifiers?.closed) return false;
    
    const dayOfWeek = date.getDay();
    
    return modifiers.closed.some(c => {
        if (c instanceof Date) {
            return isSameDay(date, c);
        }
        if ('dayOfWeek' in c && Array.isArray(c.dayOfWeek)) {
            return c.dayOfWeek.includes(dayOfWeek);
        }
        return false;
    });
  };
  
  const getAppointmentCount = (date: Date): number => {
    if (!modifiers?.appointmentCounts) return 0;
    const dateString = format(date, 'yyyy-MM-dd');
    return modifiers.appointmentCounts[dateString] || 0;
  };


  const headerText = format(currentDate, 'MMMM yyyy', { locale: es });

  const daysInMonth = getDaysInMonth(currentDate);
  const firstDayOfMonth = startOfMonth(currentDate);
  let startOffset = getDay(firstDayOfMonth) - 1;
  if (startOffset === -1) startOffset = 6; // Sunday is 0, make it 6

  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const blanks = Array.from({ length: startOffset }, (_, i) => i);

  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));

  return (
    <div className="bg-card text-card-foreground rounded-lg border shadow-sm p-4 w-full max-w-md mx-auto">
      <div className="flex justify-between items-center mb-2">
        <Button variant="ghost" size="icon" onClick={prevMonth}>
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="font-semibold text-lg capitalize">
          {headerText}
        </div>
        <Button variant="ghost" size="icon" onClick={nextMonth}>
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
      <div className="grid grid-cols-7 text-center text-sm text-muted-foreground mb-2">
        <div>L</div><div>M</div><div>X</div><div>J</div><div>V</div><div>S</div><div>D</div>
      </div>
      <div className="grid grid-cols-7">
        {blanks.map(blank => <div key={`blank-${blank}`}></div>)}
        {days.map(day => {
          const dayDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
          const isClosed = isDayClosed(dayDate);
          const isDisabledByDate = disablePastDates && isBefore(dayDate, today);
          const isDisabled = isDisabledByDate || isClosed;
          
          const isSelected = !!selected && isSameDay(selected, dayDate);
          const isToday = isSameDay(today, dayDate);
          const appointmentCount = getAppointmentCount(dayDate);
          const dayHasAppointment = appointmentCount > 0;

          return (
            <div
              key={day}
              className={cn(
                'h-10 flex items-center justify-center rounded-md text-sm relative',
                {
                    'cursor-pointer hover:bg-accent/50': !isDisabled,
                    'cursor-not-allowed text-muted-foreground opacity-50': isDisabled,
                    'bg-primary text-primary-foreground': isSelected,
                    'today': isToday && !isSelected,
                    'bg-destructive/80 text-destructive-foreground': isClosed && !isSelected,
                    'bg-primary/20': dayHasAppointment && !isSelected && !isClosed,
                }
              )}
              onClick={() => !isDisabled && onSelect(dayDate)}
            >
              {day}
              {dayHasAppointment && !isClosed && (
                <div className="absolute top-0 right-0 -mt-1 -mr-1 bg-blue-600 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center">
                    {appointmentCount}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
