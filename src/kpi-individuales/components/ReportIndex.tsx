import React, { useState, useMemo, useEffect } from 'react';
import {
  CreditCard,
  Package,
  CalendarClock,
  Building,
  Receipt,
  FileSpreadsheet,
  ArrowLeftRight,
  Users,
  BookOpen,
  Link2,
  Layers,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  Plus,
  Settings,
  Trash2,
  X,
  Globe,
  CheckCircle2,
  FolderKanban,
  RotateCcw,
  Maximize2,
  Minimize2,
  RefreshCw,
  Monitor,
  Layout,
  AlertTriangle,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  Check,
  Table,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Filter,
  FileText,
  Copy,
} from 'lucide-react';
import { RUBROS_DETAILS } from '../data/rubrosData';
import { RubroEnProcesoView } from './RubroEnProcesoView';
import { AclaracionesView } from './AclaracionesView';
import { getKpiSemaforo } from '../utils/kpiFormatters';
import { PdfExportButton } from './PdfExportButton';

export interface RubroItem {
  id: string;
  numero: number;
  nombre: string;
  descripcion: string;
  kpi: number;
  icon?: React.ComponentType<{ className?: string }>;
  externalUrl?: string;
}

export interface OtrosKpiCompactTab {
  id: string;
  label: string;
  hojaNumero: number;
  storageKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const OTROS_KPIS_COMPACT_TABS: OtrosKpiCompactTab[] = [
  {
    id: 'rubro-imss',
    label: 'IMSS, SAR E INFONAVIT',
    hojaNumero: 1,
    storageKey: 'kpi_imss_external_url',
    icon: ShieldCheck,
  },
  {
    id: 'rubro-pagos-anticipados',
    label: 'Pagos Anticipados',
    hojaNumero: 2,
    storageKey: 'kpi_pagos_anticipados_external_url',
    icon: CalendarClock,
  },
  {
    id: 'rubro-intercompanias',
    label: 'Interempresas',
    hojaNumero: 3,
    storageKey: 'kpi_intercompanias_external_url',
    icon: ArrowLeftRight,
  },
  {
    id: 'rubro-asociados',
    label: 'Asociados',
    hojaNumero: 4,
    storageKey: 'kpi_asociados_external_url',
    icon: Users,
  },
  {
    id: 'rubro-cuentas-mayor',
    label: 'Cuentas de Mayor',
    hojaNumero: 5,
    storageKey: 'kpi_cuentas_mayor_external_url',
    icon: BookOpen,
  },
  {
    id: 'rubro-aclaraciones',
    label: 'Aclaraciones',
    hojaNumero: 6,
    storageKey: 'kpi_aclaraciones_external_url',
    icon: HelpCircle,
  },
];

// Helper para numerar automáticamente en orden cronológico (1, 2, 3...)
// cada vez que se inserte o quite un rubro en el índice
export function renumberRubrosChronologically(items: Omit<RubroItem, 'numero'>[]): RubroItem[] {
  return items.map((item, idx) => ({
    ...item,
    numero: idx + 1,
  }));
}

const PAGOS_ANTICIPADOS_EXTERNAL_URL = 'https://ais-pre-inegkwqupwyroibmrvcnql-19967028807.us-west1.run.app/';

// Definición base compactada: los 4 rubros (Pagos Anticipados, Interempresas, Asociados y Cuentas de Mayor)
// se mantienen de forma compacta como las 4 pestañas dentro del Rubro 6 (OTROS KPI'S)
const BASE_RUBROS_DEFINITION: Omit<RubroItem, 'numero'>[] = [
  {
    id: 'rubro-cartera-credito',
    nombre: 'CARTERA DE CREDITO',
    descripcion: 'Partidas en conciliación, resumen por sociedad y áreas responsables',
    kpi: 2.2,
    icon: CreditCard,
  },
  {
    id: 'rubro-inventario-cto-vtas',
    nombre: 'INVENTARIO / COSTO DE VENTAS',
    descripcion: 'Control de inventario físico vs teórico y costo de ventas',
    kpi: 1.5,
    icon: Package,
  },
  {
    id: 'rubro-proveedores',
    nombre: 'PROVEEDORES',
    descripcion: 'Conciliación de pasivos, facturas pendientes y antigüedad',
    kpi: 2.6,
    icon: Building,
  },
  {
    id: 'rubro-iva',
    nombre: 'IVA',
    descripcion: 'IVA acreditable, trasladado y conciliación fiscal mensual',
    kpi: 2.6,
    icon: Receipt,
  },
  {
    id: 'rubro-isr',
    nombre: 'ISR',
    descripcion: 'Provisiones de impuesto sobre la renta y pagos provisionales',
    kpi: 1.99,
    icon: FileSpreadsheet,
  },
  {
    id: 'rubro-imss',
    nombre: 'IMSS, SAR E INFONAVIT',
    descripcion: 'Conciliación de cuotas obrero-patronales, cédulas SUA/SIPARE y retenciones de seguridad social',
    kpi: 3.0,
    icon: ShieldCheck,
  },
  {
    id: 'rubro-pagos-anticipados',
    nombre: 'PAGOS ANTICIPADOS',
    descripcion: 'Control y amortización de pólizas de seguros, rentas de tiendas y licencias SAP',
    kpi: 3.0,
    icon: CalendarClock,
    externalUrl: PAGOS_ANTICIPADOS_EXTERNAL_URL,
  },
  {
    id: 'rubro-intercompanias',
    nombre: 'INTEREMPRESAS',
    descripcion: 'Tablero de 98,983 partidas abiertas, matriz por contralor y sociedades',
    kpi: 2.7,
    icon: ArrowLeftRight,
  },
  {
    id: 'rubro-asociados',
    nombre: 'ASOCIADOS',
    descripcion: 'Conciliación de nómina, préstamos, fondo de ahorro y retenciones IMSS/INFONAVIT',
    kpi: 3.0,
    icon: Users,
  },
  {
    id: 'rubro-cuentas-mayor',
    nombre: 'CUENTAS DE MAYOR',
    descripcion: 'Monitoreo de partidas abiertas en libros de mayor, cuentas transitorias y balance',
    kpi: 2.6,
    icon: BookOpen,
  },
  {
    id: 'rubro-ligado-cont-elect',
    nombre: 'LIGADO CONTABILIDAD ELECTRÓNICA',
    descripcion: 'Matriz de control de ligas contables electrónicas y áreas',
    kpi: 3.0,
    icon: Link2,
  },
  {
    id: 'rubro-conc-ing-mercaderias',
    nombre: 'CONCILIACIÓN DE INGRESOS MERCADERIAS PDM-BW-CO-ECC',
    descripcion: 'Diferencias entre sistemas POS comerciales y contabilidad ERP',
    kpi: 3.5,
    icon: Layers,
  },
];

export const RUBROS_KPI: RubroItem[] = renumberRubrosChronologically(BASE_RUBROS_DEFINITION);

const EXTERNAL_DASHBOARDS_CONFIG: Record<string, { storageKey: string; defaultName: string }> = {
  'rubro-imss': {
    storageKey: 'kpi_imss_external_url',
    defaultName: 'IMSS, SAR E INFONAVIT',
  },
  'rubro-pagos-anticipados': {
    storageKey: 'kpi_pagos_anticipados_external_url',
    defaultName: 'PAGOS ANTICIPADOS',
  },
  'rubro-intercompanias': {
    storageKey: 'kpi_intercompanias_external_url',
    defaultName: 'INTEREMPRESAS',
  },
  'rubro-asociados': {
    storageKey: 'kpi_asociados_external_url',
    defaultName: 'ASOCIADOS',
  },
  'rubro-cuentas-mayor': {
    storageKey: 'kpi_cuentas_mayor_external_url',
    defaultName: 'CUENTAS DE MAYOR',
  },
};

interface ReportIndexProps {
  onSelectRubro?: (id: string) => void;
  activeRubroId?: string;
  rubros?: RubroItem[];
  onChangeRubros?: (updatedRubros: RubroItem[]) => void;
  onSelectSpecialTab?: (tab: 'interempresas' | 'asociados' | 'cuentas-mayor' | 'imss' | 'aclaraciones') => void;
}

export const ReportIndex: React.FC<ReportIndexProps> = ({
  onSelectRubro,
  activeRubroId,
  rubros: controlledRubros,
  onChangeRubros,
  onSelectSpecialTab,
}) => {
  // Estado interno de rubros en caso de no ser controlado desde el padre
  const [internalRubros, setInternalRubros] = useState<RubroItem[]>(RUBROS_KPI);

  // Siempre garantizamos que los números sean secuenciales/cronológicos (1, 2, 3...)
  const currentRubros = useMemo(() => {
    const source = controlledRubros ?? internalRubros;
    return source.map((item, index) => ({
      ...item,
      numero: index + 1,
    }));
  }, [controlledRubros, internalRubros]);

  const updateRubrosList = (nextItems: Omit<RubroItem, 'numero'>[]) => {
    const renumbered = renumberRubrosChronologically(nextItems);
    setInternalRubros(renumbered);
    if (onChangeRubros) {
      onChangeRubros(renumbered);
    }
  };

  // Estado para abrir/cerrar de forma compacta las 4 pestañas dentro del rubro OTROS KPI'S en el índice
  const [isOtrosKpisOpen, setIsOtrosKpisOpen] = useState<boolean>(true);
  const [selectedCompactTabId, setSelectedCompactTabId] = useState<string>('rubro-intercompanias');

  // Estado para el visor integrado de AI Studio (abre el otro AI Studio aquí mismo)
  // Puede ser 'fullscreen' ("nota que abarca toda la pantalla") o 'docked' ("pestaña dentro de este mismo dashboard")
  const [aiStudioViewerTab, setAiStudioViewerTab] = useState<OtrosKpiCompactTab | null>(null);
  const [viewerMode, setViewerMode] = useState<'fullscreen' | 'docked'>('fullscreen');
  const [iframeReloadKey, setIframeReloadKey] = useState<number>(0);
  const [inlineUrlInput, setInlineUrlInput] = useState<string>('');
  const [viewDataFallback, setViewDataFallback] = useState<boolean>(false);
  const [nativePeriodo, setNativePeriodo] = useState<'todos' | 'Q1' | 'Q2' | 'Q3' | 'Q4'>('todos');
  const [nativeSociedad, setNativeSociedad] = useState<string>('todos');
  const [nativeContralor, setNativeContralor] = useState<string>('todos');
  const [assistantTab, setAssistantTab] = useState<'soluciones' | 'como-obtener-url' | 'pegar-datos'>('soluciones');
  const [customDataNotes, setCustomDataNotes] = useState<string>(() => {
    try {
      return localStorage.getItem('kpi_custom_interempresas_notes') || '';
    } catch {
      return '';
    }
  });
  const [notesSaveSuccess, setNotesSaveSuccess] = useState<boolean>(false);

  // Modal para insertar un rubro en el índice
  const [isInsertModalOpen, setIsInsertModalOpen] = useState<boolean>(false);
  const [newRubroName, setNewRubroName] = useState<string>('');
  const [newRubroPosition, setNewRubroPosition] = useState<string>('end');
  const [newRubroUrl, setNewRubroUrl] = useState<string>('');

  // Rubros predeterminados que fueron quitados del índice y pueden restaurarse
  const removedDefaultRubros = useMemo(() => {
    const currentIds = new Set(currentRubros.map((r) => r.id));
    return BASE_RUBROS_DEFINITION.filter((b) => !currentIds.has(b.id));
  }, [currentRubros]);

  // Quitar un rubro del índice y reenumerar automáticamente en orden cronológico
  const handleRemoveRubroFromIndex = (idToRemove: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const filtered = currentRubros.filter((r) => r.id !== idToRemove);
    updateRubrosList(filtered);
  };

  // Restaurar un rubro predeterminado en la posición seleccionada
  const handleRestoreDefaultRubro = (rubroDef: Omit<RubroItem, 'numero'>) => {
    const next = [...currentRubros];
    const insertIdx =
      newRubroPosition === 'start'
        ? 0
        : newRubroPosition === 'end'
        ? next.length
        : Math.min(next.length, Math.max(0, parseInt(newRubroPosition, 10)));
    next.splice(insertIdx, 0, rubroDef as RubroItem);
    updateRubrosList(next);
  };

  // Insertar un nuevo rubro personalizado en la posición elegida
  const handleInsertCustomRubro = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newRubroName.trim().toUpperCase();
    if (!trimmedName) return;

    const customId = `rubro-custom-${Date.now()}`;
    const trimmedUrl = newRubroUrl.trim();
    const newItem: Omit<RubroItem, 'numero'> = {
      id: customId,
      nombre: trimmedName,
      descripcion: 'Rubro personalizado en el índice',
      kpi: 3.0,
      icon: Layers,
      externalUrl: trimmedUrl || undefined,
    };

    if (trimmedUrl) {
      try {
        localStorage.setItem(`custom_url_${customId}`, trimmedUrl);
      } catch {
        // ignore
      }
      setExternalUrls((prev) => ({ ...prev, [customId]: trimmedUrl }));
    }

    const next = [...currentRubros];
    const insertIdx =
      newRubroPosition === 'start'
        ? 0
        : newRubroPosition === 'end'
        ? next.length
        : Math.min(next.length, Math.max(0, parseInt(newRubroPosition, 10)));

    next.splice(insertIdx, 0, newItem as RubroItem);
    updateRubrosList(next);
    setNewRubroName('');
    setNewRubroUrl('');
    setIsInsertModalOpen(false);
  };

