'use client';

import React, { useEffect, useState } from 'react';
import { GraduationCap, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const PROGRAMS_STORAGE_KEY = 'epb_academic_programs_v1';

export const DEFAULT_PROGRAMS = [
  'Cosmetología Integral',
  'Colorimetría Avanzada',
  'Nail Art Profesional & Acrílicos',
  'Estilismo y Barbería',
  'Micropigmentación & Cejas',
  'Maquillaje Profesional & Social',
  'Lifting, Pestañas Pelo a Pelo & Cejas',
];

export function getStoredProgramsList(): string[] {
  if (typeof window === 'undefined') return DEFAULT_PROGRAMS;
  try {
    const saved = window.localStorage.getItem(PROGRAMS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PROGRAMS;
}

interface ProgramPickerFieldProps {
  value: string;
  onChange: (nextValue: string) => void;
  label?: string;
}

export function ProgramPickerField({
  value,
  onChange,
  label = 'Programa Académico *',
}: ProgramPickerFieldProps) {
  const [programs, setPrograms] = useState<string[]>(DEFAULT_PROGRAMS);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PROGRAMS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPrograms(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistPrograms = (next: string[]) => {
    setPrograms(next);
    try {
      window.localStorage.setItem(PROGRAMS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleSaveProgram = () => {
    const clean = value.trim();
    if (!clean) return;
    if (!programs.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      persistPrograms([...programs, clean]);
    }
  };

  const handleDeleteProgram = (progToRemove: string) => {
    const next = programs.filter((p) => p !== progToRemove);
    persistPrograms(next);
    if (value === progToRemove) {
      onChange(next[0] ?? '');
    }
  };

  const isAlreadySaved = programs.some(
    (p) => p.toLowerCase() === value.trim().toLowerCase()
  );

  return (
    <div className="space-y-2">
      <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <GraduationCap className="h-3.5 w-3.5 text-neutral-400" />
          <span>{label}</span>
        </span>
        <span className="text-[10px] text-neutral-400">
          Escriba, guarde o toque un programa
        </span>
      </label>

      <div className="flex gap-2">
        <input
          type="text"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Escriba un programa o seleccione abajo..."
          className="flex-1 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-[#141213] px-3.5 py-2.5 text-xs font-semibold text-[#1A1A1A] dark:text-neutral-100 outline-none transition focus:border-[#232222] dark:focus:border-[#ECCCD9] focus:bg-white dark:focus:bg-[#1A1919]"
        />
        {value.trim() && !isAlreadySaved && (
          <Button
            type="button"
            variant="outline"
            onClick={handleSaveProgram}
            className="h-10 shrink-0 gap-1 rounded-xl border-[#141213] bg-[#ECCCD9] px-3 text-xs font-extrabold !text-[#141213] hover:bg-[#E4BDD0]"
          >
            <Plus className="h-3.5 w-3.5" />
            Guardar Programa
          </Button>
        )}
      </div>

      {/* Píldoras de Programas Guardados (1 clic para elegir, × para eliminar) */}
      <div className="flex flex-wrap gap-1.5 pt-0.5">
        {programs.map((prog) => {
          const active = value.trim().toLowerCase() === prog.toLowerCase();
          return (
            <div
              key={prog}
              className={`inline-flex items-center gap-1 rounded-full border pl-3 pr-1.5 py-1 text-[11px] font-bold transition ${
                active
                  ? 'border-[#141213] bg-[#ECCCD9] !text-[#141213] shadow-2xs dark:border-[#ECCCD9]'
                  : 'border-neutral-200 bg-[#FAF7F9] text-neutral-700 hover:bg-[#FAF0F5] dark:border-[#3A3035] dark:bg-[#161315] dark:text-[#E5D8DF]'
              }`}
            >
              <button
                type="button"
                onClick={() => onChange(prog)}
                className="leading-none text-left"
              >
                {prog}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteProgram(prog)}
                title={`Eliminar programa "${prog}"`}
                className="ml-0.5 rounded-full p-0.5 text-neutral-500 hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-950/60 dark:hover:text-red-300"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
