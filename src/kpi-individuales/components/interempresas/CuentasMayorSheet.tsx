import React, { useState, useMemo } from 'react';
import { BookOpen, Download, Filter, CheckCircle2, AlertTriangle, AlertCircle, FileSpreadsheet, Layers, ShieldAlert, DollarSign } from 'lucide-react';
import * as XLSX from 'xlsx';
import { getKpiSemaforo } from '../../utils/kpiFormatters';

interface CuentaMayorItem {
  id: string;
  sociedad: string;
  contralor: string;
  cuenta: string;
  nombreCuenta: string;
  tipoCuenta: 'Activo Circulante' | 'Pasivo a Corto Plazo' | 'Cuentas Transitorias' | 'Provisiones';
  saldoTotal: number;
  partidasAbiertas: number;
  partidasMayor90dias: number;
  importeRiesgo: number;
  estatusDepuracion: 'Al corriente' | 'En Depuración' | 'Riesgo Moderado' | 'Atención Inmediata';
  kpiScore: number;
}

const CUENTAS_MAYOR_DATA: CuentaMayorItem[] = [
  {
    id: 'MAYOR-001',
    sociedad: 'EL PUERTO DE LIVERPOOL S.A.B. DE C.V.',
    contralor: 'ARMANDO HERNANDEZ PEÑA',
    cuenta: '11090100',
    nombreCuenta: 'Cuentas Transitorias de Cobros Terminales POS Bancarias',
    tipoCuenta: 'Cuentas Transitorias',
    saldoTotal: 27600000,
    partidasAbiertas: 38,
    partidasMayor90dias: 2,
    importeRiesgo: 420000,
    estatusDepuracion: 'Al corriente',
    kpiScore: 2.8,
  },
  {
    id: 'MAYOR-002',
    sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.',
    contralor: 'ARMANDO HERNANDEZ PEÑA',
    cuenta: '21010500',
    nombreCuenta: 'Acreedores Diversos y Provisiones de Operación Logística',
    tipoCuenta: 'Pasivo a Corto Plazo',
    saldoTotal: 19400000,
    partidasAbiertas: 29,
    partidasMayor90dias: 3,
    importeRiesgo: 680000,
    estatusDepuracion: 'En Depuración',
    kpiScore: 2.6,
  },
  {
    id: 'MAYOR-003',
    sociedad: 'SUBURBIA S. DE R.L. DE C.V.',
    contralor: 'ELENA ORTIZ ALVAREZ',
    cuenta: '11070200',
    nombreCuenta: 'Anticipos Operativos a Prestadores de Servicios Locales',
    tipoCuenta: 'Activo Circulante',
    saldoTotal: 11800000,
    partidasAbiertas: 22,
    partidasMayor90dias: 4,
    importeRiesgo: 890000,
    estatusDepuracion: 'En Depuración',
    kpiScore: 2.5,
  },
  {
    id: 'MAYOR-004',
    sociedad: 'OPERADORA LIVERPOOL S.A. DE C.V.',
    contralor: 'ELENA ORTIZ ALVAREZ',
    cuenta: '11050400',
    nombreCuenta: 'Partidas en Conciliación Bancaria Mayor a 30 Días',
    tipoCuenta: 'Cuentas Transitorias',
    saldoTotal: 34500000,
    partidasAbiertas: 45,
    partidasMayor90dias: 1,
    importeRiesgo: 210000,
    estatusDepuracion: 'Al corriente',
    kpiScore: 2.9,
  },
  {
    id: 'MAYOR-005',
    sociedad: 'BODEGAS LIVERPOOL S.A. DE C.V.',
    contralor: 'SERGIO ALFREDO MEZA MEZA',
    cuenta: '21030100',
    nombreCuenta: 'Provisiones de Mantenimiento y Servicios Generales por Amortizar',
    tipoCuenta: 'Provisiones',
    saldoTotal: 8900000,
    partidasAbiertas: 15,
    partidasMayor90dias: 0,
    importeRiesgo: 0,
    estatusDepuracion: 'Al corriente',
    kpiScore: 3.0,
  },
  {
    id: 'MAYOR-006',
    sociedad: 'LOGISTICA INTERNACIONAL LIVERPOOL S.A.',
    contralor: 'ARMANDO HERNANDEZ PEÑA',
    cuenta: '11080900',
    nombreCuenta: 'Depósitos en Garantía Arrendadoras y Agencias Aduanales',
    tipoCuenta: 'Activo Circulante',
    saldoTotal: 14200000,
    partidasAbiertas: 18,
    partidasMayor90dias: 5,
    importeRiesgo: 1250000,
    estatusDepuracion: 'Riesgo Moderado',
    kpiScore: 2.3,
  },
  {
    id: 'MAYOR-007',
    sociedad: 'SERVICIOS COMERCIALES LIVERPOOL S.A.',
    contralor: 'GUSTAVO ESPINOZA SANCHEZ',
    cuenta: '21080200',
    nombreCuenta: 'Retenciones y Contribuciones por Enterar Diversas',
    tipoCuenta: 'Pasivo a Corto Plazo',
    saldoTotal: 9600000,
    partidasAbiertas: 14,
    partidasMayor90dias: 1,
    importeRiesgo: 180000,
    estatusDepuracion: 'Al corriente',
    kpiScore: 2.9,
  },
];

