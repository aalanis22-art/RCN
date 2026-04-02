'use server';

import fs from 'fs/promises';
import path from 'path';
import { format } from 'date-fns';

const dataDir = path.join(process.cwd(), 'src', 'lib', 'db');
const backupDir = path.join(process.cwd(), 'backups');

export async function createBackup(): Promise<{ success: boolean; backupPath: string }> {
  const usersPath = path.join(dataDir, 'users.json');
  const appointmentsPath = path.join(dataDir, 'appointments.json');

  const timestamp = format(new Date(), 'yyyy-MM-dd_HH-mm-ss');
  const backupSubDir = path.join(backupDir, `backup-${timestamp}`);

  try {
    // Ensure backup directory exists
    await fs.mkdir(backupSubDir, { recursive: true });

    // Read source files
    const usersData = await fs.readFile(usersPath, 'utf-8');
    const appointmentsData = await fs.readFile(appointmentsPath, 'utf-8');

    // Write to backup files
    await fs.writeFile(path.join(backupSubDir, 'users.json'), usersData, 'utf-8');
    await fs.writeFile(path.join(backupSubDir, 'appointments.json'), appointmentsData, 'utf-8');

    return { success: true, backupPath: backupSubDir };
  } catch (error) {
    console.error('Failed to create backup:', error);
    throw new Error('Failed to create backup');
  }
}

export async function listBackups(): Promise<string[]> {
    try {
        await fs.mkdir(backupDir, { recursive: true });
        const entries = await fs.readdir(backupDir, { withFileTypes: true });
        return entries
            .filter(entry => entry.isDirectory() && entry.name.startsWith('backup-'))
            .map(entry => entry.name.replace('backup-', ''));
    } catch (error) {
        console.error('Failed to list backups:', error);
        throw new Error('Failed to list backups');
    }
}

export async function restoreBackup(backupTimestamp: string): Promise<void> {
    const backupSubDir = path.join(backupDir, `backup-${backupTimestamp}`);
    const backupUsersPath = path.join(backupSubDir, 'users.json');
    const backupAppointmentsPath = path.join(backupSubDir, 'appointments.json');

    const targetUsersPath = path.join(dataDir, 'users.json');
    const targetAppointmentsPath = path.join(dataDir, 'appointments.json');

    try {
        // Read from backup
        const usersData = await fs.readFile(backupUsersPath, 'utf-8');
        const appointmentsData = await fs.readFile(backupAppointmentsPath, 'utf-8');

        // Write to main data directory
        await fs.writeFile(targetUsersPath, usersData, 'utf-8');
        await fs.writeFile(targetAppointmentsPath, appointmentsData, 'utf-8');
    } catch (error) {
        console.error(`Failed to restore backup ${backupTimestamp}:`, error);
        throw new Error(`Failed to restore backup ${backupTimestamp}`);
    }
}