  // Estado para las URLs externas de los Dashboards
  const [externalUrls, setExternalUrls] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const [id, config] of Object.entries(EXTERNAL_DASHBOARDS_CONFIG)) {
      try {
        const stored = localStorage.getItem(config.storageKey) || '';
        initial[id] = stored || (id === 'rubro-pagos-anticipados' ? PAGOS_ANTICIPADOS_EXTERNAL_URL : '');
      } catch {
        initial[id] = id === 'rubro-pagos-anticipados' ? PAGOS_ANTICIPADOS_EXTERNAL_URL : '';
      }
    }
    return initial;
  });

  const [modalItem, setModalItem] = useState<RubroItem | null>(null);
  const [tempUrlInput, setTempUrlInput] = useState<string>('');
  const [urlError, setUrlError] = useState<string>('');

  const handleOpenModal = (item: RubroItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setModalItem(item);
    setTempUrlInput(externalUrls[item.id] || item.externalUrl || '');
    setUrlError('');
  };

  const handleSaveUrl = (openAfterSave = false) => {
    if (!modalItem) return;
    const trimmed = tempUrlInput.trim();
    if (trimmed && !trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      setUrlError('Por favor ingrese una URL completa que comience con https:// o http://');
      return;
    }
    const config = EXTERNAL_DASHBOARDS_CONFIG[modalItem.id];
    const storageKey = config ? config.storageKey : `custom_url_${modalItem.id}`;
    try {
      if (trimmed) {
        localStorage.setItem(storageKey, trimmed);
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // Ignorar restricciones locales
    }
    setExternalUrls((prev) => ({ ...prev, [modalItem.id]: trimmed }));

    // Si era una de las 4 pestañas compactas de OTROS KPI'S, abrirla aquí mismo en el visor integrado
    const compactTab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === modalItem.id);
    if (compactTab && trimmed) {
      setAiStudioViewerTab(compactTab);
      setInlineUrlInput(trimmed);
      setViewDataFallback(false);
    }

    setModalItem(null);

    if (openAfterSave && trimmed && !compactTab) {
      window.open(trimmed, '_blank', 'noopener,noreferrer');
    }
  };

  const handleRemoveUrl = () => {
    if (!modalItem) return;
    const config = EXTERNAL_DASHBOARDS_CONFIG[modalItem.id];
    const storageKey = config ? config.storageKey : `custom_url_${modalItem.id}`;
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignorar restricciones locales
    }
    setExternalUrls((prev) => ({ ...prev, [modalItem.id]: '' }));
    setTempUrlInput('');
    setModalItem(null);
  };

  const handleOpenExternal = (item: RubroItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    if (item.id === 'rubro-intercompanias') {
      if (onSelectSpecialTab) onSelectSpecialTab('interempresas');
      else {
        const tab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === 'rubro-intercompanias');
        if (tab) handleClickCompactTab(tab, item.numero);
      }
      return;
    }
    if (item.id === 'rubro-asociados') {
      if (onSelectSpecialTab) onSelectSpecialTab('asociados');
      else {
        const tab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === 'rubro-asociados');
        if (tab) handleClickCompactTab(tab, item.numero);
      }
      return;
    }
    if (item.id === 'rubro-cuentas-mayor') {
      if (onSelectSpecialTab) onSelectSpecialTab('cuentas-mayor');
      else {
        const tab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === 'rubro-cuentas-mayor');
        if (tab) handleClickCompactTab(tab, item.numero);
      }
      return;
    }
    if (item.id === 'rubro-imss') {
      if (onSelectSpecialTab) onSelectSpecialTab('imss');
      else {
        const tab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === 'rubro-imss');
        if (tab) handleClickCompactTab(tab, item.numero);
      }
      return;
    }
    if (item.id === 'rubro-aclaraciones') {
      if (onSelectSpecialTab) onSelectSpecialTab('aclaraciones');
      else {
        const tab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === 'rubro-aclaraciones');
        if (tab) handleClickCompactTab(tab, item.numero);
      }
      return;
    }

    const url = externalUrls[item.id] || item.externalUrl;
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      handleOpenModal(item);
    }
  };

  // Manejo al hacer clic en una de las pestañas compactas dentro de OTROS KPI'S:
  // Abre la Hoja nativa e integrada en el dashboard
  const handleClickCompactTab = (tab: OtrosKpiCompactTab, rubroNumero: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedCompactTabId(tab.id);
    const url = externalUrls[tab.id];

    if (onSelectSpecialTab) {
      if (tab.id === 'rubro-intercompanias') {
        onSelectSpecialTab('interempresas');
        return;
      }
      if (tab.id === 'rubro-asociados') {
        onSelectSpecialTab('asociados');
        return;
      }
      if (tab.id === 'rubro-cuentas-mayor') {
        onSelectSpecialTab('cuentas-mayor');
        return;
      }
      if (tab.id === 'rubro-imss') {
        onSelectSpecialTab('imss');
        return;
      }
      if (tab.id === 'rubro-aclaraciones') {
        onSelectSpecialTab('aclaraciones');
        return;
      }
    }

    // Siempre activar modo integrado en el dashboard y tablero nativo para las 4 hojas
    setViewerMode('docked');
    setViewDataFallback(true);

    // Abrir directamente en el visor integrado dentro de este mismo dashboard
    setAiStudioViewerTab(tab);
    setInlineUrlInput(url || '');
    setIframeReloadKey((k) => k + 1);

    // Desplazar la pantalla directamente hacia el apartado de la hoja seleccionada
    const scrollToDockedPanel = () => {
      const el = document.getElementById('ai-studio-docked-panel');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.add('ring-4', 'ring-[#E10098]', 'transition-all', 'duration-300');
        setTimeout(() => {
          el.classList.remove('ring-4', 'ring-[#E10098]');
        }, 1500);
      }
    };

    // Intentos secuenciales escalonados para garantizar que el DOM esté listo
    scrollToDockedPanel();
    setTimeout(scrollToDockedPanel, 60);
    setTimeout(scrollToDockedPanel, 160);
    setTimeout(scrollToDockedPanel, 320);
  };

  const handleConfigCompactTab = (tab: OtrosKpiCompactTab, rubroNumero: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedCompactTabId(tab.id);
    handleOpenModal({
      id: tab.id,
      numero: rubroNumero,
      nombre: tab.label.toUpperCase(),
      descripcion: '',
      kpi: 3.0,
    });
  };

  const handleSaveInlineUrl = () => {
    if (!aiStudioViewerTab) return;
    let trimmed = inlineUrlInput.trim();
    if (!trimmed) return;

    // Si el usuario copió un texto que contiene una URL .run.app, extraerla automáticamente
    const runMatch = trimmed.match(/https?:\/\/[^\s"']+\.run\.app[^\s"']*/);
    if (runMatch) {
      trimmed = runMatch[0];
      setInlineUrlInput(trimmed);
    }

    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      alert('Por favor ingrese una URL completa válida que empiece con https:// o http://');
      return;
    }
    const storageKey = aiStudioViewerTab.storageKey;
    try {
      localStorage.setItem(storageKey, trimmed);
    } catch {
      // ignore
    }
    setExternalUrls((prev) => ({ ...prev, [aiStudioViewerTab.id]: trimmed }));
    setViewDataFallback(false);
    setIframeReloadKey((k) => k + 1);
  };

  // Tecla Escape para cerrar el visor a pantalla completa
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && aiStudioViewerTab) {
        setAiStudioViewerTab(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [aiStudioViewerTab]);

  // Bloqueo de scroll cuando el visor está a pantalla completa
  useEffect(() => {
    if (aiStudioViewerTab && viewerMode === 'fullscreen') {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [aiStudioViewerTab, viewerMode]);

  const handleClickRubro = (item: RubroItem) => {
    // Si es una de las 4 pestañas especiales, abrirla directamente
    if (item.id === 'rubro-intercompanias') {
      if (onSelectSpecialTab) onSelectSpecialTab('interempresas');
      else {
        const tab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === 'rubro-intercompanias');
        if (tab) handleClickCompactTab(tab, item.numero);
      }
      return;
    }
    if (item.id === 'rubro-asociados') {
      if (onSelectSpecialTab) onSelectSpecialTab('asociados');
      else {
        const tab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === 'rubro-asociados');
        if (tab) handleClickCompactTab(tab, item.numero);
      }
      return;
    }
    if (item.id === 'rubro-cuentas-mayor') {
      if (onSelectSpecialTab) onSelectSpecialTab('cuentas-mayor');
      else {
        const tab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === 'rubro-cuentas-mayor');
        if (tab) handleClickCompactTab(tab, item.numero);
      }
      return;
    }
    if (item.id === 'rubro-imss') {
      if (onSelectSpecialTab) onSelectSpecialTab('imss');
      else {
        const tab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === 'rubro-imss');
        if (tab) handleClickCompactTab(tab, item.numero);
      }
      return;
    }
    if (item.id === 'rubro-aclaraciones') {
      if (onSelectSpecialTab) onSelectSpecialTab('aclaraciones');
      else {
        const tab = OTROS_KPIS_COMPACT_TABS.find((t) => t.id === 'rubro-aclaraciones');
        if (tab) handleClickCompactTab(tab, item.numero);
      }
      return;
    }

    // Si es OTROS KPI'S, se abre/cierra de forma compacta mostrando sus 4 pestañas dentro del propio rubro en el índice
    if (item.id === 'rubro-otros-kpis') {
      setIsOtrosKpisOpen((prev) => !prev);
      return;
    }

    const isExternal = Boolean(EXTERNAL_DASHBOARDS_CONFIG[item.id] || item.externalUrl);
    if (isExternal) {
      const url = externalUrls[item.id] || item.externalUrl;
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        handleOpenModal(item);
      }
      return;
    }

    if (onSelectRubro) {
      onSelectRubro(item.id);
    } else {
      const targetElement = document.getElementById(item.id);
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
        targetElement.classList.add(
          'ring-4',
          'ring-[#8A185B]/40',
          'transition-all',
          'duration-500'
        );
        setTimeout(() => {
          targetElement.classList.remove('ring-4', 'ring-[#8A185B]/40');
        }, 2000);
      }
    }
  };

  const midpoint = Math.ceil(currentRubros.length / 2);
  const column1 = currentRubros.slice(0, midpoint);
  const column2 = currentRubros.slice(midpoint);

  const renderRubroCard = (item: RubroItem) => {
    const isActive = activeRubroId === item.id;
    const isOtrosKpis = item.id === 'rubro-otros-kpis';
    const isExternal = Boolean(EXTERNAL_DASHBOARDS_CONFIG[item.id] || item.externalUrl);
    const currentUrl = externalUrls[item.id] || item.externalUrl || '';

    // Botón especial en el ÍNDICE para OTROS KPI'S con sus 4 pestañas compactas integradas dentro del rubro
    if (isOtrosKpis) {
      return (
        <div
          key={item.id}
          id={`btn-indice-rubro-${item.numero}`}
          className={`rounded-xl border-y border-r border-l-4 border-l-[#E86C1D] transition-all duration-200 shadow-sm bg-[#8A185B] text-white border-y-[#7D1A56]/70 border-r-[#7D1A56]/70 overflow-hidden ${
            isOtrosKpisOpen || isActive ? 'ring-3 ring-[#E86C1D] shadow-md bg-[#7D1A56]' : 'hover:bg-[#7D1A56]'
          }`}
        >
          {/* Cabecera principal del Rubro OTROS KPI'S */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleClickRubro(item)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleClickRubro(item);
              }
            }}
            className="p-3.5 sm:p-4 cursor-pointer flex items-center justify-between gap-3 sm:gap-4"
            title="Seleccionar para mostrar/ocultar las pestañas de OTROS KPI'S"
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              {/* Número cronológico automático */}
              <div className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-[19px] sm:text-[21px] shrink-0 shadow-xs bg-white text-[#8A185B] border border-white/40 transition-colors">
                {item.numero}
              </div>

              <div className="min-w-0 flex-1">
                <span className="block font-black text-[19px] sm:text-[21px] md:text-[22px] tracking-wide uppercase leading-snug text-white">
                  {item.nombre}
                </span>
              </div>
            </div>

            <div
              className="flex items-center gap-1.5 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setIsOtrosKpisOpen((prev) => !prev)}
                className="w-8 h-8 rounded-full flex items-center justify-center transition-all bg-white/20 hover:bg-white text-white hover:text-[#8A185B] cursor-pointer"
                title={isOtrosKpisOpen ? 'Ocultar pestañas' : 'Abrir pestañas'}
              >
                <ChevronDown
                  className={`w-5 h-5 transition-transform duration-200 ${
                    isOtrosKpisOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={(e) => handleRemoveRubroFromIndex(item.id, e)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-rose-600/80 transition-colors cursor-pointer"
                title={`Quitar "${item.nombre}" del índice (los números se actualizarán automáticamente)`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Pestañas compactas integradas dentro del Rubro OTROS KPI'S: al hacer clic abren el visor aquí mismo */}
          {isOtrosKpisOpen && (
            <div className="px-3.5 pb-3.5 pt-2 border-t border-white/20 bg-[#661144] animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {OTROS_KPIS_COMPACT_TABS.map((tab, idx) => {
                  const IconComp = tab.icon;
                  const isTabSelected = selectedCompactTabId === tab.id;
                  const tabUrl = externalUrls[tab.id] || '';

                  return (
                    <div
                      key={tab.id}
                      role="button"
                      tabIndex={0}
                      onClick={(e) => handleClickCompactTab(tab, item.numero, e)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleClickCompactTab(tab, item.numero);
                        }
                      }}
                      className={`group/tab flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-black transition-all cursor-pointer border ${
                        isTabSelected
                          ? 'bg-white text-[#8A185B] border-[#E86C1D] shadow-xs border-b-2 border-b-[#E86C1D]'
                          : 'bg-[#8A185B] hover:bg-white text-white hover:text-[#8A185B] border-white/25 hover:border-[#E86C1D]'
                      }`}
                      title={
                        tabUrl
                          ? `Abrir AI Studio de ${tab.label} aquí mismo en el dashboard`
                          : `Configurar liga para ${tab.label}`
                      }
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-black shrink-0 ${
                            isTabSelected
                              ? 'bg-[#8A185B] text-white'
                              : 'bg-white/20 text-white group-hover/tab:bg-[#8A185B] group-hover/tab:text-white'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <IconComp className="w-3.5 h-3.5 shrink-0 opacity-90" />
                        <span className="truncate">{idx + 1}. {tab.label}</span>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Botón para abrir la Hoja nativa integrada aquí mismo */}
                        <button
                          type="button"
                          onClick={(e) => handleClickCompactTab(tab, item.numero, e)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                            isTabSelected
                              ? 'bg-orange-50 text-[#E86C1D] border border-[#E86C1D]/40 hover:bg-[#8A185B] hover:text-white'
                              : 'bg-white/15 text-white hover:bg-orange-50 hover:text-[#8A185B]'
                          }`}
                          title={`Abrir Hoja ${idx + 1}: ${tab.label}`}
                        >
                          <Monitor className="w-3 h-3" />
                          <span>Hoja {idx + 1}</span>
                        </button>

                        {/* Botón para modificar la liga del AI Studio */}
                        <button
                          type="button"
                          onClick={(e) => handleConfigCompactTab(tab, item.numero, e)}
                          className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                            isTabSelected
                              ? 'text-[#8A185B]/70 hover:text-[#8A185B] hover:bg-pink-100'
                              : 'text-white/70 hover:text-white group-hover/tab:text-[#8A185B]'
                          }`}
                          title={`Modificar liga de ${tab.label}`}
                        >
                          <Settings className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );
    }

    // Rótulo para rubros configurados con dashboard externo
    if (isExternal) {
      if (currentUrl) {
        return (
          <div
            key={item.id}
            id={`btn-indice-rubro-${item.numero}`}
            className={`group text-left p-4 sm:p-4.5 rounded-xl border-y border-r border-l-4 border-l-[#E86C1D] transition-all duration-200 flex items-center justify-between gap-3 sm:gap-4 shadow-sm relative overflow-hidden bg-[#8A185B] hover:bg-[#7D1A56] text-white border-y-[#7D1A56]/70 border-r-[#7D1A56]/70 hover:shadow-md ${
              isActive ? 'ring-4 ring-[#E86C1D] shadow-lg bg-[#7D1A56]' : ''
            }`}
          >
            <a
              href={currentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer"
              title={`Abrir dashboard externo de ${item.nombre} en otra ventana`}
            >
              <div className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-[19px] sm:text-[21px] shrink-0 shadow-xs bg-white text-[#8A185B] border border-white/40 group-hover:bg-amber-50 group-hover:text-[#8A185B] transition-colors">
                {item.numero}
              </div>

              <div className="min-w-0 flex-1">
                <span className="block font-black text-[19px] sm:text-[21px] md:text-[22px] tracking-wide uppercase leading-snug text-white">
                  {item.nombre}
                </span>
              </div>
            </a>

            <div
              className="flex items-center gap-1.5 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-col items-center justify-center gap-1">
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  id={`btn-flecha-${item.id}`}
                  className="w-8 h-8 rounded-full flex items-center justify-center transition-transform group-hover:translate-x-1 bg-white/20 hover:bg-white text-white hover:text-[#8A185B] cursor-pointer shadow-2xs"
                  title={`Ir al Dashboard de ${item.nombre}`}
                >
                  <ExternalLink className="w-4 h-4" />
                </a>

                <button
                  type="button"
                  onClick={(e) => handleOpenModal(item, e)}
                  id={`btn-engrane-${item.id}`}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/20 active:scale-90 transition-all cursor-pointer"
                  title={`Modificar liga del Dashboard de ${item.nombre}`}
                >
                  <Settings className="w-3.5 h-3.5 hover:rotate-90 transition-transform duration-300" />
                </button>
              </div>

              <button
                type="button"
                onClick={(e) => handleRemoveRubroFromIndex(item.id, e)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-rose-600/80 transition-colors cursor-pointer"
                title={`Quitar "${item.nombre}" del índice (los números se actualizarán automáticamente)`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      }

      return (
        <div
          key={item.id}
          role="button"
          tabIndex={0}
          onClick={() => handleClickRubro(item)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleClickRubro(item);
            }
          }}
          id={`btn-indice-rubro-${item.numero}`}
          className={`group text-left p-4 sm:p-4.5 rounded-xl border-y border-r border-l-4 border-l-[#E86C1D] transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 sm:gap-4 shadow-sm relative overflow-hidden bg-[#8A185B] hover:bg-[#7D1A56] text-white border-y-[#7D1A56]/70 border-r-[#7D1A56]/70 hover:shadow-md ${
            isActive ? 'ring-4 ring-[#E86C1D] shadow-lg bg-[#7D1A56]' : ''
          }`}
          title={`Configurar enlace para ${item.nombre}`}
        >
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-[19px] sm:text-[21px] shrink-0 shadow-xs bg-white text-[#8A185B] border border-white/40 group-hover:bg-amber-50 group-hover:text-[#8A185B] transition-colors">
              {item.numero}
            </div>

            <div className="min-w-0 flex-1">
              <span className="block font-black text-[19px] sm:text-[21px] md:text-[22px] tracking-wide uppercase leading-snug text-white">
                {item.nombre}
              </span>
            </div>
          </div>

          <div
            className="flex items-center gap-1.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center justify-center gap-1">
              <button
                type="button"
                onClick={(e) => handleOpenExternal(item, e)}
                id={`btn-flecha-${item.id}`}
                className="w-8 h-8 rounded-full flex items-center justify-center transition-transform group-hover:translate-x-1 bg-white/20 hover:bg-white text-white hover:text-[#8A185B] cursor-pointer shadow-2xs"
                title={`Configurar liga del dashboard de ${item.nombre}`}
              >
                <ExternalLink className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={(e) => handleOpenModal(item, e)}
                id={`btn-engrane-${item.id}`}
                className="w-6 h-6 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/20 active:scale-90 transition-all cursor-pointer"
                title={`Modificar liga del Dashboard de ${item.nombre}`}
              >
                <Settings className="w-3.5 h-3.5 hover:rotate-90 transition-transform duration-300" />
              </button>
            </div>

            <button
              type="button"
              onClick={(e) => handleRemoveRubroFromIndex(item.id, e)}
              className="w-7 h-7 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-rose-600/80 transition-colors cursor-pointer"
              title={`Quitar "${item.nombre}" del índice (los números se actualizarán automáticamente)`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      );
    }

    // Demás rubros normales
    return (
      <div
        key={item.id}
        role="button"
        tabIndex={0}
        onClick={() => handleClickRubro(item)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClickRubro(item);
          }
        }}
        id={`btn-indice-rubro-${item.numero}`}
        className={`group text-left p-3.5 sm:p-4 rounded-xl border-y border-r border-l-4 border-l-[#E86C1D] transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 sm:gap-4 shadow-sm bg-[#8A185B] hover:bg-[#7D1A56] text-white border-y-[#7D1A56]/70 border-r-[#7D1A56]/70 hover:shadow-md active:scale-[0.99] ${
          isActive ? 'ring-4 ring-[#E86C1D] shadow-lg bg-[#7D1A56]' : ''
        }`}
        title={`Ir al informe de ${item.nombre}`}
      >
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          {/* Número badge cronológico */}
          <div className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-[19px] sm:text-[21px] shrink-0 shadow-xs bg-white text-[#8A185B] border border-white/40 group-hover:bg-amber-50 group-hover:text-[#8A185B] transition-colors">
            {item.numero}
          </div>

          {/* Nombre del rubro */}
          <div className="min-w-0 flex-1">
            <span className="block font-black text-[19px] sm:text-[21px] md:text-[22px] tracking-wide uppercase leading-snug text-white">
              {item.nombre}
            </span>
          </div>
        </div>

        {/* Flecha indicadora de navegación + botón para quitar del índice */}
        <div
          className="flex items-center gap-1.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => handleClickRubro(item)}
            className="w-8 h-8 rounded-full flex items-center justify-center transition-transform group-hover:translate-x-1 shrink-0 bg-white/20 text-white group-hover:bg-white group-hover:text-[#8A185B] cursor-pointer"
            title={`Ir a ${item.nombre}`}
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={(e) => handleRemoveRubroFromIndex(item.id, e)}
            className="w-7 h-7 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-rose-600/80 transition-colors cursor-pointer"
            title={`Quitar "${item.nombre}" del índice (los números se actualizarán automáticamente)`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const currentViewerUrl = aiStudioViewerTab ? externalUrls[aiStudioViewerTab.id] || '' : '';
  const isGoogleAiStudioEditorUrl = Boolean(
    currentViewerUrl && currentViewerUrl.toLowerCase().includes('aistudio.google.com')
  );

  // Operaciones recíprocas entre filiales del Grupo Liverpool para la matriz de Interempresas
  const INTEREMPRESAS_OPERACIONES = [
    {
      origen: 'El Puerto de Liverpool S.A.B. de C.V.',
      destino: 'Operadora Liverpool S.A. de C.V.',
      concepto: 'Reembolso nómina, servicios administrativos compartidos y regalías',
      cxc: '$ 34,250,000',
      cxp: '$ 34,250,000',
      diferencia: '$ 0',
      partidas: 14,
      estatus: 'Conciliado',
      responsable: 'Elena Ortiz Álvarez',
    },
    {
      origen: 'El Puerto de Liverpool S.A.B. de C.V.',
      destino: 'Distribuidora Liverpool S.A. de C.V.',
      concepto: 'Servicios de logística, almacenamiento CEDIS y fletes centralizados',
      cxc: '$ 17,850,000',
      cxp: '$ 17,850,000',
      diferencia: '$ 0',
      partidas: 20,
      estatus: 'Conciliado',
      responsable: 'Elena Ortiz Álvarez',
    },
    {
      origen: 'El Puerto de Liverpool S.A.B. de C.V.',
      destino: 'Suburbia S. de R.L. de C.V.',
      concepto: 'Compras corporativas conjuntas, licencias SAP corporativas y marcas',
      cxc: '$ 18,400,000',
      cxp: '$ 18,320,000',
      diferencia: '$ 80,000',
      partidas: 19,
      estatus: 'En Aclaración',
      responsable: 'Armando Hernández Peña',
    },
    {
      origen: 'Operadora Liverpool S.A. de C.V.',
      destino: 'Suburbia S. de R.L. de C.V.',
      concepto: 'Compartición de pisos de venta y comisiones de tarjetas departamentales',
      cxc: '$ 12,600,000',
      cxp: '$ 12,600,000',
      diferencia: '$ 0',
      partidas: 12,
      estatus: 'Conciliado',
      responsable: 'Elena Ortiz Álvarez',
    },
    {
      origen: 'Distribuidora Liverpool S.A. de C.V.',
      destino: 'Suburbia S. de R.L. de C.V.',
      concepto: 'Transferencia entre bodegas y distribución última milla',
      cxc: '$ 17,200,000',
      cxp: '$ 17,200,000',
      diferencia: '$ 0',
      partidas: 14,
      estatus: 'Conciliado',
      responsable: 'Elena Ortiz Álvarez',
    },
  ];

  // Renderizador unificado del cuerpo del visor (soporta Iframe directo, Asistente de URL .run.app, o Tablero Nativo Integrado)
  const renderViewerBodyContent = (isFullScreen: boolean) => {
    if (!aiStudioViewerTab) return null;

    // =========================================================================
    // OPCIÓN 1: TABLERO NATIVO INTEGRADO (NO REQUIERE ENLACE .RUN.APP)
    // Permite al usuario consultar y analizar toda la información aquí mismo
    // =========================================================================
    if (viewDataFallback) {
      // HOJA 1: PAGOS ANTICIPADOS
      if (aiStudioViewerTab.id === 'rubro-pagos-anticipados') {
        return (
          <div className="flex-1 w-full bg-[#FDF8F9] p-4 sm:p-6 md:p-8 overflow-y-auto">
            <RubroEnProcesoView
              numero={6}
              titulo="KPI PAGOS ANTICIPADOS"
              subtitulo="Control y amortización de pólizas de seguro, rentas y licencias"
              areaResponsable="Finanzas y Tesorería"
              contralorResponsable="Sergio Alfredo Meza Meza"
              onVolver={() => setAiStudioViewerTab(null)}
            />
          </div>
        );
      }

      // HOJA 2: INTEREMPRESAS
      if (aiStudioViewerTab.id === 'rubro-intercompanias') {
        return (
          <div className="flex-1 w-full bg-[#FDF8F9] p-4 sm:p-6 md:p-8 overflow-y-auto">
            <RubroEnProcesoView
              numero={7}
              titulo="KPI INTEREMPRESAS"
              subtitulo="Informe de partidas abiertas por sociedad y contralor"
              areaResponsable="Consolidación Financiera"
              contralorResponsable="Elena Ortiz Álvarez"
              onVolver={() => setAiStudioViewerTab(null)}
            />
          </div>
        );
      }

      // HOJA 3: ASOCIADOS
      if (aiStudioViewerTab.id === 'rubro-asociados') {
        return (
          <div className="flex-1 w-full bg-[#FDF8F9] p-4 sm:p-6 md:p-8 overflow-y-auto">
            <RubroEnProcesoView
              numero={8}
              titulo="KPI ASOCIADOS"
              subtitulo="Conciliación de nómina, préstamos, fondo de ahorro y retenciones"
              areaResponsable="Recursos Humanos y Nóminas"
              contralorResponsable="Gustavo Espinoza Sánchez"
              onVolver={() => setAiStudioViewerTab(null)}
            />
          </div>
        );
      }

      // HOJA 4: CUENTAS DE MAYOR
      if (aiStudioViewerTab.id === 'rubro-cuentas-mayor') {
        return (
          <div className="flex-1 w-full bg-[#FDF8F9] p-4 sm:p-6 md:p-8 overflow-y-auto">
            <RubroEnProcesoView
              numero={9}
              titulo="KPI CUENTAS DE MAYOR"
              subtitulo="Monitoreo de partidas abiertas y cuentas de balance"
              areaResponsable="Contabilidad General"
              contralorResponsable="Armando Hernández Peña"
              onVolver={() => setAiStudioViewerTab(null)}
            />
          </div>
        );
      }

      // HOJA 1: IMSS, SAR E INFONAVIT
      if (aiStudioViewerTab.id === 'rubro-imss') {
        return (
          <div className="flex-1 w-full bg-[#FDF8F9] p-4 sm:p-6 md:p-8 overflow-y-auto">
            <RubroEnProcesoView
              numero={6}
              titulo="KPI IMSS, SAR E INFONAVIT"
              subtitulo="Conciliación de cuotas obrero-patronales, cédulas SUA/SIPARE y retenciones de seguridad social"
              areaResponsable="Recursos Humanos y Nóminas"
              contralorResponsable="Gustavo Espinoza Sánchez"
              onVolver={() => setAiStudioViewerTab(null)}
            />
          </div>
        );
      }

      // HOJA 6: ACLARACIONES
      if (aiStudioViewerTab.id === 'rubro-aclaraciones') {
        return (
          <div className="flex-1 w-full bg-[#FDF8F9] p-4 sm:p-6 md:p-8 overflow-y-auto">
            <AclaracionesView
              onVolver={() => setAiStudioViewerTab(null)}
            />
          </div>
        );
      }

      const detail = RUBROS_DETAILS[aiStudioViewerTab.id];
      const isInterempresas = aiStudioViewerTab.id === 'rubro-intercompanias';

      // Filtrar sociedades según selecciones
      const sociedadesFiltradas = (detail?.sociedadesData || []).filter((row) => {
        if (nativeSociedad !== 'todos' && row.sociedad !== nativeSociedad) return false;
        if (nativeContralor !== 'todos' && row.contralor !== nativeContralor) return false;
        return true;
      });

      return (
        <div className="flex-1 w-full bg-slate-50 p-4 sm:p-6 md:p-8 overflow-y-auto text-slate-800">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Banner Superior con Identidad y Controles */}
            <div className="bg-white p-5 rounded-2xl border-2 border-[#8A185B]/20 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Tablero Nativo Activo (Sin Enlace Externo)
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="text-xs font-bold text-[#8A185B]">
                    {aiStudioViewerTab.label}
                  </span>
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 uppercase tracking-tight">
                  {aiStudioViewerTab.label} — Grupo Liverpool
                </h3>
                <p className="text-xs sm:text-sm text-slate-600">
                  {detail?.subtitulo || 'Monitoreo de conciliación y operaciones recíprocas entre filiales'}
                </p>
              </div>

              {/* Acciones para alternar o configurar enlace */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewDataFallback(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#8A185B] hover:bg-[#7D1A56] text-white shadow-xs transition-all cursor-pointer"
                  title="Configurar o ver visor con enlace .run.app"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Configurar enlace .run.app</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAssistantTab('como-obtener-url');
                    setViewDataFallback(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-pink-50 hover:bg-pink-100 text-[#8A185B] border border-[#8A185B]/30 transition-all cursor-pointer"
                  title="Aprender a obtener el enlace .run.app"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>¿Cómo obtener mi .run.app?</span>
                </button>
              </div>
            </div>

            {/* Filtros Interactivos (Trimestre, Sociedad, Contralor) */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-black text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5 text-[#8A185B]" />
                  <span>Filtros:</span>
                </span>

                {/* Filtro Periodo */}
                <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
                  {([
                    { id: 'todos', label: 'Periodo: Todos', disabled: false },
                    { id: 'Q1', label: 'Q1', disabled: false },
                    { id: 'Q2', label: 'Q2', disabled: false },
                    { id: 'Q3', label: 'Q3', disabled: true },
                    { id: 'Q4', label: 'Q4', disabled: true },
                  ] as const).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.disabled}
                      onClick={() => !item.disabled && setNativePeriodo(item.id as any)}
                      className={`px-2.5 py-1 rounded-md font-bold transition-all ${
                        item.disabled
                          ? 'opacity-40 cursor-not-allowed text-slate-400'
                          : nativePeriodo === item.id
                          ? 'bg-[#8A185B] text-white shadow-xs cursor-pointer'
                          : 'text-slate-600 hover:text-slate-900 cursor-pointer'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Filtro Sociedad */}
                <select
                  value={nativeSociedad}
                  onChange={(e) => setNativeSociedad(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold focus:border-[#8A185B] focus:outline-hidden"
                >
                  <option value="todos">Sociedades: Todas</option>
                  {(detail?.sociedadesData || []).map((s) => (
                    <option key={s.sociedad} value={s.sociedad}>
                      {s.sociedad}
                    </option>
                  ))}
                </select>

                {/* Filtro Contralor */}
                <select
                  value={nativeContralor}
                  onChange={(e) => setNativeContralor(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold focus:border-[#8A185B] focus:outline-hidden"
                >
                  <option value="todos">Contralores: Todos</option>
                  {Array.from(new Set((detail?.sociedadesData || []).map((s) => s.contralor))).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {(nativePeriodo !== 'todos' || nativeSociedad !== 'todos' || nativeContralor !== 'todos') && (
                <button
                  type="button"
                  onClick={() => {
                    setNativePeriodo('todos');
                    setNativeSociedad('todos');
                    setNativeContralor('todos');
                  }}
                  className="text-xs text-[#8A185B] font-bold hover:underline cursor-pointer"
                >
                  Limpiar filtros
                </button>
              )}
            </div>

            {/* Tarjetas Resumen de KPI */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white p-4 rounded-xl border border-pink-200 shadow-xs relative overflow-hidden">
                <div className="absolute top-0 right-0 w-16 h-16 bg-pink-100/50 rounded-bl-full pointer-events-none" />
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  KPI Global
                </span>
                <p className="text-3xl font-black text-[#8A185B] mt-1">
                  {detail?.kpiGlobal?.toFixed(1) ?? '2.7'}
                </p>
                <div className="flex items-center gap-1.5 mt-1 text-[11px]">
                  <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                    Meta: 3.0
                  </span>
                  <span className="text-slate-500">• {detail?.estatus || 'En Proceso'}</span>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Periodo Q1
                </span>
                <p className="text-3xl font-black text-slate-800 mt-1">
                  {detail?.q1?.toFixed(1) ?? '2.4'}
                </p>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Período Inicial 2026
                </span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Periodo Q2
                </span>
                <p className="text-3xl font-black text-slate-800 mt-1">
                  {detail?.q2?.toFixed(1) ?? '2.6'}
                </p>
                <span className="text-[11px] text-emerald-600 font-bold mt-1 block">
                  ▲ Avance de +0.2 pts
                </span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Responsable
                </span>
                <p className="text-sm font-black text-slate-900 mt-1 truncate" title={detail?.contralorResponsable}>
                  {detail?.contralorResponsable || 'Elena Ortiz Álvarez'}
                </p>
                <span className="text-[11px] text-slate-500 mt-1 block truncate">
                  {detail?.areaResponsable || 'Consolidación Financiera'}
                </span>
              </div>
            </div>

            {/* =============================================================== */}
            {/* SECCIÓN ESPECÍFICA: MATRIZ DE SALDOS INTEREMPRESAS              */}
            {/* =============================================================== */}
            {isInterempresas && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="bg-[#8A185B] text-white p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm sm:text-base font-black uppercase tracking-wide flex items-center gap-2">
                      <ArrowLeftRight className="w-4 h-4 text-pink-200" />
                      <span>Matriz de Operaciones Recíprocas entre Filiales</span>
                    </h4>
                    <p className="text-xs text-pink-100 mt-0.5">
                      Saldos por cobrar vs por pagar entre compañías del Grupo Liverpool y partidas en aclaración
                    </p>
                  </div>
                  <span className="text-xs font-bold bg-white/20 px-2.5 py-1 rounded-lg">
                    Total Operaciones: $ 100,300,000
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-black uppercase text-[11px] border-b border-slate-200">
                        <th className="py-2.5 px-3">Empresa Origen</th>
                        <th className="py-2.5 px-3">Empresa Destino</th>
                        <th className="py-2.5 px-3">Concepto Recíproco</th>
                        <th className="py-2.5 px-3 text-right">Saldo CxC</th>
                        <th className="py-2.5 px-3 text-right">Saldo CxP</th>
                        <th className="py-2.5 px-3 text-right">Diferencia</th>
                        <th className="py-2.5 px-3 text-center">Partidas</th>
                        <th className="py-2.5 px-3 text-center">Estatus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {INTEREMPRESAS_OPERACIONES.map((op, idx) => (
                        <tr key={idx} className="hover:bg-pink-50/40 transition-colors">
                          <td className="py-2.5 px-3 font-bold text-slate-900">{op.origen}</td>
                          <td className="py-2.5 px-3 text-slate-800 font-semibold">{op.destino}</td>
                          <td className="py-2.5 px-3 text-slate-600 text-xs">{op.concepto}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">{op.cxc}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">{op.cxp}</td>
                          <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                            op.diferencia === '$ 0' ? 'text-emerald-600' : 'text-amber-600'
                          }`}>
                            {op.diferencia}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono">{op.partidas}</td>
                          <td className="py-2.5 px-3 text-center">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              op.estatus === 'Conciliado'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-100 text-amber-800 border border-amber-200'
                            }`}>
                              {op.estatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tabla Detallada por Sociedad */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-black text-slate-900 uppercase">
                    Desglose por Razón Social ({sociedadesFiltradas.length})
                  </h4>
                  <p className="text-xs text-slate-500">
                    Evaluación de partidas conciliadas y promedio transaccional
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#8A185B] text-white font-black uppercase text-xs">
                      <th className="py-2.5 px-3.5">Sociedad</th>
                      <th className="py-2.5 px-3">Contralor</th>
                      <th className="py-2.5 px-3 text-center">Partidas</th>
                      <th className="py-2.5 px-3 text-right">Monto Promedio</th>
                      <th className="py-2.5 px-3 text-center">Q1</th>
                      <th className="py-2.5 px-3 text-center">Q2</th>
                      <th className="py-2.5 px-3 text-center bg-[#7D1A56]">KPI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {sociedadesFiltradas.map((row, idx) => (
                      <tr key={idx} className="hover:bg-pink-50/40">
                        <td className="py-2.5 px-3.5 font-bold text-slate-900">{row.sociedad}</td>
                        <td className="py-2.5 px-3 text-slate-700">{row.contralor}</td>
                        <td className="py-2.5 px-3 text-center font-mono font-semibold">{row.partidasConciliadas}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold">{row.montoPromedio}</td>
                        <td className="py-2.5 px-3 text-center">{row.q1.toFixed(1)}</td>
                        <td className="py-2.5 px-3 text-center">{row.q2.toFixed(1)}</td>
                        <td
                          className={`py-2.5 px-3 text-center font-mono font-bold ${
                            getKpiSemaforo(row.kpi).bg
                          } ${getKpiSemaforo(row.kpi).text}`}
                        >
                          {getKpiSemaforo(row.kpi).formatted}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sección para ingresar o pegar notas y datos de su otro AI Studio */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#8A185B]" />
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 uppercase">
                    Notas o Datos Personalizados de {aiStudioViewerTab.label}
                  </h4>
                </div>
                {notesSaveSuccess && (
                  <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    ¡Guardado correctamente!
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Si tienes cifras, comentarios o conciliaciones específicas de tu otro proyecto, puedes pegarlas aquí para mantenerlas guardadas en este dashboard:
              </p>
              <textarea
                value={customDataNotes}
                onChange={(e) => {
                  setCustomDataNotes(e.target.value);
                  setNotesSaveSuccess(false);
                }}
                rows={3}
                placeholder="Ejemplo: Saldo pendiente con Suburbia por $80,000 MXN en validación por factura de fletes del 28 de marzo..."
                className="w-full p-3 rounded-xl border border-slate-300 text-xs text-slate-800 focus:border-[#8A185B] focus:outline-hidden font-mono"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    try {
                      localStorage.setItem('kpi_custom_interempresas_notes', customDataNotes);
                      setNotesSaveSuccess(true);
                      setTimeout(() => setNotesSaveSuccess(false), 3000);
                    } catch {
                      // ignore
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#8A185B] hover:bg-[#7D1A56] text-white text-xs font-black transition-all cursor-pointer"
                >
                  Guardar Anotaciones
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // =========================================================================
    // OPCIÓN 2 Y 3: CUANDO NO SE TIENE LA URL .RUN.APP O SE TIENE AISTUDIO.GOOGLE.COM
    // Pantalla de asistencia completa con opciones inmediatas
    // =========================================================================
    if (isGoogleAiStudioEditorUrl || !currentViewerUrl) {
      return (
        <div className="flex-1 w-full bg-slate-950 flex flex-col items-center justify-center p-4 sm:p-8 overflow-y-auto text-white">
          <div className="max-w-3xl w-full bg-slate-900 border-2 border-[#8A185B]/60 p-6 sm:p-8 rounded-2xl shadow-2xl space-y-6 animate-in fade-in duration-200">
            {/* =============================================================== */}
            {/* HERO BANNER: SOLUCIÓN INMEDIATA SIN ENLACE .RUN.APP             */}
            {/* =============================================================== */}
            <div className="bg-gradient-to-r from-emerald-950/80 via-slate-900 to-[#8A185B]/40 border-2 border-emerald-500/50 p-5 rounded-2xl shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  Solución Inmediata
                </div>
                <h3 className="text-lg sm:text-xl font-black text-white">
                  ¿No tienes el enlace que termina en .run.app?
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  ¡No es necesario tener ningún enlace externo! Puedes ver toda la información, tablas, KPIs y operaciones de <strong>{aiStudioViewerTab.label}</strong> aquí mismo en nuestro <strong>Tablero Nativo</strong>.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setViewDataFallback(true)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm shadow-xl transition-all hover:scale-105 cursor-pointer shrink-0"
              >
                <Table className="w-4 h-4" />
                <span>Ver Tablero Nativo Ahora</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Pestañas de ayuda: 1. ¿Cómo obtener URL?, 2. Pegar datos, 3. Abrir editor externo */}
            <div className="border-b border-slate-800 flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAssistantTab('soluciones')}
                className={`pb-2.5 px-3 font-bold border-b-2 transition-colors cursor-pointer ${
                  assistantTab === 'soluciones'
                    ? 'border-pink-500 text-pink-300'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                Opciones Disponibles
              </button>

              <button
                type="button"
                onClick={() => setAssistantTab('como-obtener-url')}
                className={`pb-2.5 px-3 font-bold border-b-2 transition-colors cursor-pointer ${
                  assistantTab === 'como-obtener-url'
                    ? 'border-pink-500 text-pink-300'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                ¿Cómo obtener mi .run.app? (3 pasos)
              </button>

              <button
                type="button"
                onClick={() => setAssistantTab('pegar-datos')}
                className={`pb-2.5 px-3 font-bold border-b-2 transition-colors cursor-pointer ${
                  assistantTab === 'pegar-datos'
                    ? 'border-pink-500 text-pink-300'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                Pegar / Importar Datos
              </button>
            </div>

            {/* Contenido según pestaña seleccionada */}
            {assistantTab === 'soluciones' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
                {/* Opción 1: Tablero Nativo */}
                <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-black">
                      1
                    </span>
                    <h4 className="font-black text-white text-sm">Tablero Nativo</h4>
                    <p className="text-slate-300 leading-relaxed">
                      Carga inmediata de métricas, metas, filtros de trimestre y matriz de filiales sin depender de internet ni URLs externas.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewDataFallback(true)}
                    className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-colors cursor-pointer"
                  >
                    Cargar Tablero Nativo
                  </button>
                </div>

                {/* Opción 2: Obtener enlace .run.app */}
                <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <span className="w-7 h-7 rounded-lg bg-pink-500/20 text-pink-400 flex items-center justify-center font-black">
                      2
                    </span>
                    <h4 className="font-black text-white text-sm">Obtener .run.app</h4>
                    <p className="text-slate-300 leading-relaxed">
                      En tu otro AI Studio, haz clic en el botón <strong>↗ (Abrir en pestaña nueva)</strong> arriba a la derecha y copia la dirección web.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAssistantTab('como-obtener-url')}
                    className="w-full py-2 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-bold transition-colors cursor-pointer"
                  >
                    Ver Guía Paso a Paso
                  </button>
                </div>

                {/* Opción 3: Abrir editor externo */}
                <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <span className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-black">
                      3
                    </span>
                    <h4 className="font-black text-white text-sm">Pestaña Externa</h4>
                    <p className="text-slate-300 leading-relaxed">
                      Si solo tienes la liga de AI Studio, ábrela en una pestaña nueva de tu navegador para consultarla mientras usas este tablero.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (currentViewerUrl) {
                        window.open(currentViewerUrl, '_blank', 'noopener,noreferrer');
                      } else {
                        window.open('https://aistudio.google.com', '_blank', 'noopener,noreferrer');
                      }
                    }}
                    className="w-full py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold transition-colors cursor-pointer"
                  >
                    Abrir en Nueva Pestaña ↗
                  </button>
                </div>
              </div>
            )}

            {assistantTab === 'como-obtener-url' && (
              <div className="space-y-4 bg-slate-800/80 p-5 rounded-xl border border-slate-700 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-pink-300 font-bold uppercase tracking-wider text-xs">
                  <HelpCircle className="w-4 h-4" />
                  <span>Cómo obtener la URL que termina en .run.app en 15 segundos:</span>
                </div>

                <div className="space-y-3 text-slate-200">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-pink-600 text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <div>
                      <p className="font-bold text-white">Ve a tu otro proyecto en Google AI Studio</p>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Ubica la mitad derecha de la pantalla, que es donde se ejecuta y previsualiza tu aplicación.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-pink-600 text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <div>
                      <p className="font-bold text-white">
                        Haz clic en el icono de flechita ↗ (Open preview in new tab) o botón &quot;Share&quot;
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5">
                        En la esquina superior derecha del panel de la aplicación verás el botón <strong className="text-pink-300">↗</strong>. Al presionarlo se abrirá la aplicación en una pestaña limpia de tu navegador.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-pink-600 text-white font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <div className="flex-1 space-y-2">
                      <p className="font-bold text-white">Copia esa URL y pégala aquí abajo:</p>
                      <p className="text-xs text-slate-300">
                        La dirección en esa pestaña terminará automáticamente en <code className="text-emerald-400 font-mono bg-black/50 px-1.5 py-0.5 rounded">.run.app</code> (ej: <code className="text-emerald-400 font-mono bg-black/50 px-1.5 py-0.5 rounded">https://ais-pre-xxxxxxxx.run.app</code>).
                      </p>
                      <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                        <input
                          type="url"
                          value={inlineUrlInput}
                          onChange={(e) => setInlineUrlInput(e.target.value)}
                          placeholder="https://ais-pre-xxxxx.run.app o https://ais-dev-xxxxx.run.app"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-600 bg-slate-950 text-white text-xs font-mono focus:border-pink-500 focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={handleSaveInlineUrl}
                          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-md transition-all cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Actualizar y Cargar
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {assistantTab === 'pegar-datos' && (
              <div className="space-y-3 bg-slate-800/80 p-5 rounded-xl border border-slate-700 text-xs">
                <div className="flex items-center gap-2 text-pink-300 font-bold uppercase tracking-wider">
                  <FileText className="w-4 h-4" />
                  <span>Pegar datos o resumen de tu otro AI Studio:</span>
                </div>
                <p className="text-slate-300">
                  Si tienes una tabla, archivo CSV o texto con los datos de tu otro reporte, puedes pegarlo aquí y se guardará directamente en el tablero nativo:
                </p>
                <textarea
                  value={customDataNotes}
                  onChange={(e) => setCustomDataNotes(e.target.value)}
                  rows={4}
                  placeholder="Pega aquí los datos, saldos por sociedad o notas de tu otro AI Studio..."
                  className="w-full p-3 rounded-xl border border-slate-600 bg-slate-950 text-white font-mono text-xs focus:border-pink-500 focus:outline-hidden"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        localStorage.setItem('kpi_custom_interempresas_notes', customDataNotes);
                      } catch {
                        // ignore
                      }
                      setViewDataFallback(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                  >
                    Guardar y Ver en Tablero Nativo
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }

    // =========================================================================
    // OPCIÓN 4: URL VÁLIDA (.RUN.APP U OTRA WEB EMBEBIBLE)
    // Despliega el iframe directamente a toda pantalla o docked
    // =========================================================================
    return (
      <>
        <iframe
          key={`${isFullScreen ? 'fullscreen' : 'docked'}-${iframeReloadKey}`}
          src={currentViewerUrl}
          className="w-full flex-1 border-0 bg-white"
          title={`${aiStudioViewerTab.label} AI Studio`}
          sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
          allow="clipboard-read; clipboard-write; fullscreen"
        />
        <div className="px-4 py-2 bg-[#4a0d2f] text-pink-100 text-xs flex items-center justify-between border-t border-[#7D1A56]/60 shrink-0">
          <div className="flex items-center gap-2 truncate">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="truncate">
              Visualizando <strong>{aiStudioViewerTab.label}</strong> aquí mismo: {currentViewerUrl}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0 ml-3">
            <button
              type="button"
              onClick={() => setViewDataFallback(true)}
              className="hover:underline text-pink-200 hover:text-white cursor-pointer hidden md:inline font-semibold"
            >
              Ver tablero nativo integrado
            </button>
            <button
              type="button"
              onClick={() => window.open(currentViewerUrl, '_blank', 'noopener,noreferrer')}
              className="hover:underline text-white font-bold cursor-pointer"
            >
              Abrir en pestaña externa ↗
            </button>
          </div>
        </div>
      </>
    );
  };

  return (
    <>
      <section
        id="reporte-indice-general"
        className="relative overflow-hidden rounded-2xl shadow-lg border-2 border-[#8A185B]/30 bg-white text-[#8A185B] my-6 scroll-mt-28"
      >
        {/* Decorative subtle texture / glow */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-pink-100/40 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-pink-50/60 rounded-full blur-2xl pointer-events-none" />

        <div className="relative p-6 sm:p-8 md:p-10">
          {/* ================================================================= */}
          {/* TÍTULO PRINCIPAL: Tipografía Playfair Display, Extra Bold, 36px    */}
          {/* ================================================================= */}
          <div className="text-center mb-4">
            <h1
              className="font-playfair font-extrabold text-[#8A185B] text-[28px] sm:text-[34px] md:text-[36px] tracking-tight leading-tight"
              style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                fontSize: '36px',
                fontWeight: 800,
                color: '#8A185B',
              }}
            >
              KPI&apos;S El Puerto de Liverpool y Subsidiarias
            </h1>
          </div>

          {/* ================================================================= */}
          {/* SUBTÍTULO CENTRADO: INDICE                                        */}
          {/* ================================================================= */}
          <div className="text-center my-4 sm:my-5">
            <span className="inline-block px-10 py-1.5 text-base sm:text-lg font-black text-[#8A185B] uppercase tracking-[0.3em] bg-pink-50/70 border-2 border-[#8A185B]/40 rounded-full shadow-xs">
              INDICE
            </span>
          </div>

          {/* ================================================================= */}
          {/* SUBTÍTULO Y CONTROLES PARA INSERTAR / QUITAR RUBROS EN EL ÍNDICE  */}
          {/* ================================================================= */}
          <div className="mt-4 mb-6 border-b border-[#8A185B]/20 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#8A185B] uppercase tracking-wider flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E86C1D] animate-pulse" />
                RUBROS DE KPI&apos;S A EVALUAR ({currentRubros.length}):
              </h2>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <p className="text-xs text-slate-500 font-medium">
                  Haga clic en un rubro para consultar su informe directo
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PdfExportButton
                elementId="reporte-indice-general"
                title="KPI'S EL PUERTO DE LIVERPOOL Y SUBSIDIARIAS"
                kpiSubtitle="Índice Ejecutivo de Rubros y Desempeño"
                periodo="Acumulado 2024"
                filename="Liverpool_Indice_KPIs_Direccion"
                label="PDF Índice"
                variant="primary"
              />

              {/* Botón para Insertar Rubro */}
              <button
                type="button"
                onClick={() => setIsInsertModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black bg-[#8A185B] hover:bg-[#7D1A56] text-white border-b-2 border-[#E86C1D] shadow-xs transition-all cursor-pointer active:scale-98"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Insertar Rubro</span>
              </button>

              {currentRubros.length !== BASE_RUBROS_DEFINITION.length && (
                <button
                  type="button"
                  onClick={() => updateRubrosList(BASE_RUBROS_DEFINITION)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                  title="Restablecer todos los rubros predeterminados"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restablecer</span>
                </button>
              )}
            </div>
          </div>

          {/* ================================================================= */}
          {/* LISTA DE RUBROS EN DOS COLUMNAS (ORDEN NUMÉRICO VERTICAL)         */}
          {/* ================================================================= */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 w-full">
            {/* Columna Izquierda */}
            <div className="flex flex-col gap-3.5 sm:gap-4">
              {column1.map(renderRubroCard)}
            </div>

            {/* Columna Derecha */}
            <div className="flex flex-col gap-3.5 sm:gap-4">
              {column2.map(renderRubroCard)}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* MODO PESTAÑA DENTRO DEL DASHBOARD ('docked')                          */}
      {/* Si el usuario prefiere ver el AI Studio como pestaña integrada aquí   */}
      {/* ===================================================================== */}
      {aiStudioViewerTab && viewerMode === 'docked' && (
        <section
          id="ai-studio-docked-panel"
          className="my-6 rounded-2xl border-2 border-[#8A185B] shadow-xl overflow-hidden bg-white animate-in fade-in slide-in-from-top-3 duration-200 scroll-mt-6"
        >
          {/* Barra superior de la pestaña integrada */}
          <div className="bg-[#8A185B] text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#7D1A56]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/20 text-white flex items-center justify-center font-bold">
                <Monitor className="w-5 h-5 text-pink-200" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-pink-200">
                    Pestaña de Otros KPI&apos;s
                  </span>
                  <span className="text-white/40">•</span>
                  <span className="text-[11px] font-bold text-pink-100">AI Studio Integrado</span>
                </div>
                <h3 className="text-lg sm:text-xl font-black uppercase text-white tracking-wide">
                  {aiStudioViewerTab.label}
                </h3>
              </div>
            </div>

            {/* Selector rápido entre las 4 hojas de Otros KPI's */}
            <div className="flex items-center flex-wrap gap-1 bg-black/25 p-1 rounded-xl border border-white/20">
              {OTROS_KPIS_COMPACT_TABS.map((tab, idx) => {
                const isSelected = aiStudioViewerTab.id === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setAiStudioViewerTab(tab);
                      setSelectedCompactTabId(tab.id);
                      setInlineUrlInput(externalUrls[tab.id] || '');
                      setViewDataFallback(true);
                      setIframeReloadKey((k) => k + 1);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white text-[#8A185B] shadow-xs'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black ${
                      isSelected ? 'bg-[#8A185B] text-white' : 'bg-white/20 text-white'
                    }`}>
                      {idx + 1}
                    </span>
                    <span>Hoja {idx + 1}: {tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Switcher entre Tablero Nativo y AI Studio Externo */}
            <div className="flex items-center bg-black/35 p-1 rounded-xl border border-white/20">
              <button
                type="button"
                onClick={() => setViewDataFallback(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  viewDataFallback
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="Ver tablero nativo sin requerir enlace externo"
              >
                <Table className="w-3.5 h-3.5" />
                <span>Tablero Nativo</span>
              </button>

              <button
                type="button"
                onClick={() => setViewDataFallback(false)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  !viewDataFallback
                    ? 'bg-pink-600 text-white shadow-xs'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="Ver AI Studio con enlace externo .run.app"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>AI Studio (.run.app)</span>
              </button>
            </div>

            {/* Controles: Pantalla completa, Recargar, Modificar liga, Abrir externo, Cerrar */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('reporte-indice-general');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-pink-100 hover:bg-white text-[#8A185B] transition-all cursor-pointer shadow-xs"
                title="Regresar al Índice General"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Volver al Índice</span>
              </button>

              <button
                type="button"
                onClick={() => setViewerMode('fullscreen')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/20 hover:bg-white text-white hover:text-[#8A185B] transition-all cursor-pointer"
                title="Abarcar toda la pantalla"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Abarcar toda la pantalla</span>
              </button>

              <button
                type="button"
                onClick={() => setIframeReloadKey((k) => k + 1)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/30 text-white transition-colors cursor-pointer"
                title="Recargar AI Studio"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() =>
                  handleOpenModal({
                    id: aiStudioViewerTab.id,
                    numero: 6,
                    nombre: aiStudioViewerTab.label.toUpperCase(),
                    descripcion: '',
                    kpi: 3.0,
                  })
                }
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/30 text-white transition-colors cursor-pointer"
                title="Modificar liga de AI Studio"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>

              {currentViewerUrl && (
                <button
                  type="button"
                  onClick={() => window.open(currentViewerUrl, '_blank', 'noopener,noreferrer')}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/30 text-white transition-colors cursor-pointer"
                  title="Abrir en pestaña externa del navegador"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setAiStudioViewerTab(null)}
                className="p-1.5 rounded-lg bg-rose-500/80 hover:bg-rose-600 text-white transition-colors cursor-pointer"
                title="Cerrar pestaña"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Cuerpo con Iframe o formulario de URL */}
          <div className={`w-full flex flex-col relative ${viewDataFallback ? 'bg-[#FDF8F9] min-h-[600px]' : 'h-[760px] bg-slate-900'}`}>
            {renderViewerBodyContent(false)}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* VISOR EN PANTALLA COMPLETA ("nota que abarca toda la pantalla")        */}
      {/* Abre el otro AI Studio aquí mismo ocupando todo el ancho y alto       */}
      {/* ===================================================================== */}
      {aiStudioViewerTab && viewerMode === 'fullscreen' && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
        >
          {/* Encabezado Superior con Marca Liverpool y Controles */}
          <div className="bg-[#8A185B] text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xl border-b border-[#7D1A56] shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center font-bold shadow-xs">
                <Monitor className="w-5 h-5 text-pink-200" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-[#5a113a] text-pink-200 border border-white/20">
                    RUBRO 6 • OTROS KPI&apos;S
                  </span>
                  <span className="text-white/40">•</span>
                  <span className="text-[11px] font-bold text-pink-100">AI Studio Integrado</span>
                </div>
                <h2 className="text-lg sm:text-xl font-black uppercase text-white tracking-wide">
                  {aiStudioViewerTab.label}
                </h2>
              </div>
            </div>

            {/* Selector rápido entre las 4 hojas de Otros KPI's dentro de la pantalla completa */}
            <div className="flex items-center flex-wrap gap-1 bg-black/25 p-1 rounded-xl border border-white/20">
              {OTROS_KPIS_COMPACT_TABS.map((tab, idx) => {
                const isSelected = aiStudioViewerTab.id === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setAiStudioViewerTab(tab);
                      setSelectedCompactTabId(tab.id);
                      setInlineUrlInput(externalUrls[tab.id] || '');
                      setViewDataFallback(true);
                      setIframeReloadKey((k) => k + 1);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white text-[#8A185B] shadow-xs'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black ${
                      isSelected ? 'bg-[#8A185B] text-white' : 'bg-white/20 text-white'
                    }`}>
                      {idx + 1}
                    </span>
                    <span>Hoja {idx + 1}: {tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Switcher entre Tablero Nativo y AI Studio Externo */}
            <div className="flex items-center bg-black/35 p-1 rounded-xl border border-white/20">
              <button
                type="button"
                onClick={() => setViewDataFallback(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  viewDataFallback
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="Ver tablero nativo sin requerir enlace externo"
              >
                <Table className="w-3.5 h-3.5" />
                <span>Tablero Nativo</span>
              </button>

              <button
                type="button"
                onClick={() => setViewDataFallback(false)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  !viewDataFallback
                    ? 'bg-pink-600 text-white shadow-xs'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="Ver AI Studio con enlace externo .run.app"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>AI Studio (.run.app)</span>
              </button>
            </div>

            {/* Controles de la pantalla completa */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewerMode('docked')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/20 hover:bg-white text-white hover:text-[#8A185B] transition-all cursor-pointer"
                title="Cambiar a modo pestaña en el dashboard"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Ver como pestaña en dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => setIframeReloadKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white/15 hover:bg-white/30 text-white transition-colors cursor-pointer"
                title="Recargar página de AI Studio"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Recargar</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleOpenModal({
                    id: aiStudioViewerTab.id,
                    numero: 6,
                    nombre: aiStudioViewerTab.label.toUpperCase(),
                    descripcion: '',
                    kpi: 3.0,
                  })
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white/15 hover:bg-white/30 text-white transition-colors cursor-pointer"
                title="Cambiar o configurar liga de AI Studio"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Modificar Liga</span>
              </button>

              {currentViewerUrl && (
                <button
                  type="button"
                  onClick={() => window.open(currentViewerUrl, '_blank', 'noopener,noreferrer')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white/15 hover:bg-white/30 text-white transition-colors cursor-pointer"
                  title="Abrir en una pestaña externa del navegador"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Abrir en pestaña nueva</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setAiStudioViewerTab(null);
                  const el = document.getElementById('reporte-indice-general');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-pink-100 hover:bg-white text-[#8A185B] transition-all cursor-pointer shadow-xs"
                title="Volver al Índice General"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Volver al Índice</span>
              </button>

              <button
                type="button"
                onClick={() => setAiStudioViewerTab(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-rose-600 hover:bg-rose-500 text-white shadow-md transition-all cursor-pointer"
                title="Cerrar vista (Esc)"
              >
                <X className="w-4 h-4" />
                <span>Cerrar</span>
              </button>
            </div>
          </div>

          {/* Área principal a pantalla completa: Iframe embebido de AI Studio */}
          <div className="flex-1 w-full bg-slate-900 flex flex-col relative overflow-hidden">
            {renderViewerBodyContent(true)}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL PARA INSERTAR O RESTAURAR RUBROS EN EL ÍNDICE                    */}
      {/* ===================================================================== */}
      {isInsertModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setIsInsertModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border-2 border-[#8A185B] max-w-lg w-full p-6 text-slate-900 space-y-5 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-pink-100 text-[#8A185B] flex items-center justify-center font-black">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-[#8A185B] uppercase leading-snug">
                    Insertar Rubro en el Índice
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Los números del índice se actualizarán automáticamente en orden cronológico
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsInsertModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selector de posición donde insertar */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">
                Posición donde insertar en el índice:
              </label>
              <select
                value={newRubroPosition}
                onChange={(e) => setNewRubroPosition(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border-2 border-slate-300 focus:border-[#8A185B] text-xs sm:text-sm font-semibold text-slate-800 outline-hidden"
              >
                <option value="start">Al principio (convertirse en Rubro 1)</option>
                {currentRubros.map((r, i) => (
                  <option key={r.id} value={String(i + 1)}>
                    Después del Rubro {r.numero}: {r.nombre} (Posición {i + 2})
                  </option>
                ))}
                <option value="end">Al final (Posición {currentRubros.length + 1})</option>
              </select>
            </div>

            {/* Si hay rubros predeterminados quitados, permitir reinsertarlos con 1 clic */}
            {removedDefaultRubros.length > 0 && (
              <div className="space-y-2 bg-pink-50/70 p-3.5 rounded-xl border border-pink-200">
                <p className="text-xs font-black text-[#8A185B] uppercase">
                  Restaurar rubro quitado previamente:
                </p>
                <div className="flex flex-wrap gap-2">
                  {removedDefaultRubros.map((rem) => (
                    <button
                      key={rem.id}
                      type="button"
                      onClick={() => handleRestoreDefaultRubro(rem)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-[#8A185B] text-[#8A185B] hover:text-white border border-[#8A185B]/30 transition-colors cursor-pointer shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{rem.nombre}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Formulario para insertar un rubro nuevo */}
            <form onSubmit={handleInsertCustomRubro} className="space-y-3 border-t border-slate-100 pt-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Nombre del nuevo rubro:
                </label>
                <input
                  type="text"
                  value={newRubroName}
                  onChange={(e) => setNewRubroName(e.target.value)}
                  placeholder="Ej: ACTIVOS FIJOS / ARRENDAMIENTOS"
                  className="w-full px-3.5 py-2 rounded-xl border-2 border-slate-300 focus:border-[#8A185B] text-xs sm:text-sm text-slate-900 outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Liga a Dashboard externo (opcional):
                </label>
                <input
                  type="url"
                  value={newRubroUrl}
                  onChange={(e) => setNewRubroUrl(e.target.value)}
                  placeholder="https://ais-pre-xxxxx.run.app o https://..."
                  className="w-full px-3.5 py-2 rounded-xl border-2 border-slate-300 focus:border-[#8A185B] text-xs sm:text-sm text-slate-900 font-mono outline-hidden"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsInsertModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newRubroName.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-[#8A185B] hover:bg-[#7D1A56] disabled:opacity-40 text-white shadow-md transition-all cursor-pointer"
                >
                  Insertar en Índice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL PARA CONFIGURAR LA LIGA A DASHBOARD DE AI STUDIO                 */}
      {/* ===================================================================== */}
      {modalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setModalItem(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border-2 border-[#8A185B] max-w-lg w-full p-6 text-slate-900 space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Encabezado del Modal */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-pink-100 text-[#8A185B] flex items-center justify-center font-black">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-[#8A185B] uppercase leading-snug">
                    Liga a Dashboard de AI Studio
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Rubro {modalItem.numero}: {modalItem.nombre}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalItem(null)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                title="Cerrar ventana"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cuerpo del Modal */}
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="input-url-dashboard"
                  className="block text-xs sm:text-sm font-bold text-slate-800"
                >
                  URL de la Aplicación Compartida (terminada en .run.app):
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Copia el enlace en el botón <strong>Share / Compartir</strong> de tu otro AI Studio
                </p>
              </div>

              <div className="relative">
                <input
                  id="input-url-dashboard"
                  type="url"
                  value={tempUrlInput}
                  onChange={(e) => {
                    setTempUrlInput(e.target.value);
                    if (urlError) setUrlError('');
                  }}
                  placeholder="https://ais-pre-xxxxx.run.app o https://ais-dev-xxxxx.run.app"
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-[#8A185B] focus:ring-2 focus:ring-[#8A185B]/20 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 transition-all font-mono outline-hidden"
                  autoFocus
                />
              </div>

              {urlError && (
                <p className="text-xs text-rose-600 font-semibold flex items-center gap-1">
                  <span>⚠️</span> {urlError}
                </p>
              )}

              {/* Advertencia si pegó aistudio.google.com */}
              {tempUrlInput.toLowerCase().includes('aistudio.google.com') && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-900 space-y-1">
                  <p className="font-black flex items-center gap-1.5 text-amber-800">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Enlace del editor detectado</span>
                  </p>
                  <p className="text-slate-700 leading-relaxed text-[11px]">
                    Los enlaces que dicen <code className="font-mono bg-amber-100 px-1 py-0.2 rounded">aistudio.google.com</code> bloquean su visualización en pantallas. Para que funcione aquí mismo, usa la <strong>URL de la Aplicación Compartida</strong> que termina en <code className="font-mono bg-emerald-100 text-emerald-800 px-1 py-0.2 rounded">.run.app</code> (la obtienes en el botón <strong>Share</strong> de tu otro AI Studio).
                  </p>
                </div>
              )}

              <div className="bg-pink-50/70 border border-pink-200 rounded-xl p-3 text-xs text-[#8A185B] space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#D4006E] shrink-0" />
                  <span>Acceso directo aquí mismo</span>
                </p>
                <p className="text-slate-600 leading-relaxed text-[11px]">
                  Al guardar esta liga, hacer clic en <strong>{modalItem.nombre}</strong> dentro del índice abrirá directamente la aplicación de AI Studio <strong>aquí mismo a pantalla completa o como pestaña integrada</strong>.
                </p>
              </div>
            </div>

            {/* Pie de acciones del Modal */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
              {externalUrls[modalItem.id] ? (
                <button
                  type="button"
                  onClick={handleRemoveUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold transition-colors cursor-pointer w-full sm:w-auto justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Eliminar Liga</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setModalItem(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveUrl(false)}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-[#8A185B] hover:bg-[#7D1A56] text-white shadow-md transition-all active:scale-98 cursor-pointer"
                >
                  Guardar
                </button>

                {tempUrlInput.trim() && (
                  <button
                    type="button"
                    onClick={() => handleSaveUrl(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all active:scale-98 cursor-pointer"
                    title="Guardar y abrir aquí mismo"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Guardar y Cargar Aquí</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
