"use client";

import { useState } from "react";
import { Banknote, CheckCircle2, Plus, Trash2, X, Calendar } from "lucide-react";
import { toast } from "sonner";
import ModalPortal from "@/components/ModalPortal";
import DatePickerField from "@/components/DatePickerField";
import { eliminarAbono, registrarAbono } from "@/app/actions/asignacionActions";

export type AbonoItem = {
  id: string;
  monto: number;
  fecha: string;
  nota: string | null;
};

const fmtDinero = (val: number) =>
  `$${Math.round(val).toLocaleString("es-CO")}`;

const fmtFecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export default function PagosLoteModal({
  asignacionId,
  titulo,
  subtitulo,
  totalNeto,
  totalAbonado,
  saldoPendiente,
  estadoPago,
  abonos,
  permiteEliminar,
}: {
  asignacionId: string;
  titulo: string;
  subtitulo?: string;
  totalNeto: number;
  totalAbonado: number;
  saldoPendiente: number;
  estadoPago: string;
  abonos: AbonoItem[];
  permiteEliminar: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [monto, setMonto] = useState("");
  const [nota, setNota] = useState("");
  const [fecha, setFecha] = useState(() => new Date().toISOString().split("T")[0]);

  const pagado =
    (totalNeto > 0 && saldoPendiente <= 0.01) || estadoPago === "PAGADO";
  const abonadoParcial = !pagado && totalAbonado > 0;

  const badgeText =
    totalNeto === 0
      ? "Sin cobro"
      : pagado
      ? "Pagado"
      : abonadoParcial
      ? `Saldo ${fmtDinero(saldoPendiente)}`
      : "Pendiente";

  const badgeCls =
    totalNeto === 0
      ? "bg-slate-100 text-slate-500 border-slate-200"
      : pagado
      ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
      : abonadoParcial
      ? "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
      : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100";

  const abrirModal = () => {
    setMonto(saldoPendiente > 0 ? String(Math.round(saldoPendiente)) : "");
    setNota("");
    setFecha(new Date().toISOString().split("T")[0]);
    setIsOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer shrink-0 ${badgeCls}`}
        title="Ver o registrar pagos y abonos de este lote"
      >
        {pagado ? (
          <CheckCircle2 className="w-3.5 h-3.5" />
        ) : (
          <Banknote className="w-3.5 h-3.5" />
        )}
        <span>{badgeText}</span>
      </button>

      {isOpen && (
        <ModalPortal onClose={() => !isPending && setIsOpen(false)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !isPending && setIsOpen(false)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-lg max-h-[92vh] overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 p-4 sm:px-6 border-b border-slate-100 shrink-0">
                <div className="min-w-0">
                  <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                    <Banknote className="w-5 h-5 text-blue-600 shrink-0" />
                    <span className="truncate">Pagos y Abonos</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {titulo}
                    {subtitulo ? ` · ${subtitulo}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setIsOpen(false)}
                  className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
                {/* Resumen financiero */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Total Neto
                    </p>
                    <p className="text-sm sm:text-base font-black text-slate-900 mt-0.5">
                      {fmtDinero(totalNeto)}
                    </p>
                  </div>
                  <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase text-emerald-700">
                      Abonado
                    </p>
                    <p className="text-sm sm:text-base font-black text-emerald-700 mt-0.5">
                      {fmtDinero(totalAbonado)}
                    </p>
                  </div>
                  <div
                    className={`rounded-xl p-3 text-center border ${
                      saldoPendiente > 0
                        ? "bg-amber-50/80 border-amber-200"
                        : "bg-slate-50 border-slate-200/80"
                    }`}
                  >
                    <p
                      className={`text-[10px] font-bold uppercase ${
                        saldoPendiente > 0 ? "text-amber-700" : "text-slate-400"
                      }`}
                    >
                      Saldo
                    </p>
                    <p
                      className={`text-sm sm:text-base font-black mt-0.5 ${
                        saldoPendiente > 0 ? "text-amber-800" : "text-slate-600"
                      }`}
                    >
                      {fmtDinero(saldoPendiente)}
                    </p>
                  </div>
                </div>

                {/* Formulario nuevo abono */}
                {saldoPendiente > 0.01 ? (
                  <form
                    action={async (formData) => {
                      setIsPending(true);
                      const res = await registrarAbono(asignacionId, formData);
                      setIsPending(false);
                      if (res?.error) {
                        toast.error(res.error);
                      } else {
                        toast.success("Abono registrado correctamente.");
                        setMonto("");
                        setNota("");
                      }
                    }}
                    className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Registrar Pago / Abono
                      </h4>
                      <button
                        type="button"
                        onClick={() => setMonto(String(Math.round(saldoPendiente)))}
                        className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                      >
                        Pagar saldo ({fmtDinero(saldoPendiente)})
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Monto ($) <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="number"
                          name="monto"
                          required
                          min="1"
                          max={Math.ceil(saldoPendiente)}
                          step="1"
                          value={monto}
                          onChange={(e) => setMonto(e.target.value)}
                          placeholder="Ej. 150000"
                          className="w-full rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-900 py-2 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                      <DatePickerField
                        name="fecha"
                        label="Fecha de pago"
                        value={fecha}
                        onChange={setFecha}
                        required={true}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Nota / Comprobante (opcional)
                      </label>
                      <input
                        type="text"
                        name="nota"
                        value={nota}
                        onChange={(e) => setNota(e.target.value)}
                        placeholder="Ej. Transferencia Nequi, anticipo, cancelación..."
                        className="w-full rounded-xl border border-slate-200 bg-white text-sm text-slate-900 py-2 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isPending}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm py-2.5 px-4 rounded-xl transition-colors shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      {isPending ? "Guardando pago..." : "Registrar Abono"}
                    </button>
                  </form>
                ) : totalNeto > 0 ? (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center gap-2.5 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Este lote ya está saldado en su totalidad.</span>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-500 text-center">
                    Este lote tiene total neto $0 (sin valor de pago pendiente).
                  </div>
                )}

                {/* Historial de abonos */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
                    Historial de Abonos ({abonos.length})
                  </h4>
                  {abonos.length === 0 ? (
                    <p className="text-xs text-slate-400 bg-slate-50 border border-slate-200 border-dashed rounded-xl p-4 text-center">
                      Aún no se han registrado pagos para este lote.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden bg-white">
                      {abonos.map((ab) => (
                        <li
                          key={ab.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900">
                              {fmtDinero(ab.monto)}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                {fmtFecha(ab.fecha)}
                              </span>
                              {ab.nota && (
                                <span className="text-slate-600 truncate">
                                  · {ab.nota}
                                </span>
                              )}
                            </div>
                          </div>

                          {permiteEliminar && (
                            <button
                              type="button"
                              disabled={deletingId === ab.id}
                              onClick={async () => {
                                setDeletingId(ab.id);
                                const res = await eliminarAbono(ab.id);
                                setDeletingId(null);
                                if (res?.error) toast.error(res.error);
                                else toast.success("Abono eliminado.");
                              }}
                              title="Eliminar abono"
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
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
