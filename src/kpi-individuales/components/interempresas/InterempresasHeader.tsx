import React from 'react';
import { UploadCloud, RotateCcw, Download, Building, Users, FileSpreadsheet } from 'lucide-react';

interface InterempresasHeaderProps {
  totalRows: number;
  fileName: string;
  sociedadesCount: number;
  contraloresCount: number;
  onOpenUpload: () => void;
  onLoadSample: () => void;
  onExportPivot: () => void;
}

export const InterempresasHeader: React.FC<InterempresasHeaderProps> = ({
  totalRows,
  fileName,
  sociedadesCount,
  contraloresCount,
  onOpenUpload,
  onLoadSample,
  onExportPivot,
}) => {
  return (
    <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white p-5 sm:p-6 rounded-2xl shadow-md border-2 border-[#E86C1D] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
      {/* Información Principal del Reporte */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-pink-100 text-[#8A185B] border border-white/20">
            KPI INTEREMPRESAS • LIVERPOOL
          </span>
          <span className="text-white/40">•</span>
          <span className="text-xs font-mono font-bold text-pink-200">
            Corte al 30 de junio 2026
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white font-serif">
          Informe de Partidas Abiertas por Sociedad y Contralor
        </h2>

        <div className="flex items-center gap-4 text-xs text-pink-100 flex-wrap pt-0.5">
          <span className="flex items-center gap-1.5 font-bold">
            <FileSpreadsheet className="w-3.5 h-3.5 text-amber-300" />
            <strong className="text-white font-mono">{fileName}</strong>
          </span>
          <span className="text-white/30">•</span>
          <span className="flex items-center gap-1">
            <Building className="w-3.5 h-3.5 text-pink-300" />
            <strong className="text-white">{sociedadesCount}</strong> Sociedades
          </span>
          <span className="text-white/30">•</span>
          <span className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-pink-300" />
            <strong className="text-white">{contraloresCount}</strong> Contralores
          </span>
        </div>
      </div>

      {/* Botones de Acción */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-white/20 hover:bg-white text-white hover:text-[#6E0C42] transition-all cursor-pointer shadow-xs border border-white/30"
          title="Subir archivo Excel con partidas abiertas"
        >
          <UploadCloud className="w-3.5 h-3.5" />
          <span>Subir Excel</span>
        </button>

        <button
          type="button"
          onClick={onLoadSample}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer border border-white/20"
          title="Restablecer dataset oficial de 98,983 partidas"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Muestra Oficial</span>
        </button>

        <button
          type="button"
          onClick={onExportPivot}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all cursor-pointer"
          title="Exportar resumen a archivo Excel .xlsx"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exportar Pivot</span>
        </button>
      </div>
    </div>
  );
};
