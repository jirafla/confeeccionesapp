"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Crown,
  Infinity as InfinityIcon,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import DatePickerField from "@/components/DatePickerField";
import {
  actualizarPlanComercioAction,
  cambiarEstadoCuentaComercioAction,
} from "@/app/actions/backofficeActions";
import { PlanCiclo, PlanTipo } from "@/lib/planes";

export interface BackofficeCambioLog {
  id: string;
  planAnterior: string;
  planNuevo: string;
  planCiclo: string | null;
  estadoNuevo: string;
  venceEnIso: string | null;
  actorEmail: string;
  nota: string | null;
  createdAtIso: string;
}

export interface BackofficeComercioItem {
  id: string;
  nombre: string;
  nit: string | null;
  createdAtIso: string;
  adminEmail: string | null;
  adminNombre: string | null;
  planRegistrado: PlanTipo;
  planEfectivo: PlanTipo;
  planCiclo: PlanCiclo | null;
  estadoCuenta: "ACTIVA" | "SUSPENDIDA";
  estaVencido: boolean;
  venceEnIso: string | null;
  diasRestantes: number | null;
  notaBackoffice: string | null;
  uso: {
    ordenesMes: number;
    ordenesTotal: number;
    referencias: number;
    talleres: number;
    clientes: number;
    usuarios: number;
  };
  cambiosPlan: BackofficeCambioLog[];
}

type ModoSeleccion = "MENSUAL" | "ANUAL" | "INDEFINIDO" | "FREE";

function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function sumarDiasYmd(base: Date, dias: number): string {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + dias);
  return toLocalYmd(copy);
}

