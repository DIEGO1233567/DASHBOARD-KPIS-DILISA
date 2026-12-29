import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  SlidersHorizontal, 
  Layers, 
  Check, 
  AlertCircle, 
  CheckCircle2, 
  Eye, 
  RotateCcw, 
  ArrowRight,
  HelpCircle,
  Table,
  BookmarkCheck,
  Sparkles
} from 'lucide-react';
import { ColumnMappingConfig, RawCuentasMayorRecord } from '../types';
import { 
  SheetMetadata, 
  parseRowsWithCustomMapping, 
  aggregateCuentasMayorData,
  OFFICIAL_PRESET_CONFIG,
  getSavedPresetConfig,
  savePresetConfig,
  resetPresetConfig
} from '../utils/excelParser';
import { FormattedAccountingNumber } from './FormattedAmount';

interface ColumnMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  sheetsData: Record<string, SheetMetadata>;
  sheetNames: string[];
  initialSheetName?: string;
  initialMapping?: ColumnMappingConfig;
  onApplyMapping: (
    records: RawCuentasMayorRecord[],
    mapping: ColumnMappingConfig,
    sheetName: string
  ) => void;
}

export const ColumnMappingModal: React.FC<ColumnMappingModalProps> = ({
  isOpen,
  onClose,
  sheetsData,
  sheetNames,
  initialSheetName,
  initialMapping,
  onApplyMapping,
}) => {
  const defaultSheet = useMemo(() => {
    if (initialSheetName && sheetsData[initialSheetName]) return initialSheetName;
    return sheetNames.find(s => s.trim().toUpperCase() === 'BASE') || sheetNames[0] || '';
  }, [initialSheetName, sheetsData, sheetNames]);

  const [activeSheet, setActiveSheet] = useState<string>(defaultSheet);
  const currentSheetMeta = sheetsData[activeSheet] || (sheetNames[0] ? sheetsData[sheetNames[0]] : undefined);

  const [mapping, setMapping] = useState<ColumnMappingConfig>(() => {
    if (initialMapping && initialMapping.sheetName === defaultSheet) {
      return initialMapping;
    }
    return currentSheetMeta?.defaultMapping || OFFICIAL_PRESET_CONFIG;
  });

  useEffect(() => {
    if (!isOpen || sheetNames.length === 0) return;
    setActiveSheet(defaultSheet);
    if (initialMapping && initialMapping.sheetName === defaultSheet) {
      setMapping(initialMapping);
    } else if (sheetsData[defaultSheet]?.defaultMapping) {
      setMapping(sheetsData[defaultSheet].defaultMapping);
    }
  }, [isOpen, defaultSheet, initialMapping, sheetsData, sheetNames.length]);

  // When sheet changes, reset mapping to that sheet's defaults
  const handleSheetChange = (newSheet: string) => {
    setActiveSheet(newSheet);
    const meta = sheetsData[newSheet];
    if (meta) {
      setMapping(meta.defaultMapping);
    }
  };

  const [savedPresetMsg, setSavedPresetMsg] = useState('');

  const handleResetAuto = () => {
    if (currentSheetMeta) {
      setMapping(currentSheetMeta.defaultMapping);
    }
  };

  const handleSaveAsPreset = () => {
    savePresetConfig(mapping);
    setSavedPresetMsg('¡Configuración guardada como predeterminada!');
    setTimeout(() => setSavedPresetMsg(''), 4000);
  };

  const handleResetToOfficialPreset = () => {
    const defaultPreset = resetPresetConfig();
    const targetSheet = sheetsData[defaultPreset.sheetName] ? defaultPreset.sheetName : activeSheet;
    setActiveSheet(targetSheet);
    const meta = sheetsData[targetSheet] || currentSheetMeta;
    if (meta) {
      setMapping(meta.defaultMapping);
    }
    setSavedPresetMsg('Valores oficiales restablecidos (Hoja BASE y 8 columnas).');
    setTimeout(() => setSavedPresetMsg(''), 4000);
  };

  // Live preview rows (parsed using current mapping)
  const previewRecords = useMemo(() => {
    if (!currentSheetMeta || currentSheetMeta.sampleRows.length === 0) return [];
    return parseRowsWithCustomMapping(currentSheetMeta.sampleRows, mapping);
  }, [currentSheetMeta, mapping]);

  if (!isOpen || sheetNames.length === 0) return null;

  // Target fields configuration
  const targetFields: Array<{
    key: keyof Omit<ColumnMappingConfig, 'sheetName'>;
    label: string;
    description: string;
    required: boolean;
    sampleExpected: string;
  }> = [
    {
      key: 'antiguedadCol',
      label: 'Antigüedad',
      description: 'Tramo o rango de días (ej. Menor a 90 días, Mayor a 180 días)',
      required: true,
      sampleExpected: 'Menor a 90 días',
    },
    {
      key: 'areaResponsableCol',
      label: 'Área Responsable',
      description: 'División o dirección corporativa',
      required: true,
      sampleExpected: 'Comercializadora, Inmobiliarias',
    },
    {
      key: 'contralorCol',
      label: 'Contralor',
      description: 'Nombre del contralor o responsable asignado',
      required: true,
      sampleExpected: 'Gerardo García, Jazmín Romero',
    },
    {
      key: 'calificacionCol',
      label: 'Calificación (KPI)',
      description: 'Puntuación o nota de evaluación (ej. 2.1, 3.0)',
      required: true,
      sampleExpected: '2.1',
    },
    {
      key: 'sociedadCol',
      label: 'Sociedad',
      description: 'Código o número de sociedad mercantil Liverpool',
      required: true,
      sampleExpected: '110, 112, 150, 170, 900',
    },
    {
      key: 'partidasCol',
      label: 'Partidas (Columna Partidas)',
      description: 'Columna "Partidas" de la base (se toma tal cual, ya sea positiva o con saldo negativo)',
      required: true,
      sampleExpected: '(13,479,758), 9,979,137, 120',
    },
    {
      key: 'sumaTotalCol',
      label: 'Suma Total (Importe Total)',
      description: 'Columna "Suma Total" de la base (se toma tal cual, ya sea positiva o negativa)',
      required: true,
      sampleExpected: '182,432,916, 4,005, ($450,000)',
    },
    {
      key: 'cuentaMayorCol',
      label: 'Cuenta de Mayor',
      description: 'Número contable de cuenta de mayor',
      required: true,
      sampleExpected: '13000005, 21020002',
    },
    {
      key: 'anoCol',
      label: 'Año / Ejercicio',
      description: 'Columna con el año contable o ejercicio fiscal',
      required: false,
      sampleExpected: '2024, 2023',
    },
  ];

  const columnsAvailable = currentSheetMeta ? currentSheetMeta.columns : [];

  const handleFieldChange = (key: keyof Omit<ColumnMappingConfig, 'sheetName'>, value: string) => {
    setMapping(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = () => {
    if (!currentSheetMeta || currentSheetMeta.rawJson.length === 0) return;
    const fullParsed = parseRowsWithCustomMapping(currentSheetMeta.rawJson, mapping);
    onApplyMapping(fullParsed, mapping, activeSheet);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-pink-100 w-full max-w-4xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in duration-150">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-pink-900/40 bg-[#4A082C] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/10 text-white flex items-center justify-center border border-white/20">
              <SlidersHorizontal className="w-5 h-5 text-pink-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white">
                  Configurar Selección de Hoja y Columnas
                </h2>
                <span className="text-[10px] bg-[#8A185B] text-white font-bold px-2 py-0.5 rounded-full uppercase">
                  Mapeo Manual
                </span>
              </div>
              <p className="text-xs text-pink-200">
                Selecciona la pestaña de tu libro y asigna las columnas para calcular los 4 tableros
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-pink-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
          
          {/* STEP 1: SHEET SELECTION */}
          <div className="bg-pink-50/60 rounded-xl p-4 border border-pink-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#4A082C] text-white text-xs font-black flex items-center justify-center">
                  1
                </span>
                <h3 className="text-xs sm:text-sm font-black text-[#4A082C] uppercase tracking-wider">
                  Seleccionar Hoja de Cálculo del Libro
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                {sheetNames.length} hoja(s) encontrada(s) en el archivo
              </span>
            </div>

            {/* Interactive Sheet Selector Pills */}
            <div className="flex items-center gap-2 flex-wrap">
              {sheetNames.map(name => {
                const isSelected = activeSheet === name;
                const isBase = name.trim().toUpperCase() === 'BASE';
                const rowCount = sheetsData[name]?.totalRows || 0;

                return (
                  <button
                    key={name}
                    onClick={() => handleSheetChange(name)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#4A082C] text-white border-[#4A082C] shadow-sm ring-2 ring-pink-300'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-pink-300 hover:bg-pink-50/40'
                    }`}
                  >
                    <Layers className={`w-3.5 h-3.5 ${isSelected ? 'text-pink-300' : 'text-slate-400'}`} />
                    <span>{name}</span>
                    {isBase && (
                      <span className={`text-[10px] px-1.5 py-0.2 rounded font-black ${
                        isSelected ? 'bg-[#8A185B] text-white' : 'bg-pink-100 text-[#4A082C]'
                      }`}>
                        BASE
                      </span>
                    )}
                    <span className={`text-[10px] opacity-75 font-mono`}>
                      ({rowCount.toLocaleString('es-MX')} filas)
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 2: COLUMN MAPPING GRID */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#4A082C] text-white text-xs font-black flex items-center justify-center">
                  2
                </span>
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-[#4A082C] uppercase tracking-wider">
                    Asignar Columnas de la Hoja &quot;{activeSheet}&quot;
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Empareja cada métrica requerida con la columna correspondiente de tu hoja
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleSaveAsPreset}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#4A082C] hover:bg-[#380521] text-white transition-colors cursor-pointer shadow-2xs"
                  title="Guardar como configuración predeterminada para todos los archivos Excel"
                >
                  <BookmarkCheck className="w-3.5 h-3.5 text-pink-300" />
                  <span>Guardar como Predeterminado</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetToOfficialPreset}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 transition-colors cursor-pointer"
                  title="Restablecer a la configuración oficial de la imagen"
                >
                  <RotateCcw className="w-3 h-3 text-[#8A185B]" />
                  <span>Predeterminado Oficial</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetAuto}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#8A185B] hover:text-[#4A082C] underline cursor-pointer"
                >
                  <span>Auto-detectar</span>
                </button>
              </div>
            </div>

            {savedPresetMsg && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2 font-medium">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{savedPresetMsg}</span>
              </div>
            )}

            {/* Mapping Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {targetFields.map(field => {
                const selectedVal = mapping[field.key] || '';
                const isMatched = Boolean(selectedVal && columnsAvailable.includes(selectedVal));

                return (
                  <div 
                    key={field.key}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isMatched 
                        ? 'bg-white border-pink-200/80 shadow-2xs hover:border-pink-300' 
                        : 'bg-rose-50/50 border-rose-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-[#4A082C]">
                            {field.label}
                          </span>
                          {field.required && (
                            <span className="text-[10px] text-rose-500 font-bold">*</span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500">
                          {field.description}
                        </p>
                      </div>

                      {isMatched ? (
                        <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded border border-emerald-200 shrink-0">
                          Asignada
                        </span>
                      ) : (
                        <span className="text-[10px] bg-rose-100 text-rose-800 font-bold px-1.5 py-0.5 rounded shrink-0">
                          Sin asignar
                        </span>
                      )}
                    </div>

                    {/* Column select dropdown */}
                    <div className="mt-2">
                      <select
                        value={selectedVal}
                        onChange={e => handleFieldChange(field.key, e.target.value)}
                        className={`w-full text-xs font-semibold rounded-lg px-2.5 py-1.5 border transition-colors focus:outline-none focus:ring-1 focus:ring-[#8A185B] cursor-pointer ${
                          isMatched 
                            ? 'bg-pink-50/40 text-[#4A082C] border-pink-300 font-medium' 
                            : 'bg-white text-rose-700 border-rose-300'
                        }`}
                      >
                        <option value="">-- Seleccionar Columna --</option>
                        {columnsAvailable.map(col => (
                          <option key={col} value={col}>
                            {col}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="mt-1 text-[10px] text-slate-400 font-mono truncate">
                      Ejemplo esperado: {field.sampleExpected}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* STEP 3: LIVE PREVIEW */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#4A082C] text-white text-xs font-black flex items-center justify-center">
                  3
                </span>
                <h3 className="text-xs sm:text-sm font-black text-[#4A082C] uppercase tracking-wider">
                  Vista Previa en Vivo (Primeras 5 Filas con el Mapeo Actual)
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                {currentSheetMeta?.totalRows.toLocaleString('es-MX')} registros en total
              </span>
            </div>

            <div className="overflow-x-auto border border-pink-200 rounded-xl">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FCE7F3] text-[#4A082C] border-b border-pink-200 font-bold text-left text-[11px]">
                    <th className="px-3 py-2">Año</th>
                    <th className="px-3 py-2">Sociedad</th>
                    <th className="px-3 py-2">Área Responsable</th>
                    <th className="px-3 py-2">Contralor</th>
                    <th className="px-3 py-2">Cuenta Mayor</th>
                    <th className="px-3 py-2">Antigüedad</th>
                    <th className="px-3 py-2 text-right">Partidas</th>
                    <th className="px-3 py-2 text-right">Suma Total</th>
                    <th className="px-3 py-2 text-right">Calificación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 text-slate-700">
                  {previewRecords.map((r, i) => (
                    <tr key={i} className="hover:bg-pink-50/40">
                      <td className="px-3 py-1.5 font-mono font-bold text-[#4A082C]">{r.ano || '2024'}</td>
                      <td className="px-3 py-1.5 font-mono font-bold text-slate-900">{r.sociedad}</td>
                      <td className="px-3 py-1.5">{r.areaResponsable}</td>
                      <td className="px-3 py-1.5">{r.contralor}</td>
                      <td className="px-3 py-1.5 font-mono">{r.cuentaMayor}</td>
                      <td className="px-3 py-1.5 text-[11px]">{r.antiguedad}</td>
                      <td className="px-3 py-1.5 text-right font-mono">
                        <FormattedAccountingNumber value={r.partidas} />
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono">
                        <FormattedAccountingNumber value={r.sumaTotal} />
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono font-bold text-[#8A185B]">
                        {typeof r.calificacion === 'number' && !isNaN(r.calificacion) ? r.calificacion.toFixed(1) : '—'}
                      </td>
                    </tr>
                  ))}
                  {previewRecords.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-4 py-4 text-center text-slate-400">
                        No hay filas para mostrar con la configuración actual.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-pink-100 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Hoja seleccionada: <strong className="text-slate-800">{activeSheet}</strong> ({currentSheetMeta?.totalRows.toLocaleString('es-MX')} registros)
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              disabled={previewRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#4A082C] hover:bg-[#380521] disabled:opacity-50 text-white transition-colors cursor-pointer shadow-xs"
            >
              <span>Aplicar y Actualizar los 4 Tableros</span>
              <ArrowRight className="w-4 h-4 text-pink-200" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
