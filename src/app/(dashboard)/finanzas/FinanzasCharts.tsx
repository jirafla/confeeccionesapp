"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmtDinero } from "@/lib/finanzas";

const emptySubscribe = () => () => {};

function fmtEjeY(value: number) {
  if (value === 0) return "$0";
  if (Math.abs(value) >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(value) >= 1_000) {
    return `$${Math.round(value / 1_000)}k`;
  }
  return `$${Math.round(value)}`;
}

export default function FinanzasCharts({
  flujo6Meses,
  distribucionEgresosMes,
  nombrePeriodo,
}: {
  flujo6Meses: { name: string; ingresos: number; egresos: number }[];
  distribucionEgresosMes: { name: string; value: number; fill: string }[];
  nombrePeriodo: string;
}) {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isMounted) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80 h-[330px] flex items-center justify-center">
          <div className="w-full h-full bg-slate-50/70 rounded-xl animate-pulse flex items-center justify-center text-xs text-slate-400">
            Cargando gráficos...
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80 h-[330px] flex items-center justify-center">
          <div className="w-full h-full bg-slate-50/70 rounded-xl animate-pulse flex items-center justify-center text-xs text-slate-400">
            Cargando gráficos...
          </div>
        </div>
      </div>
    );
  }

  const hayMovimiento6Meses = flujo6Meses.some(
    (m) => m.ingresos > 0 || m.egresos > 0
  );
  const totalEgresosMes = distribucionEgresosMes.reduce((s, d) => s + d.value, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Gráfico 1: Flujo de Caja 6 meses */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200/80">
        <div className="flex items-center justify-between gap-2 mb-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Flujo de Caja (Últimos 6 Meses)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Cobros a clientes vs. pagos a talleres y gastos
            </p>
          </div>
        </div>
        <div className="h-[250px] w-full">
          {hayMovimiento6Meses ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={flujo6Meses}
                margin={{ top: 8, right: 12, left: -8, bottom: 5 }}
                barGap={4}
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
                  interval={0}
                  padding={{ left: 6, right: 6 }}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={fmtEjeY}
                  width={46}
                  tick={{ fill: "#64748b", fontSize: 10 }}
                />
                <Tooltip
                  cursor={{ fill: "rgba(241, 245, 249, 0.5)" }}
                  formatter={(value, name) => [
                    fmtDinero(Number(value ?? 0)),
                    String(name ?? ""),
                  ]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    boxShadow: "0 4px 12px -2px rgb(15 23 42 / 0.08)",
                    fontSize: "12px",
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={34}
                  formatter={(value) => (
                    <span className="text-slate-700 text-xs font-semibold">
                      {value}
                    </span>
                  )}
                />
                <Bar
                  dataKey="ingresos"
                  name="Ingresos"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="egresos"
                  name="Egresos"
                  fill="#f43f5e"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400 text-sm text-center px-4">
              Aún no hay movimientos de caja en este período de 6 meses.
            </div>
          )}
        </div>
      </div>

      {/* Gráfico 2: Distribución de egresos del mes */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200/80">
        <div className="flex items-center justify-between gap-2 mb-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Distribución de Egresos ({nombrePeriodo})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Total egresos del mes: {fmtDinero(totalEgresosMes)}
            </p>
          </div>
        </div>
        <div className="h-[250px] w-full">
          {totalEgresosMes > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distribucionEgresosMes}
                  cx="50%"
                  cy="48%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {distribucionEgresosMes.map((entry, idx) => (
                    <Cell key={`egreso-${idx}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => {
                    const num = Number(value ?? 0);
                    const pct =
                      totalEgresosMes > 0
                        ? ` (${Math.round((num / totalEgresosMes) * 100)}%)`
                        : "";
                    return [`${fmtDinero(num)}${pct}`, String(name ?? "")];
                  }}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    boxShadow: "0 4px 12px -2px rgb(15 23 42 / 0.08)",
                    fontSize: "12px",
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={40}
                  formatter={(value) => (
                    <span className="text-slate-700 text-xs font-semibold">
                      {value}
                    </span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400 text-sm text-center px-4">
              Sin pagos a talleres ni gastos operativos en {nombrePeriodo.toLowerCase()}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
