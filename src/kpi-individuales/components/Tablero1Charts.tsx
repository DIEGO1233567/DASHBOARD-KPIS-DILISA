import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
  Legend,
  LineChart,
  Line,
  CartesianGrid,
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  Target,
  SlidersHorizontal,
} from 'lucide-react';

export interface Tablero1ChartsProps {
  chart1Period: 'kpi' | 'q1' | 'q2' | 'both';
  setChart1Period: (p: 'kpi' | 'q1' | 'q2' | 'both') => void;
  chart2Period: 'kpi' | 'q1' | 'q2' | 'both';
  setChart2Period: (p: 'kpi' | 'q1' | 'q2' | 'both') => void;
  kpiByAreaData: Array<{
    name: string;
    fullName: string;
    kpiGlobal: number;
    q1: number;
    q2: number;
    val: number;
    sociedadesCount: number;
    color: string;
    q1Color: string;
    q2Color: string;
  }>;
  kpiByContralorData: Array<{
    name: string;
    fullName: string;
    sociedadesCount: number;
    score: number;
    kpiGlobal: number;
    q1: number;
    q2: number;
    area: string;
    color: string;
  }>;
  currentKpiGlobal: string;
  selectedArea: string;
  onSelectArea: (area: string) => void;
  handleBarSelectArea: (area: string) => void;
  isRowActive: (area: string) => boolean;
  selectedContralor: string;
  setSelectedContralor: (contralor: string) => void;
  handleSelectContralor: (contralor: string) => void;
  selectedStatus: 'all' | 'cumplida' | 'seguimiento' | 'atencion';
  handleSelectStatus: (status: 'all' | 'cumplida' | 'seguimiento' | 'atencion') => void;
  statusCounts: { cumplida: number; seguimiento: number; atencion: number };
  getKpiStatusColor: (score: number) => string;
}

