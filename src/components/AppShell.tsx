"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Factory,
  Users,
  Shirt,
  PackageSearch,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Wallet,
  Menu,
  X,
  ChevronRight,
  Crown,
} from "lucide-react";
import { logout } from "@/app/login/actions";
import PwaInstallButton from "./PwaInstallButton";
import NotificationCenter from "./NotificationCenter";
import ModalPortal from "./ModalPortal";
import BrandMark from "./BrandMark";
import { toast } from "sonner";

const SIDEBAR_EVENT = "confeccion_sidebar_toggle";

function subscribeSidebar(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(SIDEBAR_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(SIDEBAR_EVENT, cb);
  };
}

export default function AppShell({
  children,
  empresaNombre,
  userRolLabel,
  canViewFinanzas = false,
  esPlanPremium = false,
}: {
  children: React.ReactNode;
  empresaNombre?: string;
  userRolLabel?: string;
  canViewFinanzas?: boolean;
  esPlanPremium?: boolean;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  const isCollapsed = useSyncExternalStore(
    subscribeSidebar,
    () => localStorage.getItem("sidebar_collapsed") === "true",
    () => false
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("verified") === "1") {
      toast.success("¡Correo confirmado! Bienvenido a Confección.");
      params.delete("verified");
      const qs = params.toString();
      const cleanUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", cleanUrl);
    }
  }, []);

  const toggleCollapsed = () => {
    localStorage.setItem("sidebar_collapsed", String(!isCollapsed));
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  };

  const navGroups: {
    label: string;
    items: {
      href: string;
      label: string;
      icon: typeof LayoutDashboard;
      proLocked?: boolean;
    }[];
  }[] = [
    {
      label: "Producción",
      items: [
        { href: "/", label: "Panel", icon: LayoutDashboard },
        { href: "/ordenes", label: "Órdenes", icon: PackageSearch },
        { href: "/referencias", label: "Referencias", icon: Shirt },
      ],
    },
    {
      label: "Directorio",
      items: [
        { href: "/talleres", label: "Talleres", icon: Factory },
        { href: "/clientes", label: "Clientes", icon: Users },
      ],
    },
    {
      label: "Gestión",
      items: [
        ...(canViewFinanzas
          ? [
              {
                href: "/finanzas",
                label: "Finanzas",
                icon: Wallet,
                proLocked: !esPlanPremium,
              },
            ]
          : []),
        { href: "/configuracion", label: "Configuración", icon: Settings },
      ],
    },
  ];

  // Opción A en móvil: 4 accesos directos operativos/financieros + botón "Más"
  const mobilePrimaryLinks: {
    href: string;
    label: string;
    icon: typeof LayoutDashboard;
    proLocked?: boolean;
  }[] = canViewFinanzas
    ? [
        { href: "/", label: "Panel", icon: LayoutDashboard },
        { href: "/ordenes", label: "Órdenes", icon: PackageSearch },
        { href: "/talleres", label: "Talleres", icon: Factory },
        {
          href: "/finanzas",
          label: "Finanzas",
          icon: Wallet,
          proLocked: !esPlanPremium,
        },
      ]
    : [
        { href: "/", label: "Panel", icon: LayoutDashboard },
        { href: "/ordenes", label: "Órdenes", icon: PackageSearch },
        { href: "/talleres", label: "Talleres", icon: Factory },
        { href: "/referencias", label: "Referencias", icon: Shirt },
      ];

  const mobileMoreLinks = canViewFinanzas
    ? [
        {
          href: "/referencias",
          label: "Referencias",
          desc: "Catálogo, telas e insumos",
          icon: Shirt,
        },
        {
          href: "/clientes",
          label: "Clientes",
          desc: "Directorio y contactos",
          icon: Users,
        },
        {
          href: "/configuracion",
          label: "Configuración",
          desc: "Empresa, equipo, plan y cuenta",
          icon: Settings,
        },
      ]
    : [
        {
          href: "/clientes",
          label: "Clientes",
          desc: "Directorio y contactos",
          icon: Users,
        },
        {
          href: "/configuracion",
          label: "Configuración",
          desc: "Empresa, plan y seguridad",
          icon: Settings,
        },
      ];

  const isRouteActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(href));

  const isMoreActive =
    moreOpen || mobileMoreLinks.some((l) => isRouteActive(l.href));

  return (
    <div className="flex h-screen bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden sm:flex flex-col ${
          isCollapsed ? "w-[72px]" : "w-60"
        } bg-white border-r border-slate-200/70 flex-shrink-0 transition-all duration-200 ease-in-out`}
      >
        <div
          className={`h-16 flex items-center ${
            isCollapsed ? "justify-center px-2" : "justify-between px-4"
          } border-b border-slate-100`}
        >
          <Link
            href="/"
            className="font-bold text-base tracking-tight text-slate-900 flex items-center gap-2.5 min-w-0"
            title={empresaNombre ? `Confección · ${empresaNombre}` : "Confección"}
          >
            <BrandMark size="sm" />
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="block truncate leading-tight font-extrabold">Confección</span>
                {empresaNombre && (
                  <span className="block text-[11px] font-medium text-slate-400 truncate leading-tight mt-0.5">
                    {empresaNombre}
                  </span>
                )}
              </div>
            )}
          </Link>

          {!isCollapsed && (
            <button
              onClick={toggleCollapsed}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              title="Contraer menú"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {isCollapsed && (
          <div className="px-2 pt-3 flex justify-center">
            <button
              onClick={toggleCollapsed}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Expandir menú"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        <nav className={`flex-1 ${isCollapsed ? "px-2" : "px-3"} py-4 overflow-y-auto`}>
          <div className={isCollapsed ? "space-y-1" : "space-y-4"}>
            {navGroups.map((group, groupIdx) => (
              <div key={group.label}>
                {isCollapsed ? (
                  groupIdx > 0 && <div className="border-t border-slate-100 my-2 mx-1.5" />
                ) : (
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400 px-3 mb-1.5">
                    {group.label}
                  </p>
                )}

                <div className="space-y-0.5">
                  {group.items.map((link) => {
                    const isActive = isRouteActive(link.href);
                    const Icon = link.icon;
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        title={isCollapsed ? link.label : undefined}
                        className={`relative flex items-center ${
                          isCollapsed
                            ? "justify-center p-2.5 rounded-xl"
                            : "justify-between gap-2 px-3.5 py-2.5 rounded-xl"
                        } transition-all duration-150 ${
                          isActive
                            ? "bg-blue-50/90 text-blue-700 font-semibold ring-1 ring-inset ring-blue-100/90"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
                        }`}
                      >
                        {!isCollapsed && isActive && (
                          <span
                            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-blue-600"
                            aria-hidden="true"
                          />
                        )}
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={`w-[18px] h-[18px] shrink-0 ${
                              isActive ? "text-blue-600" : "text-slate-400"
                            }`}
                          />
                          {!isCollapsed && <span className="truncate text-sm">{link.label}</span>}
                        </div>
                        {!isCollapsed && link.proLocked && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black bg-amber-100 text-amber-800 shrink-0">
                            PRO
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>

        <div className={`${isCollapsed ? "p-2" : "p-3"} border-t border-slate-100 space-y-1`}>
          <NotificationCenter variant="nav-item" collapsed={isCollapsed} empresaNombre={empresaNombre} />
          <PwaInstallButton variant="sidebar" collapsed={isCollapsed} />
          <form action={logout}>
            <button
              type="submit"
              title={isCollapsed ? "Cerrar sesión" : undefined}
              className={`group w-full flex items-center ${
                isCollapsed ? "justify-center p-2.5" : "gap-3 px-3.5 py-2.5"
              } text-sm font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50/70 rounded-xl transition-colors cursor-pointer`}
            >
              <LogOut className="w-[18px] h-[18px] text-slate-400 group-hover:text-rose-600 shrink-0" />
              {!isCollapsed && <span className="truncate">Cerrar sesión</span>}
            </button>
          </form>
          {!isCollapsed && (
            <Link
              href="/configuracion?tab=plan"
              className="mt-2 p-2.5 rounded-xl bg-slate-50/90 hover:bg-slate-100/90 border border-slate-200/70 flex items-center gap-2.5 transition-colors group"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                {(empresaNombre || "C").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate leading-tight">
                  {empresaNombre || "Mi empresa"}
                </p>
                <p className="text-[11px] font-medium text-slate-500 truncate leading-tight mt-0.5">
                  {userRolLabel || "Usuario"}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                  esPlanPremium
                    ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200/80"
                    : "bg-slate-200/70 text-slate-600"
                }`}
              >
                {esPlanPremium && <Crown className="w-2.5 h-2.5" />}
                {esPlanPremium ? "Pro" : "Free"}
              </span>
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile Header (minimalista: marca + notificaciones) */}
        <header className="sm:hidden bg-white/90 backdrop-blur-xl border-b border-slate-200/70 h-14 flex items-center justify-between px-4 flex-shrink-0 sticky top-0 z-20">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <span className="block font-extrabold text-[15px] tracking-tight text-slate-900 leading-tight truncate">
                Confección
              </span>
              {empresaNombre && (
                <span className="block text-[11px] font-medium text-slate-400 truncate leading-tight">
                  {empresaNombre}
                </span>
              )}
            </div>
          </Link>

          <div className="shrink-0">
            <NotificationCenter empresaNombre={empresaNombre} />
          </div>
        </header>

        {/* Scrollable Main Content */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 pb-24 sm:pb-8">
          <div className="max-w-7xl mx-auto w-full">
            <PwaInstallButton variant="banner" />
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="sm:hidden fixed bottom-0 w-full bg-white/95 backdrop-blur-xl border-t border-slate-200/70 shadow-[0_-4px_20px_-10px_rgba(15,23,42,0.08)] z-50 pb-[max(0.35rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {mobilePrimaryLinks.map((link) => {
            const isActive = isRouteActive(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMoreOpen(false)}
                className="flex flex-col items-center justify-center h-full gap-0.5 transition-all active:scale-95 min-w-0"
              >
                <div
                  className={`relative px-3.5 py-1 rounded-full transition-colors ${
                    isActive ? "bg-blue-50 text-blue-600" : "text-slate-400"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? "stroke-[2.4px]" : "stroke-2"}`} />
                  {link.proLocked && (
                    <span className="absolute -top-0.5 right-1.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white" />
                  )}
                </div>
                <span
                  className={`text-[11px] leading-none tracking-tight truncate max-w-full px-0.5 ${
                    isActive ? "font-bold text-blue-600" : "font-medium text-slate-500"
                  }`}
                >
                  {link.label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-label="Más opciones"
            className="flex flex-col items-center justify-center h-full gap-0.5 transition-all active:scale-95 cursor-pointer min-w-0"
          >
            <div
              className={`px-3.5 py-1 rounded-full transition-colors ${
                isMoreActive ? "bg-blue-50 text-blue-600" : "text-slate-400"
              }`}
            >
              <Menu className={`w-5 h-5 ${isMoreActive ? "stroke-[2.4px]" : "stroke-2"}`} />
            </div>
            <span
              className={`text-[11px] leading-none tracking-tight ${
                isMoreActive ? "font-bold text-blue-600" : "font-medium text-slate-500"
              }`}
            >
              Más
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile Bottom Sheet "Más" */}
      {moreOpen && (
        <ModalPortal onClose={() => setMoreOpen(false)}>
          <div
            className="sm:hidden fixed inset-0 z-[100] flex items-end bg-slate-900/45 backdrop-blur-xs animate-in fade-in duration-200"
            onClick={() => setMoreOpen(false)}
          >
            <div
              className="bg-white rounded-t-3xl shadow-2xl w-full max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom-4 duration-200 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mt-3 mb-1" />

              {/* Cabecera del menú */}
              <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                  <BrandMark size="md" />
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">
                      {empresaNombre || "Confección"}
                    </p>
                    {userRolLabel && (
                      <span className="inline-block text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full mt-0.5">
                        {userRolLabel}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Cerrar menú"
                  className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Accesos secundarios */}
              <div className="p-4 space-y-2">
                {mobileMoreLinks.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={`min-h-[56px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border transition-colors ${
                        active
                          ? "bg-blue-50/80 border-blue-200 text-blue-700"
                          : "bg-white border-slate-200/80 hover:bg-slate-50 text-slate-800"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            active
                              ? "bg-blue-100 text-blue-600"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-sm font-bold leading-tight">
                            {item.label}
                          </span>
                          <span className="block text-xs text-slate-500 truncate mt-0.5">
                            {item.desc}
                          </span>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          active ? "text-blue-500" : "text-slate-300"
                        }`}
                      />
                    </Link>
                  );
                })}

                {/* Instalar App y Cerrar sesión */}
                <div className="pt-3 mt-1 border-t border-slate-100 space-y-2.5">
                  <PwaInstallButton variant="menu-item" />
                  <form action={logout}>
                    <button
                      type="submit"
                      className="min-h-[48px] w-full flex items-center justify-center gap-2 rounded-2xl bg-rose-50/90 hover:bg-rose-100 text-rose-600 font-semibold text-sm transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Cerrar sesión</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
