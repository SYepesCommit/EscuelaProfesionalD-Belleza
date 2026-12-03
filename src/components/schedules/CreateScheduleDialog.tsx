'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  Copy,
  DoorOpen,
  Repeat,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ClassScheduleItem,
  CreateSchedulePayload,
  RoomItem,
  ScheduleRepeatMode,
} from '@/interfaces/schedule.interface';
import { StaffMemberItem } from '@/interfaces/staff.interface';
import { StudentItem } from '@/interfaces/student.interface';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getColombianHolidayName } from '@/lib/colombian-holidays';
import {
  DEFAULT_PROGRAMS,
  getStoredProgramsList,
} from '@/components/students/ProgramPickerField';

interface CreateScheduleDialogProps {
  rooms: RoomItem[];
  teachers: StaffMemberItem[];
  students: StudentItem[];
  allSchedules?: ClassScheduleItem[];
  defaultRoomId?: string;
  initialTemplate?: ClassScheduleItem | null;
  onClose: () => void;
  onSubmit: (payload: CreateSchedulePayload) => Promise<void>;
}

const QUICK_PERSON_LIMITS = [6, 10, 12, 15, 18, 20, 25];

const TIME_BLOCK_PRESETS = [
  { label: 'Mañana (08:00 - 12:00 / 4h)', start: '08:00', end: '12:00' },
  { label: 'Tarde (14:00 - 18:00 / 4h)', start: '14:00', end: '18:00' },
  { label: 'Noche (18:00 - 21:00 / 3h)', start: '18:00', end: '21:00' },
  { label: 'Intensivo (08:00 - 16:00 / 8h)', start: '08:00', end: '16:00' },
];

const WEEKDAY_BUTTONS: { day: number; short: string; label: string }[] = [
  { day: 1, short: 'Lun', label: 'Lunes' },
  { day: 2, short: 'Mar', label: 'Martes' },
  { day: 3, short: 'Mié', label: 'Miércoles' },
  { day: 4, short: 'Jue', label: 'Jueves' },
  { day: 5, short: 'Vie', label: 'Viernes' },
  { day: 6, short: 'Sáb', label: 'Sábado' },
  { day: 0, short: 'Dom', label: 'Domingo' },
];

const WEEKDAY_PRESETS: { label: string; days: number[] }[] = [
  { label: 'Lun y Mié', days: [1, 3] },
  { label: 'Mar y Jue', days: [2, 4] },
  { label: 'Lun, Mié y Vie', days: [1, 3, 5] },
  { label: 'Lun a Vie', days: [1, 2, 3, 4, 5] },
  { label: 'Solo Sábados', days: [6] },
];

