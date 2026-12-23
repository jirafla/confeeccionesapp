"use client";

import { useSyncExternalStore } from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { Layers, PackageCheck } from "lucide-react";

const emptySubscribe = () => () => {};

export default function DashboardCharts({
  lotesPorEstado,
  datosProduccion,
}: {
  lotesPorEstado: { name: string; value: number; fill: string }[];
  datosProduccion: { name: string; total: number; pagado: number }[];
}) {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isMounted) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] h-[330px] flex flex-col gap-4">
          <div className="h-4 w-40 rounded-md skeleton-shimmer" />
          <div className="flex-1 w-full rounded-xl skeleton-shimmer" />
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] h-[330px] flex flex-col gap-4">
          <div className="h-4 w-48 rounded-md skeleton-shimmer" />
          <div className="flex-1 w-full rounded-xl skeleton-shimmer" />
        </div>
      </div>
    );
  }

  const totalOrdenes = lotesPorEstado.reduce((a, b) => a + b.value, 0);
  const pedidas = datosProduccion[0]?.total ?? 0;
  const recibidas = datosProduccion[0]?.pagado ?? 0;
  const pendientes = Math.max(0, pedidas - recibidas);
  const pctCumplimiento =
    pedidas > 0 ? Math.min(100, Math.round((recibidas / pedidas) * 100)) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Donut: Estado de las Órdenes */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Estado de las Órdenes
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Distribución actual entre corte, talleres y entregas
            </p>
          </div>
        </div>

        {totalOrdenes > 0 ? (
          <div className="flex-1 flex flex-col justify-center">
            <div className="relative h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={lotesPorEstado}
                    cx="50%"
                    cy="50%"
                    innerRadius={64}
                    outerRadius={92}
                    paddingAngle={3}
                    strokeWidth={0}
                    dataKey="value"
                  >
                    {lotesPorEstado.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [
                      `${Number(value ?? 0)} ${Number(value ?? 0) === 1 ? "orden" : "órdenes"}`,
                      "Cantidad",
                    ]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      boxShadow: "0 4px 12px -2px rgb(15 23 42 / 0.08)",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular leading-none">
                  {totalOrdenes}
                </span>
                <span className="text-[11px] font-semibold text-slate-400 mt-1">
                  {totalOrdenes === 1 ? "orden" : "órdenes"}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-2">
              {lotesPorEstado.map((item) => {
                const pct =
                  totalOrdenes > 0
                    ? Math.round((item.value / totalOrdenes) * 100)
                    : 0;
                return (
                  <div
                    key={item.name}
                    className="inline-flex items-center gap-1.5 text-xs"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.fill }}
                    />
                    <span className="text-slate-600 font-medium">
                      {item.name}
                    </span>
                    <span className="font-bold text-slate-900 tabular">
                      {item.value}
                    </span>
                    <span className="text-slate-400 tabular">({pct}%)</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-2.5">
              <Layers className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
              Sin órdenes en este período
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Crea una orden o cambia el mes para ver la distribución
            </p>
          </div>
        )}
      </div>

      {/* Barras: Prendas del Mes (Pedidas vs Recibidas) */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Prendas del Mes
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Comparativo de prendas pedidas vs. recibidas buenas
            </p>
          </div>
          {pedidas > 0 && (
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold tabular shrink-0 ${
                pctCumplimiento >= 100
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80"
                  : "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200/80"
              }`}
            >
              {pctCumplimiento}% recibidas
            </span>
          )}
        </div>

        {pedidas > 0 ? (
          <div className="flex-1 flex flex-col justify-between gap-3">
            {/* Resumen de cumplimiento */}
            <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-3 space-y-2">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Pedidas
                  </p>
                  <p className="text-sm font-extrabold text-slate-900 tabular mt-0.5">
                    {pedidas.toLocaleString("es-CO")}
                  </p>
                </div>
                <div className="border-x border-slate-200/80">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                    Recibidas
                  </p>
                  <p className="text-sm font-extrabold text-blue-700 tabular mt-0.5">
                    {recibidas.toLocaleString("es-CO")}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Pendientes
                  </p>
                  <p className="text-sm font-extrabold text-slate-700 tabular mt-0.5">
                    {pendientes.toLocaleString("es-CO")}
                  </p>
                </div>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    pctCumplimiento >= 100 ? "bg-emerald-500" : "bg-blue-600"
                  }`}
                  style={{ width: `${pctCumplimiento}%` }}
                />
              </div>
            </div>

            <div className="h-[185px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={datosProduccion}
                  margin={{ top: 6, right: 12, left: -8, bottom: 0 }}
                  barSize={44}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#f1f5f9"
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(241, 245, 249, 0.55)" }}
                    formatter={(value, name) => [
                      `${Number(value ?? 0).toLocaleString("es-CO")} uds`,
                      String(name ?? ""),
                    ]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      boxShadow: "0 4px 12px -2px rgb(15 23 42 / 0.08)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="total"
                    name="Pedidas"
                    fill="#e2e8f0"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="pagado"
                    name="Recibidas"
                    fill="#2563eb"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-2.5">
              <PackageCheck className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
              Sin movimiento en este mes
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Las prendas pedidas y recibidas aparecerán aquí
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
