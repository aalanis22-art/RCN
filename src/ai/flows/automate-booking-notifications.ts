// src/ai/flows/automate-booking-notifications.ts
'use server';

/**
 * @fileOverview This file defines a Genkit flow for automating booking notifications.
 *
 * - `automateBookingNotifications`: A function that automates sending email confirmations and adding bookings to Google Calendar.
 * - `AutomateBookingNotificationsInput`: The input type for the `automateBookingNotifications` function.
 * - `AutomateBookingNotificationsOutput`: The return type for the `automateBookingNotifications` function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AutomateBookingNotificationsInputSchema = z.object({
  customerName: z.string().describe('The name of the customer.'),
  customerEmail: z.string().email().optional().or(z.literal('')).describe('The email address of the customer.'),
  customerPhoneNumber: z.string().describe('The phone number of the customer.'),
  appointmentDateTime: z.string().describe('The date and time of the appointment (ISO format).'),
  serviceType: z.string().describe('The type of service booked (e.g., haircut, shave).'),
});

export type AutomateBookingNotificationsInput = z.infer<typeof AutomateBookingNotificationsInputSchema>;

const AutomateBookingNotificationsOutputSchema = z.object({
  emailConfirmationSentToCustomer: z.boolean().describe('Indicates if the email confirmation was successfully sent to the customer.'),
  emailConfirmationSentToAdmin: z.boolean().describe('Indicates if the email confirmation was successfully sent to the admin.'),
  googleCalendarEventCreated: z.boolean().describe('Indicates if the Google Calendar event was successfully created.'),
});

export type AutomateBookingNotificationsOutput = z.infer<typeof AutomateBookingNotificationsOutputSchema>;


import {sendConfirmationEmail, addEventToGoogleCalendar} from '@/services/notification-service';

export async function automateBookingNotifications(input: AutomateBookingNotificationsInput): Promise<AutomateBookingNotificationsOutput> {
  return automateBookingNotificationsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'automateBookingNotificationsPrompt',
  input: {schema: AutomateBookingNotificationsInputSchema},
  output: {schema: AutomateBookingNotificationsOutputSchema},
  prompt: `Based on the following booking details, send confirmation emails to the customer and the admin, and add the booking to Google Calendar.

Customer Name: {{{customerName}}}
Customer Email: {{{customerEmail}}}
Customer Phone Number: {{{customerPhoneNumber}}}
Appointment Date and Time: {{{appointmentDateTime}}}
Service Type: {{{serviceType}}}

Indicate in the output if each action was successful (email sent to customer, email sent to admin, Google Calendar event created).`,
});


const automateBookingNotificationsFlow = ai.defineFlow(
  {
    name: 'automateBookingNotificationsFlow',
    inputSchema: AutomateBookingNotificationsInputSchema,
    outputSchema: AutomateBookingNotificationsOutputSchema,
  },
  async input => {
    let emailConfirmationSentToCustomer = false;
    let emailConfirmationSentToAdmin = false;
    let googleCalendarEventCreated = false;

    try {
        if (input.customerEmail) {
            await sendConfirmationEmail(input.customerName, input.customerEmail, input.appointmentDateTime, input.serviceType);
            emailConfirmationSentToCustomer = true;
        } else {
            console.log('Customer email is not available. Skipping sending confirmation email to customer.');
        }
      await sendConfirmationEmail("Admin", 'admin@example.com', input.appointmentDateTime, input.serviceType);
      emailConfirmationSentToAdmin = true;

      await addEventToGoogleCalendar(input.customerName, input.appointmentDateTime, input.serviceType);
      googleCalendarEventCreated = true;
    } catch (error) {
      console.error('Error during notification automation:', error);
    }

    return {
      emailConfirmationSentToCustomer: emailConfirmationSentToCustomer,
      emailConfirmationSentToAdmin: emailConfirmationSentToAdmin,
      googleCalendarEventCreated: googleCalendarEventCreated,
    };
  }
);
