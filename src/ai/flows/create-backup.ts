'use server';

/**
 * @fileOverview This file defines a Genkit flow for creating backups of application data.
 *
 * - createBackup: A function that creates a backup of users and appointments data.
 */
import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { createBackup as createBackupService } from '@/services/backup-service';

export async function createBackup(): Promise<{ success: boolean; backupPath?: string; error?: string }> {
  return createBackupFlow();
}

const createBackupFlow = ai.defineFlow(
  {
    name: 'createBackupFlow',
    inputSchema: z.void(),
    outputSchema: z.object({
      success: z.boolean(),
      backupPath: z.string().optional(),
      error: z.string().optional(),
    }),
  },
  async () => {
    try {
      const result = await createBackupService();
      console.log('Backup created successfully at:', result.backupPath);
      return { success: true, backupPath: result.backupPath };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
      console.error('Backup creation failed:', errorMessage);
      return { success: false, error: `Backup creation failed: ${errorMessage}` };
    }
  }
);
