import React, { useState } from 'react';
import {
  ArrowUp,
  CheckCircle2,
  AlertTriangle,
  Building2,
  ExternalLink,
  Link2,
  Edit3,
  Trash2,
  X,
} from 'lucide-react';
import { PROVEEDORES_KPIS_DATA, PROVEEDORES_TOTAL_PROMEDIO } from '../data/proveedoresData';
import { getKpiSemaforo } from '../utils/kpiFormatters';
import { PdfExportButton } from './PdfExportButton';
import { exportProveedoresPdf } from '../utils/exportProveedoresPdf';

interface ProveedoresReportProps {
  className?: string;
  rubroNumero?: number;
  totalRubros?: number;
}

const STORAGE_KEY_DRIVE_PROVEEDORES = 'proveedores_kpi_drive_url';

export const ProveedoresReport: React.FC<ProveedoresReportProps> = ({
  className = '',
  rubroNumero = 4,
  totalRubros = 12,
}) => {
  const [driveUrl, setDriveUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_DRIVE_PROVEEDORES) || '';
    } catch {
      return '';
    }
  });

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [tempUrlInput, setTempUrlInput] = useState<string>('');
  const [urlError, setUrlError] = useState<string>('');

  const handleOpenDrive = () => {
    if (driveUrl && (driveUrl.startsWith('http://') || driveUrl.startsWith('https://'))) {
      window.open(driveUrl, '_blank', 'noopener,noreferrer');
    } else {
      // Si no hay liga configurada, abrir modal directamente para ingresarla
      handleOpenConfigModal();
    }
  };

  const handleOpenConfigModal = () => {
    setTempUrlInput(driveUrl);
    setUrlError('');
    setIsModalOpen(true);
  };

  const handleSaveUrl = (openAfterSave = false) => {
    const trimmed = tempUrlInput.trim();
    if (trimmed && !trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      setUrlError('Por favor ingrese una URL completa válida (ej: https://drive.google.com/...)');
      return;
    }

    try {
      if (trimmed) {
        localStorage.setItem(STORAGE_KEY_DRIVE_PROVEEDORES, trimmed);
      } else {
        localStorage.removeItem(STORAGE_KEY_DRIVE_PROVEEDORES);
      }
    } catch {
      // Ignorar errores de localStorage
    }

    setDriveUrl(trimmed);
    setIsModalOpen(false);

    if (openAfterSave && trimmed) {
      window.open(trimmed, '_blank', 'noopener,noreferrer');
    }
  };

  const handleRemoveUrl = () => {
    try {
      localStorage.removeItem(STORAGE_KEY_DRIVE_PROVEEDORES);
    } catch {
      // Ignorar
    }
    setDriveUrl('');
    setTempUrlInput('');
    setIsModalOpen(false);
  };

  const handleScrollToTop = () => {
    const el = document.getElementById('reporte-indice-general');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const kpiGlobal = 2.6;

  const handleExportPdf = () => {
    exportProveedoresPdf({
      rows: PROVEEDORES_KPIS_DATA,
      totalPromedio: PROVEEDORES_TOTAL_PROMEDIO,
      kpiGlobal,
      contralor: 'EUNICE SAN ROMAN',
      area: 'CUENTAS POR PAGAR',
      periodo: 'Acumulado 2024 (1Q, 2Q, 3Q)',
      filename: 'Liverpool_KPI_Proveedores_Desglose_Criterio_Sociedad',
    });
  };

  return (
    <div 
      id="rubro-proveedores"
      className={`bg-white rounded-2xl border-2 border-[#8A185B]/30 shadow-md overflow-hidden scroll-mt-24 transition-all ${className}`}
    >
      {/* Header del Rubro con gradiente corporativo #8A185B */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b-2 border-[#E86C1D] shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#661144] text-white flex items-center justify-center font-black text-xl shadow-md border-2 border-white/40 shrink-0">
            {rubroNumero}
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wide drop-shadow-xs">
              KPI PROVEEDORES
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-end md:self-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-500 text-white border border-amber-400 shadow-2xs">
            <AlertTriangle className="w-3.5 h-3.5 text-white" />
            EN SEGUIMIENTO (KPI {kpiGlobal.toFixed(1)})
          </span>

          <PdfExportButton
            elementId="rubro-proveedores"
            title="KPI PROVEEDORES"
            kpiSubtitle={`En Seguimiento • KPI ${kpiGlobal.toFixed(1)}`}
            periodo="Acumulado 2024"
            filename="Liverpool_KPI_Proveedores_Direccion"
            onExport={handleExportPdf}
          />

          <button
            type="button"
            onClick={handleScrollToTop}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-all shadow-2xs cursor-pointer active:scale-95"
            title="Volver al Índice General"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Volver al Índice
          </button>
        </div>
      </div>

      {/* KPI Cards de Resumen */}
      <div className="p-5 sm:p-6 bg-pink-50/40 border-b border-pink-100 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
        {/* KPI Global */}
        <div className="bg-white p-4 rounded-xl border border-pink-100 shadow-2xs">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">KPI Global</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-[#D4006E]">{kpiGlobal.toFixed(1)}</span>
            <span className="text-xs font-bold text-emerald-800 flex items-center">
              <ArrowUp className="w-3 h-3" /> +{(kpiGlobal - 2.0).toFixed(1)}
            </span>
          </div>
          <p className="text-[11px] text-slate-700 mt-0.5">Meta: 3.0</p>
        </div>

        {/* Contralor Responsable */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">CONTRALOR RESPONSABLE</p>
          <div className="mt-1">
            <span className="text-sm font-black text-slate-900 block tracking-tight">
              EUNICE SAN ROMAN
            </span>
          </div>
          <p className="text-[11px] text-slate-700 mt-0.5">CUENTAS POR PAGAR</p>
        </div>
      </div>

      {/* Tabla Rosa con Blanco solicitada */}
      <div className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h4 className="text-xs sm:text-sm font-black text-[#96004D] uppercase tracking-wide flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#D4006E]" />
              Desglose de KPIs por Criterio de Evaluación y Sociedad
            </h4>

            {/* Botón Ver detalle y configuración de liga de Google Drive */}
            <div className="inline-flex items-center rounded-lg border border-[#D4006E]/40 bg-pink-50/50 p-0.5 shadow-2xs">
              <button
                type="button"
                id="btn-ver-detalle-proveedores-drive"
                onClick={handleOpenDrive}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black rounded-md text-white bg-[#D4006E] hover:bg-[#B0005B] transition-all shadow-xs cursor-pointer active:scale-95"
                title={
                  driveUrl
                    ? `Abrir detalle en Google Drive: ${driveUrl}`
                    : 'Hacer clic para colocar la liga a Google Drive'
                }
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Ver detalle</span>
              </button>

              <button
                type="button"
                id="btn-configurar-liga-drive-proveedores"
                onClick={handleOpenConfigModal}
                className="p-1.5 text-slate-500 hover:text-[#96004D] hover:bg-pink-100 rounded-md transition-colors cursor-pointer"
                title="Configurar o cambiar liga a Google Drive"
                aria-label="Configurar liga de Google Drive"
              >
                <Link2 className="w-3.5 h-3.5 text-[#96004D]" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <PdfExportButton
              title="Desglose de KPIs por Criterio de Evaluación y Sociedad"
              label="Descargar PDF"
              variant="primary"
              size="sm"
              onExport={handleExportPdf}
            />

            {driveUrl && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                Drive vinculado
              </span>
            )}
            <span className="text-xs font-bold text-slate-700">
              {PROVEEDORES_KPIS_DATA.length} Indicadores Evaluados
            </span>
          </div>
        </div>

        {/* Contenedor con Inmovilizador y Barra de Navegación Interna (Scroll) */}
        <div 
          className="overflow-x-auto overflow-y-auto max-h-[480px] rounded-xl border-2 border-[#8A185B]/30 shadow-xs relative scroll-smooth bg-white isolate"
        >
          <table className="w-full text-left border-separate border-spacing-0 text-xs sm:text-sm">
            <thead className="sticky top-0 z-30 shadow-xs">
              {/* Nivel 1 del Encabezado */}
              <tr className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider border-b border-[#661144]">
                <th scope="col" rowSpan={2} className="py-2.5 px-3 text-center w-12 border-r border-b-2 border-[#661144] bg-[#8A185B] sticky left-0 top-0 z-50 shadow-[1px_0_0_0_#661144]">
                  Num
                </th>
                <th scope="col" rowSpan={2} className="py-2.5 px-4 border-r border-b-2 border-[#661144] bg-[#8A185B] sticky left-12 top-0 z-50 min-w-[150px] shadow-[1px_0_0_0_#661144]">
                  KPI
                </th>
                <th scope="col" rowSpan={2} className="py-2.5 px-4 border-r border-[#661144] bg-[#8A185B] min-w-[180px]">
                  Criterio Evaluación
                </th>
                <th scope="col" colSpan={3} className="py-1.5 px-3 text-center border-r border-[#661144] bg-[#8A185B]">
                  LIVERPOOL
                </th>
                <th scope="col" colSpan={3} className="py-1.5 px-3 text-center border-r border-[#661144] bg-[#8A185B]">
                  SUBURBIA
                </th>
                <th scope="col" colSpan={3} className="py-1.5 px-3 text-center bg-[#8A185B]">
                  KPI Promedio
                </th>
              </tr>
              {/* Nivel 2 del Encabezado */}
              <tr className="bg-[#7D1A56] text-white font-black text-xs uppercase tracking-wider border-b-2 border-[#E86C1D]">
                <th scope="col" className="py-1.5 px-3 text-center border-r border-[#661144] w-14 bg-[#7D1A56]">
                  1Q
                </th>
                <th scope="col" className="py-1.5 px-3 text-center border-r border-[#661144] w-14 bg-[#7D1A56]">
                  2Q
                </th>
                <th scope="col" className="py-1.5 px-3 text-center border-r border-[#661144] w-14 bg-[#7D1A56]">
                  3Q
                </th>
                <th scope="col" className="py-1.5 px-3 text-center border-r border-[#661144] w-14 bg-[#7D1A56]">
                  1Q
                </th>
                <th scope="col" className="py-1.5 px-3 text-center border-r border-[#661144] w-14 bg-[#7D1A56]">
                  2Q
                </th>
                <th scope="col" className="py-1.5 px-3 text-center border-r border-[#661144] w-14 bg-[#7D1A56]">
                  3Q
                </th>
                <th scope="col" className="py-1.5 px-3 text-center border-r border-[#661144] w-14 bg-[#7D1A56]">
                  1Q
                </th>
                <th scope="col" className="py-1.5 px-3 text-center border-r border-[#661144] w-14 bg-[#7D1A56]">
                  2Q
                </th>
                <th scope="col" className="py-1.5 px-3 text-center w-14 bg-[#7D1A56]">
                  3Q
                </th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {PROVEEDORES_KPIS_DATA.map((row) => (
                <tr key={row.num} className="group hover:bg-pink-50/60 transition-colors">
                  <td className="py-2.5 px-3 text-center font-bold text-slate-900 border-r border-b border-slate-200 sticky left-0 z-20 bg-white group-hover:bg-pink-50 shadow-[1px_0_0_0_#e2e8f0]">
                    {row.num}
                  </td>
                  <td className="py-2.5 px-4 font-bold text-slate-900 border-r border-b border-slate-200 sticky left-12 z-20 bg-white group-hover:bg-pink-50 shadow-[1px_0_0_0_#e2e8f0]">
                    {row.kpi}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700 font-medium border-r border-b border-slate-100">
                    {row.criterioEvaluacion}
                  </td>
                  {/* LIVERPOOL */}
                  <td className="py-2 px-3 text-center border-r border-b border-slate-100">
                    {row.liverpool1Q !== null ? (
                      <span className={`inline-flex items-center justify-center min-w-[42px] px-2 py-0.5 rounded font-mono font-bold text-xs tabular-nums ${getKpiSemaforo(row.liverpool1Q).bg} ${getKpiSemaforo(row.liverpool1Q).text}`}>
                        {getKpiSemaforo(row.liverpool1Q).formatted}
                      </span>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center border-r border-b border-slate-100">
                    <span className={`inline-flex items-center justify-center min-w-[42px] px-2 py-0.5 rounded font-mono font-bold text-xs tabular-nums ${getKpiSemaforo(row.liverpool2Q).bg} ${getKpiSemaforo(row.liverpool2Q).text}`}>
                      {getKpiSemaforo(row.liverpool2Q).formatted}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-center border-r border-b border-slate-100">
                    <span className={`inline-flex items-center justify-center min-w-[42px] px-2 py-0.5 rounded font-mono font-bold text-xs tabular-nums ${getKpiSemaforo(row.liverpool3Q).bg} ${getKpiSemaforo(row.liverpool3Q).text}`}>
                      {getKpiSemaforo(row.liverpool3Q).formatted}
                    </span>
                  </td>
                  {/* SUBURBIA */}
                  <td className="py-2 px-3 text-center border-r border-b border-slate-100">
                    {row.suburbia1Q !== null ? (
                      <span className={`inline-flex items-center justify-center min-w-[42px] px-2 py-0.5 rounded font-mono font-bold text-xs tabular-nums ${getKpiSemaforo(row.suburbia1Q).bg} ${getKpiSemaforo(row.suburbia1Q).text}`}>
                        {getKpiSemaforo(row.suburbia1Q).formatted}
                      </span>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center border-r border-b border-slate-100">
                    <span className={`inline-flex items-center justify-center min-w-[42px] px-2 py-0.5 rounded font-mono font-bold text-xs tabular-nums ${getKpiSemaforo(row.suburbia2Q).bg} ${getKpiSemaforo(row.suburbia2Q).text}`}>
                      {getKpiSemaforo(row.suburbia2Q).formatted}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-center border-r border-b border-slate-100">
                    <span className={`inline-flex items-center justify-center min-w-[42px] px-2 py-0.5 rounded font-mono font-bold text-xs tabular-nums ${getKpiSemaforo(row.suburbia3Q).bg} ${getKpiSemaforo(row.suburbia3Q).text}`}>
                      {getKpiSemaforo(row.suburbia3Q).formatted}
                    </span>
                  </td>
                  {/* KPI PROMEDIO */}
                  <td className="py-2 px-3 text-center border-r border-b border-slate-100">
                    {row.kpiPromedio1Q !== null ? (
                      <span className={`inline-flex items-center justify-center min-w-[42px] px-2 py-0.5 rounded font-mono font-black text-xs tabular-nums ${getKpiSemaforo(row.kpiPromedio1Q).bg} ${getKpiSemaforo(row.kpiPromedio1Q).text}`}>
                        {getKpiSemaforo(row.kpiPromedio1Q).formatted}
                      </span>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center border-r border-b border-slate-100">
                    <span className={`inline-flex items-center justify-center min-w-[42px] px-2 py-0.5 rounded font-mono font-black text-xs tabular-nums ${getKpiSemaforo(row.kpiPromedio2Q).bg} ${getKpiSemaforo(row.kpiPromedio2Q).text}`}>
                      {getKpiSemaforo(row.kpiPromedio2Q).formatted}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-center border-b border-slate-100">
                    <span className={`inline-flex items-center justify-center min-w-[42px] px-2 py-0.5 rounded font-mono font-black text-xs tabular-nums ${getKpiSemaforo(row.kpiPromedio3Q).bg} ${getKpiSemaforo(row.kpiPromedio3Q).text}`}>
                      {getKpiSemaforo(row.kpiPromedio3Q).formatted}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            {/* Pie de tabla inmovilizado con Promedio */}
            <tfoot className="sticky bottom-0 z-30 shadow-md">
              <tr className="bg-[#8A185B] font-black text-white border-t-2 border-[#E86C1D]">
                <td colSpan={3} className="py-2.5 px-4 font-black uppercase tracking-wider text-white border-r border-white/20 sticky left-0 bottom-0 z-40 bg-[#8A185B] shadow-[1px_0_0_0_rgba(255,255,255,0.2)]">
                  Promedio
                </td>
                {/* LIVERPOOL */}
                <td className="py-2.5 px-3 text-center border-r border-white/20 bg-[#8A185B]">
                  <span className="font-mono font-bold text-white text-xs sm:text-sm">
                    {PROVEEDORES_TOTAL_PROMEDIO.liverpool1Q.toFixed(1)}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-center border-r border-white/20 bg-[#8A185B]">
                  <span className="font-mono font-bold text-white text-xs sm:text-sm">
                    {PROVEEDORES_TOTAL_PROMEDIO.liverpool2Q.toFixed(1)}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-center border-r border-white/20 bg-[#8A185B]">
                  <span className="font-mono font-bold text-white text-xs sm:text-sm">
                    {PROVEEDORES_TOTAL_PROMEDIO.liverpool3Q.toFixed(1)}
                  </span>
                </td>
                {/* SUBURBIA */}
                <td className="py-2.5 px-3 text-center border-r border-white/20 bg-[#8A185B]">
                  <span className="font-mono font-bold text-white text-xs sm:text-sm">
                    {PROVEEDORES_TOTAL_PROMEDIO.suburbia1Q.toFixed(1)}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-center border-r border-white/20 bg-[#8A185B]">
                  <span className="font-mono font-bold text-white text-xs sm:text-sm">
                    {PROVEEDORES_TOTAL_PROMEDIO.suburbia2Q.toFixed(1)}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-center border-r border-white/20 bg-[#8A185B]">
                  <span className="font-mono font-bold text-white text-xs sm:text-sm">
                    {PROVEEDORES_TOTAL_PROMEDIO.suburbia3Q.toFixed(1)}
                  </span>
                </td>
                {/* KPI PROMEDIO */}
                <td className="py-2.5 px-3 text-center border-r border-white/20 bg-[#8A185B]">
                  <span className="font-mono font-bold text-white text-xs sm:text-sm">
                    {PROVEEDORES_TOTAL_PROMEDIO.kpiPromedio1Q.toFixed(1)}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-center border-r border-white/20 bg-[#8A185B]">
                  <span className="font-mono font-bold text-white text-xs sm:text-sm">
                    {PROVEEDORES_TOTAL_PROMEDIO.kpiPromedio2Q.toFixed(1)}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-center bg-[#8A185B]">
                  <span className="font-mono font-bold text-white text-xs sm:text-sm">
                    {PROVEEDORES_TOTAL_PROMEDIO.kpiPromedio3Q.toFixed(1)}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Modal para configurar la liga de Google Drive */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border-2 border-pink-200 max-w-lg w-full p-6 space-y-4 relative animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header del modal */}
            <div className="flex items-start justify-between gap-3 border-b border-pink-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-pink-100 text-[#D4006E] flex items-center justify-center font-bold">
                  <Link2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Configurar Liga a Google Drive
                  </h3>
                  <p className="text-xs text-slate-500">
                    KPI Proveedores: Desglose por Criterio de Evaluación y Sociedad
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Cuerpo del modal */}
            <div className="space-y-3">
              <label
                htmlFor="input-drive-url"
                className="block text-xs font-black uppercase tracking-wider text-slate-700"
              >
                URL o Liga de Google Drive
              </label>
              <div className="relative">
                <input
                  id="input-drive-url"
                  type="url"
                  value={tempUrlInput}
                  onChange={(e) => {
                    setTempUrlInput(e.target.value);
                    if (urlError) setUrlError('');
                  }}
                  placeholder="https://drive.google.com/drive/folders/... o https://docs.google.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-[#D4006E] focus:ring-2 focus:ring-[#D4006E]/20 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 transition-all font-mono outline-hidden"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveUrl(false);
                    }
                  }}
                />
              </div>

              {urlError && (
                <p className="text-xs text-rose-600 font-semibold flex items-center gap-1">
                  <span>⚠️</span> {urlError}
                </p>
              )}

              <div className="bg-pink-50/70 border border-pink-200 rounded-xl p-3 text-xs text-[#96004D] space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#D4006E] shrink-0" />
                  <span>Acceso directo con el botón "Ver detalle"</span>
                </p>
                <p className="text-slate-600 leading-relaxed text-[11px]">
                  Al guardar esta liga, al presionar el botón <strong>"Ver detalle"</strong> se abrirá automáticamente tu carpeta o archivo de Google Drive en una nueva pestaña.
                </p>
              </div>
            </div>

            {/* Footer de acciones */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
              {driveUrl ? (
                <button
                  type="button"
                  onClick={handleRemoveUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold transition-colors cursor-pointer w-full sm:w-auto justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar liga</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveUrl(false)}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-[#D4006E] hover:bg-[#B0005B] text-white shadow-md transition-all active:scale-98 cursor-pointer"
                >
                  Guardar
                </button>

                {tempUrlInput.trim() && (
                  <button
                    type="button"
                    onClick={() => handleSaveUrl(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all active:scale-98 cursor-pointer"
                    title="Guardar y abrir inmediatamente"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Guardar y Abrir</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
