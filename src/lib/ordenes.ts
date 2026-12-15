// Utilidades compartidas para Órdenes de Producción (sin dependencias de servidor)

/** Nombre visible de la orden: <codigo referencia>-<consecutivo>. Ej: 5370-1 */
export function nombreOrden(orden: { consecutivo: number; referencia: { codigo: string } }) {
  return `${orden.referencia.codigo}-${orden.consecutivo}`;
}

export const ESTADOS_ORDEN: Record<string, { label: string; badge: string; dot: string }> = {
  CORTE: { label: "Corte", badge: "bg-orange-50 text-orange-700 ring-1 ring-orange-200", dot: "bg-orange-500" },
  CONFECCION: { label: "Confección", badge: "bg-blue-50 text-blue-700 ring-1 ring-blue-200", dot: "bg-blue-500" },
  ENTREGADO: { label: "Entregado", badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200", dot: "bg-emerald-500" },
};

export function estadoOrden(estado: string) {
  return ESTADOS_ORDEN[estado] ?? { label: estado, badge: "bg-slate-100 text-slate-600", dot: "bg-slate-400" };
}

/** Convierte "35x Negro M, 20x Blanco S" en [{ cantidad: 35, detalle: "Negro M" }, ...] */
export function parseVariantes(coloresDetalles: string | null | undefined) {
  return (coloresDetalles || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((linea) => {
      const m = linea.match(/^(\d+)\s*x\s*(.+)$/i);
      return m ? { cantidad: parseInt(m[1]), detalle: m[2].trim() } : { cantidad: null as number | null, detalle: linea };
    });
}

/** Fuerza la descarga de un archivo público de Supabase Storage */
export function downloadUrl(url: string) {
  return `${url}${url.includes("?") ? "&" : "?"}download=`;
}

export type TelaItem = {
  nombre: string;
  tipo: string;
  promedio: number;
};

/** Parsea el string JSON de telas de una referencia */
export function parseTelas(telasDetalles: string | null | undefined): TelaItem[] {
  if (!telasDetalles) return [];
  try {
    const parsed = JSON.parse(telasDetalles);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((t) => t && typeof t === "object")
        .map((t) => ({
          nombre: String(t.nombre || "Tela"),
          tipo: String(t.tipo || ""),
          promedio: typeof t.promedio === "number" ? t.promedio : parseFloat(t.promedio) || 0,
        }));
    }
  } catch {
    // Si no es JSON válido
  }
  return [];
}

export type InsumoItem = {
  nombre: string;
  tipo: string; // "UNIDAD" | "MEDIDA"
  unidadMedida?: "cm" | "m"; // Por defecto "cm" cuando tipo === "MEDIDA"
  cantidad: number;
  porColor?: boolean; // true por defecto ("Al tono de la prenda"), false si es "Estándar / Color único"
};

/** Devuelve la etiqueta de unidad de un insumo ("uds", "cm" o "m") */
export function getInsumoUnidadLabel(insumo: { tipo: string; unidadMedida?: string }): string {
  if (insumo.tipo === "UNIDAD") return "uds";
  return insumo.unidadMedida === "m" ? "m" : "cm";
}

/** Parsea el string JSON de insumos de una referencia */
export function parseInsumos(insumosDetalles: string | null | undefined): InsumoItem[] {
  if (!insumosDetalles) return [];
  try {
    const parsed = JSON.parse(insumosDetalles);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((i) => i && typeof i === "object")
        .map((i) => ({
          nombre: String(i.nombre || "Insumo"),
          tipo: String(i.tipo || "UNIDAD"),
          unidadMedida: i.unidadMedida === "m" ? "m" : "cm",
          cantidad: typeof i.cantidad === "number" ? i.cantidad : parseFloat(i.cantidad) || 0,
          porColor: i.porColor !== undefined ? Boolean(i.porColor) : true,
        }));
    }
  } catch {
    // Si no es JSON válido
  }
  return [];
}

/** Parsea el JSON de colores personalizados de insumos en una orden */
export function parseInsumosColores(raw: string | null | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    // Ignorar si no es JSON válido
  }
  return {};
}

export type InsumoColorKey = string; // `${insumoIndex}__${varianteIndex}`

export function getInsumoColorKey(insumoIdx: number, varianteIdx: number): InsumoColorKey {
  return `${insumoIdx}__${varianteIdx}`;
}

export type DesgloseColorInsumo = {
  varianteIdx: number;
  variantePrenda: string;
  prendas: number;
  colorInsumo: string;
  cantidadInsumo: number;
};

