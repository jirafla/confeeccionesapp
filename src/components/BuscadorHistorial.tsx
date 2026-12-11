"use client";

import { Search, X } from "lucide-react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTransition, useState, useEffect } from "react";

export default function BuscadorHistorial() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const urlQ = searchParams.get("q") || "";
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ);
  const [lastPushed, setLastPushed] = useState<string | null>(null);
  const [query, setQuery] = useState(urlQ);

  if (urlQ !== prevUrlQ) {
    setPrevUrlQ(urlQ);
    if (urlQ !== lastPushed) {
      setQuery(urlQ);
    }
  }

  const pushSearch = (texto: string) => {
    const trimmed = texto.trim();
    setLastPushed(trimmed);
    const params = new URLSearchParams(searchParams.toString());
    if (trimmed) {
      params.set("q", trimmed);
    } else {
      params.delete("q");
    }
    params.set("p", "1");

    startTransition(() => {
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  };

  useEffect(() => {
    if (query.trim() === urlQ) return;

    const timeoutId = setTimeout(() => {
      pushSearch(query);
    }, 350);

    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <div className="relative w-full sm:w-72">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <Search className={`w-4 h-4 ${isPending ? "text-blue-500 animate-pulse" : "text-slate-400"}`} />
      </div>
      <input
        type="text"
        placeholder="Buscar referencia, taller o cliente..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all"
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setQuery("");
            pushSearch("");
          }}
          aria-label="Limpiar búsqueda"
          className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