export default function GestionarPlanModal({
  comercio,
}: {
  comercio: BackofficeComercioItem;
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const initialModo = (): ModoSeleccion => {
    if (comercio.planRegistrado !== "PREMIUM") return "FREE";
    if (comercio.planCiclo === "MENSUAL") return "MENSUAL";
    if (comercio.planCiclo === "ANUAL") return "ANUAL";
    return "INDEFINIDO";
  };

  const [modo, setModo] = useState<ModoSeleccion>(initialModo);
  const [venceEnYmd, setVenceEnYmd] = useState<string>(() =>
    comercio.venceEnIso ? toLocalYmd(new Date(comercio.venceEnIso)) : ""
  );
  const [nota, setNota] = useState<string>(comercio.notaBackoffice || "");
  const [confirmSuspend, setConfirmSuspend] = useState(false);

  const abrirModal = () => {
    const m = initialModo();
    setModo(m);
    if (m === "MENSUAL" || m === "ANUAL") {
      setVenceEnYmd(
        comercio.venceEnIso
          ? toLocalYmd(new Date(comercio.venceEnIso))
          : sumarDiasYmd(new Date(), m === "ANUAL" ? 365 : 30)
      );
    } else {
      setVenceEnYmd("");
    }
    setNota(comercio.notaBackoffice || "");
    setConfirmSuspend(false);
    setIsOpen(true);
  };

  const cerrarModal = () => {
    if (isPending) return;
    setIsOpen(false);
    setConfirmSuspend(false);
  };

  const elegirModo = (nuevoModo: ModoSeleccion) => {
    setModo(nuevoModo);
    const baseExtensionDate =
      comercio.venceEnIso &&
      new Date(comercio.venceEnIso).getTime() > Date.now()
        ? new Date(comercio.venceEnIso)
        : new Date();

    if (nuevoModo === "MENSUAL") {
      setVenceEnYmd(sumarDiasYmd(baseExtensionDate, 30));
    } else if (nuevoModo === "ANUAL") {
      setVenceEnYmd(sumarDiasYmd(baseExtensionDate, 365));
    } else {
      setVenceEnYmd("");
    }
  };

  const handleGuardarPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsPending(true);

    const payload =
      modo === "FREE"
        ? {
            empresaId: comercio.id,
            plan: "FREE" as const,
            planCiclo: null,
            venceEnYmd: null,
            nota: nota.trim() || null,
          }
        : {
            empresaId: comercio.id,
            plan: "PREMIUM" as const,
            planCiclo: modo as PlanCiclo,
            venceEnYmd: modo === "INDEFINIDO" ? null : venceEnYmd,
            nota: nota.trim() || null,
          };

    const res = await actualizarPlanComercioAction(payload);
    setIsPending(false);

    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success(
        modo === "FREE"
          ? `${comercio.nombre} actualizado a Plan Free`
          : `${comercio.nombre} activado en Plan Premium`
      );
      setIsOpen(false);
      router.refresh();
    }
  };

  const handleToggleEstado = async () => {
    const nuevoEstado =
      comercio.estadoCuenta === "SUSPENDIDA" ? "ACTIVA" : "SUSPENDIDA";
    setIsPending(true);
    const res = await cambiarEstadoCuentaComercioAction(
      comercio.id,
      nuevoEstado,
      nota.trim() || null
    );
    setIsPending(false);

    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success(
        nuevoEstado === "SUSPENDIDA"
          ? `Cuenta ${comercio.nombre} suspendida`
          : `Cuenta ${comercio.nombre} reactivada`
      );
      setIsOpen(false);
      setConfirmSuspend(false);
      router.refresh();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>Gestionar plan</span>
      </button>

      {isOpen && (
        <ModalPortal onClose={cerrarModal}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={cerrarModal}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-lg max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* HEADER */}
              <div className="sticky top-0 z-10 bg-white flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div className="min-w-0">
                  <h3 className="font-black text-base sm:text-lg text-slate-900 truncate">
                    {comercio.nombre}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {comercio.adminEmail || comercio.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={cerrarModal}
                  aria-label="Cerrar"
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <form onSubmit={handleGuardarPlan} className="space-y-5">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                      Seleccionar Plan y Vigencia
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => elegirModo("MENSUAL")}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          modo === "MENSUAL"
                            ? "border-blue-600 bg-blue-50/80 ring-2 ring-blue-500/20"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-xs font-black text-slate-900">
                            Premium Mensual
                          </span>
                          <CalendarClock
                            className={`w-4 h-4 ${
                              modo === "MENSUAL" ? "text-blue-600" : "text-slate-400"
                            }`}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500">+30 días acceso total</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => elegirModo("ANUAL")}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          modo === "ANUAL"
                            ? "border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-500/20"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-xs font-black text-slate-900">
                            Premium Anual
                          </span>
                          <Sparkles
                            className={`w-4 h-4 ${
                              modo === "ANUAL" ? "text-indigo-600" : "text-slate-400"
                            }`}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500">+365 días acceso total</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => elegirModo("INDEFINIDO")}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          modo === "INDEFINIDO"
                            ? "border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-500/20"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-xs font-black text-slate-900">
                            Sin vencimiento
                          </span>
                          <InfinityIcon
                            className={`w-4 h-4 ${
                              modo === "INDEFINIDO"
                                ? "text-emerald-600"
                                : "text-slate-400"
                            }`}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500">Premium indefinido</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => elegirModo("FREE")}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          modo === "FREE"
                            ? "border-slate-700 bg-slate-100 ring-2 ring-slate-400/30"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-xs font-black text-slate-900">
                            Plan Free
                          </span>
                          <Crown
                            className={`w-4 h-4 ${
                              modo === "FREE" ? "text-slate-700" : "text-slate-400"
                            }`}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500">Límites de prueba</p>
                      </button>
                    </div>
                  </div>

                  {(modo === "MENSUAL" || modo === "ANUAL") && (
                    <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
                      <DatePickerField
                        name="venceEnYmd"
                        label="Fecha de vencimiento"
                        value={venceEnYmd}
                        onChange={setVenceEnYmd}
                        required
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setVenceEnYmd(sumarDiasYmd(new Date(), 30))}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          +30 días desde hoy
                        </button>
                        <button
                          type="button"
                          onClick={() => setVenceEnYmd(sumarDiasYmd(new Date(), 365))}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          +1 año desde hoy
                        </button>
                      </div>
                    </div>
                  )}

                  {modo === "FREE" && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      Pasar a Plan Free mantiene intactos todos los registros históricos del
                      comercio, pero restringe nuevas creaciones sobre los topes gratuitos y
                      bloquea el módulo de Finanzas.
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor={`nota-${comercio.id}`}
                      className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                    >
                      Nota interna (opcional)
                    </label>
                    <input
                      id={`nota-${comercio.id}`}
                      type="text"
                      value={nota}
                      onChange={(e) => setNota(e.target.value)}
                      placeholder="Ej. Pago Nequi Plan Anual · Soporte"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2 border-t border-slate-100">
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
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isPending ? "Guardando..." : "Guardar Plan"}</span>
                    </button>
                  </div>
                </form>

                {/* ZONA DE SUSPENSIÓN / REACTIVACIÓN */}
                <div className="pt-4 border-t border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-slate-500" />
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Control de Acceso
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        comercio.estadoCuenta === "SUSPENDIDA"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {comercio.estadoCuenta === "SUSPENDIDA" ? "Suspendida" : "Activa"}
                    </span>
                  </div>

                  {comercio.estadoCuenta === "SUSPENDIDA" ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleToggleEstado}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs sm:text-sm px-4 py-2 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Reactivar acceso del comercio</span>
                    </button>
                  ) : confirmSuspend ? (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2.5">
                      <p className="text-xs font-semibold text-rose-900">
                        ¿Confirmas suspender temporalmente a <strong>{comercio.nombre}</strong>?
                        Sus usuarios no podrán ingresar hasta reactivarla.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmSuspend(false)}
                          className="flex-1 py-2 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          No, cancelar
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={handleToggleEstado}
                          className="flex-1 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {isPending ? "Suspendiendo..." : "Sí, suspender"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmSuspend(true)}
                      className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 bg-rose-50/80 hover:bg-rose-100 text-rose-700 border border-rose-200/80 font-semibold text-xs px-4 py-2 rounded-xl transition-colors cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Suspender cuenta temporalmente</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