export type DesgloseInsumoOrden = {
  insumoIdx: number;
  nombre: string;
  tipo: string;
  unidadLabel: string;
  consumoUnitario: number;
  porColor: boolean;
  totalCantidad: number;
  porVariante: DesgloseColorInsumo[];
  agrupadoPorColor: { color: string; cantidad: number }[];
};

/**
 * Calcula la parametrización de insumos según las variantes de color de la orden.
 * Por defecto cada insumo con `porColor !== false` hereda el color de la variante (ej. 15 Rojas -> 15 Elásticos Rojos),
 * permitiendo sobreescribir el color mediante `overrides`.
 */
export function calcularDesgloseInsumos(
  insumos: InsumoItem[],
  variantes: { cantidad: number | null; detalle: string }[],
  cantidadTotalOrden: number,
  overrides: Record<string, string> = {}
): DesgloseInsumoOrden[] {
  const variantesValidas = variantes.filter((v) => v.detalle.trim() && (v.cantidad ?? 0) > 0);

  return insumos.map((insumo, insumoIdx) => {
    const unidadLabel = getInsumoUnidadLabel(insumo);
    const esPorColor = insumo.porColor !== false;
    const totalCantidad = Number((cantidadTotalOrden * insumo.cantidad).toFixed(2));

    if (!esPorColor || variantesValidas.length === 0) {
      return {
        insumoIdx,
        nombre: insumo.nombre,
        tipo: insumo.tipo,
        unidadLabel,
        consumoUnitario: insumo.cantidad,
        porColor: esPorColor,
        totalCantidad,
        porVariante: [],
        agrupadoPorColor: totalCantidad > 0 ? [{ color: "Estándar", cantidad: totalCantidad }] : [],
      };
    }

    const porVariante: DesgloseColorInsumo[] = variantesValidas.map((v, vIdx) => {
      const key = getInsumoColorKey(insumoIdx, vIdx);
      const overrideColor = overrides[key]?.trim();
      const colorInsumo = overrideColor || v.detalle.trim();
      const prendas = v.cantidad || 0;
      const cantidadInsumo = Number((prendas * insumo.cantidad).toFixed(2));
      return {
        varianteIdx: vIdx,
        variantePrenda: v.detalle.trim(),
        prendas,
        colorInsumo,
        cantidadInsumo,
      };
    });

    // Agrupar cantidades si dos variantes usan el mismo color de insumo
    const mapaColores = new Map<string, { color: string; cantidad: number }>();
    for (const item of porVariante) {
      const normKey = item.colorInsumo.toLowerCase();
      const actual = mapaColores.get(normKey);
      if (actual) {
        actual.cantidad = Number((actual.cantidad + item.cantidadInsumo).toFixed(2));
      } else {
        mapaColores.set(normKey, { color: item.colorInsumo, cantidad: item.cantidadInsumo });
      }
    }

    return {
      insumoIdx,
      nombre: insumo.nombre,
      tipo: insumo.tipo,
      unidadLabel,
      consumoUnitario: insumo.cantidad,
      porColor: true,
      totalCantidad,
      porVariante,
      agrupadoPorColor: Array.from(mapaColores.values()),
    };
  });
}

/** Genera un resumen legible de insumos parametrizados para entregar al taller */
export function formatearResumenInsumos(desglose: DesgloseInsumoOrden[]): string {
  if (desglose.length === 0) return "";
  return desglose
    .map((d) => {
      if (d.agrupadoPorColor.length === 0) {
        return `${d.nombre}: ${d.totalCantidad} ${d.unidadLabel}`;
      }
      const partes = d.agrupadoPorColor.map((c) =>
        c.color === "Estándar"
          ? `${c.cantidad} ${d.unidadLabel}`
          : `${c.cantidad} ${d.unidadLabel} ${c.color}`
      );
      return `${d.nombre}: ${partes.join(", ")}`;
    })
    .join(" | ");
}

export type FilaInsumoLote = {
  id: string;
  nombre: string;
  unidad: string;
  consumoUnitario: number | null;
  prendasBase?: number;
  cantidad: string;
  editadoManual: boolean;
};

export type VarianteDisponible = {
  detalle: string;
  totalOrden: number;
  yaAsignado: number;
  disponible: number;
};

