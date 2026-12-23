"use client";

import { Package, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { FilaInsumoLote, InsumoItem, VarianteDisponible } from "@/lib/ordenes";
import { TallerConCarga } from "@/lib/talleres";
import TallerSearchSelect from "@/components/TallerSearchSelect";

export function TallerSelectField({
  talleres,
  tallerId,
  onChange,
}: {
  talleres: TallerConCarga[];
  tallerId: string;
  onChange: (id: string) => void;
}) {
  return (
    <TallerSearchSelect
      name="tallerId"
      label="Seleccionar Taller"
      talleres={talleres}
      value={tallerId}
      onChange={onChange}
      placeholder="Buscar y seleccionar taller..."
      required={true}
      showWorkloadSummary={true}
    />
  );
}

export function PrendasLoteSection({
  variantesDisponibles,
  cantidadesPorColor,
  usarPorColor,
  esReproceso = false,
  cantidadLote,
  cantPrendasNum,
  maxPermitido,
  labelTotal = "Total a asignar",
  onToggleModo,
  onChangeColor,
  onChangeCantidadGlobal,
  onAsignarTodo,
  onLimpiar,
}: {
  variantesDisponibles: VarianteDisponible[];
  cantidadesPorColor: Record<string, string>;
  usarPorColor: boolean;
  esReproceso?: boolean;
  cantidadLote: string;
  cantPrendasNum: number;
  maxPermitido: number;
  labelTotal?: string;
  onToggleModo: () => void;
  onChangeColor: (detalle: string, valor: string) => void;
  onChangeCantidadGlobal: (valor: string) => void;
  onAsignarTodo: () => void;
  onLimpiar: () => void;
}) {
  const tieneColores = !esReproceso && variantesDisponibles.length > 0;
  const modoColorActivo = tieneColores && usarPorColor;
  const hayAlgunaCantidad = variantesDisponibles.some(
    (v) => (parseInt(cantidadesPorColor[v.detalle] || "0") || 0) > 0
  );
  const excedeMax = cantPrendasNum > maxPermitido;
  const restantesDespues = Math.max(0, maxPermitido - cantPrendasNum);

  return (
    <div className="rounded-2xl bg-slate-50/80 border border-slate-200/80 p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-black inline-flex items-center justify-center shrink-0">
              1
            </span>
            <span>
              {modoColorActivo ? "Distribución por Color / Talla" : "Cantidad de Prendas"}
            </span>
          </h4>
          <p className="text-xs text-slate-500 mt-0.5 pl-7">
            {modoColorActivo
              ? "Define cuántas prendas de cada color lleva este taller."
              : tieneColores
                ? "Asignación global sin discriminar por color."
                : esReproceso
                  ? `Prendas a enviar a reproceso (máx. ${maxPermitido} uds).`
                  : `Define cuántas prendas lleva este taller (máx. ${maxPermitido} uds).`}
          </p>
        </div>

        {tieneColores && (
          <div className="flex flex-wrap items-center gap-1.5 pl-7 sm:pl-0">
            {modoColorActivo && (
              <button
                type="button"
                onClick={onAsignarTodo}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
              >
                Todo
              </button>
            )}
            {modoColorActivo && hayAlgunaCantidad && (
              <button
                type="button"
                onClick={onLimpiar}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
              >
                Limpiar
              </button>
            )}
            <button
              type="button"
              onClick={onToggleModo}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-200/70 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
            >
              {modoColorActivo ? "Cantidad global" : "Por color / talla"}
            </button>
          </div>
        )}
      </div>

      {modoColorActivo ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {variantesDisponibles.map((v) => {
              const valStr = cantidadesPorColor[v.detalle] ?? "";
              const valNum = parseInt(valStr) || 0;
              const sinCupo = v.disponible === 0 && valNum === 0;
              const superaDisp = valNum > v.disponible;
              return (
                <div
                  key={v.detalle}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-sm transition-colors ${
                    sinCupo
                      ? "bg-slate-100/60 border-slate-200/60 opacity-55"
                      : superaDisp
                        ? "bg-rose-50/40 border-rose-300"
                        : valNum > 0
                          ? "bg-white border-blue-300/90 ring-1 ring-blue-100/80 shadow-2xs"
                          : "bg-white/90 border-slate-200/80"
                  }`}
                >
                  <div className="min-w-0">
                    <p
                      className="font-bold text-slate-900 truncate text-xs sm:text-sm"
                      title={v.detalle}
                    >
                      {v.detalle}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Disp.: <strong className="text-slate-700">{v.disponible}</strong>{" "}
                      <span className="text-slate-400">/ {v.totalOrden}</span>
                    </p>
                    {superaDisp && (
                      <p className="text-[10px] font-bold text-rose-600">
                        Supera disp. ({v.disponible})
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={Math.max(v.disponible, valNum)}
                      disabled={sinCupo}
                      value={valStr}
                      onChange={(e) => onChangeColor(v.detalle, e.target.value)}
                      placeholder="0"
                      className="w-16 sm:w-20 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs sm:text-sm font-black text-center text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none disabled:bg-slate-100"
                    />
                    {v.disponible > 0 && valNum !== v.disponible && (
                      <button
                        type="button"
                        onClick={() => onChangeColor(v.detalle, String(v.disponible))}
                        className="text-[10px] font-bold text-blue-600 hover:bg-blue-50 px-1.5 py-1 rounded cursor-pointer"
                      >
                        Todo
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className={`rounded-xl px-3.5 py-2.5 border flex flex-wrap items-center justify-between gap-2 ${
              excedeMax
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : cantPrendasNum === 0
                  ? "bg-amber-50/70 border-amber-200/80 text-amber-900"
                  : "bg-blue-50/80 border-blue-200/70 text-blue-950"
            }`}
          >
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <Package className="w-4 h-4 shrink-0" />
              <span className="font-semibold">{labelTotal}:</span>
              <strong className="font-black">
                {cantPrendasNum} {cantPrendasNum === 1 ? "prenda" : "prendas"}
              </strong>
            </div>
            <span
              className={`text-[11px] sm:text-xs font-semibold ${
                excedeMax
                  ? "text-rose-700 font-bold"
                  : cantPrendasNum === 0
                    ? "text-amber-800"
                    : restantesDespues === 0
                      ? "text-emerald-700 font-bold"
                      : "text-blue-700"
              }`}
            >
              {excedeMax
                ? `Supera el máx. disponible (${maxPermitido} uds)`
                : cantPrendasNum === 0
                  ? "Ingresa unidades en al menos un color"
                  : restantesDespues === 0
                    ? "Completa todas las disponibles"
                    : `Quedarán ${restantesDespues} por asignar`}
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1}
              max={maxPermitido}
              value={cantidadLote}
              onChange={(e) => onChangeCantidadGlobal(e.target.value)}
              placeholder="0"
              className={`w-full sm:w-44 rounded-xl border text-sm font-black py-2.5 px-3 outline-none transition-colors ${
                excedeMax
                  ? "border-rose-300 bg-rose-50/50 text-rose-900 focus:ring-2 focus:ring-rose-200"
                  : "border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              }`}
            />
            <span className="text-xs font-semibold text-slate-500">
              Máx: {maxPermitido} uds
            </span>
            {cantPrendasNum !== maxPermitido && maxPermitido > 0 && (
              <button
                type="button"
                onClick={() => onChangeCantidadGlobal(String(maxPermitido))}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                Todo ({maxPermitido})
              </button>
            )}
          </div>
          <p
            className={`text-[11px] font-semibold ${
              excedeMax
                ? "text-rose-600 font-bold"
                : cantPrendasNum === 0
                  ? "text-amber-700"
                  : restantesDespues === 0
                    ? "text-emerald-700 font-bold"
                    : "text-slate-500"
            }`}
          >
            {excedeMax
              ? `Supera el máximo disponible de ${maxPermitido} prendas.`
              : cantPrendasNum === 0
                ? "Ingresa al menos 1 prenda para continuar."
                : restantesDespues > 0
                  ? `Quedarán ${restantesDespues} por asignar`
                  : "Completa todas las disponibles"}
          </p>
        </div>
      )}
    </div>
  );
}

export function InsumosLoteEditor({
  filasInsumos,
  setFilasInsumos,
  cantPrendasNum,
  insumosRef,
  mostrarRecalcular,
  onRecalcular,
}: {
  filasInsumos: FilaInsumoLote[];
  setFilasInsumos: (filas: FilaInsumoLote[]) => void;
  cantPrendasNum: number;
  insumosRef: InsumoItem[];
  mostrarRecalcular: boolean;
  onRecalcular: () => void;
}) {
  return (
    <div className="pt-4 border-t border-slate-100 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-black inline-flex items-center justify-center shrink-0">
              3
            </span>
            <span className="inline-flex items-center gap-1.5">
              Insumos a Entregar para {cantPrendasNum}{" "}
              {cantPrendasNum === 1 ? "prenda" : "prendas"}
              <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            </span>
          </h4>
          <p className="text-xs text-slate-500 mt-0.5 pl-7">
            Se calculan según la cantidad y colores de este lote. Puedes editarlos o agregar otros.
          </p>
        </div>
        {insumosRef.length > 0 && mostrarRecalcular && (
          <button
            type="button"
            onClick={onRecalcular}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Recalcular ({cantPrendasNum} uds)
          </button>
        )}
      </div>

      {filasInsumos.length === 0 ? (
        <div className="text-xs text-slate-400 bg-slate-50 border border-slate-200 border-dashed rounded-xl p-4 text-center">
          No hay insumos registrados para este lote. Puedes agregar uno con el botón de abajo.
        </div>
      ) : (
        <div className="bg-slate-50/70 rounded-xl border border-slate-200/90 divide-y divide-slate-200/70 overflow-hidden">
          <div className="grid grid-cols-12 gap-2 px-3.5 py-2 bg-slate-100/80 text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            <div className="col-span-6 sm:col-span-7">Insumo / Detalle</div>
            <div className="col-span-5 sm:col-span-4 text-center">Cantidad a Entregar</div>
            <div className="col-span-1"></div>
          </div>

          {filasInsumos.map((fila, idx) => {
            const baseUds = fila.prendasBase ?? cantPrendasNum;
            const esperadoAuto =
              fila.consumoUnitario !== null
                ? Number((baseUds * fila.consumoUnitario).toFixed(2))
                : null;
            const valorActual = parseFloat(fila.cantidad) || 0;
            const fueModificado =
              fila.editadoManual && esperadoAuto !== null && valorActual !== esperadoAuto;

            return (
              <div
                key={fila.id}
                className="grid grid-cols-12 gap-2 items-center px-3 sm:px-3.5 py-2.5 bg-white"
              >
                <div className="col-span-6 sm:col-span-7 min-w-0">
                  <input
                    type="text"
                    value={fila.nombre}
                    onChange={(e) => {
                      const next = [...filasInsumos];
                      next[idx] = { ...fila, nombre: e.target.value };
                      setFilasInsumos(next);
                    }}
                    placeholder="Nombre del insumo (ej. Botón, Hilo...)"
                    className="w-full font-semibold text-slate-800 bg-transparent border border-transparent focus:border-slate-200 focus:bg-slate-50 rounded-lg px-2 py-1 text-xs sm:text-sm outline-none truncate"
                  />
                  {fila.consumoUnitario !== null && baseUds > 0 && (
                    <span className="block text-[10px] font-semibold text-slate-400 px-2 -mt-0.5">
                      {fila.consumoUnitario} {fila.unidad}/prenda × {baseUds} uds ={" "}
                      {esperadoAuto} {fila.unidad}
                    </span>
                  )}
                </div>

                <div className="col-span-5 sm:col-span-4 flex items-center justify-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={fila.cantidad}
                    onChange={(e) => {
                      const next = [...filasInsumos];
                      next[idx] = {
                        ...fila,
                        cantidad: e.target.value,
                        editadoManual: true,
                      };
                      setFilasInsumos(next);
                    }}
                    placeholder="0"
                    className={`w-20 sm:w-24 rounded-lg border px-2 py-1.5 text-xs sm:text-sm font-black text-center outline-none transition-all ${
                      fueModificado
                        ? "border-amber-400 bg-amber-50/70 text-amber-900 focus:ring-2 focus:ring-amber-200"
                        : "border-slate-200 bg-slate-50 text-indigo-700 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                    }`}
                  />
                  {fila.consumoUnitario === null ? (
                    <select
                      value={fila.unidad}
                      onChange={(e) => {
                        const next = [...filasInsumos];
                        next[idx] = { ...fila, unidad: e.target.value };
                        setFilasInsumos(next);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1.5 text-xs font-bold text-slate-600 outline-none"
                    >
                      <option value="uds">uds</option>
                      <option value="cm">cm</option>
                      <option value="m">m</option>
                    </select>
                  ) : (
                    <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-md shrink-0">
                      {fila.unidad}
                    </span>
                  )}
                </div>

                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setFilasInsumos(filasInsumos.filter((_, i) => i !== idx))}
                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    title="Quitar insumo de este lote"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() =>
          setFilasInsumos([
            ...filasInsumos,
            {
              id: `extra-${Date.now()}`,
              nombre: "",
              unidad: "uds",
              consumoUnitario: null,
              cantidad: "",
              editadoManual: true,
            },
          ])
        }
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" /> Agregar insumo adicional
      </button>
    </div>
  );
}
