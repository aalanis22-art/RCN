// src/ai/flows/send-cancellation-email.ts
'use server';

/**
 * @fileOverview This file defines a Genkit flow for sending cancellation emails.
 *
 * - `sendCancellationEmailFlow`: A function that sends an email notification to a customer when their appointment is cancelled.
 * - `SendCancellationEmailInput`: The input type for the `sendCancellationEmailFlow` function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { sendCancellationEmail as sendEmail } from '@/services/notification-service';

const SendCancellationEmailInputSchema = z.object({
  customerName: z.string().describe('The name of the customer.'),
  customerEmail: z.string().email().optional().or(z.literal('')).describe('The email address of the customer.'),
  appointmentDate: z.string().describe('The date of the appointment (YYYY-MM-DD).'),
  appointmentTime: z.string().describe('The time of the appointment (HH:mm).'),
});

export type SendCancellationEmailInput = z.infer<typeof SendCancellationEmailInputSchema>;

export async function sendCancellationEmail(input: SendCancellationEmailInput): Promise<void> {
    // We only want to send an email if the customer has an email address.
    if (input.customerEmail) {
        await sendCancellationEmailFlow(input);
    } else {
        console.log('Customer email is not available. Skipping sending cancellation email.');
    }
}

const sendCancellationEmailFlow = ai.defineFlow(
  {
    name: 'sendCancellationEmailFlow',
    inputSchema: SendCancellationEmailInputSchema,
    outputSchema: z.void(),
  },
  async (input) => {
    if (input.customerEmail) {
        await sendEmail(
            input.customerName,
            input.customerEmail,
            input.appointmentDate,
            input.appointmentTime
        );
    }
  }
);
