import React, { useState, useRef } from 'react';
import { 
  X, 
  Upload, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight,
  Building2,
  UserCheck,
  Users,
  Award,
  Sparkles,
  Download,
  Calendar,
  Coins,
  Layers
} from 'lucide-react';
import { AsociadoRecord } from '../types';
import { 
  parseExcelWorkbook, 
  detectAsociadosColumns, 
  transformRawDataToAsociados, 
  AsociadosColumnMapping,
  downloadAsociadosTemplate
} from '../utils/excelParser';

interface AsociadosFileUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDataLoaded: (records: AsociadoRecord[], fileName: string) => void;
  onLoadSample: () => void;
}

export const AsociadosFileUploadModal: React.FC<AsociadosFileUploadModalProps> = ({
  isOpen,
  onClose,
  onDataLoaded,
  onLoadSample
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawRecordsBySheet, setRawRecordsBySheet] = useState<Record<string, any[]>>({});
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [availableHeaders, setAvailableHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<AsociadosColumnMapping>({
    areaResponsableCol: '',
    contralorCol: '',
    responsableCol: '',
    noAsocCol: '',
    promedioFinalCol: '',
    socCol: '',
    tipoCol: '',
    periodoCol: '',
    saldoCol: '',
    partidasCol: '',
    partidasMenor90Col: '',
    saldoMenor90Col: '',
    partidasMayor90Col: '',
    saldoMayor90Col: '',
    partidasMenor120Col: '',
    saldoMenor120Col: '',
    partidasMenor180Col: '',
    saldoMenor180Col: '',
    partidasMayor180Col: '',
    saldoMayor180Col: ''
  });
  const [previewRows, setPreviewRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    if (!file) return;
    setErrorMsg('');
    setLoading(true);
    setSelectedFile(file);

    try {
      const buffer = await file.arrayBuffer();
      const result = parseExcelWorkbook(buffer);

      if (result.sheetNames.length === 0) {
        throw new Error('El archivo no contiene hojas de cálculo con datos válidos.');
      }

      setSheetNames(result.sheetNames);
      setRawRecordsBySheet(result.recordsBySheet);
      
      const firstSheet = result.sheetNames[0];
      setActiveSheet(firstSheet);
      
      const currentRows = result.recordsBySheet[firstSheet] || [];
      if (currentRows.length === 0) {
        throw new Error('La primera hoja seleccionada no tiene registros.');
      }

      const headers = Object.keys(currentRows[0] || {});
      setAvailableHeaders(headers);

      // Detect the 4 required columns
      const detected = detectAsociadosColumns(headers);
      setMapping(detected);
      setPreviewRows(currentRows.slice(0, 5));
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Ocurrió un error al leer el archivo Excel.');
    } finally {
      setLoading(false);
    }
  };

  const handleSheetChange = (sheetName: string) => {
    setActiveSheet(sheetName);
    const rows = rawRecordsBySheet[sheetName] || [];
    if (rows.length > 0) {
      const headers = Object.keys(rows[0] || {});
      setAvailableHeaders(headers);
      const detected = detectAsociadosColumns(headers);
      setMapping(detected);
      setPreviewRows(rows.slice(0, 5));
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleConfirm = () => {
    if (!activeSheet || !rawRecordsBySheet[activeSheet]) {
      setErrorMsg('Seleccione una hoja de cálculo válida.');
      return;
    }

    const rows = rawRecordsBySheet[activeSheet];
    if (rows.length === 0) {
      setErrorMsg('La hoja seleccionada está vacía.');
      return;
    }

    const contralorColSelected = mapping.contralorCol || mapping.responsableCol;
    if (!contralorColSelected) {
      setErrorMsg('Debe seleccionar la columna para "Contralor / Responsable".');
      return;
    }

    if (!mapping.noAsocCol) {
      setErrorMsg('Debe seleccionar la columna para "No. asoc."');
      return;
    }

    try {
      const transformed = transformRawDataToAsociados(rows, mapping);
      if (transformed.length === 0) {
        throw new Error('No se pudieron extraer registros válidos con las columnas seleccionadas.');
      }
      onDataLoaded(transformed, selectedFile ? selectedFile.name : 'Archivo_Excel.xlsx');
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al procesar las filas del archivo.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-pink-200 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] px-6 py-4.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-white/15 flex items-center justify-center border border-white/20">
              <FileSpreadsheet className="w-5 h-5 text-pink-200" />
            </div>
            <div>
              <h3 className="font-serif font-black text-lg text-white">
                Cargar Archivo Excel de Asociados
              </h3>
              <p className="text-xs text-pink-100">
                Mapeo automático de las 4 columnas requeridas
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          
          {/* Instructions and Download Template */}
          <div className="bg-pink-50/70 rounded-2xl p-4 border border-pink-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h4 className="text-xs font-black uppercase tracking-wider text-[#8A185B]">
                Columnas requeridas en tu archivo:
              </h4>
              <p className="text-xs text-slate-600">
                1. <strong>Área Responsable</strong> • 2. <strong>Responsable</strong> • 3. <strong>No. asoc.</strong> • 4. <strong>Promedio Final</strong>
              </p>
            </div>
            <button
              onClick={downloadAsociadosTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-white text-[#8A185B] border border-pink-200 hover:bg-pink-100/60 transition-all cursor-pointer shrink-0 shadow-2xs"
            >
              <Download className="w-3.5 h-3.5 text-[#8A185B]" />
              <span>Bajar Plantilla</span>
            </button>
          </div>

          {/* Upload Drop Zone */}
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
              dragActive
                ? 'border-[#8A185B] bg-pink-50'
                : 'border-pink-200 hover:border-[#8A185B] bg-[#FDFBFC] hover:bg-pink-50/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx, .xls, .csv"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFile(e.target.files[0]);
                }
              }}
              className="hidden"
            />
            
            <div className="flex flex-col items-center gap-2">
              <div className="h-12 w-12 rounded-2xl bg-pink-100 text-[#8A185B] flex items-center justify-center">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">
                {selectedFile ? selectedFile.name : 'Haz clic aquí o arrastra tu archivo Excel'}
              </p>
              <p className="text-xs text-slate-500">
                Archivos compatibles: .xlsx, .xls, .csv
              </p>
            </div>
          </div>

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center py-4 gap-2 text-xs font-bold text-[#8A185B]">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#8A185B]"></div>
              <span>Analizando hojas y detectando columnas...</span>
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Sheet Selection & Column Mapping */}
          {availableHeaders.length > 0 && (
            <div className="space-y-4 pt-2 border-t border-pink-100">
              
              {/* Sheet selector */}
              {sheetNames.length > 1 && (
                <div>
                  <label className="block text-xs font-bold text-[#8A185B] mb-1">
                    Seleccionar Hoja de Cálculo:
                  </label>
                  <select
                    value={activeSheet}
                    onChange={(e) => handleSheetChange(e.target.value)}
                    className="w-full text-xs bg-white border border-pink-200 rounded-xl px-3 py-2 text-slate-800 font-medium focus:ring-2 focus:ring-[#8A185B]"
                  >
                    {sheetNames.map((s) => (
                      <option key={s} value={s}>
                        Hoja: {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Column Mapping Grid */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-[#8A185B] mb-3 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Verificación de Mapeo de Columnas</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  
                  {/* Área Responsable (Columna K) */}
                  <div className="p-3 rounded-xl bg-pink-50/50 border border-pink-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#8A185B]" />
                      <span>Columna Área Responsable (Columna K):</span>
                    </label>
                    <select
                      value={mapping.areaResponsableCol}
                      onChange={(e) => setMapping(prev => ({ ...prev, areaResponsableCol: e.target.value }))}
                      className="w-full text-xs bg-white border border-pink-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Seleccionar Columna --</option>
                      {availableHeaders.map((h, i) => (
                        <option key={h} value={h}>
                          {i === 10 ? `[Columna K] ${h}` : i === 9 ? `[Columna J] ${h}` : h}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Responsable (Columna J) */}
                  <div className="p-3 rounded-xl bg-pink-50/50 border border-pink-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-[#8A185B]" />
                      <span>Columna Responsable (Columna J):</span>
                    </label>
                    <select
                      value={mapping.contralorCol || mapping.responsableCol || ''}
                      onChange={(e) => {
                        setErrorMsg('');
                        setMapping(prev => ({ 
                          ...prev, 
                          contralorCol: e.target.value,
                          responsableCol: e.target.value 
                        }));
                      }}
                      className="w-full text-xs bg-white border border-pink-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Seleccionar Columna --</option>
                      {availableHeaders.map((h, i) => (
                        <option key={h} value={h}>
                          {i === 9 ? `[Columna J] ${h}` : i === 10 ? `[Columna K] ${h}` : h}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* No. asoc. */}
                  <div className="p-3 rounded-xl bg-pink-50/50 border border-pink-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#8A185B]" />
                      <span>Columna No. asoc. (Conteo Asociados):</span>
                    </label>
                    <select
                      value={mapping.noAsocCol}
                      onChange={(e) => setMapping(prev => ({ ...prev, noAsocCol: e.target.value }))}
                      className="w-full text-xs bg-white border border-pink-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Seleccionar Columna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* SALDO (Importe) */}
                  <div className="p-3 rounded-xl bg-pink-50/50 border border-pink-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-[#8A185B]" />
                      <span>Columna SALDO (Importe):</span>
                    </label>
                    <select
                      value={mapping.saldoCol || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, saldoCol: e.target.value }))}
                      className="w-full text-xs bg-white border border-pink-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Seleccionar Columna (Opcional si usa &lt;90 / &gt;90) --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Partidas */}
                  <div className="p-3 rounded-xl bg-pink-50/50 border border-pink-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#8A185B]" />
                      <span>Columna Partidas:</span>
                    </label>
                    <select
                      value={mapping.partidasCol || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, partidasCol: e.target.value }))}
                      className="w-full text-xs bg-white border border-pink-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Seleccionar Columna (Opcional si usa &lt;90 / &gt;90) --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Soc (Sociedades) */}
                  <div className="p-3 rounded-xl bg-pink-50/50 border border-pink-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#8A185B]" />
                      <span>Columna Soc (Sociedades):</span>
                    </label>
                    <select
                      value={mapping.socCol}
                      onChange={(e) => setMapping(prev => ({ ...prev, socCol: e.target.value }))}
                      className="w-full text-xs bg-white border border-pink-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Seleccionar Columna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* TIPO (Deudor / Acreedor) */}
                  <div className="p-3 rounded-xl bg-pink-50/50 border border-pink-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-[#8A185B]" />
                      <span>Columna TIPO (Deudor / Acreedor):</span>
                    </label>
                    <select
                      value={mapping.tipoCol}
                      onChange={(e) => setMapping(prev => ({ ...prev, tipoCol: e.target.value }))}
                      className="w-full text-xs bg-white border border-pink-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Seleccionar Columna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Periodo */}
                  <div className="p-3 rounded-xl bg-pink-50/50 border border-pink-200 sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#8A185B]" />
                      <span>Columna Periodo:</span>
                    </label>
                    <select
                      value={mapping.periodoCol}
                      onChange={(e) => setMapping(prev => ({ ...prev, periodoCol: e.target.value }))}
                      className="w-full text-xs bg-white border border-pink-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Seleccionar Columna (Opcional) --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Tabla 3: Antigüedad de Partidas y Saldos */}
                  <div className="sm:col-span-2 pt-2 border-t border-pink-200">
                    <div className="text-xs font-bold text-[#8A185B] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <span>Columnas Tabla 3 (Antigüedad &lt;90d / &gt;90d - Opcionales):</span>
                    </div>
                  </div>

                  {/* No. Partidas <90 días */}
                  <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-200">
                    <label className="block text-[11px] font-bold text-sky-900 mb-1">
                      Partidas Menor a 90 días (No. Partidas &lt;90 días):
                    </label>
                    <select
                      value={mapping.partidasMenor90Col || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, partidasMenor90Col: e.target.value }))}
                      className="w-full text-xs bg-white border border-sky-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Auto / Ninguna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Importe Total <90 días */}
                  <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-200">
                    <label className="block text-[11px] font-bold text-sky-900 mb-1">
                      Saldo Menor a 90 días (Importe Total &lt;90 días):
                    </label>
                    <select
                      value={mapping.saldoMenor90Col || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, saldoMenor90Col: e.target.value }))}
                      className="w-full text-xs bg-white border border-sky-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Auto / Ninguna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* No. Partidas >90 días */}
                  <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                    <label className="block text-[11px] font-bold text-amber-900 mb-1">
                      Partidas Mayor 90 días (No. Partidas &gt;90 días):
                    </label>
                    <select
                      value={mapping.partidasMayor90Col || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, partidasMayor90Col: e.target.value }))}
                      className="w-full text-xs bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Auto / Ninguna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Importe Total >90 días */}
                  <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                    <label className="block text-[11px] font-bold text-amber-900 mb-1">
                      Importe Total &gt;90 días (Saldo Mayor 90 días):
                    </label>
                    <select
                      value={mapping.saldoMayor90Col || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, saldoMayor90Col: e.target.value }))}
                      className="w-full text-xs bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Auto / Ninguna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Tabla 6: Todas las Antigüedades (91-120d, 121-180d, >180d) */}
                  <div className="sm:col-span-2 pt-2 border-t border-pink-200">
                    <div className="text-xs font-bold text-[#8A185B] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <span>Columnas Tabla 6 (Partidas 91-120d, 121-180d, Mayor a 180d y Saldos - Opcionales):</span>
                    </div>
                  </div>

                  {/* Partidas 91-120 días */}
                  <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200">
                    <label className="block text-[11px] font-bold text-indigo-900 mb-1">
                      Partidas 91-120 días:
                    </label>
                    <select
                      value={mapping.partidasMenor120Col || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, partidasMenor120Col: e.target.value }))}
                      className="w-full text-xs bg-white border border-indigo-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Auto / Ninguna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Saldo Menor 120 días */}
                  <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200">
                    <label className="block text-[11px] font-bold text-indigo-900 mb-1">
                      Saldo Menor 120 días (Importe &lt;120d):
                    </label>
                    <select
                      value={mapping.saldoMenor120Col || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, saldoMenor120Col: e.target.value }))}
                      className="w-full text-xs bg-white border border-indigo-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Auto / Ninguna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Partidas 121-180 días */}
                  <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                    <label className="block text-[11px] font-bold text-amber-900 mb-1">
                      Partidas 121-180 días:
                    </label>
                    <select
                      value={mapping.partidasMenor180Col || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, partidasMenor180Col: e.target.value }))}
                      className="w-full text-xs bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Auto / Ninguna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Saldo Menor a 180 días */}
                  <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                    <label className="block text-[11px] font-bold text-amber-900 mb-1">
                      Saldo Menor a 180 días (Importe &lt;180d):
                    </label>
                    <select
                      value={mapping.saldoMenor180Col || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, saldoMenor180Col: e.target.value }))}
                      className="w-full text-xs bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Auto / Ninguna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Partidas mayor a 180 días */}
                  <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200">
                    <label className="block text-[11px] font-bold text-rose-900 mb-1">
                      Partidas mayor a 180 días:
                    </label>
                    <select
                      value={mapping.partidasMayor180Col || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, partidasMayor180Col: e.target.value }))}
                      className="w-full text-xs bg-white border border-rose-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Auto / Ninguna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Saldo Mayor a 180 días */}
                  <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200">
                    <label className="block text-[11px] font-bold text-rose-900 mb-1">
                      Saldo Mayor a 180 días (Importe &gt;180d):
                    </label>
                    <select
                      value={mapping.saldoMayor180Col || ''}
                      onChange={(e) => setMapping(prev => ({ ...prev, saldoMayor180Col: e.target.value }))}
                      className="w-full text-xs bg-white border border-rose-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-800"
                    >
                      <option value="">-- Auto / Ninguna --</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                </div>
              </div>

              {/* Live Preview of first few rows */}
              {previewRows.length > 0 && (
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                  <div className="text-[11px] font-black uppercase text-slate-500 mb-2">
                    Vista previa de datos detectados ({rawRecordsBySheet[activeSheet]?.length || 0} filas en total):
                  </div>
                  <div className="overflow-x-auto text-[11px]">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-700 font-bold">
                          <th className="p-1.5 text-left">Área</th>
                          <th className="p-1.5 text-left">Responsable</th>
                          <th className="p-1.5 text-left">No. asoc.</th>
                          <th className="p-1.5 text-right">Promedio Final</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {previewRows.map((r, i) => (
                          <tr key={i} className="text-slate-600">
                            <td className="p-1.5 font-medium truncate max-w-[140px]">{r[mapping.areaResponsableCol] || '-'}</td>
                            <td className="p-1.5 truncate max-w-[140px]">{r[mapping.responsableCol] || '-'}</td>
                            <td className="p-1.5 font-mono">{r[mapping.noAsocCol] || '-'}</td>
                            <td className="p-1.5 text-right font-mono font-bold text-[#8A185B]">{r[mapping.promedioFinalCol] || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="bg-[#FFF9FA] px-6 py-4 border-t border-pink-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            onClick={() => {
              onLoadSample();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8E135F] hover:text-[#8A185B] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Usar dataset muestra de Liverpool</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-pink-100/60 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              disabled={availableHeaders.length === 0}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-black bg-[#8A185B] text-white hover:bg-[#7D1A56] border-b-2 border-[#E86C1D] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm active:scale-98 cursor-pointer"
            >
              <span>Procesar y Mostrar Tabla</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
