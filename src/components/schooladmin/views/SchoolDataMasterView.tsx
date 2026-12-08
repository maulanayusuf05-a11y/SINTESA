import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore, generateUuid } from '../../../lib/supabase';
import { schoolAdminStore, SchoolTeacher } from '../../../lib/schoolAdminStore';
import { compressLogoImage } from '../../../lib/imageUtils';
import { School, Subject, QuestionBank, ClassRoom, Student, Proctor } from '../../../types/database';
import { TutWuriLogo } from '../../common/TutWuriLogo';
import {
  Building2,
  BookOpen,
  FileSpreadsheet,
  Monitor,
  Search,
  Plus,
  CheckCircle,
  Save,
  Cpu,
  Wifi,
  Server,
  Layers,
  Sparkles,
  Users,
  UserCheck,
  GraduationCap,
  KeyRound,
  Mail,
  Phone,
  Pencil,
  Trash2,
  AlertTriangle,
  X,
  Upload,
  RotateCcw,
  Download,
} from 'lucide-react';

interface SchoolDataMasterViewProps {
  schoolId: string;
  subTab?: string;
}

const normalizeMasterTab = (t?: string): string => {
  if (t === 'profil_sekolah' || t === 'data_sekolah' || t === 'schools') return 'profil_sekolah';
  if (t === 'data_kelas' || t === 'classes') return 'data_kelas';
  if (t === 'data_siswa' || t === 'students') return 'data_siswa';
  if (t === 'data_pengawas' || t === 'proctors') return 'data_pengawas';
  if (t === 'data_guru' || t === 'teachers') return 'data_guru';
  if (t === 'sarpras') return 'sarpras';
  return 'profil_sekolah';
};

