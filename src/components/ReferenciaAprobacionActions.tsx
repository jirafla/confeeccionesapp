"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import ModalPortal from "./ModalPortal";
import { cambiarEstadoAprobacionReferencia } from "@/app/actions/referenciaActions";

export default function ReferenciaAprobacionActions({
  referenciaId,
  codigo,
  estadoActual,
  tieneOrdenes = false,
  variant = "review-card",
}: {
  referenciaId: string;
  codigo: string;
  estadoActual: string;
  tieneOrdenes?: boolean;
  variant?: "review-card" | "history-row" | "detail";
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [motivo, setMotivo] = useState("");

  const cambiar = async (
    nuevoEstado: "POR_APROBACION" | "APROBADA" | "NO_APROBADA",
    motivoTexto?: string
  ) => {
    setIsPending(true);
    const res = await cambiarEstadoAprobacionReferencia(
      referenciaId,
      nuevoEstado,
      motivoTexto
    );
    setIsPending(false);

    if (res?.error) {
      toast.error(res.error);
      return false;
    }

    if (nuevoEstado === "APROBADA") {
      toast.success(`Referencia ${codigo} aprobada por el cliente.`);
    } else if (nuevoEstado === "NO_APROBADA") {
      toast.success(`Referencia ${codigo} movida al historial de no aprobadas.`);
    } else {
      toast.success(`Referencia ${codigo} enviada a Por aprobación.`);
    }
    router.refresh();
    return true;
  };

  const abrirRechazo = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMotivo("");
    setRejectOpen(true);
  };

  const cerrarRechazo = () => {
    if (isPending) return;
    setRejectOpen(false);
  };

  const modalRechazo = rejectOpen ? (
    <ModalPortal onClose={cerrarRechazo}>
      <div
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={cerrarRechazo}
      >
        <div
          className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <XCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-base text-slate-900 truncate">
                  Marcar como no aprobada
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  Referencia {codigo}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={cerrarRechazo}
              aria-label="Cerrar"
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await cambiar("NO_APROBADA", motivo);
              if (ok) {
                setRejectOpen(false);
                setMotivo("");
              }
            }}
            className="p-5 space-y-4"
          >
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              La referencia pasará al <strong>historial de no aprobadas</strong> y no
              podrá usarse en órdenes. Puedes volver a enviarla a aprobación cuando
              quieras.
            </p>

            <div>
              <label
                htmlFor={`motivo-${referenciaId}`}
                className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
              >
                Motivo o comentario del cliente (opcional)
              </label>
              <textarea
                id={`motivo-${referenciaId}`}
                rows={3}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej. Ajustar tela, cambiar escote, precio fuera de presupuesto..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 outline-none resize-none"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={isPending}
                onClick={cerrarRechazo}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="w-full sm:w-auto bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isPending ? "Guardando..." : "Confirmar no aprobada"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  ) : null;

  // CASO 1: REFERENCIA APROBADA
  if (estadoActual === "APROBADA") {
    if (variant !== "detail") return null;

    if (tieneOrdenes) {
      return (
        <span
          title="No se puede cambiar a Por aprobación ni a No aprobada porque ya tiene órdenes asociadas"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200/80"
        >
          <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>Con órdenes · estado fijo</span>
        </span>
      );
    }

    return (
      <>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={isPending}
            onClick={() => cambiar("POR_APROBACION")}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Pasar a por aprobación</span>
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={abrirRechazo}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>No aprobar</span>
          </button>
        </div>
        {modalRechazo}
      </>
    );
  }

  // CASO 2: TARJETA DE BANDEJA "POR APROBACIÓN"
  if (variant === "review-card") {
    return (
      <>
        <div
          className={`grid gap-2.5 w-full ${
            tieneOrdenes ? "grid-cols-1" : "grid-cols-2"
          }`}
        >
          <button
            type="button"
            disabled={isPending}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void cambiar("APROBADA");
            }}
            className="min-h-[40px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl font-bold text-xs sm:text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{isPending ? "Guardando..." : "Aprobar"}</span>
          </button>

          {!tieneOrdenes && (
            <button
              type="button"
              disabled={isPending}
              onClick={abrirRechazo}
              className="min-h-[40px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl font-bold text-xs sm:text-sm bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <XCircle className="w-4 h-4 shrink-0" />
              <span>No aprobar</span>
            </button>
          )}
        </div>
        {modalRechazo}
      </>
    );
  }

  // CASO 3: FILA DEL HISTORIAL "NO APROBADAS"
  if (variant === "history-row") {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        {!tieneOrdenes && (
          <button
            type="button"
            disabled={isPending}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void cambiar("POR_APROBACION");
            }}
            className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-amber-50 text-slate-700 hover:text-amber-800 border border-slate-200 hover:border-amber-200 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Reabrir</span>
          </button>
        )}

        <button
          type="button"
          disabled={isPending}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void cambiar("APROBADA");
          }}
          className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{isPending ? "..." : "Aprobar"}</span>
        </button>
      </div>
    );
  }

  // CASO 4: VISTA DETALLE (/referencias/[id]) PARA POR_APROBACION O NO_APROBADA
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
        {estadoActual === "POR_APROBACION" && (
          <>
            <button
              type="button"
              disabled={isPending}
              onClick={() => cambiar("APROBADA")}
              className="min-h-[42px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{isPending ? "Guardando..." : "Aprobar referencia"}</span>
            </button>

            {!tieneOrdenes && (
              <button
                type="button"
                disabled={isPending}
                onClick={abrirRechazo}
                className="min-h-[42px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <XCircle className="w-4 h-4 shrink-0" />
                <span>No aprobar</span>
              </button>
            )}
          </>
        )}

        {estadoActual === "NO_APROBADA" && (
          <>
            {!tieneOrdenes && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => cambiar("POR_APROBACION")}
                className="min-h-[42px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-white hover:bg-amber-50 text-amber-800 border border-amber-200 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Volver a aprobación</span>
              </button>
            )}

            <button
              type="button"
              disabled={isPending}
              onClick={() => cambiar("APROBADA")}
              className="min-h-[42px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{isPending ? "Guardando..." : "Aprobar referencia"}</span>
            </button>
          </>
        )}
      </div>
      {modalRechazo}
    </>
  );
}
