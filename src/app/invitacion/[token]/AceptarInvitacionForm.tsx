"use client";

import { useState } from "react";
import Link from "next/link";
import { aceptarInvitacionAction } from "./actions";
import { resendConfirmationEmail } from "@/app/login/actions";
import { toast } from "sonner";
import { ShieldCheck, Lock, User, Mail, MailCheck, RefreshCw } from "lucide-react";

export default function AceptarInvitacionForm({
  token,
  email,
  nombreInicial,
  empresaNombre,
  rolLabel,
  rolBadge,
  rolDescription,
}: {
  token: string;
  email: string;
  nombreInicial: string;
  empresaNombre: string;
  rolLabel: string;
  rolBadge: string;
  rolDescription: string;
}) {
  const [isPending, setIsPending] = useState(false);
  const [confirmEmailSent, setConfirmEmailSent] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);

  if (confirmEmailSent) {
    return (
      <div className="text-center space-y-4 py-2">
        <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
          <MailCheck className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-slate-900">Confirma tu correo electrónico</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tu acceso a <strong>{empresaNombre}</strong> fue configurado. Enviamos un enlace de
            confirmación a <strong className="text-slate-900">{confirmEmailSent}</strong> para
            activar tu cuenta.
          </p>
        </div>
        <div className="space-y-2 pt-2">
          <button
            type="button"
            disabled={isResending}
            onClick={async () => {
              setIsResending(true);
              const r = await resendConfirmationEmail(confirmEmailSent);
              setIsResending(false);
              if (r?.error) toast.error(r.error);
              else toast.success("Correo de confirmación reenviado.");
            }}
            className="w-full inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm py-2.5 px-4 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isResending ? "animate-spin" : ""}`} />
            {isResending ? "Reenviando..." : "Reenviar correo de confirmación"}
          </button>
          <Link
            href="/login"
            className="block w-full bg-blue-600 text-white font-bold py-2.5 rounded-xl hover:bg-blue-700 transition-colors text-sm"
          >
            Ir a Iniciar Sesión
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      action={async (formData) => {
        setIsPending(true);
        try {
          const res = await aceptarInvitacionAction(formData);
          if (res?.error) {
            toast.error(res.error);
            setIsPending(false);
          } else if (res?.success) {
            if (res.needsEmailConfirmation) {
              setConfirmEmailSent(res.email || email);
              setIsPending(false);
            } else {
              toast.success("¡Cuenta activada con éxito! Redirigiendo...");
              window.location.href = "/";
            }
          }
        } catch (err: unknown) {
          toast.error(err instanceof Error ? err.message : "Error al procesar la invitación.");
          setIsPending(false);
        }
      }}
      className="space-y-4"
    >
      <input type="hidden" name="token" value={token} />

      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            Rol Asignado
          </span>
          <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${rolBadge}`}>
            {rolLabel}
          </span>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">{rolDescription}</p>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
          Correo Electrónico
        </label>
        <div className="relative">
          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="email"
            value={email}
            disabled
            autoComplete="email"
            className="w-full rounded-xl border border-slate-200 bg-slate-100 pl-10 pr-4 py-2.5 text-sm text-slate-600 font-medium cursor-not-allowed"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
          Tu Nombre Completo <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            name="nombre"
            required
            autoComplete="name"
            defaultValue={nombreInicial}
            placeholder="Ej. Carlos Ramírez"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
          Crear Contraseña <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            name="password"
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="Mínimo 6 caracteres"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
          Confirmar Contraseña <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            name="confirmPassword"
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="Repite tu contraseña"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 mt-2"
      >
        {isPending ? "Activando tu cuenta..." : `Unirme a ${empresaNombre}`}
      </button>
    </form>
  );
}
