import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  History,
  Layers,
  Loader2,
  Lock,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useKpiDatabase } from '../context/KpiDatabaseContext';
import {
  KPI_DATABASE_CATALOG,
  KPI_PERIOD_OPTIONS,
  type IsrPeriodOverrideData,
  type IvaPeriodOverrideData,
  type KpiId,
} from '../types/kpiDatabase';
import {
  downloadIsrTemplateExcel,
  downloadIvaTemplateExcel,
  parseKpiExcelFile,
  type ParsedKpiUploadResult,
} from '../utils/kpiExcelParser';
import {
  ISR_CONTRALOR_ROWS_ACUMULADO,
  ISR_CONTRALOR_ROWS_AGOSTO,
  ISR_CONTRALOR_ROWS_JULIO,
  ISR_CONTRALOR_ROWS_JUNIO,
  ISR_CONTRALOR_ROWS_SEPTIEMBRE,
  ISR_SOCIEDAD_ROWS_ACUMULADO,
  ISR_SOCIEDAD_ROWS_AGOSTO,
  ISR_SOCIEDAD_ROWS_JULIO,
  ISR_SOCIEDAD_ROWS_JUNIO,
  ISR_SOCIEDAD_ROWS_SEPTIEMBRE,
  type IsrContralorRow,
  type IsrSociedadRow,
} from '../data/isrData';
import {
  IVA_CONTRALOR_MENSUAL_DATA,
  IVA_DETALLE_CONTRALOR_ROWS,
  IVA_DETALLE_SOCIEDAD_ABRIL_ROWS,
  IVA_DETALLE_SOCIEDAD_ACUMULADO_ROWS,
  IVA_DETALLE_SOCIEDAD_AGOSTO_ROWS,
  IVA_DETALLE_SOCIEDAD_ENERO_ROWS,
  IVA_DETALLE_SOCIEDAD_FEBRERO_ROWS,
  IVA_DETALLE_SOCIEDAD_JULIO_ROWS,
  IVA_DETALLE_SOCIEDAD_JUNIO_ROWS,
  IVA_DETALLE_SOCIEDAD_MARZO_ROWS,
  IVA_DETALLE_SOCIEDAD_MAYO_ROWS,
  IVA_DETALLE_SOCIEDAD_SEPTIEMBRE_ROWS,
  IVA_MOVIMIENTOS_SOCIEDAD_ROWS,
  type IvaDetalleSociedadRow,
  type IvaMovimientosSociedadRow,
  type IvaResumenContralorRow,
} from '../data/ivaData';
import {
  IVA_MOVIMIENTOS_SOCIEDAD_ABRIL_ROWS,
  IVA_MOVIMIENTOS_SOCIEDAD_AGOSTO_ROWS,
  IVA_MOVIMIENTOS_SOCIEDAD_ENERO_ROWS,
  IVA_MOVIMIENTOS_SOCIEDAD_FEBRERO_ROWS,
  IVA_MOVIMIENTOS_SOCIEDAD_JULIO_ROWS,
  IVA_MOVIMIENTOS_SOCIEDAD_JUNIO_ROWS,
  IVA_MOVIMIENTOS_SOCIEDAD_MARZO_ROWS,
  IVA_MOVIMIENTOS_SOCIEDAD_MAYO_ROWS,
  IVA_MOVIMIENTOS_SOCIEDAD_SEPTIEMBRE_ROWS,
} from '../data/ivaMovimientosMeses';

function formatMoney(val: number): string {
  const abs = Math.round(Math.abs(val)).toLocaleString('en-US');
  return val < 0 ? `(${abs})` : abs;
}

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-MX', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getBaselineIsrPeriod(periodKey: string): {
  contralor: IsrContralorRow[];
  sociedad: IsrSociedadRow[];
} {
  const k = periodKey.toLowerCase();
  const cMap: Record<string, IsrContralorRow[]> = {
    junio: ISR_CONTRALOR_ROWS_JUNIO,
    julio: ISR_CONTRALOR_ROWS_JULIO,
    agosto: ISR_CONTRALOR_ROWS_AGOSTO,
    septiembre: ISR_CONTRALOR_ROWS_SEPTIEMBRE,
  };
  const sMap: Record<string, IsrSociedadRow[]> = {
    junio: ISR_SOCIEDAD_ROWS_JUNIO,
    julio: ISR_SOCIEDAD_ROWS_JULIO,
    agosto: ISR_SOCIEDAD_ROWS_AGOSTO,
    septiembre: ISR_SOCIEDAD_ROWS_SEPTIEMBRE,
  };

  return {
    contralor: cMap[k] || ISR_CONTRALOR_ROWS_ACUMULADO,
    sociedad: sMap[k] || ISR_SOCIEDAD_ROWS_ACUMULADO,
  };
}

