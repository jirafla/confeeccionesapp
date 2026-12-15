"use client";

import { useState } from "react";
import { toast } from "sonner";
import { guardarCostosMateriales } from "@/app/actions/ordenesActions";
import { Calculator, Save, Sparkles, TrendingUp } from "lucide-react";
import { getInsumoUnidadLabel, parseCostosMateriales } from "@/lib/ordenes";

type Tela = { nombre: string; tipo: string; promedio: number };
type Insumo = { nombre: string; tipo: string; unidadMedida?: "cm" | "m"; cantidad: number };

export default function CalculadoraCostos({
  ordenId,
  telas,
  insumos,
  costoCorte,
  costoConfeccion,
  cantidadBuenas,
  costosGuardados,
  costosSugeridos = null,
  origenSugeridos = null,
}: {
  ordenId: string;
  telas: Tela[];
  insumos: Insumo[];
  costoCorte: number;
  costoConfeccion: number;
  cantidadBuenas: number;
  costosGuardados: string | null;
  costosSugeridos?: string | null;
  origenSugeridos?: string | null;
}) {
  const hayGuardados = Boolean(costosGuardados);
  const initial = parseCostosMateriales(hayGuardados ? costosGuardados : costosSugeridos);
  const preloadActivo =
    !hayGuardados &&
    Boolean(costosSugeridos) &&
    (Object.keys(initial.telas).length > 0 ||
      Object.keys(initial.insumos).length > 0 ||
      (initial.precioVenta || 0) > 0);

  const [preciosTelas, setPreciosTelas] = useState<Record<string, number>>(initial.telas);
  const [preciosInsumos, setPreciosInsumos] = useState<Record<string, number>>(initial.insumos);
  const [precioVenta, setPrecioVenta] = useState<number>(initial.precioVenta || 0);
  const [usandoSugeridos, setUsandoSugeridos] = useState<boolean>(preloadActivo);
  const [isPending, setIsPending] = useState(false);
  const [hasChanges, setHasChanges] = useState<boolean>(preloadActivo);

  const handleSave = async () => {
    setIsPending(true);
    const payload = {
      telas: preciosTelas,
      insumos: preciosInsumos,
      ...(precioVenta > 0 ? { precioVenta } : {}),
    };
    const res = await guardarCostosMateriales(ordenId, JSON.stringify(payload));
    setIsPending(false);
    if (res?.error) {
      toast.error(res.error);
    } else {
      setHasChanges(false);
      setUsandoSugeridos(false);
      toast.success("Análisis de costos y rentabilidad guardado");
    }
  };

  const handleLimpiarSugeridos = () => {
    setPreciosTelas({});
    setPreciosInsumos({});
    setPrecioVenta(0);
    setUsandoSugeridos(false);
    setHasChanges(true);
  };

  const fmt = (val: number) =>
    new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);

  const totalCorte = costoCorte;
  const unitarioCorte = cantidadBuenas > 0 ? totalCorte / cantidadBuenas : 0;

  const totalConfeccion = costoConfeccion;
  const unitarioConfeccion = cantidadBuenas > 0 ? totalConfeccion / cantidadBuenas : 0;

  const unitarioTelas = telas.reduce(
    (sum, t) => sum + t.promedio * (preciosTelas[t.nombre] || 0),
    0
  );
  const unitarioInsumos = insumos.reduce(
    (sum, i) => sum + i.cantidad * (preciosInsumos[i.nombre] || 0),
    0
  );

  const unitarioTotal =
    unitarioCorte + unitarioConfeccion + unitarioTelas + unitarioInsumos;
  const granTotal = unitarioTotal * cantidadBuenas;

  const tienePrecioVenta = precioVenta > 0;
  const utilidadUnitaria = tienePrecioVenta ? precioVenta - unitarioTotal : 0;
  const margenPorcentaje = tienePrecioVenta
    ? (utilidadUnitaria / precioVenta) * 100
    : 0;
  const ingresoTotal = precioVenta * cantidadBuenas;
  const utilidadTotal = utilidadUnitaria * cantidadBuenas;

  const inputCls =
    "w-28 sm:w-32 text-right border border-slate-200 bg-white rounded-lg px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-semibold";

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
            <Calculator className="w-4 h-4 text-blue-600" />
          </div>
          <h2 className="text-lg font-black text-slate-900">
            Análisis de Costos y Rentabilidad
          </h2>
          {hasChanges && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 ring-1 ring-amber-200">
              Cambios sin guardar
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className={`min-h-[40px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer ${
            hasChanges
              ? "bg-blue-600 hover:bg-blue-700 text-white"
              : "bg-slate-900 hover:bg-slate-800 text-white"
          }`}
        >
          <Save className="w-4 h-4" /> {isPending ? "Guardando..." : "Guardar Costos"}
        </button>
      </div>

      {usandoSugeridos && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-3.5 text-xs text-indigo-900">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <span>
              Precios precargados de la orden{" "}
              <strong>{origenSugeridos || "anterior"}</strong> de esta misma referencia.
              Revísalos y pulsa <strong>Guardar Costos</strong> para confirmarlos aquí.
            </span>
          </div>
          <button
            type="button"
            onClick={handleLimpiarSugeridos}
            className="text-xs font-bold text-indigo-700 hover:text-indigo-900 bg-white border border-indigo-200 px-3 py-1 rounded-lg transition-colors self-end sm:self-center shrink-0 cursor-pointer"
          >
            Limpiar
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10">
        <div className="space-y-6">
          <section>
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3">
              Mano de Obra
            </h3>
            <div className="space-y-2">
              <div className="flex justify-between items-center bg-slate-50 p-3 rounded-xl border border-slate-100">
                <span className="text-sm font-semibold text-slate-700">Corte</span>
                <span className="font-black text-slate-900">
                  {fmt(unitarioCorte)}{" "}
                  <span className="text-[10px] text-slate-400 uppercase font-bold">
                    / ud
                  </span>
                </span>
              </div>
              <div className="flex justify-between items-center bg-slate-50 p-3 rounded-xl border border-slate-100">
                <span className="text-sm font-semibold text-slate-700">Confección</span>
                <span className="font-black text-slate-900">
                  {fmt(unitarioConfeccion)}{" "}
                  <span className="text-[10px] text-slate-400 uppercase font-bold">
                    / ud
                  </span>
                </span>
              </div>
            </div>
          </section>

          {(telas.length > 0 || insumos.length > 0) && (
            <section>
              <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3">
                Materiales
              </h3>
              <div className="space-y-3">
                {telas.map((t) => {
                  const val = preciosTelas[t.nombre] || 0;
                  const unitCosto = val * t.promedio;
                  return (
                    <div
                      key={t.nombre}
                      className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-2"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {t.nombre}
                          </p>
                          <p className="text-[11px] font-bold text-slate-400 uppercase">
                            {t.tipo} · {t.promedio}m / ud
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs text-slate-500 font-semibold">$</span>
                          <input
                            type="number"
                            min="0"
                            placeholder="Precio mt"
                            value={val || ""}
                            onChange={(e) => {
                              setPreciosTelas({
                                ...preciosTelas,
                                [t.nombre]: Number(e.target.value),
                              });
                              setHasChanges(true);
                            }}
                            className={inputCls}
                          />
                        </div>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-slate-200/60">
                        <span className="text-xs text-slate-500 font-semibold">
                          Costo por prenda
                        </span>
                        <span className="text-sm font-black text-blue-700">
                          {fmt(unitCosto)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {insumos.map((i) => {
                  const val = preciosInsumos[i.nombre] || 0;
                  const unitCosto = val * i.cantidad;
                  const unidadLabel = getInsumoUnidadLabel(i);
                  return (
                    <div
                      key={i.nombre}
                      className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-2"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {i.nombre}
                          </p>
                          <p className="text-[11px] font-bold text-slate-400 uppercase">
                            {i.cantidad} {unidadLabel} / ud
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs text-slate-500 font-semibold">$</span>
                          <input
                            type="number"
                            min="0"
                            placeholder={`Precio ${unidadLabel}`}
                            value={val || ""}
                            onChange={(e) => {
                              setPreciosInsumos({
                                ...preciosInsumos,
                                [i.nombre]: Number(e.target.value),
                              });
                              setHasChanges(true);
                            }}
                            className={inputCls}
                          />
                        </div>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-slate-200/60">
                        <span className="text-xs text-slate-500 font-semibold">
                          Costo por prenda
                        </span>
                        <span className="text-sm font-black text-blue-700">
                          {fmt(unitCosto)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Precio de venta opcional para rentabilidad */}
          <section>
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3">
              Precio de Venta (Rentabilidad)
            </h3>
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 flex justify-between items-center gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  Precio venta por prenda
                </p>
                <p className="text-[11px] text-slate-500">
                  Opcional · Calcula utilidad y margen %
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs text-slate-500 font-semibold">$</span>
                <input
                  type="number"
                  min="0"
                  placeholder="Ej. 45000"
                  value={precioVenta || ""}
                  onChange={(e) => {
                    setPrecioVenta(Math.max(0, Number(e.target.value) || 0));
                    setHasChanges(true);
                  }}
                  className={inputCls}
                />
              </div>
            </div>
          </section>
        </div>

        <div>
          <div className="bg-blue-600 rounded-2xl p-6 text-white shadow-lg sticky top-24 space-y-6">
            <div>
              <h3 className="font-bold text-blue-100 mb-5 uppercase tracking-wider text-sm">
                Resumen de Costos
              </h3>

              <div className="space-y-4 mb-6">
                <div className="flex justify-between items-center">
                  <span className="text-blue-100 text-sm">Mano de Obra</span>
                  <span className="font-semibold text-lg">
                    {fmt(unitarioCorte + unitarioConfeccion)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-blue-100 text-sm">Materiales</span>
                  <span className="font-semibold text-lg">
                    {fmt(unitarioTelas + unitarioInsumos)}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-blue-500/50 space-y-2">
                <div className="flex justify-between items-end">
                  <span className="text-blue-200 text-sm font-medium">
                    Costo Total por Prenda
                  </span>
                  <span className="text-3xl font-black">{fmt(unitarioTotal)}</span>
                </div>
                {cantidadBuenas > 0 && (
                  <p className="text-right text-blue-200 text-xs font-semibold">
                    Basado en {cantidadBuenas} prendas buenas
                  </p>
                )}
              </div>

              <div className="mt-5 p-4 bg-white/10 rounded-xl">
                <div className="flex justify-between items-center">
                  <span className="text-blue-100 text-sm font-semibold">
                    Inversión Total Producción
                  </span>
                  <span className="text-xl font-black">{fmt(granTotal)}</span>
                </div>
              </div>
            </div>

            {tienePrecioVenta && (
              <div className="pt-5 border-t border-blue-500/50 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-blue-100 uppercase tracking-wider text-xs flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4" />
                    Rentabilidad Estimada
                  </h4>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                      utilidadUnitaria >= 0
                        ? "bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-300/40"
                        : "bg-rose-400/20 text-rose-100 ring-1 ring-rose-300/40"
                    }`}
                  >
                    Margen {margenPorcentaje.toFixed(1)}%
                  </span>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-blue-100">Precio de venta / ud</span>
                    <span className="font-bold">{fmt(precioVenta)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-blue-100">Utilidad por prenda</span>
                    <span
                      className={`font-black ${
                        utilidadUnitaria >= 0 ? "text-emerald-200" : "text-rose-200"
                      }`}
                    >
                      {fmt(utilidadUnitaria)}
                    </span>
                  </div>
                </div>

                {cantidadBuenas > 0 && (
                  <div className="p-4 bg-slate-900/25 rounded-xl space-y-2">
                    <div className="flex justify-between items-center text-xs text-blue-100">
                      <span>Ingreso total estimado</span>
                      <span className="font-bold">{fmt(ingresoTotal)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-semibold text-blue-100">
                        Utilidad total estimada
                      </span>
                      <span
                        className={`text-xl font-black ${
                          utilidadTotal >= 0 ? "text-emerald-200" : "text-rose-200"
                        }`}
                      >
                        {fmt(utilidadTotal)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
