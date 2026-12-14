import React from 'react';
import { ArrowLeft, Clock } from 'lucide-react';

interface RubroEnProcesoViewProps {
  numero: number;
  titulo: string;
  subtitulo?: string;
  areaResponsable?: string;
  contralorResponsable?: string;
  onVolver: () => void;
}

export const RubroEnProcesoView: React.FC<RubroEnProcesoViewProps> = ({
  numero,
  titulo,
  subtitulo,
  onVolver,
}) => {
  return (
    <div className="w-full min-h-[540px] flex flex-col items-center justify-center p-4 sm:p-8 animate-in fade-in duration-200">
      <div className="max-w-2xl w-full bg-white rounded-3xl border-2 border-pink-200/90 shadow-xl p-8 sm:p-12 text-center relative overflow-hidden">
        {/* Adorno visual superior */}
        <div className="absolute top-0 left-0 right-0 h-3 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] border-b border-[#E86C1D]" />

        {/* Encabezado contextual */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-pink-100/70 text-[#8A185B] border border-pink-200 mb-6">
          <span>RUBRO {numero}</span>
          <span>•</span>
          <span>{titulo}</span>
        </div>

        {/* Ícono animado */}
        <div className="w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-3xl bg-amber-50 border-2 border-amber-200 flex items-center justify-center text-[#E86C1D] mb-6 shadow-inner">
          <Clock className="w-10 h-10 sm:w-12 sm:h-12 animate-pulse" />
        </div>

        {/* Leyenda en grande EN PROCESO */}
        <h1 className="text-5xl sm:text-6xl md:text-7xl font-black text-[#8A185B] tracking-tight uppercase font-serif select-none">
          EN PROCESO
        </h1>

        <p className="mt-4 text-base sm:text-lg text-slate-600 font-medium max-w-lg mx-auto">
          La información y tableros correspondientes al rubro de{' '}
          <strong className="text-slate-900">{titulo}</strong> se encuentran actualmente en proceso de integración y validación.
        </p>

        {subtitulo && (
          <p className="mt-1 text-xs sm:text-sm text-slate-400 italic">
            {subtitulo}
          </p>
        )}

        {/* Botón para volver */}
        <div className="mt-8 pt-6 border-t border-pink-100 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={onVolver}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-[#8A185B] hover:bg-[#7D1A56] text-white border-b-2 border-[#E86C1D] transition-all cursor-pointer shadow-md active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Índice General</span>
          </button>
        </div>
      </div>
    </div>
  );
};
