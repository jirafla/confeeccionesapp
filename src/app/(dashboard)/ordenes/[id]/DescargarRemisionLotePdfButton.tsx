"use client";

import { useState } from "react";
import { FileText, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import ModalPortal from "@/components/ModalPortal";
import { parseVariantes } from "@/lib/ordenes";
import { cargarImagenBase64 } from "@/lib/pdf";

type Props = {
  empresaNombre: string;
  empresaNit?: string | null;
  ordenNombre: string;
  referenciaCodigo: string;
  referenciaNombre?: string | null;
  disenoArchivoUrl?: string | null;
  tallerNombre: string;
  tallerTelefono?: string | null;
  tallerDireccion?: string | null;
  cantidadAsignada: number;
  coloresAsignados?: string | null;
  insumosEntregados?: string | null;
  fechaEnvio: string;
  fechaEntregaEsperada: string | null;
  precioUnitario: number;
  esReproceso: boolean;
  mostrarPrecios: boolean;
};

const fmtDinero = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;
const fmtFechaCorta = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export default function DescargarRemisionLotePdfButton(props: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [incluirPrecios, setIncluirPrecios] = useState(false);
  const [generando, setGenerando] = useState(false);

  const generarPdf = async (conPrecios: boolean) => {
    try {
      setGenerando(true);
      const { jsPDF } = await import("jspdf");

      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pageW = doc.internal.pageSize.getWidth(); // 210
      const pageH = doc.internal.pageSize.getHeight(); // 297
      const margin = 14;
      const contentW = pageW - margin * 2; // 182
      let y = margin;

      const checkPageBreak = (neededHeight: number) => {
        if (y + neededHeight > pageH - 18) {
          doc.addPage();
          y = margin;
        }
      };

      const imagenPromise = props.disenoArchivoUrl
        ? cargarImagenBase64(props.disenoArchivoUrl)
        : Promise.resolve(null);
      const imgData = await imagenPromise;

      // Banda superior
      if (props.esReproceso) {
        doc.setFillColor(225, 29, 72);
      } else {
        doc.setFillColor(37, 99, 235);
      }
      doc.rect(margin, y, 4, 18, "F");

      const headerTextW = imgData ? contentW - 36 : contentW - 8;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text(
        props.esReproceso ? "REMISIÓN DE REPROCESO A TALLER" : "REMISIÓN DE ENVÍO A TALLER",
        margin + 8,
        y + 5.5
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      const empresaLinea = props.empresaNit
        ? `${props.empresaNombre} · NIT ${props.empresaNit}`
        : props.empresaNombre;
      doc.text(empresaLinea, margin + 8, y + 11.5, { maxWidth: headerTextW });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(37, 99, 235);
      const refTexto = props.referenciaNombre
        ? `Orden ${props.ordenNombre} · Ref. ${props.referenciaCodigo} (${props.referenciaNombre})`
        : `Orden ${props.ordenNombre} · Ref. ${props.referenciaCodigo}`;
      doc.text(refTexto, margin + 8, y + 17, { maxWidth: headerTextW });

      if (imgData) {
        const boxSize = 24;
        const imgX = pageW - margin - boxSize;
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(imgX, y - 1, boxSize, boxSize, 2, 2, "S");
        doc.addImage(imgData.dataUrl, imgData.format, imgX + 1, y, boxSize - 2, boxSize - 2);
        y += 28;
      } else {
        y += 23;
      }

      // Caja de Taller y Fechas
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, y, contentW, 24, 2.5, 2.5, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`Taller: ${props.tallerNombre}`, margin + 4, y + 7);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Teléfono: ${props.tallerTelefono || "No registrado"}`,
        margin + 4,
        y + 13
      );
      doc.text(
        `Dirección: ${props.tallerDireccion || "No registrada"}`,
        margin + 4,
        y + 18.5,
        { maxWidth: 105 }
      );

      doc.setFont("helvetica", "bold");
      doc.setTextColor(51, 65, 85);
      doc.text(`Fecha Envío: ${fmtFechaCorta(props.fechaEnvio)}`, pageW - margin - 4, y + 7, {
        align: "right",
      });
      doc.setTextColor(37, 99, 235);
      doc.text(
        `Entrega Pactada: ${
          props.fechaEntregaEsperada
            ? fmtFechaCorta(props.fechaEntregaEsperada)
            : "Sin definir"
        }`,
        pageW - margin - 4,
        y + 13,
        { align: "right" }
      );
      doc.setTextColor(15, 23, 42);
      doc.text(`Total Lote: ${props.cantidadAsignada} prendas`, pageW - margin - 4, y + 18.5, {
        align: "right",
      });

      y += 30;

      // Tabla 1: Prendas / Colores
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text("1. PRENDAS ENVIADAS A CONFECCIÓN", margin, y);
      y += 4;

      const variantes = parseVariantes(props.coloresAsignados);
      const filasPrendas =
        variantes.length > 0
          ? variantes.map((v) => ({
              detalle: v.detalle,
              cantidad: v.cantidad ?? props.cantidadAsignada,
            }))
          : [{ detalle: "Lote general (todos los colores/tallas de la orden)", cantidad: props.cantidadAsignada }];

      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y, contentW, 8, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text("Color / Talla / Detalle", margin + 3, y + 5.3);
      doc.text("Cantidad", pageW - margin - 3, y + 5.3, { align: "right" });
      y += 8;

      for (let i = 0; i < filasPrendas.length; i++) {
        checkPageBreak(10);
        const f = filasPrendas[i];
        if (i % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(margin, y, contentW, 7.5, "F");
        }
        doc.setDrawColor(241, 245, 249);
        doc.line(margin, y + 7.5, pageW - margin, y + 7.5);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(f.detalle, margin + 3, y + 5);
        doc.setFont("helvetica", "bold");
        doc.text(`${f.cantidad} uds`, pageW - margin - 3, y + 5, { align: "right" });
        y += 7.5;
      }

      doc.setFillColor(239, 246, 255);
      doc.rect(margin, y, contentW, 8, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(30, 64, 175);
      doc.text("TOTAL PRENDAS DEL LOTE", margin + 3, y + 5.3);
      doc.text(`${props.cantidadAsignada} uds`, pageW - margin - 3, y + 5.3, { align: "right" });
      y += 14;

      // Tabla 2: Insumos entregados
      checkPageBreak(22);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text("2. INSUMOS ENTREGADOS AL TALLER", margin, y);
      y += 4;

      const insumosItems = (props.insumosEntregados || "")
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((segment) => {
          const idx = segment.indexOf(":");
          if (idx < 0) return { nombre: segment, cantidad: "Conforme" };
          return {
            nombre: segment.slice(0, idx).trim(),
            cantidad: segment.slice(idx + 1).trim(),
          };
        });

      if (insumosItems.length === 0) {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(margin, y, contentW, 10, 2, 2, "FD");
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text(
          "No se detallaron insumos entregados en este lote.",
          margin + 4,
          y + 6.3
        );
        y += 15;
      } else {
        doc.setFillColor(241, 245, 249);
        doc.rect(margin, y, contentW, 8, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text("Verif.", margin + 3, y + 5.3);
        doc.text("Insumo / Detalle", margin + 16, y + 5.3);
        doc.text("Cantidad Entregada", pageW - margin - 3, y + 5.3, { align: "right" });
        y += 8;

        for (let i = 0; i < insumosItems.length; i++) {
          checkPageBreak(9);
          const item = insumosItems[i];
          if (i % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(margin, y, contentW, 7.5, "F");
          }
          doc.setDrawColor(203, 213, 225);
          doc.rect(margin + 3.5, y + 2, 3.5, 3.5);
          doc.setDrawColor(241, 245, 249);
          doc.line(margin, y + 7.5, pageW - margin, y + 7.5);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.5);
          doc.setTextColor(15, 23, 42);
          doc.text(item.nombre, margin + 16, y + 5);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(67, 56, 202);
          doc.text(item.cantidad, pageW - margin - 3, y + 5, { align: "right" });
          y += 7.5;
        }
        y += 8;
      }

      // Acordado de tarifa (solo si Admin/Supervisor marca la casilla)
      if (props.mostrarPrecios && conPrecios) {
        checkPageBreak(20);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(margin, y, contentW, 14, 2.5, 2.5, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(51, 65, 85);
        doc.text(
          `Tarifa pactada: ${fmtDinero(props.precioUnitario)} / prenda`,
          margin + 4,
          y + 8.5
        );
        doc.setTextColor(37, 99, 235);
        doc.text(
          `Valor estimado lote: ${fmtDinero(props.cantidadAsignada * props.precioUnitario)}`,
          pageW - margin - 4,
          y + 8.5,
          { align: "right" }
        );
        y += 20;
      }

      y += 14;
      checkPageBreak(22);

      // Firmas
      doc.setDrawColor(148, 163, 184);
      doc.line(margin + 6, y, margin + 78, y);
      doc.line(pageW - margin - 78, y, pageW - margin - 6, y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Entregado por (${props.empresaNombre})`, margin + 42, y + 5, {
        align: "center",
      });
      doc.text(`Recibido conforme (${props.tallerNombre})`, pageW - margin - 42, y + 5, {
        align: "center",
      });

      const slugTaller = props.tallerNombre.replace(/[^a-zA-Z0-9_-]+/g, "_");
      doc.save(`Remision_${props.ordenNombre}_${slugTaller}.pdf`);
      toast.success("Remisión PDF descargada.");
      setIsOpen(false);
    } catch (error) {
      console.error("Error generando remisión PDF:", error);
      toast.error("No se pudo generar la remisión PDF.");
    } finally {
      setGenerando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={generando}
        onClick={() => {
          if (props.mostrarPrecios) {
            setIncluirPrecios(false);
            setIsOpen(true);
          } else {
            void generarPdf(false);
          }
        }}
        title="Descargar Remisión PDF de este lote"
        className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-xs min-h-[38px] sm:min-h-0 px-3 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
      >
        {generando ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <FileText className="w-3.5 h-3.5 text-slate-500" />
        )}
        Remisión PDF
      </button>

      {isOpen && (
        <ModalPortal onClose={() => !generando && setIsOpen(false)}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => !generando && setIsOpen(false)}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-md p-6 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Remisión PDF — {props.tallerNombre}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Orden {props.ordenNombre} · {props.cantidadAsignada} prendas
                  </p>
                </div>
                <button
                  type="button"
                  disabled={generando}
                  onClick={() => setIsOpen(false)}
                  className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/80 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={incluirPrecios}
                  onChange={(e) => setIncluirPrecios(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-blue-600"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Incluir precio unitario y valor pactado
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Déjala desmarcada si solo quieres incluir prendas, colores, insumos y firmas.
                  </p>
                </div>
              </label>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={generando}
                  onClick={() => setIsOpen(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={generando}
                  onClick={() => void generarPdf(incluirPrecios)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {generando ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileText className="w-4 h-4" />
                  )}
                  {generando ? "Generando..." : "Descargar PDF"}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}
