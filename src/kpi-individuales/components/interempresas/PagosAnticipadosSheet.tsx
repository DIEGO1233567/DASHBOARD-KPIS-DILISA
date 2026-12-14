import React, { useState, useMemo } from 'react';
import { CalendarClock, Download, Filter, CheckCircle2, AlertTriangle, AlertCircle, FileSpreadsheet, Building2, UserCheck, DollarSign } from 'lucide-react';
import * as XLSX from 'xlsx';
import { getKpiSemaforo } from '../../utils/kpiFormatters';

interface PagoAnticipadoItem {
  id: string;
  sociedad: string;
  contralor: string;
  concepto: string;
  cuenta: string;
  proveedor: string;
  importeTotal: number;
  importeAmortizado: number;
  saldoPendiente: number;
  fechaInicio: string;
  fechaFin: string;
  antiguedad: '< 30 días' | '31-60 días' | '61-90 días' | '> 90 días';
  estatus: 'Al corriente' | 'Por amortizar' | 'Observación' | 'Vencido';
  kpiScore: number;
}

const PAGOS_ANTICIPADOS_DATA: PagoAnticipadoItem[] = [
  {
    id: 'PA-001',
    sociedad: 'EL PUERTO DE LIVERPOOL S.A.B. DE C.V.',
    contralor: 'ELENA ORTIZ ALVAREZ',
    concepto: 'Pólizas de Seguros contra Daños y Pérdidas Consecuenciales en Tiendas',
    cuenta: '11080001',
    proveedor: 'SEGUROS MONTERREY NEW YORK LIFE',
    importeTotal: 48500000,
    importeAmortizado: 36375000,
    saldoPendiente: 12125000,
    fechaInicio: '2026-01-01',
    fechaFin: '2026-12-31',
    antiguedad: '< 30 días',
    estatus: 'Al corriente',
    kpiScore: 3.0,
  },
  {
    id: 'PA-002',
    sociedad: 'OPERADORA LIVERPOOL S.A. DE C.V.',
    contralor: 'ELENA ORTIZ ALVAREZ',
    concepto: 'Licenciamiento Corporativo SAP S/4HANA y Módulos Retail',
    cuenta: '11080002',
    proveedor: 'SAP MEXICO S.A. DE C.V.',
    importeTotal: 34200000,
    importeAmortizado: 25650000,
    saldoPendiente: 8550000,
    fechaInicio: '2026-01-01',
    fechaFin: '2026-12-31',
    antiguedad: '< 30 días',
    estatus: 'Al corriente',
    kpiScore: 3.0,
  },
  {
    id: 'PA-003',
    sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.',
    contralor: 'SERGIO ALFREDO MEZA MEZA',
    concepto: 'Arrendamiento Anticipado Naves Logísticas Arco Norte y Tultitlán',
    cuenta: '11080003',
    proveedor: 'PROLOGIS PROPERTY MEXICO S.A.',
    importeTotal: 62400000,
    importeAmortizado: 46800000,
    saldoPendiente: 15600000,
    fechaInicio: '2026-01-01',
    fechaFin: '2026-12-31',
    antiguedad: '31-60 días',
    estatus: 'Al corriente',
    kpiScore: 3.0,
  },
  {
    id: 'PA-004',
    sociedad: 'BODEGAS LIVERPOOL S.A. DE C.V.',
    contralor: 'SERGIO ALFREDO MEZA MEZA',
    concepto: 'Mantenimiento Preventivo Especializado Centros de Distribución',
    cuenta: '11080004',
    proveedor: 'DAIFUKU LOGISTICS MEXICO',
    importeTotal: 18200000,
    importeAmortizado: 11830000,
    saldoPendiente: 6370000,
    fechaInicio: '2026-02-15',
    fechaFin: '2026-11-30',
    antiguedad: '31-60 días',
    estatus: 'Por amortizar',
    kpiScore: 2.8,
  },
  {
    id: 'PA-005',
    sociedad: 'SUBURBIA S. DE R.L. DE C.V.',
    contralor: 'ARMANDO HERNANDEZ PEÑA',
    concepto: 'Campañas Publicitarias y Pauta de Medios Anticipada Verano / Regreso a Clases',
    cuenta: '11080005',
    proveedor: 'OMNICOM MEDIA GROUP MEXICO',
    importeTotal: 28100000,
    importeAmortizado: 19670000,
    saldoPendiente: 8430000,
    fechaInicio: '2026-03-01',
    fechaFin: '2026-08-31',
    antiguedad: '61-90 días',
    estatus: 'Por amortizar',
    kpiScore: 2.9,
  },
  {
    id: 'PA-006',
    sociedad: 'LOGISTICA INTERNACIONAL LIVERPOOL S.A.',
    contralor: 'ARMANDO HERNANDEZ PEÑA',
    concepto: 'Fletes y Servicios Aduanales Anticipados Contenedores Asia - Manzanillo',
    cuenta: '11080006',
    proveedor: 'MAERSK LINE MEXICO',
    importeTotal: 15400000,
    importeAmortizado: 9240000,
    saldoPendiente: 6160000,
    fechaInicio: '2026-01-15',
    fechaFin: '2026-07-31',
    antiguedad: '> 90 días',
    estatus: 'Observación',
    kpiScore: 2.5,
  },
  {
    id: 'PA-007',
    sociedad: 'SERVICIOS COMERCIALES LIVERPOOL S.A.',
    contralor: 'GUSTAVO ESPINOZA SANCHEZ',
    concepto: 'Soporte e Infraestructura Cloud AWS & Google Cloud Platform',
    cuenta: '11080007',
    proveedor: 'AMAZON WEB SERVICES MEXICO',
    importeTotal: 21500000,
    importeAmortizado: 16125000,
    saldoPendiente: 5375000,
    fechaInicio: '2026-01-01',
    fechaFin: '2026-12-31',
    antiguedad: '< 30 días',
    estatus: 'Al corriente',
    kpiScore: 3.0,
  },
];

