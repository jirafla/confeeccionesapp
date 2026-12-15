"use client";

import { useRef, useState } from "react";
import { cambiarMiPasswordAction } from "./actions";
import { toast } from "sonner";
import { Lock, Eye, EyeOff } from "lucide-react";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white pl-10 pr-11 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all";

function PasswordField({
  label,
  name,
  autoComplete,
  placeholder,
  minLength,
}: {
  label: string;
  name: string;
  autoComplete: string;
  placeholder: string;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        {label} <span className="text-rose-500">*</span>
      </label>
      <div className="relative">
        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type={visible ? "text" : "password"}
          name={name}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className={inputCls}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 w-10 h-10 flex items-center justify-center rounded-lg cursor-pointer"
          aria-label={visible ? "Ocultar contraseña" : "Ver contraseña"}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

export default function CambiarPasswordForm() {
  const [isPending, setIsPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={formRef}
      action={async (formData) => {
        setIsPending(true);
        const res = await cambiarMiPasswordAction(formData);
        setIsPending(false);
        if (res?.error) {
          toast.error(res.error);
        } else if (res?.success) {
          toast.success("Tu contraseña ha sido actualizada correctamente.");
          formRef.current?.reset();
        }
      }}
      className="space-y-4"
    >
      <PasswordField
        label="Contraseña actual"
        name="currentPassword"
        autoComplete="current-password"
        placeholder="••••••••"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <PasswordField
          label="Nueva contraseña"
          name="newPassword"
          minLength={6}
          autoComplete="new-password"
          placeholder="Mínimo 6 caracteres"
        />
        <PasswordField
          label="Confirmar nueva contraseña"
          name="confirmPassword"
          minLength={6}
          autoComplete="new-password"
          placeholder="Repite la nueva contraseña"
        />
      </div>

      <div className="pt-4 border-t border-slate-100 flex justify-end">
        <button
          type="submit"
          disabled={isPending}
          className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Actualizando..." : "Actualizar contraseña"}
        </button>
      </div>
    </form>
  );
}
