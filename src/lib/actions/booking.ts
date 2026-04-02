'use client';

import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  Firestore,
  writeBatch,
  addDoc,
  deleteDoc
} from 'firebase/firestore';
import { isBefore, parseISO } from 'date-fns';
import type { Appointment, BusinessSettings, User } from '@/lib/types';
import { automateBookingNotifications } from '@/ai/flows/automate-booking-notifications';
import { sendCancellationEmail } from '@/ai/flows/send-cancellation-email';
import { findUserByPhone, createUser, findUserById } from './auth';

// --- APPOINTMENT STATUS ---
export async function updateAppointmentStatuses(db: Firestore): Promise<void> {
  try {
    const appointmentsRef = collection(db, 'appointments');
    const now = new Date();
    const q = query(appointmentsRef, where('status', '==', 'active'));
    
    const querySnapshot = await getDocs(q);
    const batch = writeBatch(db);

    querySnapshot.forEach(docSnap => {
      const appt = docSnap.data() as Appointment;
      if (appt.date && appt.time) {
        const apptDate = parseISO(`${appt.date}T${appt.time}`);
        if (isBefore(apptDate, now)) {
          batch.update(docSnap.ref, { status: 'completed' });
        }
      }
    });

    await batch.commit();
  } catch (error) {
    console.error('Error updating appointment statuses:', error);
    // Don't re-throw, as this is a non-critical background update
  }
}


// --- READ OPERATIONS ---

export async function getAppointmentsForDay(db: Firestore, date: string): Promise<Appointment[]> {
  try {
    // await updateAppointmentStatuses(db); // Temporarily disabled to fix permission errors for clients
    const appointmentsRef = collection(db, 'appointments');
    const q = query(appointmentsRef, where('date', '==', date), where('status', '==', 'active'));
    
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
  } catch (error) {
    console.error('Error getting appointments for day:', error);
    return [];
  }
}

export async function getAllAppointments(db: Firestore): Promise<Appointment[]> {
  try {
    await updateAppointmentStatuses(db);
    const appointmentsRef = collection(db, 'appointments');
    const querySnapshot = await getDocs(appointmentsRef);
    
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
  } catch (error) {
    console.error('Error getting all appointments:', error);
    return [];
  }
}

export async function getAppointmentsForUser(db: Firestore, userId: string): Promise<Appointment[]> {
  try {
    // await updateAppointmentStatuses(db); // Temporarily disabled to fix permission errors for clients
    const appointmentsRef = collection(db, 'appointments');
    const q = query(appointmentsRef, where('userId', '==', userId), where('status', '==', 'active'));
    
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
  } catch (error) {
    console.error('Error getting appointments for user:', error);
    return [];
  }
}


// --- WRITE OPERATIONS ---

export async function addToWaitingList(
  db: Firestore,
  data: {
    userId?: string;
    customerName: string;
    customerLastName: string;
    serviceType: string;
    customerEmail?: string;
    customerPhoneNumber: string;
  }
): Promise<{ success: boolean; appointment?: Appointment; error?: string }> {
  let targetUser: User | null;

  if (data.userId) {
    targetUser = await findUserById(db, data.userId);
  } else {
    targetUser = await findUserByPhone(db, data.customerPhoneNumber);
    if (!targetUser) {
      const createUserResult = await createUser(db, {
        name: data.customerName,
        lastName: data.customerLastName,
        phone: data.customerPhoneNumber,
        email: data.customerEmail,
      });
      if (createUserResult.success) {
        targetUser = createUserResult.user || null;
      } else {
        return { success: false, error: createUserResult.error };
      }
    }
  }

  if (!targetUser) {
    return { success: false, error: 'No se pudo encontrar o crear el usuario.' };
  }

  const appointmentsCollectionRef = collection(db, 'appointments');
  
  const newWaitingListEntryData = {
    userId: targetUser.id,
    customerName: `${targetUser.name} ${targetUser.lastName}`,
    serviceType: data.serviceType,
    status: 'waiting-list' as const,
    customerPhoneNumber: targetUser.phone,
  };

  try {
    const docRef = await addDoc(appointmentsCollectionRef, newWaitingListEntryData);
    const newAppointment: Appointment = {
      id: docRef.id,
      ...newWaitingListEntryData
    };
    
    return { success: true, appointment: newAppointment };
  } catch (error) {
    console.error('Error adding to waiting list:', error);
    const message = error instanceof Error ? error.message : 'No se pudo añadir a la lista de espera.';
    return { success: false, error: message };
  }
}

