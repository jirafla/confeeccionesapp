"use client";

import { useState } from "react";
import {
  cambiarRolUsuarioAction,
  eliminarUsuarioEquipoAction,
  enviarResetPasswordUsuarioAction,
} from "./actions";
import { getRoleInfo, RolUsuario } from "@/lib/permissions";
import { toast } from "sonner";
import { Trash2, KeyRound, Mail, X, AlertTriangle } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";

type UsuarioItem = {
  id: string;
  email: string;
  nombre: string | null;
  rol: string;
};

export default function EquipoList({
  usuarios,
  currentUserId,
  esAdmin,
}: {
  usuarios: UsuarioItem[];
  currentUserId: string;
  esAdmin: boolean;
}) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<UsuarioItem | null>(null);
  const [sendingReset, setSendingReset] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UsuarioItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <ul className="divide-y divide-slate-100">
        {usuarios.map((u) => {
          const isSelf = u.id === currentUserId;
          const roleInfo = getRoleInfo(u.rol);

          return (
            <li
              key={u.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-blue-50/70 border border-blue-100 flex items-center justify-center text-sm font-bold text-blue-700 uppercase shrink-0">
                  {(u.nombre || u.email).charAt(0)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {u.nombre || u.email}
                    </p>
                    {isSelf && (
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-700 ring-1 ring-blue-200 text-[10px] font-bold rounded-full shrink-0">
                        Tú
                      </span>
                    )}
                  </div>
                  {u.nombre && (
                    <p className="text-xs text-slate-500 truncate">{u.email}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 shrink-0">
                {esAdmin && !isSelf ? (
                  <>
                    <button
                      type="button"
                      disabled={loadingId === u.id}
                      onClick={() => setResetTarget(u)}
                      title="Enviar enlace para restablecer contraseña"
                      className="w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    <select
                      disabled={loadingId === u.id}
                      value={u.rol}
                      onChange={async (e) => {
                        const nuevoRol = e.target.value as RolUsuario;
                        setLoadingId(u.id);
                        const res = await cambiarRolUsuarioAction(u.id, nuevoRol);
                        setLoadingId(null);
                        if (res?.error) toast.error(res.error);
                        else toast.success(`Rol actualizado a ${getRoleInfo(nuevoRol).label}`);
                      }}
                      className="min-h-[40px] sm:min-h-0 text-xs font-bold rounded-lg border border-slate-200 bg-white px-3 py-2 sm:py-1.5 text-slate-800 focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="OPERADOR">Operador</option>
                      <option value="SUPERVISOR">Supervisor</option>
                      <option value="ADMIN">Administrador</option>
                    </select>
                    <button
                      type="button"
                      disabled={loadingId === u.id}
                      onClick={() => setDeleteTarget(u)}
                      title="Eliminar del equipo"
                      className="w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full ${roleInfo.badge}`}>
                    {roleInfo.label}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {resetTarget && (
        <ModalPortal onClose={() => !sendingReset && setResetTarget(null)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !sendingReset && setResetTarget(null)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-md p-6 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => setResetTarget(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <h3 className="text-lg font-bold text-slate-900 mb-1.5">
                Restablecer contraseña
              </h3>
              <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                ¿Enviar correo de restablecimiento a{" "}
                <strong className="text-slate-800">{resetTarget.email}</strong>? El usuario recibirá
                un enlace seguro para elegir una nueva contraseña.
              </p>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => setResetTarget(null)}
                  className="flex-1 bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={async () => {
                    setSendingReset(true);
                    const res = await enviarResetPasswordUsuarioAction(resetTarget.id);
                    setSendingReset(false);
                    if (res?.error) {
                      toast.error(res.error);
                    } else {
                      toast.success(`Correo de restablecimiento enviado a ${resetTarget.email}`);
                      setResetTarget(null);
                    }
                  }}
                  className="flex-1 bg-blue-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {sendingReset ? "Enviando..." : "Enviar enlace"}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {deleteTarget && (
        <ModalPortal onClose={() => !deleting && setDeleteTarget(null)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !deleting && setDeleteTarget(null)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-sm p-6 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <h3 className="text-lg font-bold text-slate-900 mb-1.5">
                ¿Eliminar colaborador?
              </h3>
              <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                Estás a punto de retirar del equipo a{" "}
                <strong className="text-slate-800">
                  {deleteTarget.nombre || deleteTarget.email}
                </strong>
                {deleteTarget.nombre ? ` (${deleteTarget.email})` : ""}. Perderá el acceso a la
                empresa de inmediato.
              </p>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={async () => {
                    const target = deleteTarget;
                    setDeleting(true);
                    setLoadingId(target.id);
                    const res = await eliminarUsuarioEquipoAction(target.id);
                    setDeleting(false);
                    setLoadingId(null);
                    if (res?.error) {
                      toast.error(res.error);
                    } else {
                      toast.success("Colaborador eliminado del equipo");
                      setDeleteTarget(null);
                    }
                  }}
                  className="flex-1 bg-rose-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-rose-700 transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {deleting ? "Eliminando..." : "Sí, eliminar"}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
