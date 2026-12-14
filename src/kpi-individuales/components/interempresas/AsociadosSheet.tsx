import React, { useState, useMemo } from 'react';
import { Users, Download, Filter, CheckCircle2, AlertTriangle, AlertCircle, FileSpreadsheet, ShieldCheck, HeartHandshake, DollarSign } from 'lucide-react';
import * as XLSX from 'xlsx';
import { getKpiSemaforo } from '../../utils/kpiFormatters';

interface AsociadoItem {
  id: string;
  sociedad: string;
  contralor: string;
  rubroNomina: string;
  cuenta: string;
  montoSistemasRRHH: number;
  montoContabilidadSAP: number;
  diferencia: number;
  asociadosAfectados: number;
  periodo: string;
  estatus: 'Conciliado' | 'En Aclaración' | 'Pendiente Timbrado' | 'Ajuste en Tránsito';
  kpiScore: number;
}

const ASOCIADOS_DATA: AsociadoItem[] = [
  {
    id: 'ASOC-001',
    sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.',
    contralor: 'GUSTAVO ESPINOZA SANCHEZ',
    rubroNomina: 'Fondo de Ahorro y Préstamos a Asociados',
    cuenta: '21050010',
    montoSistemasRRHH: 41200000,
    montoContabilidadSAP: 41200000,
    diferencia: 0,
    asociadosAfectados: 12450,
    periodo: 'Q2 2026',
    estatus: 'Conciliado',
    kpiScore: 3.0,
  },
  {
    id: 'ASOC-002',
    sociedad: 'SUBURBIA S. DE R.L. DE C.V.',
    contralor: 'GUSTAVO ESPINOZA SANCHEZ',
    rubroNomina: 'Retenciones IMSS, SAR e INFONAVIT bimestral',
    cuenta: '21050020',
    montoSistemasRRHH: 22500000,
    montoContabilidadSAP: 22500000,
    diferencia: 0,
    asociadosAfectados: 8320,
    periodo: 'Q2 2026',
    estatus: 'Conciliado',
    kpiScore: 3.0,
  },
  {
    id: 'ASOC-003',
    sociedad: 'OPERADORA LIVERPOOL S.A. DE C.V.',
    contralor: 'ELENA ORTIZ ALVAREZ',
    rubroNomina: 'Sueldos y Salarios Quincenales Tiendas Departamentales',
    cuenta: '21050030',
    montoSistemasRRHH: 95400000,
    montoContabilidadSAP: 95400000,
    diferencia: 0,
    asociadosAfectados: 28900,
    periodo: 'Q2 2026',
    estatus: 'Conciliado',
    kpiScore: 3.0,
  },
  {
    id: 'ASOC-004',
    sociedad: 'EL PUERTO DE LIVERPOOL S.A.B. DE C.V.',
    contralor: 'ELENA ORTIZ ALVAREZ',
    rubroNomina: 'Previsión Social, Vales de Despensa y Becas Educativas',
    cuenta: '21050040',
    montoSistemasRRHH: 16800000,
    montoContabilidadSAP: 16785000,
    diferencia: 15000,
    asociadosAfectados: 4120,
    periodo: 'Q2 2026',
    estatus: 'En Aclaración',
    kpiScore: 2.9,
  },
  {
    id: 'ASOC-005',
    sociedad: 'BODEGAS LIVERPOOL S.A. DE C.V.',
    contralor: 'SERGIO ALFREDO MEZA MEZA',
    rubroNomina: 'Horas Extras, Bonos de Productividad y Turnos Nocturnos',
    cuenta: '21050050',
    montoSistemasRRHH: 11300000,
    montoContabilidadSAP: 11300000,
    diferencia: 0,
    asociadosAfectados: 3500,
    periodo: 'Q2 2026',
    estatus: 'Conciliado',
    kpiScore: 3.0,
  },
  {
    id: 'ASOC-006',
    sociedad: 'LOGISTICA INTERNACIONAL LIVERPOOL S.A.',
    contralor: 'ARMANDO HERNANDEZ PEÑA',
    rubroNomina: 'Finiquitos y Liquidaciones en Tránsito Bancario',
    cuenta: '21050060',
    montoSistemasRRHH: 6400000,
    montoContabilidadSAP: 6380000,
    diferencia: 20000,
    asociadosAfectados: 48,
    periodo: 'Q2 2026',
    estatus: 'Ajuste en Tránsito',
    kpiScore: 2.8,
  },
  {
    id: 'ASOC-007',
    sociedad: 'SERVICIOS COMERCIALES LIVERPOOL S.A.',
    contralor: 'GUSTAVO ESPINOZA SANCHEZ',
    rubroNomina: 'Comisiones de Ventas y Crédito Departamental',
    cuenta: '21050070',
    montoSistemasRRHH: 18900000,
    montoContabilidadSAP: 18900000,
    diferencia: 0,
    asociadosAfectados: 5200,
    periodo: 'Q2 2026',
    estatus: 'Conciliado',
    kpiScore: 3.0,
  },
];

