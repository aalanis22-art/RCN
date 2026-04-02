'use client';

import { collection, writeBatch, Firestore, doc } from 'firebase/firestore';
import usersData from '@/lib/db/users.json';
import appointmentsData from '@/lib/db/appointments.json';

/**
 * Seeds the Firestore database with initial data for users and appointments.
 * This function is intended to be called from the client-side, for example,
 * from an admin panel. It will overwrite existing data with the same IDs.
 *
 * @param db The Firestore instance.
 */
export async function seedDatabase(db: Firestore): Promise<void> {
  const batch = writeBatch(db);
  const usersCollection = collection(db, 'users');
  const appointmentsCollection = collection(db, 'appointments');

  // Seed users by setting documents with specific IDs
  usersData.forEach(user => {
    const userDocRef = doc(usersCollection, user.id);
    batch.set(userDocRef, user);
  });

  // Seed appointments by setting documents with specific IDs
  appointmentsData.forEach(appointment => {
    const appointmentDocRef = doc(appointmentsCollection, appointment.id);
    batch.set(appointmentDocRef, appointment);
  });

  console.log('Seeding database...');
  try {
    await batch.commit();
    console.log('Database seeded successfully.');
  } catch (error) {
    console.error('Error seeding database:', error);
    throw new Error('Failed to seed database.');
  }
}
