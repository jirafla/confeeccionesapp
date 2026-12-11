import Link from "next/link";
import { Plus, FolderOpen } from "lucide-react";

export default function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 sm:py-16 px-4 text-center bg-white rounded-2xl border border-slate-200/80 border-dashed shadow-xs">
      <div className="w-12 h-12 sm:w-14 sm:h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-3.5">
        <FolderOpen className="w-6 h-6 sm:w-7 sm:h-7" />
      </div>
      <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-1.5">{title}</h2>
      <p className="text-sm text-slate-500 mb-5 max-w-sm leading-relaxed">{description}</p>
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
