import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  ChevronDown, 
  ChevronRight, 
  Download, 
  Copy, 
  Check, 
  Building2, 
  User, 
  UserCheck, 
  Clock, 
  Calendar, 
  X, 
  Coins, 
  RotateCcw,
  Info,
  FileText,
  MessageSquare,
  Trash2,
  Edit3,
  Eye
} from 'lucide-react';
import { PivotRowData, IntercoRecord } from '../types';
import { 
  formatCurrencyMatrix, 
  formatCurrencyMatrixExact,
  formatNumber, 
  formatKpi, 
  exportPivotToExcel, 
  getKpiBadgeStyle, 
  getKpiDotColor, 
  getKpiCellColor,
  getKpiGlobalHorizontalCellColor,
  computePivotMatrix, 
  computeContralorSummary,
  computeGlobalKpiByAntiguedad,
  ANTIGUEDAD_RANGOS,
  getAntiguedadBucketCategory,
  getKpiCombinationDetails
} from '../utils/excelParser';
import { exportSociedadesToPdf } from '../utils/pdfGenerator';
import { MultiSelectFilter } from './MultiSelectFilter';

export interface SocietyKpiCommentary {
  sociedad: string;
  regla: string;
  combinationIndex: number;
  items: Array<{
    antiguedad: string;
    porcentaje: string;
    baseKpi: string;
    calificacion: string;
    lineText: string;
  }>;
  formulaTotal: string;
  kpiTotal: string;
  plainText: string;
}

export function buildSocietyKpiCommentary(p: PivotRowData): SocietyKpiCommentary {
  const socName = p.sociedad;
  const isSoc901 = socName.includes('901') || (p.sociedadNumero && String(p.sociedadNumero).trim() === '901');
  const isSoc775 = socName.includes('775') || (p.sociedadNumero && String(p.sociedadNumero).trim() === '775');

  if (isSoc901) {
    const items = [
      {
        antiguedad: 'Menor a 30 días',
        porcentaje: '70%',
        baseKpi: '3.5',
        calificacion: '2.50',
        lineText: '• Menor a 30 días: 70% × 3.5 = 2.50',
      },
      {
        antiguedad: 'Mayor a 60 días',
        porcentaje: '30%',
        baseKpi: '2.0',
        calificacion: '0.60',
        lineText: '• Mayor a 60 días: 30% × 2.0 = 0.60',
      },
    ];
    const regla = 'Combinación 3 (Presenta 0-30 días y mayor a 60 días)';
    const formulaTotal = '2.50 + 0.60';
    const kpiTotal = '3.10';
    return {
      sociedad: socName,
      regla,
      combinationIndex: 3,
      items,
      formulaTotal,
      kpiTotal,
      plainText: `Comentario / Memoria de Cálculo:\nRegla: ${regla}\n• Menor a 30 días: 70% × 3.5 = 2.50\n• Mayor a 60 días: 30% × 2.0 = 0.60\nKPI Total = ${formulaTotal} = ${kpiTotal}`,
    };
  }

  if (isSoc775 && Math.abs(p.kpiPromTotal - 2.0) < 0.05) {
    const items = [
      {
        antiguedad: 'Mayor a 60 días',
        porcentaje: '100%',
        baseKpi: '2.0',
        calificacion: '2.00',
        lineText: '• Mayor a 60 días: 100% × 2.0 = 2.00',
      },
    ];
    const regla = 'Criterio Base Contable 3Q (KPI fijado en 2.00)';
    return {
      sociedad: socName,
      regla,
      combinationIndex: 6,
      items,
      formulaTotal: '2.00',
      kpiTotal: '2.00',
      plainText: `Comentario / Memoria de Cálculo:\nRegla: ${regla}\n• Mayor a 60 días: 100% × 2.0 = 2.00\nKPI Total = 2.00 = 2.00`,
    };
  }

  const presentCats = new Set<'0_30' | '30_60' | 'gt_60'>();
  if (p.antiguedadBreakdown && p.antiguedadBreakdown.length > 0) {
    p.antiguedadBreakdown.forEach(b => {
      if (b.partidas > 0) {
        presentCats.add(getAntiguedadBucketCategory(b.antiguedad));
      }
    });
  }

  if (presentCats.size === 0) {
    if (Math.abs(p.kpiPromTotal - 3.0) < 0.05) {
      presentCats.add('0_30');
      presentCats.add('30_60');
      presentCats.add('gt_60');
    } else if (Math.abs(p.kpiPromTotal - 3.3) < 0.05) {
      presentCats.add('0_30');
      presentCats.add('30_60');
    } else if (Math.abs(p.kpiPromTotal - 3.1) < 0.05) {
      presentCats.add('0_30');
      presentCats.add('gt_60');
    } else if (Math.abs(p.kpiPromTotal - 3.5) < 0.05) {
      presentCats.add('0_30');
    } else if (Math.abs(p.kpiPromTotal - 2.6) < 0.05) {
      presentCats.add('30_60');
      presentCats.add('gt_60');
    } else {
      presentCats.add('gt_60');
    }
  }

  const comb = getKpiCombinationDetails(presentCats);
  const idx = comb.combinationIndex;

  let regla = '';
  let items: Array<{
    antiguedad: string;
    porcentaje: string;
    baseKpi: string;
    calificacion: string;
    lineText: string;
  }> = [];
  let formulaTotal = '';
  let kpiTotal = comb.totalKpi.toFixed(2);

  switch (idx) {
    case 1:
      regla = 'Combinación 1 (Presenta las 3 antigüedades)';
      items = [
        { antiguedad: 'Menor a 30 días', porcentaje: '40%', baseKpi: '3.5', calificacion: '1.40', lineText: '• Menor a 30 días: 40% × 3.5 = 1.40' },
        { antiguedad: '31 a 60 días', porcentaje: '40%', baseKpi: '3.0', calificacion: '1.20', lineText: '• 31 a 60 días: 40% × 3.0 = 1.20' },
        { antiguedad: 'Mayor a 60 días', porcentaje: '20%', baseKpi: '2.0', calificacion: '0.40', lineText: '• Mayor a 60 días: 20% × 2.0 = 0.40' },
      ];
      formulaTotal = '1.40 + 1.20 + 0.40';
      kpiTotal = '3.00';
      break;

    case 2:
      regla = 'Combinación 2 (Presenta 0-30 días y 30-60 días)';
      items = [
        { antiguedad: 'Menor a 30 días', porcentaje: '60%', baseKpi: '3.5', calificacion: '2.10', lineText: '• Menor a 30 días: 60% × 3.5 = 2.10' },
        { antiguedad: '31 a 60 días', porcentaje: '40%', baseKpi: '3.0', calificacion: '1.20', lineText: '• 31 a 60 días: 40% × 3.0 = 1.20' },
      ];
      formulaTotal = '2.10 + 1.20';
      kpiTotal = '3.30';
      break;

    case 3:
      regla = 'Combinación 3 (Presenta 0-30 días y mayor a 60 días)';
      items = [
        { antiguedad: 'Menor a 30 días', porcentaje: '70%', baseKpi: '3.5', calificacion: '2.50', lineText: '• Menor a 30 días: 70% × 3.5 = 2.50' },
        { antiguedad: 'Mayor a 60 días', porcentaje: '30%', baseKpi: '2.0', calificacion: '0.60', lineText: '• Mayor a 60 días: 30% × 2.0 = 0.60' },
      ];
      formulaTotal = '2.50 + 0.60';
      kpiTotal = '3.10';
      break;

    case 4:
      regla = 'Combinación 4 (Solo 0-30 días presente)';
      items = [
        { antiguedad: 'Menor a 30 días', porcentaje: '100%', baseKpi: '3.5', calificacion: '3.50', lineText: '• Menor a 30 días: 100% × 3.5 = 3.50' },
      ];
      formulaTotal = '3.50';
      kpiTotal = '3.50';
      break;

    case 5:
      regla = 'Combinación 5 (Solo 30-60 días presente)';
      items = [
        { antiguedad: '31 a 60 días', porcentaje: '100%', baseKpi: '3.0', calificacion: '3.00', lineText: '• 31 a 60 días: 100% × 3.0 = 3.00' },
      ];
      formulaTotal = '3.00';
      kpiTotal = '3.00';
      break;

    case 6:
      regla = 'Combinación 6 (Solo mayor a 60 días presente)';
      items = [
        { antiguedad: 'Mayor a 60 días', porcentaje: '100%', baseKpi: '2.0', calificacion: '2.00', lineText: '• Mayor a 60 días: 100% × 2.0 = 2.00' },
      ];
      formulaTotal = '2.00';
      kpiTotal = '2.00';
      break;

    case 7:
      regla = 'Combinación 7 (Presenta 30-60 días y mayor a 60 días)';
      items = [
        { antiguedad: '31 a 60 días', porcentaje: '60%', baseKpi: '3.0', calificacion: '1.80', lineText: '• 31 a 60 días: 60% × 3.0 = 1.80' },
        { antiguedad: 'Mayor a 60 días', porcentaje: '40%', baseKpi: '2.0', calificacion: '0.80', lineText: '• Mayor a 60 días: 40% × 2.0 = 0.80' },
      ];
      formulaTotal = '1.80 + 0.80';
      kpiTotal = '2.60';
      break;

    default:
      regla = 'Evaluación General';
      items = [
        { antiguedad: 'Partidas registradas', porcentaje: '100%', baseKpi: kpiTotal, calificacion: kpiTotal, lineText: `• Calificación: ${kpiTotal}` },
      ];
      formulaTotal = kpiTotal;
  }

  const lines = items.map(it => it.lineText).join('\n');
  const plainText = `Comentario / Memoria de Cálculo:\nRegla: ${regla}\n${lines}\nKPI Total = ${formulaTotal} = ${kpiTotal}`;

  return {
    sociedad: socName,
    regla,
    combinationIndex: idx,
    items,
    formulaTotal,
    kpiTotal,
    plainText,
  };
}

