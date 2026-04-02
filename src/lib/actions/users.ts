'use client';
import {
  collection,
  doc,
  getDocs,
  updateDoc,
  deleteDoc,
  Firestore,
  query,
  where,
  writeBatch,
  getDoc
} from 'firebase/firestore';
import type { User } from '@/lib/types';
import { createUser as createUserAuth } from './auth';

export async function getAllClients(db: Firestore): Promise<User[]> {
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('role', '==', 'customer'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
}

export async function createClient(
  db: Firestore,
  data: {
    name: string;
    lastName: string;
    phone: string;
    email?: string;
  }
): Promise<{ success: boolean; user?: User; error?: string }> {
    return createUserAuth(db, data);
}

export async function updateUser(
  db: Firestore,
  id: string,
  data: Partial<Omit<User, 'id'>>
): Promise<{ success: boolean; user?: User; error?: string }> {
  const userRef = doc(db, 'users', id);
  try {
    await updateDoc(userRef, data);
    const updatedDoc = await getDoc(userRef);
    if (!updatedDoc.exists()) {
        return { success: false, error: 'User not found after update.' };
    }
    const updatedUser = { id: updatedDoc.id, ...updatedDoc.data() } as User;
    return { success: true, user: updatedUser };
  } catch (error) {
    console.error('Error updating user:', error);
    const message = error instanceof Error ? error.message : 'No se pudo actualizar el usuario.';
    return { success: false, error: message };
  }
}

export async function deleteUser(db: Firestore, id: string): Promise<{ success: boolean; error?: string }> {
  const userRef = doc(db, 'users', id);
  const appointmentsRef = collection(db, 'appointments');
  
  try {
    // Also delete user's appointments
    const q = query(appointmentsRef, where('userId', '==', id));
    const appointmentsSnapshot = await getDocs(q);
    
    const batch = writeBatch(db);
    appointmentsSnapshot.forEach(doc => {
      batch.delete(doc.ref);
    });
    batch.delete(userRef); // Delete the user itself
    
    await batch.commit();
    return { success: true };
  } catch (error) {
    console.error('Error deleting user:', error);
    const message = error instanceof Error ? error.message : 'No se pudo eliminar el usuario.';
    return { success: false, error: message };
  }
}
