import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Upload, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight,
  Sparkles,
  BookmarkCheck,
  RotateCcw
} from 'lucide-react';
import { ColumnMapping, IntercoRecord } from '../types';
import { 
  parseExcelWorkbook, 
  transformRawDataToRecords, 
  LIVERPOOL_STANDARD_MAPPING, 
  getSavedColumnMapping, 
  saveColumnMapping 
} from '../utils/excelParser';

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
  onLoadSample
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawRecordsBySheet, setRawRecordsBySheet] = useState<Record<string, any[]>>({});
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [availableHeaders, setAvailableHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>(getSavedColumnMapping);
  const [previewRows, setPreviewRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedSuccessAlert, setSavedSuccessAlert] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync with saved mappings whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setMapping(getSavedColumnMapping());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const updateMapping = (newMapping: ColumnMapping) => {
    setMapping(newMapping);
    saveColumnMapping(newMapping);
    setSavedSuccessAlert(true);
    setTimeout(() => setSavedSuccessAlert(false), 3000);
  };

  const handleResetToDefault = () => {
    updateMapping({ ...LIVERPOOL_STANDARD_MAPPING });
  };

  const handleFile = async (file: File) => {
    if (!file) return;
    setErrorMsg('');
    setLoading(true);
    setSelectedFile(file);

    try {
      const buffer = await file.arrayBuffer();
      const result = parseExcelWorkbook(buffer);

      if (result.sheetNames.length === 0) {
        throw new Error('El archivo no contiene hojas de cálculo válidas.');
      }

      setSheetNames(result.sheetNames);
      setRawRecordsBySheet(result.recordsBySheet);
      
      const firstSheet = result.sheetNames[0];
      setActiveSheet(firstSheet);
      
      const currentRows = result.recordsBySheet[firstSheet] || [];
      if (currentRows.length === 0) {
        throw new Error('La primera hoja seleccionada no tiene filas.');
      }

      const headers = Object.keys(currentRows[0] || {});
      setAvailableHeaders(headers);
      setMapping(result.autoDetectedMapping);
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
      setErrorMsg('Seleccione una hoja válida.');
      return;
    }

    const rows = rawRecordsBySheet[activeSheet];
    if (rows.length === 0) {
      setErrorMsg('La hoja seleccionada está vacía.');
      return;
    }

    if (!mapping.sociedadCol) {
      setErrorMsg('Debe seleccionar la columna para "Sociedad".');
      return;
    }

    if (!mapping.contralorCol) {
      setErrorMsg('Debe seleccionar la columna para "Contralor".');
      return;
    }

    if (!mapping.importeMLCol) {
      setErrorMsg('Debe seleccionar la columna para "Importe en moneda local".');
      return;
    }

    if (!mapping.kpiNumCol) {
      setErrorMsg('Debe seleccionar la columna para "KPI NUM".');
      return;
    }

    try {
      const transformed = transformRawDataToRecords(rows, mapping);
      onDataLoaded(transformed, selectedFile?.name || 'PA_Intercos_30Jun2026.xlsx');
      onClose();
    } catch (err: any) {
      setErrorMsg('Error transformando los registros: ' + err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-rose-100 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-5 border-b border-rose-100 bg-gradient-to-r from-rose-50/60 via-white to-pink-50/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#E10098]/10 text-[#E10098] flex items-center justify-center border border-[#E10098]/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-1.5">
                <span>Subir Libro de Excel</span>
                <span className="text-[#E10098]">PA Intercos</span>
              </h2>
              <p className="text-xs text-slate-500">
                Archivo Excel (.xlsx, .xls) al 30 de junio 2026 (~5,799 filas)
              </p>
            </div>
          </div>
          <button
            id="btn-close-upload-modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          
          {/* Upload Zone */}
          <div
            id="dropzone-excel"
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
              dragActive 
                ? 'border-[#E10098] bg-pink-50/80 scale-[0.99]' 
                : selectedFile 
                  ? 'border-[#E10098]/50 bg-pink-50/20' 
                  : 'border-slate-300 hover:border-[#E10098]/40 bg-slate-50/50 hover:bg-pink-50/20'
            }`}
          >
            <input
              ref={fileInputRef}
              id="input-file-excel"
              type="file"
              accept=".xlsx, .xls, .csv"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFile(e.target.files[0]);
                }
              }}
            />
            
            <div className="flex flex-col items-center justify-center gap-2">
              <div className="h-12 w-12 rounded-full bg-[#E10098]/10 text-[#E10098] flex items-center justify-center">
                <Upload className="w-6 h-6" />
              </div>
              {selectedFile ? (
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB • {rawRecordsBySheet[activeSheet]?.length || 0} filas detectadas
                  </p>
                  <p className="text-xs text-[#BE185D] font-bold mt-1">
                    Haga clic o arrastre para reemplazar el archivo
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    Arrastra y suelta tu libro de Excel aquí, o <span className="text-[#E10098] underline">haz clic para examinar</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Formatos soportados: Microsoft Excel (.xlsx, .xls) con 5,799+ filas
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Quick Demo Pre-seed Option */}
          <div className="p-3.5 bg-gradient-to-r from-rose-50/50 via-white to-pink-50/50 rounded-xl border border-rose-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[#E10098]" />
              <div>
                <p className="text-xs font-bold text-slate-800">¿Deseas probar con datos de muestra?</p>
                <p className="text-[11px] text-slate-500">Carga la base de datos muestra estándar con 5,799 partidas al 30 junio 2026.</p>
              </div>
            </div>
            <button
              id="btn-modal-load-sample"
              onClick={() => {
                onLoadSample();
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#BE185D] hover:bg-rose-50 border border-rose-200 transition-colors shadow-2xs shrink-0 cursor-pointer"
            >
              Cargar Muestra
            </button>
          </div>

          {/* Column Mapper & Sheet Selection */}
          {selectedFile && sheetNames.length > 0 && (
            <div className="space-y-4 pt-2 border-t border-rose-100">
              
              {/* Sheet selector */}
              {sheetNames.length > 1 && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Hoja del Libro de Excel
                  </label>
                  <select
                    id="select-sheet-name"
                    value={activeSheet}
                    onChange={(e) => handleSheetChange(e.target.value)}
                    className="w-full py-2 px-3 bg-white rounded-lg border border-slate-300 text-xs text-slate-800 focus:ring-2 focus:ring-[#E10098]/30 focus:border-[#E10098]"
                  >
                    {sheetNames.map((s) => (
                      <option key={s} value={s}>
                        {s} ({rawRecordsBySheet[s]?.length || 0} filas)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Column Mapping Grid */}
              <div>
                {/* Permanent Saved Template Banner */}
                <div className="mb-3.5 p-3 bg-gradient-to-r from-emerald-50/90 via-pink-50/50 to-rose-50/80 rounded-xl border border-emerald-200/80 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="h-7 w-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                        <BookmarkCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-xs font-black text-slate-800">
                            Columnas fijadas permanentemente
                          </h4>
                          <span className="text-[10px] font-bold px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded-md border border-emerald-200">
                            Siempre activas
                          </span>
                          {savedSuccessAlert && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 bg-pink-100 text-[#BE185D] rounded-md animate-pulse">
                              ¡Guardado!
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Estas 8 columnas se mantendrán asignadas por defecto para cualquier libro de Excel que subas:
                        </p>
                      </div>
                    </div>
                    <button
                      id="btn-reset-liverpool-columns"
                      type="button"
                      onClick={handleResetToDefault}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:text-[#BE185D] bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-lg shadow-2xs transition-colors shrink-0 cursor-pointer"
                      title="Restablecer exactamente las 8 columnas estándar de Liverpool"
                    >
                      <RotateCcw className="w-3 h-3 text-[#E10098]" />
                      <span>Restablecer plantilla</span>
                    </button>
                  </div>

                  {/* Summary pills of the fixed columns */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 mt-2.5 pt-2 border-t border-emerald-200/40 text-[10px] font-mono">
                    <div className="bg-white/90 px-2 py-1 rounded border border-emerald-100 truncate">
                      <span className="font-bold text-slate-500">1. Sociedad:</span> <span className="font-extrabold text-slate-800">{mapping.sociedadCol || 'Sociedad'}</span>
                    </div>
                    <div className="bg-white/90 px-2 py-1 rounded border border-emerald-100 truncate">
                      <span className="font-bold text-slate-500">2. SOC NOMBRE:</span> <span className="font-extrabold text-[#BE185D]">{mapping.socNombreCol || 'SOC NOMBRE'}</span>
                    </div>
                    <div className="bg-white/90 px-2 py-1 rounded border border-emerald-100 truncate">
                      <span className="font-bold text-slate-500">3. Contralor:</span> <span className="font-extrabold text-slate-800">{mapping.contralorCol || 'Contralor'}</span>
                    </div>
                    <div className="bg-white/90 px-2 py-1 rounded border border-emerald-100 truncate">
                      <span className="font-bold text-slate-500">4. Importe:</span> <span className="font-extrabold text-slate-800">{mapping.importeMLCol || 'Importe en moneda local'}</span>
                    </div>
                    <div className="bg-white/90 px-2 py-1 rounded border border-emerald-100 truncate">
                      <span className="font-bold text-slate-500">5. KPI:</span> <span className="font-extrabold text-slate-800">{mapping.kpiNumCol || 'KPI NUM'}</span>
                    </div>
                    <div className="bg-white/90 px-2 py-1 rounded border border-emerald-100 truncate">
                      <span className="font-bold text-slate-500">6. Mes:</span> <span className="font-extrabold text-slate-800">{mapping.periodoCol || 'Ejercicio / mes'}</span>
                    </div>
                    <div className="bg-white/90 px-2 py-1 rounded border border-emerald-100 truncate">
                      <span className="font-bold text-slate-500">7. Trim (Q):</span> <span className="font-extrabold text-slate-800">{mapping.trimestreCol || 'PERIODO'}</span>
                    </div>
                    <div className="bg-white/90 px-2 py-1 rounded border border-emerald-100 truncate">
                      <span className="font-bold text-slate-500">8. Año:</span> <span className="font-extrabold text-slate-800">{mapping.ejercicioCol || 'AÑO'}</span>
                    </div>
                    <div className="bg-white/90 px-2 py-1 rounded border border-emerald-100 truncate">
                      <span className="font-bold text-slate-500">9. Clase:</span> <span className="font-extrabold text-slate-800">{mapping.tipoCol || 'Clase'}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-2.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Mapeo de Columnas Requeridas
                    </h3>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-[#E10098]/10 text-[#BE185D] border border-[#E10098]/20">
                      <CheckCircle2 className="w-3 h-3 text-[#E10098]" />
                      Fila 1: Encabezados leídos
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {availableHeaders.length} columnas detectadas
                  </span>
                </div>

                {/* Display detected columns from row 1 */}
                <div className="mb-3 p-2.5 bg-rose-50/30 rounded-lg border border-rose-100">
                  <p className="text-[11px] text-slate-600 font-bold mb-1.5">
                    Columnas leídas en la primera fila:
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {availableHeaders.map((h, i) => (
                      <span
                        key={i}
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-medium border shadow-2xs ${
                          [mapping.sociedadCol, mapping.contralorCol, mapping.importeMLCol, mapping.kpiNumCol, mapping.periodoCol, mapping.trimestreCol, mapping.ejercicioCol, mapping.tipoCol].includes(h)
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  
                  {/* Sociedad */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      1. Columna de Sociedad <span className="text-[#E10098]">*</span>
                    </label>
                    <select
                      id="map-col-sociedad"
                      value={mapping.sociedadCol}
                      onChange={(e) => updateMapping({ ...mapping, sociedadCol: e.target.value })}
                      className="w-full py-1.5 px-2.5 bg-white rounded-lg border border-slate-300 text-xs font-medium text-slate-900 focus:border-[#E10098] focus:ring-1 focus:ring-[#E10098]"
                    >
                      <option value="">-- Seleccionar Columna --</option>
                      {mapping.sociedadCol && !availableHeaders.includes(mapping.sociedadCol) && (
                        <option value={mapping.sociedadCol}>{mapping.sociedadCol} (Predeterminado)</option>
                      )}
                      {availableHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* SOC NOMBRE (Liverpool) */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>2. SOC NOMBRE (Filtros de Sociedad)</span>
                      <span className="text-[10px] text-[#BE185D] font-extrabold bg-pink-100 px-1.5 py-0.2 rounded">Prioritario</span>
                    </label>
                    <select
                      id="map-col-soc-nombre"
                      value={mapping.socNombreCol || ''}
                      onChange={(e) => updateMapping({ ...mapping, socNombreCol: e.target.value })}
                      className="w-full py-1.5 px-2.5 bg-white rounded-lg border border-pink-300 text-xs font-bold text-slate-900 focus:border-[#E10098] focus:ring-1 focus:ring-[#E10098]"
                    >
                      <option value="">-- Detección automática (SOC NOMBRE) --</option>
                      {mapping.socNombreCol && !availableHeaders.includes(mapping.socNombreCol) && (
                        <option value={mapping.socNombreCol}>{mapping.socNombreCol} (Predeterminado)</option>
                      )}
                      {availableHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Contralor */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      2. Columna de Contralor <span className="text-[#E10098]">*</span>
                    </label>
                    <select
                      id="map-col-contralor"
                      value={mapping.contralorCol}
                      onChange={(e) => updateMapping({ ...mapping, contralorCol: e.target.value })}
                      className="w-full py-1.5 px-2.5 bg-white rounded-lg border border-slate-300 text-xs font-medium text-slate-900 focus:border-[#E10098] focus:ring-1 focus:ring-[#E10098]"
                    >
                      <option value="">-- Seleccionar Columna --</option>
                      {mapping.contralorCol && !availableHeaders.includes(mapping.contralorCol) && (
                        <option value={mapping.contralorCol}>{mapping.contralorCol} (Predeterminado)</option>
                      )}
                      {availableHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Importe en moneda local */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      3. Importe en moneda local <span className="text-[#E10098]">*</span>
                    </label>
                    <select
                      id="map-col-importe"
                      value={mapping.importeMLCol}
                      onChange={(e) => updateMapping({ ...mapping, importeMLCol: e.target.value })}
                      className="w-full py-1.5 px-2.5 bg-white rounded-lg border border-slate-300 text-xs font-medium text-slate-900 focus:border-[#E10098] focus:ring-1 focus:ring-[#E10098]"
                    >
                      <option value="">-- Seleccionar Columna --</option>
                      {mapping.importeMLCol && !availableHeaders.includes(mapping.importeMLCol) && (
                        <option value={mapping.importeMLCol}>{mapping.importeMLCol} (Predeterminado)</option>
                      )}
                      {availableHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* KPI NUM */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      4. KPI NUM <span className="text-[#E10098]">*</span>
                    </label>
                    <select
                      id="map-col-kpi"
                      value={mapping.kpiNumCol}
                      onChange={(e) => updateMapping({ ...mapping, kpiNumCol: e.target.value })}
                      className="w-full py-1.5 px-2.5 bg-white rounded-lg border border-slate-300 text-xs font-medium text-slate-900 focus:border-[#E10098] focus:ring-1 focus:ring-[#E10098]"
                    >
                      <option value="">-- Seleccionar Columna --</option>
                      {mapping.kpiNumCol && !availableHeaders.includes(mapping.kpiNumCol) && (
                        <option value={mapping.kpiNumCol}>{mapping.kpiNumCol} (Predeterminado)</option>
                      )}
                      {availableHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Periodo Contable / Mes */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>5. Columna de Periodo / Mes</span>
                      <span className="text-[10px] text-slate-500 font-medium">Opcional</span>
                    </label>
                    <select
                      id="map-col-periodo"
                      value={mapping.periodoCol || ''}
                      onChange={(e) => updateMapping({ ...mapping, periodoCol: e.target.value })}
                      className="w-full py-1.5 px-2.5 bg-white rounded-lg border border-slate-300 text-xs font-medium text-slate-900 focus:border-[#E10098] focus:ring-1 focus:ring-[#E10098]"
                    >
                      <option value="">-- Detección automática (Periodo / Mes) --</option>
                      {mapping.periodoCol && !availableHeaders.includes(mapping.periodoCol) && (
                        <option value={mapping.periodoCol}>{mapping.periodoCol} (Predeterminado)</option>
                      )}
                      {availableHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Trimestre (Q1, Q2, Q3, Q4) */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>6. Trimestre (Q1, Q2, Q3, Q4)</span>
                      <span className="text-[10px] text-[#BE185D] font-extrabold bg-pink-100 px-1.5 py-0.2 rounded">Q1 - Q4</span>
                    </label>
                    <select
                      id="map-col-trimestre"
                      value={mapping.trimestreCol || ''}
                      onChange={(e) => updateMapping({ ...mapping, trimestreCol: e.target.value })}
                      className="w-full py-1.5 px-2.5 bg-white rounded-lg border border-slate-300 text-xs font-medium text-slate-900 focus:border-[#E10098] focus:ring-1 focus:ring-[#E10098]"
                    >
                      <option value="">-- Detección automática (Trimestre / Quarter / Q) --</option>
                      {mapping.trimestreCol && !availableHeaders.includes(mapping.trimestreCol) && (
                        <option value={mapping.trimestreCol}>{mapping.trimestreCol} (Predeterminado)</option>
                      )}
                      {availableHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Ejercicio / Año */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                      <span>7. Columna de Ejercicio / Año</span>
                      <span className="text-[10px] text-slate-500 font-medium">Opcional</span>
                    </label>
                    <select
                      id="map-col-ejercicio"
                      value={mapping.ejercicioCol || ''}
                      onChange={(e) => updateMapping({ ...mapping, ejercicioCol: e.target.value })}
                      className="w-full py-1.5 px-2.5 bg-white rounded-lg border border-slate-300 text-xs font-medium text-slate-900 focus:border-[#E10098] focus:ring-1 focus:ring-[#E10098]"
                    >
                      <option value="">-- Detección automática (Ejercicio / Año) --</option>
                      {mapping.ejercicioCol && !availableHeaders.includes(mapping.ejercicioCol) && (
                        <option value={mapping.ejercicioCol}>{mapping.ejercicioCol} (Predeterminado)</option>
                      )}
                      {availableHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                  {/* Tipo / Acreedor o Deudor */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      8. Acreedor / Deudor (Opcional por signo)
                    </label>
                    <select
                      id="map-col-tipo"
                      value={mapping.tipoCol}
                      onChange={(e) => updateMapping({ ...mapping, tipoCol: e.target.value })}
                      className="w-full py-1.5 px-2.5 bg-white rounded-lg border border-slate-300 text-xs font-medium text-slate-900 focus:border-[#E10098] focus:ring-1 focus:ring-[#E10098]"
                    >
                      <option value="">-- Detección automática por Signo (+ / -) --</option>
                      {mapping.tipoCol && !availableHeaders.includes(mapping.tipoCol) && (
                        <option value={mapping.tipoCol}>{mapping.tipoCol} (Predeterminado)</option>
                      )}
                      {availableHeaders.map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>

                </div>
              </div>

              {/* Data Preview */}
              {previewRows.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 mb-1.5">
                    Vista previa de los primeros 5 registros:
                  </h4>
                  <div className="overflow-x-auto border border-rose-100 rounded-lg max-h-36">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-rose-50/70 text-slate-700 sticky top-0 font-bold">
                        <tr>
                          {availableHeaders.slice(0, 6).map((h) => (
                            <th key={h} className="py-1.5 px-2.5 border-b border-rose-100 truncate max-w-[120px]">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-50">
                        {previewRows.map((r, i) => (
                          <tr key={i} className="hover:bg-pink-50/40">
                            {availableHeaders.slice(0, 6).map((h) => (
                              <td key={h} className="py-1.5 px-2.5 truncate max-w-[120px] text-slate-700">
                                {String(r[h] ?? '')}
                              </td>
                            ))}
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

        {/* Modal Footer */}
        <div className="p-4 border-t border-rose-100 bg-rose-50/30 flex items-center justify-between">
          <button
            id="btn-cancel-upload"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            Cancelar
          </button>

          <button
            id="btn-process-upload"
            onClick={handleConfirm}
            disabled={!selectedFile || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#E10098] hover:bg-[#C20083] disabled:opacity-50 text-white transition-colors cursor-pointer shadow-xs"
          >
            <span>Generar Matriz y Cargar</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
};

