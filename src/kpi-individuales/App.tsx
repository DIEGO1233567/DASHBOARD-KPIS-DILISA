import React, { useState, useMemo, useRef } from 'react';
import { INITIAL_DATA } from './data/initialData';
import { RegistroControl, FilterState, TableroId } from './types';
import { exportToExcel, parseExcelFile } from './utils/excelUtils';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { AreaDashboard } from './components/AreaDashboard';
import { ContralorDashboard } from './components/ContralorDashboard';
import { RiskDashboard } from './components/RiskDashboard';
import { DataTableDashboard } from './components/DataTableDashboard';
import { DetailModal } from './components/DetailModal';
import { CurrencyUnitProvider } from './context/CurrencyUnitContext';
import { KpiDatabaseProvider } from './context/KpiDatabaseContext';
import { KpiDatabaseModal } from './components/KpiDatabaseModal';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function App() {
  const [records, setRecords] = useState<RegistroControl[]>(INITIAL_DATA);
  const [isCustomData, setIsCustomData] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<TableroId>('areas');
  const [selectedRecord, setSelectedRecord] = useState<RegistroControl | null>(null);
  
  const [filters, setFilters] = useState<FilterState>({
    periodo: '',
    areaResponsable: '',
    contralorResponsable: '',
    sociedad: '',
    busqueda: '',
    estatus: '',
    nivelRiesgo: '',
  });

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const fileInputHiddenRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  // Extract unique values for filter buttons
  const availablePeriodos = useMemo(() => {
    return Array.from(new Set<string>(records.map((r) => r.periodo))).sort();
  }, [records]);

  const availableAreas = useMemo(() => {
    return Array.from(new Set<string>(records.map((r) => r.areaResponsable))).sort();
  }, [records]);

  const availableContralores = useMemo(() => {
    return Array.from(new Set<string>(records.map((r) => r.contralorResponsable))).sort();
  }, [records]);

  const availableSociedades = useMemo(() => {
    return Array.from(new Set<string>(records.map((r) => r.sociedad || r.concatenado || '').filter(Boolean))).sort();
  }, [records]);

  // Counts for dropdown badges
  const countsByPeriodo = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach((r) => {
      counts[r.periodo] = (counts[r.periodo] || 0) + 1;
    });
    return counts;
  }, [records]);

  const countsByArea = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach((r) => {
      counts[r.areaResponsable] = (counts[r.areaResponsable] || 0) + 1;
    });
    return counts;
  }, [records]);

  const countsByContralor = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach((r) => {
      counts[r.contralorResponsable] = (counts[r.contralorResponsable] || 0) + 1;
    });
    return counts;
  }, [records]);

  const countsBySociedad = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach((r) => {
      const soc = r.sociedad || r.concatenado || '';
      if (soc) {
        counts[soc] = (counts[soc] || 0) + 1;
      }
    });
    return counts;
  }, [records]);

  // Filtered dataset
  const filteredRecords = useMemo(() => {
    return records.filter((item) => {
      // Filter by Periodo
      if (filters.periodo && item.periodo !== filters.periodo) {
        return false;
      }
      // Filter by Area Responsable
      if (filters.areaResponsable && item.areaResponsable !== filters.areaResponsable) {
        return false;
      }
      // Filter by Contralor Responsable
      if (filters.contralorResponsable && item.contralorResponsable !== filters.contralorResponsable) {
        return false;
      }
      // Filter by Sociedad (Concatenado)
      if (filters.sociedad && (item.sociedad || item.concatenado) !== filters.sociedad) {
        return false;
      }
      // Filter by Estatus
      if (filters.estatus && item.estatus !== filters.estatus) {
        return false;
      }
      // Filter by Nivel de Riesgo
      if (filters.nivelRiesgo && item.nivelRiesgo !== filters.nivelRiesgo) {
        return false;
      }
      // Filter by Search text
      if (filters.busqueda.trim()) {
        const query = filters.busqueda.toLowerCase().trim();
        const matchesCode = item.codigo.toLowerCase().includes(query);
        const matchesTitle = item.titulo.toLowerCase().includes(query);
        const matchesObs = item.observaciones.toLowerCase().includes(query);
        const matchesArea = item.areaResponsable.toLowerCase().includes(query);
        const matchesContralor = item.contralorResponsable.toLowerCase().includes(query);
        const matchesSoc = (item.sociedad || item.concatenado || '').toLowerCase().includes(query);
        const matchesSede = (item.sedeOUnidad || '').toLowerCase().includes(query);
        const matchesTipo = item.tipoRevision.toLowerCase().includes(query);
        return matchesCode || matchesTitle || matchesObs || matchesArea || matchesContralor || matchesSoc || matchesSede || matchesTipo;
      }
      return true;
    });
  }, [records, filters]);

  // Handle Excel Import
  const handleImport = async (file: File) => {
    try {
      const parsedData = await parseExcelFile(file);
      if (parsedData.length === 0) {
        showToast('El archivo no contiene filas válidas.', 'error');
        return;
      }
      setRecords(parsedData);
      setIsCustomData(true);
      setFilters({
        periodo: '',
        areaResponsable: '',
        contralorResponsable: '',
        sociedad: '',
        busqueda: '',
        estatus: '',
        nivelRiesgo: '',
      });
      showToast(`¡Excel importado con éxito! Se cargaron ${parsedData.length} registros.`, 'success');
    } catch (err: unknown) {
      console.error(err);
      const errMsg = err instanceof Error ? err.message : 'Error al procesar el archivo Excel';
      showToast(`Error al cargar Excel: ${errMsg}`, 'error');
    }
  };

  // Handle Excel Export
  const handleExport = () => {
    try {
      exportToExcel(
        filteredRecords.length > 0 ? filteredRecords : records,
        `Tablero_Contraloria_${filteredRecords.length}_filas.xlsx`
      );
      showToast(`Exportación completada (${filteredRecords.length} filas descargadas).`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Error al generar la descarga de Excel.', 'error');
    }
  };

  // Reset to initial 88 rows
  const handleResetData = () => {
    setRecords(INITIAL_DATA);
    setIsCustomData(false);
    setFilters({
      periodo: '',
      areaResponsable: '',
      contralorResponsable: '',
      busqueda: '',
      estatus: '',
      nivelRiesgo: '',
    });
    showToast('Base de datos restablecida a las 88 filas originales.', 'success');
  };

  // Update single item status
  const handleUpdateStatus = (id: number, newStatus: RegistroControl['estatus'], newAvance: number) => {
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, estatus: newStatus, porcentajeAvance: newAvance } : r))
    );
    if (selectedRecord && selectedRecord.id === id) {
      setSelectedRecord({ ...selectedRecord, estatus: newStatus, porcentajeAvance: newAvance });
    }
    showToast(`Estatus actualizado a: ${newStatus}`);
  };

  return (
    <CurrencyUnitProvider>
      <KpiDatabaseProvider>
        <div className="min-h-[750px] bg-[#e2eaf5] text-[#071738] flex flex-col rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      {/* Hidden file input for table view import button */}
      <input
        ref={fileInputHiddenRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleImport(file);
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      {/* Main Tab View Content */}
      <main className="flex-1 w-full mx-auto px-3 sm:px-6 py-5">
        {activeTab === 'ejecutivo' && (
          <ExecutiveDashboard
            data={filteredRecords}
            onSelectRecord={setSelectedRecord}
            onFilterByStatus={(st) => setFilters({ ...filters, estatus: filters.estatus === st ? '' : st })}
            onFilterByRisk={(rk) => setFilters({ ...filters, nivelRiesgo: filters.nivelRiesgo === rk ? '' : rk })}
          />
        )}

        {activeTab === 'areas' && (
          <AreaDashboard
            data={filteredRecords}
            onSelectArea={(area) => setFilters({ ...filters, areaResponsable: area })}
            selectedArea={filters.areaResponsable}
            onImportClick={() => fileInputHiddenRef.current?.click()}
            isCustomData={isCustomData}
            onResetData={handleResetData}
          />
        )}

        {activeTab === 'contralores' && (
          <ContralorDashboard
            data={filteredRecords}
            onSelectContralor={(c) => setFilters({ ...filters, contralorResponsable: c })}
            selectedContralor={filters.contralorResponsable}
          />
        )}

        {activeTab === 'riesgos' && (
          <RiskDashboard
            data={filteredRecords}
            onSelectRecord={setSelectedRecord}
          />
        )}

        {activeTab === 'tabla' && (
          <DataTableDashboard
            data={filteredRecords}
            totalRawCount={records.length}
            onSelectRecord={setSelectedRecord}
            onExport={handleExport}
            onImportClick={() => fileInputHiddenRef.current?.click()}
            onReset={handleResetData}
            isCustomData={isCustomData}
          />
        )}
      </main>

      {/* Detail Inspection Modal */}
      {selectedRecord && (
        <DetailModal
          record={selectedRecord}
          onClose={() => setSelectedRecord(null)}
          onUpdateStatus={handleUpdateStatus}
        />
      )}

      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-in fade-in slide-in-from-bottom-5">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold ${
              toast.type === 'success'
                ? 'bg-slate-900 text-white border-slate-700'
                : 'bg-rose-700 text-white border-rose-800'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-200 shrink-0" />
            )}
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 text-white/60 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
        <KpiDatabaseModal />
      </div>
    </KpiDatabaseProvider>
    </CurrencyUnitProvider>
  );
}
