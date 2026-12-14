import React, { useRef } from 'react';
import { 
  Upload, 
  Download, 
  RotateCcw, 
  Layers, 
  CheckCircle2 
} from 'lucide-react';

interface HeaderProps {
  totalRecords: number;
  filteredCount: number;
  onExport: () => void;
  onImport: (file: File) => void;
  onReset: () => void;
  isCustomData: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  totalRecords,
  filteredCount,
  onExport,
  onImport,
  onReset,
  isCustomData,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImport(file);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <header className="bg-[#0a1f44] text-white border-b border-[#051430] sticky top-0 z-50 shadow-md" id="app-header">
      {/* Top Banner with Brand & File Actions */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0f2d6b] text-white flex items-center justify-center font-bold shadow-xs border border-[#1d4ed8]/40">
            <Layers className="w-5 h-5 text-sky-200" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-wider drop-shadow-md border-b-2 border-sky-400 pb-0.5">
                KPI LIGADO CONTABILIDAD ELECTRÓNICA
              </h1>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#112a59] text-sky-200 border border-[#1e40af]/60 shadow-xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                {totalRecords} filas activas
              </span>
              {filteredCount !== totalRecords && (
                <span className="text-xs text-sky-200 bg-[#16366f] px-2.5 py-1 rounded-full font-bold border border-[#2563eb]/50">
                  {filteredCount} filtradas
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons: Import, Export, Reset */}
        <div className="flex items-center flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
            id="excel-file-input"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-[#102d5e] hover:bg-[#163b7a] border border-[#1e40af]/60 transition-colors"
            title="Cargar archivo Excel propio (.xlsx, .xls, .csv)"
            id="btn-import-excel"
          >
            <Upload className="w-3.5 h-3.5 text-sky-300" />
            Cargar Excel
          </button>

          <button
            onClick={onExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-emerald-200 bg-[#064e3b]/80 hover:bg-[#064e3b] border border-emerald-600/60 transition-colors"
            title="Descargar base de datos filtrada a Excel"
            id="btn-export-excel"
          >
            <Download className="w-3.5 h-3.5 text-emerald-300" />
            Descargar Excel
          </button>

          {isCustomData && (
            <button
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-amber-200 bg-[#78350f]/80 hover:bg-[#78350f] border border-amber-600/60 transition-colors"
              title="Restaurar la base de datos predeterminada de 88 filas"
              id="btn-reset-data"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
              Restaurar 88 filas
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