export const CuentasMayorSheet: React.FC = () => {
  const [selectedContralor, setSelectedContralor] = useState<string>('todos');
  const [selectedTipo, setSelectedTipo] = useState<string>('todos');

  const filteredData = useMemo(() => {
    return CUENTAS_MAYOR_DATA.filter((item) => {
      if (selectedContralor !== 'todos' && item.contralor !== selectedContralor) return false;
      if (selectedTipo !== 'todos' && item.tipoCuenta !== selectedTipo) return false;
      return true;
    });
  }, [selectedContralor, selectedTipo]);

  const totales = useMemo(() => {
    return filteredData.reduce(
      (acc, cur) => ({
        saldoTotal: acc.saldoTotal + cur.saldoTotal,
        partidas: acc.partidas + cur.partidasAbiertas,
        partidas90: acc.partidas90 + cur.partidasMayor90dias,
        importeRiesgo: acc.importeRiesgo + cur.importeRiesgo,
      }),
      { saldoTotal: 0, partidas: 0, partidas90: 0, importeRiesgo: 0 }
    );
  }, [filteredData]);

  const kpiPromedio = filteredData.length > 0
    ? (filteredData.reduce((acc, c) => acc + c.kpiScore, 0) / filteredData.length).toFixed(1)
    : '2.6';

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
      'No. Cuenta Mayor': d.cuenta,
      'Descripción de la Cuenta': d.nombreCuenta,
      'Tipo de Cuenta': d.tipoCuenta,
      'Saldo Total Libros (MXN)': d.saldoTotal,
      'Partidas Abiertas': d.partidasAbiertas,
      'Partidas > 90 Días': d.partidasMayor90dias,
      'Importe en Riesgo (MXN)': d.importeRiesgo,
      'Estatus Depuración': d.estatusDepuracion,
      'KPI Score': d.kpiScore,
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Cuentas de Mayor');
    XLSX.writeFile(wb, `HOJA_4_CUENTAS_DE_MAYOR_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Banner de Identidad de Hoja 4 */}
      <div className="bg-white p-5 rounded-2xl border-2 border-pink-200/80 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase bg-[#8A185B] text-white">
              <BookOpen className="w-3.5 h-3.5 text-pink-200" />
              Hoja 4 de 4 • Cuentas de Mayor
            </span>
            <span className="text-slate-400">•</span>
            <span className="text-xs font-bold text-[#8A185B]">Corte al 30 de Junio 2026</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
            Monitoreo y Depuración de Cuentas de Mayor
          </h2>
          <p className="text-xs text-slate-600">
            Control de partidas abiertas, cuentas transitorias, depuración de pasivos y anticipos operativos en SAP ERP
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportExcel}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black bg-[#8A185B] hover:bg-[#681444] text-white shadow-xs transition-all cursor-pointer shrink-0 self-start md:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Exportar Hoja 4 (.xlsx)</span>
        </button>
      </div>

      {/* Tarjetas de Métricas de Cuentas de Mayor */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-pink-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">Saldo Total en Libros</span>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 font-mono">
            {formatMXN(totales.saldoTotal)}
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">{filteredData.length} cuentas clave monitoreadas</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-pink-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#8A185B]">Partidas Abiertas Totales</span>
          <div className="text-xl sm:text-2xl font-black text-[#8A185B] mt-1 font-mono">
            {totales.partidas} partidas
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">En proceso regular de depuración</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-rose-800">Partidas &gt; 90 Días</span>
          <div className="text-xl sm:text-2xl font-black text-rose-700 mt-1 font-mono">
            {totales.partidas90} partidas
          </div>
          <span className="text-[11px] text-rose-600 mt-0.5 block">Riesgo: {formatMXN(totales.importeRiesgo)}</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-800">Calificación Promedio KPI</span>
          <div className="text-xl sm:text-2xl font-black text-amber-700 mt-1 font-mono flex items-center gap-1.5">
            <span>{kpiPromedio}</span>
            <span className="text-xs text-slate-400 font-normal">/ 3.0</span>
          </div>
          <span className="text-[11px] text-amber-700 font-bold mt-0.5 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-amber-600" />
            Nivel de atención preventivo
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
            <option value="ARMANDO HERNANDEZ PEÑA">Armando Hernández Peña</option>
            <option value="ELENA ORTIZ ALVAREZ">Elena Ortiz Álvarez</option>
            <option value="SERGIO ALFREDO MEZA MEZA">Sergio Alfredo Meza Meza</option>
            <option value="GUSTAVO ESPINOZA SANCHEZ">Gustavo Espinoza Sánchez</option>
          </select>

          <select
            value={selectedTipo}
            onChange={(e) => setSelectedTipo(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#8A185B]"
          >
            <option value="todos">Todos los Tipos de Cuenta</option>
            <option value="Cuentas Transitorias">Cuentas Transitorias</option>
            <option value="Activo Circulante">Activo Circulante</option>
            <option value="Pasivo a Corto Plazo">Pasivo a Corto Plazo</option>
            <option value="Provisiones">Provisiones</option>
          </select>
        </div>

        <span className="text-xs font-bold text-slate-500">
          Mostrando {filteredData.length} cuentas de balance
        </span>
      </div>

      {/* Tabla Detallada de Hoja 4 */}
      <div className="bg-white rounded-xl border border-pink-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#8A185B] text-white font-black uppercase text-[11px]">
              <tr>
                <th className="py-3 px-3">Sociedad & Contralor</th>
                <th className="py-3 px-3">Cuenta de Mayor & Descripción</th>
                <th className="py-3 px-2">Tipo Cuenta</th>
                <th className="py-3 px-2 text-right">Saldo en Libros</th>
                <th className="py-3 px-2 text-center">Partidas Abiertas</th>
                <th className="py-3 px-2 text-center">&gt; 90 Días</th>
                <th className="py-3 px-2 text-right">Monto en Riesgo</th>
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
                    <div className="font-mono font-black text-[#8A185B]">{row.cuenta}</div>
                    <div className="font-bold text-slate-800 line-clamp-1">{row.nombreCuenta}</div>
                  </td>

                  <td className="py-3 px-2">
                    <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                      {row.tipoCuenta}
                    </span>
                  </td>

                  <td className="py-3 px-2 text-right font-mono text-slate-900 font-bold">
                    {formatMXN(row.saldoTotal)}
                  </td>

                  <td className="py-3 px-2 text-center font-mono font-bold text-slate-700">
                    {row.partidasAbiertas}
                  </td>

                  <td className={`py-3 px-2 text-center font-mono font-black ${
                    row.partidasMayor90dias > 0 ? 'text-rose-600 bg-rose-50/50' : 'text-slate-400'
                  }`}>
                    {row.partidasMayor90dias}
                  </td>

                  <td className={`py-3 px-2 text-right font-mono font-bold ${
                    row.importeRiesgo > 0 ? 'text-rose-700 bg-rose-50/30' : 'text-slate-400'
                  }`}>
                    {formatMXN(row.importeRiesgo)}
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
                <td className="py-3 px-3 uppercase" colSpan={3}>
                  TOTAL CONSOLIDADO ({filteredData.length} Cuentas)
                </td>
                <td className="py-3 px-2 text-right font-mono text-white">
                  {formatMXN(totales.saldoTotal)}
                </td>
                <td className="py-3 px-2 text-center font-mono text-pink-200">
                  {totales.partidas} part.
                </td>
                <td className="py-3 px-2 text-center font-mono text-rose-300">
                  {totales.partidas90} part.
                </td>
                <td className="py-3 px-2 text-right font-mono text-rose-300">
                  {formatMXN(totales.importeRiesgo)}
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
