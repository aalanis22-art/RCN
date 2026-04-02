// set-admin-claim.js
/*
Este script asigna una notificación personalizada de administrador (`admin: true`) a un usuario de Firebase.
Para ejecutarlo:
1. Asegúrate de tener credenciales de administrador de Firebase configuradas en tu entorno.
   La forma más fácil es instalar la CLI de Firebase (`npm install -g firebase-tools`) y luego ejecutar `firebase login`.
   Luego, ejecuta `gcloud auth application-default login`.
2. Instala el SDK de Admin: `npm install firebase-admin`
3. Ejecuta el script pasando el UID del usuario como argumento:
   `node set-admin-claim.js 'UID_DEL_USUARIO_ADMIN'`
*/

const admin = require('firebase-admin');

// No necesitas un archivo de clave de servicio si estás autenticado a través de la CLI de gcloud.
admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  // Asegúrate de que el projectId en firebase-provider.tsx sea el correcto.
  // O puedes especificarlo aquí:
  // projectId: 'rcn-barber-shop-v2-79978-b2842'
});

const uid = process.argv[2];

if (!uid) {
  console.error('Error: Por favor, proporciona el UID del usuario como argumento.');
  console.log("Uso: node set-admin-claim.js 'UID_DEL_USUARIO_ADMIN'");
  process.exit(1);
}

admin.auth().setCustomUserClaims(uid, { admin: true })
  .then(() => {
    console.log(`¡Éxito! Se ha asignado la notificación de administrador al usuario: ${uid}`);
    console.log('El usuario ahora tiene permisos de administrador. Por favor, cierra sesión y vuelve a iniciarla en la aplicación para que los cambios surtan efecto.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Error al asignar la notificación de administrador:', error);
    process.exit(1);
  });
