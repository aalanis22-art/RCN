// src/services/notification-service.ts
export async function sendConfirmationEmail(
  name: string,
  email: string,
  appointmentDateTime: string,
  serviceType: string
): Promise<void> {
  console.log('--- Sending Confirmation Email ---');
  console.log(`To: ${name} <${email}>`);
  console.log(`Service: ${serviceType}`);
  console.log(`Time: ${new Date(appointmentDateTime).toLocaleString()}`);
  console.log('---------------------------------');
  // In a real app, this would use an email service like SendGrid, Resend, etc.
  return Promise.resolve();
}

export async function sendCancellationEmail(
  name: string,
  email: string,
  appointmentDate: string,
  appointmentTime: string
): Promise<void> {
  console.log('--- Sending Cancellation Email ---');
  console.log(`From: RCN Barber Shop <barberrcn@gmail.com>`);
  console.log(`To: ${name} <${email}>`);
  console.log(`BCC: barberrcn@gmail.com`);
  console.log('Subject: Cancelación de su cita en RCN Barber Shop');
  console.log('');
  console.log(`Hola ${name},`);
  console.log('');
  console.log('Le informamos que su cita ha sido cancelada.');
  console.log('');
  console.log('Detalles de la cita cancelada:');
  console.log(` - Fecha: ${appointmentDate}`);
  console.log(` - Hora: ${appointmentTime}`);
  console.log('');
  console.log('Si tiene alguna pregunta, no dude en contactarnos.');
  console.log('');
  console.log('Saludos,');
  console.log('El equipo de RCN Barber Shop');
  console.log('---------------------------------');
  // In a real app, this would use an email service like SendGrid, Resend, etc.
  return Promise.resolve();
}

export async function addEventToGoogleCalendar(
  customerName: string,
  appointmentDateTime: string,
  serviceType: string
): Promise<void> {
  console.log('--- Adding Event to Google Calendar ---');
  console.log(`Event: ${serviceType} for ${customerName}`);
  console.log(`Time: ${new Date(appointmentDateTime).toLocaleString()}`);
  console.log('-------------------------------------');
  // In a real app, this would use the Google Calendar API.
  return Promise.resolve();
}
