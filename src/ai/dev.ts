import { config } from 'dotenv';
config();

import '@/ai/flows/automate-booking-notifications.ts';
import '@/ai/flows/send-cancellation-email.ts';
import '@/ai/flows/create-backup.ts';
