"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, KeyRound, Lock, X } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import { cambiarPasswordSuperAdminAction } from "@/app/actions/backofficeActions";

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white pl-10 pr-11 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all";

function PasswordInput({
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
      <label className="block text-xs font-bold text-slate-700 mb-1.5">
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
          aria-label={visible ? "Ocultar contraseña" : "Ver contraseña"}
          className="absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 w-9 h-9 flex items-center justify-center rounded-lg cursor-pointer"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

export default function CambiarPasswordSuperAdminModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const cerrarModal = () => {
    if (isPending) return;
    setIsOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
        title="Cambiar contraseña de Super Admin"
      >
        <KeyRound className="w-3.5 h-3.5 text-slate-500" />
        <span className="hidden sm:inline">Cambiar clave</span>
      </button>

      {isOpen && (
        <ModalPortal onClose={cerrarModal}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={cerrarModal}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-slate-900">
                      Cambiar contraseña
                    </h3>
                    <p className="text-xs text-slate-500">
                      Cuenta Super Admin del Backoffice
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cerrarModal}
                  aria-label="Cerrar"
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                ref={formRef}
                action={async (formData) => {
                  setIsPending(true);
                  const res = await cambiarPasswordSuperAdminAction(formData);
                  setIsPending(false);
                  if (res?.error) {
                    toast.error(res.error);
                  } else if (res?.success) {
                    toast.success("Contraseña actualizada correctamente.");
                    formRef.current?.reset();
                    setIsOpen(false);
                  }
                }}
                className="p-5 sm:p-6 space-y-4"
              >
                <PasswordInput
                  label="Contraseña actual"
                  name="currentPassword"
                  autoComplete="current-password"
                  placeholder="••••••••"
                />
                <PasswordInput
                  label="Nueva contraseña"
                  name="newPassword"
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Mínimo 6 caracteres"
                />
                <PasswordInput
                  label="Confirmar nueva contraseña"
                  name="confirmPassword"
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Repite la nueva contraseña"
                />

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={cerrarModal}
                    disabled={isPending}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isPending ? "Actualizando..." : "Guardar clave"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
