/**
 * EduUjian SD / SINTESA - Auth Context & Multi-Tenant Session Management
 * Mengelola autentikasi 4 peran: super_admin, school_admin, proctor, student
 * Terintegrasi dengan sinkronisasi Supabase PostgreSQL & fallback cache lokal
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { UserRole, Profile, School, ClassRoom, Subject } from '../types/database';
import {
  tenantStore,
  getSupabaseClient,
  isSupabaseReady,
  subscribeToRealtimeUpdates,
  generateUuid,
  fromDbUuid,
  toDbUuid,
} from '../lib/supabase';
import { flushServerSync } from '../lib/serverSync';
import { safeStorage } from '../lib/safeStorage';

export interface RegisterSchoolData {
  school_name: string;
  npsn: string;
  education_level: 'SD' | 'MI';
  school_type: 'negeri' | 'swasta';
  city_regency: string;
  principal_name: string;
  principal_nip?: string;
  email: string;
  password: string;
  address?: string;
  academic_year?: string;
  logo_url?: string;
  province?: string;
  district?: string;
  admin_name?: string;
  phone?: string;
}

interface AuthContextType {
  user: (Profile & { role: UserRole }) | null;
  currentSchool: School | null;
  role: UserRole | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginStudent: (schoolNpsn: string, nisn: string) => Promise<{ success: boolean; error?: string }>;
  registerSchool: (data: RegisterSchoolData) => Promise<{ success: boolean; error?: string; schoolId?: string }>;
  logout: () => void;
  updateCurrentUser: (updated: Profile & { role: UserRole }) => void;
  resetPassword: (email: string) => Promise<{ success: boolean; message: string }>;
  allSchools: School[];
  refreshSchoolData: () => void;
  syncAllFromSupabase: () => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<(Profile & { role: UserRole }) | null>(null);
  const [currentSchool, setCurrentSchool] = useState<School | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [allSchools, setAllSchools] = useState<School[]>([]);

  const refreshSchoolData = () => {
    const schools = tenantStore.getSchools();
    setAllSchools(schools);
    if (user?.school_id) {
      const current = schools.find((s) => s.id === user.school_id) || null;
      setCurrentSchool(current);
    }
  };

  const syncAllFromSupabase = useCallback(async () => {
    const res = await tenantStore.syncFromSupabase();
    const schools = tenantStore.getSchools();
    setAllSchools(schools);
    if (res.ok) {
      const profiles = tenantStore.getProfiles();
      setUser((prevUser) => {
        if (!prevUser) return prevUser;
        const freshProfile = profiles.find(
          (p) =>
            p.id === prevUser.id ||
            (p.email || '').trim().toLowerCase() === (prevUser.email || '').trim().toLowerCase()
        );
        if (!freshProfile) return prevUser;
        const updatedUser = { ...prevUser, ...freshProfile, role: freshProfile.role };
        safeStorage.setItem('edujian_active_session', JSON.stringify(updatedUser));
        return updatedUser;
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sintesa-realtime-sync'));
      }
    }
    return res;
  }, []);

  useEffect(() => {
    const initAuth = async () => {
      setIsLoading(true);
      const syncRes = await tenantStore.syncFromSupabase();
      const schools = tenantStore.getSchools();
      setAllSchools(schools);

      const savedUserStr = safeStorage.getItem('edujian_active_session');
      if (savedUserStr) {
        try {
          const parsedUser = JSON.parse(savedUserStr);
          const freshProfile = tenantStore
            .getProfiles()
            .find(
              (p) =>
                p.id === parsedUser.id ||
                (p.email || '').trim().toLowerCase() === (parsedUser.email || '').trim().toLowerCase()
            );

          // Pastikan akun super_admin benar-benar terdaftar di Supabase (bukan cache lama)
          if (parsedUser.role === 'super_admin' && isSupabaseReady() && syncRes.ok) {
            let validInSupabase = Boolean(freshProfile && freshProfile.role === 'super_admin');
            if (!validInSupabase) {
              const sb = getSupabaseClient();
              if (sb) {
                const { data: sessionData } = await sb.auth.getSession().catch(() => ({ data: { session: null } }));
                const authUser = sessionData?.session?.user;
                if (
                  authUser &&
                  (authUser.id === parsedUser.id ||
                    (authUser.email || '').toLowerCase() === (parsedUser.email || '').toLowerCase())
                ) {
                  validInSupabase = true;
                }
              }
            }
            if (!validInSupabase) {
              safeStorage.removeItem('edujian_active_session');
              setUser(null);
              setCurrentSchool(null);
              setIsLoading(false);
              return;
            }
          }

          const resolvedUser = freshProfile
            ? { ...parsedUser, ...freshProfile, role: freshProfile.role }
            : parsedUser;
          setUser(resolvedUser);
          if (freshProfile) {
            safeStorage.setItem('edujian_active_session', JSON.stringify(resolvedUser));
          }
          if (resolvedUser.school_id) {
            const sch = schools.find((s) => s.id === resolvedUser.school_id) || null;
            setCurrentSchool(sch);
          }
        } catch {
          safeStorage.removeItem('edujian_active_session');
        }
      } else {
        setUser(null);
        setCurrentSchool(null);
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  useEffect(() => {
    let lastSyncAt = Date.now();
    const handleFocusOrVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastSyncAt < 5000) return;
      lastSyncAt = now;
      void syncAllFromSupabase();
    };
    window.addEventListener('focus', handleFocusOrVisible);
    window.addEventListener('online', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      window.removeEventListener('focus', handleFocusOrVisible);
      window.removeEventListener('online', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [syncAllFromSupabase]);

  // Sinkronisasi Supabase Realtime saat pengguna aktif
  useEffect(() => {
    if (isLoading || !user || !isSupabaseReady()) return;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToRealtimeUpdates(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void syncAllFromSupabase();
      }, 900);
    });
    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      unsubscribe();
    };
  }, [isLoading, user?.id, syncAllFromSupabase]);

  useEffect(() => {
    if (user?.school_id) {
      const sch = allSchools.find((s) => s.id === user.school_id) || null;
      setCurrentSchool(sch);
    } else {
      setCurrentSchool(null);
    }
  }, [user, allSchools]);

  // Login Email / Username / NISN & Password
  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    const syncRes = await tenantStore.syncFromSupabase();
    setAllSchools(tenantStore.getSchools());

    const sbLogin = getSupabaseClient();
    const inputClean = email.trim().toLowerCase();
    const cachedProfiles = tenantStore.getProfiles();

    if (!isSupabaseReady() && cachedProfiles.length === 0) {
      return {
        success: false,
        error:
          syncRes.error ||
          'Koneksi Supabase belum terkonfigurasi pada environment ini (VITE_SUPABASE_URL / SUPABASE_URL dan ANON_KEY belum tersedia).',
      };
    }

    // 1. Coba via Supabase Auth jika online & terkonfigurasi
    let supabaseAuthErrorMsg: string | null = null;
    if (isSupabaseReady() && sbLogin) {
      const candidateEmails: string[] = [];
      const addCandidate = (raw?: string | null) => {
        const cleaned = (raw || '').trim();
        if (cleaned.includes('@') && !candidateEmails.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
          candidateEmails.push(cleaned);
        }
      };

      if (email.includes('@')) {
        addCandidate(email.trim());
      } else if (inputClean) {
        const localMatches = cachedProfiles
          .filter((p) => {
            const pEmail = (p.email || '').trim().toLowerCase();
            const pName = (p.full_name || '').trim().toLowerCase();
            return (
              pEmail.includes('@') &&
              (pEmail === inputClean || pEmail.split('@')[0] === inputClean || pName === inputClean)
            );
          })
          .sort((a, b) => (a.role === 'super_admin' ? -1 : b.role === 'super_admin' ? 1 : 0));

        localMatches.forEach((m) => addCandidate(m.email));

        if (candidateEmails.length === 0) {
          try {
            const { data: lookupRows } = await sbLogin
              .from('profiles')
              .select('email, role, updated_at')
              .or(`email.ilike.${inputClean}@%,full_name.ilike.${inputClean}`)
              .order('updated_at', { ascending: false })
              .limit(5);
            if (Array.isArray(lookupRows)) {
              const sorted = [...lookupRows].sort((a: any, b: any) =>
                a?.role === 'super_admin' ? -1 : b?.role === 'super_admin' ? 1 : 0
              );
              sorted.forEach((r: any) => addCandidate(r?.email));
            }
          } catch {
            // Ignore username lookup error
          }
        }
      }

      for (const authEmailCandidate of candidateEmails) {
        try {
          const { data: authData, error: authError } = await sbLogin.auth.signInWithPassword({
            email: authEmailCandidate,
            password,
          });
          if (authError) {
            supabaseAuthErrorMsg = authError.message || supabaseAuthErrorMsg;
            if (authError.message?.toLowerCase().includes('email not confirmed')) {
              break;
            }
            continue;
          }
          if (authData.user) {
            const authUid = authData.user.id;
            const authEmail = (authData.user.email || authEmailCandidate).trim();

            const byIdRes = await sbLogin
              .from('profiles')
              .select('*')
              .eq('id', authUid)
              .limit(1);
            let profileData = Array.isArray(byIdRes.data) ? byIdRes.data[0] || null : null;

            if (!profileData && authEmail) {
              const byEmailRes = await sbLogin
                .from('profiles')
                .select('*')
                .ilike('email', authEmail)
                .order('updated_at', { ascending: false })
                .limit(1);
              profileData = Array.isArray(byEmailRes.data) ? byEmailRes.data[0] || null : null;
            }

            const roleUserIds =
              profileData?.id && profileData.id !== authUid
                ? [authUid, profileData.id]
                : [authUid];
            const { data: roleRows } = await sbLogin
              .from('user_roles')
              .select('role, school_id')
              .in('user_id', roleUserIds);

            const rolesList = Array.isArray(roleRows)
              ? roleRows.map((r: any) => r.role as UserRole)
              : [];
            const metaRole = (authData.user.app_metadata?.role ||
              authData.user.user_metadata?.role) as UserRole | undefined;
            const resolvedRole: UserRole | undefined = rolesList.includes('super_admin')
              ? 'super_admin'
              : rolesList[0] ||
                (profileData?.role as UserRole | undefined) ||
                (metaRole &&
                ['super_admin', 'school_admin', 'proctor', 'student'].includes(metaRole)
                  ? metaRole
                  : undefined);

            if (!profileData && !resolvedRole) {
              await sbLogin.auth.signOut().catch(() => {});
              return {
                success: false,
                error:
                  'Email & password valid di Supabase Auth, tetapi data profil dan peran belum terdaftar di tabel public.profiles / public.user_roles. Jalankan SQL pendaftaran akun Super Admin di Supabase.',
              };
            }

            const finalRole: UserRole = resolvedRole || 'school_admin';
            const nowIso = new Date().toISOString();
            const loggedIn: Profile & { role: UserRole } = profileData
              ? {
                  id: fromDbUuid(profileData.id),
                  school_id: profileData.school_id ? fromDbUuid(profileData.school_id) : null,
                  full_name: profileData.full_name,
                  email: profileData.email,
                  phone: profileData.phone || '',
                  avatar_url: profileData.avatar_url || undefined,
                  created_at: profileData.created_at,
                  updated_at: profileData.updated_at,
                  role: finalRole,
                }
              : {
                  id: fromDbUuid(authUid),
                  school_id: (authData.user.app_metadata?.school_id ||
                    authData.user.user_metadata?.school_id ||
                    null) as string | null,
                  full_name:
                    (authData.user.user_metadata?.full_name as string) ||
                    authEmail.split('@')[0] ||
                    'Pengguna SINTESA',
                  email: authEmail,
                  phone: (authData.user.phone as string) || '',
                  created_at: authData.user.created_at || nowIso,
                  updated_at: nowIso,
                  role: finalRole,
                };

            if (!profileData) {
              tenantStore.saveProfile(loggedIn);
              await tenantStore.flushSupabaseWrites();
            }

            if (loggedIn.school_id) {
              const school = tenantStore.getSchools().find((s) => s.id === loggedIn.school_id);
              if (school && school.status === 'suspended') {
                return {
                  success: false,
                  error: 'Akun sekolah sedang dinonaktifkan oleh Administrator Pusat.',
                };
              }
            }

            setUser(loggedIn);
            safeStorage.setItem('edujian_active_session', JSON.stringify(loggedIn));
            tenantStore.addAuditLog({
              school_id: loggedIn.school_id,
              user_id: loggedIn.id,
              user_role: loggedIn.role,
              user_email: loggedIn.email,
              action: 'LOGIN',
              entity_type: 'AUTH',
              entity_id: loggedIn.id,
              details: { role: loggedIn.role, via: 'supabase_auth' },
            });
            return { success: true };
          }
        } catch (e: any) {
          supabaseAuthErrorMsg = e?.message || supabaseAuthErrorMsg;
          console.warn('Supabase Auth login fallback to profiles store:', e);
        }
      }
    }

    // 2. Autentikasi via Tabel profiles & user_roles Supabase (tersinkron ke cache lokal)
    let profiles = [...cachedProfiles];
    const passwordTrimmed = password.trim();
    const matchesPassword = (stored?: string) =>
      Boolean(stored) &&
      (stored === password || (passwordTrimmed.length > 0 && stored!.trim() === passwordTrimmed));

    // Query langsung ke Supabase jika belum ada di cache lokal (mendukung duplikasi email dengan aman)
    if (
      isSupabaseReady() &&
      sbLogin &&
      !profiles.some((p) => {
        const pEmail = (p.email || '').trim().toLowerCase();
        return pEmail === inputClean || pEmail.split('@')[0] === inputClean;
      })
    ) {
      try {
        const directQuery = email.includes('@')
          ? sbLogin
              .from('profiles')
              .select('*')
              .ilike('email', inputClean)
              .order('updated_at', { ascending: false })
              .limit(5)
          : sbLogin
              .from('profiles')
              .select('*')
              .or(`email.ilike.${inputClean},email.ilike.${inputClean}@%`)
              .order('updated_at', { ascending: false })
              .limit(5);

        const { data: directProfiles } = await directQuery;
        if (Array.isArray(directProfiles) && directProfiles.length > 0) {
          const ids = directProfiles.map((p: any) => p.id);
          const { data: roleRows } = await sbLogin
            .from('user_roles')
            .select('user_id, role')
            .in('user_id', ids);
          const rolesMap = new Map<string, UserRole[]>();
          if (Array.isArray(roleRows)) {
            roleRows.forEach((r: any) => {
              const arr = rolesMap.get(r.user_id) || [];
              if (r.role) arr.push(r.role as UserRole);
              rolesMap.set(r.user_id, arr);
            });
          }

          directProfiles.forEach((dp: any) => {
            const roles = rolesMap.get(dp.id) || [];
            const resolvedRole: UserRole = roles.includes('super_admin')
              ? 'super_admin'
              : roles[0] || (dp.role as UserRole) || 'student';
            profiles.push({
              id: fromDbUuid(dp.id),
              school_id: dp.school_id ? fromDbUuid(dp.school_id) : null,
              full_name: dp.full_name,
              email: dp.email,
              phone: dp.phone || '',
              avatar_url: dp.avatar_url || undefined,
              role: resolvedRole,
              password:
                typeof dp.password === 'string' && dp.password.length > 0
                  ? dp.password
                  : undefined,
              created_at: dp.created_at,
              updated_at: dp.updated_at,
            });
          });
        }
      } catch {
        // Ignore targeted lookup error
      }
    }

    let found = profiles.find((p) => {
      const pEmail = (p.email || '').trim().toLowerCase();
      const isEmailMatch = pEmail === inputClean;
      const isIdMatch = (p.id || '').trim().toLowerCase() === inputClean;
      const isUsernamePrefix = pEmail.includes('@') && pEmail.split('@')[0] === inputClean;
      return (isEmailMatch || isIdMatch || isUsernamePrefix) && matchesPassword(p.password);
    });

    // Jika input berupa NIP proktor dengan profil tertaut
    if (!found) {
      const allProctors = tenantStore.getProctors();
      const matchedProctor = allProctors.find(
        (pr) => pr.nip && pr.nip.trim().toLowerCase() === inputClean
      );
      if (matchedProctor?.user_id) {
        const linkedProctor = profiles.find(
          (p) => p.role === 'proctor' && p.id === matchedProctor.user_id
        );
        if (linkedProctor && matchesPassword(linkedProctor.password)) {
          found = linkedProctor;
        }
      }
    }

    // Jika input berupa NISN/NIS siswa dan siswa tersebut memiliki profil tertaut (user_id) dengan username berbeda
    if (!found) {
      const allStudents = tenantStore.getStudents();
      const matchedStudent = allStudents.find(
        (st) =>
          st.nisn.trim().toLowerCase() === inputClean ||
          (st.nis && st.nis.trim().toLowerCase() === inputClean)
      );

      if (matchedStudent) {
        const linkedProfile = profiles.find(
          (p) =>
            p.role === 'student' &&
            ((matchedStudent.user_id && p.id === matchedStudent.user_id) ||
              p.id === matchedStudent.id ||
              (p.email || '').trim().toLowerCase() === matchedStudent.nisn.trim().toLowerCase() ||
              (p.email || '').trim().toLowerCase().startsWith(matchedStudent.nisn.trim().toLowerCase() + '@'))
        );

        if (linkedProfile) {
          if (matchesPassword(linkedProfile.password)) {
            found = linkedProfile;
          }
        } else if (passwordTrimmed === 'password123') {
          // Fallback untuk siswa lama yang belum dibuatkan akun khusus
          const studentSchool = tenantStore.getSchools().find((s) => s.id === matchedStudent.school_id);
          const studentUser: Profile & { role: UserRole; password?: string } = {
            id: matchedStudent.id,
            school_id: matchedStudent.school_id,
            full_name: matchedStudent.full_name,
            email: `${matchedStudent.nisn}@siswa.${studentSchool?.npsn || 'sd'}.id`,
            phone: '',
            role: 'student',
            password: 'password123',
            created_at: matchedStudent.created_at,
            updated_at: matchedStudent.created_at,
          };
          found = studentUser;
        }
      }
    }

    if (!found) {
      if (!isSupabaseReady()) {
        return {
          success: false,
          error:
            syncRes.error ||
            'Koneksi Supabase belum aktif di environment ini (VITE_SUPABASE_URL / SUPABASE_URL dan VITE_SUPABASE_ANON_KEY / SUPABASE_ANON_KEY belum terpasang lengkap).',
        };
      }
      if (isSupabaseReady() && !syncRes.ok && syncRes.error) {
        return {
          success: false,
          error: `Gagal sinkronisasi database Supabase (${syncRes.error}). Pastikan skrip SQL Editor di Supabase sudah dijalankan.`,
        };
      }
      if (supabaseAuthErrorMsg) {
        const lowerAuthErr = supabaseAuthErrorMsg.toLowerCase();
        if (lowerAuthErr.includes('email not confirmed')) {
          return {
            success: false,
            error:
              'Email akun belum dikonfirmasi di Supabase Authentication. Aktifkan opsi "Auto Confirm User" pada menu Authentication → Users di Supabase.',
          };
        }
        if (
          lowerAuthErr.includes('invalid api key') ||
          lowerAuthErr.includes('failed to fetch') ||
          lowerAuthErr.includes('fetch')
        ) {
          return {
            success: false,
            error: `Gagal terhubung ke Supabase Auth (${supabaseAuthErrorMsg}). Periksa URL dan Anon Key Supabase.`,
          };
        }
      }
      return { success: false, error: 'Username / ID Pengguna atau kata sandi tidak cocok. Silakan periksa kembali.' };
    }

    // Periksa status aktif akun proktor atau siswa
    if (found.role === 'proctor' && found.school_id) {
      const proctorRec = tenantStore
        .getProctors(found.school_id)
        .find((pr) => pr.user_id === found!.id);
      if (proctorRec && proctorRec.is_active === false) {
        return { success: false, error: 'Akun pengawas Anda sedang dinonaktifkan oleh Admin Sekolah.' };
      }
    }
    if (found.role === 'student' && found.school_id) {
      const studentRec = tenantStore
        .getStudents(found.school_id)
        .find(
          (st) =>
            st.user_id === found!.id ||
            st.id === found!.id ||
            st.nisn.toLowerCase() === found!.email.split('@')[0].toLowerCase()
        );
      if (studentRec && studentRec.is_active === false) {
        return { success: false, error: 'Akun peserta Anda sedang dinonaktifkan oleh Admin Sekolah.' };
      }
    }

    // Periksa status sekolah jika bukan super admin
    if (found.school_id) {
      const school = tenantStore.getSchools().find((s) => s.id === found!.school_id);
      if (school && school.status === 'suspended') {
        return { success: false, error: 'Akun sekolah sedang dinonaktifkan oleh Administrator Pusat.' };
      }
    }

    setUser(found);
    safeStorage.setItem('edujian_active_session', JSON.stringify(found));

    tenantStore.addAuditLog({
      school_id: found.school_id,
      user_id: found.id,
      user_role: found.role,
      user_email: found.email,
      action: 'LOGIN',
      entity_type: 'AUTH',
      entity_id: found.id,
      details: { role: found.role },
    });

    return { success: true };
  };

  // Login Khusus Siswa menggunakan NPSN Sekolah + NISN Siswa
  const loginStudent = async (schoolNpsn: string, nisn: string): Promise<{ success: boolean; error?: string }> => {
    await tenantStore.syncFromSupabase();

    const schools = tenantStore.getSchools();
    const school = schools.find((s) => s.npsn === schoolNpsn.trim());

    if (!school) {
      return { success: false, error: `Sekolah dengan NPSN ${schoolNpsn} tidak ditemukan.` };
    }

    if (school.status === 'suspended') {
      return { success: false, error: 'Akses ujian sekolah ini sedang dinonaktifkan.' };
    }

    const students = tenantStore.getStudents(school.id);
    const student = students.find((st) => st.nisn === nisn.trim());

    if (!student) {
      return { success: false, error: `Peserta didik dengan NISN ${nisn} tidak terdaftar di ${school.name}.` };
    }

    const studentUser: Profile & { role: UserRole } = {
      id: student.id,
      school_id: school.id,
      full_name: student.full_name,
      email: `${student.nisn}@siswa.${school.npsn}.id`,
      phone: '',
      role: 'student',
      created_at: student.created_at,
      updated_at: student.created_at,
    };

    setUser(studentUser);
    setCurrentSchool(school);
    safeStorage.setItem('edujian_active_session', JSON.stringify(studentUser));

    tenantStore.addAuditLog({
      school_id: school.id,
      user_id: student.id,
      user_role: 'student',
      user_email: studentUser.email,
      action: 'STUDENT_LOGIN',
      entity_type: 'STUDENT',
      entity_id: student.id,
      details: { nisn: student.nisn, school_npsn: school.npsn, class: student.class_name },
    });

    return { success: true };
  };

  // Registrasi Otomatis Sekolah Baru (Sinkron ke Server & Supabase + Cache Lokal)
  const registerSchool = async (data: RegisterSchoolData): Promise<{ success: boolean; error?: string; schoolId?: string }> => {
    await tenantStore.syncFromSupabase();

    // Validasi NPSN unik
    const schools = tenantStore.getSchools();
    if (schools.some((s) => s.npsn === data.npsn.trim())) {
      return { success: false, error: `NPSN ${data.npsn} sudah terdaftar dalam sistem.` };
    }

    // Validasi Email / Username unik
    const profiles = tenantStore.getProfiles();
    if (profiles.some((p) => p.email.toLowerCase() === data.email.trim().toLowerCase())) {
      return { success: false, error: `Username / Email ${data.email} sudah digunakan oleh akun lain.` };
    }

    const newSchoolId = generateUuid();
    let newAdminId = generateUuid();
    const nowIso = new Date().toISOString();

    const resolvedAdminName =
      data.admin_name?.trim() ||
      data.principal_name.trim() ||
      `Admin ${data.school_name.trim()}`;

    // Opsional: Daftarkan juga ke Supabase Auth bila berbentuk email dan Supabase aktif
    const sbSignup = getSupabaseClient();
    if (isSupabaseReady() && sbSignup && data.email.includes('@')) {
      try {
        const { data: authData } = await sbSignup.auth.signUp({
          email: data.email.trim(),
          password: data.password,
          options: {
            data: {
              full_name: resolvedAdminName,
              role: 'school_admin',
              school_id: newSchoolId,
            },
          },
        });
        if (authData?.user?.id) {
          newAdminId = authData.user.id;
        }
      } catch (err) {
        console.warn('Supabase Auth signUp skipped/fallback:', err);
      }
    }

    const newSchool: School = {
      id: newSchoolId,
      npsn: data.npsn.trim(),
      name: data.school_name.trim(),
      education_level: data.education_level,
      school_type: data.school_type,
      address: data.address?.trim() || '-',
      province: data.province?.trim() || '-',
      city_regency: data.city_regency?.trim() || '-',
      district: data.district?.trim() || '-',
      phone: data.phone?.trim() || '',
      email: data.email.trim(),
      principal_name: data.principal_name.trim(),
      principal_nip: data.principal_nip?.trim() || '-',
      academic_year: data.academic_year?.trim() || '2025/2026',
      logo_url: data.logo_url || '',
      status: 'active',
      created_at: nowIso,
      updated_at: nowIso,
    };

    const newAdminProfile: Profile & { role: UserRole; password?: string } = {
      id: newAdminId,
      school_id: newSchoolId,
      full_name: resolvedAdminName,
      email: data.email.trim(),
      phone: data.phone?.trim() || '',
      role: 'school_admin',
      password: data.password,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const createdClasses: ClassRoom[] = [];

    const defaultSubjects: { code: string; name: string }[] = [
      { code: 'PKN-SD', name: 'Pendidikan Pancasila' },
      { code: 'BIN-SD', name: 'Bahasa Indonesia' },
      { code: 'MAT-SD', name: 'Matematika' },
      { code: 'IPA-SD', name: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)' },
      { code: 'PJK-SD', name: 'Pendidikan Jasmani, Olahraga, dan Kesehatan' },
      { code: 'SBK-SD', name: 'Seni dan Budaya' },
      { code: 'PAI-SD', name: 'Pendidikan Agama dan Budi Pekerti' },
    ];

    const createdSubjects: Subject[] = defaultSubjects.map((sub) => ({
      id: generateUuid(),
      school_id: newSchoolId,
      code: sub.code,
      name: sub.name,
      grade_level: 6,
      created_at: nowIso,
    }));

    // Jika Supabase aktif, simpan secara terverifikasi ke PostgreSQL terlebih dahulu
    if (isSupabaseReady()) {
      const sbRes = await tenantStore.registerSchoolToSupabase({
        school: newSchool,
        profile: newAdminProfile,
        classes: createdClasses,
        subjects: createdSubjects,
      });
      if (!sbRes.ok) {
        return { success: false, error: sbRes.error || 'Gagal menyimpan registrasi ke Supabase.' };
      }
    }

    // Simpan ke store lokal agar langsung sinkron di UI
    tenantStore.saveSchool(newSchool);
    tenantStore.saveProfile(newAdminProfile);
    createdClasses.forEach((cls) => tenantStore.addClass(cls));
    createdSubjects.forEach((sub) => tenantStore.addSubject(sub));

    tenantStore.addAuditLog({
      school_id: newSchoolId,
      user_id: newAdminId,
      user_role: 'school_admin',
      user_email: data.email,
      action: 'AUTOMATIC_SCHOOL_REGISTRATION',
      entity_type: 'SCHOOL',
      entity_id: newSchoolId,
      details: {
        npsn: data.npsn,
        school_name: data.school_name,
        admin_name: resolvedAdminName,
        default_classes_created: 0,
      },
    });

    const updatedSchools = tenantStore.getSchools();
    setAllSchools(updatedSchools);
    setUser(newAdminProfile);
    setCurrentSchool(newSchool);
    safeStorage.setItem('edujian_active_session', JSON.stringify(newAdminProfile));

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sintesa-realtime-sync'));
    }

    await flushServerSync();
    return { success: true, schoolId: newSchoolId };
  };

  // Logout
  const logout = () => {
    if (user) {
      tenantStore.addAuditLog({
        school_id: user.school_id,
        user_id: user.id,
        user_role: user.role,
        user_email: user.email,
        action: 'LOGOUT',
        entity_type: 'AUTH',
        entity_id: user.id,
      });
    }
    const sbSignOut = getSupabaseClient();
    if (isSupabaseReady() && sbSignOut) {
      sbSignOut.auth.signOut().catch(() => {});
    }
    setUser(null);
    setCurrentSchool(null);
    safeStorage.removeItem('edujian_active_session');
  };

  // Perbarui data sesi pengguna aktif (misalnya dari menu Pengaturan Akun)
  const updateCurrentUser = (updated: Profile & { role: UserRole }) => {
    setUser(updated);
    safeStorage.setItem('edujian_active_session', JSON.stringify(updated));
  };

  // Reset Password
  const resetPassword = async (email: string): Promise<{ success: boolean; message: string }> => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      return { success: false, message: 'Masukkan alamat email atau username yang terdaftar.' };
    }

    await tenantStore.syncFromSupabase();

    const profiles = tenantStore.getProfiles();
    const match = profiles.find((p) => (p.email || '').trim().toLowerCase() === cleanEmail.toLowerCase());
    if (!match) {
      return { success: false, message: 'Alamat email / username tidak ditemukan dalam pangkalan data.' };
    }

    const sbReset = getSupabaseClient();
    if (isSupabaseReady() && sbReset && cleanEmail.includes('@')) {
      try {
        const { error } = await sbReset.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (!error) {
          return {
            success: true,
            message: `Tautan pemulihan kata sandi telah dikirim ke ${cleanEmail}. Silakan periksa kotak masuk atau folder spam Anda.`,
          };
        }
      } catch (err) {
        console.warn('Supabase resetPasswordForEmail failed:', err);
      }
    }

    return {
      success: false,
      message:
        'Akun ini dikelola secara internal oleh operator. Silakan hubungi Administrator Pusat atau Operator Sekolah untuk melakukan reset kata sandi pada menu Data Pengguna.',
    };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        currentSchool,
        role: user ? user.role : null,
        isLoading,
        login,
        loginStudent,
        registerSchool,
        logout,
        updateCurrentUser,
        resetPassword,
        allSchools,
        refreshSchoolData,
        syncAllFromSupabase,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
