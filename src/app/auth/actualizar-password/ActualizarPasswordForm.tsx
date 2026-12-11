"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import { actualizarPasswordAction } from "./actions";
import { toast } from "sonner";
import { Lock, Eye, EyeOff, AlertCircle, Loader2, Mail } from "lucide-react";

type Status = "checking" | "ready" | "invalid";

export default function ActualizarPasswordForm() {
  const [status, setStatus] = useState<Status>("checking");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    let active = true;

    async function verifyRecoverySession() {
      try {
        const supabase = createClient();
        const hash = window.location.hash;

        if (hash && hash.length > 1) {
          const hashParams = new URLSearchParams(hash.substring(1));
          const hashError = hashParams.get("error") || hashParams.get("error_code");
          if (hashError) {
            if (active) setStatus("invalid");
            return;
          }

          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");

          if (accessToken && refreshToken) {
            const { error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            window.history.replaceState(null, "", window.location.pathname);

            if (sessionError) {
              if (active) setStatus("invalid");
              return;
            }
          }
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (user) {
          setUserEmail(user.email || null);
          setStatus("ready");
        } else {
          setStatus("invalid");
        }
      } catch {
        if (active) setStatus("invalid");
      }
    }

    verifyRecoverySession();
    return () => {
      active = false;
    };
  }, []);

  if (status === "checking") {
    return (
      <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
        <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
        <p className="text-sm font-medium text-slate-600">
          Verificando enlace de recuperación...
        </p>
      </div>
    );
  }

  if (status === "invalid") {
    return (
      <div className="text-center space-y-4 py-2">
        <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900">Enlace expirado o inválido</h2>
          <p className="text-sm text-slate-500">
            Este enlace ya fue utilizado o venció. Solicita un nuevo correo para restablecer tu contraseña.
          </p>
        </div>
        <div className="pt-2 space-y-2">
          <Link
            href="/login?mode=forgot"
            className="block w-full bg-blue-600 text-white font-bold py-2.5 rounded-xl hover:bg-blue-700 transition-colors text-sm"
          >
            Solicitar nuevo enlace
          </Link>
          <Link
            href="/login"
            className="block w-full py-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            Volver a Iniciar Sesión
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
          const res = await actualizarPasswordAction(formData);
          if (res?.error) {
            toast.error(res.error);
            setIsPending(false);
          } else if (res?.success) {
            toast.success("¡Contraseña actualizada correctamente!");
            window.location.href = "/";
          }
        } catch (err: unknown) {
          toast.error(
            err instanceof Error ? err.message : "Error de conexión al actualizar la contraseña."
          );
          setIsPending(false);
        }
      }}
      className="space-y-4"
    >
      {userEmail && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-blue-50/70 border border-blue-100 text-xs text-blue-800 font-medium">
          <Mail className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="truncate">Cuenta: {userEmail}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
          Nueva Contraseña <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type={showPassword ? "text" : "password"}
            name="password"
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="Mínimo 6 caracteres"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
          Confirmar Contraseña <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type={showConfirm ? "text" : "password"}
            name="confirmPassword"
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="Repite tu nueva contraseña"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            aria-label={showConfirm ? "Ocultar contraseña" : "Ver contraseña"}
          >
            {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full bg-blue-600 text-white font-bold py-2.5 rounded-xl hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 mt-2 cursor-pointer"
      >
        {isPending ? "Guardando..." : "Guardar nueva contraseña"}
      </button>
    </form>
  );
}
