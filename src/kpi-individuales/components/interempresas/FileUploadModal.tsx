import React, { useState } from 'react';
import { IntercoRecord } from '../../types/interempresas';
import { parseUploadedExcel } from '../../utils/interempresasParser';
import { UploadCloud, FileSpreadsheet, X, CheckCircle2, RotateCcw, AlertTriangle } from 'lucide-react';

interface FileUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDataLoaded: (records: IntercoRecord[], fileName: string) => void;
  onLoadSample: () => void;
}

export const FileUploadModal: React.FC<FileUploadModalProps> = ({
  isOpen,
  onClose,
  onDataLoaded,
  onLoadSample,
}) => {
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setErrorMessage('');

    try {
      const records = await parseUploadedExcel(file);
      onDataLoaded(records, `${file.name} (${records.length.toLocaleString('es-MX')} partidas)`);
      setIsProcessing(false);
      onClose();
    } catch (err) {
      console.error(err);
      setErrorMessage('No se pudo procesar el archivo Excel. Asegúrese de que sea un formato válido (.xlsx).');
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border-2 border-pink-200 space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center absolute top-4 right-4 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1">
          <div className="w-10 h-10 rounded-xl bg-pink-100 text-[#8A185B] flex items-center justify-center">
            <UploadCloud className="w-5 h-5" />
          </div>
          <h3 className="text-xl font-black text-slate-900 uppercase">
            Cargar Archivo Excel de Partidas Abiertas
          </h3>
          <p className="text-xs text-slate-500">
            Sube tu archivo de conciliación interempresas o restablece la muestra oficial del Grupo Liverpool
          </p>
        </div>

        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Drag & Drop Area */}
        <label className="block border-2 border-dashed border-pink-300 hover:border-[#8A185B] rounded-2xl p-6 text-center cursor-pointer transition-all bg-pink-50/30 hover:bg-pink-50/60">
          <FileSpreadsheet className="w-10 h-10 text-[#8A185B] mx-auto mb-2 opacity-80" />
          <span className="text-xs font-black text-slate-800 block">
            {isProcessing ? 'Procesando archivo...' : 'Selecciona o arrastra tu archivo Excel (.xlsx)'}
          </span>
          <span className="text-[11px] text-slate-500 block mt-1">
            Compatible con reportes SAP de partidas abiertas intercompañías
          </span>
          <input
            type="file"
            accept=".xlsx, .xls"
            onChange={handleFileChange}
            disabled={isProcessing}
            className="hidden"
          />
        </label>

        {/* Cargar dataset oficial */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium">Dataset predeterminado:</span>
          <button
            type="button"
            onClick={() => {
              onLoadSample();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-[#8A185B] hover:bg-pink-100 border border-pink-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Cargar 98,983 partidas oficiales</span>
          </button>
        </div>
      </div>
    </div>
  );
};