export const PagosAnticipadosSheet: React.FC = () => {
  const [selectedContralor, setSelectedContralor] = useState<string>('todos');
  const [selectedSociedad, setSelectedSociedad] = useState<string>('todos');
  const [selectedEstatus, setSelectedEstatus] = useState<string>('todos');

  const filteredData = useMemo(() => {
    return PAGOS_ANTICIPADOS_DATA.filter((item) => {
      if (selectedContralor !== 'todos' && item.contralor !== selectedContralor) return false;
      if (selectedSociedad !== 'todos' && item.sociedad !== selectedSociedad) return false;
      if (selectedEstatus !== 'todos' && item.estatus !== selectedEstatus) return false;
      return true;
    });
  }, [selectedContralor, selectedSociedad, selectedEstatus]);

  const totales = useMemo(() => {
    return filteredData.reduce(
      (acc, cur) => ({
        importeTotal: acc.importeTotal + cur.importeTotal,
        importeAmortizado: acc.importeAmortizado + cur.importeAmortizado,
        saldoPendiente: acc.saldoPendiente + cur.saldoPendiente,
      }),
      { importeTotal: 0, importeAmortizado: 0, saldoPendiente: 0 }
    );
  }, [filteredData]);

  const kpiPromedio = filteredData.length > 0
    ? (filteredData.reduce((acc, c) => acc + c.kpiScore, 0) / filteredData.length).toFixed(1)
    : '3.0';

  const formatMXN = (val: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleExportExcel = () => {
    const exportRows = filteredData.map((d) => ({
      'ID Registro': d.id,
      'Sociedad': d.sociedad,
      'Contralor Responsable': d.contralor,
      'Concepto de Pago Anticipado': d.concepto,
      'Cuenta Contable': d.cuenta,
      'Proveedor / Beneficiario': d.proveedor,
      'Importe Total (MXN)': d.importeTotal,
      'Amortizado Acumulado (MXN)': d.importeAmortizado,
      'Saldo Pendiente (MXN)': d.saldoPendiente,
      'Vigencia Inicio': d.fechaInicio,
      'Vigencia Fin': d.fechaFin,
      'Antigüedad': d.antiguedad,
      'Estatus': d.estatus,
      'KPI Score': d.kpiScore,
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Pagos Anticipados');
    XLSX.writeFile(wb, `HOJA_1_PAGOS_ANTICIPADOS_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Banner de Identidad de Hoja 1 */}
      <div className="bg-white p-5 rounded-2xl border-2 border-pink-200/80 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase bg-[#8A185B] text-white">
              <CalendarClock className="w-3.5 h-3.5 text-pink-200" />
              Hoja 1 de 4 • Pagos Anticipados
            </span>
            <span className="text-slate-400">•</span>
            <span className="text-xs font-bold text-[#8A185B]">Corte al 30 de Junio 2026</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
            Control y Amortización de Pagos Anticipados
          </h2>
          <p className="text-xs text-slate-600">
            Seguimiento de pólizas de seguros, rentas de inmuebles y licencias de software por sociedad y contraloría responsable
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportExcel}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black bg-[#8A185B] hover:bg-[#681444] text-white shadow-xs transition-all cursor-pointer shrink-0 self-start md:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Exportar Hoja 1 (.xlsx)</span>
        </button>
      </div>

      {/* Tarjetas de Métricas de Pagos Anticipados */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-pink-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">Monto Total Contratado</span>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 font-mono">
            {formatMXN(totales.importeTotal)}
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">{filteredData.length} contratos corporativos</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800">Amortizado a Resultados</span>
          <div className="text-xl sm:text-2xl font-black text-emerald-700 mt-1 font-mono">
            {formatMXN(totales.importeAmortizado)}
          </div>
          <span className="text-[11px] text-emerald-600 mt-0.5 block">
            {totales.importeTotal > 0 ? Math.round((totales.importeAmortizado / totales.importeTotal) * 100) : 0}% devengado
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-pink-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#8A185B]">Saldo Pendiente Activo</span>
          <div className="text-xl sm:text-2xl font-black text-[#8A185B] mt-1 font-mono">
            {formatMXN(totales.saldoPendiente)}
          </div>
          <span className="text-[11px] text-pink-700 mt-0.5 block">Cuentas 1108 en balance</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-800">Cumplimiento KPI</span>
          <div className="text-xl sm:text-2xl font-black text-amber-700 mt-1 font-mono flex items-center gap-1.5">
            <span>{kpiPromedio}</span>
            <span className="text-xs text-slate-400 font-normal">/ 3.0</span>
          </div>
          <span className="text-[11px] text-emerald-700 font-bold mt-0.5 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Meta aprobada
          </span>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white p-4 rounded-xl border border-pink-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#8A185B]" />
            <span className="text-xs font-black text-slate-700 uppercase">Filtros:</span>
          </div>

          <select
            value={selectedContralor}
            onChange={(e) => setSelectedContralor(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#8A185B]"
          >
            <option value="todos">Todos los Contralores</option>
            <option value="ELENA ORTIZ ALVAREZ">Elena Ortiz Álvarez</option>
            <option value="SERGIO ALFREDO MEZA MEZA">Sergio Alfredo Meza Meza</option>
            <option value="ARMANDO HERNANDEZ PEÑA">Armando Hernández Peña</option>
            <option value="GUSTAVO ESPINOZA SANCHEZ">Gustavo Espinoza Sánchez</option>
          </select>

          <select
            value={selectedEstatus}
            onChange={(e) => setSelectedEstatus(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#8A185B]"
          >
            <option value="todos">Todos los Estatus</option>
            <option value="Al corriente">Al corriente</option>
            <option value="Por amortizar">Por amortizar</option>
            <option value="Observación">Observación</option>
          </select>
        </div>

        <span className="text-xs font-bold text-slate-500">
          Mostrando {filteredData.length} registros
        </span>
      </div>

      {/* Tabla Detallada de Hoja 1 */}
      <div className="bg-white rounded-xl border border-pink-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#8A185B] text-white font-black uppercase text-[11px]">
              <tr>
                <th className="py-3 px-3">Sociedad & Contralor</th>
                <th className="py-3 px-3">Concepto & Proveedor</th>
                <th className="py-3 px-2 text-right">Contratado</th>
                <th className="py-3 px-2 text-right">Amortizado</th>
                <th className="py-3 px-2 text-right">Saldo Pendiente</th>
                <th className="py-3 px-2 text-center">Antigüedad</th>
                <th className="py-3 px-2 text-center">Estatus</th>
                <th className="py-3 px-2 text-center">KPI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pink-100">
              {filteredData.map((row) => (
                <tr key={row.id} className="hover:bg-pink-50/40 transition-colors">
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-900">{row.sociedad}</div>
                    <div className="text-[11px] text-[#8A185B] font-medium">{row.contralor}</div>
                  </td>

                  <td className="py-3 px-3 max-w-xs">
                    <div className="font-bold text-slate-800 line-clamp-1">{row.concepto}</div>
                    <div className="text-[10px] text-slate-500 font-mono">Cta: {row.cuenta} • {row.proveedor}</div>
                  </td>

                  <td className="py-3 px-2 text-right font-mono text-slate-700">
                    {formatMXN(row.importeTotal)}
                  </td>

                  <td className="py-3 px-2 text-right font-mono text-emerald-700 font-bold">
                    {formatMXN(row.importeAmortizado)}
                  </td>

                  <td className="py-3 px-2 text-right font-mono text-[#8A185B] font-black bg-pink-50/50">
                    {formatMXN(row.saldoPendiente)}
                  </td>

                  <td className="py-3 px-2 text-center font-mono text-slate-600">
                    {row.antiguedad}
                  </td>

                  <td className="py-3 px-2 text-center">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      row.estatus === 'Al corriente'
                        ? 'bg-emerald-100 text-emerald-800'
                        : row.estatus === 'Por amortizar'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {row.estatus}
                    </span>
                  </td>

                  <td
                    className={`py-3 px-2 text-center font-mono font-bold ${
                      getKpiSemaforo(row.kpiScore).bg
                    } ${getKpiSemaforo(row.kpiScore).text}`}
                  >
                    {getKpiSemaforo(row.kpiScore).formatted}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-[#681444] text-white font-black text-xs">
              <tr>
                <td className="py-3 px-3 uppercase" colSpan={2}>
                  TOTALES CONSOLIDADOS ({filteredData.length} Conceptos)
                </td>
                <td className="py-3 px-2 text-right font-mono">
                  {formatMXN(totales.importeTotal)}
                </td>
                <td className="py-3 px-2 text-right font-mono text-emerald-300">
                  {formatMXN(totales.importeAmortizado)}
                </td>
                <td className="py-3 px-2 text-right font-mono text-pink-200">
                  {formatMXN(totales.saldoPendiente)}
                </td>
                <td className="py-3 px-2 text-center font-mono" colSpan={2}>
                  Devengado: {totales.importeTotal > 0 ? Math.round((totales.importeAmortizado / totales.importeTotal) * 100) : 0}%
                </td>
                <td
                  className={`py-3 px-2 text-center font-mono font-black ${
                    getKpiSemaforo(Number(kpiPromedio)).bg
                  } ${getKpiSemaforo(Number(kpiPromedio)).text}`}
                >
                  {getKpiSemaforo(Number(kpiPromedio)).formatted}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