export function calcularVariantesDisponiblesOrden(
  variantesOrden: { cantidad: number | null; detalle: string }[],
  asignaciones: {
    id: string;
    esReproceso: boolean;
    coloresAsignados?: string | null;
  }[],
  excluirAsignacionId?: string
): VarianteDisponible[] {
  const mapaAsignado = new Map<string, number>();

  for (const asig of asignaciones) {
    if (asig.esReproceso || asig.id === excluirAsignacionId) continue;
    if (!asig.coloresAsignados) continue;
    const parsed = parseVariantes(asig.coloresAsignados);
    for (const v of parsed) {
      if (!v.detalle.trim() || !v.cantidad || v.cantidad <= 0) continue;
      const key = v.detalle.trim().toLowerCase();
      mapaAsignado.set(key, (mapaAsignado.get(key) || 0) + v.cantidad);
    }
  }

  return variantesOrden
    .filter((v) => v.detalle.trim())
    .map((v) => {
      const detalle = v.detalle.trim();
      const totalOrden = v.cantidad ?? 0;
      const yaAsignado = mapaAsignado.get(detalle.toLowerCase()) || 0;
      return {
        detalle,
        totalOrden,
        yaAsignado,
        disponible: Math.max(0, totalOrden - yaAsignado),
      };
    });
}

export function construirFilasInsumosPorColorLote(
  insumosRef: InsumoItem[],
  variantesLote: { cantidad: number; detalle: string }[],
  cantidadLote: number,
  overridesOrden: Record<string, string>,
  variantesOrden: { cantidad: number | null; detalle: string }[]
): FilaInsumoLote[] {
  const variantesValidas = variantesLote.filter(
    (v) => v.detalle.trim() && v.cantidad > 0
  );

  if (variantesValidas.length === 0) {
    return construirFilasInsumosLote(insumosRef, cantidadLote);
  }

  const filas: FilaInsumoLote[] = [];

  insumosRef.forEach((ins, insIdx) => {
    const unidad = getInsumoUnidadLabel(ins);
    const esPorColor = ins.porColor !== false;

    if (!esPorColor) {
      filas.push({
        id: `ref-${insIdx}-std`,
        nombre: ins.nombre,
        unidad,
        consumoUnitario: ins.cantidad,
        cantidad: String(Number((cantidadLote * ins.cantidad).toFixed(2))),
        editadoManual: false,
      });
      return;
    }

    const mapaColores = new Map<
      string,
      { color: string; cantidad: number; prendas: number }
    >();

    for (const vl of variantesValidas) {
      const normDet = vl.detalle.trim().toLowerCase();
      const ordenVarIdx = variantesOrden.findIndex(
        (vo) => vo.detalle.trim().toLowerCase() === normDet
      );
      const colorOverride =
        ordenVarIdx >= 0
          ? overridesOrden[getInsumoColorKey(insIdx, ordenVarIdx)]?.trim()
          : undefined;
      const colorFinal = colorOverride || vl.detalle.trim();
      const colorKey = colorFinal.toLowerCase();
      const cantInsumo = Number((vl.cantidad * ins.cantidad).toFixed(2));

      const actual = mapaColores.get(colorKey);
      if (actual) {
        actual.cantidad = Number((actual.cantidad + cantInsumo).toFixed(2));
        actual.prendas += vl.cantidad;
      } else {
        mapaColores.set(colorKey, {
          color: colorFinal,
          cantidad: cantInsumo,
          prendas: vl.cantidad,
        });
      }
    }

    let cIdx = 0;
    for (const item of mapaColores.values()) {
      filas.push({
        id: `ref-${insIdx}-c-${cIdx++}`,
        nombre: `${ins.nombre} (${item.color})`,
        unidad,
        consumoUnitario: ins.cantidad,
        prendasBase: item.prendas,
        cantidad: String(item.cantidad),
        editadoManual: false,
      });
    }
  });

  return filas;
}

export function construirFilasInsumosLote(
  insumos: InsumoItem[],
  cantPrendas: number
): FilaInsumoLote[] {
  return insumos.map((ins, idx) => {
    const unidad = getInsumoUnidadLabel(ins);
    const totalCalculado = Number((cantPrendas * ins.cantidad).toFixed(2));
    return {
      id: `ref-${idx}`,
      nombre: ins.nombre,
      unidad,
      consumoUnitario: ins.cantidad,
      cantidad: String(totalCalculado),
      editadoManual: false,
    };
  });
}