export const Tablero1Charts: React.FC<Tablero1ChartsProps> = ({
  chart1Period,
  setChart1Period,
  chart2Period,
  setChart2Period,
  kpiByAreaData,
  kpiByContralorData,
  currentKpiGlobal,
  selectedArea,
  onSelectArea,
  handleBarSelectArea,
  isRowActive,
  selectedContralor,
  setSelectedContralor,
  handleSelectContralor,
  selectedStatus,
  handleSelectStatus,
  statusCounts,
  getKpiStatusColor,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch" id="tablero-1-charts-grid">
      {/* Chart 1: Gráfica de Barras por Área Responsable con regla de colores 1.0-2.0 Rojo, 2.1-2.9 Ámbar, 3.0 Verde y botón por Q1 / Q2 */}
      <div className="bg-white rounded-2xl p-5 border-2 border-[#D4006E]/30 shadow-md flex flex-col justify-between h-full" id="grafica-kpi-global-areas">
        <div>
          <div className="flex flex-col gap-3 mb-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[21px] font-bold text-[#D4006E] flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#D4006E]" />
                <span>
                  {chart1Period === 'kpi' && 'KPI Global por Área Responsable'}
                  {chart1Period === 'q1' && 'Desempeño Periodo Q1 por Área'}
                  {chart1Period === 'q2' && 'Desempeño Periodo Q2 por Área'}
                  {chart1Period === 'both' && 'Comparativa por Periodo (Q1 y Q2) por Área'}
                </span>
              </h4>
            </div>

            {/* Botonera de periodo rápido */}
            <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-slate-100">
              <div className="flex items-center p-0.5 rounded-lg bg-pink-50 border border-pink-200 text-sm font-bold">
                <button
                  type="button"
                  onClick={() => setChart1Period('kpi')}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                    chart1Period === 'kpi'
                      ? 'bg-[#D4006E] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#D4006E]'
                  }`}
                >
                  KPI Global
                </button>
                <button
                  type="button"
                  onClick={() => setChart1Period('q1')}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                    chart1Period === 'q1'
                      ? 'bg-[#D4006E] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#D4006E]'
                  }`}
                >
                  Periodo Q1
                </button>
                <button
                  type="button"
                  onClick={() => setChart1Period('q2')}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                    chart1Period === 'q2'
                      ? 'bg-[#D4006E] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#D4006E]'
                  }`}
                >
                  Periodo Q2
                </button>
                <button
                  type="button"
                  disabled
                  title="Sin datos disponibles para Q3"
                  className="px-3 py-1 rounded-md transition-all opacity-40 cursor-not-allowed text-slate-400"
                >
                  Periodo Q3 (Sin datos)
                </button>
                <button
                  type="button"
                  disabled
                  title="Sin datos disponibles para Q4"
                  className="px-3 py-1 rounded-md transition-all opacity-40 cursor-not-allowed text-slate-400"
                >
                  Periodo Q4 (Sin datos)
                </button>
                <button
                  type="button"
                  onClick={() => setChart1Period('both')}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                    chart1Period === 'both'
                      ? 'bg-[#D4006E] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#D4006E]'
                  }`}
                >
                  Ambos (Q1 y Q2)
                </button>
              </div>

              {selectedArea && (
                <button
                  type="button"
                  onClick={() => onSelectArea('')}
                  className="text-sm px-3 py-1 bg-pink-100 hover:bg-pink-200 text-[#96004D] rounded-md font-semibold transition-colors cursor-pointer"
                  title="Restablecer filtro de área"
                >
                  Filtro: <strong>{selectedArea}</strong> &times;
                </button>
              )}
            </div>
          </div>

          {/* Semáforo bar legend */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 p-2.5 bg-pink-50/50 border border-pink-200 rounded-xl text-sm">
            <span className="font-bold text-[#96004D] flex items-center gap-1.5 text-xs uppercase tracking-wider">
              <Target className="w-4 h-4 text-[#D4006E]" />
              Semáforo KPI:
            </span>
            <div className="flex flex-wrap items-center gap-3.5 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-rose-700">
                <span className="w-3 h-3 rounded-full bg-rose-500 inline-block shadow-2xs" />
                1.0 - 2.0 (Rojo)
              </span>
              <span className="flex items-center gap-1.5 text-amber-700">
                <span className="w-3 h-3 rounded-full bg-amber-500 inline-block shadow-2xs" />
                2.1 - 2.9 (Ámbar)
              </span>
              <span className="flex items-center gap-1.5 text-emerald-700">
                <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block shadow-2xs" />
                3.0 (Verde)
              </span>
            </div>
          </div>

          <div className="h-[360px] lg:h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={kpiByAreaData}
                margin={{ top: 18, right: 15, left: -15, bottom: 35 }}
                onClick={(state: any) => {
                  if (state && state.activePayload && state.activePayload.length > 0) {
                    const payload = state.activePayload[0].payload;
                    const area = payload?.fullName || payload?.name;
                    if (area) handleBarSelectArea(area);
                  }
                }}
              >
                <XAxis 
                  dataKey="name" 
                  tick={{ fontSize: 20, fill: '#1e293b', fontWeight: 600, cursor: 'pointer' }} 
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={60}
                />
                <YAxis 
                  domain={[0, 3.5]} 
                  ticks={[0, 1.0, 2.0, 3.0]} 
                  tick={{ fontSize: 17, fill: '#64748b' }} 
                />
                <ReferenceLine 
                  y={3.0} 
                  stroke="#10b981" 
                  strokeDasharray="3 3" 
                  label={{ value: 'Meta: 3.0 pts', fill: '#059669', fontSize: 17, position: 'top' }} 
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0].payload;
                      const displayVal = chart1Period === 'q1' ? item.q1 : chart1Period === 'q2' ? item.q2 : item.kpiGlobal;
                      return (
                        <div className="bg-white p-3.5 rounded-xl shadow-xl border-2 border-[#0b244d]/20 text-sm space-y-2 z-50 min-w-[240px]">
                          <div className="space-y-1.5 text-slate-700">
                            <div className="flex justify-between items-start gap-2">
                              <span className="text-slate-500 font-medium shrink-0">Área responsable:</span>
                              <span className="font-bold text-[#071835] text-right text-[17px]">{item.fullName}</span>
                            </div>
                            <div className="flex justify-between items-center gap-2">
                              <span className="text-slate-500 font-medium">KPI:</span>
                              <div className="flex items-center gap-1.5">
                                <span 
                                  className="w-3 h-3 rounded-full shrink-0 shadow-2xs" 
                                  style={{ backgroundColor: getKpiStatusColor(displayVal) }} 
                                />
                                <strong className={`font-extrabold text-base ${
                                  displayVal <= 2.0 ? 'text-rose-600' : displayVal < 3.0 ? 'text-amber-600' : 'text-emerald-700'
                                }`}>
                                  {displayVal.toFixed(1)} / 3.0 pts
                                </strong>
                              </div>
                            </div>
                            <div className="flex justify-between items-center gap-2 pt-1.5 border-t border-slate-100">
                              <span className="text-slate-500 font-medium shrink-0">Sociedades vinculadas:</span>
                              <span className="font-bold text-[#071835] text-right">{item.sociedadesCount} soc.</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />

                {chart1Period === 'both' ? (
                  <>
                    <Legend wrapperStyle={{ fontSize: 16, paddingTop: 6 }} />
                    <Bar 
                      dataKey="q1" 
                      name="Periodo Q1" 
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                      cursor="pointer"
                      onClick={(entry: any) => {
                        const area = entry?.fullName || entry?.payload?.fullName || entry?.name;
                        if (area) handleBarSelectArea(area);
                      }}
                    >
                      {kpiByAreaData.map((entry, index) => (
                        <Cell 
                          key={`bar-q1-${index}`} 
                          fill={entry.q1Color} 
                          cursor="pointer"
                          onClick={() => handleBarSelectArea(entry.fullName)}
                          opacity={!selectedArea || isRowActive(entry.fullName) ? 1 : 0.45}
                          stroke={isRowActive(entry.fullName) ? '#0b244d' : 'transparent'}
                          strokeWidth={isRowActive(entry.fullName) ? 2.5 : 0}
                        />
                      ))}
                    </Bar>
                    <Bar 
                      dataKey="q2" 
                      name="Periodo Q2" 
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                      cursor="pointer"
                      onClick={(entry: any) => {
                        const area = entry?.fullName || entry?.payload?.fullName || entry?.name;
                        if (area) handleBarSelectArea(area);
                      }}
                    >
                      {kpiByAreaData.map((entry, index) => (
                        <Cell 
                          key={`bar-q2-${index}`} 
                          fill={entry.q2Color} 
                          cursor="pointer"
                          onClick={() => handleBarSelectArea(entry.fullName)}
                          opacity={!selectedArea || isRowActive(entry.fullName) ? 1 : 0.45}
                          stroke={isRowActive(entry.fullName) ? '#0b244d' : 'transparent'}
                          strokeWidth={isRowActive(entry.fullName) ? 2.5 : 0}
                        />
                      ))}
                    </Bar>
                  </>
                ) : (
                  <Bar 
                    dataKey="val" 
                    name={chart1Period === 'q1' ? 'Periodo Q1' : chart1Period === 'q2' ? 'Periodo Q2' : 'KPI Global'} 
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                    cursor="pointer"
                    onClick={(entry: any) => {
                      const area = entry?.fullName || entry?.payload?.fullName || entry?.name;
                      if (area) handleBarSelectArea(area);
                    }}
                  >
                    {kpiByAreaData.map((entry, index) => (
                      <Cell 
                        key={`bar-cell-${index}`} 
                        fill={entry.color} 
                        cursor="pointer"
                        onClick={() => handleBarSelectArea(entry.fullName)}
                        opacity={!selectedArea || isRowActive(entry.fullName) ? 1 : 0.45}
                        stroke={isRowActive(entry.fullName) ? '#0b244d' : 'transparent'}
                        strokeWidth={isRowActive(entry.fullName) ? 3 : 0}
                      />
                    ))}
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {kpiByAreaData.map((item) => {
              const displayVal = chart1Period === 'q1' ? item.q1 : chart1Period === 'q2' ? item.q2 : item.kpiGlobal;
              return (
                <button
                  key={item.fullName}
                  type="button"
                  onClick={() => handleBarSelectArea(item.fullName)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[17px] transition-colors cursor-pointer ${
                    isRowActive(item.fullName)
                      ? 'bg-pink-100 font-bold text-[#D4006E] ring-1 ring-[#D4006E]/40'
                      : 'hover:bg-pink-50/70 text-slate-700 font-medium'
                  }`}
                  title={`Filtrar matriz por ${item.fullName}`}
                >
                  <span className="w-3 h-3 rounded-full inline-block shrink-0 shadow-2xs" style={{ backgroundColor: getKpiStatusColor(displayVal) }} />
                  <span>{item.name}:</span>
                  <strong>{displayVal.toFixed(1)}</strong>
                </button>
              );
            })}
          </div>
          <span className="text-xs text-slate-400 shrink-0">
            {selectedArea ? `Filtrando: ${selectedArea}` : 'Haz clic en una barra para filtrar la matriz'}
          </span>
        </div>
      </div>

      {/* Columna Derecha: KPI Global (Promedio General) arriba + Gráfica KPI por Contralor abajo */}
      <div className="flex flex-col gap-6" id="tablero-1-right-column">
        {/* KPI Global Executive Metric con Semáforo Interactivo */}
        <div className="bg-white rounded-2xl p-5 border-2 border-[#D4006E]/25 shadow-md space-y-3.5" id="kpi-global-metric-card">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className={`p-3.5 rounded-2xl shrink-0 ${
                Number(currentKpiGlobal) >= 2.5 
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}>
                <Target className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-500 uppercase tracking-wider">
                    KPI Global {selectedArea ? `(${selectedArea})` : '(Promedio General)'}
                  </span>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    Number(currentKpiGlobal) >= 3.0
                      ? 'bg-emerald-100 text-emerald-800'
                      : Number(currentKpiGlobal) >= 2.0
                      ? 'bg-pink-100 text-[#96004D] font-extrabold'
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {Number(currentKpiGlobal) >= 3.0 ? 'Óptimo' : Number(currentKpiGlobal) >= 2.0 ? 'Aceptable' : 'En Atención'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-4xl font-black text-[#071835]">
                    {currentKpiGlobal}
                  </span>
                  <span className="text-sm font-semibold text-slate-400">/ 3.0 Meta</span>
                </div>
              </div>
            </div>

            <div className="w-full sm:w-60 shrink-0">
              <div className="flex justify-between items-center text-sm font-semibold text-slate-600 mb-1">
                <span>Eficacia y Cumplimiento</span>
                <span className="font-bold text-[#071835]">{Math.round((Number(currentKpiGlobal) / 3.0) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    Number(currentKpiGlobal) >= 2.5 ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.min(100, (Number(currentKpiGlobal) / 3.0) * 100)}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-xs text-slate-400 mt-1">
                <span>Escala 0.0 - 3.0 pts</span>
                <span>Meta: 3.0 pts</span>
              </div>
            </div>
          </div>

          {/* Botones de filtro rápido interactivo por Semáforo / Rango de Desempeño */}
          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-sm text-slate-500 font-bold">
              <SlidersHorizontal className="w-4 h-4 text-[#D4006E]" />
              <span>Filtrar matriz por estatus:</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {/* Meta Cumplida 3.0 Verde */}
              <button
                type="button"
                onClick={() => handleSelectStatus('cumplida')}
                className={`px-3 py-2 rounded-xl border text-sm font-bold transition-all flex items-center justify-between cursor-pointer ${
                  selectedStatus === 'cumplida'
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm ring-2 ring-emerald-300'
                    : 'bg-emerald-50 hover:bg-emerald-100/80 text-emerald-900 border-emerald-200'
                }`}
                title="Filtrar sociedades con Meta Cumplida (3.0 pts)"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${selectedStatus === 'cumplida' ? 'bg-white' : 'bg-emerald-500'}`} />
                  <span className="truncate">Cumplida (3.0)</span>
                </span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-extrabold shrink-0 ml-1 ${
                  selectedStatus === 'cumplida' ? 'bg-white/20 text-white' : 'bg-emerald-200/80 text-emerald-950'
                }`}>
                  {statusCounts.cumplida}
                </span>
              </button>

              {/* En Seguimiento 2.1 - 2.9 Ámbar */}
              <button
                type="button"
                onClick={() => handleSelectStatus('seguimiento')}
                className={`px-3 py-2 rounded-xl border text-sm font-bold transition-all flex items-center justify-between cursor-pointer ${
                  selectedStatus === 'seguimiento'
                    ? 'bg-amber-500 text-white border-amber-600 shadow-sm ring-2 ring-amber-300'
                    : 'bg-amber-50 hover:bg-amber-100/80 text-amber-900 border-amber-200'
                }`}
                title="Filtrar sociedades en Seguimiento (2.1 - 2.9 pts)"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${selectedStatus === 'seguimiento' ? 'bg-white' : 'bg-amber-500'}`} />
                  <span className="truncate">Seguimiento</span>
                </span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-extrabold shrink-0 ml-1 ${
                  selectedStatus === 'seguimiento' ? 'bg-white/20 text-white' : 'bg-amber-200/80 text-amber-950'
                }`}>
                  {statusCounts.seguimiento}
                </span>
              </button>

              {/* Requiere Atención 1.0 - 2.0 Rojo */}
              <button
                type="button"
                onClick={() => handleSelectStatus('atencion')}
                className={`px-3 py-2 rounded-xl border text-sm font-bold transition-all flex items-center justify-between cursor-pointer ${
                  selectedStatus === 'atencion'
                    ? 'bg-rose-600 text-white border-rose-700 shadow-sm ring-2 ring-rose-300'
                    : 'bg-rose-50 hover:bg-rose-100/80 text-rose-900 border-rose-200'
                }`}
                title="Filtrar sociedades que Requieren Atención (1.0 - 2.0 pts)"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${selectedStatus === 'atencion' ? 'bg-white' : 'bg-rose-500'}`} />
                  <span className="truncate">Atención</span>
                </span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-extrabold shrink-0 ml-1 ${
                  selectedStatus === 'atencion' ? 'bg-white/20 text-white' : 'bg-rose-200/80 text-rose-950'
                }`}>
                  {statusCounts.atencion}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Chart 2: Gráfica Lineal por Contralor con regla de colores 1.0-2.0 Rojo, 2.1-2.9 Ámbar, 3.0 Verde y botón por Q1 / Q2 / Ambos */}
        <div className="bg-white rounded-2xl p-5 border-2 border-[#D4006E]/30 shadow-md flex flex-col justify-between flex-1" id="grafica-lineal-contralores">
          <div>
            <div className="flex flex-col gap-3 mb-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[21px] font-bold text-[#D4006E] flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-[#D4006E]" />
                  <span>
                    {chart2Period === 'kpi' && 'KPI Global por Contralor Responsable'}
                    {chart2Period === 'q1' && 'KPI por Contralor (Periodo Q1)'}
                    {chart2Period === 'q2' && 'KPI por Contralor (Periodo Q2)'}
                    {chart2Period === 'both' && 'Comparativa por Periodo (Q1 y Q2) por Contralor'}
                  </span>
                </h4>
              </div>

              {/* Botonera de periodo rápido con botón "Ambos Q1 y Q2" */}
              <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-slate-100">
                <div className="flex items-center p-0.5 rounded-lg bg-pink-50 border border-pink-200 text-sm font-bold">
                  <button
                    type="button"
                    onClick={() => setChart2Period('kpi')}
                    className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                      chart2Period === 'kpi'
                        ? 'bg-[#D4006E] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#D4006E]'
                    }`}
                  >
                    KPI Global
                  </button>
                  <button
                    type="button"
                    onClick={() => setChart2Period('q1')}
                    className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                      chart2Period === 'q1'
                        ? 'bg-[#D4006E] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#D4006E]'
                    }`}
                  >
                    Periodo Q1
                  </button>
                  <button
                    type="button"
                    onClick={() => setChart2Period('q2')}
                    className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                      chart2Period === 'q2'
                        ? 'bg-[#D4006E] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#D4006E]'
                    }`}
                  >
                    Periodo Q2
                  </button>
                  <button
                    type="button"
                    disabled
                    title="Sin datos disponibles para Q3"
                    className="px-3 py-1 rounded-md transition-all opacity-40 cursor-not-allowed text-slate-400"
                  >
                    Periodo Q3 (Sin datos)
                  </button>
                  <button
                    type="button"
                    disabled
                    title="Sin datos disponibles para Q4"
                    className="px-3 py-1 rounded-md transition-all opacity-40 cursor-not-allowed text-slate-400"
                  >
                    Periodo Q4 (Sin datos)
                  </button>
                  <button
                    type="button"
                    onClick={() => setChart2Period('both')}
                    className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                      chart2Period === 'both'
                        ? 'bg-[#D4006E] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#D4006E]'
                    }`}
                  >
                    Ambos Q1 y Q2
                  </button>
                </div>

                {selectedContralor && (
                  <button
                    type="button"
                    onClick={() => setSelectedContralor('')}
                    className="text-sm px-3 py-1 bg-pink-100 hover:bg-pink-200 text-[#96004D] rounded-md font-semibold transition-colors cursor-pointer"
                    title="Restablecer filtro de contralor"
                  >
                    Filtro: <strong>{selectedContralor}</strong> &times;
                  </button>
                )}
              </div>
            </div>

            {/* Semáforo bar legend */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 p-2.5 bg-pink-50/50 border border-pink-200 rounded-xl text-sm">
              <span className="font-bold text-[#96004D] flex items-center gap-1.5 text-xs uppercase tracking-wider">
                <Target className="w-4 h-4 text-[#D4006E]" />
                Semáforo KPI:
              </span>
              <div className="flex flex-wrap items-center gap-3.5 text-xs font-bold">
                <span className="flex items-center gap-1.5 text-rose-700">
                  <span className="w-3 h-3 rounded-full bg-rose-500 inline-block shadow-2xs" />
                  1.0 - 2.0 (Rojo)
                </span>
                <span className="flex items-center gap-1.5 text-amber-700">
                  <span className="w-3 h-3 rounded-full bg-amber-500 inline-block shadow-2xs" />
                  2.1 - 2.9 (Ámbar)
                </span>
                <span className="flex items-center gap-1.5 text-emerald-700">
                  <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block shadow-2xs" />
                  3.0 (Verde)
                </span>
              </div>
            </div>

            <div className="h-80 w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={kpiByContralorData}
                  margin={{ top: 20, right: 25, bottom: 25, left: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 15, fill: '#071835', fontWeight: 600 }}
                    interval={0}
                    angle={-18}
                    textAnchor="end"
                    height={72}
                  />
                  <YAxis
                    domain={[1.0, 3.2]}
                    ticks={[1.0, 1.5, 2.0, 2.5, 3.0]}
                    tick={{ fontSize: 14, fill: '#64748b', fontWeight: 600 }}
                    tickFormatter={(val) => val.toFixed(1)}
                    unit=" pts"
                  />
                  <ReferenceLine
                    y={3.0}
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                    label={{
                      value: 'Meta: 3.0 pts',
                      position: 'top',
                      fill: '#047857',
                      fontSize: 14,
                      fontWeight: 700,
                    }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="bg-white p-3.5 rounded-xl shadow-xl border-2 border-[#0b244d]/20 text-sm space-y-2 z-50 min-w-[250px]">
                            <div className="space-y-1 text-slate-700">
                              <div className="flex justify-between items-start gap-2">
                                <span className="text-slate-500 font-medium shrink-0">Área:</span>
                                <span className="font-bold text-[#071835] text-right text-[17px]">{item.area}</span>
                              </div>
                              <div className="flex justify-between items-start gap-2">
                                <span className="text-slate-500 font-medium shrink-0">Contralor:</span>
                                <span className="font-bold text-[#071835] text-right text-[17px]">{item.fullName}</span>
                              </div>
                              <div className="flex justify-between items-center gap-2">
                                <span className="text-slate-500 font-medium shrink-0">Sociedades:</span>
                                <span className="font-bold text-slate-800">{item.sociedadesCount}</span>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 space-y-1.5">
                              {chart2Period === 'both' ? (
                                <>
                                  <div className="flex justify-between items-center text-sm">
                                    <span className="flex items-center gap-1.5 font-bold text-blue-700">
                                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
                                      Periodo Q1:
                                    </span>
                                    <span className="font-extrabold text-blue-900">{item.q1.toFixed(1)} / 3.0</span>
                                  </div>
                                  <div className="flex justify-between items-center text-sm">
                                    <span className="flex items-center gap-1.5 font-bold text-purple-700">
                                      <span className="w-2.5 h-2.5 rounded-full bg-purple-600 inline-block" />
                                      Periodo Q2:
                                    </span>
                                    <span className="font-extrabold text-purple-900">{item.q2.toFixed(1)} / 3.0</span>
                                  </div>
                                  <div className="flex justify-between items-center text-sm pt-1 border-t border-slate-100 font-bold">
                                    <span className="text-slate-600">KPI Global:</span>
                                    <span className="font-black text-[#071835]">{item.kpiGlobal.toFixed(1)} / 3.0</span>
                                  </div>
                                </>
                              ) : (
                                <div className="flex justify-between items-center gap-2">
                                  <span className="text-slate-500 font-medium">
                                    {chart2Period === 'q1' ? 'Q1' : chart2Period === 'q2' ? 'Q2' : 'KPI Global'}:
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="w-3 h-3 rounded-full shrink-0 shadow-2xs"
                                      style={{ backgroundColor: item.color }}
                                    />
                                    <strong
                                      className={`font-extrabold text-base ${
                                        item.score <= 2.0
                                          ? 'text-rose-600'
                                          : item.score < 3.0
                                          ? 'text-amber-600'
                                          : 'text-emerald-700'
                                      }`}
                                    >
                                      {item.score.toFixed(1)} / 3.0 pts
                                    </strong>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />

                  {chart2Period === 'both' ? (
                    <>
                      <Legend
                        verticalAlign="top"
                        align="right"
                        wrapperStyle={{ paddingBottom: 8, fontSize: 13, fontWeight: 700 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="q1"
                        name="Periodo Q1"
                        stroke="#2563eb"
                        strokeWidth={3}
                        dot={{ r: 6, fill: '#2563eb', strokeWidth: 2, stroke: '#ffffff' }}
                        activeDot={{ r: 8, fill: '#1d4ed8' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="q2"
                        name="Periodo Q2"
                        stroke="#7c3aed"
                        strokeWidth={3}
                        dot={{ r: 6, fill: '#7c3aed', strokeWidth: 2, stroke: '#ffffff' }}
                        activeDot={{ r: 8, fill: '#6d28d9' }}
                      />
                    </>
                  ) : chart2Period === 'q1' ? (
                    <Line
                      type="monotone"
                      dataKey="q1"
                      name="Periodo Q1"
                      stroke="#2563eb"
                      strokeWidth={3.5}
                      dot={{ r: 6, fill: '#2563eb', strokeWidth: 2, stroke: '#ffffff' }}
                      activeDot={{ r: 8, fill: '#1d4ed8' }}
                    />
                  ) : chart2Period === 'q2' ? (
                    <Line
                      type="monotone"
                      dataKey="q2"
                      name="Periodo Q2"
                      stroke="#7c3aed"
                      strokeWidth={3.5}
                      dot={{ r: 6, fill: '#7c3aed', strokeWidth: 2, stroke: '#ffffff' }}
                      activeDot={{ r: 8, fill: '#6d28d9' }}
                    />
                  ) : (
                    <Line
                      type="monotone"
                      dataKey="kpiGlobal"
                      name="KPI Global"
                      stroke="#D4006E"
                      strokeWidth={3.5}
                      dot={{ r: 6, fill: '#D4006E', strokeWidth: 2, stroke: '#ffffff' }}
                      activeDot={{ r: 8, fill: '#B0005B' }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Quick filter chips for Contralores */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 border-t border-slate-100 pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5 max-h-24 overflow-y-auto pr-1">
              {kpiByContralorData.map((item) => {
                const isSelected = selectedContralor.toLowerCase() === item.fullName.toLowerCase();
                const displayScore = chart2Period === 'both' 
                  ? `Q1: ${item.q1.toFixed(1)} | Q2: ${item.q2.toFixed(1)}` 
                  : `${item.score.toFixed(1)}`;

                return (
                  <button
                    key={item.fullName}
                    type="button"
                    onClick={() => handleSelectContralor(item.fullName)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[17px] transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-pink-100 font-bold text-[#96004D] ring-1 ring-[#D4006E]'
                        : 'hover:bg-pink-50/70 text-slate-700 font-medium'
                    }`}
                    title={`Filtrar por contralor ${item.fullName} (${item.score.toFixed(1)} pts - ${item.sociedadesCount} soc.)`}
                  >
                    <span className="w-3 h-3 rounded-full inline-block shrink-0 shadow-2xs" style={{ backgroundColor: item.color }} />
                    <span className="truncate max-w-[140px]">{item.name}:</span>
                    <strong>{displayScore}</strong>
                  </button>
                );
              })}
            </div>
            <span className="text-xs text-slate-400 shrink-0">
              {selectedContralor ? `Filtrando: ${selectedContralor}` : 'Haz clic para filtrar'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