export const SchoolDataMasterView: React.FC<SchoolDataMasterViewProps> = ({
  schoolId,
  subTab = 'profil_sekolah',
}) => {
  const { refreshSchoolData } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<string>(() => normalizeMasterTab(subTab));
  const school = tenantStore.getSchoolById(schoolId) || tenantStore.getSchools()[0];
  const [classes, setClasses] = useState<ClassRoom[]>(() => tenantStore.getClasses(schoolId));
  const [subjects] = useState<Subject[]>(() => tenantStore.getSubjects(schoolId));
  const [banks] = useState<QuestionBank[]>(() => tenantStore.getQuestionBanks(schoolId));
  const [students, setStudents] = useState<Student[]>(() => tenantStore.getStudents(schoolId));
  const [proctors, setProctors] = useState<Proctor[]>(() => tenantStore.getProctors(schoolId));
  const [teachers, setTeachers] = useState<SchoolTeacher[]>(() => schoolAdminStore.getTeachers(schoolId));

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Filter & Search Siswa di Data Master
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('all');

  useEffect(() => {
    if (subTab) {
      setActiveSubTab(normalizeMasterTab(subTab));
    }
  }, [subTab]);

  const filteredMasterStudents = students.filter((s) => {
    const matchClass = studentClassFilter === 'all' || s.class_id === studentClassFilter;
    const matchSearch =
      s.full_name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.nisn.includes(studentSearch);
    return matchClass && matchSearch;
  });

  // 1. DATA SEKOLAH FORM EDIT STATE
  const [schoolName, setSchoolName] = useState(school?.name || '');
  const [npsn, setNpsn] = useState(school?.npsn || '');
  const [educationLevel, setEducationLevel] = useState<'SD' | 'MI'>(school?.education_level || 'SD');
  const [schoolType, setSchoolType] = useState<'negeri' | 'swasta'>(school?.school_type || 'negeri');
  const [address, setAddress] = useState(school?.address || '');
  const [principalName, setPrincipalName] = useState(school?.principal_name || '');
  const [principalNip, setPrincipalNip] = useState(school?.principal_nip || '');
  const [academicYear, setAcademicYear] = useState(school?.academic_year || '2025/2026');
  const [logoUrl, setLogoUrl] = useState(school?.logo_url || '');
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    if (!school) return;
    setSchoolName(school.name || '');
    setNpsn(school.npsn || '');
    setEducationLevel(school.education_level || 'SD');
    setSchoolType(school.school_type || 'negeri');
    setAddress(school.address || '');
    setPrincipalName(school.principal_name || '');
    setPrincipalNip(school.principal_nip || '');
    setAcademicYear(school.academic_year || '2025/2026');
    setLogoUrl(school.logo_url || '');
  }, [school?.id, school?.updated_at]);

  // 2. DATA KELAS (ROMBEL) CRUD STATE
  const [showAddClass, setShowAddClass] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newGrade, setNewGrade] = useState<1 | 2 | 3 | 4 | 5 | 6>(6);
  const [newSection, setNewSection] = useState('A');

  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [editClassName, setEditClassName] = useState('');
  const [editClassGrade, setEditClassGrade] = useState<1 | 2 | 3 | 4 | 5 | 6>(6);
  const [editClassSection, setEditClassSection] = useState('A');

  const [classToDelete, setClassToDelete] = useState<ClassRoom | null>(null);
  const [showDeleteAllClassesConfirm, setShowDeleteAllClassesConfirm] = useState(false);

  // 3. DATA SISWA CRUD STATE
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newStudentNisn, setNewStudentNisn] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentGender, setNewStudentGender] = useState<'L' | 'P'>('L');
  const [newStudentClassId, setNewStudentClassId] = useState(classes[0]?.id || '');
  const [newStudentBirthDate, setNewStudentBirthDate] = useState('2014-05-15');

  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editStudentNisn, setEditStudentNisn] = useState('');
  const [editStudentName, setEditStudentName] = useState('');
  const [editStudentGender, setEditStudentGender] = useState<'L' | 'P'>('L');
  const [editStudentClassId, setEditStudentClassId] = useState('');
  const [editStudentBirthDate, setEditStudentBirthDate] = useState('');

  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);

  // Import Siswa State
  interface ParsedImportStudent {
    full_name: string;
    gender: 'L' | 'P';
    nisn: string;
    class_id: string;
    class_name: string;
    status: 'valid' | 'duplicate' | 'invalid';
    note?: string;
  }
  const [showImportModal, setShowImportModal] = useState(false);
  const [importRawText, setImportRawText] = useState('');
  const [importDefaultClassId, setImportDefaultClassId] = useState(classes[0]?.id || '');
  const [importPreview, setImportPreview] = useState<ParsedImportStudent[]>([]);

  // 4. DATA PENGAWAS STATE
  const [proctorSearch, setProctorSearch] = useState('');
  const [showProctorModal, setShowProctorModal] = useState(false);
  const [proctorFullName, setProctorFullName] = useState('');
  const [proctorNip, setProctorNip] = useState('');
  const [proctorPhone, setProctorPhone] = useState('');
  const [proctorEmail, setProctorEmail] = useState('');
  const [proctorPassword, setProctorPassword] = useState('proktor123');
  const [proctorCreateLogin, setProctorCreateLogin] = useState(true);
  const [proctorToDelete, setProctorToDelete] = useState<Proctor | null>(null);

  // 5. DATA GURU (OPSIONAL) STATE
  const [teacherSearch, setTeacherSearch] = useState('');
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<SchoolTeacher | null>(null);
  const [teacherFullName, setTeacherFullName] = useState('');
  const [teacherNip, setTeacherNip] = useState('');
  const [teacherSubjectName, setTeacherSubjectName] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherActive, setTeacherActive] = useState(true);
  const [teacherToDelete, setTeacherToDelete] = useState<SchoolTeacher | null>(null);

  // HANDLERS FOR DATA SEKOLAH
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('File harus berupa gambar (PNG, JPG, SVG, atau WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Ukuran file logo maksimal 5 MB.');
      return;
    }
    try {
      const compressed = await compressLogoImage(file, 256);
      setLogoUrl(compressed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses gambar logo.');
    }
    e.target.value = '';
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) return;
    const updated: School = {
      ...school,
      name: schoolName.trim() || school.name,
      npsn: npsn.trim() || school.npsn,
      education_level: educationLevel,
      school_type: schoolType,
      address: address.trim(),
      principal_name: principalName.trim(),
      principal_nip: principalNip.trim(),
      academic_year: academicYear.trim() || '2025/2026',
      logo_url: logoUrl,
      updated_at: new Date().toISOString(),
    };
    tenantStore.saveSchool(updated);
    refreshSchoolData();
    setIsSaved(true);
    showToast('Data sekolah berhasil diperbarui.');
    setTimeout(() => setIsSaved(false), 2500);
  };

  // HANDLERS FOR DATA KELAS
  const handleAddClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    const newC: ClassRoom = {
      id: generateUuid(),
      school_id: schoolId,
      name: newClassName.trim(),
      grade_level: newGrade,
      section: newSection.trim() || 'A',
      academic_year_id: 'ay-2025-2026',
      created_at: new Date().toISOString(),
    };
    tenantStore.addClass(newC);
    setClasses(tenantStore.getClasses(schoolId));
    setShowAddClass(false);
    setNewClassName('');
    showToast(`Rombel "${newC.name}" berhasil ditambahkan.`);
  };

  const handleOpenEditClass = (c: ClassRoom) => {
    setEditingClass(c);
    setEditClassName(c.name);
    setEditClassGrade(c.grade_level);
    setEditClassSection(c.section);
  };

  const handleSaveEditClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass || !editClassName.trim()) return;
    const updated: ClassRoom = {
      ...editingClass,
      name: editClassName.trim(),
      grade_level: editClassGrade,
      section: editClassSection.trim() || 'A',
    };
    tenantStore.updateClass(updated);
    setClasses(tenantStore.getClasses(schoolId));
    setEditingClass(null);
    showToast(`Perubahan rombel "${updated.name}" berhasil disimpan.`);
  };

  const handleConfirmDeleteClass = () => {
    if (!classToDelete) return;
    const deletedClassId = classToDelete.id;
    const name = classToDelete.name;
    const { deletedStudentsCount } = tenantStore.deleteClass(deletedClassId);
    const updatedClasses = tenantStore.getClasses(schoolId);
    const updatedStudents = tenantStore.getStudents(schoolId);
    setClasses(updatedClasses);
    setStudents(updatedStudents);
    if (studentClassFilter === deletedClassId) {
      setStudentClassFilter('all');
    }
    if (newStudentClassId === deletedClassId) {
      setNewStudentClassId(updatedClasses[0]?.id || '');
    }
    if (importDefaultClassId === deletedClassId) {
      setImportDefaultClassId(updatedClasses[0]?.id || '');
    }
    setClassToDelete(null);
    if (deletedStudentsCount > 0) {
      showToast(`Rombel "${name}" dan ${deletedStudentsCount} data siswa di dalamnya telah dihapus.`);
    } else {
      showToast(`Rombel "${name}" telah dihapus.`);
    }
  };

  const handleConfirmDeleteAllClasses = () => {
    const { deletedClassesCount, deletedStudentsCount } = tenantStore.deleteAllClasses(schoolId);
    setClasses([]);
    setStudents(tenantStore.getStudents(schoolId));
    setStudentClassFilter('all');
    setNewStudentClassId('');
    setImportDefaultClassId('');
    setShowDeleteAllClassesConfirm(false);
    if (deletedStudentsCount > 0) {
      showToast(`Semua ${deletedClassesCount} rombel dan ${deletedStudentsCount} data siswa terkait telah dihapus.`);
    } else {
      showToast(`Semua ${deletedClassesCount} rombel kelas telah dihapus.`);
    }
  };

  // HANDLERS FOR DATA SISWA
  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentNisn.trim() || !newStudentName.trim()) return;
    const targetClass = classes.find((c) => c.id === newStudentClassId) || classes[0];
    const newS: Student = {
      id: generateUuid(),
      school_id: schoolId,
      class_id: targetClass?.id || '',
      class_name: targetClass?.name || '-',
      nisn: newStudentNisn.trim(),
      full_name: newStudentName.trim(),
      gender: newStudentGender,
      birth_date: newStudentBirthDate || '2014-05-15',
      is_active: true,
      created_at: new Date().toISOString(),
    };
    tenantStore.addStudent(newS);
    setStudents(tenantStore.getStudents(schoolId));
    setShowAddStudent(false);
    setNewStudentNisn('');
    setNewStudentName('');
    showToast(`Siswa "${newS.full_name}" berhasil ditambahkan.`);
  };

  const handleOpenEditStudent = (s: Student) => {
    setEditingStudent(s);
    setEditStudentNisn(s.nisn);
    setEditStudentName(s.full_name);
    setEditStudentGender(s.gender);
    setEditStudentClassId(s.class_id);
    setEditStudentBirthDate(s.birth_date || '2014-05-15');
  };

  const handleSaveEditStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent || !editStudentNisn.trim() || !editStudentName.trim()) return;
    const targetClass = classes.find((c) => c.id === editStudentClassId) || classes.find((c) => c.id === editingStudent.class_id);
    const updated: Student = {
      ...editingStudent,
      nisn: editStudentNisn.trim(),
      full_name: editStudentName.trim(),
      gender: editStudentGender,
      class_id: editStudentClassId || editingStudent.class_id,
      class_name: targetClass?.name || editingStudent.class_name,
      birth_date: editStudentBirthDate,
    };
    tenantStore.updateStudent(updated);
    setStudents(tenantStore.getStudents(schoolId));
    setEditingStudent(null);
    showToast(`Data siswa "${updated.full_name}" berhasil diperbarui.`);
  };

  const handleConfirmDeleteStudent = () => {
    if (!studentToDelete) return;
    tenantStore.deleteStudent(studentToDelete.id);
    setStudents(tenantStore.getStudents(schoolId));
    const name = studentToDelete.full_name;
    setStudentToDelete(null);
    showToast(`Siswa "${name}" telah dihapus.`);
  };

  // HANDLERS FOR IMPORT SISWA
  const parseStudentImportText = (raw: string, fallbackClassId: string): ParsedImportStudent[] => {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return [];

    const existingNisns = new Set(students.map((s) => s.nisn.trim().toLowerCase()));
    const seenInBatch = new Set<string>();
    const defaultClass = classes.find((c) => c.id === fallbackClassId) || classes[0];

    const results: ParsedImportStudent[] = [];
    lines.forEach((line, index) => {
      // Deteksi delimiter (tab dari Excel, titik koma, atau koma)
      const delimiter = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
      const cols = line
        .split(delimiter)
        .map((c) => c.trim().replace(/^["']|["']$/g, ''));

      // Lewati baris header jika terdeteksi
      const firstLower = (cols[0] || '').toLowerCase();
      const secondLower = (cols[1] || '').toLowerCase();
      if (
        index === 0 &&
        (firstLower === 'no' ||
          firstLower.includes('nama') ||
          secondLower.includes('nama'))
      ) {
        return;
      }

      // Mendukung format 4 kolom (Nama Lengkap, L/P, NISN, Kelas) atau 5 kolom dengan No di depan
      const hasNoCol = /^\d+$/.test(cols[0] || '') && cols.length >= 4 && !/^\d{8,}$/.test(cols[0] || '');
      const offset = hasNoCol ? 1 : 0;

      const fullName = (cols[offset] || '').trim();
      const rawGender = (cols[offset + 1] || 'L').trim().toUpperCase();
      const gender: 'L' | 'P' = rawGender.startsWith('P') || rawGender === 'W' ? 'P' : 'L';
      const nisn = (cols[offset + 2] || '').trim();
      const rawClassName = (cols[offset + 3] || '').trim();

      // Cocokkan kelas dari teks atau fallback ke default
      const matchedClass =
        classes.find(
          (c) =>
            c.name.toLowerCase() === rawClassName.toLowerCase() ||
            c.name.toLowerCase().replace(/[^a-z0-9]/g, '') ===
              rawClassName.toLowerCase().replace(/[^a-z0-9]/g, '')
        ) || defaultClass;

      let status: 'valid' | 'duplicate' | 'invalid' = 'valid';
      let note = 'Siap diimpor';

      if (!fullName || !nisn) {
        status = 'invalid';
        note = 'Nama atau NISN kosong';
      } else if (existingNisns.has(nisn.toLowerCase()) || seenInBatch.has(nisn.toLowerCase())) {
        status = 'duplicate';
        note = 'NISN sudah terdaftar';
      } else {
        seenInBatch.add(nisn.toLowerCase());
      }

      results.push({
        full_name: fullName,
        gender,
        nisn,
        class_id: matchedClass?.id || '',
        class_name: matchedClass?.name || rawClassName || 'Belum Ditentukan',
        status,
        note,
      });
    });

    return results;
  };

  const handleImportTextChange = (text: string, fallbackClassId = importDefaultClassId) => {
    setImportRawText(text);
    setImportPreview(parseStudentImportText(text, fallbackClassId));
  };

  const handleImportFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'xlsx' || ext === 'xls') {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result instanceof ArrayBuffer) {
          try {
            const workbook = XLSX.read(reader.result, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const sheet = workbook.Sheets[firstSheetName];
            const rows = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
              header: 1,
              defval: '',
              raw: false,
            });
            const tsv = rows
              .filter((r) => r.some((cell) => String(cell).trim() !== ''))
              .map((r) => r.map((cell) => String(cell).trim()).join('\t'))
              .join('\n');
            handleImportTextChange(tsv, importDefaultClassId);
          } catch {
            showToast('Gagal membaca file Excel (.xlsx). Pastikan format file valid.');
          }
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          handleImportTextChange(reader.result, importDefaultClassId);
        }
      };
      reader.readAsText(file);
    }
    e.target.value = '';
  };

  const handleDownloadImportTemplate = () => {
    const sampleClass = classes[0]?.name || 'Kelas 6-A';
    const sheetData = [
      ['Nama Lengkap', 'L/P', 'NISN', 'Kelas'],
      ['Andi Wijaya', 'L', '0134567891', sampleClass],
      ['Putri Ayu Lestari', 'P', '0134567892', sampleClass],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
    worksheet['!cols'] = [
      { wch: 28 },
      { wch: 8 },
      { wch: 16 },
      { wch: 22 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Siswa');
    XLSX.writeFile(workbook, `template_import_siswa_${school?.npsn || 'sekolah'}.xlsx`);
  };

  const handleConfirmImportStudents = () => {
    const validRows = importPreview.filter((r) => r.status === 'valid');
    if (validRows.length === 0) return;

    validRows.forEach((row) => {
      const newS: Student = {
        id: generateUuid(),
        school_id: schoolId,
        class_id: row.class_id,
        class_name: row.class_name,
        nisn: row.nisn,
        full_name: row.full_name,
        gender: row.gender,
        birth_date: '2014-05-15',
        is_active: true,
        created_at: new Date().toISOString(),
      };
      tenantStore.addStudent(newS);
    });

    setStudents(tenantStore.getStudents(schoolId));
    setShowImportModal(false);
    setImportRawText('');
    setImportPreview([]);
    showToast(`${validRows.length} siswa berhasil diimpor ke Data Siswa.`);
  };

  // HANDLERS FOR DATA PENGAWAS
  const handleAddProctor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!proctorFullName.trim()) return;
    const nowIso = new Date().toISOString();
    const userId = generateUuid();
    const newProctor: Proctor = {
      id: generateUuid(),
      school_id: schoolId,
      user_id: userId,
      nip: proctorNip.trim() || undefined,
      full_name: proctorFullName.trim(),
      phone: proctorPhone.trim() || undefined,
      is_active: true,
      created_at: nowIso,
    };
    tenantStore.addProctor(newProctor);

    if (proctorCreateLogin && proctorEmail.trim()) {
      tenantStore.saveProfile({
        id: userId,
        school_id: schoolId,
        full_name: proctorFullName.trim(),
        email: proctorEmail.trim().toLowerCase(),
        phone: proctorPhone.trim() || undefined,
        role: 'proctor',
        password: proctorPassword.trim() || 'proktor123',
        created_at: nowIso,
        updated_at: nowIso,
      });
    }

    setProctors(tenantStore.getProctors(schoolId));
    setShowProctorModal(false);
    setProctorFullName('');
    setProctorNip('');
    setProctorPhone('');
    setProctorEmail('');
    setProctorPassword('proktor123');
    showToast(`Pengawas "${newProctor.full_name}" berhasil ditambahkan.`);
  };

  const handleConfirmDeleteProctor = () => {
    if (!proctorToDelete) return;
    const name = proctorToDelete.full_name;
    tenantStore.deleteProctor(proctorToDelete.id);
    setProctors(tenantStore.getProctors(schoolId));
    setProctorToDelete(null);
    showToast(`Data pengawas "${name}" telah dihapus.`);
  };

  // HANDLERS FOR DATA GURU (OPSIONAL)
  const handleOpenAddTeacher = () => {
    setEditingTeacher(null);
    setTeacherFullName('');
    setTeacherNip('');
    setTeacherSubjectName(subjects[0]?.name || '');
    setTeacherPhone('');
    setTeacherEmail('');
    setTeacherActive(true);
    setShowTeacherModal(true);
  };

  const handleOpenEditTeacher = (t: SchoolTeacher) => {
    setEditingTeacher(t);
    setTeacherFullName(t.full_name);
    setTeacherNip(t.nip || '');
    setTeacherSubjectName(t.subject_name || '');
    setTeacherPhone(t.phone || '');
    setTeacherEmail(t.email || '');
    setTeacherActive(t.is_active);
    setShowTeacherModal(true);
  };

  const handleSaveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherFullName.trim()) return;
    const saved = schoolAdminStore.saveTeacher({
      id: editingTeacher?.id,
      school_id: schoolId,
      full_name: teacherFullName.trim(),
      nip: teacherNip.trim() || undefined,
      subject_name: teacherSubjectName.trim() || undefined,
      phone: teacherPhone.trim() || undefined,
      email: teacherEmail.trim() || undefined,
      is_active: teacherActive,
    });
    setTeachers(schoolAdminStore.getTeachers(schoolId));
    setShowTeacherModal(false);
    setEditingTeacher(null);
    showToast(
      editingTeacher
        ? `Data guru "${saved.full_name}" diperbarui.`
        : `Data guru "${saved.full_name}" berhasil ditambahkan.`
    );
  };

  const handleConfirmDeleteTeacher = () => {
    if (!teacherToDelete) return;
    const name = teacherToDelete.full_name;
    schoolAdminStore.deleteTeacher(teacherToDelete.id);
    setTeachers(schoolAdminStore.getTeachers(schoolId));
    setTeacherToDelete(null);
    showToast(`Data guru "${name}" telah dihapus.`);
  };

  const filteredProctors = proctors.filter((p) => {
    const q = proctorSearch.toLowerCase();
    return (
      p.full_name.toLowerCase().includes(q) ||
      (p.nip || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q)
    );
  });

  const filteredTeachers = teachers.filter((t) => {
    const q = teacherSearch.toLowerCase();
    return (
      t.full_name.toLowerCase().includes(q) ||
      (t.nip || '').toLowerCase().includes(q) ||
      (t.subject_name || '').toLowerCase().includes(q)
    );
  });

  const profiles = tenantStore.getProfiles();

  return (
    <div className="space-y-5">
      {/* Scope Banner: Menegaskan cakupan data HANYA sekolah ini dan submenu yang sedang aktif */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-5 shadow-sm border border-blue-800/40">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            {activeSubTab === 'data_kelas' ? (
              <>
                <Layers className="w-5 h-5 text-blue-400" />
                <span>Data Kelas (Rombongan Belajar) • {school?.name}</span>
              </>
            ) : activeSubTab === 'data_siswa' ? (
              <>
                <Users className="w-5 h-5 text-blue-400" />
                <span>Data Siswa Terdaftar • {school?.name}</span>
              </>
            ) : activeSubTab === 'data_pengawas' ? (
              <>
                <UserCheck className="w-5 h-5 text-blue-400" />
                <span>Data Pengawas & Proktor Ujian • {school?.name}</span>
              </>
            ) : activeSubTab === 'data_guru' ? (
              <>
                <GraduationCap className="w-5 h-5 text-blue-400" />
                <span>Data Guru (Opsional) • {school?.name}</span>
              </>
            ) : (
              <>
                <Building2 className="w-5 h-5 text-blue-400" />
                <span>Profil Sekolah (Identitas Satuan Pendidikan) • {school?.name}</span>
              </>
            )}
          </h1>
          <p className="text-xs text-blue-200 mt-1 max-w-2xl leading-relaxed">
            {activeSubTab === 'data_kelas'
              ? `Kelola daftar rombongan belajar (Kelas 1 s/d 6 SD), kapasitas peserta didik, dan penambahan rombel baru di ${school?.name}.`
              : activeSubTab === 'data_siswa'
              ? `Daftar master seluruh peserta didik terdaftar pada satuan pendidikan ${school?.name}.`
              : activeSubTab === 'data_pengawas'
              ? `Kelola daftar guru pengawas dan proktor ruang ujian beserta akun login ruang tes di ${school?.name}.`
              : activeSubTab === 'data_guru'
              ? `Data guru mata pelajaran dan wali kelas (opsional) sebagai referensi bank soal & administrasi ${school?.name}.`
              : `Informasi dan identitas resmi ${school?.name} yang terdaftar di sistem asesmen nasional SINTESA.`}
          </p>
        </div>
      </div>

      {/* 1. SUBTAB: PROFIL SEKOLAH (Identitas Satuan Pendidikan) */}
      {activeSubTab === 'profil_sekolah' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Identitas Satuan Pendidikan ({school?.name})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Informasi resmi sekolah yang terverifikasi di Dapodik dan Pusmendik Kemendikdasmen
                </p>
              </div>
              {isSaved && (
                <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1.5 animate-fadeIn">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Profil Berhasil Disimpan</span>
                </span>
              )}
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* 1. Nama Sekolah */}
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Nama Sekolah</label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="Contoh: SD Negeri 01 Nusantara"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                {/* 2. NPSN */}
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">NPSN</label>
                  <input
                    type="text"
                    value={npsn}
                    onChange={(e) => setNpsn(e.target.value)}
                    placeholder="Contoh: 20101001"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                {/* 3. Jenjang */}
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Jenjang</label>
                  <select
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value as 'SD' | 'MI')}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500 font-semibold"
                  >
                    <option value="SD">SD (Sekolah Dasar)</option>
                    <option value="MI">MI (Madrasah Ibtidaiyah)</option>
                  </select>
                </div>

                {/* 4. Status Sekolah */}
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Status Sekolah</label>
                  <select
                    value={schoolType}
                    onChange={(e) => setSchoolType(e.target.value as 'negeri' | 'swasta')}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500 font-semibold"
                  >
                    <option value="negeri">Negeri</option>
                    <option value="swasta">Swasta</option>
                  </select>
                </div>

                {/* 5. Alamat Sekolah */}
                <div className="md:col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">Alamat Sekolah</label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Masukkan alamat lengkap sekolah..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                {/* 6. Nama Kepala Sekolah */}
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Nama Kepala Sekolah</label>
                  <input
                    type="text"
                    value={principalName}
                    onChange={(e) => setPrincipalName(e.target.value)}
                    placeholder="Nama lengkap kepala sekolah beserta gelar"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-500 font-medium"
                    required
                  />
                </div>

                {/* 7. NIP Kepala Sekolah */}
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">NIP Kepala Sekolah</label>
                  <input
                    type="text"
                    value={principalNip}
                    onChange={(e) => setPrincipalNip(e.target.value)}
                    placeholder="Contoh: 197004121994031005 (atau - jika non-PNS)"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-slate-900 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 8. Tahun Pelajaran */}
                <div className="md:col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">Tahun Pelajaran</label>
                  <input
                    type="text"
                    list="tahun-pelajaran-list"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="Contoh: 2025/2026"
                    className="w-full md:w-1/2 px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <datalist id="tahun-pelajaran-list">
                    <option value="2024/2025" />
                    <option value="2025/2026" />
                    <option value="2026/2027" />
                  </datalist>
                </div>

                {/* 9. Logo Sekolah */}
                <div className="md:col-span-2">
                  <label className="block text-slate-700 font-semibold mb-2">Logo Sekolah</label>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="w-20 h-20 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-2 shrink-0 overflow-hidden shadow-2xs">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt="Preview Logo Sekolah"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <TutWuriLogo size={54} />
                      )}
                    </div>

                    <div className="flex-1 space-y-2">
                      <div className="text-slate-700 font-medium">
                        {logoUrl ? 'Logo kustom sekolah aktif' : 'Menggunakan logo default Tut Wuri Handayani'}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Unggah gambar logo resmi sekolah (PNG, JPG, SVG, atau WEBP, maks. 2 MB).
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg font-semibold cursor-pointer transition shadow-2xs">
                          <Upload className="w-3.5 h-3.5 text-blue-600" />
                          <span>Pilih Logo Sekolah</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleLogoUpload}
                            className="hidden"
                          />
                        </label>
                        {logoUrl && (
                          <button
                            type="button"
                            onClick={() => setLogoUrl('')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-semibold transition"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset ke Default</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Data Sekolah</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. SUBTAB: DATA KELAS (Rombongan Belajar) */}
      {(activeSubTab === 'data_kelas' || activeSubTab === 'classes') && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-blue-600" />
                  Data Rombongan Belajar (Kelas 1 - 6 SD) • {school?.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daftar rombel aktif untuk penempatan peserta didik dan pembagian sesi tes asesmen
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                {classes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowDeleteAllClassesConfirm(true)}
                    className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Semua Kelas</span>
                  </button>
                )}
                <button
                  onClick={() => setShowAddClass(true)}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Rombel Kelas</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 w-12">No</th>
                    <th className="py-2.5 px-3">Nama Rombel / Kelas</th>
                    <th className="py-2.5 px-3 text-center">Jml L</th>
                    <th className="py-2.5 px-3 text-center">Jml P</th>
                    <th className="py-2.5 px-3 text-center">Total Siswa</th>
                    <th className="py-2.5 px-3 text-center w-24">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {classes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Belum ada data rombel / kelas terdaftar.
                      </td>
                    </tr>
                  ) : (
                    classes.map((c, idx) => {
                      const classStudents = students.filter((s) => s.class_id === c.id);
                      const maleCount = classStudents.filter((s) => s.gender === 'L').length;
                      const femaleCount = classStudents.filter((s) => s.gender === 'P').length;
                      const totalCount = classStudents.length;

                      return (
                        <tr key={c.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-bold text-slate-900">{c.name}</td>
                          <td className="py-2.5 px-3 text-center font-mono font-semibold text-blue-700">
                            {maleCount}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-semibold text-pink-700">
                            {femaleCount}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="inline-block font-bold text-blue-800 bg-blue-50 px-2.5 py-0.5 rounded border border-blue-200 font-mono">
                              {totalCount}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEditClass(c)}
                                className="p-1.5 text-blue-600 hover:bg-blue-100/70 rounded-lg transition"
                                title="Edit Rombel Kelas"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setClassToDelete(c)}
                                className="p-1.5 text-rose-600 hover:bg-rose-100/70 rounded-lg transition"
                                title="Hapus Rombel Kelas"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {classes.length > 0 && (
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800">
                    <tr>
                      <td colSpan={2} className="py-2.5 px-3 text-right uppercase text-[10px] tracking-wider text-slate-600">
                        Total Keseluruhan
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-blue-700">
                        {students.filter((s) => s.gender === 'L').length}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-pink-700">
                        {students.filter((s) => s.gender === 'P').length}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-slate-900">
                        {students.length}
                      </td>
                      <td className="py-2.5 px-3"></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. SUBTAB: DATA SISWA (Master Siswa) */}
      {(activeSubTab === 'data_siswa' || activeSubTab === 'students') && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                Data Master Siswa Terdaftar • {school?.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar lengkap seluruh peserta didik aktif di satuan pendidikan ini
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold">
                Total {students.length} Siswa
              </span>
              <button
                type="button"
                onClick={() => {
                  const defaultId = classes[0]?.id || '';
                  setImportDefaultClassId(defaultId);
                  setImportRawText('');
                  setImportPreview([]);
                  setShowImportModal(true);
                }}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Siswa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewStudentClassId(classes[0]?.id || '');
                  setShowAddStudent(true);
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Siswa</span>
              </button>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari berdasarkan NISN atau Nama Lengkap Siswa..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={studentClassFilter}
              onChange={(e) => setStudentClassFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-700 font-medium focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Semua Rombel / Kelas ({students.length})</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          {/* Tabel Data Siswa */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 w-12">No</th>
                  <th className="py-2.5 px-3">Nama Lengkap</th>
                  <th className="py-2.5 px-3 text-center">L/P</th>
                  <th className="py-2.5 px-3">NISN</th>
                  <th className="py-2.5 px-3">Kelas</th>
                  <th className="py-2.5 px-3 text-center w-24">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {filteredMasterStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Tidak ada data siswa yang cocok dengan kriteria pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredMasterStudents.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-800">{s.full_name}</td>
                      <td className="py-2.5 px-3 text-center font-bold">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] ${
                            s.gender === 'L'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-pink-100 text-pink-800'
                          }`}
                        >
                          {s.gender}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{s.nisn}</td>
                      <td className="py-2.5 px-3 text-slate-600">
                        <span className="px-2 py-0.5 bg-slate-100 rounded text-[11px] font-medium">
                          {s.class_name}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditStudent(s)}
                            className="p-1.5 text-blue-600 hover:bg-blue-100/70 rounded-lg transition"
                            title="Edit Data Siswa"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setStudentToDelete(s)}
                            className="p-1.5 text-rose-600 hover:bg-rose-100/70 rounded-lg transition"
                            title="Hapus Siswa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. SUBTAB: MATA PELAJARAN UJIAN SEKOLAH SAYA */}
      {activeSubTab === 'subjects' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                Mata Pelajaran Ujian di {school?.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Mata pelajaran berstandar Asesmen Nasional yang diujikan untuk kelas 5 & 6 SD di sekolah ini
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {subjects.map((sub) => (
              <div
                key={sub.id}
                className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 hover:shadow-xs transition"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                    {sub.code}
                  </span>
                  <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                    Aktif
                  </span>
                </div>
                <div className="font-bold text-slate-900 text-sm mt-1">{sub.name}</div>
                <p className="text-[11px] text-slate-500">
                  Standar Soal: AKM Literasi & Numerasi Tingkat SD
                </p>
                <div className="text-[10px] text-blue-600 font-medium pt-1">
                  Guru Pengampu: Tim Penguji {school?.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. SUBTAB: BANK SOAL SEKOLAH SAYA */}
      {activeSubTab === 'banks' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                Bank Soal Sekolah ({school?.name})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Paket soal resmi tersinkronisasi dari Pusat Asesmen dan paket soal mandiri sekolah
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {banks.map((b) => (
              <div key={b.id} className="py-3.5 flex items-center justify-between hover:bg-slate-50/60 px-2 rounded-lg transition">
                <div>
                  <div className="font-bold text-slate-900 text-sm">{b.title}</div>
                  <div className="text-slate-500 text-xs mt-0.5">{b.description}</div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1">
                    <span className="font-semibold text-blue-700">{b.total_questions} Butir Soal</span>
                    <span>•</span>
                    <span className="text-slate-500">Tingkat SD / MI</span>
                    <span>•</span>
                    <span className="text-emerald-600 font-medium">Terverifikasi Pusmendik</span>
                  </div>
                </div>
                <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg font-bold text-[11px]">
                  Siap Diujikan
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. SUBTAB: SARPRAS / LABORATORIUM SEKOLAH SAYA */}
      {activeSubTab === 'sarpras' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-5">
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Monitor className="w-4 h-4 text-blue-600" />
                Sarana & Prasarana Laboratorium Komputer ({school?.name})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Spesifikasi komputer proktor, PC klien siswa, dan infrastruktur jaringan lokal sekolah
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                <Server className="w-5 h-5" />
              </div>
              <div className="font-bold text-slate-900 text-sm">Server Proktor Lokal</div>
              <ul className="text-xs text-slate-600 space-y-1">
                <li>• Processor: Intel Core i5 / AMD Ryzen 5</li>
                <li>• RAM: 16 GB DDR4</li>
                <li>• Penyimpanan: SSD 512 GB (NVMe)</li>
                <li>• OS: Windows 11 Pro 64-bit</li>
                <li>• Status: <strong className="text-emerald-600">Siap & Terkalibrasi</strong></li>
              </ul>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <Cpu className="w-5 h-5" />
              </div>
              <div className="font-bold text-slate-900 text-sm">Komputer Klien Siswa</div>
              <ul className="text-xs text-slate-600 space-y-1">
                <li>• PC Klien Utama: <strong>30 Unit</strong></li>
                <li>• PC Klien Cadangan: <strong>5 Unit</strong></li>
                <li>• Layar: Monitor 19" HD (1366x768)</li>
                <li>• Keyboard & Mouse: Standar USB</li>
                <li>• Browser: Exambro Klien v26.02</li>
              </ul>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Wifi className="w-5 h-5" />
              </div>
              <div className="font-bold text-slate-900 text-sm">Jaringan & Daya Listrik</div>
              <ul className="text-xs text-slate-600 space-y-1">
                <li>• Topologi: LAN Gigabit Ethernet (Switch 1Gbps)</li>
                <li>• Kecepatan Internet: <strong>100 Mbps Dedicated</strong></li>
                <li>• Backup Internet: Modem Orbit 4G (Telkomsel)</li>
                <li>• Genset / UPS Cadangan: UPS 2000VA (30 Menit)</li>
                <li>• Status Uji Coba: <strong className="text-emerald-600">Stabil (Latensi 4ms)</strong></li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 5. SUBTAB: DATA PENGAWAS */}
      {activeSubTab === 'data_pengawas' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600" />
                Data Pengawas & Proktor Ruang ({filteredProctors.length} Orang)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar pengawas dan proktor yang bertugas mengawasi jalannya ujian pada {school?.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowProctorModal(true)}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Pengawas</span>
            </button>
          </div>

          <div className="relative text-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari nama pengawas, NIP, atau nomor HP..."
              value={proctorSearch}
              onChange={(e) => setProctorSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">No</th>
                  <th className="py-2.5 px-3">Nama Pengawas / Proktor</th>
                  <th className="py-2.5 px-3">NIP</th>
                  <th className="py-2.5 px-3">Akun Login</th>
                  <th className="py-2.5 px-3">Telepon</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProctors.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      Belum ada data pengawas atau proktor ruang terdaftar di {school?.name}. Klik <strong>Tambah Pengawas</strong> untuk menambahkan.
                    </td>
                  </tr>
                ) : (
                  filteredProctors.map((p, idx) => {
                    const loginProfile = profiles.find((pr) => pr.id === p.user_id);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{p.full_name}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{p.nip || '-'}</td>
                        <td className="py-2.5 px-3 font-mono text-blue-700">
                          {loginProfile ? loginProfile.email : <span className="text-slate-400">Belum ada akun</span>}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{p.phone || '-'}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              p.is_active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {p.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => setProctorToDelete(p)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Hapus Pengawas"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. SUBTAB: DATA GURU (OPSIONAL) */}
      {activeSubTab === 'data_guru' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-blue-600" />
                Data Guru Sekolah — Opsional ({filteredTeachers.length} Guru)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar pendidik atau guru mata pelajaran untuk kebutuhan referensi penyusun soal dan wali kelas di {school?.name}
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenAddTeacher}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Data Guru</span>
            </button>
          </div>

          <div className="relative text-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari nama guru, NIP, atau mata pelajaran..."
              value={teacherSearch}
              onChange={(e) => setTeacherSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">No</th>
                  <th className="py-2.5 px-3">Nama Guru</th>
                  <th className="py-2.5 px-3">NIP</th>
                  <th className="py-2.5 px-3">Mata Pelajaran / Tugas</th>
                  <th className="py-2.5 px-3">Kontak</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTeachers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      Belum ada data guru yang ditambahkan (opsional). Klik <strong>Tambah Data Guru</strong> jika ingin mencatat pendidik sekolah.
                    </td>
                  </tr>
                ) : (
                  filteredTeachers.map((t, idx) => (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{t.full_name}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{t.nip || '-'}</td>
                      <td className="py-2.5 px-3 text-slate-700">{t.subject_name || '-'}</td>
                      <td className="py-2.5 px-3 text-slate-600">
                        <div>{t.phone || '-'}</div>
                        {t.email && <div className="text-[10px] text-slate-400">{t.email}</div>}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            t.is_active
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {t.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditTeacher(t)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Edit Guru"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setTeacherToDelete(t)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Hapus Guru"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tambah Rombel */}
      {showAddClass && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-bold text-slate-900 text-sm">Tambah Rombel Kelas Baru di {school?.name}</h3>
            <form onSubmit={handleAddClass} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nama Rombel / Kelas</label>
                <input
                  type="text"
                  placeholder="Contoh: Kelas 6B"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Tingkat Kelas</label>
                  <select
                    value={newGrade}
                    onChange={(e) => setNewGrade(Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  >
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>Kelas {g} SD</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Bagian (Seksi)</label>
                  <input
                    type="text"
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddClass(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
                >
                  Simpan Rombel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Rombel */}
      {editingClass && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Pencil className="w-4 h-4 text-blue-600" />
                Edit Rombel Kelas • {editingClass.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingClass(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditClass} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nama Rombel / Kelas</label>
                <input
                  type="text"
                  value={editClassName}
                  onChange={(e) => setEditClassName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Tingkat Kelas</label>
                  <select
                    value={editClassGrade}
                    onChange={(e) => setEditClassGrade(Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  >
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>Kelas {g} SD</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Bagian (Seksi)</label>
                  <input
                    type="text"
                    value={editClassSection}
                    onChange={(e) => setEditClassSection(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingClass(null)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Rombel */}
      {classToDelete && (() => {
        const classStudentsCount = students.filter((s) => s.class_id === classToDelete.id).length;
        return (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
              <div className="flex items-center gap-3 text-rose-600">
                <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center border border-rose-100 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {classStudentsCount > 0 ? 'Hapus Rombel & Seluruh Data Siswa?' : 'Hapus Rombel Kelas?'}
                  </h3>
                  <p className="text-xs text-slate-500">Tindakan ini permanen dan tidak dapat dibatalkan.</p>
                </div>
              </div>
              <div className="text-xs text-slate-700 bg-rose-50/70 p-3.5 rounded-xl border border-rose-200 space-y-2">
                <p>
                  Anda akan menghapus rombel <strong>{classToDelete.name}</strong> (Tingkat {classToDelete.grade_level} SD).
                </p>
                {classStudentsCount > 0 ? (
                  <p className="text-rose-700 font-semibold leading-relaxed">
                    Perhatian: Seluruh data siswa yang terdaftar pada kelas ini (sebanyak{' '}
                    <span className="underline font-bold">{classStudentsCount} siswa</span>) beserta sesi ujian dan akun peserta terkait juga akan ikut terhapus secara permanen.
                  </p>
                ) : (
                  <p className="text-slate-600">
                    Saat ini belum ada data siswa yang terdaftar pada rombel ini.
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClassToDelete(null)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteClass}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs"
                >
                  {classStudentsCount > 0
                    ? `Ya, Hapus Kelas & ${classStudentsCount} Siswa`
                    : 'Hapus Rombel'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Konfirmasi Hapus Semua Kelas */}
      {showDeleteAllClassesConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center border border-rose-100 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Hapus Semua Kelas ({classes.length} Rombel)?</h3>
                <p className="text-xs text-slate-500">Tindakan ini permanen dan tidak dapat dibatalkan.</p>
              </div>
            </div>
            <div className="text-xs text-slate-700 bg-rose-50/70 p-3.5 rounded-xl border border-rose-200 space-y-2">
              <p>
                Anda akan menghapus seluruh <strong>{classes.length} rombel kelas</strong> di {school?.name}.
              </p>
              {students.length > 0 ? (
                <p className="text-rose-700 font-semibold leading-relaxed">
                  Perhatian: Seluruh data siswa yang terdaftar ({students.length} siswa) beserta sesi ujian dan akun peserta terkait juga akan ikut terhapus secara permanen.
                </p>
              ) : (
                <p className="text-slate-600">
                  Data kelas akan dikosongkan dan Anda dapat menambahkan rombel baru kapan saja.
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteAllClassesConfirm(false)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAllClasses}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs"
              >
                Ya, Hapus Semua Kelas
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Siswa */}
      {showAddStudent && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-600" />
                Tambah Siswa Baru di {school?.name}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddStudent(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddStudent} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nama Lengkap Siswa</label>
                <input
                  type="text"
                  placeholder="Contoh: Muhammad Farhan Pratama"
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">NISN (10 Digit)</label>
                <input
                  type="text"
                  placeholder="Contoh: 0148291032"
                  value={newStudentNisn}
                  onChange={(e) => setNewStudentNisn(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Jenis Kelamin</label>
                  <select
                    value={newStudentGender}
                    onChange={(e) => setNewStudentGender(e.target.value as 'L' | 'P')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Rombel / Kelas</label>
                  <select
                    value={newStudentClassId}
                    onChange={(e) => setNewStudentClassId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tanggal Lahir</label>
                <input
                  type="date"
                  value={newStudentBirthDate}
                  onChange={(e) => setNewStudentBirthDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddStudent(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs"
                >
                  Simpan Siswa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Siswa */}
      {editingStudent && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Pencil className="w-4 h-4 text-blue-600" />
                Edit Data Siswa • {editingStudent.full_name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditStudent} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nama Lengkap Siswa</label>
                <input
                  type="text"
                  value={editStudentName}
                  onChange={(e) => setEditStudentName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">NISN (10 Digit)</label>
                <input
                  type="text"
                  value={editStudentNisn}
                  onChange={(e) => setEditStudentNisn(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Jenis Kelamin</label>
                  <select
                    value={editStudentGender}
                    onChange={(e) => setEditStudentGender(e.target.value as 'L' | 'P')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Rombel / Kelas</label>
                  <select
                    value={editStudentClassId}
                    onChange={(e) => setEditStudentClassId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tanggal Lahir</label>
                <input
                  type="date"
                  value={editStudentBirthDate}
                  onChange={(e) => setEditStudentBirthDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Siswa */}
      {studentToDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center border border-rose-100">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Hapus Data Siswa?</h3>
                <p className="text-xs text-slate-500">Tindakan ini tidak dapat dibatalkan.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
              Anda akan menghapus data siswa <strong>{studentToDelete.full_name}</strong> (NISN: {studentToDelete.nisn}) dari {school?.name}.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStudentToDelete(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStudent}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs"
              >
                Hapus Siswa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Import Siswa */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Import Data Siswa • {school?.name}</h3>
                  <p className="text-[11px] text-slate-500">
                    Unggah file Excel (.xlsx) atau tempel langsung data dari Excel / Google Sheets
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700">1. Unduh & Gunakan Template Excel (.xlsx)</div>
                <p className="text-[11px] text-slate-500">
                  Format kolom: <span className="font-mono text-slate-700">Nama Lengkap | L/P | NISN | Kelas</span>
                </p>
                <button
                  type="button"
                  onClick={handleDownloadImportTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg font-semibold transition shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Unduh Template (.xlsx)</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700">2. Pilih Kelas Default (Cadangan)</div>
                <p className="text-[11px] text-slate-500">
                  Dipakai jika kolom kelas kosong atau tidak cocok
                </p>
                <select
                  value={importDefaultClassId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setImportDefaultClassId(nextId);
                    setImportPreview(parseStudentImportText(importRawText, nextId));
                  }}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-semibold text-slate-700">
                  Data Siswa (Upload Excel .xlsx atau Paste Baris Data)
                </label>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg font-semibold cursor-pointer transition">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Pilih File Excel (.xlsx)</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv,.txt"
                    onChange={handleImportFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <textarea
                rows={5}
                value={importRawText}
                onChange={(e) => handleImportTextChange(e.target.value)}
                placeholder={`Contoh:\nNama Lengkap,L/P,NISN,Kelas\nAndi Wijaya,L,0134567891,${classes[0]?.name || 'Kelas 6-A'}\nPutri Ayu Lestari,P,0134567892,${classes[0]?.name || 'Kelas 6-A'}`}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px] text-slate-900 focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {importPreview.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    Pratinjau Data ({importPreview.filter((r) => r.status === 'valid').length} siap impor,{' '}
                    {importPreview.filter((r) => r.status !== 'valid').length} dilewati)
                  </span>
                </div>
                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px] sticky top-0">
                      <tr>
                        <th className="py-2 px-2.5">No</th>
                        <th className="py-2 px-2.5">Nama Lengkap</th>
                        <th className="py-2 px-2.5 text-center">L/P</th>
                        <th className="py-2 px-2.5">NISN</th>
                        <th className="py-2 px-2.5">Kelas</th>
                        <th className="py-2 px-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {importPreview.map((row, idx) => (
                        <tr key={idx} className={row.status !== 'valid' ? 'bg-amber-50/50' : ''}>
                          <td className="py-1.5 px-2.5 text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-1.5 px-2.5 font-semibold text-slate-800">{row.full_name || '-'}</td>
                          <td className="py-1.5 px-2.5 text-center">{row.gender}</td>
                          <td className="py-1.5 px-2.5 font-mono text-blue-700">{row.nisn || '-'}</td>
                          <td className="py-1.5 px-2.5 text-slate-600">{row.class_name}</td>
                          <td className="py-1.5 px-2.5">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                row.status === 'valid'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : row.status === 'duplicate'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {row.note}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importPreview.filter((r) => r.status === 'valid').length === 0}
                onClick={handleConfirmImportStudents}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 transition"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  Import {importPreview.filter((r) => r.status === 'valid').length} Siswa Valid
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Pengawas */}
      {showProctorModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600" />
                Tambah Pengawas / Proktor Ujian
              </h3>
              <button
                type="button"
                onClick={() => setShowProctorModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddProctor} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Budi Santoso, S.Pd"
                  value={proctorFullName}
                  onChange={(e) => setProctorFullName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">NIP (Opsional)</label>
                  <input
                    type="text"
                    placeholder="19850312..."
                    value={proctorNip}
                    onChange={(e) => setProctorNip(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">No. Telepon / WA</label>
                  <input
                    type="text"
                    placeholder="0812..."
                    value={proctorPhone}
                    onChange={(e) => setProctorPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={proctorCreateLogin}
                    onChange={(e) => setProctorCreateLogin(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Buat Akun Login Portal Pengawas</span>
                </label>
                {proctorCreateLogin && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="block text-slate-600 font-medium mb-1">Email / Username *</label>
                      <input
                        type="text"
                        required={proctorCreateLogin}
                        placeholder="proktor1@sekolah.sch.id"
                        value={proctorEmail}
                        onChange={(e) => setProctorEmail(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 font-medium mb-1">Kata Sandi Awal *</label>
                      <input
                        type="text"
                        required={proctorCreateLogin}
                        value={proctorPassword}
                        onChange={(e) => setProctorPassword(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProctorModal(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs"
                >
                  Simpan Pengawas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Pengawas */}
      {proctorToDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center border border-rose-100">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Hapus Data Pengawas?</h3>
                <p className="text-xs text-slate-500">Data pengawas akan dihapus dari daftar sekolah.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
              Anda akan menghapus <strong>{proctorToDelete.full_name}</strong> dari daftar pengawas {school?.name}.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProctorToDelete(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProctor}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs"
              >
                Hapus Pengawas
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Guru */}
      {showTeacherModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-blue-600" />
                {editingTeacher ? 'Edit Data Guru' : 'Tambah Data Guru (Opsional)'}
              </h3>
              <button
                type="button"
                onClick={() => setShowTeacherModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTeacher} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nama Lengkap & Gelar *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Siti Aminah, S.Pd"
                  value={teacherFullName}
                  onChange={(e) => setTeacherFullName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">NIP / NUPTK</label>
                  <input
                    type="text"
                    value={teacherNip}
                    onChange={(e) => setTeacherNip(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Mata Pelajaran / Bidang</label>
                  <input
                    type="text"
                    list="subject-list-options"
                    placeholder="Contoh: Matematika"
                    value={teacherSubjectName}
                    onChange={(e) => setTeacherSubjectName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                  <datalist id="subject-list-options">
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.name} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Telepon / HP</label>
                  <input
                    type="text"
                    value={teacherPhone}
                    onChange={(e) => setTeacherPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={teacherEmail}
                    onChange={(e) => setTeacherEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={teacherActive}
                  onChange={(e) => setTeacherActive(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>Status Guru Aktif Mengajar</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTeacherModal(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs"
                >
                  Simpan Data Guru
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Guru */}
      {teacherToDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center border border-rose-100">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Hapus Data Guru?</h3>
                <p className="text-xs text-slate-500">Tindakan ini tidak dapat dibatalkan.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
              Anda akan menghapus data guru <strong>{teacherToDelete.full_name}</strong> dari {school?.name}.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTeacherToDelete(null)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteTeacher}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs"
              >
                Hapus Data Guru
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 text-white px-4 py-2.5 rounded-xl shadow-lg border border-slate-700/60 text-xs font-medium flex items-center gap-2 animate-fadeIn">
          <CheckCircle className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
