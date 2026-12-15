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
  Legend,
} from "recharts";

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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-[330px] flex items-center justify-center">
          <div className="w-full h-full bg-slate-50/70 rounded-xl animate-pulse flex items-center justify-center text-xs text-slate-400">
            Cargando gráficos...
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-[330px] flex items-center justify-center">
          <div className="w-full h-full bg-slate-50/70 rounded-xl animate-pulse flex items-center justify-center text-xs text-slate-400">
            Cargando gráficos...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <h3 className="text-sm font-bold text-slate-900 mb-6">
          Estado de las Órdenes
        </h3>
        <div className="h-[250px] w-full">
          {lotesPorEstado.reduce((a, b) => a + b.value, 0) > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={lotesPorEstado}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {lotesPorEstado.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [
                    `${Number(value ?? 0)} órdenes`,
                    "Cantidad",
                  ]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "none",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(value) => (
                    <span className="text-slate-700 text-xs font-semibold">
                      {value}
                    </span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400 text-sm">
              Sin datos
            </div>
          )}
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <h3 className="text-sm font-bold text-slate-900 mb-6">
          Prendas del Mes (Pedidas vs Recibidas)
        </h3>
        <div className="h-[250px] w-full">
          {datosProduccion[0].total > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={datosProduccion}
                margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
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
                  tick={{ fill: "#64748b", fontSize: 12 }}
                />
                <Tooltip
                  cursor={{ fill: "transparent" }}
                  formatter={(value, name) => [
                    `${Number(value ?? 0).toLocaleString("es-CO")} uds`,
                    String(name ?? ""),
                  ]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "none",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(value) => (
                    <span className="text-slate-700 text-xs font-semibold">
                      {value}
                    </span>
                  )}
                />
                <Bar
                  dataKey="total"
                  name="Prendas Pedidas"
                  fill="#cbd5e1"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="pagado"
                  name="Prendas Recibidas"
                  fill="#3b82f6"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400 text-sm">
              Sin datos en este mes
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
