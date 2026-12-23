"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createAsignacion } from "@/app/actions/asignacionActions";
import { toast } from "sonner";
import { Factory, X, Plus } from "lucide-react";
import {
  FilaInsumoLote,
  InsumoItem,
  VarianteDisponible,
  construirFilasInsumosLote,
  construirFilasInsumosPorColorLote,
  formatearInsumosEntregadosLote,
} from "@/lib/ordenes";
import { TallerConCarga } from "@/lib/talleres";
import ModalPortal from "@/components/ModalPortal";
import DatePickerField from "@/components/DatePickerField";
import {
  InsumosLoteEditor,
  PrendasLoteSection,
  TallerSelectField,
} from "./LoteFormSections";

export default function AsignarTallerModal({
  ordenId,
  talleres,
  pendientes,
  isFirst = false,
  mostrarPrecios = true,
  insumos = [],
  variantesOrden = [],
  variantesDisponibles = [],
  insumosOverrides = {},
  defaultOpen = false,
  hideTrigger = false,
  onCloseModal,
}: {
  ordenId: string;
  talleres: TallerConCarga[];
  pendientes: number;
  isFirst?: boolean;
  mostrarPrecios?: boolean;
  insumos?: InsumoItem[];
  variantesOrden?: { cantidad: number | null; detalle: string }[];
  variantesDisponibles?: VarianteDisponible[];
  insumosOverrides?: Record<string, string>;
  defaultOpen?: boolean;
  hideTrigger?: boolean;
  onCloseModal?: () => void;
}) {
  const router = useRouter();

  const totalDispColores = variantesDisponibles.reduce(
    (sum, v) => sum + v.disponible,
    0
  );
  const debeUsarPorColorInicial = () =>
    variantesDisponibles.some((v) => v.disponible > 0) &&
    totalDispColores > 0 &&
    totalDispColores <= pendientes;

  const construirMapaInicialColores = () => {
    const mapa: Record<string, string> = {};
    const llenarDisponibles = totalDispColores > 0 && totalDispColores <= pendientes;
    for (const v of variantesDisponibles) {
      mapa[v.detalle] = llenarDisponibles && v.disponible > 0 ? String(v.disponible) : "";
    }
    return mapa;
  };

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

    const manualById = new Map(
      filasPrevias.filter((f) => f.editadoManual).map((f) => [f.id, f])
    );
    const extras = filasPrevias.filter((f) => f.id.startsWith("extra-"));
    return [...autoFilas.map((af) => manualById.get(af.id) || af), ...extras];
  };

  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isPending, setIsPending] = useState(false);
  const [tallerId, setTallerId] = useState("");
  const [usarPorColor, setUsarPorColor] = useState(() => debeUsarPorColorInicial());
  const [cantidadesPorColor, setCantidadesPorColor] = useState<Record<string, string>>(
    () => (defaultOpen ? construirMapaInicialColores() : {})
  );
  const [cantidadLote, setCantidadLote] = useState<string>(() => {
    if (!defaultOpen) return String(pendientes);
    const porColorInit = debeUsarPorColorInicial();
    if (!porColorInit) return String(pendientes);
    const mapaInit = construirMapaInicialColores();
    return String(
      variantesDisponibles.reduce(
        (sum, v) => sum + (parseInt(mapaInit[v.detalle] || "0") || 0),
        0
      )
    );
  });
  const [precioUnitario, setPrecioUnitario] = useState("");
  const [fechaEnvio, setFechaEnvio] = useState(() => new Date().toISOString().split("T")[0]);
  const [fechaEntregaEsperada, setFechaEntregaEsperada] = useState("");
  const [filasInsumos, setFilasInsumos] = useState<FilaInsumoLote[]>(() => {
    if (!defaultOpen) return [];
    const porColorInit = debeUsarPorColorInicial();
    const mapaInit = construirMapaInicialColores();
    const totalInit = porColorInit
      ? variantesDisponibles.reduce(
          (sum, v) => sum + (parseInt(mapaInit[v.detalle] || "0") || 0),
          0
        )
      : pendientes;
    return recalcularInsumos(totalInit, porColorInit, mapaInit, false, []);
  });

  const cerrarModal = () => {
    if (isPending) return;
    setIsOpen(false);
    onCloseModal?.();
  };

  const abrirModal = () => {
    const porColorInit = debeUsarPorColorInicial();
    const mapaInit = construirMapaInicialColores();
    const totalInit = porColorInit
      ? variantesDisponibles.reduce(
          (sum, v) => sum + (parseInt(mapaInit[v.detalle] || "0") || 0),
          0
        )
      : pendientes;

    setTallerId("");
    setUsarPorColor(porColorInit);
    setCantidadesPorColor(mapaInit);
    setCantidadLote(String(totalInit));
    setPrecioUnitario("");
    setFechaEnvio(new Date().toISOString().split("T")[0]);
    setFechaEntregaEsperada("");
    setFilasInsumos(recalcularInsumos(totalInit, porColorInit, mapaInit, false, []));
    setIsOpen(true);
  };

  const cantPrendasNum = Math.max(0, parseInt(cantidadLote) || 0);
  const precioUnitNum = parseFloat(precioUnitario) || 0;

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
    let restante = pendientes;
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

  const handleCantidadGlobalChange = (nuevoValor: string) => {
    const num = Math.max(0, parseInt(nuevoValor) || 0);
    setCantidadLote(nuevoValor);
    setFilasInsumos((prev) =>
      recalcularInsumos(num, false, cantidadesPorColor, true, prev)
    );
  };

  const handleToggleModo = () => {
    const nextModo = !usarPorColor;
    setUsarPorColor(nextModo);
    if (!nextModo) {
      const cant = cantPrendasNum > 0 ? cantPrendasNum : pendientes;
      setCantidadLote(String(cant));
      setFilasInsumos((prev) =>
        recalcularInsumos(cant, false, cantidadesPorColor, true, prev)
      );
    } else {
      const nuevoTotal = variantesDisponibles.reduce(
        (sum, v) =>
          sum + Math.max(0, parseInt(cantidadesPorColor[v.detalle] || "0") || 0),
        0
      );
      setCantidadLote(String(nuevoTotal));
      setFilasInsumos((prev) =>
        recalcularInsumos(nuevoTotal, true, cantidadesPorColor, true, prev)
      );
    }
  };

  const hayCambiosManuales =
    filasInsumos.some((f) => f.editadoManual) || filasInsumos.length !== insumos.length;

  return (
    <>
      {!hideTrigger &&
        (isFirst ? (
          <button
            type="button"
            onClick={abrirModal}
            className="mt-6 bg-blue-600 text-white font-medium px-6 py-3 rounded-xl hover:bg-blue-700 transition-colors shadow-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Factory className="w-5 h-5" /> Asignar Primer Taller
          </button>
        ) : (
          <button
            type="button"
            onClick={abrirModal}
            className="bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold text-sm px-4 py-2 rounded-lg transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Asignar Nuevo Lote
          </button>
        ))}

      {isOpen && (
        <ModalPortal onClose={cerrarModal}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={cerrarModal}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 bg-white flex justify-between items-center p-4 sm:px-6 border-b border-slate-100">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                  <Factory className="w-5 h-5 text-blue-500" />
                  Nueva Asignación a Taller
                </h3>
                <div className="flex items-center gap-2 sm:gap-3">
                  <span className="text-[11px] sm:text-xs font-bold text-blue-600 bg-blue-50 px-2.5 sm:px-3 py-1 rounded-full shrink-0">
                    Quedan {pendientes} por asignar
                  </span>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={cerrarModal}
                    className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <form
                action={async (formData) => {
                  if (!tallerId) {
                    toast.error("Selecciona un taller para asignar el lote.");
                    return;
                  }
                  const coloresStr = usarPorColor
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
                  const res = await createAsignacion(ordenId, formData);
                  setIsPending(false);
                  if (res?.error) toast.error(res.error);
                  else {
                    toast.success("Lote asignado al taller correctamente.");
                    setIsOpen(false);
                    onCloseModal?.();
                    router.refresh();
                  }
                }}
                className="p-5 sm:p-6 space-y-5"
              >
                <input type="hidden" name="cantidadAsignada" value={String(cantPrendasNum)} />

                <PrendasLoteSection
                  variantesDisponibles={variantesDisponibles}
                  cantidadesPorColor={cantidadesPorColor}
                  usarPorColor={usarPorColor}
                  cantidadLote={cantidadLote}
                  cantPrendasNum={cantPrendasNum}
                  maxPermitido={pendientes}
                  labelTotal="Total a asignar"
                  onToggleModo={handleToggleModo}
                  onChangeColor={handleChangeColor}
                  onChangeCantidadGlobal={handleCantidadGlobalChange}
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
                          value={precioUnitario}
                          onChange={(e) => setPrecioUnitario(e.target.value)}
                          placeholder="Ej. 3500"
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
                      <input type="hidden" name="precioUnitario" value="0" />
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
                      value={fechaEntregaEsperada}
                      onChange={setFechaEntregaEsperada}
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
                  mostrarRecalcular={hayCambiosManuales}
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
                    onClick={cerrarModal}
                    className="px-4 py-2.5 font-semibold text-sm text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isPending || cantPrendasNum <= 0 || cantPrendasNum > pendientes}
                    className="bg-blue-600 text-white font-semibold text-sm px-6 py-2.5 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 shadow-sm cursor-pointer"
                  >
                    {isPending ? "Guardando..." : `Asignar ${cantPrendasNum} Prendas`}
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
