"use client";

import { useState } from "react";
import { conciliarAsignacion } from "@/app/actions/asignacionActions";
import { toast } from "sonner";
import { CheckCircle2, X } from "lucide-react";
import type { Taller } from "@prisma/client";
import ModalPortal from "@/components/ModalPortal";
import TallerSearchSelect from "@/components/TallerSearchSelect";

type ConciliarAsignacionProp = {
  id: string;
  tallerId: string;
  cantidadAsignada: number;
};

export default function ConciliarLoteModal({
  asignacion,
  talleres,
  mostrarPrecios = true,
}: {
  asignacion: ConciliarAsignacionProp;
  talleres: Taller[];
  mostrarPrecios?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const [buenas, setBuenas] = useState(asignacion.cantidadAsignada);
  const [reprocesos, setReprocesos] = useState(0);
  const [mermas, setMermas] = useState(0);
  const [motivoMerma, setMotivoMerma] = useState("");

  const [accion, setAccion] = useState("INTERNO");
  const [nuevoTallerId, setNuevoTallerId] = useState(
    () => talleres.find((t) => t.id !== asignacion.tallerId)?.id || ""
  );
  const [nuevoPrecio, setNuevoPrecio] = useState(0);
  const [descuento, setDescuento] = useState(0);

  const sumaActual = buenas + reprocesos + mermas;
  const cuadreOk = sumaActual === asignacion.cantidadAsignada;

  const abrirModal = () => {
    setBuenas(asignacion.cantidadAsignada);
    setReprocesos(0);
    setMermas(0);
    setMotivoMerma("");
    setAccion("INTERNO");
    setNuevoTallerId(talleres.find((t) => t.id !== asignacion.tallerId)?.id || "");
    setDescuento(0);
    setNuevoPrecio(0);
    setIsOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className="bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold text-xs min-h-[38px] sm:min-h-0 px-4 py-2 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
      >
        <CheckCircle2 className="w-4 h-4" /> Recibir Lote
      </button>

      {isOpen && (
        <ModalPortal onClose={() => !isPending && setIsOpen(false)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !isPending && setIsOpen(false)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left max-h-[92vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center p-4 sm:px-5 border-b border-slate-100 shrink-0">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-blue-600" /> Conciliar Lote
                </h3>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setIsOpen(false)}
                  className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors rounded-xl hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                action={async (formData) => {
                  if (!cuadreOk) {
                    toast.error(
                      "La suma de buenas, reprocesos y mermas debe coincidir con lo asignado."
                    );
                    return;
                  }
                  if (reprocesos > 0 && accion === "OTRO_TALLER" && !nuevoTallerId) {
                    toast.error("Selecciona un taller para enviar el reproceso.");
                    return;
                  }
                  setIsPending(true);
                  const res = await conciliarAsignacion(asignacion.id, formData);
                  setIsPending(false);
                  if (res?.error) toast.error(res.error);
                  else {
                    toast.success("Producción recibida y conciliada correctamente.");
                    setIsOpen(false);
                  }
                }}
                className="p-5 overflow-y-auto space-y-5"
              >
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex justify-between items-center">
                  <span className="text-sm text-slate-600 font-medium">
                    Entregadas al taller:
                  </span>
                  <span className="font-black text-lg text-slate-900">
                    {asignacion.cantidadAsignada} uds
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-1.5">
                      Buenas <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="cantidadBuena"
                      required
                      min="0"
                      value={buenas}
                      onChange={(e) => setBuenas(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full rounded-xl border border-slate-200 bg-white text-sm py-2 px-2.5 font-bold text-emerald-700 text-center focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-amber-700 uppercase tracking-wider mb-1.5">
                      Reproceso
                    </label>
                    <input
                      type="number"
                      name="reprocesos"
                      required
                      min="0"
                      value={reprocesos}
                      onChange={(e) =>
                        setReprocesos(Math.max(0, parseInt(e.target.value) || 0))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white text-sm py-2 px-2.5 font-bold text-amber-700 text-center focus:border-amber-500 focus:ring-2 focus:ring-amber-100 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-rose-600 uppercase tracking-wider mb-1.5">
                      Mermas
                    </label>
                    <input
                      type="number"
                      name="mermas"
                      required
                      min="0"
                      value={mermas}
                      onChange={(e) => setMermas(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full rounded-xl border border-slate-200 bg-white text-sm py-2 px-2.5 font-bold text-rose-600 text-center focus:border-rose-500 focus:ring-2 focus:ring-rose-100 outline-none"
                    />
                  </div>
                </div>

                {!cuadreOk && (
                  <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 p-2.5 rounded-xl">
                    La suma actual ({sumaActual}) debe ser igual a {asignacion.cantidadAsignada}.
                  </p>
                )}

                {mermas > 0 && (
                  <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3.5 space-y-2 animate-in fade-in duration-200">
                    <label className="block text-xs font-bold text-rose-800 uppercase tracking-wider">
                      Motivo de merma / faltante ({mermas} uds)
                    </label>
                    <input
                      type="text"
                      name="motivoMerma"
                      value={motivoMerma}
                      onChange={(e) => setMotivoMerma(e.target.value)}
                      placeholder="Ej. Prenda manchada irreparable, faltante al contar..."
                      className="w-full rounded-lg border border-rose-200 bg-white text-sm py-2 px-3 text-slate-900 outline-none focus:border-rose-400"
                    />
                    {mostrarPrecios && (
                      <p className="text-[11px] text-rose-700 font-medium">
                        Las {mermas} unidades en merma no se cobrarán en el pago al taller.
                      </p>
                    )}
                  </div>
                )}

                {reprocesos > 0 && cuadreOk && (
                  <div className="space-y-4 pt-4 border-t border-slate-100 animate-in slide-in-from-top-2">
                    <h4 className="font-bold text-slate-900 text-sm">
                      ¿Qué hacer con las {reprocesos} prendas defectuosas?
                    </h4>

                    <div className="space-y-2">
                      <label
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                          accion === "INTERNO"
                            ? "border-blue-500 bg-blue-50/50"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="accionReproceso"
                          value="INTERNO"
                          checked={accion === "INTERNO"}
                          onChange={() => setAccion("INTERNO")}
                          className="w-4 h-4 text-blue-600"
                        />
                        <div>
                          <p className="font-semibold text-sm text-slate-900">
                            Ajuste Interno (Arreglar en casa)
                          </p>
                          <p className="text-xs text-slate-500">
                            Se asumen como buenas
                            {mostrarPrecios ? ", pero puedes descontar del pago" : ""}.
                          </p>
                        </div>
                      </label>

                      <label
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                          accion === "MISMO_TALLER"
                            ? "border-blue-500 bg-blue-50/50"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="accionReproceso"
                          value="MISMO_TALLER"
                          checked={accion === "MISMO_TALLER"}
                          onChange={() => setAccion("MISMO_TALLER")}
                          className="w-4 h-4 text-blue-600"
                        />
                        <div>
                          <p className="font-semibold text-sm text-slate-900">
                            Devolver al mismo taller
                          </p>
                          <p className="text-xs text-slate-500">
                            Crea una asignación de reproceso para que las arreglen.
                          </p>
                        </div>
                      </label>

                      <label
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                          accion === "OTRO_TALLER"
                            ? "border-blue-500 bg-blue-50/50"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="accionReproceso"
                          value="OTRO_TALLER"
                          checked={accion === "OTRO_TALLER"}
                          onChange={() => setAccion("OTRO_TALLER")}
                          className="w-4 h-4 text-blue-600"
                        />
                        <div>
                          <p className="font-semibold text-sm text-slate-900">
                            Enviar a otro taller
                          </p>
                          <p className="text-xs text-slate-500">
                            Crea una asignación para que un tercero las arregle.
                          </p>
                        </div>
                      </label>
                    </div>

                    {(accion === "OTRO_TALLER" || mostrarPrecios) && (
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                        {accion === "INTERNO" && mostrarPrecios && (
                          <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">
                              Descuento al taller ($)
                            </label>
                            <input
                              type="number"
                              name="descuentoReproceso"
                              value={descuento || ""}
                              onChange={(e) => setDescuento(Number(e.target.value))}
                              placeholder="0"
                              className="w-full rounded-lg border border-slate-200 bg-white text-sm py-2 px-3 font-medium"
                            />
                            <p className="text-[10px] text-slate-400 mt-1">
                              Este valor se descontará del total a pagar por esta asignación.
                            </p>
                          </div>
                        )}

                        {accion === "OTRO_TALLER" && (
                          <TallerSearchSelect
                            name="nuevoTallerId"
                            label="Seleccionar Taller de Reproceso"
                            talleres={talleres.map((t) => ({
                              id: t.id,
                              nombre: t.nombre,
                              destacado: t.destacado,
                              capacidad: t.capacidad,
                              disabled: t.id === asignacion.tallerId,
                            }))}
                            value={nuevoTallerId}
                            onChange={setNuevoTallerId}
                            placeholder="Buscar taller..."
                            required={true}
                            showWorkloadSummary={false}
                          />
                        )}

                        {(accion === "MISMO_TALLER" || accion === "OTRO_TALLER") &&
                          mostrarPrecios && (
                            <div>
                              <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">
                                Precio a pagar por el arreglo ($/ud)
                              </label>
                              <input
                                type="number"
                                name="nuevoPrecioUnitario"
                                value={nuevoPrecio || ""}
                                onChange={(e) => setNuevoPrecio(Number(e.target.value))}
                                placeholder="0 si es gratis"
                                className="w-full rounded-lg border border-slate-200 bg-white text-sm py-2 px-3 font-medium"
                              />
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-5 border-t border-slate-100 mt-2 shrink-0">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setIsOpen(false)}
                    className="px-4 py-2.5 font-semibold text-sm text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isPending || !cuadreOk}
                    className="bg-blue-600 text-white font-semibold text-sm px-6 py-2.5 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isPending ? "Procesando..." : "Confirmar Recepción"}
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
