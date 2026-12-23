"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  cerrarOrdenEntregada,
  registrarEntregaCliente,
} from "@/app/actions/ordenesActions";
import { toast } from "sonner";
import { PackageCheck, X, AlertTriangle, CheckCircle2 } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import DatePickerField from "@/components/DatePickerField";

export default function EntregarClienteModal({
  ordenId,
  nombre,
  cliente,
  buenas,
  reprocesos,
  mermas,
  cantidadTotal,
  entregadasAlCliente,
  disponiblesParaEntregar,
  lotesPendientes,
  sinAsignar,
  defaultOpen = false,
  hideTrigger = false,
  onCloseModal,
}: {
  ordenId: string;
  nombre: string;
  cliente: string;
  buenas: number;
  reprocesos: number;
  mermas: number;
  cantidadTotal: number;
  entregadasAlCliente: number;
  disponiblesParaEntregar: number;
  lotesPendientes: number;
  sinAsignar: number;
  defaultOpen?: boolean;
  hideTrigger?: boolean;
  onCloseModal?: () => void;
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isPending, setIsPending] = useState(false);
  const [cantidad, setCantidad] = useState(String(disponiblesParaEntregar));
  const [fecha, setFecha] = useState(() => new Date().toISOString().split("T")[0]);
  const [nota, setNota] = useState("");
  const [cerrarOrden, setCerrarOrden] = useState(
    () => lotesPendientes === 0 && sinAsignar === 0
  );

  const soloCierreFinal = disponiblesParaEntregar === 0 && entregadasAlCliente > 0;
  const bloqueado = disponiblesParaEntregar === 0 && entregadasAlCliente === 0;
  const cantNum = Math.max(0, parseInt(cantidad) || 0);

  const cerrarModal = () => {
    if (isPending) return;
    setIsOpen(false);
    onCloseModal?.();
  };

  const abrirModal = () => {
    setCantidad(String(disponiblesParaEntregar));
    setFecha(new Date().toISOString().split("T")[0]);
    setNota("");
    setCerrarOrden(lotesPendientes === 0 && sinAsignar === 0);
    setIsOpen(true);
  };

  return (
    <>
      {!hideTrigger && (
        <button
          type="button"
          disabled={bloqueado}
          onClick={abrirModal}
          className={`w-full sm:w-auto font-semibold text-sm px-5 py-2.5 rounded-xl transition-colors shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
            soloCierreFinal
              ? "bg-slate-900 text-white hover:bg-slate-800"
              : "bg-emerald-600 text-white hover:bg-emerald-700"
          }`}
        >
          {soloCierreFinal ? (
            <>
              <CheckCircle2 className="w-4 h-4" /> Cerrar Orden Entregada
            </>
          ) : (
            <>
              <PackageCheck className="w-4 h-4" />
              {entregadasAlCliente > 0 || lotesPendientes > 0
                ? "Registrar entrega"
                : "Entregar al cliente"}
            </>
          )}
        </button>
      )}

      {isOpen && (
        <ModalPortal onClose={cerrarModal}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={cerrarModal}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-md max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center p-5 border-b border-slate-100">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                  <PackageCheck className="w-5 h-5 text-emerald-600" />
                  {soloCierreFinal
                    ? `Cerrar orden ${nombre}`
                    : `Despachar a ${cliente}`}
                </h3>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={cerrarModal}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {soloCierreFinal ? (
                <div className="p-5 space-y-4">
                  <p className="text-sm text-slate-600">
                    Ya registraste{" "}
                    <strong className="text-slate-900">{entregadasAlCliente} prendas</strong>{" "}
                    entregadas a <strong className="text-slate-900">{cliente}</strong> (de{" "}
                    {cantidadTotal} pedidas).
                  </p>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-emerald-50 rounded-xl p-3 text-center">
                      <p className="text-xl font-black text-emerald-700">{entregadasAlCliente}</p>
                      <p className="text-[10px] font-bold uppercase text-emerald-600">Entregadas</p>
                    </div>
                    <div className="bg-amber-50 rounded-xl p-3 text-center">
                      <p className="text-xl font-black text-amber-700">{reprocesos}</p>
                      <p className="text-[10px] font-bold uppercase text-amber-600">Reprocesos</p>
                    </div>
                    <div className="bg-rose-50 rounded-xl p-3 text-center">
                      <p className="text-xl font-black text-rose-700">{mermas}</p>
                      <p className="text-[10px] font-bold uppercase text-rose-600">Mermas</p>
                    </div>
                  </div>

                  {(lotesPendientes > 0 || sinAsignar > 0) && (
                    <div className="flex gap-2 p-3 rounded-xl bg-amber-50 text-amber-800 text-xs">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Aún hay{" "}
                        {lotesPendientes > 0
                          ? `${lotesPendientes} lote(s) en talleres`
                          : `${sinAsignar} prendas sin asignar`}
                        . Al cerrar la orden pasará a estado Entregado (puedes ver su resumen y
                        costos).
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={cerrarModal}
                      className="px-4 py-2.5 font-medium text-sm text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={async () => {
                        setIsPending(true);
                        const res = await cerrarOrdenEntregada(ordenId);
                        setIsPending(false);
                        if (res?.error) toast.error(res.error);
                        else {
                          toast.success(`Orden ${nombre} marcada como entregada.`);
                          setIsOpen(false);
                          onCloseModal?.();
                          router.refresh();
                        }
                      }}
                      className="bg-slate-900 text-white font-semibold text-sm px-6 py-2.5 rounded-xl hover:bg-slate-800 transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      {isPending ? "Cerrando..." : "Confirmar cierre de orden"}
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  action={async (formData) => {
                    if (cantNum <= 0 || cantNum > disponiblesParaEntregar) {
                      toast.error(
                        `Ingresa una cantidad entre 1 y ${disponiblesParaEntregar}.`
                      );
                      return;
                    }
                    setIsPending(true);
                    const res = await registrarEntregaCliente(ordenId, formData);
                    setIsPending(false);
                    if (res?.error) {
                      toast.error(res.error);
                    } else {
                      toast.success(
                        res?.cerrada
                          ? `Orden ${nombre} entregada y finalizada.`
                          : `Despacho de ${cantNum} prendas registrado.`
                      );
                      setIsOpen(false);
                      onCloseModal?.();
                      router.refresh();
                    }
                  }}
                  className="p-5 space-y-4"
                >
                  <input
                    type="hidden"
                    name="cerrarOrden"
                    value={cerrarOrden ? "true" : "false"}
                  />

                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-emerald-50 rounded-xl p-3 text-center">
                      <p className="text-xl font-black text-emerald-700">
                        {disponiblesParaEntregar}
                      </p>
                      <p className="text-[10px] font-bold uppercase text-emerald-600">
                        Listas hoy
                      </p>
                    </div>
                    <div className="bg-blue-50 rounded-xl p-3 text-center">
                      <p className="text-xl font-black text-blue-700">
                        {entregadasAlCliente}
                      </p>
                      <p className="text-[10px] font-bold uppercase text-blue-600">
                        Ya entregadas
                      </p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3 text-center">
                      <p className="text-xl font-black text-slate-700">
                        {buenas} / {cantidadTotal}
                      </p>
                      <p className="text-[10px] font-bold uppercase text-slate-500">
                        Recibidas
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Cantidad a entregar <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        name="cantidad"
                        required
                        min={1}
                        max={disponiblesParaEntregar}
                        value={cantidad}
                        onChange={(e) => setCantidad(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-bold text-slate-900 py-2.5 px-3 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                      />
                    </div>
                    <DatePickerField
                      name="fecha"
                      label="Fecha de despacho"
                      value={fecha}
                      onChange={setFecha}
                      required={true}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nota / Remisión (opcional)
                    </label>
                    <input
                      type="text"
                      name="nota"
                      value={nota}
                      onChange={(e) => setNota(e.target.value)}
                      placeholder="Ej. Entrega parcial #1, guía de transporte..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 py-2.5 px-3 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>

                  {(lotesPendientes > 0 || sinAsignar > 0 || cantNum < disponiblesParaEntregar) ? (
                    <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cerrarOrden}
                        onChange={(e) => setCerrarOrden(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded text-emerald-600"
                      />
                      <span className="text-xs text-slate-600 leading-relaxed">
                        <strong className="text-slate-900 block">
                          Cerrar orden como Entregada de forma definitiva
                        </strong>
                        {lotesPendientes > 0
                          ? `Aún quedan ${lotesPendientes} lote(s) en talleres. Déjala desmarcada para seguir despachando entregas parciales luego.`
                          : "Déjala desmarcada si harás otro despacho parcial después."}
                      </span>
                    </label>
                  ) : (
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                      <span>
                        Al confirmar este despacho, la orden se marcará como{" "}
                        <strong>Entregada</strong> al cliente.
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={cerrarModal}
                      className="px-4 py-2.5 font-medium text-sm text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isPending || cantNum <= 0 || cantNum > disponiblesParaEntregar}
                      className="bg-emerald-600 text-white font-semibold text-sm px-6 py-2.5 rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isPending
                        ? "Guardando..."
                        : cerrarOrden ||
                          (lotesPendientes === 0 &&
                            sinAsignar === 0 &&
                            cantNum === disponiblesParaEntregar)
                        ? "Entregar y cerrar orden"
                        : `Registrar entrega (${cantNum} uds)`}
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
