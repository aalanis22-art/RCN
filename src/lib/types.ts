export interface User {
  id: string;
  name: string;
  lastName: string;
  phone: string;
  email?: string;
  role: 'customer' | 'admin';
  address?: string;
  dni?: string;
  poblacion?: string;
  provincia?: string;
  createdAt: string; // ISO date string
  isBlocked: boolean;
}

export interface Appointment {
  id: string;
  userId: string;
  customerName: string;
  date?: string; // YYYY-MM-DD
  time?: string; // HH:mm
  serviceType: string;
  status: 'active' | 'completed' | 'cancelled' | 'failed' | 'waiting-list';
  paymentMethod?: 'cash' | 'card';
  customerPhoneNumber?: string;
}

export interface BusinessSettings {
  serviceDuration: number; // in minutes
  days: {
    [key: string]: DaySetting;
  };
  specialClosures: string[]; // YYYY-MM-DD
}

export interface DaySetting {
  isOpen: boolean;
  morning: { isOpen: boolean; start: string; end: string };
  afternoon: { isOpen: boolean; start: string; end: string };
}
