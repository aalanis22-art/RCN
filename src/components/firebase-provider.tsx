'use client';

import { createContext, useEffect, useState, ReactNode } from 'react';
import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

interface FirebaseContextType {
  app: FirebaseApp | null;
  db: Firestore | null;
  auth: Auth | null;
}

export const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);

function initialize() {
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    const auth = getAuth(app);
    return { app, db, auth };
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [firebaseInstances, setFirebaseInstances] = useState<FirebaseContextType>({
    app: null,
    db: null,
    auth: null,
  });

  useEffect(() => {
    if (getApps().length === 0) {
      const { app, db, auth } = initialize();
      setFirebaseInstances({ app, db, auth });
    } else {
      const app = getApps()[0];
      setFirebaseInstances({
        app,
        db: getFirestore(app, firebaseConfig.firestoreDatabaseId),
        auth: getAuth(app),
      });
    }
  }, []);

  return (
    <FirebaseContext.Provider value={firebaseInstances}>
      {children}
    </FirebaseContext.Provider>
  );
}
