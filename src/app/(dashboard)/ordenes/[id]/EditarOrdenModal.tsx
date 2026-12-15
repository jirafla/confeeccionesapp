"use client";

import { useState } from "react";
import { Pencil, Plus, RotateCcw, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import ModalPortal from "@/components/ModalPortal";
import { updateOrdenCorte } from "@/app/actions/ordenesActions";
import {
  InsumoItem,
  calcularDesgloseInsumos,
  getInsumoColorKey,
} from "@/lib/ordenes";

type DetalleRow = {
  color: string;
  cantidad: string;
};

export default function EditarOrdenModal({
  ordenId,
  ordenNombre,
  clienteIdActual,
  clientes,
  variantesIniciales,
  insumosReferencia,
  insumosColoresIniciales,
}: {
  ordenId: string;
  ordenNombre: string;
  clienteIdActual: string;
  clientes: { id: string; nombre: string }[];
  variantesIniciales: { cantidad: number | null; detalle: string }[];
  insumosReferencia: InsumoItem[];
  insumosColoresIniciales: Record<string, string>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const buildDetalles = (): DetalleRow[] =>
    variantesIniciales.length > 0
      ? variantesIniciales.map((v) => ({
          color: v.detalle,
          cantidad: v.cantidad !== null ? String(v.cantidad) : "",
        }))
      : [{ color: "", cantidad: "" }];

  const [clienteId, setClienteId] = useState(clienteIdActual);
  const [detalles, setDetalles] = useState<DetalleRow[]>(buildDetalles);
  const [insumosOverrides, setInsumosOverrides] = useState<Record<string, string>>(
    insumosColoresIniciales
  );

  const abrirModal = () => {
    setClienteId(clienteIdActual);
    setDetalles(buildDetalles());
    setInsumosOverrides(insumosColoresIniciales);
    setIsOpen(true);
  };

  const cantidadTotal = detalles.reduce(
    (sum, d) => sum + (parseInt(d.cantidad) || 0),
    0
  );

  const variantesParaCalculo = detalles.map((d) => ({
    cantidad: parseInt(d.cantidad) || 0,
    detalle: d.color.trim(),
  }));

  const desgloseInsumos = calcularDesgloseInsumos(
    insumosReferencia,
    variantesParaCalculo,
    cantidadTotal,
    insumosOverrides
  );

  const setColorInsumo = (
    insumoIdx: number,
    varianteIdx: number,
    valor: string,
    defaultColor: string
  ) => {
    const key = getInsumoColorKey(insumoIdx, varianteIdx);
    setInsumosOverrides((prev) => {
      const next = { ...prev };
      if (!valor.trim() || valor.trim() === defaultColor.trim()) {
        delete next[key];
      } else {
        next[key] = valor;
      }
      return next;
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        title="Editar orden en corte"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors shadow-xs cursor-pointer"
      >
        <Pencil className="w-4 h-4 text-slate-500" />
        <span className="hidden sm:inline">Editar</span>
      </button>

      {isOpen && (
        <ModalPortal onClose={() => !isPending && setIsOpen(false)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !isPending && setIsOpen(false)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 bg-white flex justify-between items-center p-4 sm:px-6 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                    <Pencil className="w-4 h-4 text-blue-600" />
                    Editar Orden {ordenNombre}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Editable mientras permanezca en etapa de Corte sin lotes asignados.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                action={async (formData) => {
                  const lineas = detalles
                    .filter((d) => d.color.trim() && (parseInt(d.cantidad) || 0) > 0)
                    .map((d) => `${parseInt(d.cantidad)}x ${d.color.trim()}`);

                  if (lineas.length === 0 || cantidadTotal <= 0) {
                    toast.error("Agrega al menos una variante con cantidad mayor a 0.");
                    return;
                  }

                  formData.set("clienteId", clienteId);
                  formData.set("coloresDetalles", lineas.join(", "));
                  formData.set("cantidadTotal", String(cantidadTotal));
                  formData.set(
                    "insumosColores",
                    Object.keys(insumosOverrides).length > 0
                      ? JSON.stringify(insumosOverrides)
                      : ""
                  );

                  setIsPending(true);
                  const res = await updateOrdenCorte(ordenId, formData);
                  setIsPending(false);

                  if (res?.error) {
                    toast.error(res.error);
                  } else {
                    toast.success("Orden actualizada correctamente.");
                    setIsOpen(false);
                  }
                }}
                className="p-5 sm:p-6 space-y-5"
              >
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Cliente <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={clienteId}
                    onChange={(e) => setClienteId(e.target.value)}
                    required
                    className="block w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm py-2.5 px-3.5 text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all cursor-pointer"
                  >
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <div className="flex justify-between items-end mb-3">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        Variantes y Cantidades
                      </h4>
                      <p className="text-xs text-slate-500">
                        Colores o tallas del pedido de corte.
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Total
                      </span>
                      <p className="text-xl font-black text-blue-600">
                        {cantidadTotal}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {detalles.map((detalle, index) => (
                      <div key={index} className="flex items-center gap-2.5">
                        <input
                          type="text"
                          required
                          placeholder="Ej. Negro M"
                          value={detalle.color}
                          onChange={(e) => {
                            const next = [...detalles];
                            next[index] = { ...detalle, color: e.target.value };
                            setDetalles(next);
                          }}
                          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                        />
                        <input
                          type="number"
                          required
                          min="1"
                          placeholder="Cant."
                          value={detalle.cantidad}
                          onChange={(e) => {
                            const next = [...detalles];
                            next[index] = { ...detalle, cantidad: e.target.value };
                            setDetalles(next);
                          }}
                          className="w-24 sm:w-28 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm py-2 px-3 font-semibold text-center outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                        />
                        {detalles.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDetalles(detalles.filter((_, i) => i !== index))
                            }
                            className="p-2 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setDetalles([...detalles, { color: "", cantidad: "" }])
                    }
                    className="mt-3 text-sm font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Agregar otro color / talla
                  </button>
                </div>

                {insumosReferencia.length > 0 && cantidadTotal > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-indigo-600" />
                          Colores de insumos
                        </h4>
                        <p className="text-xs text-slate-500">
                          Ajusta el color de un insumo si no va al tono de la prenda.
                        </p>
                      </div>
                      {Object.keys(insumosOverrides).length > 0 && (
                        <button
                          type="button"
                          onClick={() => setInsumosOverrides({})}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 px-2.5 py-1 rounded-lg transition-colors shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restaurar
                        </button>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {desgloseInsumos
                        .filter((ins) => ins.porColor && ins.porVariante.length > 0)
                        .map((ins) => (
                          <div
                            key={ins.insumoIdx}
                            className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2"
                          >
                            <p className="font-bold text-xs text-slate-800">
                              {ins.nombre} ({ins.totalCantidad} {ins.unidadLabel})
                            </p>
                            {ins.porVariante.map((pv) => {
                              const key = getInsumoColorKey(
                                ins.insumoIdx,
                                pv.varianteIdx
                              );
                              const valorInput =
                                insumosOverrides[key] !== undefined
                                  ? insumosOverrides[key]
                                  : pv.variantePrenda;
                              return (
                                <div
                                  key={pv.varianteIdx}
                                  className="flex items-center justify-between gap-2 bg-white border border-slate-200/80 rounded-lg px-2.5 py-1.5 text-xs"
                                >
                                  <span className="font-semibold text-slate-700 truncate">
                                    {pv.prendas}x {pv.variantePrenda} →{" "}
                                    <strong className="text-indigo-700">
                                      {pv.cantidadInsumo} {ins.unidadLabel}
                                    </strong>
                                  </span>
                                  <input
                                    type="text"
                                    value={valorInput}
                                    onChange={(e) =>
                                      setColorInsumo(
                                        ins.insumoIdx,
                                        pv.varianteIdx,
                                        e.target.value,
                                        pv.variantePrenda
                                      )
                                    }
                                    className="w-32 rounded-md border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 px-2 py-1 text-xs font-semibold outline-none"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setIsOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isPending || cantidadTotal <= 0}
                    className="bg-blue-600 text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {isPending ? "Guardando..." : "Guardar Cambios"}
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
