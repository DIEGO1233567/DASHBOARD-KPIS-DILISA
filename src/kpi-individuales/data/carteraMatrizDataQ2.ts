export interface PeriodoData {
  creditoLiverpool: number | null | '-';
  visaLiverpool: number | null | '-';
  visaSbb: number | null | '-';
  creditoSbb: number | null | '-';
  minipagos: number | null | '-';
  total: number | null | '-';
}

export interface MatrizCreditoRowQ2 {
  id: string;
  concepto: string;
  abril: PeriodoData;
  mayo: PeriodoData;
  junio: PeriodoData;
  promedioQ2?: number | null | '-';
  rowType?: 'sistema_credito' | 'partidas_header' | 'detail' | 'total_sistema' | 'tarjeta_garantizada' | 'saldo_sap' | 'diferencia';
}

export const MATRIZ_CREDITO_ROWS_Q2: MatrizCreditoRowQ2[] = [
  // 1. SALDO DE CREDITO (Fila destacada en rosa claro)
  {
    id: 'saldo-de-credito-q2',
    concepto: 'SALDO DE CREDITO',
    abril: {
      creditoLiverpool: 50700436269.69,
      visaLiverpool: 16693789543.30,
      visaSbb: 959648804.97,
      creditoSbb: 3615264747.43,
      minipagos: 134743333.18,
      total: 72103882699.00,
    },
    mayo: {
      creditoLiverpool: 52102831692.48,
      visaLiverpool: 16991794246.69,
      visaSbb: 1005510033.78,
      creditoSbb: 3714076397.13,
      minipagos: 139434097.10,
      total: 73953646467.18,
    },
    junio: {
      creditoLiverpool: 53181694425.38,
      visaLiverpool: 17302633701.71,
      visaSbb: 1046416370.08,
      creditoSbb: 3735853450.40,
      minipagos: 142356215.60,
      total: 75408954163.17,
    },
    promedioQ2: 73822161109.78,
    rowType: 'sistema_credito'
  },
  // 2. PARTIDAS EN CONCILIACIÓN (Fila de agrupación / resumen)
  {
    id: 'partidas-conciliacion-q2',
    concepto: 'PARTIDAS EN CONCILIACIÓN',
    abril: {
      creditoLiverpool: -12546616.29,
      visaLiverpool: -3023960.97,
      visaSbb: -88957.39,
      creditoSbb: -1954757.31,
      minipagos: -28378.93,
      total: -17642670.89,
    },
    mayo: {
      creditoLiverpool: -12694687.86,
      visaLiverpool: -4846880.47,
      visaSbb: -254735.97,
      creditoSbb: -2914312.08,
      minipagos: -24165.62,
      total: -20734782.00,
    },
    junio: {
      creditoLiverpool: -13701189.36,
      visaLiverpool: -4648284.35,
      visaSbb: -50484.69,
      creditoSbb: -2351343.84,
      minipagos: -51697.47,
      total: -20802999.71,
    },
    promedioQ2: -19726818,
    rowType: 'partidas_header'
  },
  // 3. TOTAL REJECT RE-ENTRY R-15
  {
    id: 'reject-reentry-r15-q2',
    concepto: 'TOTAL REJECT RE-ENTRY R-15',
    abril: {
      creditoLiverpool: -10182006.84,
      visaLiverpool: -3225830.39,
      visaSbb: -181662.74,
      creditoSbb: -2171605.40,
      minipagos: -39418.03,
      total: -15800523.40,
    },
    mayo: {
      creditoLiverpool: -19231598.98,
      visaLiverpool: -5430317.33,
      visaSbb: -287580.67,
      creditoSbb: -3049336.97,
      minipagos: -35831.90,
      total: -28034665.85,
    },
    junio: {
      creditoLiverpool: -11270486.83,
      visaLiverpool: -4133295.25,
      visaSbb: -81608.08,
      creditoSbb: -2054494.37,
      minipagos: -23362.01,
      total: -17563246.54,
    },
    promedioQ2: -20466145.26,
    rowType: 'detail'
  },
  // 4. REJECT RE-ENTRY BATCHES ASMW Y GENERADOS R15
  {
    id: 'reject-reentry-batches-asmw-q2',
    concepto: 'REJECT RE-ENTRY BATCHES ASMW Y GENERADOS R15',
    abril: {
      creditoLiverpool: 228711.82,
      visaLiverpool: 419635.67,
      visaSbb: 15566.64,
      creditoSbb: 1107.00,
      minipagos: 10897.00,
      total: 675918.13,
    },
    mayo: {
      creditoLiverpool: 320726.87,
      visaLiverpool: 572553.39,
      visaSbb: 32844.80,
      creditoSbb: 2243.42,
      minipagos: 8967.00,
      total: 937335.48,
    },
    junio: {
      creditoLiverpool: 228207.19,
      visaLiverpool: 343891.70,
      visaSbb: 21323.59,
      creditoSbb: 2243.42,
      minipagos: -36665.46,
      total: 559000.44,
    },
    promedioQ2: 724085,
    rowType: 'detail'
  },
  // 5. TOTAL WAREHOUSED TRANSACTIONS R-33
  {
    id: 'warehoused-transactions-r33-q2',
    concepto: 'TOTAL WAREHOUSED TRANSACTIONS R-33',
    abril: {
      creditoLiverpool: -3323220.50,
      visaLiverpool: -221689.25,
      visaSbb: 77138.71,
      creditoSbb: 225432.54,
      minipagos: 142.20,
      total: -3242196.30,
    },
    mayo: {
      creditoLiverpool: 5435455.78,
      visaLiverpool: 4286.47,
      visaSbb: 0.00,
      creditoSbb: 145547.85,
      minipagos: 2699.38,
      total: 5587989.48,
    },
    junio: {
      creditoLiverpool: -3557846.21,
      visaLiverpool: -861229.80,
      visaSbb: 9799.80,
      creditoSbb: -286648.55,
      minipagos: 8330.00,
      total: -4687594.76,
    },
    promedioQ2: -780601,
    rowType: 'detail'
  },
  // 6. R-15 ASMW Y GENERADOS
  {
    id: 'r15-asmw-generados-q2',
    concepto: 'R-15 ASMW Y GENERADOS',
    abril: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    mayo: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    junio: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    promedioQ2: '-',
    rowType: 'detail'
  },
  // 7. ASMW RECHAZADO
  {
    id: 'asmw-rechazado-q2',
    concepto: 'ASMW RECHAZADO',
    abril: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    mayo: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    junio: {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    promedioQ2: '-',
    rowType: 'detail'
  },
  // 8. ESTACIONAMIENTOS
  {
    id: 'estacionamientos-q2',
    concepto: 'ESTACIONAMIENTOS',
    abril: {
      creditoLiverpool: 17194.00,
      visaLiverpool: 3985.00,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 21179.00,
    },
    mayo: {
      creditoLiverpool: 23082.00,
      visaLiverpool: 6659.00,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 29741.00,
    },
    junio: {
      creditoLiverpool: 13436.00,
      visaLiverpool: 2411.00,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 15847.00,
    },
    promedioQ2: 22256,
    rowType: 'detail'
  },
  // 9. CORRECCIÓN A CUENTAS CLIENTES POR DIF EN BOLETA
  {
    id: 'correccion-boleta-q2',
    concepto: 'CORRECCIÓN A CUENTAS CLIENTES POR DIF EN BOLETA',
    abril: {
      creditoLiverpool: 0.00,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    mayo: {
      creditoLiverpool: 0.00,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    junio: {
      creditoLiverpool: 0.00,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 0.00,
    },
    promedioQ2: '-',
    rowType: 'detail'
  },
  // 10. ENTRADAS Y SALIDAS WB (PDM)
  {
    id: 'entradas-salidas-wb-q2',
    concepto: 'ENTRADAS Y SALIDAS WB (PDM)',
    abril: {
      creditoLiverpool: 751339.08,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 751339.08,
    },
    mayo: {
      creditoLiverpool: 722126.26,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 722126.26,
    },
    junio: {
      creditoLiverpool: 1039992.21,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: 1039992.21,
    },
    promedioQ2: 837819,
    rowType: 'detail'
  },
  // 11. PARTIDAS EN CONCILIACIÓN CONTROL DE INGRESOS
  {
    id: 'control-ingresos-q2',
    concepto: 'PARTIDAS EN CONCILIACIÓN CONTROL DE INGRESOS',
    abril: {
      creditoLiverpool: -38633.85,
      visaLiverpool: -62.00,
      visaSbb: 0.00,
      creditoSbb: -9691.45,
      minipagos: -0.10,
      total: -48387.40,
    },
    mayo: {
      creditoLiverpool: 35520.21,
      visaLiverpool: -62.00,
      visaSbb: -0.10,
      creditoSbb: -12766.38,
      minipagos: -0.10,
      total: 22691.63,
    },
    junio: {
      creditoLiverpool: -154491.72,
      visaLiverpool: -62.00,
      visaSbb: 0.00,
      creditoSbb: -12444.34,
      minipagos: 0.00,
      total: -166998.06,
    },
    promedioQ2: -64231,
    rowType: 'detail'
  },
  // 12. TOTAL SISTEMA CRÉDITO (Fila rosa claro)
  {
    id: 'total-sistema-credito-q2',
    concepto: 'TOTAL SISTEMA CRÉDITO',
    abril: {
      creditoLiverpool: 50548736803.00,
      visaLiverpool: 16690765582.00,
      visaSbb: 959559847.60,
      creditoSbb: 3613309990.00,
      minipagos: 134714954.30,
      total: 71947087178.15,
    },
    mayo: {
      creditoLiverpool: 51951145827.81,
      visaLiverpool: 16986947366.22,
      visaSbb: 1005255297.81,
      creditoSbb: 3711162085.05,
      minipagos: 139409931.48,
      total: 73793920508.37,
    },
    junio: {
      creditoLiverpool: 53027513722.05,
      visaLiverpool: 17297985417.36,
      visaSbb: 1046365885.39,
      creditoSbb: 3733502106.56,
      minipagos: 142304518.13,
      total: 75247671649.49,
    },
    promedioQ2: 73662893112.00,
    rowType: 'total_sistema'
  },
  // TARJETA GARANTIZADA
  {
    id: 'tarjeta-garantizada-q2',
    concepto: 'TARJETA GARANTIZADA',
    abril: {
      creditoLiverpool: -139152849.97,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: -139152849.97,
    },
    mayo: {
      creditoLiverpool: -138991176.81,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: -138991176.81,
    },
    junio: {
      creditoLiverpool: -140479513.97,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: -140479513.97,
    },
    promedioQ2: -140479513.97,
    rowType: 'tarjeta_garantizada'
  },
  // 13. SALDO CONTABILIDAD (SAP) (Fila rosa claro)
  {
    id: 'saldo-contabilidad-sap-q2',
    concepto: 'SALDO CONTABILIDAD (SAP)',
    abril: {
      creditoLiverpool: 50548736803.43,
      visaLiverpool: 16690765582.33,
      visaSbb: 959559847.58,
      creditoSbb: 3613309990.12,
      minipagos: 134714954.25,
      total: 71947087177.71,
    },
    mayo: {
      creditoLiverpool: 51951145827.81,
      visaLiverpool: 16986947366.22,
      visaSbb: 1005255297.81,
      creditoSbb: 3711162085.05,
      minipagos: 139409931.48,
      total: 73793920508.37,
    },
    junio: {
      creditoLiverpool: 53027513722.05,
      visaLiverpool: 17297985417.36,
      visaSbb: 1046365885.39,
      creditoSbb: 3733502106.56,
      minipagos: 142304518.13,
      total: 75247671649.49,
    },
    promedioQ2: 73662893111.86,
    rowType: 'saldo_sap'
  },
  // 14. DIFERENCIA
  {
    id: 'diferencia-q2',
    concepto: 'DIFERENCIA',
    abril: {
      creditoLiverpool: 0.00,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: 0.44,
    },
    mayo: {
      creditoLiverpool: 0.00,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: 0.00,
    },
    junio: {
      creditoLiverpool: 0.00,
      visaLiverpool: 0.00,
      visaSbb: 0.00,
      creditoSbb: 0.00,
      minipagos: 0.00,
      total: 0.00,
    },
    promedioQ2: 0.00,
    rowType: 'diferencia'
  },
];
