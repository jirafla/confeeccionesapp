"use client";

import { useState } from "react";
import { Pencil, X, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import ModalPortal from "@/components/ModalPortal";
import { updateAsignacion } from "@/app/actions/asignacionActions";
import {
  FilaInsumoLote,
  InsumoItem,
  VarianteDisponible,
  construirFilasInsumosLote,
  construirFilasInsumosPorColorLote,
  formatearInsumosEntregadosLote,
  parseInsumosEntregadosLote,
  parseVariantes,
} from "@/lib/ordenes";
import { TallerConCarga } from "@/lib/talleres";
import DatePickerField from "@/components/DatePickerField";
import {
  InsumosLoteEditor,
  PrendasLoteSection,
  TallerSelectField,
} from "./LoteFormSections";

type LoteEditable = {
  id: string;
  tallerId: string;
  cantidadAsignada: number;
  coloresAsignados?: string | null;
  precioUnitario: number;
  fechaEnvio: Date | string;
  fechaEntregaEsperada?: Date | string | null;
  insumosEntregados: string | null;
  esReproceso: boolean;
};

const toDateInput = (d: Date | string | null | undefined) => {
  if (!d) return "";
  const date = new Date(d);
  return isNaN(date.getTime()) ? "" : date.toISOString().split("T")[0];
};

export default function EditarLoteModal({
  asignacion,
  talleres,
  pendientesOrden,
  totalAbonado,
  mostrarPrecios = true,
  insumos = [],
  variantesOrden = [],
  variantesDisponibles = [],
  insumosOverrides = {},
}: {
  asignacion: LoteEditable;
  talleres: TallerConCarga[];
  pendientesOrden: number;
  totalAbonado: number;
  mostrarPrecios?: boolean;
  insumos?: InsumoItem[];
  variantesOrden?: { cantidad: number | null; detalle: string }[];
  variantesDisponibles?: VarianteDisponible[];
  insumosOverrides?: Record<string, string>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const maxPermitido = asignacion.esReproceso
    ? asignacion.cantidadAsignada
    : pendientesOrden + asignacion.cantidadAsignada;

  const [tallerId, setTallerId] = useState(asignacion.tallerId);
  const [usarPorColor, setUsarPorColor] = useState(
    Boolean(asignacion.coloresAsignados) && !asignacion.esReproceso
  );
  const [cantidadesPorColor, setCantidadesPorColor] = useState<Record<string, string>>({});
  const [cantidadLote, setCantidadLote] = useState(String(asignacion.cantidadAsignada));
  const [precioUnitario, setPrecioUnitario] = useState(String(asignacion.precioUnitario));
  const [fechaEnvio, setFechaEnvio] = useState(() => toDateInput(asignacion.fechaEnvio));
  const [fechaEntrega, setFechaEntrega] = useState(() =>
    toDateInput(asignacion.fechaEntregaEsperada)
  );
  const [filasInsumos, setFilasInsumos] = useState<FilaInsumoLote[]>([]);

  const construirMapaDesdeLote = () => {
    const parsed = parseVariantes(asignacion.coloresAsignados);
    const mapa: Record<string, string> = {};
    for (const v of variantesDisponibles) {
      const hit = parsed.find(
        (p) => p.detalle.trim().toLowerCase() === v.detalle.trim().toLowerCase()
      );
      mapa[v.detalle] = hit?.cantidad ? String(hit.cantidad) : "";
    }
    return mapa;
  };

  const abrirModal = () => {
    const tieneColores =
      !asignacion.esReproceso &&
      Boolean(asignacion.coloresAsignados) &&
      variantesDisponibles.length > 0;
    setTallerId(asignacion.tallerId);
    setUsarPorColor(tieneColores);
    setCantidadesPorColor(construirMapaDesdeLote());
    setCantidadLote(String(asignacion.cantidadAsignada));
    setPrecioUnitario(String(asignacion.precioUnitario));
    setFechaEnvio(toDateInput(asignacion.fechaEnvio));
    setFechaEntrega(toDateInput(asignacion.fechaEntregaEsperada));
    setFilasInsumos(parseInsumosEntregadosLote(asignacion.insumosEntregados, insumos));
    setIsOpen(true);
  };

  const cantPrendasNum = Math.max(0, parseInt(cantidadLote) || 0);
  const precioUnitNum = parseFloat(precioUnitario) || 0;

  const recalcularInsumos = (
    cantTotal: number,
    porColorActivo: boolean,
    mapaColores: Record<string, string>,
    preservarManuales: boolean,
    filasPrevias: FilaInsumoLote[]
  ) => {
    const varLote = porColorActivo
      ? variantesDisponibles
          .map((v) => ({
            detalle: v.detalle,
            cantidad: Math.max(0, parseInt(mapaColores[v.detalle] || "0") || 0),
          }))
          .filter((v) => v.cantidad > 0)
      : [];

    const autoFilas = porColorActivo
      ? construirFilasInsumosPorColorLote(
          insumos,
          varLote,
          cantTotal,
          insumosOverrides,
          variantesOrden
        )
      : construirFilasInsumosLote(insumos, cantTotal);

    if (!preservarManuales) return autoFilas;

    const haySaved = filasPrevias.some((f) => f.id.startsWith("saved-"));
    if (haySaved) return filasPrevias;

    const manualById = new Map(
      filasPrevias.filter((f) => f.editadoManual).map((f) => [f.id, f])
    );
    const extras = filasPrevias.filter((f) => f.id.startsWith("extra-"));
    return [...autoFilas.map((af) => manualById.get(af.id) || af), ...extras];
  };

  const handleChangeColor = (detalle: string, valor: string) => {
    const nextMapa = { ...cantidadesPorColor, [detalle]: valor };
    const nuevoTotal = variantesDisponibles.reduce(
      (sum, v) => sum + Math.max(0, parseInt(nextMapa[v.detalle] || "0") || 0),
      0
    );
    setCantidadesPorColor(nextMapa);
    setCantidadLote(String(nuevoTotal));
    setFilasInsumos((prev) =>
      recalcularInsumos(nuevoTotal, true, nextMapa, true, prev)
    );
  };

  const handleAsignarTodoColores = () => {
    let restante = maxPermitido;
    const nextMapa: Record<string, string> = {};
    for (const v of variantesDisponibles) {
      const asignar = Math.min(v.disponible, restante);
      nextMapa[v.detalle] = asignar > 0 ? String(asignar) : "";
      restante -= asignar;
    }
    const nuevoTotal = variantesDisponibles.reduce(
      (sum, v) => sum + (parseInt(nextMapa[v.detalle] || "0") || 0),
      0
    );
    setCantidadesPorColor(nextMapa);
    setCantidadLote(String(nuevoTotal));
    setFilasInsumos((prev) =>
      recalcularInsumos(nuevoTotal, true, nextMapa, true, prev)
    );
  };

  const handleLimpiarColores = () => {
    const nextMapa: Record<string, string> = {};
    for (const v of variantesDisponibles) {
      nextMapa[v.detalle] = "";
    }
    setCantidadesPorColor(nextMapa);
    setCantidadLote("0");
    setFilasInsumos((prev) => recalcularInsumos(0, true, nextMapa, true, prev));
  };

  const handleCantidadChange = (nuevoValor: string) => {
    const num = Math.max(0, parseInt(nuevoValor) || 0);
    setCantidadLote(nuevoValor);
    setFilasInsumos((prev) =>
      recalcularInsumos(num, false, cantidadesPorColor, true, prev)
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className="bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-xs min-h-[38px] sm:min-h-0 px-3 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
        title="Editar datos de este lote"
      >
        <Pencil className="w-3.5 h-3.5" />
        Editar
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
                    Editar Lote Asignado
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Ajusta taller, colores, unidades, precio, fechas o insumos entregados.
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

              <form
                action={async (formData) => {
                  if (!tallerId) {
                    toast.error("Selecciona un taller para este lote.");
                    return;
                  }
                  const coloresStr =
                    !asignacion.esReproceso && usarPorColor
                      ? variantesDisponibles
                          .map((v) => ({
                            detalle: v.detalle,
                            cant: Math.max(
                              0,
                              parseInt(cantidadesPorColor[v.detalle] || "0") || 0
                            ),
                          }))
                          .filter((x) => x.cant > 0)
                          .map((x) => `${x.cant}x ${x.detalle}`)
                          .join(", ")
                      : "";

                  formData.set("cantidadAsignada", String(cantPrendasNum));
                  formData.set("coloresAsignados", coloresStr);
                  formData.set(
                    "insumosEntregados",
                    formatearInsumosEntregadosLote(filasInsumos)
                  );
                  setIsPending(true);
                  const res = await updateAsignacion(asignacion.id, formData);
                  setIsPending(false);
                  if (res?.error) {
                    toast.error(res.error);
                  } else {
                    toast.success("Lote actualizado correctamente.");
                    setIsOpen(false);
                  }
                }}
                className="p-5 sm:p-6 space-y-5"
              >
                {mostrarPrecios && totalAbonado > 0 && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      Este lote ya tiene abonos por{" "}
                      <strong>${Math.round(totalAbonado).toLocaleString("es-CO")}</strong>. El
                      nuevo total no puede ser inferior a ese valor.
                    </span>
                  </div>
                )}

                <input type="hidden" name="cantidadAsignada" value={String(cantPrendasNum)} />

                <PrendasLoteSection
                  variantesDisponibles={variantesDisponibles}
                  cantidadesPorColor={cantidadesPorColor}
                  usarPorColor={usarPorColor}
                  esReproceso={asignacion.esReproceso}
                  cantidadLote={cantidadLote}
                  cantPrendasNum={cantPrendasNum}
                  maxPermitido={maxPermitido}
                  labelTotal="Total del lote"
                  onToggleModo={() => {
                    const nextModo = !usarPorColor;
                    setUsarPorColor(nextModo);
                    const targetTotal = nextModo
                      ? variantesDisponibles.reduce(
                          (sum, v) =>
                            sum +
                            Math.max(
                              0,
                              parseInt(cantidadesPorColor[v.detalle] || "0") || 0
                            ),
                          0
                        )
                      : cantPrendasNum > 0
                        ? cantPrendasNum
                        : asignacion.cantidadAsignada;
                    setCantidadLote(String(targetTotal));
                    setFilasInsumos((prev) =>
                      recalcularInsumos(
                        targetTotal,
                        nextModo,
                        cantidadesPorColor,
                        true,
                        prev
                      )
                    );
                  }}
                  onChangeColor={handleChangeColor}
                  onChangeCantidadGlobal={handleCantidadChange}
                  onAsignarTodo={handleAsignarTodoColores}
                  onLimpiar={handleLimpiarColores}
                />

                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-black inline-flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span>Taller y condiciones</span>
                  </h4>

                  <div
                    className={`grid grid-cols-1 ${mostrarPrecios ? "sm:grid-cols-2" : ""} gap-4`}
                  >
                    <TallerSelectField
                      talleres={talleres}
                      tallerId={tallerId}
                      onChange={setTallerId}
                    />

                    {mostrarPrecios ? (
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1">
                          Precio Unitario Confección <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="number"
                          name="precioUnitario"
                          required
                          min={0}
                          step="1"
                          value={precioUnitario}
                          onChange={(e) => setPrecioUnitario(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 text-sm py-2.5 px-3 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                        />
                        {precioUnitNum > 0 && cantPrendasNum > 0 && (
                          <p className="text-[11px] font-semibold text-slate-500 mt-1">
                            Total confección:{" "}
                            <strong className="text-slate-700">
                              ${Math.round(precioUnitNum * cantPrendasNum).toLocaleString("es-CO")}
                            </strong>
                          </p>
                        )}
                      </div>
                    ) : (
                      <input
                        type="hidden"
                        name="precioUnitario"
                        value={asignacion.precioUnitario}
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <DatePickerField
                      name="fechaEnvio"
                      label="Fecha de Envío"
                      value={fechaEnvio}
                      onChange={setFechaEnvio}
                      required={true}
                    />

                    <DatePickerField
                      name="fechaEntregaEsperada"
                      label="Fecha Entrega Pactada (opcional)"
                      value={fechaEntrega}
                      onChange={setFechaEntrega}
                      required={false}
                      placeholder="Sin fecha pactada"
                      showQuickPicks={true}
                    />
                  </div>
                </div>

                <InsumosLoteEditor
                  filasInsumos={filasInsumos}
                  setFilasInsumos={setFilasInsumos}
                  cantPrendasNum={cantPrendasNum}
                  insumosRef={insumos}
                  mostrarRecalcular={insumos.length > 0}
                  onRecalcular={() =>
                    setFilasInsumos(
                      recalcularInsumos(
                        cantPrendasNum,
                        usarPorColor,
                        cantidadesPorColor,
                        false,
                        []
                      )
                    )
                  }
                />

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-slate-100">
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
                    disabled={
                      isPending || cantPrendasNum <= 0 || cantPrendasNum > maxPermitido
                    }
                    className="bg-blue-600 text-white font-semibold text-sm px-6 py-2.5 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 shadow-sm cursor-pointer"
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