export function parseInsumosEntregadosLote(
  raw: string | null | undefined,
  insumosRef: InsumoItem[]
): FilaInsumoLote[] {
  if (!raw || !raw.trim()) return [];

  return raw
    .split("|")
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((segment, idx) => {
      const colonIdx = segment.indexOf(":");
      const nombre = (colonIdx >= 0 ? segment.slice(0, colonIdx) : segment).trim();
      const resto = colonIdx >= 0 ? segment.slice(colonIdx + 1).trim() : "";
      const match = resto.match(/^([\d.]+)\s*(uds|cm|m)?/i);
      const cantidad = match ? match[1] : "";
      const unidadRaw = match?.[2]?.toLowerCase();
      const refMatch = insumosRef.find(
        (i) => i.nombre.trim().toLowerCase() === nombre.toLowerCase()
      );
      const unidad =
        unidadRaw === "m" || unidadRaw === "cm" || unidadRaw === "uds"
          ? unidadRaw
          : refMatch
          ? getInsumoUnidadLabel(refMatch)
          : "uds";

      return {
        id: `saved-${idx}-${Date.now()}`,
        nombre,
        unidad,
        consumoUnitario: refMatch ? refMatch.cantidad : null,
        cantidad,
        editadoManual: true,
      };
    });
}

export function formatearInsumosEntregadosLote(filas: FilaInsumoLote[]): string {
  return filas
    .filter((f) => f.nombre.trim() && (parseFloat(f.cantidad) || 0) > 0)
    .map((f) => `${f.nombre.trim()}: ${Number(parseFloat(f.cantidad).toFixed(2))} ${f.unidad}`)
    .join(" | ");
}

export type CostosMaterialesData = {
  telas: Record<string, number>;
  insumos: Record<string, number>;
  precioVenta?: number;
};

export function parseCostosMateriales(
  raw: string | null | undefined
): CostosMaterialesData {
  if (!raw) return { telas: {}, insumos: {} };
  try {
    const parsed = JSON.parse(raw);
    const telas: Record<string, number> = {};
    const insumos: Record<string, number> = {};

    if (parsed?.telas && typeof parsed.telas === "object") {
      for (const [k, v] of Object.entries(parsed.telas)) {
        const num = Number(v);
        if (!isNaN(num) && num >= 0) telas[k] = num;
      }
    }
    if (parsed?.insumos && typeof parsed.insumos === "object") {
      for (const [k, v] of Object.entries(parsed.insumos)) {
        const num = Number(v);
        if (!isNaN(num) && num >= 0) insumos[k] = num;
      }
    }

    const pv = Number(parsed?.precioVenta);
    return {
      telas,
      insumos,
      ...(pv > 0 && !isNaN(pv) ? { precioVenta: pv } : {}),
    };
  } catch {
    return { telas: {}, insumos: {} };
  }
}

export function calcularResumenCostosOrden({
  telas,
  insumos,
  costoCorteTotal,
  costoConfeccionTotal,
  cantidadBuenas,
  costosMaterialesRaw,
}: {
  telas: TelaItem[];
  insumos: InsumoItem[];
  costoCorteTotal: number;
  costoConfeccionTotal: number;
  cantidadBuenas: number;
  costosMaterialesRaw: string | null | undefined;
}) {
  const parsed = parseCostosMateriales(costosMaterialesRaw);
  const unitarioCorte = cantidadBuenas > 0 ? costoCorteTotal / cantidadBuenas : 0;
  const unitarioConfeccion =
    cantidadBuenas > 0 ? costoConfeccionTotal / cantidadBuenas : 0;
  const unitarioManoObra = unitarioCorte + unitarioConfeccion;

  const unitarioTelas = telas.reduce(
    (sum, t) => sum + t.promedio * (parsed.telas[t.nombre] || 0),
    0
  );
  const unitarioInsumos = insumos.reduce(
    (sum, i) => sum + i.cantidad * (parsed.insumos[i.nombre] || 0),
    0
  );
  const unitarioMateriales = unitarioTelas + unitarioInsumos;
  const unitarioTotal = unitarioManoObra + unitarioMateriales;

  const costoTotalMateriales = unitarioMateriales * cantidadBuenas;
  const costoTotalProduccion = unitarioTotal * cantidadBuenas;
  const precioVenta = parsed.precioVenta || 0;
  const utilidadUnitaria = precioVenta > 0 ? precioVenta - unitarioTotal : 0;
  const margenPorcentaje =
    precioVenta > 0 ? (utilidadUnitaria / precioVenta) * 100 : 0;
  const ingresoTotal = precioVenta * cantidadBuenas;
  const utilidadTotal = utilidadUnitaria * cantidadBuenas;

  return {
    parsed,
    unitarioCorte,
    unitarioConfeccion,
    unitarioManoObra,
    unitarioTelas,
    unitarioInsumos,
    unitarioMateriales,
    unitarioTotal,
    costoTotalMateriales,
    costoTotalProduccion,
    precioVenta,
    utilidadUnitaria,
    margenPorcentaje,
    ingresoTotal,
    utilidadTotal,
  };
}