function getBaselineIvaPeriod(periodKey: string): {
  contralor: IvaResumenContralorRow[];
  sociedad: IvaDetalleSociedadRow[];
  movimientos: IvaMovimientosSociedadRow[];
} {
  const k = periodKey.toLowerCase();
  const socMap: Record<string, IvaDetalleSociedadRow[]> = {
    enero: IVA_DETALLE_SOCIEDAD_ENERO_ROWS,
    febrero: IVA_DETALLE_SOCIEDAD_FEBRERO_ROWS,
    marzo: IVA_DETALLE_SOCIEDAD_MARZO_ROWS,
    abril: IVA_DETALLE_SOCIEDAD_ABRIL_ROWS,
    mayo: IVA_DETALLE_SOCIEDAD_MAYO_ROWS,
    junio: IVA_DETALLE_SOCIEDAD_JUNIO_ROWS,
    julio: IVA_DETALLE_SOCIEDAD_JULIO_ROWS,
    agosto: IVA_DETALLE_SOCIEDAD_AGOSTO_ROWS,
    septiembre: IVA_DETALLE_SOCIEDAD_SEPTIEMBRE_ROWS,
  };
  const movMap: Record<string, IvaMovimientosSociedadRow[]> = {
    enero: IVA_MOVIMIENTOS_SOCIEDAD_ENERO_ROWS,
    febrero: IVA_MOVIMIENTOS_SOCIEDAD_FEBRERO_ROWS,
    marzo: IVA_MOVIMIENTOS_SOCIEDAD_MARZO_ROWS,
    abril: IVA_MOVIMIENTOS_SOCIEDAD_ABRIL_ROWS,
    mayo: IVA_MOVIMIENTOS_SOCIEDAD_MAYO_ROWS,
    junio: IVA_MOVIMIENTOS_SOCIEDAD_JUNIO_ROWS,
    julio: IVA_MOVIMIENTOS_SOCIEDAD_JULIO_ROWS,
    agosto: IVA_MOVIMIENTOS_SOCIEDAD_AGOSTO_ROWS,
    septiembre: IVA_MOVIMIENTOS_SOCIEDAD_SEPTIEMBRE_ROWS,
  };

  return {
    contralor: IVA_CONTRALOR_MENSUAL_DATA[k]?.rows || IVA_DETALLE_CONTRALOR_ROWS,
    sociedad: socMap[k] || IVA_DETALLE_SOCIEDAD_ACUMULADO_ROWS,
    movimientos: movMap[k] || IVA_MOVIMIENTOS_SOCIEDAD_ROWS,
  };
}

const ACTIVE_DB_KPI_IDS = new Set<KpiId>(['rubro-iva', 'rubro-isr']);

