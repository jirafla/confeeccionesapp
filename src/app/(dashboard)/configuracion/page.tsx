import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Building2, Users, ShieldCheck, KeyRound } from "lucide-react";
import UpdateEmpresaForm from "./UpdateEmpresaForm";
import {
  InvitarColaboradorModal,
  InvitacionesPendientesList,
} from "./InvitarColaboradorForm";
import EquipoList from "./EquipoList";
import CambiarPasswordForm from "./CambiarPasswordForm";
import ConfiguracionTabs from "./ConfiguracionTabs";
import { canManageUsers, getRoleInfo } from "@/lib/permissions";

export default async function Configuracion({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { user, empresa } = await requireAuth();
  const params = await searchParams;
  const initialTab =
    params.tab === "equipo"
      ? "equipo"
      : params.tab === "seguridad"
      ? "seguridad"
      : "empresa";

  const esAdmin = canManageUsers(user.rol);
  const myRole = getRoleInfo(user.rol);

  const [usuarios, invitacionesPendientes] = await Promise.all([
    prisma.usuario.findMany({
      where: { empresaId: empresa.id },
      orderBy: { createdAt: "asc" },
    }),
    esAdmin
      ? prisma.invitacion.findMany({
          where: {
            empresaId: empresa.id,
            estado: "PENDIENTE",
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  const empresaContent = (
    <section className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200/80 space-y-5">
      <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
          <Building2 className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h2 className="font-bold text-slate-900">Datos de la Empresa</h2>
          <p className="text-xs text-slate-500">Información general de la organización</p>
        </div>
      </div>

      {esAdmin ? (
        <UpdateEmpresaForm empresa={empresa} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-xl border border-slate-100">
          <div>
            <span className="text-xs font-bold uppercase text-slate-400 block mb-0.5">
              Nombre
            </span>
            <span className="font-semibold text-slate-900">{empresa.nombre}</span>
          </div>
          <div>
            <span className="text-xs font-bold uppercase text-slate-400 block mb-0.5">
              NIT / Documento
            </span>
            <span className="font-semibold text-slate-900">
              {empresa.nit || "No registrado"}
            </span>
          </div>
        </div>
      )}
    </section>
  );

  const equipoContent = (
    <div className="space-y-5">
      <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-slate-900 truncate">Miembros del Equipo</h2>
                <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                  {usuarios.length}
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-snug">
                Colaboradores con acceso activo a {empresa.nombre}
              </p>
            </div>
          </div>

          {esAdmin && <InvitarColaboradorModal empresaNombre={empresa.nombre} />}
        </div>

        <EquipoList
          usuarios={usuarios}
          currentUserId={user.id}
          esAdmin={esAdmin}
        />
      </section>

      {esAdmin && (
        <InvitacionesPendientesList
          invitacionesPendientes={invitacionesPendientes}
          empresaNombre={empresa.nombre}
        />
      )}
    </div>
  );

  const seguridadContent = (
    <section className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200/80 space-y-5">
      <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
        <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
          <KeyRound className="w-5 h-5 text-amber-600" />
        </div>
        <div>
          <h2 className="font-bold text-slate-900">Seguridad de tu Cuenta</h2>
          <p className="text-xs text-slate-500">
            Administra tu contraseña personal de acceso
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-700 uppercase shrink-0">
            {(user.nombre || user.email).charAt(0)}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">
              {user.nombre || user.email}
            </p>
            {user.nombre && (
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            )}
          </div>
        </div>
        <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full shrink-0 ${myRole.badge}`}>
          {myRole.label}
        </span>
      </div>

      <CambiarPasswordForm />
    </section>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Configuración
          </h1>
          <p className="text-sm text-slate-500">
            Administra tu empresa, equipo y seguridad de acceso.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start sm:self-auto bg-white px-3.5 py-2 rounded-xl border border-slate-200/80 shadow-xs">
          <ShieldCheck className="w-4 h-4 text-blue-600" />
          <span className="text-xs font-medium text-slate-500">Tu rol:</span>
          <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${myRole.badge}`}>
            {myRole.label}
          </span>
        </div>
      </div>

      <ConfiguracionTabs
        empresaContent={empresaContent}
        equipoContent={equipoContent}
        seguridadContent={seguridadContent}
        totalUsuarios={usuarios.length}
        totalInvitaciones={invitacionesPendientes.length}
        initialTab={initialTab}
      />
    </div>
  );
}
