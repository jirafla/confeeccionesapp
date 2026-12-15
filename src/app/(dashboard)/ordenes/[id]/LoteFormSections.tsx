"use client";

import { Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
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

export function ColoresLoteSection({
  variantesDisponibles,
  cantidadesPorColor,
  usarPorColor,
  onToggleModo,
  onChangeColor,
  onAsignarTodo,
}: {
  variantesDisponibles: VarianteDisponible[];
  cantidadesPorColor: Record<string, string>;
  usarPorColor: boolean;
  onToggleModo: () => void;
  onChangeColor: (detalle: string, valor: string) => void;
  onAsignarTodo: () => void;
}) {
  if (variantesDisponibles.length === 0) return null;

  return (
    <div className="pt-4 border-t border-slate-100 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-slate-900">
            Distribución por Color / Talla
          </h4>
          <p className="text-xs text-slate-500">
            {usarPorColor
              ? "Define cuántas prendas de cada color lleva este taller (calcula insumos al tono)."
              : "Asignación por total global sin discriminar colores."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {usarPorColor && (
            <button
              type="button"
              onClick={onAsignarTodo}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
            >
              Todo disponible
            </button>
          )}
          <button
            type="button"
            onClick={onToggleModo}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
          >
            {usarPorColor ? "Usar cantidad global" : "Especificar colores"}
          </button>
        </div>
      </div>

      {usarPorColor && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {variantesDisponibles.map((v) => {
            const valStr = cantidadesPorColor[v.detalle] ?? "";
            const valNum = parseInt(valStr) || 0;
            const sinCupo = v.disponible === 0 && valNum === 0;
            return (
              <div
                key={v.detalle}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-sm ${
                  sinCupo
                    ? "bg-slate-50/70 border-slate-100 opacity-60"
                    : "bg-slate-50 border-slate-200/80"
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
                    className="w-16 sm:w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs sm:text-sm font-black text-center text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none disabled:bg-slate-100"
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
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Insumos a Entregar para {cantPrendasNum}{" "}
            {cantPrendasNum === 1 ? "prenda" : "prendas"}
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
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