export function CreateScheduleDialog({
  rooms,
  teachers,
  students,
  allSchedules = [],
  defaultRoomId,
  initialTemplate,
  onClose,
  onSubmit,
}: CreateScheduleDialogProps) {
  const [roomId, setRoomId] = useState<string>(
    initialTemplate?.roomId || defaultRoomId || rooms[0]?.id || ''
  );
  const [teacherId, setTeacherId] = useState<string>(
    initialTemplate?.teacherId || teachers[0]?.id || ''
  );
  const [availablePrograms, setAvailablePrograms] = useState<string[]>(DEFAULT_PROGRAMS);
  const [title, setTitle] = useState(
    initialTemplate
      ? initialTemplate.title.replace(/\s*\(Sesión \d+\/\d+\)$/i, '')
      : ''
  );
  const [courseName, setCourseName] = useState(
    initialTemplate?.courseName || DEFAULT_PROGRAMS[0]
  );
  const [studentProgramFilter, setStudentProgramFilter] = useState<string>('ALL');

  // Fecha + Hora Inicio + Hora Fin amigables para Móvil, POS y PC
  const [classDate, setClassDate] = useState<string>(() => {
    const base = initialTemplate ? new Date(initialTemplate.startTime) : new Date();
    if (initialTemplate) {
      base.setDate(base.getDate() + 1); // Si duplica clase, sugerir el día siguiente
    }
    const yyyy = base.getFullYear();
    const mm = String(base.getMonth() + 1).padStart(2, '0');
    const dd = String(base.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [startHour, setStartHour] = useState<string>(() => {
    if (initialTemplate) {
      const d = new Date(initialTemplate.startTime);
      return `${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
      ).padStart(2, '0')}`;
    }
    return '08:00';
  });
  const [endHour, setEndHour] = useState<string>(() => {
    if (initialTemplate) {
      const d = new Date(initialTemplate.endTime);
      return `${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
      ).padStart(2, '0')}`;
    }
    return '12:00';
  });

  const [enableRepeat, setEnableRepeat] = useState<boolean>(false);
  const [customRepeatCount, setCustomRepeatCount] = useState<number>(4);
  const [skipColombianHolidays, setSkipColombianHolidays] = useState<boolean>(true);
  const [repeatDaysOfWeek, setRepeatDaysOfWeek] = useState<number[]>(() => {
    const d = new Date();
    return [d.getDay()];
  });
  const [editedSessionDates, setEditedSessionDates] = useState<Record<number, string>>({});
  const [apiHolidaysMap, setApiHolidaysMap] = useState<Record<string, string>>({});
  const [holidaySource, setHolidaySource] = useState<'loading' | 'nager-api' | 'local-emiliani'>('loading');
  const [maxStudents, setMaxStudents] = useState<number>(
    initialTemplate?.maxStudents || 15
  );
  const [selectedStudents, setSelectedStudents] = useState<string[]>(
    initialTemplate ? initialTemplate.enrolledStudents.map((s) => s.id) : []
  );
  const [notes, setNotes] = useState(initialTemplate?.notes || '');
  const [studentSearch, setStudentSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!roomId && rooms.length > 0) {
      const target = defaultRoomId || rooms[0].id;
      setRoomId(target);
      const found = rooms.find((r) => r.id === target);
      if (found && !initialTemplate) setMaxStudents(found.capacity);
    }
  }, [defaultRoomId, roomId, rooms, initialTemplate]);

  useEffect(() => {
    if (!teacherId && teachers.length > 0) {
      setTeacherId(teachers[0].id);
    }
  }, [teacherId, teachers]);

  // Sincronizar lista de programas guardados + programas actuales de las alumnas
  useEffect(() => {
    const stored = getStoredProgramsList();
    const seen = new Set(stored.map((p) => p.trim().toLowerCase()));
    const merged = [...stored];
    for (const st of students) {
      const p = st.programName?.trim();
      if (p && !seen.has(p.toLowerCase())) {
        seen.add(p.toLowerCase());
        merged.push(p);
      }
    }
    setAvailablePrograms(merged);
  }, [students]);

  // Escaneo automático de festivos de Colombia vía /api/holidays (Nager.Date + respaldo local)
  useEffect(() => {
    const baseYear = classDate ? Number(classDate.slice(0, 4)) : new Date().getFullYear();
    const years = Number.isInteger(baseYear) ? `${baseYear},${baseYear + 1}` : `${new Date().getFullYear()}`;
    let cancelled = false;

    fetch(`/api/holidays?years=${years}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { source?: 'nager-api' | 'local-emiliani'; holidays?: Record<string, string> } | null) => {
        if (cancelled || !data?.holidays) return;
        setApiHolidaysMap((prev) => ({ ...prev, ...data.holidays }));
        setHolidaySource(data.source === 'nager-api' ? 'nager-api' : 'local-emiliani');
      })
      .catch(() => {
        if (!cancelled) setHolidaySource('local-emiliani');
      });

    return () => {
      cancelled = true;
    };
  }, [classDate]);

  // Limpiar ediciones manuales si cambian las reglas base de repetición
  useEffect(() => {
    setEditedSessionDates({});
  }, [classDate, customRepeatCount, repeatDaysOfWeek, skipColombianHolidays]);

  const lookupHolidayName = (dateKey: string): string | null => {
    if (apiHolidaysMap[dateKey]) return apiHolidaysMap[dateKey];
    const parsed = new Date(`${dateKey}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) return null;
    return getColombianHolidayName(parsed);
  };

  const generatedSchedulePreview = useMemo(() => {
    if (!classDate) {
      return {
        sessions: [] as Array<{ index: number; dateKey: string }>,
        skippedHolidays: [] as Array<{ dateKey: string; label: string; name: string }>,
      };
    }

    const base = new Date(`${classDate}T12:00:00`);
    const daysSet = new Set(repeatDaysOfWeek);
    const sessions: Array<{ index: number; dateKey: string }> = [];
    const skippedHolidays: Array<{ dateKey: string; label: string; name: string }> = [];

    for (let offset = 0; offset < 365 && sessions.length < customRepeatCount; offset++) {
      const cand = new Date(base);
      cand.setDate(cand.getDate() + offset);
      if (!daysSet.has(cand.getDay())) continue;

      const yyyy = cand.getFullYear();
      const mm = String(cand.getMonth() + 1).padStart(2, '0');
      const dd = String(cand.getDate()).padStart(2, '0');
      const dateKey = `${yyyy}-${mm}-${dd}`;
      const holidayName =
        apiHolidaysMap[dateKey] ?? getColombianHolidayName(cand);

      if (skipColombianHolidays && holidayName) {
        const weekday = cand
          .toLocaleDateString('es-CO', { weekday: 'short' })
          .replace('.', '');
        const shortDate = cand.toLocaleDateString('es-CO', {
          day: '2-digit',
          month: 'short',
        });
        skippedHolidays.push({
          dateKey,
          label: `${weekday} ${shortDate}`,
          name: holidayName,
        });
        continue;
      }

      sessions.push({
        index: sessions.length,
        dateKey,
      });
    }

    return { sessions, skippedHolidays };
  }, [classDate, repeatDaysOfWeek, customRepeatCount, skipColombianHolidays, apiHolidaysMap]);

  const finalSessionDates = useMemo(
    () =>
      generatedSchedulePreview.sessions.map(
        (s) => editedSessionDates[s.index] || s.dateKey
      ),
    [generatedSchedulePreview.sessions, editedSessionDates]
  );

  const handleSelectRoom = (id: string) => {
    setRoomId(id);
    const room = rooms.find((r) => r.id === id);
    if (room) setMaxStudents(room.capacity);
  };

  const handleToggleStudent = (id: string) => {
    setErrorMsg(null);
    setSelectedStudents((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= maxStudents) {
        setErrorMsg(
          `El cupo máximo configurado para esta clase es de ${maxStudents} personas.`
        );
        return prev;
      }
      return [...prev, id];
    });
  };

  const [studentNotice, setStudentNotice] = useState<string | null>(null);

  // Inscribir rápidamente todas las alumnas habilitadas cuyo programa coincida por palabras clave
  const handleSelectProgramGroup = (programQuery: string) => {
    setErrorMsg(null);
    setStudentNotice(null);
    const stopWords = new Set(['en', 'de', 'y', 'para', 'con', 'profesional', 'tecnico', 'técnico', 'especializacion', 'especialización', 'master', 'integral']);
    const keywords = programQuery
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !stopWords.has(w));

    const matchingEnabled = students.filter((s) => {
      if (s.isBlocked) return false;
      const stProg = s.programName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      if (stProg.includes(programQuery.toLowerCase())) return true;
      return keywords.some((kw) => stProg.includes(kw));
    });

    if (matchingEnabled.length === 0) {
      setStudentNotice(
        `No se encontraron alumnas habilitadas en el programa "${programQuery}". Puedes usar "Seleccionar Todas" o marcarlas manualmente abajo.`
      );
      return;
    }

    const currentSet = new Set(selectedStudents);
    let added = 0;
    for (const st of matchingEnabled) {
      if (currentSet.size >= maxStudents) break;
      if (!currentSet.has(st.id)) {
        currentSet.add(st.id);
        added++;
      }
    }
    setSelectedStudents(Array.from(currentSet));
    setStudentNotice(
      added > 0
        ? `Se inscribieron ${added} alumna(s) del programa.`
        : `Las ${matchingEnabled.length} alumna(s) de este programa ya estaban seleccionadas.`
    );
  };

  const handleSelectAllEnabled = () => {
    setErrorMsg(null);
    setStudentNotice(null);
    const enabled = filteredStudents.filter((s) => !s.isBlocked);
    if (enabled.length === 0) {
      setStudentNotice('No hay alumnas habilitadas disponibles en esta lista.');
      return;
    }
    const currentSet = new Set(selectedStudents);
    let added = 0;
    for (const st of enabled) {
      if (currentSet.size >= maxStudents) break;
      if (!currentSet.has(st.id)) {
        currentSet.add(st.id);
        added++;
      }
    }
    setSelectedStudents(Array.from(currentSet));
    setStudentNotice(`Total seleccionadas: ${currentSet.size} de ${maxStudents} cupos.`);
  };

  // Pre-detección en vivo de cruce de salón o docente en la fecha principal
  const liveConflictWarning = useMemo(() => {
    if (!classDate || !startHour || !endHour || !roomId || !teacherId) return null;
    const startMs = new Date(`${classDate}T${startHour}:00`).getTime();
    const endMs = new Date(`${classDate}T${endHour}:00`).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return null;

    for (const sch of allSchedules) {
      if (sch.isActive === false) continue;
      const sMs = new Date(sch.startTime).getTime();
      const eMs = new Date(sch.endTime).getTime();
      const overlaps = sMs < endMs && eMs > startMs;
      if (!overlaps) continue;

      if (sch.roomId === roomId) {
        return `Atención: ${sch.roomName} ya tiene programada la clase "${sch.title}" (${sch.teacherName}) en ese horario.`;
      }
      if (sch.teacherId === teacherId) {
        return `Atención: El docente seleccionado ya dicta "${sch.title}" en ${sch.roomName} a esa misma hora.`;
      }
    }
    return null;
  }, [allSchedules, classDate, startHour, endHour, roomId, teacherId]);

  // Grupos de alumnas por programa académico (para inscribir por grupo en 1 clic)
  const studentGroupsByProgram = useMemo(() => {
    const map = new Map<
      string,
      { name: string; total: number; enabledIds: string[] }
    >();
    for (const st of students) {
      const progName = st.programName?.trim() || 'Sin programa';
      const key = progName.toLowerCase();
      const entry = map.get(key) ?? { name: progName, total: 0, enabledIds: [] };
      entry.total += 1;
      if (!st.isBlocked) entry.enabledIds.push(st.id);
      map.set(key, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((st) => {
      if (
        studentProgramFilter !== 'ALL' &&
        st.programName.trim().toLowerCase() !== studentProgramFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.documentId.toLowerCase().includes(q) ||
        st.programName.toLowerCase().includes(q)
      );
    });
  }, [students, studentSearch, studentProgramFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!roomId || !teacherId || !courseName.trim() || !classDate) {
      setErrorMsg('Complete todos los campos obligatorios.');
      return;
    }

    const startIso = new Date(`${classDate}T${startHour}:00`).toISOString();
    const endIso = new Date(`${classDate}T${endHour}:00`).toISOString();

    if (new Date(endIso) <= new Date(startIso)) {
      setErrorMsg('La hora de finalización debe ser mayor a la hora de inicio.');
      return;
    }

    const effectiveRepeatMode: ScheduleRepeatMode = enableRepeat ? 'CUSTOM_DAYS' : 'SINGLE';

    setIsSubmitting(true);
    try {
      await onSubmit({
        roomId,
        teacherId,
        title: title.trim() || courseName.trim(),
        courseName: courseName.trim(),
        startTime: startIso,
        endTime: endIso,
        maxStudents,
        studentIds: selectedStudents,
        notes: notes.trim() || undefined,
        repeatMode: effectiveRepeatMode,
        customRepeatCount: enableRepeat
          ? Math.min(30, Math.max(1, Number(customRepeatCount) || 1))
          : undefined,
        repeatDaysOfWeek: enableRepeat ? repeatDaysOfWeek : undefined,
        skipColombianHolidays: enableRepeat ? skipColombianHolidays : undefined,
        customSessionDates:
          enableRepeat && finalSessionDates.length > 0 ? finalSessionDates : undefined,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo programar la clase (verifique cruces de horario)'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 sm:p-4 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#E4BDD0] bg-white text-[#141213] shadow-2xl dark:border-[#3A3035] dark:bg-[#181517] dark:text-[#F5EEF1]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E4BDD0]/80 bg-gradient-to-r from-[#ECCCD9]/65 to-[#FAF2F6] px-5 py-4 dark:border-[#332B2F] dark:from-[#261F23] dark:to-[#1B1719]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#141213] text-[#ECCCD9] dark:bg-[#ECCCD9] dark:text-[#141213]">
              {initialTemplate ? (
                <Copy className="h-5 w-5" />
              ) : (
                <Sparkles className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-base sm:text-lg font-bold text-[#141213] dark:text-[#F5EEF1]">
                {initialTemplate
                  ? `Duplicar Clase: ${initialTemplate.title}`
                  : 'Programar Clase Presencial en Salón'}
              </h2>
              <p className="truncate text-xs text-neutral-600 dark:text-[#C4B5BC]">
                Validación automática anti-cruce de salón y docente • Inscripción por grupo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-white/15 dark:bg-[#252023] dark:text-neutral-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6"
        >
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-400/70 bg-red-50 p-3.5 text-xs font-bold text-red-900 dark:border-red-500/50 dark:bg-red-950/70 dark:text-red-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {liveConflictWarning && (
            <div className="flex items-start gap-2.5 rounded-xl border-2 border-amber-500 bg-amber-50 p-3.5 text-xs font-extrabold text-amber-950 dark:border-amber-500/60 dark:bg-amber-950/70 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{liveConflictWarning}</span>
            </div>
          )}

          {/* 1. Selector Visual de Salón Físico + Cupo */}
          <div className="rounded-2xl border border-neutral-200 bg-[#FAF8F9] p-4 space-y-3 dark:border-[#332B2F] dark:bg-[#201B1E]">
            <Label className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#141213] dark:text-[#ECCCD9]">
              <DoorOpen className="h-4 w-4" />
              1. Elegir Salón Físico y Cupo Máximo de Personas
            </Label>

            <div className="grid gap-2 sm:grid-cols-3">
              {rooms.map((r) => {
                const isSelected = roomId === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSelectRoom(r.id)}
                    className={`flex flex-col justify-between rounded-xl border-2 p-3 text-left transition ${
                      isSelected
                        ? 'border-[#141213] bg-[#ECCCD9] text-[#141213] shadow-xs dark:border-[#ECCCD9]'
                        : 'border-neutral-300 bg-white text-neutral-700 hover:bg-[#FAF0F5] dark:border-[#3A3035] dark:bg-[#161315] dark:text-[#E5D8DF]'
                    }`}
                  >
                    <span className="text-xs font-extrabold">{r.name}</span>
                    <span
                      className={`mt-1 text-[11px] font-semibold ${
                        isSelected
                          ? 'text-[#141213]/80'
                          : 'text-neutral-500 dark:text-[#B8A8B0]'
                      }`}
                    >
                      Capacidad base: {r.capacity} personas
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              <div>
                <Label className="flex items-center gap-1.5 text-xs font-bold text-[#141213] dark:text-[#F5EEF1]">
                  <Users className="h-3.5 w-3.5" />
                  Cupo Máximo para esta Clase *
                </Label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  placeholder="10"
                  value={maxStudents || ''}
                  onChange={(e) => setMaxStudents(Number(e.target.value))}
                  className="mt-1 h-10 font-black border-neutral-300 bg-white text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-white"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-neutral-600 dark:text-[#C4B5BC]">
                  Atajos de Cupo:
                </Label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {QUICK_PERSON_LIMITS.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setMaxStudents(num)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-extrabold transition ${
                        maxStudents === num
                          ? 'border-[#141213] bg-[#141213] text-[#ECCCD9] dark:border-[#ECCCD9] dark:bg-[#ECCCD9] dark:text-[#141213]'
                          : 'border-neutral-300 bg-white text-[#141213] hover:bg-[#ECCCD9] dark:border-[#3A3035] dark:bg-[#161315] dark:text-[#E5D8DF]'
                      }`}
                    >
                      {num} pers.
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Docente, Programa Académico y Tema */}
          <div className="rounded-2xl border border-neutral-200 bg-[#FAF8F9] p-4 space-y-3 dark:border-[#332B2F] dark:bg-[#201B1E]">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs font-bold text-[#141213] dark:text-[#F5EEF1]">
                  Docente Responsable *
                </Label>
                <select
                  className="mt-1 flex h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-xs font-bold text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-white"
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  required
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-[#141213] dark:text-[#F5EEF1]">
                  Programa / Materia *
                </Label>
                <Input
                  placeholder="Ej: Master en Colorimetría"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  className="mt-1 h-10 text-xs font-bold border-neutral-300 bg-white text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-white"
                  required
                />
              </div>
            </div>

            {/* Píldoras rápidas de Programa Académico (sincronizadas con Alumnas) */}
            <div className="flex flex-wrap gap-1.5">
              {availablePrograms.map((prog) => {
                const count = students.filter(
                  (s) => s.programName.trim().toLowerCase() === prog.toLowerCase()
                ).length;
                const active = courseName.trim().toLowerCase() === prog.toLowerCase();
                return (
                  <button
                    key={prog}
                    type="button"
                    onClick={() => {
                      setCourseName(prog);
                      if (!title.trim() || availablePrograms.some((p) => p.toLowerCase() === title.trim().toLowerCase())) {
                        setTitle(prog);
                      }
                    }}
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold transition ${
                      active
                        ? 'border-[#141213] bg-[#ECCCD9] text-[#141213]'
                        : 'border-neutral-300 bg-white text-neutral-700 hover:bg-[#FAF0F5] dark:border-[#3A3035] dark:bg-[#161315] dark:text-[#C4B5BC]'
                    }`}
                  >
                    {prog}
                    {count > 0 ? ` (${count})` : ''}
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs font-bold text-[#141213] dark:text-[#F5EEF1]">
                  Tema Específico de la Clase (Opcional)
                </Label>
                <Input
                  placeholder="Opcional (si se deja vacío usa el programa)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 h-10 text-xs font-semibold border-neutral-300 bg-white text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-white"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-[#141213] dark:text-[#F5EEF1]">
                  Materiales / Observaciones (Opcional)
                </Label>
                <Input
                  placeholder="Ej: Traer cabezote térmico, oxidante 20 vol y guantes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 h-10 text-xs border-neutral-300 bg-white text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* 3. Fecha, Bloques Horarios Táctiles y Programación Recurrente */}
          <div className="rounded-2xl border border-[#E4BDD0] bg-[#FAF2F6]/90 p-4 space-y-3 dark:border-[#3D2E35] dark:bg-[#231B20]">
            <Label className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#141213] dark:text-[#ECCCD9]">
              <CalendarDays className="h-4 w-4" />
              3. Fecha, Horario y Frecuencia de Repetición
            </Label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label className="text-xs font-bold text-[#141213] dark:text-[#F5EEF1]">
                  Fecha de Inicio *
                </Label>
                <Input
                  type="date"
                  value={classDate}
                  onChange={(e) => setClassDate(e.target.value)}
                  className="mt-1 h-10 font-bold border-neutral-300 bg-white text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-white"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-[#141213] dark:text-[#F5EEF1]">
                  Hora de Inicio *
                </Label>
                <Input
                  type="time"
                  value={startHour}
                  onChange={(e) => setStartHour(e.target.value)}
                  className="mt-1 h-10 font-bold border-neutral-300 bg-white text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-white"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-[#141213] dark:text-[#F5EEF1]">
                  Hora de Finalización *
                </Label>
                <Input
                  type="time"
                  value={endHour}
                  onChange={(e) => setEndHour(e.target.value)}
                  className="mt-1 h-10 font-bold border-neutral-300 bg-white text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-white"
                  required
                />
              </div>
            </div>

            {/* Aviso si la fecha de inicio elegida es festivo en Colombia */}
            {classDate && (() => {
              const holidayName = lookupHolidayName(classDate);
              if (!holidayName) return null;
              return (
                <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    La fecha seleccionada ({classDate}) es festivo en Colombia: <strong>{holidayName}</strong>.
                    {enableRepeat && skipColombianHolidays
                      ? ' Al repetir la clase, este día se omitirá automáticamente.'
                      : ''}
                  </span>
                </div>
              );
            })()}

            {/* Botones rápidos de bloque horario */}
            <div>
              <span className="text-[11px] font-bold text-neutral-600 dark:text-[#C4B5BC]">
                Bloques horarios frecuentes:
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {TIME_BLOCK_PRESETS.map((block) => {
                  const active =
                    startHour === block.start && endHour === block.end;
                  return (
                    <button
                      key={block.label}
                      type="button"
                      onClick={() => {
                        setStartHour(block.start);
                        setEndHour(block.end);
                      }}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                        active
                          ? 'border-[#141213] bg-[#141213] text-[#ECCCD9] dark:border-[#ECCCD9] dark:bg-[#ECCCD9] dark:text-[#141213]'
                          : 'border-neutral-300 bg-white text-[#141213] hover:bg-[#ECCCD9] dark:border-[#3A3035] dark:bg-[#161315] dark:text-[#E5D8DF]'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {block.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Repetición Flexible y Opcional (Elegir cualquier combinación de días + cantidad de clases) */}
            <div className="pt-1 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4BDD0] bg-white/80 px-3 py-2 dark:border-[#3A3035] dark:bg-[#161315]">
                <label
                  htmlFor="enable-repeat-toggle"
                  className="flex items-center gap-2 text-xs font-bold text-[#141213] dark:text-[#ECCCD9] cursor-pointer"
                >
                  <Repeat className="h-3.5 w-3.5" />
                  <span>Repetir esta clase en varios días (Opcional)</span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-neutral-500 dark:text-[#B8A8B0]">
                    {enableRepeat
                      ? `${customRepeatCount} sesiones programadas`
                      : 'Solo 1 sesión'}
                  </span>
                  <input
                    id="enable-repeat-toggle"
                    type="checkbox"
                    checked={enableRepeat}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setEnableRepeat(checked);
                      if (checked && repeatDaysOfWeek.length === 0 && classDate) {
                        const d = new Date(`${classDate}T12:00:00`);
                        setRepeatDaysOfWeek([d.getDay()]);
                      }
                    }}
                    className="h-4 w-4 accent-[#141213] cursor-pointer"
                  />
                </div>
              </div>

              {enableRepeat && (
                <div className="space-y-3 rounded-xl border border-[#E4BDD0] bg-white p-3.5 dark:border-[#3A3035] dark:bg-[#161315]">
                  {/* 1. Días de la semana (Multiselección libre: 1, 2, 3 o más días por semana) */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Label className="text-xs font-bold text-[#141213] dark:text-white">
                        1. ¿Qué días de la semana se dicta la clase?
                      </Label>
                      <div className="flex flex-wrap gap-1">
                        {WEEKDAY_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setRepeatDaysOfWeek(preset.days)}
                            className="rounded-md border border-[#E2B5C9] bg-[#FAF3F6] px-2 py-0.5 text-[10px] font-bold text-[#141213] hover:bg-[#ECCCD9] dark:border-[#3A3035] dark:bg-[#221D20] dark:text-[#ECCCD9]"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                      {WEEKDAY_BUTTONS.map((wd) => {
                        const active = repeatDaysOfWeek.includes(wd.day);
                        return (
                          <button
                            key={wd.day}
                            type="button"
                            onClick={() => {
                              setRepeatDaysOfWeek((prev) => {
                                if (prev.includes(wd.day)) {
                                  if (prev.length === 1) return prev; // mantener al menos 1 día
                                  return prev.filter((d) => d !== wd.day);
                                }
                                return [...prev, wd.day];
                              });
                            }}
                            title={wd.label}
                            className={`h-9 rounded-xl border text-xs font-bold transition ${
                              active
                                ? 'border-[#141213] bg-[#141213] text-[#ECCCD9] shadow-2xs dark:border-[#ECCCD9] dark:bg-[#ECCCD9] dark:!text-[#141213]'
                                : 'border-neutral-300 bg-[#FAF7F9] text-neutral-600 hover:bg-[#FAF0F5] dark:border-[#3A3035] dark:bg-[#201B1E] dark:text-[#C4B5BC]'
                            }`}
                          >
                            {wd.short}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Cantidad total de clases */}
                  <div className="grid grid-cols-1 gap-2.5 border-t border-[#F0DCE5] pt-2.5 sm:grid-cols-2 items-end dark:border-[#2C2528]">
                    <div>
                      <Label className="text-xs font-bold text-[#141213] dark:text-white">
                        2. ¿Cuántas clases en total? (1 a 30)
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        max={30}
                        value={customRepeatCount}
                        onChange={(e) =>
                          setCustomRepeatCount(
                            Math.min(30, Math.max(1, Number(e.target.value) || 1))
                          )
                        }
                        className="mt-1 h-9 text-xs font-bold"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[2, 4, 6, 8, 10, 12].map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setCustomRepeatCount(qty)}
                          className={`h-9 rounded-xl border px-3 text-xs font-bold transition ${
                            customRepeatCount === qty
                              ? 'border-[#141213] bg-[#ECCCD9] text-[#141213]'
                              : 'border-neutral-300 bg-[#FAF7F9] text-neutral-700 hover:bg-[#FAF0F5] dark:border-[#3A3035] dark:bg-[#201B1E] dark:text-white'
                          }`}
                        >
                          {qty} clases
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Opción de Festivos de Colombia */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0DCE5] bg-[#FAF7F9] px-3 py-2 dark:border-[#2C2528] dark:bg-[#1E191C]">
                    <label
                      htmlFor="skip-holidays-toggle"
                      className="flex items-center gap-2 text-xs font-bold text-[#141213] dark:text-[#F5EEF1] cursor-pointer"
                    >
                      <input
                        id="skip-holidays-toggle"
                        type="checkbox"
                        checked={skipColombianHolidays}
                        onChange={(e) => setSkipColombianHolidays(e.target.checked)}
                        className="h-4 w-4 accent-[#141213] cursor-pointer"
                      />
                      <span>Omitir festivos oficiales de Colombia (recorrer al siguiente día)</span>
                    </label>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E4BDD0] bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-[#ECCCD9]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          holidaySource === 'nager-api'
                            ? 'bg-emerald-500'
                            : holidaySource === 'loading'
                              ? 'bg-amber-400 animate-pulse'
                              : 'bg-[#ECCCD9]'
                        }`}
                      />
                      {holidaySource === 'nager-api'
                        ? 'API Festivos CO sincronizada'
                        : holidaySource === 'loading'
                          ? 'Escaneando festivos CO...'
                          : 'Motor local Ley Emiliani'}
                    </span>
                  </div>

                  {/* 3. Vista previa ordenada y editable de las fechas exactas */}
                  {classDate && (
                    <div className="space-y-3 rounded-2xl border border-[#E4BDD0] bg-gradient-to-b from-[#FAF3F6] to-white p-3.5 text-[#141213] shadow-2xs dark:border-[#332B2F] dark:from-[#201B1E] dark:to-[#181416] dark:text-[#ECCCD9]">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4BDD0]/60 pb-2 dark:border-[#332B2F]">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 items-center rounded-lg bg-[#141213] px-2.5 text-[11px] font-black text-[#ECCCD9] dark:bg-[#ECCCD9] dark:text-[#141213]">
                            {finalSessionDates.length} {finalSessionDates.length === 1 ? 'Sesión' : 'Sesiones'}
                          </span>
                          <span className="text-xs font-extrabold">
                            3. Cronograma de Fechas (editable por sesión)
                          </span>
                        </div>
                        {Object.keys(editedSessionDates).length > 0 && (
                          <button
                            type="button"
                            onClick={() => setEditedSessionDates({})}
                            className="rounded-lg border border-[#D9AFC2] bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#141213] transition hover:bg-[#ECCCD9] dark:border-[#3A3035] dark:bg-[#221D20] dark:text-[#ECCCD9]"
                          >
                            Restablecer fechas
                          </button>
                        )}
                      </div>

                      <div className="max-h-60 overflow-y-auto pr-1 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {generatedSchedulePreview.sessions.map((item) => {
                          const currentDateKey = editedSessionDates[item.index] || item.dateKey;
                          const isManuallyEdited = Boolean(
                            editedSessionDates[item.index] &&
                              editedSessionDates[item.index] !== item.dateKey
                          );
                          const dateObj = new Date(`${currentDateKey}T12:00:00`);
                          const weekday = Number.isNaN(dateObj.getTime())
                            ? ''
                            : dateObj
                                .toLocaleDateString('es-CO', { weekday: 'long' })
                                .replace(/^\w/, (c) => c.toUpperCase());
                          const niceDate = Number.isNaN(dateObj.getTime())
                            ? currentDateKey
                            : dateObj.toLocaleDateString('es-CO', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              });
                          const holidayName = lookupHolidayName(currentDateKey);

                          return (
                            <div
                              key={item.index}
                              className={`flex flex-col gap-1.5 rounded-xl border p-2.5 transition ${
                                holidayName
                                  ? 'border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200'
                                  : isManuallyEdited
                                    ? 'border-[#D1789F] bg-[#FDF5F9] text-[#141213] dark:border-[#ECCCD9]/60 dark:bg-[#261D22] dark:text-[#F5EEF1]'
                                    : 'border-[#E4BDD0]/90 bg-white text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-[#F5EEF1]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="inline-flex items-center gap-1 text-[11px] font-black">
                                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#141213] text-[10px] font-black text-[#ECCCD9] dark:bg-[#ECCCD9] dark:text-[#141213]">
                                    {item.index + 1}
                                  </span>
                                  <span>{weekday}</span>
                                </span>
                                <div className="flex items-center gap-1">
                                  {isManuallyEdited && (
                                    <span className="rounded-full bg-[#ECCCD9] px-1.5 py-0.5 text-[9px] font-black text-[#141213]">
                                      Movida
                                    </span>
                                  )}
                                  {holidayName && (
                                    <span className="rounded-full bg-amber-200/90 px-1.5 py-0.5 text-[9px] font-black text-amber-950 dark:bg-amber-800/70 dark:text-amber-100">
                                      Festivo
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="text-[11px] font-semibold text-neutral-600 dark:text-[#C4B5BC]">
                                {niceDate}
                                {holidayName ? ` • ${holidayName}` : ''}
                              </div>

                              <input
                                type="date"
                                value={currentDateKey}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  if (!nextVal) return;
                                  setEditedSessionDates((prev) => ({
                                    ...prev,
                                    [item.index]: nextVal,
                                  }));
                                }}
                                aria-label={`Cambiar fecha sesión ${item.index + 1}`}
                                className="h-7 w-full rounded-lg border border-neutral-300/90 bg-neutral-50 px-2 text-[11px] font-bold text-[#141213] outline-none focus:border-[#141213] dark:border-[#3A3035] dark:bg-[#201B1E] dark:text-white dark:focus:border-[#ECCCD9]"
                              />
                            </div>
                          );
                        })}
                      </div>

                      {generatedSchedulePreview.skippedHolidays.length > 0 && (
                        <div className="flex items-start gap-2 rounded-xl border border-amber-300/90 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-200">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>
                            <strong>Festivos de Colombia omitidos automáticamente:</strong>{' '}
                            {generatedSchedulePreview.skippedHolidays
                              .map((h) => `${h.label} (${h.name})`)
                              .join(' • ')}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 4. Inscribir Alumnas (Individual o Por Grupo de Programa) */}
          <div className="rounded-2xl border border-neutral-200 bg-[#FAF8F9] p-4 space-y-3 dark:border-[#332B2F] dark:bg-[#201B1E]">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <Label className="text-xs font-extrabold uppercase tracking-wider text-[#141213] dark:text-[#ECCCD9]">
                  4. Inscribir Alumnas ({selectedStudents.length} de {maxStudents} cupos)
                </Label>
                <p className="text-[11px] text-neutral-500 dark:text-[#B8A8B0]">
                  La asistencia se validará individualmente por huella en el salón.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSelectProgramGroup(courseName)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#141213]/20 bg-[#ECCCD9] px-3 py-1.5 text-xs font-extrabold text-[#141213] transition hover:bg-[#e4bdd0]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Inscribir Grupo del Programa
                </button>
                <button
                  type="button"
                  onClick={handleSelectAllEnabled}
                  className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-bold text-[#141213] transition hover:bg-[#FAF0F5] dark:border-[#3A3035] dark:bg-[#161315] dark:text-[#ECCCD9]"
                >
                  Seleccionar Todas
                </button>
                {selectedStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudents([]);
                      setStudentNotice(null);
                    }}
                    className="rounded-xl border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-bold text-neutral-600 hover:bg-neutral-100 dark:border-[#3A3035] dark:bg-[#161315] dark:text-[#C4B5BC]"
                  >
                    Limpiar ({selectedStudents.length})
                  </button>
                )}
              </div>
            </div>

            {studentNotice && (
              <div className="rounded-xl border border-[#E4BDD0] bg-[#FAF0F5] px-3 py-2 text-xs font-semibold text-[#141213] dark:border-[#3A3035] dark:bg-[#1A1618] dark:text-[#ECCCD9]">
                {studentNotice}
              </div>
            )}

            {/* Filtro e Inscripción rápida por Grupo de Programa */}
            {studentGroupsByProgram.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-[#E4BDD0]/70 bg-white/80 p-2.5 dark:border-[#3A3035] dark:bg-[#161315]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-[#141213] dark:text-[#ECCCD9]">
                    Filtrar o inscribir por grupo de programa:
                  </span>
                  {studentProgramFilter !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => handleSelectProgramGroup(studentProgramFilter)}
                      className="rounded-lg bg-[#141213] px-2.5 py-1 text-[10px] font-extrabold text-[#ECCCD9] hover:opacity-90 dark:bg-[#ECCCD9] dark:text-[#141213]"
                    >
                      + Inscribir todo el grupo "{studentProgramFilter}"
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStudentProgramFilter('ALL')}
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition ${
                      studentProgramFilter === 'ALL'
                        ? 'border-[#141213] bg-[#141213] text-[#ECCCD9] dark:border-[#ECCCD9] dark:bg-[#ECCCD9] dark:text-[#141213]'
                        : 'border-neutral-300 bg-white text-neutral-700 hover:bg-[#FAF0F5] dark:border-[#3A3035] dark:bg-[#201B1E] dark:text-[#C4B5BC]'
                    }`}
                  >
                    Todas ({students.length})
                  </button>
                  {studentGroupsByProgram.map((grp) => {
                    const isFiltered =
                      studentProgramFilter.toLowerCase() === grp.name.toLowerCase();
                    const matchesCourse =
                      courseName.trim().toLowerCase() === grp.name.toLowerCase();
                    return (
                      <button
                        key={grp.name}
                        type="button"
                        onClick={() => {
                          setStudentProgramFilter(grp.name);
                          handleSelectProgramGroup(grp.name);
                        }}
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition ${
                          isFiltered
                            ? 'border-[#141213] bg-[#ECCCD9] text-[#141213]'
                            : matchesCourse
                              ? 'border-[#D1789F] bg-[#FAF0F5] text-[#141213] dark:border-[#ECCCD9]/60 dark:bg-[#261D22] dark:text-[#ECCCD9]'
                              : 'border-neutral-300 bg-white text-neutral-700 hover:bg-[#FAF0F5] dark:border-[#3A3035] dark:bg-[#201B1E] dark:text-[#C4B5BC]'
                        }`}
                      >
                        {grp.name} ({grp.total})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
              <Input
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Buscar alumna por nombre, documento o programa..."
                className="h-9 pl-9 text-xs border-neutral-300 bg-white text-[#141213] dark:border-[#3A3035] dark:bg-[#161315] dark:text-white"
              />
            </div>

            <div className="max-h-52 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-2.5 dark:border-[#3A3035] dark:bg-[#161315]">
              {filteredStudents.length === 0 ? (
                <div className="py-4 text-center text-xs text-neutral-500">
                  No hay alumnas que coincidan con la búsqueda.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {filteredStudents.map((st) => {
                    const isSelected = selectedStudents.includes(st.id);
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleToggleStudent(st.id)}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                          isSelected
                            ? 'border-[#141213] bg-[#141213] text-white shadow-2xs dark:border-[#ECCCD9] dark:bg-[#ECCCD9] dark:!text-[#141213]'
                            : st.isBlocked
                              ? 'border-red-300 bg-red-50/70 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
                              : 'border-neutral-200 bg-[#FAF7F9] text-[#141213] hover:border-[#D9AFC2] hover:bg-[#FAF0F5] dark:border-[#332B2F] dark:bg-[#201B1E] dark:text-[#E5D8DF]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold">
                            {st.fullName}
                          </div>
                          <div
                            className={`truncate text-[10px] ${
                              isSelected
                                ? 'text-[#ECCCD9] dark:!text-[#141213]/80'
                                : 'text-neutral-500 dark:text-[#B8A8B0]'
                            }`}
                          >
                            CC {st.documentId} • {st.programName}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isSelected
                              ? 'bg-[#ECCCD9] text-[#141213] dark:bg-[#141213] dark:!text-[#ECCCD9]'
                              : st.isBlocked
                                ? 'bg-red-200 text-red-900 dark:bg-red-900 dark:text-red-100'
                                : 'bg-white text-neutral-600 border border-neutral-200 dark:bg-[#161315] dark:text-neutral-300 dark:border-[#3A3035]'
                          }`}
                        >
                          {isSelected
                            ? '✓ Inscrita'
                            : st.isBlocked
                              ? 'Bloqueada'
                              : '+ Inscribir'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-neutral-200 pt-3.5 dark:border-[#332B2F]">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="dark:border-[#3A3035] dark:bg-[#221D20] dark:text-neutral-200"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="pink"
              disabled={isSubmitting}
              className="bg-[#ECCCD9] px-5 font-extrabold text-[#141213] hover:bg-[#E4BDD0]"
            >
              {isSubmitting
                ? 'Validando Horario...'
                : !enableRepeat
                  ? 'Publicar Clase en Salón'
                  : `Publicar ${customRepeatCount} Sesiones en Salón`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