export const KpiDatabaseModal: React.FC = () => {
  const {
    dbState,
    saving,
    saveKpiPeriodData,
    saveKpiBatchPeriods,
    deleteKpiPeriodData,
    resetKpiData,
    isUploadModalOpen,
    selectedModalKpiId,
    selectedModalPeriod,
    closeUploadModal,
    setSelectedModalKpiId,
    setSelectedModalPeriod,
  } = useKpiDatabase();

  const [activeTab, setActiveTab] = useState<'upload' | 'status'>('upload');
  const [uploadedBy, setUploadedBy] = useState<string>('Contraloría Fiscal');
  const [parsing, setParsing] = useState<boolean>(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedPreview, setParsedPreview] = useState<ParsedKpiUploadResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [confirmResetKpi, setConfirmResetKpi] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeKpiId: KpiId = ACTIVE_DB_KPI_IDS.has(selectedModalKpiId) ? selectedModalKpiId : 'rubro-isr';
  const isIva = activeKpiId === 'rubro-iva';
  const kpiShortLabel = isIva ? 'IVA' : 'ISR';

  useEffect(() => {
    setParsedPreview(null);
    setParseError(null);
    setStatusMessage(null);
    setConfirmResetKpi(false);
  }, [activeKpiId, selectedModalPeriod, isUploadModalOpen]);

  useEffect(() => {
    if (!isUploadModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeUploadModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUploadModalOpen, closeUploadModal]);

  const activeKpiMeta = useMemo(
    () => KPI_DATABASE_CATALOG.find((k) => k.id === activeKpiId) || KPI_DATABASE_CATALOG[4],
    [activeKpiId]
  );

  const currentPeriodMeta = useMemo(
    () => KPI_PERIOD_OPTIONS.find((p) => p.key === selectedModalPeriod) || KPI_PERIOD_OPTIONS[0],
    [selectedModalPeriod]
  );

  const activeKpiRecord = dbState.kpis[activeKpiId];
  const savedPeriodsForActiveKpi = useMemo(() => {
    if (!activeKpiRecord?.periods) return [];
    return Object.entries(activeKpiRecord.periods).sort(([a], [b]) => {
      const idxA = KPI_PERIOD_OPTIONS.findIndex((p) => p.key === a);
      const idxB = KPI_PERIOD_OPTIONS.findIndex((p) => p.key === b);
      return idxA - idxB;
    });
  }, [activeKpiRecord]);

  const activeKpiHistory = useMemo(
    () => dbState.history.filter((entry) => entry.kpiId === activeKpiId),
    [dbState.history, activeKpiId]
  );

  if (!isUploadModalOpen) return null;

  const handleFileSelected = async (file: File) => {
    setParsing(true);
    setParseError(null);
    setStatusMessage(null);
    try {
      const result = await parseKpiExcelFile(
        file,
        activeKpiId,
        selectedModalPeriod,
        currentPeriodMeta.label,
        uploadedBy.trim() || 'Usuario Tablero'
      );
      setParsedPreview(result);
    } catch (err) {
      setParsedPreview(null);
      setParseError(err instanceof Error ? err.message : 'No se pudo interpretar el archivo seleccionado.');
    } finally {
      setParsing(false);
    }
  };

  const handleSaveToDatabase = async () => {
    if (!parsedPreview) return;
    setStatusMessage(null);
    try {
      const batch = parsedPreview.batchPeriods;
      const batchKeys = batch ? Object.keys(batch) : [];
      if (batch && batchKeys.length > 1) {
        await saveKpiBatchPeriods(activeKpiId, batch, true);
      } else {
        await saveKpiPeriodData(activeKpiId, parsedPreview.periodKey, parsedPreview.payload);
      }
      setParsedPreview(null);
      closeUploadModal();
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : `Error al guardar la información de ${kpiShortLabel} en la base de datos.`,
      });
    }
  };

  const handleDownloadTemplate = (periodKeyOverride?: string) => {
    const pKey = (periodKeyOverride || selectedModalPeriod).toLowerCase();
    const pLabel = KPI_PERIOD_OPTIONS.find((p) => p.key === pKey)?.label || pKey;

    if (isIva) {
      const existingPeriod = dbState.kpis['rubro-iva']?.periods?.[pKey] as IvaPeriodOverrideData | undefined;
      const baseline = getBaselineIvaPeriod(pKey);
      downloadIvaTemplateExcel(
        pKey,
        pLabel,
        existingPeriod?.contralorRows?.length ? existingPeriod.contralorRows : baseline.contralor,
        existingPeriod?.sociedadRows?.length ? existingPeriod.sociedadRows : baseline.sociedad,
        existingPeriod?.movimientosRows?.length ? existingPeriod.movimientosRows : baseline.movimientos
      );
      return;
    }

    const existingPeriod = dbState.kpis['rubro-isr']?.periods?.[pKey] as IsrPeriodOverrideData | undefined;
    const baseline = getBaselineIsrPeriod(pKey);
    downloadIsrTemplateExcel(
      pKey,
      pLabel,
      existingPeriod?.contralorRows?.length ? existingPeriod.contralorRows : baseline.contralor,
      existingPeriod?.sociedadRows?.length ? existingPeriod.sociedadRows : baseline.sociedad
    );
  };

  const handleDeletePeriod = async (periodKey: string) => {
    setStatusMessage(null);
    try {
      await deleteKpiPeriodData(activeKpiId, periodKey);
      setStatusMessage({
        type: 'success',
        text: `Periodo "${periodKey}" de ${kpiShortLabel} restablecido a su base oficial inicial.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo restablecer el periodo.',
      });
    }
  };

  const handleResetAllPeriodsForActiveKpi = async () => {
    setStatusMessage(null);
    try {
      await resetKpiData(activeKpiId);
      setConfirmResetKpi(false);
      setStatusMessage({
        type: 'success',
        text: `Se restablecieron todos los periodos de ${kpiShortLabel} a los valores oficiales iniciales.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : `No se pudo restablecer la base de ${kpiShortLabel}.`,
      });
    }
  };

  const renderPreviewSummary = () => {
    if (!parsedPreview) return null;

    if (parsedPreview.kpiId === 'rubro-iva') {
      const p = parsedPreview.payload as IvaPeriodOverrideData;
      const batchEntries: Array<[string, IvaPeriodOverrideData]> = parsedPreview.batchPeriods
        ? (Object.entries(parsedPreview.batchPeriods) as Array<[string, IvaPeriodOverrideData]>).sort(([a], [b]) => {
            const idxA = KPI_PERIOD_OPTIONS.findIndex((opt) => opt.key === a);
            const idxB = KPI_PERIOD_OPTIONS.findIndex((opt) => opt.key === b);
            return idxA - idxB;
          })
        : [];

      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 uppercase">1. Detalle por Contralor</div>
              <div className="text-lg font-black text-[#8A185B] mt-0.5">
                {p.contralorRows?.length ? `${p.contralorRows.length} contralores` : 'Sin cambio'}
              </div>
              {p.contralorTotal && (
                <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                  <div>Cuenta 22000011: <span className="font-mono font-bold">{formatMoney(p.contralorTotal.cuenta22000011)}</span></div>
                  <div>Diferencia: <span className="font-mono font-bold">{formatMoney(p.contralorTotal.diferenciaReal)}</span></div>
                  <div>PROMEDIO KPI: <span className="font-black text-[#8A185B]">{p.contralorTotal.kpi.toFixed(1)}</span></div>
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 uppercase">2. Detalle por Sociedad</div>
              <div className="text-lg font-black text-[#8A185B] mt-0.5">
                {p.sociedadRows?.length ? `${p.sociedadRows.length} sociedades` : 'Sin cambio'}
              </div>
              {p.sociedadTotal && (
                <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                  <div>Declaración: <span className="font-mono font-bold">{formatMoney(p.sociedadTotal.declaracionMensual)}</span></div>
                  <div>Movimientos: <span className="font-mono font-bold">{formatMoney(p.sociedadTotal.movimientosConciliacion)}</span></div>
                  <div>Diferencia: <span className="font-mono font-bold">{formatMoney(p.sociedadTotal.diferenciaReal)}</span></div>
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 uppercase">3. Movimientos en Conciliación</div>
              <div className="text-lg font-black text-[#8A185B] mt-0.5">
                {p.movimientosRows?.length ? `${p.movimientosRows.length} sociedades` : 'Sin cambio (conserva previo)'}
              </div>
              {p.movimientosTotal && (
                <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                  <div>Importaciones: <span className="font-mono font-bold">{formatMoney(p.movimientosTotal.ivaImportaciones)}</span></div>
                  <div>Monederos: <span className="font-mono font-bold">{formatMoney(p.movimientosTotal.ivaRedencionMonederos)}</span></div>
                  <div>Saldo a favor: <span className="font-mono font-bold">{formatMoney(p.movimientosTotal.saldoAFavor)}</span></div>
                </div>
              )}
            </div>
          </div>

          {batchEntries.length > 1 && (
            <div className="rounded-xl border border-pink-200 overflow-hidden">
              <div className="bg-pink-50/80 px-3 py-2 border-b border-pink-200 flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#8A185B]">
                  Periodos IVA Detectados en "{parsedPreview.sourceSheetName || 'Base'}" ({batchEntries.length} vistas a guardar)
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-[11px]">
                  <thead className="bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-3 py-1.5 text-left font-black">Periodo</th>
                      <th className="px-3 py-1.5 text-center font-black">Contralores</th>
                      <th className="px-3 py-1.5 text-center font-black">Sociedades</th>
                      <th className="px-3 py-1.5 text-right font-black">Cuenta 22000011</th>
                      <th className="px-3 py-1.5 text-right font-black">Diferencia por Conciliar</th>
                      <th className="px-3 py-1.5 text-center font-black">KPI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {batchEntries.map(([key, item]) => (
                      <tr key={key} className={key === 'acumulado' ? 'bg-pink-50/40 font-bold' : ''}>
                        <td className="px-3 py-1.5 font-bold text-slate-800">{item.meta.periodLabel}</td>
                        <td className="px-3 py-1.5 text-center text-slate-600">{item.contralorRows?.length || 0}</td>
                        <td className="px-3 py-1.5 text-center text-slate-600">{item.sociedadRows?.length || 0}</td>
                        <td className="px-3 py-1.5 text-right font-mono text-slate-700">
                          {formatMoney(item.sociedadTotal?.cuenta22000011 ?? 0)}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono text-slate-700">
                          {formatMoney(item.sociedadTotal?.diferenciaReal ?? 0)}
                        </td>
                        <td className="px-3 py-1.5 text-center font-black text-[#8A185B]">
                          {(item.contralorTotal?.kpi ?? item.sociedadTotal?.kpi ?? 0).toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      );
    }

    const p = parsedPreview.payload as IsrPeriodOverrideData;
    const batchEntries: Array<[string, IsrPeriodOverrideData]> = parsedPreview.batchPeriods
      ? (Object.entries(parsedPreview.batchPeriods) as Array<[string, IsrPeriodOverrideData]>).sort(([a], [b]) => {
          const idxA = KPI_PERIOD_OPTIONS.findIndex((opt) => opt.key === a);
          const idxB = KPI_PERIOD_OPTIONS.findIndex((opt) => opt.key === b);
          return idxA - idxB;
        })
      : [];

    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase">1. Resumen por Contralor</div>
            <div className="text-lg font-black text-[#8A185B] mt-0.5">
              {p.contralorRows?.length ? `${p.contralorRows.length} contralores` : 'Sin cambio (conserva previo)'}
            </div>
            {p.contralorTotal && (
              <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                <div>Saldo 22000001: <span className="font-mono font-bold">{formatMoney(p.contralorTotal.sdo22000001)}</span></div>
                <div>Diferencia por Aclarar: <span className="font-mono font-bold">{formatMoney(p.contralorTotal.diferencia)}</span></div>
                <div>KPI Global: <span className="font-black text-[#8A185B]">{p.contralorTotal.kpi.toFixed(1)}</span></div>
              </div>
            )}
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase">2. Detalle por Sociedad / Razón Social</div>
            <div className="text-lg font-black text-[#8A185B] mt-0.5">
              {p.sociedadRows?.length ? `${p.sociedadRows.length} sociedades` : 'Sin cambio (conserva previo)'}
            </div>
            {p.sociedadTotal && (
              <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                <div>Saldo 22000001: <span className="font-mono font-bold">{formatMoney(p.sociedadTotal.sdo22000001)}</span></div>
                <div>Diferencia por Aclarar: <span className="font-mono font-bold">{formatMoney(p.sociedadTotal.diferencia)}</span></div>
                <div>KPI Promedio: <span className="font-black text-[#8A185B]">{p.sociedadTotal.kpi.toFixed(1)}</span></div>
              </div>
            )}
          </div>
        </div>

        {batchEntries.length > 1 && (
          <div className="rounded-xl border border-pink-200 overflow-hidden">
            <div className="bg-pink-50/80 px-3 py-2 border-b border-pink-200 flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#8A185B]">
                Periodos ISR Detectados en "{parsedPreview.sourceSheetName || 'Base Tablero'}" ({batchEntries.length} vistas a guardar)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-[11px]">
                <thead className="bg-slate-100 text-slate-600">
                  <tr>
                    <th className="px-3 py-1.5 text-left font-black">Periodo</th>
                    <th className="px-3 py-1.5 text-center font-black">Contralores</th>
                    <th className="px-3 py-1.5 text-center font-black">Sociedades</th>
                    <th className="px-3 py-1.5 text-right font-black">Sdo 22000001</th>
                    <th className="px-3 py-1.5 text-right font-black">Diferencia por Aclarar</th>
                    <th className="px-3 py-1.5 text-center font-black">KPI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {batchEntries.map(([key, item]) => (
                    <tr key={key} className={key === 'acumulado' ? 'bg-pink-50/40 font-bold' : ''}>
                      <td className="px-3 py-1.5 font-bold text-slate-800">{item.meta.periodLabel}</td>
                      <td className="px-3 py-1.5 text-center text-slate-600">{item.contralorRows?.length || 0}</td>
                      <td className="px-3 py-1.5 text-center text-slate-600">{item.sociedadRows?.length || 0}</td>
                      <td className="px-3 py-1.5 text-right font-mono text-slate-700">
                        {formatMoney(item.sociedadTotal?.sdo22000001 ?? 0)}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-slate-700">
                        {formatMoney(item.sociedadTotal?.diferencia ?? 0)}
                      </td>
                      <td className="px-3 py-1.5 text-center font-black text-[#8A185B]">
                        {(item.kpi ?? item.contralorTotal?.kpi ?? 0).toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-6xl max-h-[92vh] rounded-2xl border-2 border-[#8A185B] shadow-2xl flex flex-col overflow-hidden">
        {/* Header Modal */}
        <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white px-5 py-4 border-b-2 border-[#E86C1D] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-black uppercase tracking-wide truncate">
                Base de Datos KPI {kpiShortLabel} — Actualización desde Excel / CSV
              </h2>
              <p className="text-xs text-pink-100 truncate">
                Únicamente IVA e ISR se alimentan por base de datos • Los demás 10 KPIs conservan intacta su información actual
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeUploadModal}
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Sidebar Estado de KPIs */}
          <aside className="w-full md:w-72 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col shrink-0 max-h-56 md:max-h-none overflow-y-auto">
            <div className="px-4 py-3 border-b border-slate-200 bg-white sticky top-0 z-10">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#8A185B] flex items-center justify-between">
                <span>Estado de KPIs</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                  IVA e ISR activos
                </span>
              </div>
            </div>

            <div className="p-2 space-y-1">
              {KPI_DATABASE_CATALOG.map((item) => {
                const isDbEnabled = ACTIVE_DB_KPI_IDS.has(item.id);
                const isSelected = item.id === activeKpiId;
                const savedCount = isDbEnabled
                  ? Object.keys(dbState.kpis[item.id]?.periods || {}).length
                  : 0;

                if (isDbEnabled) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedModalKpiId(item.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-[#8A185B] text-white border-[#E86C1D] shadow-xs'
                          : 'bg-white text-slate-800 border-pink-200 hover:bg-pink-50 hover:border-[#8A185B]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                            isSelected ? 'bg-white text-[#8A185B]' : 'bg-pink-100 text-[#8A185B]'
                          }`}
                        >
                          {item.numero}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{item.shortName}</div>
                          <div
                            className={`text-[10px] truncate font-bold ${
                              isSelected ? 'text-emerald-200' : 'text-emerald-700'
                            }`}
                          >
                            Conectado a Base de Datos
                          </div>
                        </div>
                      </div>

                      {savedCount > 0 && (
                        <span
                          className="px-1.5 py-0.5 rounded-full text-[10px] font-black shrink-0 bg-[#E86C1D] text-white"
                          title={`${savedCount} periodo(s) cargado(s) en BD`}
                        >
                          {savedCount}
                        </span>
                      )}
                    </button>
                  );
                }

                return (
                  <div
                    key={item.id}
                    className="w-full text-left px-3 py-2 rounded-xl border border-slate-200/80 bg-slate-100/70 text-slate-400 flex items-center justify-between gap-2 select-none"
                    title="Este KPI conserva intacta la información cargada por imágenes"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 bg-slate-200 text-slate-500">
                        {item.numero}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate text-slate-500">{item.shortName}</div>
                        <div className="text-[10px] truncate text-slate-400">
                          Base fija intacta
                        </div>
                      </div>
                    </div>
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Workspace Principal (IVA o ISR) */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-white">
            {/* Encabezado KPI Activo + Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-1 rounded-lg bg-[#8A185B] text-white text-xs font-black">
                    KPI #{activeKpiMeta.numero}
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    {activeKpiMeta.nombre}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-black">
                    Alimentación por Base de Datos Activa
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{activeKpiMeta.description}</p>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 self-start">
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'upload'
                      ? 'bg-[#8A185B] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#8A185B]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Subir / Actualizar Base {kpiShortLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('status')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeTab === 'status'
                      ? 'bg-[#8A185B] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#8A185B]'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Estado e Historial ({savedPeriodsForActiveKpi.length})</span>
                </button>
              </div>
            </div>

            {statusMessage && (
              <div
                className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs font-bold ${
                  statusMessage.type === 'success'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
              >
                {statusMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <span>{statusMessage.text}</span>
              </div>
            )}

            {activeTab === 'upload' && (
              <div className="space-y-5">
                {/* Paso 1: Configurar Periodo y Descargar Plantilla */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-pink-50/60 border border-pink-200 rounded-2xl p-4">
                  <div className="lg:col-span-5 space-y-1.5">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-[#8A185B]">
                      1. Selecciona el Periodo de {kpiShortLabel} a Actualizar
                    </label>
                    <select
                      value={selectedModalPeriod}
                      onChange={(e) => setSelectedModalPeriod(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-pink-300 bg-white text-xs sm:text-sm font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#8A185B]"
                    >
                      {KPI_PERIOD_OPTIONS.map((p) => {
                        const hasOverride = Boolean(activeKpiRecord?.periods?.[p.key]);
                        return (
                          <option key={p.key} value={p.key}>
                            {p.label} {hasOverride ? '★ (Cargado en BD)' : ''}
                          </option>
                        );
                      })}
                    </select>
                    <p className="text-[11px] text-slate-500">
                      Si la hoja <strong>{isIva ? 'Base' : 'Base Tablero'}</strong> incluye columna de <strong>Mes / Periodo</strong>, cada mes y el Acumulado se detectan y actualizan automáticamente.
                    </p>
                  </div>

                  <div className="lg:col-span-3 space-y-1.5">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-[#8A185B]">
                      Responsable de Carga
                    </label>
                    <input
                      type="text"
                      value={uploadedBy}
                      onChange={(e) => setUploadedBy(e.target.value)}
                      placeholder="Nombre o correo"
                      className="w-full px-3 py-2 rounded-xl border border-pink-300 bg-white text-xs sm:text-sm font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#8A185B]"
                    />
                  </div>

                  <div className="lg:col-span-4 flex flex-col justify-end gap-1.5">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-[#8A185B]">
                      Plantilla Oficial {kpiShortLabel} (.xlsx)
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDownloadTemplate()}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black shadow-xs transition-all cursor-pointer active:scale-98"
                    >
                      <Download className="w-4 h-4" />
                      <span>Descargar Plantilla / Base {kpiShortLabel}</span>
                    </button>
                  </div>
                </div>

                {/* Paso 2: Zona de Carga */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleFileSelected(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-all cursor-pointer ${
                    isDragging
                      ? 'border-[#E86C1D] bg-orange-50/70 scale-[1.01]'
                      : 'border-[#8A185B]/40 hover:border-[#8A185B] bg-slate-50/70 hover:bg-pink-50/40'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        void handleFileSelected(file);
                        e.target.value = '';
                      }
                    }}
                  />
                  <div className="w-12 h-12 rounded-2xl bg-[#8A185B]/10 text-[#8A185B] flex items-center justify-center mx-auto mb-3">
                    {parsing ? <Loader2 className="w-6 h-6 animate-spin" /> : <FileSpreadsheet className="w-6 h-6" />}
                  </div>
                  <p className="text-sm font-black text-slate-800">
                    {parsing
                      ? `Analizando la hoja "${isIva ? 'Base' : 'Base Tablero'}" del archivo Excel de ${kpiShortLabel}...`
                      : `Haz clic para seleccionar o arrastra aquí tu Excel de ${kpiShortLabel} (hoja "${isIva ? 'Base' : 'Base Tablero'}")`}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-2xl mx-auto">
                    {isIva ? (
                      <>
                        Se tomará automáticamente la hoja <strong className="text-[#8A185B]">Base</strong> con las mismas columnas del tablero para actualizar <strong>1. Detalle por Contralor</strong>, <strong>2. Detalle por sociedad</strong> y <strong>3. Movimientos en conciliación</strong>.
                      </>
                    ) : (
                      <>
                        Se tomará automáticamente la hoja <strong className="text-[#8A185B]">Base Tablero</strong> con las mismas columnas del tablero para actualizar <strong>1. Resumen por Contralor</strong> y <strong>2. Detalle de Conciliación ISR por Sociedad / Razón Social</strong>.
                      </>
                    )}
                  </p>
                </div>

                {parseError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{parseError}</span>
                  </div>
                )}

                {/* Paso 3: Vista Previa de Validación */}
                {parsedPreview && (
                  <div className="rounded-2xl border-2 border-[#8A185B] bg-white p-4 sm:p-5 space-y-4 shadow-sm animate-in fade-in duration-150">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
                      <div>
                        <h4 className="text-sm font-black text-[#8A185B] uppercase tracking-wide flex items-center gap-2">
                          <Layers className="w-4 h-4 text-[#E86C1D]" />
                          Vista Previa {kpiShortLabel} Antes de Guardar — {parsedPreview.periodLabel}
                        </h4>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {parsedPreview.detectedSheets.map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setParsedPreview(null)}
                          className="px-3 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleSaveToDatabase()}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8A185B] hover:bg-[#661144] disabled:opacity-60 text-white text-xs sm:text-sm font-black shadow-md cursor-pointer transition-all active:scale-98"
                        >
                          {saving ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Database className="w-4 h-4 text-amber-300" />
                          )}
                          <span>{saving ? 'Guardando...' : 'Guardar en Base de Datos'}</span>
                        </button>
                      </div>
                    </div>

                    {parsedPreview.warnings.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold space-y-1">
                        {parsedPreview.warnings.map((w, idx) => (
                          <div key={idx}>• {w}</div>
                        ))}
                      </div>
                    )}

                    {renderPreviewSummary()}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'status' && (
              <div className="space-y-5">
                {/* Periodos personalizados */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-[#8A185B]" />
                      Periodos de {kpiShortLabel} Cargados en Base de Datos
                    </h4>

                    {savedPeriodsForActiveKpi.length > 0 && (
                      confirmResetKpi ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-rose-700">
                            ¿Confirmar restablecer {kpiShortLabel}?
                          </span>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleResetAllPeriodsForActiveKpi()}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black cursor-pointer"
                          >
                            Sí, restablecer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmResetKpi(false)}
                            className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmResetKpi(true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restablecer todo a oficial</span>
                        </button>
                      )
                    )}
                  </div>

                  {savedPeriodsForActiveKpi.length === 0 ? (
                    <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                      {kpiShortLabel} está mostrando actualmente la base inicial. Sube tu archivo de {kpiShortLabel} en la pestaña{' '}
                      <button
                        type="button"
                        onClick={() => setActiveTab('upload')}
                        className="text-[#8A185B] font-bold underline cursor-pointer"
                      >
                        Subir / Actualizar Base {kpiShortLabel}
                      </button>{' '}
                      para alimentar o actualizar cualquier periodo.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {savedPeriodsForActiveKpi.map(([pKey, payload]) => {
                        const meta = payload.meta;
                        return (
                          <div
                            key={pKey}
                            className="p-3.5 rounded-xl border border-pink-200 bg-pink-50/40 flex flex-col justify-between gap-2.5"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-black text-[#8A185B]">{meta.periodLabel}</span>
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                                  Activo en BD
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                                <div>Archivo: <span className="font-bold">{meta.filename}</span></div>
                                <div>Responsable: <span className="font-semibold">{meta.uploadedBy}</span></div>
                                <div>Actualizado: {formatDateTime(meta.updatedAt)}</div>
                                {meta.kpiSummary !== undefined && (
                                  <div>KPI guardado: <span className="font-black text-[#8A185B]">{Number(meta.kpiSummary).toFixed(1)}</span></div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-pink-200/60">
                              <button
                                type="button"
                                onClick={() => handleDownloadTemplate(pKey)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-[11px] font-bold cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                <span>Exportar .xlsx</span>
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleDeletePeriod(pKey)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 text-[11px] font-bold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Volver a oficial</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Historial de actualizaciones */}
                <div className="space-y-2.5 pt-2 border-t border-slate-200">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <History className="w-4 h-4 text-[#8A185B]" />
                    Historial Reciente de Actualizaciones {kpiShortLabel}
                  </h4>
                  {activeKpiHistory.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                      Aún no se han registrado cargas de {kpiShortLabel} en la base de datos.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="min-w-full text-xs">
                        <thead className="bg-slate-100 text-slate-700">
                          <tr>
                            <th className="px-3 py-2 text-left font-black">Fecha</th>
                            <th className="px-3 py-2 text-left font-black">Periodo</th>
                            <th className="px-3 py-2 text-left font-black">Detalle</th>
                            <th className="px-3 py-2 text-left font-black">Archivo / Usuario</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeKpiHistory.slice(0, 15).map((entry) => (
                            <tr key={entry.id} className="hover:bg-slate-50">
                              <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                                {formatDateTime(entry.updatedAt)}
                              </td>
                              <td className="px-3 py-2 font-semibold text-slate-700">{entry.periodLabel}</td>
                              <td className="px-3 py-2 text-slate-600">{entry.rowCountSummary}</td>
                              <td className="px-3 py-2 text-slate-500">
                                <span className="font-semibold text-slate-700">{entry.filename}</span> • {entry.uploadedBy}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
