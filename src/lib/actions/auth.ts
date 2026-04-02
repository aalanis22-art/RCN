'use client';
import {
  collection,
  query,
  where,
  getDocs,
  limit,
  doc,
  setDoc,
  Firestore,
  getDoc,
  addDoc,
  writeBatch
} from 'firebase/firestore';
import type { User } from '@/lib/types';
import usersData from '@/lib/db/users.json';
import appointmentsData from '@/lib/db/appointments.json';

async function seedDatabase(db: Firestore): Promise<void> {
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

async function isDbEmpty(db: Firestore): Promise<boolean> {
    const usersRef = collection(db, 'users');
    const q = query(usersRef, limit(1));
    const snapshot = await getDocs(q);
    return snapshot.empty;
}

export async function findUserByPhone(db: Firestore, phone: string): Promise<User | null> {
  
  // Check if the database is empty, and seed if it is.
  if (await isDbEmpty(db)) {
    console.log("Database is empty, seeding with initial data...");
    await seedDatabase(db);
  }

  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('phone', '==', phone), limit(1));
  
  try {
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return null;
    }
    const userDoc = querySnapshot.docs[0];
    return { id: userDoc.id, ...userDoc.data() } as User;
  } catch (error) {
    console.error("Error finding user by phone:", error);
    // This will be caught by the UI and shown to the user.
    throw error;
  }
}

export async function createUser(
  db: Firestore,
  data: {
    name: string;
    lastName: string;
    phone: string;
    email?: string;
  }
): Promise<{ success: boolean; user?: User; error?: string }> {
  const usersRef = collection(db, 'users');

  // First, check if a user with this phone number already exists.
  const existingQuery = query(usersRef, where('phone', '==', data.phone), limit(1));
  
  try {
    const existingSnapshot = await getDocs(existingQuery);

    if (!existingSnapshot.empty) {
      return { success: false, error: 'User with this phone number already exists.'};
    }

    // If no user exists, create a new one.
    const newUserDoc = {
      ...data,
      role: 'customer' as const, // Default role
      address: '',
      dni: '',
      poblacion: '',
      provincia: '',
      createdAt: new Date().toISOString(),
      isBlocked: false,
    };
    const docRef = await addDoc(usersRef, newUserDoc);
    const newUser: User = {
      id: docRef.id,
      ...newUserDoc
    }
    return { success: true, user: newUser };
  } catch (error) {
     const message = error instanceof Error ? error.message : 'Could not create user.';
    console.error("Error creating user:", error);
    return { success: false, error: message };
  }
}

export async function findUserById(db: Firestore, userId: string): Promise<User | null> {
    const userRef = doc(db, 'users', userId);
    try {
        const docSnap = await getDoc(userRef);
        if (docSnap.exists()) {
            return { id: docSnap.id, ...docSnap.data() } as User;
        }
        return null;
    } catch (error) {
        console.error("Error finding user by ID:", error);
        return null;
    }
}
