import Link from "next/link";
import {
  Clock,
  Factory,
  FolderOpen,
  History,
  PackageSearch,
  Plus,
  Shirt,
  Users,
} from "lucide-react";

export type EmptyStateIcon =
  | "folder"
  | "ordenes"
  | "referencias"
  | "talleres"
  | "clientes"
  | "lotes"
  | "historial";

export type EmptyStateTone = "blue" | "amber" | "slate";

const ICONS: Record<EmptyStateIcon, typeof FolderOpen> = {
  folder: FolderOpen,
  ordenes: PackageSearch,
  referencias: Shirt,
  talleres: Factory,
  clientes: Users,
  lotes: Clock,
  historial: History,
};

const TONES: Record<EmptyStateTone, string> = {
  blue: "bg-blue-50 text-blue-600 ring-blue-50/70",
  amber: "bg-amber-50 text-amber-600 ring-amber-50/70",
  slate: "bg-slate-100 text-slate-500 ring-slate-100/70",
};

export default function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  icon = "folder",
  tone = "blue",
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  icon?: EmptyStateIcon;
  tone?: EmptyStateTone;
}) {
  const Icon = ICONS[icon];
  const toneCls = TONES[tone];

  return (
    <div className="flex flex-col items-center justify-center py-12 sm:py-16 px-4 text-center bg-white rounded-2xl border border-slate-200/80 border-dashed shadow-2xs">
      <div
        className={`w-14 h-14 rounded-2xl ring-4 flex items-center justify-center mb-4 ${toneCls}`}
      >
        <Icon className="w-6 h-6 sm:w-7 sm:h-7" />
      </div>
      <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 mb-1.5">
        {title}
      </h2>
      <p className="text-sm text-slate-500 mb-5 max-w-sm leading-relaxed">
        {description}
      </p>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="inline-flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