export async function createAppointment(
  db: Firestore,
  data: {
    userId?: string;
    customerName: string;
    customerLastName: string;
    date: string;
    time: string;
    serviceType: string;
    customerEmail?: string;
    customerPhoneNumber: string;
  }
): Promise<{ success: boolean; appointment?: Appointment; error?: string }> {
  let targetUser: User | null;

  if (data.userId) {
    targetUser = await findUserById(db, data.userId);
  } else {
    targetUser = await findUserByPhone(db, data.customerPhoneNumber);
    if (!targetUser) {
      const createUserResult = await createUser(db, {
        name: data.customerName,
        lastName: data.customerLastName,
        phone: data.customerPhoneNumber,
        email: data.customerEmail,
      });
      if (createUserResult.success) {
        targetUser = createUserResult.user || null;
      } else {
        return { success: false, error: createUserResult.error };
      }
    }
  }

  if (!targetUser) {
    return { success: false, error: 'No se pudo encontrar o crear el usuario.' };
  }

  const appointmentsCollectionRef = collection(db, 'appointments');
  
  const newAppointmentData = {
    userId: targetUser.id,
    customerName: `${targetUser.name} ${targetUser.lastName}`,
    date: data.date,
    time: data.time,
    serviceType: data.serviceType,
    status: 'active' as const,
    customerPhoneNumber: targetUser.phone,
  };


  try {
    const docRef = await addDoc(appointmentsCollectionRef, newAppointmentData);
    const newAppointment: Appointment = {
      id: docRef.id,
      ...newAppointmentData
    };
    
    // Trigger notification flow (non-blocking)
    const appointmentDateTime = new Date(`${data.date}T${data.time}`).toISOString();
    automateBookingNotifications({
      customerName: newAppointment.customerName,
      customerEmail: targetUser.email,
      customerPhoneNumber: targetUser.phone,
      appointmentDateTime,
      serviceType: data.serviceType,
    }).catch(e => console.error('AI Notification flow failed:', e));
    
    return { success: true, appointment: newAppointment };
  } catch (error) {
    console.error('Error creating appointment:', error);
    const message = error instanceof Error ? error.message : 'No se pudo crear la cita.';
    return { success: false, error: message };
  }
}

export async function updateAppointment(
  db: Firestore,
  id: string,
  data: Partial<Pick<Appointment, 'date' | 'time' | 'serviceType' | 'status' | 'paymentMethod'>>
): Promise<{ success: boolean; appointment?: Appointment; error?: string }> {
  const appointmentRef = doc(db, 'appointments', id);
  try {
    await updateDoc(appointmentRef, data);
    const updatedDoc = await getDoc(appointmentRef);
    if (!updatedDoc.exists()) {
        return { success: false, error: 'Cita no encontrada después de actualizar.' };
    }
    const updatedAppointment = { id: updatedDoc.id, ...updatedDoc.data() } as Appointment;
    
    // Here you could trigger a notification flow for the update if needed
    
    return { success: true, appointment: updatedAppointment };
  } catch (error) {
    console.error('Error updating appointment:', error);
    const message = error instanceof Error ? error.message : 'No se pudo actualizar la cita.';
    return { success: false, error: message };
  }
}

export async function cancelAppointment(db: Firestore, id: string): Promise<{ success: boolean; error?: string; cancelledDate?: string }> {
  const appointmentRef = doc(db, 'appointments', id);
  try {
    const apptDoc = await getDoc(appointmentRef);
    if (!apptDoc.exists()) {
      return { success: false, error: 'Cita no encontrada' };
    }
    const cancelledDate = apptDoc.data().date;
    await updateDoc(appointmentRef, { status: 'cancelled' });
    return { success: true, cancelledDate };
  } catch (error) {
    console.error('Error cancelling appointment:', error);
    const message = error instanceof Error ? error.message : 'No se pudo cancelar la cita.';
    return { success: false, error: message };
  }
}

export async function cancelAppointmentByAdmin(db: Firestore, id: string): Promise<{ success: boolean; error?: string }> {
    const appointmentRef = doc(db, 'appointments', id);
    try {
        const apptDoc = await getDoc(appointmentRef);
        if (!apptDoc.exists()) {
            return { success: false, error: 'Cita no encontrada.' };
        }
        const appointment = apptDoc.data() as Appointment;
        const user = await findUserById(db, appointment.userId);

        await updateDoc(appointmentRef, { status: 'cancelled' });

        if (user && user.email && appointment.date && appointment.time) {
            sendCancellationEmail({
                customerName: user.name,
                customerEmail: user.email,
                appointmentDate: appointment.date,
                appointmentTime: appointment.time,
            }).catch(e => console.error('AI Cancellation Email flow failed:', e));
        }

        return { success: true };
    } catch (error) {
        console.error('Error cancelling appointment by admin:', error);
        const message = error instanceof Error ? error.message : 'No se pudo cancelar la cita.';
        return { success: false, error: message };
    }
}

export async function deleteAppointment(db: Firestore, id: string): Promise<{ success: boolean; error?: string }> {
  const appointmentRef = doc(db, 'appointments', id);
  try {
    await deleteDoc(appointmentRef);
    return { success: true };
  } catch (error) {
    console.error('Error deleting appointment:', error);
    const message = error instanceof Error ? error.message : 'No se pudo eliminar la cita.';
    return { success: false, error: message };
  }
}


// --- BUSINESS SETTINGS ---

export async function getBusinessSettings(db: Firestore): Promise<BusinessSettings> {
  const settingsRef = doc(db, 'settings', 'default');
  const docSnap = await getDoc(settingsRef);

  if (docSnap.exists()) {
    return docSnap.data() as BusinessSettings;
  } else {
    // If settings don't exist, create and return default settings.
    const defaultSettings: BusinessSettings = {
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
    };
    await setDoc(settingsRef, defaultSettings);
    return defaultSettings;
  }
}

export async function updateBusinessSettings(
  db: Firestore,
  settings: BusinessSettings
): Promise<{ success: boolean; error?: string }> {
  const settingsRef = doc(db, 'settings', 'default');
  try {
    await setDoc(settingsRef, settings, { merge: true });
    return { success: true };
  } catch (error) {
    console.error('Error updating business settings:', error);
    const message = error instanceof Error ? error.message : 'No se pudo guardar la configuración.';
    return { success: false, error: message };
  }
}