export const AsociadosSheet: React.FC = () => {
  const [selectedContralor, setSelectedContralor] = useState<string>('todos');
  const [selectedEstatus, setSelectedEstatus] = useState<string>('todos');

  const filteredData = useMemo(() => {
    return ASOCIADOS_DATA.filter((item) => {
      if (selectedContralor !== 'todos' && item.contralor !== selectedContralor) return false;
      if (selectedEstatus !== 'todos' && item.estatus !== selectedEstatus) return false;
      return true;
    });
  }, [selectedContralor, selectedEstatus]);

  const totales = useMemo(() => {
    return filteredData.reduce(
      (acc, cur) => ({
        montoRRHH: acc.montoRRHH + cur.montoSistemasRRHH,
        montoSAP: acc.montoSAP + cur.montoContabilidadSAP,
        diferencia: acc.diferencia + cur.diferencia,
        asociados: acc.asociados + cur.asociadosAfectados,
      }),
      { montoRRHH: 0, montoSAP: 0, diferencia: 0, asociados: 0 }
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
      'Concepto de Nómina / Asociados': d.rubroNomina,
      'Cuenta Contable': d.cuenta,
      'Monto Sistemas RRHH (MXN)': d.montoSistemasRRHH,
      'Monto Contabilidad SAP (MXN)': d.montoContabilidadSAP,
      'Diferencia (MXN)': d.diferencia,
      'Asociados Amparados': d.asociadosAfectados,
      'Periodo': d.periodo,
      'Estatus': d.estatus,
      'KPI Score': d.kpiScore,
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Asociados');
    XLSX.writeFile(wb, `HOJA_3_ASOCIADOS_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Banner de Identidad de Hoja 3 */}
      <div className="bg-white p-5 rounded-2xl border-2 border-pink-200/80 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase bg-[#8A185B] text-white">
              <Users className="w-3.5 h-3.5 text-pink-200" />
              Hoja 3 de 4 • Asociados
            </span>
            <span className="text-slate-400">•</span>
            <span className="text-xs font-bold text-[#8A185B]">Corte al 30 de Junio 2026</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
            Conciliación de Cuentas de Nómina y Asociados
          </h2>
          <p className="text-xs text-slate-600">
            Fondo de ahorro, préstamos al personal, retenciones de seguridad social (IMSS/INFONAVIT) e impuestos sobre nómina
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportExcel}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black bg-[#8A185B] hover:bg-[#681444] text-white shadow-xs transition-all cursor-pointer shrink-0 self-start md:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Exportar Hoja 3 (.xlsx)</span>
        </button>
      </div>

      {/* Tarjetas de Métricas de Asociados */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-pink-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">Monto Conciliado SAP</span>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 font-mono">
            {formatMXN(totales.montoSAP)}
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">{totales.asociados.toLocaleString('es-MX')} colaboradores amparados</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800">Tasa de Cuadratura RRHH vs SAP</span>
          <div className="text-xl sm:text-2xl font-black text-emerald-700 mt-1 font-mono">
            99.98%
          </div>
          <span className="text-[11px] text-emerald-600 mt-0.5 block">Sin desfases estructurales</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-pink-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#8A185B]">Diferencia Neta en Aclaración</span>
          <div className="text-xl sm:text-2xl font-black text-[#8A185B] mt-1 font-mono">
            {formatMXN(totales.diferencia)}
          </div>
          <span className="text-[11px] text-pink-700 mt-0.5 block">Tránsitos bancarios de cierre</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-800">Calificación KPI</span>
          <div className="text-xl sm:text-2xl font-black text-amber-700 mt-1 font-mono flex items-center gap-1.5">
            <span>{kpiPromedio}</span>
            <span className="text-xs text-slate-400 font-normal">/ 3.0</span>
          </div>
          <span className="text-[11px] text-emerald-700 font-bold mt-0.5 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Cumplimiento Excelente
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
            <option value="GUSTAVO ESPINOZA SANCHEZ">Gustavo Espinoza Sánchez</option>
            <option value="ELENA ORTIZ ALVAREZ">Elena Ortiz Álvarez</option>
            <option value="SERGIO ALFREDO MEZA MEZA">Sergio Alfredo Meza Meza</option>
            <option value="ARMANDO HERNANDEZ PEÑA">Armando Hernández Peña</option>
          </select>

          <select
            value={selectedEstatus}
            onChange={(e) => setSelectedEstatus(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#8A185B]"
          >
            <option value="todos">Todos los Estatus</option>
            <option value="Conciliado">Conciliado</option>
            <option value="En Aclaración">En Aclaración</option>
            <option value="Ajuste en Tránsito">Ajuste en Tránsito</option>
          </select>
        </div>

        <span className="text-xs font-bold text-slate-500">
          Mostrando {filteredData.length} conceptos de nómina
        </span>
      </div>

      {/* Tabla Detallada de Hoja 3 */}
      <div className="bg-white rounded-xl border border-pink-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#8A185B] text-white font-black uppercase text-[11px]">
              <tr>
                <th className="py-3 px-3">Sociedad & Contralor</th>
                <th className="py-3 px-3">Rubro de Nómina / Prestación</th>
                <th className="py-3 px-2 text-right">RRHH (SuccessFactors)</th>
                <th className="py-3 px-2 text-right">SAP ERP Financiero</th>
                <th className="py-3 px-2 text-right">Diferencia</th>
                <th className="py-3 px-2 text-center">Colaboradores</th>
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
                    <div className="font-bold text-slate-800">{row.rubroNomina}</div>
                    <div className="text-[10px] text-slate-500 font-mono">Cta: {row.cuenta} • {row.periodo}</div>
                  </td>

                  <td className="py-3 px-2 text-right font-mono text-slate-700">
                    {formatMXN(row.montoSistemasRRHH)}
                  </td>

                  <td className="py-3 px-2 text-right font-mono text-slate-900 font-bold">
                    {formatMXN(row.montoContabilidadSAP)}
                  </td>

                  <td className={`py-3 px-2 text-right font-mono font-black ${
                    row.diferencia > 0 ? 'text-rose-600 bg-rose-50/50' : 'text-emerald-700'
                  }`}>
                    {formatMXN(row.diferencia)}
                  </td>

                  <td className="py-3 px-2 text-center font-mono text-slate-700 font-bold">
                    {row.asociadosAfectados.toLocaleString('es-MX')}
                  </td>

                  <td className="py-3 px-2 text-center">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      row.estatus === 'Conciliado'
                        ? 'bg-emerald-100 text-emerald-800'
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
                  TOTAL GENERAL NÓMINA ({totales.asociados.toLocaleString('es-MX')} Asociados)
                </td>
                <td className="py-3 px-2 text-right font-mono text-slate-200">
                  {formatMXN(totales.montoRRHH)}
                </td>
                <td className="py-3 px-2 text-right font-mono text-white">
                  {formatMXN(totales.montoSAP)}
                </td>
                <td className="py-3 px-2 text-right font-mono text-amber-300">
                  {formatMXN(totales.diferencia)}
                </td>
                <td className="py-3 px-2 text-center font-mono">
                  {totales.asociados.toLocaleString('es-MX')}
                </td>
                <td className="py-3 px-2 text-center font-mono text-emerald-300" colSpan={2}>
                  Promedio KPI: {kpiPromedio} / 3.0
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
