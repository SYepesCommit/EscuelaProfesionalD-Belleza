'use client';

import React, { useState } from 'react';
import {
  UserPlus,
  CheckCircle2,
  X,
  CreditCard,
  User,
  Phone,
  Mail,
  GraduationCap,
  DollarSign,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProgramPickerField } from './ProgramPickerField';

interface CreateStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    documentId: string;
    fullName: string;
    phone: string;
    email?: string;
    programName: string;
    pendingBalanceCop: number;
    pendingBalanceReason?: string;
  }) => Promise<void>;
}

export function CreateStudentModal({
  isOpen,
  onClose,
  onSubmit,
}: CreateStudentModalProps) {
  const [documentId, setDocumentId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [programName, setProgramName] = useState('Cosmetología Integral');
  const [pendingBalanceCop, setPendingBalanceCop] = useState(0);
  const [pendingBalanceReason, setPendingBalanceReason] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setErrorMessage(null);

    if (!programName.trim()) {
      setErrorMessage('Por favor ingrese o seleccione un programa académico');
      setIsBusy(false);
      return;
    }

    try {
      await onSubmit({
        documentId: documentId.trim(),
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        programName: programName.trim(),
        pendingBalanceCop: Number(pendingBalanceCop) || 0,
        pendingBalanceReason: pendingBalanceReason.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al registrar estudiante'
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 sm:p-6 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-xl rounded-3xl border border-[#ECCCD9] dark:border-white/10 bg-white dark:bg-[#1E1D1D] shadow-2xl overflow-hidden">
        {/* Header Elegante */}
        <div className="relative border-b border-neutral-100 dark:border-white/5 bg-gradient-to-r from-[#F9EFF3] via-[#FAF1F5] to-white dark:from-[#252324] dark:to-[#1E1D1D] px-7 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#232222] dark:bg-[#ECCCD9] text-[#ECCCD9] dark:text-[#141213] shadow-sm">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-serif text-xl font-bold text-[#1A1A1A] dark:text-neutral-100">
                  Matricular Nueva Alumna
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Registro de datos académicos y personales en EPB
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#141213] text-neutral-400 hover:text-black dark:hover:text-white transition"
              title="Cerrar ventana"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Formulario Estilizado */}
        <form onSubmit={handleSubmit} className="p-7 space-y-5">
          {errorMessage && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-800 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300">
              {errorMessage}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Documento */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-neutral-400" />
                <span>Documento de Identidad (C.C. / T.I.)</span>
              </label>
              <input
                required
                placeholder="Ej: 1098765432"
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-[#141213] px-3.5 py-2.5 text-xs text-[#1A1A1A] dark:text-neutral-100 outline-none transition focus:border-[#232222] dark:focus:border-[#ECCCD9] focus:bg-white dark:focus:bg-[#1A1919] focus:ring-1 focus:ring-[#232222]"
              />
            </div>

            {/* Nombre Completo */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-neutral-400" />
                <span>Nombre Completo</span>
              </label>
              <input
                required
                placeholder="Ej: Valentina Morales"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-[#141213] px-3.5 py-2.5 text-xs text-[#1A1A1A] dark:text-neutral-100 outline-none transition focus:border-[#232222] dark:focus:border-[#ECCCD9] focus:bg-white dark:focus:bg-[#1A1919] focus:ring-1 focus:ring-[#232222]"
              />
            </div>

            {/* Teléfono */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-neutral-400" />
                <span>Teléfono Móvil</span>
              </label>
              <input
                required
                placeholder="Ej: 3001234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-[#141213] px-3.5 py-2.5 text-xs text-[#1A1A1A] dark:text-neutral-100 outline-none transition focus:border-[#232222] dark:focus:border-[#ECCCD9] focus:bg-white dark:focus:bg-[#1A1919] focus:ring-1 focus:ring-[#232222]"
              />
            </div>

            {/* Correo Electrónico */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-neutral-400" />
                <span>Correo Electrónico (Opcional)</span>
              </label>
              <input
                type="email"
                placeholder="alumna@epb.edu.co"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-[#141213] px-3.5 py-2.5 text-xs text-[#1A1A1A] dark:text-neutral-100 outline-none transition focus:border-[#232222] dark:focus:border-[#ECCCD9] focus:bg-white dark:focus:bg-[#1A1919] focus:ring-1 focus:ring-[#232222]"
              />
            </div>
          </div>

          {/* Programa Académico (Con botones para guardar y eliminar programas) */}
          <ProgramPickerField value={programName} onChange={setProgramName} />

          {/* Saldo Académico Inicial */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5 text-neutral-400" />
                <span>Saldo Académico Inicial (COP)</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-xs font-bold text-neutral-400">
                  $ COP
                </span>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  placeholder="0"
                  value={pendingBalanceCop || ''}
                  onChange={(e) => setPendingBalanceCop(Number(e.target.value))}
                  className="w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-[#141213] pl-14 pr-3.5 py-2.5 text-xs font-bold text-[#1A1A1A] dark:text-neutral-100 outline-none transition focus:border-[#232222] dark:focus:border-[#ECCCD9] focus:bg-white dark:focus:bg-[#1A1919]"
                />
              </div>
            </div>

            {/* Motivo de la deuda inicial si es mayor a 0 */}
            {pendingBalanceCop > 0 && (
              <div className="space-y-1.5 animate-in fade-in duration-150">
                <label className="text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center justify-between">
                  <span>Motivo o Concepto de la Deuda</span>
                  <span className="text-[10px] text-neutral-400">Aparecerá en la alerta de bloqueo</span>
                </label>
                <input
                  type="text"
                  value={pendingBalanceReason}
                  onChange={(e) => setPendingBalanceReason(e.target.value)}
                  placeholder="Ej: Saldo pendiente matrícula cuota 1"
                  className="w-full rounded-xl border border-amber-300 dark:border-amber-800/40 bg-amber-50/40 dark:bg-amber-950/20 px-3.5 py-2 text-xs text-amber-950 dark:text-amber-100 outline-none transition focus:border-amber-500 focus:bg-white dark:focus:bg-[#1A1919]"
                />
              </div>
            )}

            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Dejar en 0 si la estudiante ingresa al día sin deudas.
            </p>
          </div>

          {/* Footer de Acciones */}
          <div className="mt-7 flex items-center justify-end gap-3 border-t border-neutral-100 dark:border-white/5 pt-5">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={onClose}
              className="rounded-xl px-5 py-2 text-xs font-semibold"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="pink"
              disabled={isBusy}
              className="rounded-xl px-5 py-2 text-xs font-bold gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Matricular Alumna</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
