import { Profile, Proctor, School, Student, UserRole } from '../types/database';
import { generateUuid, tenantStore } from './supabase';

export type StudentPasswordPolicy = 'anbk_random' | 'birth_date' | 'fixed';

/**
 * Generates an unambiguous uppercase alphanumeric password in ANBK style (e.g., K7M9X2).
 */
export function generateAnbkPassword(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Computes initial student password based on chosen policy.
 */
export function buildStudentInitialPassword(
  policy: StudentPasswordPolicy,
  options?: { birthDate?: string; fixedPassword?: string }
): string {
  if (policy === 'birth_date' && options?.birthDate) {
    // Convert YYYY-MM-DD -> DDMMYYYY
    const parts = options.birthDate.split('-');
    if (parts.length === 3) {
      return `${parts[2]}${parts[1]}${parts[0]}`;
    }
  }
  if (policy === 'fixed' && options?.fixedPassword?.trim()) {
    return options.fixedPassword.trim();
  }
  return generateAnbkPassword(6);
}

/**
 * Finds the login profile associated with a Student record.
 */
export function findStudentProfile(
  student: Student,
  profiles: (Profile & { role: UserRole; password?: string })[]
): (Profile & { role: UserRole; password?: string }) | undefined {
  const nisnLower = student.nisn.trim().toLowerCase();
  return profiles.find(
    (p) =>
      p.role === 'student' &&
      ((student.user_id && p.id === student.user_id) ||
        p.id === student.id ||
        p.email.toLowerCase() === nisnLower ||
        p.email.toLowerCase().startsWith(nisnLower + '@'))
  );
}

/**
 * Finds the login profile associated with a Proctor record.
 */
export function findProctorProfile(
  proctor: Proctor,
  profiles: (Profile & { role: UserRole; password?: string })[]
): (Profile & { role: UserRole; password?: string }) | undefined {
  return profiles.find(
    (p) => p.role === 'proctor' && Boolean(proctor.user_id) && p.id === proctor.user_id
  );
}

/**
 * Creates or updates a student's login profile and links student.user_id.
 */
export function upsertStudentAccount(params: {
  student: Student;
  school?: School;
  username?: string;
  password: string;
}): Profile & { role: UserRole; password?: string } {
  const { student, username, password } = params;
  const profiles = tenantStore.getProfiles();
  const existing = findStudentProfile(student, profiles);
  const nowIso = new Date().toISOString();

  const finalUsername = (username?.trim() || existing?.email || student.nisn.trim()).toLowerCase();
  const profileId = existing?.id || student.user_id || generateUuid();

  const savedProfile: Profile & { role: UserRole; password?: string } = {
    id: profileId,
    school_id: student.school_id,
    full_name: student.full_name,
    email: finalUsername,
    phone: existing?.phone || '',
    role: 'student',
    password: password.trim() || generateAnbkPassword(6),
    created_at: existing?.created_at || nowIso,
    updated_at: nowIso,
  };

  tenantStore.saveProfile(savedProfile);

  if (student.user_id !== profileId) {
    tenantStore.updateStudent({
      ...student,
      user_id: profileId,
    });
  }

  return savedProfile;
}

/**
 * Generates an automatic Proctor login username (e.g., proktor1@npsn.sch.id or PRK-01).
 */
export function suggestProctorUsername(
  school: School | undefined,
  existingProctorsCount: number
): string {
  const seq = String(existingProctorsCount + 1).padStart(2, '0');
  const npsn = school?.npsn || 'sekolah';
  return `PRK-${npsn}-${seq}`;
}
