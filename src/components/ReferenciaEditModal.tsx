"use client";

import { useState } from "react";
import { updateReferencia } from "@/app/actions/referenciaActions";
import { toast } from "sonner";
import { X, Edit2, ImageIcon, FileText, Upload } from "lucide-react";
import TelasInputList, { TelaInputItem } from "./TelasInputList";
import InsumosInputList, { InsumoInputItem } from "./InsumosInputList";
import ModalPortal from "./ModalPortal";
import { parseTelas, parseInsumos } from "@/lib/ordenes";

type Ref = { 
  id: string; 
  codigo: string; 
  nombrePrenda?: string | null;
  telasDetalles?: string | null;
  insumosDetalles?: string | null;
  clientePropuestoId?: string | null;
  disenoArchivoUrl: string | null; 
  optitexArchivoUrl: string | null;
};

export default function ReferenciaEditModal({
  referencia,
  variant = "icon",
  clientes = [],
}: {
  referencia: Ref;
  variant?: "icon" | "button";
  clientes?: { id: string; nombre: string }[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [optitexName, setOptitexName] = useState<string | null>(null);

  const initialTelasParsed = parseTelas(referencia.telasDetalles);
  const [telas, setTelas] = useState<TelaInputItem[]>(
    initialTelasParsed.length > 0
      ? initialTelasParsed.map((t) => ({ nombre: t.nombre, tipo: t.tipo, promedio: t.promedio }))
      : [{ nombre: "Tela 1", tipo: "", promedio: "" }]
  );

  const initialInsumosParsed = parseInsumos(referencia.insumosDetalles);
  const [insumos, setInsumos] = useState<InsumoInputItem[]>(
    initialInsumosParsed.map((i) => ({
      nombre: i.nombre,
      tipo: i.tipo,
      unidadMedida: i.unidadMedida === "m" ? "m" : "cm",
      cantidad: i.cantidad,
      porColor: i.porColor !== false,
    }))
  );

  const cerrar = () => {
    setIsOpen(false);
    setPreview(null);
    setOptitexName(null);
  };

  const imagen = preview ?? referencia.disenoArchivoUrl;

  return (
    <>
      {variant === "icon" ? (
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIsOpen(true); }}
          className="w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
          title="Editar referencia"
        >
          <Edit2 className="w-4 h-4" />
        </button>
      ) : (
        <button
          onClick={() => setIsOpen(true)}
          title="Editar referencia"
          aria-label="Editar referencia"
          className="inline-flex items-center justify-center gap-2 p-2.5 sm:px-4 sm:py-2.5 rounded-xl text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <Edit2 className="w-4 h-4" />
          <span className="hidden sm:inline">Editar</span>
        </button>
      )}

      {isOpen && (
        <ModalPortal onClose={cerrar}>
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={cerrar}
          >
            <div
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl w-full sm:max-w-xl max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 bg-white flex justify-between items-center p-5 border-b border-slate-100 z-10">
                <h3 className="font-bold text-lg text-slate-900">Editar referencia</h3>
                <button onClick={cerrar} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

            <form
              action={async (formData) => {
                setIsPending(true);

                const telasValidas = telas
                  .filter((t) => t.tipo.trim() || t.promedio !== "")
                  .map((t) => ({
                    nombre: t.nombre.trim() || "Tela",
                    tipo: t.tipo.trim(),
                    promedio: typeof t.promedio === "number" ? t.promedio : parseFloat(t.promedio) || 0
                  }));

                const insumosValidos = insumos
                  .filter((i) => i.nombre.trim())
                  .map((i) => ({
                    nombre: i.nombre.trim(),
                    tipo: i.tipo,
                    unidadMedida: i.unidadMedida === "m" ? "m" : "cm",
                    cantidad: typeof i.cantidad === "number" ? i.cantidad : parseFloat(i.cantidad) || 0,
                    porColor: i.porColor !== false,
                  }));

                formData.set("telasDetalles", JSON.stringify(telasValidas));
                formData.set("insumosDetalles", JSON.stringify(insumosValidos));

                const res = await updateReferencia(referencia.id, formData);
                setIsPending(false);
                if (res?.error) toast.error(res.error);
                else {
                  toast.success("Referencia actualizada.");
                  cerrar();
                }
              }}
              className="p-5 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Código de referencia <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="codigo"
                    required
                    defaultValue={referencia.codigo}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 text-sm px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Nombre de la prenda
                  </label>
                  <input
                    type="text"
                    name="nombrePrenda"
                    defaultValue={referencia.nombrePrenda || ""}
                    placeholder="Ej. Vestido con cuello"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 text-sm px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
                  />
                </div>
              </div>

              {clientes.length > 0 && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Cliente destinatario <span className="text-slate-400 font-normal">(opcional)</span>
                  </label>
                  <select
                    name="clientePropuestoId"
                    defaultValue={referencia.clientePropuestoId || ""}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 text-sm px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 cursor-pointer"
                  >
                    <option value="">Sin cliente específico</option>
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Telas */}
              <div className="border-t border-slate-100 pt-2">
                <TelasInputList telas={telas} onChange={setTelas} />
              </div>

              {/* Insumos */}
              <div className="border-t border-slate-100 pt-2">
                <InsumosInputList insumos={insumos} onChange={setInsumos} />
              </div>

              {/* Imagen */}
              <div className="border-t border-slate-100 pt-3">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Imagen del diseño</label>
                <label className="group relative flex items-center gap-4 p-3 rounded-xl border-2 border-dashed border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer transition-colors">
                  <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center shrink-0">
                    {imagen ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imagen} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-7 h-7 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-blue-600 flex items-center gap-1.5">
                      <Upload className="w-4 h-4" /> {referencia.disenoArchivoUrl ? "Cambiar imagen" : "Subir imagen"}
                    </p>
                    <p className="text-xs text-slate-500">{preview ? "Nueva imagen seleccionada" : "JPG, PNG o WEBP"}</p>
                  </div>
                  <input
                    type="file"
                    name="disenoArchivo"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      setPreview(f ? URL.createObjectURL(f) : null);
                    }}
                  />
                </label>
              </div>

              {/* Optitex */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Archivo Optitex</label>
                <label className="flex items-center gap-4 p-3 rounded-xl border-2 border-dashed border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 cursor-pointer transition-colors">
                  <div className="w-12 h-12 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0">
                    <FileText className="w-6 h-6 text-indigo-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-indigo-600 flex items-center gap-1.5">
                      <Upload className="w-4 h-4" /> {referencia.optitexArchivoUrl ? "Reemplazar archivo" : "Subir archivo"}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {optitexName ?? (referencia.optitexArchivoUrl ? "Ya tiene un archivo cargado" : "PDF, ZIP, DXF...")}
                    </p>
                  </div>
                  <input
                    type="file"
                    name="optitexArchivo"
                    className="sr-only"
                    onChange={(e) => setOptitexName(e.target.files?.[0]?.name ?? null)}
                  />
                </label>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={cerrar}
                  className="px-4 py-2.5 font-medium text-sm text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="bg-blue-600 text-white font-semibold text-sm px-6 py-2.5 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isPending ? "Guardando..." : "Guardar cambios"}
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