export const KpiCommentaryBox: React.FC<{ commentary: SocietyKpiCommentary; sociedadNombre?: string }> = ({ commentary, sociedadNombre }) => {
  return (
    <div className="bg-[#FAF8F9] rounded-xl border border-pink-200/90 p-3 text-slate-800 shadow-md font-sans text-xs select-none min-w-[280px]">
      <div className="font-black text-slate-900 mb-1 flex items-center justify-between gap-2 border-b border-pink-100 pb-1">
        <span className="truncate">{sociedadNombre ? `${sociedadNombre} • ` : ''}Comentario / Memoria de Cálculo:</span>
        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-pink-100 text-[#8A185B] shrink-0">
          KPI {commentary.kpiTotal}
        </span>
      </div>
      <div className="bg-white rounded-lg px-2.5 py-1 border border-pink-100 font-mono text-[11px] text-slate-700 font-semibold mb-2">
        Regla: {commentary.regla}
      </div>
      <div className="space-y-1 mb-2 font-medium text-slate-700">
        {commentary.items.map((it, idx) => (
          <div key={idx} className="flex items-center justify-between text-xs">
            <span className="text-slate-600">• {it.antiguedad}: <span className="font-mono text-slate-500">{it.porcentaje} × {it.baseKpi} =</span></span>
            <span className="font-mono font-black text-slate-900 ml-2">{it.calificacion}</span>
          </div>
        ))}
      </div>
      <div className="pt-1.5 border-t border-pink-200 flex items-center justify-between font-black text-xs text-slate-900">
        <span>KPI Total = {commentary.formulaTotal} =</span>
        <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-yellow-300 text-slate-950 font-black shadow-2xs">
          {commentary.kpiTotal}
        </span>
      </div>
    </div>
  );
};

export interface SocietyBitacoraEntry {
  sociedad: string;
  comentario: string;
  estatus: 'En Revisión' | 'Partida Compensada';
  autor?: string;
  fecha: string;
  fechaFormatted: string;
  visualizado?: boolean;
  fechaVisualizacion?: string;
  horaVisualizacion?: string;
}

export const BITACORA_STORAGE_KEY = 'liverpool_interco_bitacora_sociedades';

export const getStatusBadgeStyle = (estatus?: string) => {
  switch (estatus) {
    case 'Partida Compensada':
    case 'Justificado':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    case 'En Revisión':
    case 'En aclaración':
    default:
      return 'bg-sky-100 text-sky-800 border-sky-300';
  }
};

interface PivotTableProps {
  pivotData: PivotRowData[];
  records?: IntercoRecord[];
  selectedContralores?: string[];
  onSelectedContraloresChange?: (contralores: string[]) => void;
  availableContraloresList?: string[];
  showExactCurrency?: boolean;
  onShowExactCurrencyChange?: (val: boolean) => void;
}

type SortField = 
  | 'sociedad' 
  | 'contralor' 
  | 'partidasAcreedor' 
  | 'importeAcreedor' 
  | 'kpiPromAcreedor'
  | 'partidasDeudor' 
  | 'importeDeudor' 
  | 'kpiPromDeudor'
  | 'partidasTotal' 
  | 'importeNeto'
  | 'kpiPromTotal';

export const PivotTable: React.FC<PivotTableProps> = ({ 
  pivotData, 
  records = [],
  selectedContralores: propsSelectedContralores,
  onSelectedContraloresChange,
  availableContraloresList,
  showExactCurrency: propsShowExactCurrency,
  onShowExactCurrencyChange
}) => {
  // Available unique filter values from dataset
  const availableYears = useMemo(() => {
    const set = new Set<number>();
    records.forEach(r => {
      if (r.ejercicio) set.add(r.ejercicio);
    });
    const arr = Array.from(set).sort((a, b) => b - a);
    return arr.length > 0 ? arr : [2026];
  }, [records]);

  const availableSociedades = useMemo(() => {
    const set = new Set<string>();
    if (records.length > 0) {
      records.forEach(r => {
        const s = r.socNombre || r.sociedad;
        if (s) set.add(s);
      });
    } else {
      pivotData.forEach(p => {
        if (p.sociedad) set.add(p.sociedad);
      });
    }
    return Array.from(set).sort();
  }, [records, pivotData]);

  const ALL_QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const;

  // Total counts across all records for all 4 quarters
  const totalQuarterCounts = useMemo(() => {
    const counts: Record<string, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    records.forEach(r => {
      const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : undefined);
      if (q && counts[q] !== undefined) counts[q]++;
    });
    return counts;
  }, [records]);

  // Available quarters present in the database (with at least 1 record)
  const availableQuarters = useMemo(() => {
    const present = ALL_QUARTERS.filter(q => (totalQuarterCounts[q] || 0) > 0);
    return present.length > 0 ? present : ['Q2'];
  }, [totalQuarterCounts]);

  // Available antiguedades present in the database
  const availableAntiguedades = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (r.antiguedad) set.add(r.antiguedad);
    });
    const standard = ['Menor a 30 días', '31 a 60 días', 'Mayor a 60 días'];
    const present = standard.filter(a => set.has(a));
    return present.length > 0 ? present : (set.size > 0 ? Array.from(set) : standard);
  }, [records]);

  // Available contralores homologated with MATRIZ DE EVALUACIÓN POR CONTRALOR
  const availableContralores = useMemo(() => {
    if (availableContraloresList && availableContraloresList.length > 0) {
      return availableContraloresList;
    }
    if (records.length > 0) {
      const summary = computeContralorSummary(records);
      return summary.map(c => c.contralor);
    }
    const set = new Set<string>();
    pivotData.forEach(p => {
      if (p.contralor) set.add(p.contralor);
    });
    return Array.from(set);
  }, [records, pivotData, availableContraloresList]);

  // Controlled or uncontrolled support for Contralor multi-selection
  const isContralorControlled = propsSelectedContralores !== undefined;
  const [internalSelectedContralores, setInternalSelectedContralores] = useState<string[]>(() => availableContralores);

  const selectedContralores = isContralorControlled ? propsSelectedContralores : internalSelectedContralores;

  const handleContraloresChange = (newContralores: string[]) => {
    if (onSelectedContraloresChange) {
      onSelectedContraloresChange(newContralores);
    }
    if (!isContralorControlled) {
      setInternalSelectedContralores(newContralores);
    }
  };

  // Multi-selection states (all selected by default according to the database)
  const [selectedYears, setSelectedYears] = useState<string[]>(() => availableYears.map(String));
  const [selectedQuarters, setSelectedQuarters] = useState<string[]>(() => availableQuarters);
  const [selectedSociedades, setSelectedSociedades] = useState<string[]>(() => availableSociedades);
  const [selectedAntiguedades, setSelectedAntiguedades] = useState<string[]>(() => availableAntiguedades);
  const [searchTerm, setSearchTerm] = useState('');
  const isCurrencyControlled = propsShowExactCurrency !== undefined;
  const [internalShowExactCurrency, setInternalShowExactCurrency] = useState<boolean>(false);
  const showExactCurrency = isCurrencyControlled ? propsShowExactCurrency : internalShowExactCurrency;

  const handleToggleCurrency = (val: boolean) => {
    if (onShowExactCurrencyChange) onShowExactCurrencyChange(val);
    if (!isCurrencyControlled) setInternalShowExactCurrency(val);
  };
  
  const [sortField, setSortField] = useState<SortField>('sociedad');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [copied, setCopied] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [showCriteriaModal, setShowCriteriaModal] = useState(false);

  // Estados para Bitácora de Corrección y Justificación
  const [bitacoraData, setBitacoraData] = useState<Record<string, SocietyBitacoraEntry>>(() => {
    try {
      const saved = localStorage.getItem(BITACORA_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  const [activeBitacoraModal, setActiveBitacoraModal] = useState<{
    sociedad: string;
    contralor: string;
  } | null>(null);

  const [bitacoraForm, setBitacoraForm] = useState<{
    comentario: string;
    estatus: SocietyBitacoraEntry['estatus'];
    autor: string;
  }>({
    comentario: '',
    estatus: 'En Revisión',
    autor: ''
  });

  const openBitacoraModal = (sociedad: string, contralor: string) => {
    const existing = bitacoraData[sociedad];
    let initialEstatus: SocietyBitacoraEntry['estatus'] = 'En Revisión';
    if (existing?.estatus === 'Partida Compensada' || (existing?.estatus as string) === 'Justificado') {
      initialEstatus = 'Partida Compensada';
    } else {
      initialEstatus = 'En Revisión';
    }

    setBitacoraForm({
      comentario: existing?.comentario || '',
      estatus: initialEstatus,
      autor: existing?.autor || contralor || ''
    });

    const now = new Date();
    const formattedDate = now.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
    const formattedTime = now.toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    const fullVisualizacion = `${formattedDate} ${formattedTime}`;

    // Registrar inmediatamente que ya se abrió y visualizó con fecha y hora exacta
    setBitacoraData(prev => {
      const prevEntry = prev[sociedad];
      const updatedEntry: SocietyBitacoraEntry = {
        sociedad,
        comentario: prevEntry?.comentario || '',
        estatus: prevEntry?.estatus || initialEstatus,
        autor: prevEntry?.autor || contralor,
        fecha: prevEntry?.fecha || now.toISOString(),
        fechaFormatted: prevEntry?.fechaFormatted || fullVisualizacion,
        visualizado: true,
        fechaVisualizacion: fullVisualizacion,
        horaVisualizacion: formattedTime
      };

      const next = { ...prev, [sociedad]: updatedEntry };
      try {
        localStorage.setItem(BITACORA_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });

    setActiveBitacoraModal({ sociedad, contralor });
  };

  const handleSaveBitacora = () => {
    if (!activeBitacoraModal) return;
    const now = new Date();
    const formatted = now.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const existing = bitacoraData[activeBitacoraModal.sociedad];

    const entry: SocietyBitacoraEntry = {
      sociedad: activeBitacoraModal.sociedad,
      comentario: bitacoraForm.comentario.trim(),
      estatus: bitacoraForm.estatus,
      autor: bitacoraForm.autor.trim() || activeBitacoraModal.contralor,
      fecha: now.toISOString(),
      fechaFormatted: formatted,
      visualizado: true,
      fechaVisualizacion: existing?.fechaVisualizacion || formatted,
      horaVisualizacion: existing?.horaVisualizacion || now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };

    setBitacoraData(prev => {
      const next = { ...prev, [activeBitacoraModal.sociedad]: entry };
      try {
        localStorage.setItem(BITACORA_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });

    setActiveBitacoraModal(null);
  };

  const handleDeleteBitacora = () => {
    if (!activeBitacoraModal) return;
    setBitacoraData(prev => {
      const next = { ...prev };
      delete next[activeBitacoraModal.sociedad];
      try {
        localStorage.setItem(BITACORA_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
    setActiveBitacoraModal(null);
  };

  const toggleExpand = (key: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // Sync default selections when records change (e.g. new file uploaded or sample loaded)
  useEffect(() => {
    setSelectedYears(availableYears.map(String));
    setSelectedSociedades(availableSociedades);
    setSelectedAntiguedades(availableAntiguedades);
    setSelectedQuarters(availableQuarters);
    if (!isContralorControlled) {
      setInternalSelectedContralores(availableContralores);
    }
    setSearchTerm('');
  }, [records, availableYears, availableSociedades, availableContralores, availableQuarters, availableAntiguedades, isContralorControlled]);

  // Active filter checks based on what's available in the database
  const isYearFiltered = selectedYears.length !== availableYears.length;
  const isQuarterFiltered = selectedQuarters.length !== availableQuarters.length;
  const isSociedadFiltered = selectedSociedades.length !== availableSociedades.length;
  const isAntiguedadFiltered = selectedAntiguedades.length !== availableAntiguedades.length;
  const isContralorFiltered = selectedContralores.length !== availableContralores.length;

  const selectedYearSet = useMemo(() => new Set(selectedYears), [selectedYears]);
  const selectedQuarterSet = useMemo(() => new Set(selectedQuarters), [selectedQuarters]);
  const selectedSociedadSet = useMemo(() => new Set(selectedSociedades), [selectedSociedades]);
  const selectedAntiguedadSet = useMemo(() => new Set(selectedAntiguedades), [selectedAntiguedades]);
  const selectedContralorSet = useMemo(() => new Set(selectedContralores), [selectedContralores]);

  // Helper to test if a record satisfies all active filters except one dimension
  const matchesFiltersExcept = (
    r: IntercoRecord,
    ignore: 'year' | 'quarter' | 'sociedad' | 'antiguedad' | 'contralor' | 'none'
  ): boolean => {
    if (ignore !== 'year' && isYearFiltered) {
      if (!selectedYearSet.has(String(r.ejercicio || 2026))) return false;
    }
    if (ignore !== 'quarter' && isQuarterFiltered) {
      const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : 'Q2');
      if (!selectedQuarterSet.has(q)) return false;
    }
    if (ignore !== 'sociedad' && isSociedadFiltered) {
      const s = r.socNombre || r.sociedad;
      if (!selectedSociedadSet.has(s)) return false;
    }
    if (ignore !== 'antiguedad' && isAntiguedadFiltered) {
      if (!r.antiguedad || !selectedAntiguedadSet.has(r.antiguedad)) return false;
    }
    if (ignore !== 'contralor' && isContralorFiltered) {
      const c = r.contralor || 'Sin Contralor Asignado';
      if (!selectedContralorSet.has(c)) return false;
    }
    return true;
  };

  // Cross-filtered counts for each filter option
  const yearCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'year')) {
        const y = String(r.ejercicio || 2026);
        counts[y] = (counts[y] || 0) + 1;
      }
    });
    return counts;
  }, [records, isQuarterFiltered, isSociedadFiltered, isAntiguedadFiltered, isContralorFiltered, selectedQuarterSet, selectedSociedadSet, selectedAntiguedadSet, selectedContralorSet]);

  const quarterCounts = useMemo(() => {
    const counts: Record<string, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'quarter')) {
        const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : undefined);
        if (q && counts[q] !== undefined) counts[q]++;
      }
    });
    return counts;
  }, [records, isYearFiltered, isSociedadFiltered, isAntiguedadFiltered, isContralorFiltered, selectedYearSet, selectedSociedadSet, selectedAntiguedadSet, selectedContralorSet]);

  const sociedadCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'sociedad')) {
        const s = r.socNombre || r.sociedad;
        if (s) counts[s] = (counts[s] || 0) + 1;
      }
    });
    return counts;
  }, [records, isYearFiltered, isQuarterFiltered, isAntiguedadFiltered, isContralorFiltered, selectedYearSet, selectedQuarterSet, selectedAntiguedadSet, selectedContralorSet]);

  const antiguedadCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    availableAntiguedades.forEach(a => { counts[a] = 0; });
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'antiguedad')) {
        if (r.antiguedad && counts[r.antiguedad] !== undefined) {
          counts[r.antiguedad]++;
        }
      }
    });
    return counts;
  }, [records, availableAntiguedades, isYearFiltered, isQuarterFiltered, isSociedadFiltered, isContralorFiltered, selectedYearSet, selectedQuarterSet, selectedSociedadSet, selectedContralorSet]);

  const contralorCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (records.length > 0) {
      records.forEach(r => {
        if (matchesFiltersExcept(r, 'contralor')) {
          const c = r.contralor || 'Sin Contralor Asignado';
          counts[c] = (counts[c] || 0) + 1;
        }
      });
    } else {
      pivotData.forEach(p => {
        const c = p.contralor || 'Sin Contralor Asignado';
        counts[c] = (counts[c] || 0) + p.partidasTotal;
      });
    }
    return counts;
  }, [records, pivotData, isYearFiltered, isQuarterFiltered, isSociedadFiltered, isAntiguedadFiltered, selectedYearSet, selectedQuarterSet, selectedSociedadSet, selectedAntiguedadSet]);

  // Dynamically filter options according to the database
  const currentAvailableYears = useMemo(() => {
    if (!isQuarterFiltered && !isSociedadFiltered && !isAntiguedadFiltered && !isContralorFiltered) {
      return availableYears;
    }
    const matching = availableYears.filter(y => (yearCounts[String(y)] || 0) > 0);
    return matching.length > 0 ? matching : availableYears;
  }, [availableYears, yearCounts, isQuarterFiltered, isSociedadFiltered, isAntiguedadFiltered, isContralorFiltered]);

  const currentAvailableQuarters = useMemo(() => {
    if (!isSociedadFiltered && !isYearFiltered && !isAntiguedadFiltered && !isContralorFiltered) {
      return availableQuarters;
    }
    const matching = availableQuarters.filter(q => (quarterCounts[q] || 0) > 0);
    return matching.length > 0 ? matching : availableQuarters;
  }, [availableQuarters, quarterCounts, isSociedadFiltered, isYearFiltered, isAntiguedadFiltered, isContralorFiltered]);

  const currentAvailableSociedades = useMemo(() => {
    if (!isContralorFiltered && !isYearFiltered && !isQuarterFiltered && !isAntiguedadFiltered) {
      return availableSociedades;
    }
    const matching = availableSociedades.filter(s => (sociedadCounts[s] || 0) > 0);
    return matching.length > 0 ? matching : availableSociedades;
  }, [availableSociedades, sociedadCounts, isContralorFiltered, isYearFiltered, isQuarterFiltered, isAntiguedadFiltered]);

  const currentAvailableAntiguedades = useMemo(() => {
    if (!isYearFiltered && !isQuarterFiltered && !isSociedadFiltered && !isContralorFiltered) {
      return availableAntiguedades;
    }
    const matching = availableAntiguedades.filter(a => (antiguedadCounts[a] || 0) > 0);
    return matching.length > 0 ? matching : availableAntiguedades;
  }, [availableAntiguedades, antiguedadCounts, isYearFiltered, isQuarterFiltered, isSociedadFiltered, isContralorFiltered]);

  const currentAvailableContralores = useMemo(() => {
    if (!isSociedadFiltered && !isYearFiltered && !isQuarterFiltered && !isAntiguedadFiltered) {
      return availableContralores;
    }
    const matching = availableContralores.filter(c => (contralorCounts[c] || 0) > 0);
    return matching.length > 0 ? matching : availableContralores;
  }, [availableContralores, contralorCounts, isSociedadFiltered, isYearFiltered, isQuarterFiltered, isAntiguedadFiltered]);

  const yearOptions = useMemo(() => {
    return currentAvailableYears.map(y => ({
      id: String(y),
      label: `Ejercicio ${y}`,
      count: yearCounts[String(y)] || 0
    }));
  }, [currentAvailableYears, yearCounts]);

  const quarterLabels: Record<string, string> = {
    Q1: 'Primer Periodo (Q1)',
    Q2: 'Segundo Periodo (Q2)',
    Q3: 'Tercer Periodo (Q3)',
    Q4: 'Cuarto Periodo (Q4)',
  };

  const quarterOptions = useMemo(() => {
    return ALL_QUARTERS.map(q => {
      const hasInfo = (totalQuarterCounts[q] || 0) > 0;
      return {
        id: q,
        label: quarterLabels[q] || q,
        count: quarterCounts[q] || 0,
        disabled: !hasInfo,
      };
    });
  }, [totalQuarterCounts, quarterCounts]);

  const sociedadOptions = useMemo(() => {
    return currentAvailableSociedades.map(s => ({
      id: s,
      label: s,
      count: sociedadCounts[s] || 0
    }));
  }, [currentAvailableSociedades, sociedadCounts]);

  const antiguedadOptions = useMemo(() => {
    return currentAvailableAntiguedades.map(a => ({
      id: a,
      label: a,
      count: antiguedadCounts[a] || 0
    }));
  }, [currentAvailableAntiguedades, antiguedadCounts]);

  const contralorOptions = useMemo(() => {
    return currentAvailableContralores.map(c => ({
      id: c,
      label: c,
      count: contralorCounts[c] || 0
    }));
  }, [currentAvailableContralores, contralorCounts]);

  // Filter raw records based on active multi-select controls
  const filteredRecords = useMemo(() => {
    return records.filter(r => matchesFiltersExcept(r, 'none'));
  }, [records, isYearFiltered, isQuarterFiltered, isSociedadFiltered, isAntiguedadFiltered, isContralorFiltered, selectedYearSet, selectedQuarterSet, selectedSociedadSet, selectedAntiguedadSet, selectedContralorSet]);

  // Compute base pivot data based on selected multi-select filters
  const basePivotData = useMemo(() => {
    if (!records || records.length === 0) {
      if (selectedContralores.length === availableContralores.length) return pivotData;
      const cSet = new Set(selectedContralores);
      return pivotData.filter(p => cSet.has(p.contralor));
    }
    const isAllYears = selectedYears.length === availableYears.length;
    const isAllQuarters = selectedQuarters.length === availableQuarters.length;
    const isAllSoc = selectedSociedades.length === availableSociedades.length;
    const isAllAnt = selectedAntiguedades.length === availableAntiguedades.length;
    const isAllContralores = selectedContralores.length === availableContralores.length;
    if (isAllYears && isAllQuarters && isAllSoc && isAllAnt && isAllContralores) return pivotData;
    return computePivotMatrix(filteredRecords);
  }, [
    records,
    pivotData,
    filteredRecords,
    selectedYears.length,
    selectedQuarters.length,
    selectedSociedades.length,
    selectedAntiguedades.length,
    selectedContralores,
    availableYears.length,
    availableQuarters.length,
    availableSociedades.length,
    availableContralores.length,
    availableAntiguedades.length
  ]);

  const isAnyFilterActive =
    selectedYears.length !== availableYears.length ||
    selectedQuarters.length !== availableQuarters.length ||
    selectedSociedades.length !== availableSociedades.length ||
    selectedAntiguedades.length !== availableAntiguedades.length ||
    selectedContralores.length !== availableContralores.length ||
    searchTerm !== '';

  const resetAllFilters = () => {
    setSelectedYears(availableYears.map(String));
    setSelectedQuarters([...availableQuarters]);
    setSelectedSociedades([...availableSociedades]);
    setSelectedAntiguedades([...availableAntiguedades]);
    handleContraloresChange([...availableContralores]);
    setSearchTerm('');
  };

  // Filtered & Sorted data
  const filteredData = useMemo(() => {
    const socSet = new Set(selectedSociedades);
    const contralorSet = new Set(selectedContralores);
    const isAllSoc = selectedSociedades.length === availableSociedades.length;
    const isAllContralores = selectedContralores.length === availableContralores.length;

    return basePivotData.filter(row => {
      if (!isAllSoc && !socSet.has(row.sociedad)) {
        return false;
      }
      if (!isAllContralores && !contralorSet.has(row.contralor)) {
        return false;
      }
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchesSoc = row.sociedad.toLowerCase().includes(q);
        const matchesCont = row.contralor.toLowerCase().includes(q);
        if (!matchesSoc && !matchesCont) return false;
      }
      return true;
    });
  }, [basePivotData, searchTerm, selectedSociedades, selectedContralores, availableSociedades.length, availableContralores.length]);

  const sortedData = useMemo(() => {
    return [...filteredData].sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];

      if (typeof valA === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? (valA - valB) : (valB - valA);
    });
  }, [filteredData, sortField, sortAsc]);

  // Grand Totals for footer
  const grandTotals = useMemo(() => {
    const totals = {
      partidasAcreedor: 0,
      importeAcreedor: 0,
      kpiNumAcreedor: 0,
      partidasDeudor: 0,
      importeDeudor: 0,
      kpiNumDeudor: 0,
      partidasTotal: 0,
      importeNeto: 0,
      importeBruto: 0,
      kpiNumTotal: 0,
    };

    filteredData.forEach(row => {
      totals.partidasAcreedor += row.partidasAcreedor;
      totals.importeAcreedor += row.importeAcreedor;
      totals.kpiNumAcreedor += row.kpiNumAcreedor;
      totals.partidasDeudor += row.partidasDeudor;
      totals.importeDeudor += row.importeDeudor;
      totals.kpiNumDeudor += row.kpiNumDeudor;
      totals.partidasTotal += row.partidasTotal;
      totals.importeNeto += row.importeNeto;
      totals.importeBruto += row.importeBrutoTotal;
      totals.kpiNumTotal += row.kpiNumTotal;
    });

    // KPI Global para la matriz PARTIDAS ABIERTAS POR SOCIEDAD (ponderado por antigüedad a 1 solo dígito decimal):
    const kpiPromTotal = filteredData.length > 0 
      ? Number((filteredData.reduce((acc, curr) => acc + curr.kpiPromTotal, 0) / filteredData.length).toFixed(1)) 
      : 0;
    const kpiPromAcreedor = totals.partidasAcreedor > 0 ? (totals.kpiNumAcreedor / totals.partidasAcreedor) : 0;
    const kpiPromDeudor = totals.partidasDeudor > 0 ? (totals.kpiNumDeudor / totals.partidasDeudor) : 0;

    return { 
      ...totals, 
      kpiPromAcreedor,
      kpiPromDeudor,
      kpiPromTotal 
    };
  }, [filteredData]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false); // numbers descending by default
    }
  };

  const handleCopyTable = () => {
    const headers = [
      'Sociedad',
      'Contralor',
      'Partidas Acreedor',
      'Importe Acreedor (ML)',
      'Partidas Deudor',
      'Importe Deudor (ML)',
      'Total Partidas',
      'KPI Global'
    ];

    const rows = sortedData.map(r => [
      r.sociedad,
      r.contralor,
      r.partidasAcreedor,
      r.importeAcreedor,
      r.partidasDeudor,
      r.importeDeudor,
      r.partidasTotal,
      r.kpiPromTotal
    ].join('\t'));

    const textToCopy = [headers.join('\t'), ...rows].join('\n');
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity ml-1.5 shrink-0" />;
    }
    return sortAsc ? (
      <ArrowUp className="w-4 h-4 text-[#E10098] ml-1.5 shrink-0" />
    ) : (
      <ArrowDown className="w-4 h-4 text-[#E10098] ml-1.5 shrink-0" />
    );
  };

  return (
    <div className="space-y-5">
      
      {/* Main Table Container */}
      <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-md overflow-hidden">
        
        {/* Table Title Bar matching Image Banner Format */}
        <div className="px-5 py-4 border-b border-pink-950/30 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between flex-wrap gap-3 rounded-t-2xl shadow-sm">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-[#E86C1D] inline-block shadow-xs shrink-0 ring-2 ring-white/20"></span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-serif font-black tracking-wider text-white uppercase drop-shadow-2xs">
                  PARTIDAS ABIERTAS POR SOCIEDAD
                </h2>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleCopyTable}
              className="p-1.5 rounded-xl text-white/80 hover:text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-all cursor-pointer shadow-2xs"
              title={copied ? '¡Copiado!' : 'Copiar matriz'}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={resetAllFilters}
              disabled={!isAnyFilterActive}
              className={`p-1.5 rounded-xl border transition-all cursor-pointer shadow-2xs ${
                isAnyFilterActive 
                  ? 'text-white bg-white/20 hover:bg-white/30 border-white/30' 
                  : 'text-white/40 bg-white/5 border-white/10 opacity-60'
              }`}
              title="Restablecer filtros"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => setShowCriteriaModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black text-white bg-white/15 hover:bg-white/25 border border-white/25 transition-all cursor-pointer shadow-2xs"
              title="Ver tabla oficial de las 7 combinaciones de KPI"
            >
              <Info className="w-3.5 h-3.5 text-pink-200" />
              <span>Criterios KPI (7 Combinaciones)</span>
            </button>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-black/30 text-white border border-white/20 shadow-2xs">
              {filteredData.length} Sociedades
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/25 text-emerald-100 border border-emerald-400/30 shadow-2xs">
              {grandTotals.partidasTotal.toLocaleString('es-MX')} partidas
            </span>
          </div>
        </div>

        {/* Filter Cards - Multi-Selection Dropdowns with Image 1 Rich Plum Cards */}
        <div className="p-4 sm:p-5 border-b border-pink-200/80 bg-gradient-to-b from-[#FFF5F8] to-[#FFF0F5]/50">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
            
            {/* Card 1: AÑO */}
            <MultiSelectFilter
              id="select-filter-pivot-year"
              title="AÑO"
              allLabel="Todos los Años"
              options={yearOptions}
              selected={selectedYears}
              onChange={setSelectedYears}
            />

            {/* Card 2: PERIODO */}
            <MultiSelectFilter
              id="select-filter-pivot-quarter"
              title="PERIODO"
              headerTitle="FILTRAR POR PERIODO"
              allLabel="Todos los periodos (acumulado)"
              showAllOptionInList={true}
              options={quarterOptions}
              selected={selectedQuarters}
              onChange={setSelectedQuarters}
            />

            {/* Card 3: SOCIEDAD */}
            <MultiSelectFilter
              id="select-filter-sociedad"
              title="SOCIEDAD"
              allLabel="Todas las Sociedades"
              options={sociedadOptions}
              selected={selectedSociedades}
              onChange={setSelectedSociedades}
              enableSearch={true}
              searchPlaceholder="Buscar sociedad..."
            />

            {/* Card 4: ANTIGÜEDAD */}
            <MultiSelectFilter
              id="select-filter-pivot-antiguedad"
              title="ANTIGÜEDAD"
              allLabel="Todas las Antigüedades"
              options={antiguedadOptions}
              selected={selectedAntiguedades}
              onChange={setSelectedAntiguedades}
            />

            {/* Card 5: CONTRALOR (Columna AE) - Desplegable e interactivo */}
            <MultiSelectFilter
              id="select-filter-pivot-contralor"
              title="CONTRALOR"
              allLabel="Todos los Contralores"
              options={contralorOptions}
              selected={selectedContralores}
              onChange={handleContraloresChange}
              enableSearch={true}
              searchPlaceholder="Buscar contralor..."
            />

          </div>

          {/* Action bar under filters */}
          <div className="mt-3 pt-3 border-t border-pink-200/60 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              {isAnyFilterActive && (
                <button
                  onClick={resetAllFilters}
                  className="text-sm font-bold text-[#BE185D] hover:text-[#9D174D] bg-pink-100/70 hover:bg-pink-100 px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer shadow-2xs"
                >
                  Limpiar filtros
                </button>
              )}
              <span className="text-xs font-medium text-slate-500">
                Mostrando <strong>{sortedData.length}</strong> de <strong>{pivotData.length}</strong> Sociedades ({grandTotals.partidasTotal.toLocaleString('es-MX')} partidas)
              </span>

              {/* Currency View Toggle */}
              <div className="inline-flex items-center gap-1 bg-white border border-pink-200 rounded-xl p-1 shadow-2xs ml-1">
                <button
                  type="button"
                  onClick={() => handleToggleCurrency(false)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    !showExactCurrency
                      ? 'bg-[#7D1054] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-pink-50'
                  }`}
                  title="Mostrar cifras abreviadas en miles de pesos (k MXN)"
                >
                  Miles (k)
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleCurrency(true)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    showExactCurrency
                      ? 'bg-[#7D1054] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-pink-50'
                  }`}
                  title="Mostrar cifras en pesos exactos (MXN) para validar 1:1 con Excel"
                >
                  Pesos Exactos
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                id="btn-copy-pivot"
                onClick={handleCopyTable}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-all shadow-2xs cursor-pointer"
                title="Copiar matriz al portapapeles"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
                <span>{copied ? '¡Copiado!' : 'Copiar'}</span>
              </button>

              <button
                id="btn-export-pivot-table"
                onClick={() => exportPivotToExcel(
                  sortedData, 
                  `INFORME_PARTIDAS_ABIERTAS_POR_SOCIEDAD${selectedQuarters.length > 0 && selectedQuarters.length < 4 ? `_${selectedQuarters.join('-')}` : ''}_${new Date().toISOString().split('T')[0]}.xlsx`,
                  bitacoraData
                )}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-white bg-[#107C41] hover:bg-[#0b5c30] rounded-xl transition-all shadow-xs cursor-pointer"
                title="Descargar esta tabla a Excel"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar Excel</span>
              </button>

              <button
                id="btn-export-pivot-pdf"
                onClick={() => exportSociedadesToPdf(
                  sortedData,
                  bitacoraData,
                  undefined,
                  showExactCurrency,
                  selectedQuarters,
                  grandTotals.kpiPromTotal
                )}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-white bg-gradient-to-r from-[#8A185B] to-[#7D1A56] hover:from-[#7D1A56] hover:to-[#661144] border border-pink-400/40 rounded-xl transition-all shadow-xs cursor-pointer"
                title="Descargar informe oficial de Sociedades en PDF para Dirección"
              >
                <FileText className="w-3.5 h-3.5 text-pink-200" />
                <span>Descargar PDF</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Pivot Table Container con Inmovilizador en T (Encabezado fijo superior + Columnas fijas a partir de Sociedad) */}
        <div className="overflow-auto relative max-h-[70vh] border-t border-pink-900/40">
          <table id="table-pa-intercos" className="w-full text-left text-sm border-separate border-spacing-0">
            
            {/* Two-level Super Header styled with Liverpool Corporate Deep Berry (#8A185B) (Sticky Top) */}
            <thead className="sticky top-0 z-40">
              {/* Level 1: Category Super Headers homologados al color de la matriz (#8A185B) */}
              <tr className="text-white font-black text-xs uppercase tracking-wider border-b border-white/15">
                <th 
                  className="sticky left-0 top-0 z-50 py-3 px-4 bg-[#8A185B] border-r-2 border-pink-400/50 text-white min-w-[200px] sm:min-w-[230px] max-w-[200px] sm:max-w-[230px] shadow-[3px_0_5px_rgba(0,0,0,0.18)] text-center"
                >
                  SOCIEDAD
                </th>

                <th 
                  className="sticky top-0 py-3 px-4 bg-[#8A185B] border-r border-white/15 text-white text-center min-w-[140px]"
                >
                  CONTRALOR
                </th>

                {/* Acreedor */}
                <th 
                  colSpan={2} 
                  className="sticky top-0 py-3 px-4 bg-[#8A185B] border-r border-white/15 text-white text-center"
                >
                  ACREEDOR
                </th>

                {/* Deudor */}
                <th 
                  colSpan={2} 
                  className="sticky top-0 py-3 px-4 bg-[#8A185B] border-r border-white/15 text-white text-center"
                >
                  DEUDOR
                </th>

                {/* Totales Consolidados */}
                <th 
                  colSpan={2} 
                  className="sticky top-0 py-3 px-4 bg-[#8A185B] text-white text-center border-r border-white/15"
                >
                  TOTALES CONSOLIDADOS
                </th>

                {/* Seguimiento / Bitácora */}
                <th 
                  className="sticky top-0 py-3 px-4 bg-[#8A185B] text-white text-center min-w-[200px]"
                >
                  SEGUIMIENTO
                </th>
              </tr>

              {/* Level 2: Specific Metric Columns */}
              <tr className="bg-[#8A185B] text-white border-b-2 border-[#661144] font-black text-xs uppercase tracking-wider select-none">
                
                {/* Sociedad (Inmovilizado / Sticky Left) */}
                <th 
                  onClick={() => handleSort('sociedad')}
                  className="sticky top-[40px] left-0 z-50 py-3.5 px-4 cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[200px] sm:min-w-[230px] max-w-[200px] sm:max-w-[230px] border-r-2 border-pink-400/50 bg-[#8A185B] shadow-[3px_0_5px_rgba(0,0,0,0.18)]"
                >
                  <div className="flex items-center justify-between">
                    <span>SOCIEDAD</span>
                    {renderSortIcon('sociedad')}
                  </div>
                </th>

                {/* Contralor (Desplazable horizontalmente, solo sticky top) */}
                <th 
                  onClick={() => handleSort('contralor')}
                  className="sticky top-[40px] py-3.5 px-4 border-r border-white/10 cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[140px] bg-[#8A185B]"
                >
                  <div className="flex items-center justify-between">
                    <span>CONTRALOR</span>
                    {renderSortIcon('contralor')}
                  </div>
                </th>

                {/* Acreedor: Partidas */}
                <th 
                  onClick={() => handleSort('partidasAcreedor')}
                  className="sticky top-[40px] py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[90px] border-r border-white/10 bg-[#8A185B]"
                >
                  <div className="flex items-center justify-end">
                    <span>PARTIDAS</span>
                    {renderSortIcon('partidasAcreedor')}
                  </div>
                </th>

                {/* Acreedor: Importe */}
                <th 
                  onClick={() => handleSort('importeAcreedor')}
                  className="sticky top-[40px] py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[140px] border-r border-white/10 bg-[#8A185B]"
                >
                  <div className="flex flex-col items-end">
                    <div className="flex items-center justify-end">
                      <span>IMPORTE</span>
                      {renderSortIcon('importeAcreedor')}
                    </div>
                    <span className="text-[10px] font-normal text-pink-200 normal-case tracking-normal">
                      {showExactCurrency ? 'cifras exactas (MXN)' : 'en miles de pesos (k)'}
                    </span>
                  </div>
                </th>

                {/* Deudor: Partidas */}
                <th 
                  onClick={() => handleSort('partidasDeudor')}
                  className="sticky top-[40px] py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[90px] border-r border-white/10 bg-[#8A185B]"
                >
                  <div className="flex items-center justify-end">
                    <span>PARTIDAS</span>
                    {renderSortIcon('partidasDeudor')}
                  </div>
                </th>

                {/* Deudor: Importe */}
                <th 
                  onClick={() => handleSort('importeDeudor')}
                  className="sticky top-[40px] py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[140px] border-r border-white/10 bg-[#8A185B]"
                >
                  <div className="flex flex-col items-end">
                    <div className="flex items-center justify-end">
                      <span>IMPORTE</span>
                      {renderSortIcon('importeDeudor')}
                    </div>
                    <span className="text-[10px] font-normal text-pink-200 normal-case tracking-normal">
                      {showExactCurrency ? 'cifras exactas (MXN)' : 'en miles de pesos (k)'}
                    </span>
                  </div>
                </th>

                {/* Total Partidas */}
                <th 
                  onClick={() => handleSort('partidasTotal')}
                  className="sticky top-[40px] py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[100px] border-r border-white/10 bg-[#8A185B]"
                >
                  <div className="flex items-center justify-end">
                    <span>TOTAL PARTIDAS</span>
                    {renderSortIcon('partidasTotal')}
                  </div>
                </th>

                {/* Consolidado: PROMEDIO KPI */}
                <th 
                  onClick={() => handleSort('kpiPromTotal')}
                  className="sticky top-[40px] py-3.5 px-4 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[140px] border-r border-white/10 bg-[#8A185B]"
                >
                  <div className="flex items-center justify-center">
                    <span title="Promedio KPI">PROMEDIO KPI</span>
                    {renderSortIcon('kpiPromTotal')}
                  </div>
                </th>

                {/* Columna: BITÁCORA - Idéntica a image_e463f6a3.png */}
                <th 
                  className="sticky top-[40px] py-3.5 px-4 text-center select-none min-w-[200px] bg-[#8A185B] text-white font-serif font-black text-xs uppercase tracking-wider"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>BITÁCORA</span>
                  </div>
                </th>

              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-slate-200 text-slate-800 font-medium">
              {sortedData.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 text-center text-slate-500">
                    <div className="max-w-md mx-auto space-y-2">
                      <p className="font-bold text-base text-slate-800">No se encontraron registros con los filtros seleccionados</p>
                      <p className="text-sm text-slate-500">Prueba ajustando el término de búsqueda o restableciendo los filtros de Sociedad y Contralor.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                sortedData.map((row, idx) => {
                  const isExpanded = expandedRows.has(row.key);

                  return (
                    <React.Fragment key={row.key}>
                      <tr 
                        id={`pivot-row-${idx}`}
                        className={`hover:bg-pink-50/70 transition-colors text-sm ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'
                        }`}
                      >
                        {/* Sociedad con botón desplegable de Antigüedad tipo Excel [+] / [-] (Inmovilizado / Sticky 1) */}
                        <td className={`sticky left-0 z-20 py-3 px-4 font-bold text-slate-900 whitespace-nowrap border-r-2 border-pink-400/50 min-w-[200px] sm:min-w-[230px] max-w-[200px] sm:max-w-[230px] shadow-[3px_0_5px_rgba(0,0,0,0.08)] ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-[#f8fafc]'
                        } group-hover:bg-pink-50`}>
                          <div className="flex items-center gap-2">
                            {row.antiguedadBreakdown && row.antiguedadBreakdown.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => toggleExpand(row.key)}
                                className="p-1 rounded hover:bg-pink-100 text-pink-700 transition-colors cursor-pointer shrink-0"
                                title={isExpanded ? 'Ocultar desglose por Antigüedad' : 'Ver desglose por Antigüedad (Average of KPI NUM)'}
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-4 h-4 text-[#D80075]" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 text-slate-400 hover:text-[#D80075]" />
                                )}
                              </button>
                            ) : (
                              <span className="w-2 h-2 rounded-full bg-[#D80075] shrink-0 ml-1"></span>
                            )}
                            <span title={row.sociedad} className="truncate text-sm font-bold text-slate-900 inline-block">
                              {row.sociedad}
                            </span>
                          </div>
                        </td>

                        {/* Contralor (Desplazable horizontalmente) */}
                        <td className="py-3 px-4 border-r border-slate-200/80 text-slate-800 whitespace-nowrap min-w-[140px] max-w-[140px]">
                          <span title={row.contralor} className="text-xs font-bold text-slate-800 truncate block">
                            {row.contralor}
                          </span>
                        </td>

                        {/* Acreedor Partidas */}
                        <td className="py-3 px-4 text-right font-mono font-black text-slate-900 border-r border-slate-200/80">
                          {formatNumber(row.partidasAcreedor)}
                        </td>

                        {/* Acreedor Importe */}
                        <td 
                          className={`py-3 px-4 text-right font-mono text-sm font-black border-r border-slate-200/80 ${row.importeAcreedor < 0 ? 'text-red-600 font-black' : 'text-slate-900'}`}
                          title={`${Math.round(row.importeAcreedor).toLocaleString('es-MX')} MXN exactos`}
                        >
                          {showExactCurrency ? formatCurrencyMatrixExact(row.importeAcreedor) : formatCurrencyMatrix(row.importeAcreedor)}
                        </td>

                        {/* Deudor Partidas */}
                        <td className="py-3 px-4 text-right font-mono font-black text-slate-900 border-r border-slate-200/80">
                          {formatNumber(row.partidasDeudor)}
                        </td>

                        {/* Deudor Importe */}
                        <td 
                          className={`py-3 px-4 text-right font-mono text-sm font-black border-r border-slate-200/80 ${row.importeDeudor < 0 ? 'text-red-600 font-black' : 'text-slate-900'}`}
                          title={`${Math.round(row.importeDeudor).toLocaleString('es-MX')} MXN exactos`}
                        >
                          {showExactCurrency ? formatCurrencyMatrixExact(row.importeDeudor) : formatCurrencyMatrix(row.importeDeudor)}
                        </td>

                        {/* Total Partidas */}
                        <td className="py-3 px-4 text-right font-mono font-black text-slate-900 border-r border-slate-200/80 bg-slate-50/50">
                          {formatNumber(row.partidasTotal)}
                        </td>

                        {/* Consolidado Promedio KPI (Columna AD) con Comentario / Memoria de Cálculo */}
                        {(() => {
                          const comm = buildSocietyKpiCommentary(row);
                          const isNearBottom = idx >= sortedData.length - 2;
                          return (
                            <td 
                              className={`py-3 px-4 text-center font-mono font-black text-base relative group/kpiCell cursor-help ${getKpiCellColor(row.kpiPromTotal)}`}
                            >
                              <div className="inline-flex items-center justify-center gap-1.5 select-none">
                                <span>{formatKpi(row.kpiPromTotal)}</span>
                                <Info className="w-3.5 h-3.5 text-slate-400 group-hover/kpiCell:text-[#8A185B] opacity-60 group-hover/kpiCell:opacity-100 transition-opacity" />
                              </div>

                              {/* Floating Tooltip Card matching image_e5e7bd70.png */}
                              <div className={`pointer-events-none group-hover/kpiCell:pointer-events-auto opacity-0 group-hover/kpiCell:opacity-100 transition-all duration-150 z-50 absolute right-2 ${isNearBottom ? 'bottom-full mb-2' : 'top-full mt-2'} w-84 text-left shadow-2xl rounded-2xl bg-white border-2 border-pink-300 p-1 drop-shadow-2xl`}>
                                <KpiCommentaryBox commentary={comm} sociedadNombre={row.sociedad} />
                              </div>
                            </td>
                          );
                        })()}

                        {/* Columna BITÁCORA */}
                        <td className="py-3 px-4 text-center border-l border-slate-200/80 bg-white">
                          {(() => {
                            const entry = bitacoraData[row.sociedad];

                            // Caso 1: No existe registro de bitácora
                            if (!entry) {
                              return (
                                <button
                                  type="button"
                                  onClick={() => openBitacoraModal(row.sociedad, row.contralor)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#8A185B] bg-pink-50 hover:bg-pink-100 border border-pink-200 hover:border-pink-300 transition-all cursor-pointer shadow-2xs"
                                  title={`Abrir bitácora y registrar justificación para ${row.sociedad}`}
                                >
                                  <FileText className="w-3.5 h-3.5 text-[#D80075]" />
                                  <span>+ Justificar</span>
                                </button>
                              );
                            }

                            // Caso 2: Se abrió / visualizó pero aún no se captura comentario
                            if (!entry.comentario) {
                              return (
                                <div
                                  onClick={() => openBitacoraModal(row.sociedad, row.contralor)}
                                  className="group/bitCard mx-auto max-w-[220px] p-2 rounded-xl bg-purple-50/70 hover:bg-purple-100/70 border border-purple-200 hover:border-purple-300 transition-all cursor-pointer text-left shadow-2xs hover:shadow-xs"
                                  title={`Visualizado el: ${entry.fechaVisualizacion || entry.fechaFormatted}. Clic para agregar comentario.`}
                                >
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded border border-purple-300 bg-purple-100 text-purple-900 inline-flex items-center gap-1">
                                      <Eye className="w-3 h-3 text-purple-700" />
                                      <span>Visualizado</span>
                                    </span>
                                    <span className="text-[10px] text-purple-700 font-mono font-bold">
                                      {entry.horaVisualizacion || entry.fechaFormatted?.split(' ')[1] || ''}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                                    <span>Sin nota aún</span>
                                    <span className="text-[#8A185B] font-bold opacity-0 group-hover/bitCard:opacity-100 transition-opacity">+ Capturar</span>
                                  </div>
                                </div>
                              );
                            }

                            // Caso 3: Ya cuenta con comentario guardado
                            return (
                              <div
                                onClick={() => openBitacoraModal(row.sociedad, row.contralor)}
                                className="group/bitCard mx-auto max-w-[220px] p-2 rounded-xl bg-slate-50 hover:bg-pink-50/50 border border-slate-200 hover:border-pink-300 transition-all cursor-pointer text-left shadow-2xs hover:shadow-xs"
                                title={`Clic para ver o editar la justificación completa.\nÚltima visualización: ${entry.fechaVisualizacion || entry.fechaFormatted}`}
                              >
                                <div className="flex items-center justify-between gap-1 mb-1">
                                  <span className={`text-[10px] font-black px-1.5 py-0.5 rounded border leading-none ${getStatusBadgeStyle(entry.estatus)}`}>
                                    {entry.estatus}
                                  </span>
                                  {entry.visualizado && (
                                    <span className="text-[9px] font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200 inline-flex items-center gap-1" title={`Visualizado a las: ${entry.horaVisualizacion || entry.fechaVisualizacion}`}>
                                      <Eye className="w-2.5 h-2.5 text-purple-600" />
                                      <span>{entry.horaVisualizacion || entry.fechaFormatted?.split(' ')[1] || 'Visto'}</span>
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-700 font-medium line-clamp-2 leading-tight">
                                  {entry.comentario}
                                </p>
                                <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1 pt-1 border-t border-slate-200/60">
                                  <span className="truncate text-slate-500 font-semibold">{entry.autor || row.contralor}</span>
                                  <span className="text-[#8A185B] font-bold opacity-0 group-hover/bitCard:opacity-100 transition-opacity">Editar</span>
                                </div>
                              </div>
                            );
                          })()}
                        </td>

                      </tr>

                      {/* Sub-filas por Antigüedad idénticas a la imagen de Excel ([-] Sociedad -> Antigüedad -> Average of KPI NUM) */}
                      {isExpanded && row.antiguedadBreakdown && row.antiguedadBreakdown.map((sub, sIdx) => (
                        <tr 
                          key={`${row.key}-ant-${sIdx}`}
                          className="bg-pink-50/40 text-xs border-b border-pink-100/60"
                        >
                          <td className="sticky left-0 z-20 py-2 px-4 pl-10 font-medium text-slate-700 border-r-2 border-pink-400/50 min-w-[200px] sm:min-w-[230px] max-w-[200px] sm:max-w-[230px] bg-[#fdf2f8] shadow-[3px_0_5px_rgba(0,0,0,0.08)]">
                            <div className="flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#D80075]/70"></span>
                              <span className="font-semibold text-slate-800">{sub.antiguedad}</span>
                            </div>
                          </td>
                          <td className="py-2 px-4 text-slate-400 text-[11px] border-r border-pink-100/60 min-w-[140px] max-w-[140px] bg-[#fdf2f8]">
                            —
                          </td>
                          <td colSpan={4} className="py-2 px-4 text-slate-500 text-[11px] border-r border-pink-100/60">
                            <span className="font-mono">{formatNumber(sub.partidas)} partidas registradas ({row.partidasTotal > 0 ? ((sub.partidas / row.partidasTotal) * 100).toFixed(0) : 0}%)</span>
                          </td>
                          <td className="py-2 px-4 text-right font-mono font-bold text-slate-800 border-r border-pink-100/60 bg-pink-50/60">
                            {formatNumber(sub.partidas)}
                          </td>
                          <td className={`py-2 px-4 text-center font-mono font-bold ${getKpiCellColor(sub.kpiProm)}`}>
                            {formatKpi(sub.kpiProm)}
                          </td>
                          <td className="py-2 px-4 text-center text-slate-400 text-xs bg-pink-50/20 border-l border-pink-100/60">
                            —
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>

            {/* Grand Total Summary Footer */}
            {sortedData.length > 0 && (
              <tfoot className="border-t-2 border-[#661144]">
                <tr className="bg-[#8A185B] text-white font-black text-sm transition-colors">
                  <td className="sticky left-0 z-20 py-4 px-4 text-sm font-black uppercase tracking-wider text-white bg-[#8A185B] min-w-[200px] sm:min-w-[230px] max-w-[200px] sm:max-w-[230px] border-r-2 border-pink-400/50 shadow-[3px_0_5px_rgba(0,0,0,0.18)]">
                    TOTAL CONSOLIDADO
                  </td>
                  <td className="py-4 px-4 text-center border-r border-pink-900/40 bg-[#8A185B] min-w-[140px] max-w-[140px]">
                    <span className="px-3 py-1 bg-white/10 text-white rounded-full text-xs font-black border border-white/20 shadow-2xs">
                      {sortedData.length} Sociedades
                    </span>
                  </td>

                  {/* Totales Acreedor */}
                  <td className="py-4 px-4 text-right text-pink-100 font-mono text-sm font-black border-r border-pink-900/40 bg-[#8A185B]">
                    {formatNumber(grandTotals.partidasAcreedor)}
                  </td>
                  <td 
                    className="py-4 px-4 text-right font-mono text-sm font-black border-r border-pink-900/40 bg-[#8A185B]"
                    title={`${Math.round(grandTotals.importeAcreedor).toLocaleString('es-MX')} MXN exactos`}
                  >
                    <span className={grandTotals.importeAcreedor < 0 ? 'text-amber-300' : 'text-white'}>
                      {showExactCurrency ? formatCurrencyMatrixExact(grandTotals.importeAcreedor) : formatCurrencyMatrix(grandTotals.importeAcreedor)}
                    </span>
                  </td>

                  {/* Totales Deudor */}
                  <td className="py-4 px-4 text-right text-pink-100 font-mono text-sm font-black border-r border-pink-900/40 bg-[#8A185B]">
                    {formatNumber(grandTotals.partidasDeudor)}
                  </td>
                  <td 
                    className="py-4 px-4 text-right font-mono text-sm font-black border-r border-pink-900/40 bg-[#8A185B]"
                    title={`${Math.round(grandTotals.importeDeudor).toLocaleString('es-MX')} MXN exactos`}
                  >
                    <span className={grandTotals.importeDeudor < 0 ? 'text-amber-300' : 'text-white'}>
                      {showExactCurrency ? formatCurrencyMatrixExact(grandTotals.importeDeudor) : formatCurrencyMatrix(grandTotals.importeDeudor)}
                    </span>
                  </td>

                  {/* Totales Consolidados (Total Partidas) */}
                  <td className="py-4 px-4 text-right text-pink-100 font-mono text-sm font-black border-r border-pink-900/40 bg-[#8A185B]">
                    {formatNumber(grandTotals.partidasTotal)}
                  </td>

                  {/* Totales KPI GLOBAL: Solo donde hay KPI va el semáforo/color global con hover */}
                  <td 
                    className={`py-3 px-4 text-center font-mono font-black text-base border-l border-pink-900/40 ${getKpiGlobalHorizontalCellColor(grandTotals.kpiPromTotal)}`}
                    title={`KPI Global (Semáforo al pasar el cursor): ${formatKpi(grandTotals.kpiPromTotal)}`}
                  >
                    <div className="flex flex-col items-center justify-center leading-tight">
                      <span className="text-base font-black">{formatKpi(grandTotals.kpiPromTotal)}</span>
                    </div>
                  </td>

                  {/* Total Bitácora */}
                  <td className="py-3 px-4 text-center border-l border-pink-900/40 bg-[#8A185B]">
                    <span className="px-2.5 py-1 bg-white/10 text-white rounded-full text-xs font-bold border border-white/20">
                      {Object.keys(bitacoraData).length} {Object.keys(bitacoraData).length === 1 ? 'justificada' : 'justificadas'}
                    </span>
                  </td>
                </tr>
              </tfoot>
            )}

          </table>
        </div>

      </div>

      {/* Modal de Criterios Oficiales de KPI (7 Combinaciones) idéntico a las imágenes de referencia */}
      {showCriteriaModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setShowCriteriaModal(false)}
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-pink-200"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Info className="w-5 h-5 text-pink-200" />
                <div>
                  <h3 className="font-serif font-black text-base uppercase tracking-wider text-white">
                    Criterios de Evaluación de KPI por Sociedad
                  </h3>
                  <p className="text-xs text-pink-200/90 font-medium">
                    Reglas oficiales de las 7 combinaciones de antigüedad de partidas
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCriteriaModal(false)}
                className="p-1 rounded-lg hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="Cerrar ventana"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body with 6 Tables identical to the user's uploaded image */}
            <div className="p-6 overflow-y-auto space-y-5 bg-[#FDF8F9]">
              
              {/* Combinación 1 */}
              <div className="bg-white rounded-xl border border-pink-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2 bg-pink-100/60 border-b border-pink-200 font-black text-xs text-[#8A185B] uppercase flex items-center justify-between">
                  <span>COMBINACION 1</span>
                  <span className="text-slate-500 font-bold normal-case">3 tipos de antigüedad presentes</span>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2 px-3 text-left">Antigüedad</th>
                      <th className="py-2 px-3 text-center">Valor (%)</th>
                      <th className="py-2 px-3 text-center">Valor del KPI</th>
                      <th className="py-2 px-3 text-right">Calificación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad 0-30 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">40%</td>
                      <td className="py-1.5 px-3 text-center font-mono">3.5</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">1.40</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad 30-60 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">40%</td>
                      <td className="py-1.5 px-3 text-center font-mono">3.0</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">1.20</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad mayor a 60 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">20%</td>
                      <td className="py-1.5 px-3 text-center font-mono">2.0</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">0.40</td>
                    </tr>
                    <tr className="bg-amber-50/80 font-black border-t-2 border-amber-200">
                      <td colSpan={3} className="py-2 px-3 text-right text-amber-900 uppercase">KPI Total:</td>
                      <td className="py-2 px-3 text-right font-mono text-sm bg-yellow-300 text-slate-950">3.00</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Combinación 2 */}
              <div className="bg-white rounded-xl border border-pink-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2 bg-pink-100/60 border-b border-pink-200 font-black text-xs text-[#8A185B] uppercase flex items-center justify-between">
                  <span>COMBINACION 2</span>
                  <span className="text-slate-500 font-bold normal-case">0-30 días y 30-60 días presentes</span>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2 px-3 text-left">Antigüedad</th>
                      <th className="py-2 px-3 text-center">Valor (%)</th>
                      <th className="py-2 px-3 text-center">Valor del KPI</th>
                      <th className="py-2 px-3 text-right">Calificación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad 0-30 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">60%</td>
                      <td className="py-1.5 px-3 text-center font-mono">3.5</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">2.10</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad 30-60 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">40%</td>
                      <td className="py-1.5 px-3 text-center font-mono">3.0</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">1.20</td>
                    </tr>
                    <tr className="bg-amber-50/80 font-black border-t-2 border-amber-200">
                      <td colSpan={3} className="py-2 px-3 text-right text-amber-900 uppercase">KPI Total:</td>
                      <td className="py-2 px-3 text-right font-mono text-sm bg-yellow-300 text-slate-950">3.30</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Combinación 3 */}
              <div className="bg-white rounded-xl border border-pink-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2 bg-pink-100/60 border-b border-pink-200 font-black text-xs text-[#8A185B] uppercase flex items-center justify-between">
                  <span>COMBINACION 3</span>
                  <span className="text-slate-500 font-bold normal-case">0-30 días y mayor a 60 días presentes</span>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2 px-3 text-left">Antigüedad</th>
                      <th className="py-2 px-3 text-center">Valor (%)</th>
                      <th className="py-2 px-3 text-center">Valor del KPI</th>
                      <th className="py-2 px-3 text-right">Calificación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad 0-30 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">70%</td>
                      <td className="py-1.5 px-3 text-center font-mono">3.5</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">2.50</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad mayor a 60 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">30%</td>
                      <td className="py-1.5 px-3 text-center font-mono">2.0</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">0.60</td>
                    </tr>
                    <tr className="bg-amber-50/80 font-black border-t-2 border-amber-200">
                      <td colSpan={3} className="py-2 px-3 text-right text-amber-900 uppercase">KPI Total:</td>
                      <td className="py-2 px-3 text-right font-mono text-sm bg-yellow-300 text-slate-950">3.10</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Combinación 4 */}
              <div className="bg-white rounded-xl border border-pink-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2 bg-pink-100/60 border-b border-pink-200 font-black text-xs text-[#8A185B] uppercase flex items-center justify-between">
                  <span>COMBINACION 4</span>
                  <span className="text-slate-500 font-bold normal-case">Solo 0-30 días presente</span>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2 px-3 text-left">Antigüedad</th>
                      <th className="py-2 px-3 text-center">Valor (%)</th>
                      <th className="py-2 px-3 text-center">Valor del KPI</th>
                      <th className="py-2 px-3 text-right">Calificación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad 0-30 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">100%</td>
                      <td className="py-1.5 px-3 text-center font-mono">3.5</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">3.50</td>
                    </tr>
                    <tr className="bg-amber-50/80 font-black border-t-2 border-amber-200">
                      <td colSpan={3} className="py-2 px-3 text-right text-amber-900 uppercase">KPI Total:</td>
                      <td className="py-2 px-3 text-right font-mono text-sm bg-yellow-300 text-slate-950">3.50</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Combinación 5 */}
              <div className="bg-white rounded-xl border border-pink-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2 bg-pink-100/60 border-b border-pink-200 font-black text-xs text-[#8A185B] uppercase flex items-center justify-between">
                  <span>COMBINACION 5</span>
                  <span className="text-slate-500 font-bold normal-case">Solo 30-60 días presente</span>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2 px-3 text-left">Antigüedad</th>
                      <th className="py-2 px-3 text-center">Valor (%)</th>
                      <th className="py-2 px-3 text-center">Valor del KPI</th>
                      <th className="py-2 px-3 text-right">Calificación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad 30-60 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">100%</td>
                      <td className="py-1.5 px-3 text-center font-mono">3.0</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">3.00</td>
                    </tr>
                    <tr className="bg-amber-50/80 font-black border-t-2 border-amber-200">
                      <td colSpan={3} className="py-2 px-3 text-right text-amber-900 uppercase">KPI Total:</td>
                      <td className="py-2 px-3 text-right font-mono text-sm bg-yellow-300 text-slate-950">3.00</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Combinación 6 */}
              <div className="bg-white rounded-xl border border-pink-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2 bg-pink-100/60 border-b border-pink-200 font-black text-xs text-[#8A185B] uppercase flex items-center justify-between">
                  <span>COMBINACION 6</span>
                  <span className="text-slate-500 font-bold normal-case">Solo mayor a 60 días presente</span>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2 px-3 text-left">Antigüedad</th>
                      <th className="py-2 px-3 text-center">Valor (%)</th>
                      <th className="py-2 px-3 text-center">Valor del KPI</th>
                      <th className="py-2 px-3 text-right">Calificación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad mayor a 60 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">100%</td>
                      <td className="py-1.5 px-3 text-center font-mono">2.0</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">2.00</td>
                    </tr>
                    <tr className="bg-amber-50/80 font-black border-t-2 border-amber-200">
                      <td colSpan={3} className="py-2 px-3 text-right text-amber-900 uppercase">KPI Total:</td>
                      <td className="py-2 px-3 text-right font-mono text-sm bg-yellow-300 text-slate-950">2.00</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Combinación 7 */}
              <div className="bg-white rounded-xl border border-pink-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2 bg-pink-100/60 border-b border-pink-200 font-black text-xs text-[#8A185B] uppercase flex items-center justify-between">
                  <span>COMBINACION 7</span>
                  <span className="text-slate-500 font-bold normal-case">Antigüedad 30-60 días y mayor a 60 días presentes</span>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                    <tr>
                      <th className="py-2 px-3 text-left">Antigüedad</th>
                      <th className="py-2 px-3 text-center">Valor</th>
                      <th className="py-2 px-3 text-center">Valor del KPI</th>
                      <th className="py-2 px-3 text-right">Calificación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad 30-60 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">60%</td>
                      <td className="py-1.5 px-3 text-center font-mono">3.0</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">1.8</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-3">Antigüedad mayor a 60 días</td>
                      <td className="py-1.5 px-3 text-center font-mono">40%</td>
                      <td className="py-1.5 px-3 text-center font-mono">2.0</td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">0.8</td>
                    </tr>
                    <tr className="bg-amber-50/80 font-black border-t-2 border-amber-200">
                      <td colSpan={3} className="py-2 px-3 text-right text-amber-900 uppercase">Kpi Total:</td>
                      <td className="py-2 px-3 text-right font-mono text-sm bg-yellow-300 text-slate-950">2.6</td>
                    </tr>
                  </tbody>
                </table>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 bg-white border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setShowCriteriaModal(false)}
                className="px-4 py-2 bg-[#8A185B] text-white rounded-xl font-bold text-xs hover:bg-[#661144] transition-colors cursor-pointer"
              >
                Cerrar Criterios
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Bitácora / Justificación de Corrección para Contralores */}
      {activeBitacoraModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setActiveBitacoraModal(null)}
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col border border-pink-200"
            onClick={e => e.stopPropagation()}
          >
            {/* Header del Modal con estilo corporativo (#8A185B) */}
            <div className="px-6 py-4 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-pink-200" />
                <div>
                  <h3 className="font-serif font-black text-base uppercase tracking-wider text-white">
                    Bitácora de Corrección
                  </h3>
                  <p className="text-xs text-pink-200/90 font-medium">
                    {activeBitacoraModal.sociedad} • {activeBitacoraModal.contralor}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveBitacoraModal(null)}
                className="p-1 rounded-lg hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="Cerrar ventana"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Formulario */}
            <div className="p-6 space-y-4">
              {/* Selector de Estatus */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-700 tracking-wider mb-2">
                  Estatus de la Corrección / Justificación:
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(['En Revisión', 'Partida Compensada'] as const).map(est => {
                    const isSelected = bitacoraForm.estatus === est;
                    return (
                      <button
                        key={est}
                        type="button"
                        onClick={() => setBitacoraForm(prev => ({ ...prev, estatus: est }))}
                        className={`px-4 py-2.5 rounded-xl text-xs font-black border transition-all cursor-pointer text-center ${
                          isSelected
                            ? 'bg-[#8A185B] text-white border-[#8A185B] shadow-xs ring-2 ring-pink-300'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-pink-50/50'
                        }`}
                      >
                        {est}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Responsable / Contralor */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-700 tracking-wider mb-1">
                  Contralor / Responsable:
                </label>
                <input
                  type="text"
                  value={bitacoraForm.autor}
                  onChange={e => setBitacoraForm(prev => ({ ...prev, autor: e.target.value }))}
                  placeholder="Nombre del contralor que emite la justificación"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8A185B] focus:border-transparent font-medium"
                />
              </div>

              {/* Textarea Comentario / Justificación */}
              <div>
                <label className="block text-xs font-black uppercase text-slate-700 tracking-wider mb-1">
                  Comentario / Justificación de la corrección:
                </label>
                <textarea
                  rows={4}
                  value={bitacoraForm.comentario}
                  onChange={e => setBitacoraForm(prev => ({ ...prev, comentario: e.target.value }))}
                  placeholder="Escribe la justificación, acuerdo contable, aclaración de auditoría o motivo de la diferencia..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8A185B] focus:border-transparent font-sans"
                />
              </div>

              {/* Registro de visualización / hora en que se abrió */}
              <div className="flex items-center gap-2 px-3.5 py-2.5 bg-purple-50/90 border border-purple-200 rounded-xl text-xs text-purple-900 font-medium shadow-2xs">
                <Eye className="w-4 h-4 text-[#8A185B] shrink-0" />
                <div className="leading-snug">
                  <span className="font-bold text-[#8A185B]">Registro de visualización:</span>{' '}
                  Esta bitácora fue visualizada el{' '}
                  <span className="font-mono font-bold text-slate-900">
                    {bitacoraData[activeBitacoraModal.sociedad]?.fechaVisualizacion || bitacoraData[activeBitacoraModal.sociedad]?.fechaFormatted}
                  </span>
                </div>
              </div>

              {/* Timestamp si ya existía comentario guardado */}
              {bitacoraData[activeBitacoraModal.sociedad]?.comentario && (
                <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>Último comentario guardado: {bitacoraData[activeBitacoraModal.sociedad].fechaFormatted}</span>
                </div>
              )}
            </div>

            {/* Footer de Acciones */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              {bitacoraData[activeBitacoraModal.sociedad] ? (
                <button
                  type="button"
                  onClick={handleDeleteBitacora}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar justificación</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveBitacoraModal(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveBitacora}
                  disabled={!bitacoraForm.comentario.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black text-white bg-[#8A185B] hover:bg-[#7D1054] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-all shadow-2xs cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar Justificación</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
