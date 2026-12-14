/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { InterempresasHeader as Header } from './interempresas/InterempresasHeader';
import { MetricsCards } from './interempresas/MetricsCards';
import { PivotTable } from './interempresas/PivotTable';
import { ContralorButtonsTable } from './interempresas/ContralorButtonsTable';
import { AntiguedadKpiTable } from './interempresas/AntiguedadKpiTable';
import { FileUploadModal } from './interempresas/FileUploadModal';
import { IntercoRecord, PivotRowData } from '../types/interempresas';
import { generateSampleDataset } from '../data/interempresasData';
import { computePivotMatrix, computeContralorSummary, exportPivotToExcel } from '../utils/interempresasParser';
import { Building2, SlidersHorizontal, Clock, ArrowLeft } from 'lucide-react';
import { PdfExportButton } from './PdfExportButton';

interface InterempresasDashboardProps {
  className?: string;
}

export const InterempresasDashboard: React.FC<InterempresasDashboardProps> = ({
  className = '',
}) => {
  const [records, setRecords] = useState<IntercoRecord[]>([]);
  const [fileName, setFileName] = useState<string>('PA_Intercos_30Jun2026.xlsx (98,983 partidas)');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);

  // Initialize with real Liverpool Excel dataset (98,983 rows)
  useEffect(() => {
    const sample = generateSampleDataset(98983);
    setRecords(sample);
    setIsInitialized(true);
  }, []);

  // Compute pivot matrix dynamically whenever records change
  const pivotData = useMemo<PivotRowData[]>(() => {
    if (records.length === 0) return [];
    return computePivotMatrix(records);
  }, [records]);

  const sociedadesCount = useMemo(() => {
    return new Set(records.map(r => r.socNombre || r.sociedad)).size;
  }, [records]);

  const contraloresCount = useMemo(() => {
    return new Set(records.map(r => r.contralor)).size;
  }, [records]);

  // Homologated order matching MATRIZ DE EVALUACIÓN POR CONTRALOR
  const availableContralores = useMemo(() => {
    if (records.length === 0) return [];
    const summary = computeContralorSummary(records);
    return summary.map(c => c.contralor);
  }, [records]);

  const handleDataLoaded = (newRecords: IntercoRecord[], newFileName: string) => {
    setRecords(newRecords);
    setFileName(newFileName);
  };

  const handleLoadSample = () => {
    const sample = generateSampleDataset(98983);
    setRecords(sample);
    setFileName('PA_Intercos_30Jun2026.xlsx (98,983 partidas)');
  };

  const handleExportPivot = () => {
    exportPivotToExcel(pivotData, `INFORME_PARTIDAS_ABIERTAS_POR_SOCIEDAD_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-[#FFF5F8] flex items-center justify-center">
        <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-[#E10098]"></div>
      </div>
    );
  }

  return (
    <div id="rubro-interempresas" className={`min-h-screen bg-[#FDF8F9] text-slate-800 font-sans flex flex-col ${className}`}>
      {/* Top Header */}
      <Header
        totalRows={records.length}
        fileName={fileName}
        sociedadesCount={sociedadesCount}
        contraloresCount={contraloresCount}
        onOpenUpload={() => setIsUploadModalOpen(true)}
        onLoadSample={handleLoadSample}
        onExportPivot={handleExportPivot}
      />

      {/* Main Content Area: Everything on one page */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        
        {/* Top KPI Metrics Overview */}
        <MetricsCards records={records} pivotData={pivotData} />

        {/* Quick Navigation Anchor Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border-2 border-pink-200/80 shadow-xs sticky top-2 z-10">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('reporte-indice-general');
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black text-[#8A185B] bg-pink-100 hover:bg-white hover:text-[#8A185B] border border-pink-300 transition-all cursor-pointer shadow-2xs mr-1"
              title="Regresar al Índice Principal"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#8A185B]" />
              <span>Volver al Índice</span>
            </button>

            <PdfExportButton
              elementId="rubro-interempresas"
              title="KPI INTEREMPRESAS"
              kpiSubtitle="Partidas Abiertas por Sociedad y Contralor"
              periodo="Corte al 30 de junio 2026"
              filename="Liverpool_KPI_Interempresas_Direccion"
              variant="primary"
            />

            <span className="font-serif text-xs font-black uppercase text-[#6E0C42] tracking-wider ml-1">
              Índice:
            </span>

            <button
              type="button"
              onClick={() => scrollToSection('seccion-botones')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-[#8E135F] hover:bg-[#A3186D] transition-all cursor-pointer shadow-2xs"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" />
              <span>1. Matriz Evaluación por Contralor</span>
              <span className="px-1.5 py-0.2 bg-white/20 text-white rounded-full text-[10px] font-black">
                {contraloresCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('seccion-sociedades')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-[#6E0C42] hover:bg-[#7D1054] transition-all cursor-pointer shadow-2xs"
            >
              <Building2 className="w-3.5 h-3.5 text-amber-300" />
              <span>2. Partidas x Sociedad</span>
              <span className="px-1.5 py-0.2 bg-white/20 text-white rounded-full text-[10px] font-black">
                {sociedadesCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('seccion-antiguedad-kpi')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-[#78144D] hover:bg-[#8E135F] transition-all cursor-pointer shadow-2xs"
            >
              <Clock className="w-3.5 h-3.5 text-amber-300" />
              <span>3. Antigüedad y KPI x Contralor</span>
              <span className="px-1.5 py-0.2 bg-white/20 text-white rounded-full text-[10px] font-black">
                {contraloresCount}
              </span>
            </button>
          </div>

          <div className="text-xs text-pink-900/70 font-bold hidden lg:block">
            Todo en una sola página • KPI Interempresas
          </div>
        </div>

        {/* Section 1: Tabla Contralores con Filtrado Dinámico (Año, Periodo, Clase, Sociedad, Antigüedad, Contralor Col. AE) */}
        <section id="seccion-botones" className="scroll-mt-20">
          <ContralorButtonsTable 
            records={records}
            availableContraloresList={availableContralores}
          />
        </section>

        {/* Section Divider */}
        <div className="border-t-2 border-dashed border-pink-200/80 my-8"></div>

        {/* Section 2: Informe de Partidas Abiertas por Sociedad */}
        <section id="seccion-sociedades" className="scroll-mt-20">
          <PivotTable 
            pivotData={pivotData} 
            records={records}
            availableContraloresList={availableContralores}
          />
        </section>

        {/* Section Divider */}
        <div className="border-t-2 border-dashed border-pink-200/80 my-8"></div>

        {/* Section 3: Matriz de Evaluación: Antigüedad y KPI por Contralor (Tabla Dinámica de Excel) */}
        <section id="seccion-antiguedad-kpi" className="scroll-mt-20">
          <AntiguedadKpiTable 
            records={records}
            availableContraloresList={availableContralores}
          />
        </section>

      </main>

      {/* File Upload Modal */}
      <FileUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onDataLoaded={handleDataLoaded}
        onLoadSample={handleLoadSample}
      />

      {/* Footer */}
      <footer className="bg-white border-t border-pink-200 py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            <strong className="text-[#D80075] font-serif">KPI INTEREMPRESAS</strong> al 30 de junio 2026 • Informe Partidas Abiertas por Sociedad y Contralor
          </p>
          <p className="font-bold text-[#6E0C42]">
            {records.length.toLocaleString('es-MX')} registros procesados en memoria
          </p>
        </div>
      </footer>
    </div>
  );
};

export default InterempresasDashboard;
