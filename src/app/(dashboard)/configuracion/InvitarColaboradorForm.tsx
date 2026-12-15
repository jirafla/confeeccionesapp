"use client";

import { useState } from "react";
import { crearInvitacionAction, revocarInvitacionAction } from "./actions";
import { ROLES_INFO, RolUsuario, getRoleInfo } from "@/lib/permissions";
import { toast } from "sonner";
import {
  UserPlus,
  MailPlus,
  Copy,
  Check,
  Trash2,
  Share2,
  Link2,
  X,
  Clock,
} from "lucide-react";
import ModalPortal from "@/components/ModalPortal";

export type InvitacionItem = {
  id: string;
  token: string;
  email: string;
  nombre: string | null;
  rol: string;
  expiresAt: Date;
};

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all";

function buildShareUrl(tokenOrUrl: string, isFullUrl = false): string {
  if (isFullUrl) return tokenOrUrl;
  return `${window.location.origin}/invitacion/${tokenOrUrl}`;
}

export function InvitarColaboradorModal({
  empresaNombre,
}: {
  empresaNombre: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [rolSeleccionado, setRolSeleccionado] = useState<RolUsuario>("OPERADOR");
  const [isPending, setIsPending] = useState(false);
  const [invitacionCreada, setInvitacionCreada] = useState<{
    url: string;
    nombre: string;
    rol: RolUsuario;
    emailSent: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const cerrarModal = () => {
    if (isPending) return;
    setIsOpen(false);
    setInvitacionCreada(null);
    setRolSeleccionado("OPERADOR");
    setCopied(false);
  };

  const copiarEnlace = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Enlace de invitación copiado al portapapeles");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("No se pudo copiar el enlace");
    }
  };

  const compartirWhatsApp = (url: string, nombre: string, rol: RolUsuario) => {
    const roleLabel = getRoleInfo(rol).label;
    const texto = `Hola${nombre ? ` ${nombre}` : ""}, te invito a unirte al equipo de *${empresaNombre}* con el rol de *${roleLabel}*. Ingresa a este enlace para crear tu contraseña: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full sm:w-auto min-h-[40px] bg-blue-600 text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold hover:bg-blue-700 inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer shrink-0"
      >
        <UserPlus className="w-4 h-4" />
        <span>Invitar colaborador</span>
      </button>

      {isOpen && (
        <ModalPortal onClose={cerrarModal}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={cerrarModal}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-lg max-h-[90vh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 bg-white flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base sm:text-lg text-slate-900">
                      Invitar colaborador
                    </h3>
                    <p className="text-xs text-slate-500">
                      Genera un acceso para que cree su contraseña
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cerrarModal}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {invitacionCreada ? (
                <div className="p-5 sm:p-6 space-y-5">
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200/80 space-y-3">
                    <div className="flex items-center gap-2 text-emerald-800">
                      <Link2 className="w-4 h-4 shrink-0" />
                      <p className="text-sm font-bold">
                        {invitacionCreada.emailSent
                          ? "Invitación creada y enviada por correo"
                          : "Enlace de invitación listo para compartir"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-emerald-200">
                      <code className="text-xs text-slate-700 flex-1 truncate select-all">
                        {invitacionCreada.url}
                      </code>
                      <button
                        type="button"
                        onClick={() => copiarEnlace(invitacionCreada.url)}
                        className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        {copied ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copied ? "Copiado" : "Copiar enlace"}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      compartirWhatsApp(
                        invitacionCreada.url,
                        invitacionCreada.nombre,
                        invitacionCreada.rol
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80 font-semibold text-sm py-2.5 px-4 rounded-xl transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    Compartir por WhatsApp
                  </button>

                  <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setInvitacionCreada(null);
                        setCopied(false);
                      }}
                      className="flex-1 bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      Invitar a otro
                    </button>
                    <button
                      type="button"
                      onClick={cerrarModal}
                      className="flex-1 bg-blue-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm cursor-pointer"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  action={async (formData) => {
                    setIsPending(true);
                    const nombre = ((formData.get("nombre") as string) || "").trim();
                    formData.set("rol", rolSeleccionado);
                    const res = await crearInvitacionAction(formData);
                    setIsPending(false);

                    if (res?.error) {
                      toast.error(res.error);
                    } else if (res?.success && res.inviteUrl) {
                      setInvitacionCreada({
                        url: res.inviteUrl,
                        nombre,
                        rol: rolSeleccionado,
                        emailSent: Boolean(res.emailSent),
                      });
                      if (res.emailSent) {
                        toast.success("Invitación creada y enviada por correo electrónico.");
                      } else {
                        toast.success("Invitación generada.");
                      }
                    }
                  }}
                  className="p-5 sm:p-6 space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Nombre (opcional)
                      </label>
                      <input
                        type="text"
                        name="nombre"
                        placeholder="Ej. Laura Gómez"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        Correo electrónico <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="email"
                        name="email"
                        required
                        placeholder="colaborador@correo.com"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Asignar rol
                    </label>
                    <div className="space-y-2">
                      {(["OPERADOR", "SUPERVISOR", "ADMIN"] as RolUsuario[]).map((rolKey) => {
                        const info = ROLES_INFO[rolKey];
                        const active = rolSeleccionado === rolKey;
                        return (
                          <label
                            key={rolKey}
                            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                              active
                                ? "border-blue-500 bg-blue-50/50 ring-1 ring-blue-500/20"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="radio"
                              name="rolRadio"
                              value={rolKey}
                              checked={active}
                              onChange={() => setRolSeleccionado(rolKey)}
                              className="mt-1 text-blue-600 focus:ring-blue-500"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold text-slate-900">{info.label}</p>
                              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                                {info.description}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={cerrarModal}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="w-full sm:w-auto bg-blue-600 text-white font-semibold text-sm py-2.5 px-5 rounded-xl hover:bg-blue-700 transition-colors shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      <MailPlus className="w-4 h-4" />
                      {isPending ? "Generando..." : "Crear invitación"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}

export function InvitacionesPendientesList({
  invitacionesPendientes,
  empresaNombre,
}: {
  invitacionesPendientes: InvitacionItem[];
  empresaNombre: string;
}) {
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  if (invitacionesPendientes.length === 0) {
    return null;
  }

  const copiarLink = async (token: string) => {
    const url = buildShareUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      toast.success("Enlace de invitación copiado al portapapeles");
      setTimeout(() => setCopiedToken(null), 2000);
    } catch {
      toast.error("No se pudo copiar el enlace");
    }
  };

  const compartirWhatsApp = (inv: InvitacionItem) => {
    const url = buildShareUrl(inv.token);
    const roleLabel = getRoleInfo(inv.rol).label;
    const texto = `Hola${inv.nombre ? ` ${inv.nombre}` : ""}, te invito a unirte al equipo de *${empresaNombre}* con el rol de *${roleLabel}*. Ingresa a este enlace para crear tu contraseña: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank");
  };

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">
              Invitaciones pendientes ({invitacionesPendientes.length})
            </h3>
            <p className="text-xs text-slate-500 truncate">
              Enlaces activos esperando aceptación
            </p>
          </div>
        </div>
      </div>

      <ul className="divide-y divide-slate-100">
        {invitacionesPendientes.map((inv) => {
          const roleInfo = getRoleInfo(inv.rol);
          return (
            <li
              key={inv.id}
              className="px-5 py-3.5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {inv.nombre ? `${inv.nombre} (${inv.email})` : inv.email}
                  </p>
                  <span className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${roleInfo.badge}`}>
                    {roleInfo.label}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Expira el {new Date(inv.expiresAt).toLocaleDateString("es-CO")}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => copiarLink(inv.token)}
                  title="Copiar link de invitación"
                  className="px-2.5 py-1.5 bg-white border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-blue-600 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {copiedToken === inv.token ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copiar link
                </button>
                <button
                  type="button"
                  onClick={() => compartirWhatsApp(inv)}
                  title="Compartir por WhatsApp"
                  className="px-2.5 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  disabled={revokingId === inv.id}
                  onClick={async () => {
                    setRevokingId(inv.id);
                    const res = await revocarInvitacionAction(inv.id);
                    setRevokingId(null);
                    if (res?.error) toast.error(res.error);
                    else toast.success("Invitación cancelada");
                  }}
                  title="Cancelar invitación"
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
