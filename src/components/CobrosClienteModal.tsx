"use client";

import { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Plus,
  Receipt,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import ModalPortal from "@/components/ModalPortal";
import DatePickerField from "@/components/DatePickerField";
import {
  actualizarPrecioVentaOrden,
  eliminarCobroCliente,
  registrarCobroCliente,
} from "@/app/actions/finanzasActions";
import {
  EstadoCobroOrden,
  fmtDinero,
  getMetodoPagoLabel,
  METODOS_PAGO,
} from "@/lib/finanzas";

export type CobroClienteItem = {
  id: string;
  monto: number;
  fecha: string;
  metodo: string | null;
  nota: string | null;
};

const fmtFecha = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export default function CobrosClienteModal({
  ordenId,
  ordenNombre,
  clienteNombre,
  unidadesFacturables,
  precioUnitario,
  valorVentaTotal,
  totalCobrado,
  saldoPorCobrar,
  estadoCobro,
  cobros,
  permiteEliminar,
  compactTrigger = false,
}: {
  ordenId: string;
  ordenNombre: string;
  clienteNombre: string;
  unidadesFacturables: number;
  precioUnitario: number;
  valorVentaTotal: number;
  totalCobrado: number;
  saldoPorCobrar: number;
  estadoCobro: EstadoCobroOrden;
  cobros: CobroClienteItem[];
  permiteEliminar: boolean;
  compactTrigger?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [savingPrecio, setSavingPrecio] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [precioInput, setPrecioInput] = useState("");
  const [monto, setMonto] = useState("");
  const [metodo, setMetodo] = useState<string>("TRANSFERENCIA");
  const [nota, setNota] = useState("");
  const [fecha, setFecha] = useState(() => new Date().toISOString().split("T")[0]);

  const badgeText =
    estadoCobro === "SIN_PRECIO"
      ? "Sin precio"
      : estadoCobro === "ANTICIPO"
      ? `Anticipo ${fmtDinero(totalCobrado)}`
      : estadoCobro === "COBRADO"
      ? "Cobrado"
      : estadoCobro === "ABONADO"
      ? `Saldo ${fmtDinero(saldoPorCobrar)}`
      : "Por cobrar";

  const badgeCls =
    estadoCobro === "SIN_PRECIO"
      ? "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70"
      : estadoCobro === "ANTICIPO"
      ? "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
      : estadoCobro === "COBRADO"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
      : estadoCobro === "ABONADO"
      ? "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
      : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100";

  const abrirModal = () => {
    setPrecioInput(precioUnitario > 0 ? String(Math.round(precioUnitario)) : "");
    setMonto(saldoPorCobrar > 0 ? String(Math.round(saldoPorCobrar)) : "");
    setMetodo("TRANSFERENCIA");
    setNota("");
    setFecha(new Date().toISOString().split("T")[0]);
    setIsOpen(true);
  };

  const precioPreview = Number(precioInput) || 0;
  const precioCambio = Math.round(precioPreview) !== Math.round(precioUnitario);

  const handleGuardarPrecio = async () => {
    const val = precioInput.trim() === "" ? null : parseFloat(precioInput);
    if (val !== null && (isNaN(val) || val < 0)) {
      toast.error("Ingresa un precio de venta válido.");
      return;
    }
    setSavingPrecio(true);
    const res = await actualizarPrecioVentaOrden(ordenId, val);
    setSavingPrecio(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Precio de venta actualizado.");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        title="Ver o registrar cobros al cliente y precio de venta"
        className={
          compactTrigger
            ? `inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer shrink-0 ${badgeCls}`
            : `inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer shrink-0 ${badgeCls}`
        }
      >
        {estadoCobro === "COBRADO" ? (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Receipt className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{badgeText}</span>
      </button>

      {isOpen && (
        <ModalPortal onClose={() => !isPending && !savingPrecio && setIsOpen(false)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !isPending && !savingPrecio && setIsOpen(false)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-lg max-h-[92vh] overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 p-4 sm:px-6 border-b border-slate-100 shrink-0">
                <div className="min-w-0">
                  <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-blue-600 shrink-0" />
                    <span className="truncate">Cobros y Venta</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {ordenNombre} · {clienteNombre} ({unidadesFacturables} uds)
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPending || savingPrecio}
                  onClick={() => setIsOpen(false)}
                  className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
                {/* Resumen 3 tarjetas */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Total Venta
                    </p>
                    <p className="text-sm sm:text-base font-black text-slate-900 mt-0.5">
                      {valorVentaTotal > 0 ? fmtDinero(valorVentaTotal) : "Sin definir"}
                    </p>
                  </div>
                  <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase text-emerald-700">
                      Cobrado
                    </p>
                    <p className="text-sm sm:text-base font-black text-emerald-700 mt-0.5">
                      {fmtDinero(totalCobrado)}
                    </p>
                  </div>
                  <div
                    className={`rounded-xl p-3 text-center border ${
                      saldoPorCobrar > 0
                        ? "bg-amber-50/80 border-amber-200"
                        : "bg-slate-50 border-slate-200/80"
                    }`}
                  >
                    <p
                      className={`text-[10px] font-bold uppercase ${
                        saldoPorCobrar > 0 ? "text-amber-700" : "text-slate-400"
                      }`}
                    >
                      Saldo
                    </p>
                    <p
                      className={`text-sm sm:text-base font-black mt-0.5 ${
                        saldoPorCobrar > 0 ? "text-amber-800" : "text-slate-600"
                      }`}
                    >
                      {valorVentaTotal > 0 ? fmtDinero(saldoPorCobrar) : "-"}
                    </p>
                  </div>
                </div>

                {/* Precio de venta por prenda editable */}
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Precio de Venta / Prenda
                    </label>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {unidadesFacturables} uds × {fmtDinero(precioPreview)} ={" "}
                      <strong className="text-slate-800">
                        {fmtDinero(precioPreview * unidadesFacturables)}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        $
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={precioInput}
                        onChange={(e) => setPrecioInput(e.target.value)}
                        placeholder="Ej. 45000"
                        className="w-full rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-900 py-2 pl-7 pr-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={savingPrecio || !precioCambio}
                      onClick={handleGuardarPrecio}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingPrecio ? "Guardando..." : "Guardar"}
                    </button>
                  </div>
                </div>

                {/* Formulario registrar cobro / anticipo */}
                {estadoCobro !== "COBRADO" ? (
                  <form
                    action={async (formData) => {
                      setIsPending(true);
                      const res = await registrarCobroCliente(ordenId, formData);
                      setIsPending(false);
                      if (res?.error) {
                        toast.error(res.error);
                      } else {
                        toast.success("Cobro registrado correctamente.");
                        setMonto("");
                        setNota("");
                      }
                    }}
                    className="bg-blue-50/40 border border-blue-200/70 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Registrar Cobro / Anticipo
                      </h4>
                      {saldoPorCobrar > 0 && (
                        <button
                          type="button"
                          onClick={() => setMonto(String(Math.round(saldoPorCobrar)))}
                          className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                        >
                          Cobrar saldo ({fmtDinero(saldoPorCobrar)})
                        </button>
                      )}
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
                          max={
                            valorVentaTotal > 0 ? Math.ceil(saldoPorCobrar) : undefined
                          }
                          step="1"
                          value={monto}
                          onChange={(e) => setMonto(e.target.value)}
                          placeholder="Ej. 500000"
                          className="w-full rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-900 py-2 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                      <DatePickerField
                        name="fecha"
                        label="Fecha de cobro"
                        value={fecha}
                        onChange={setFecha}
                        required={true}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Método de pago
                        </label>
                        <select
                          name="metodo"
                          value={metodo}
                          onChange={(e) => setMetodo(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 py-2 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 cursor-pointer"
                        >
                          {METODOS_PAGO.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Nota / Comprobante
                        </label>
                        <input
                          type="text"
                          name="nota"
                          value={nota}
                          onChange={(e) => setNota(e.target.value)}
                          placeholder="Ej. Anticipo 50%, Factura #12"
                          className="w-full rounded-xl border border-slate-200 bg-white text-sm text-slate-900 py-2 px-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isPending}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm py-2.5 px-4 rounded-xl transition-colors shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      {isPending ? "Registrando cobro..." : "Registrar Cobro"}
                    </button>
                  </form>
                ) : (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center gap-2.5 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Esta orden ya fue cobrada en su totalidad.</span>
                  </div>
                )}

                {/* Historial de cobros */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
                    Historial de Cobros ({cobros.length})
                  </h4>
                  {cobros.length === 0 ? (
                    <p className="text-xs text-slate-400 bg-slate-50 border border-slate-200 border-dashed rounded-xl p-4 text-center">
                      Aún no se han registrado cobros o anticipos para esta orden.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden bg-white">
                      {cobros.map((c) => {
                        const metodoLabel = getMetodoPagoLabel(c.metodo);
                        return (
                          <li
                            key={c.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-bold text-slate-900">
                                  {fmtDinero(c.monto)}
                                </p>
                                {metodoLabel && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                                    {metodoLabel}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  {fmtFecha(c.fecha)}
                                </span>
                                {c.nota && (
                                  <span className="text-slate-600 truncate">
                                    · {c.nota}
                                  </span>
                                )}
                              </div>
                            </div>

                            {permiteEliminar && (
                              <button
                                type="button"
                                disabled={deletingId === c.id}
                                onClick={async () => {
                                  setDeletingId(c.id);
                                  const res = await eliminarCobroCliente(c.id);
                                  setDeletingId(null);
                                  if (res?.error) toast.error(res.error);
                                  else toast.success("Cobro eliminado.");
                                }}
                                title="Eliminar cobro"
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </li>
                        );
                      })}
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
