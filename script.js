'use strict';
const STORAGE_KEY='financeOS_v4';
const APP_VERSION='v2.5.4';
const PIN_KEY='financeOS_pin';
let data={income:[],expenses:[],bills:[],cards:[],transactions:[],assets:[],targets:[],accounts:[],debtMethod:'avalanche'};
let currentTxnType='Withdrawal';
let debtMethod='avalanche';
const DEBT_METHODS=['avalanche','snowball','deadline'];
const DEBT_METHOD_LABELS={avalanche:'Avalanche',snowball:'Snowball',deadline:'Deadline Smart'};
let appLang='en';
const LANG_KEY='financeOS_lang';
const BACKUP_KEY='financeOS_lastBackup';
const THEME_KEY='financeOS_theme';
let appTheme='auto';
const SAVE_TS_KEY='financeOS_lastSaved';
let insightsTab='categories';
let _cfMonthOffset=0; // months back from "now" that the cash-flow chart window ends at
let txnFilter='All';
let billSort='date';
let billSortDir='asc'; // 'asc' | 'desc' — used by date and amount sorts
let billStatusCycle=0; // 0=grouped, 1-4 filter by Pending/Scheduled/Paid/Overdue
let billTypeCycle=0;   // 0=grouped, 1-5 filter by Cards/Loans/Expenses/Bills/Income
let _billMonth=''; // YYYY-MM string, empty = init to current month on first use

let txnSearch='';
let txnAllMonths=false;
let txnMonth='';
let pinBuffer='';

const $=id=>document.getElementById(id);
const usd=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n||0);
const today=()=>{const d=new Date();const pad=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
function escHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
const fmtDate=d=>{if(!d||d==='N/A')return'N/A';const[y,mo,dy]=d.split('-');return`${mo}-${dy}-${y}`;};
const daysUntil=d=>Math.ceil((new Date(d)-new Date(today()))/86400000);
const daysBetweenDates=(d1,d2)=>Math.round((new Date(d2+'T12:00:00')-new Date(d1+'T12:00:00'))/86400000);
// Finds the date interest should accrue FROM for a given bill: the most recent prior
// real payment on record (excluding split promo sub-payments), or the loan/card's
// open date if no payment has posted yet. Falls back to `beforeDate` itself (0 days,
// no interest) only if neither is known.
function lastAccrualDate(b, beforeDate){
  const priorPayments=data.transactions.filter(tx=>
    tx.billId===b.id && (tx.type==='Debt Payment'||tx.type==='Bill Payment') && !tx.promoRef && tx.date && tx.date<beforeDate
  );
  if(priorPayments.length){
    return priorPayments.reduce((latest,tx)=>tx.date>latest?tx.date:latest, priorPayments[0].date);
  }
  return b.createdAt||beforeDate;
}
// Real interest accrued on a bill's revolving balance, using actual days elapsed
// since the last payment (or account open date) rather than a flat APR/12 month.
// This matches how real loans/cards accrue interest and avoids drift from
// irregular first periods (e.g. a loan opened mid-month before its first due date).
function calcAccruedInterest(b, paymentDate, principalOverride){
  const bal=principalOverride!=null?principalOverride:(b.revolvingBalance!=null?b.revolvingBalance:(b.balance||0));
  const last=lastAccrualDate(b, paymentDate);
  const days=Math.max(0,daysBetweenDates(last,paymentDate));
  const dailyRate=(b.apr||0)/100/365;
  return parseFloat((bal*dailyRate*days).toFixed(2));
}
const pct=n=>(n||0).toFixed(2)+'%';

// ── TRANSLATIONS ─────────────────────────────────
const TRANSLATIONS={
  es:{
    'Theme':'Tema',
    'Restored!':'Restaurado!',
    'Please select a Pay From account':'Por favor selecciona una cuenta de pago',
    'Please select a payment method':'Por favor selecciona un metodo de pago',
    'Set as default payment account':'Cuenta de pago predeterminada',
    'Spending Anomalies':'Anomalias de Gastos',
    'Track Promo Debt':'Registrar Promo',
    'Promo debt tracked!':'Promo registrada!',
    'Net Worth History':'Historial de Patrimonio Neto',
    '📊 Export to Excel / Numbers':'📊 Exportar a Excel / Numbers',
    'Excel file downloaded!':'Archivo Excel descargado!',
    'Debt-Free Countdown':'Cuenta Regresiva sin Deudas',
    'Smart Bill Reminder':'Recordatorio Inteligente de Facturas',
    'Next 30 Days':'Proximos 30 dias',
    'vs 3-month average':'vs promedio 3 meses',
    'this month vs':'este mes vs',
    'ahead of pace':'adelantado al ritmo',
    'slightly ahead':'ligeramente adelantado',
    'on track':'al ritmo',
    'Income Projection':'Proyeccion de Ingresos',
    'Dark':'Oscuro',
    'Light':'Claro',
    'Auto':'Auto',
    'Cash Flow':'Flujo de Caja',
    'Money In':'Dinero Entrante',
    'Money Out':'Dinero Saliente',
    'Net Cash Flow':'Flujo Neto',
    // Nav
    'Budget':'Presupuesto',
    'Bills':'Facturas',
    'Bills & Payments':'Facturas y Pagos',
    'Bills &amp; Payments':'Facturas y Pagos',
    'Debt Planner':'Plan de Deudas',
    'Net Worth':'Patrimonio',
    'Accounts':'Cuentas',
    'Insights':'Analisis',
    'Cards':'Tarjetas',
    'Quick Update':'Actualizacion',
    'Lock App':'Bloquear App',
    'Settings':'Configuracion',
    'Personal Finance Tools':'Herramientas Financieras',
    // Dashboard
    'Financial Overview':'Resumen Financiero',
    'Total Income':'Ingresos Totales',
    'Total Expenses':'Gastos Totales',
    'Total Debt':'Deuda Total',
    'Net Balance':'Saldo Neto',
    'Account Balances':'Saldos de Cuentas',
    'Past 7 days + Next 7 days':'Ultimos 7 dias + Proximos 7 dias',
    'No activity this week.':'Sin actividad esta semana.',
    'Upcoming':'Proximos',
    'Recent':'Recientes',
    'TODAY':'HOY',
    // Budget
    'Income Sources':'Fuentes de Ingreso',
    'No income added yet.':'Sin ingresos registrados.',
    'Total':'Total',
    'Expenses':'Gastos',
    'No expenses added yet.':'Sin gastos registrados.',
    '+ Income':'+ Ingreso',
    '+ Expense':'+ Gasto',
    // Bills
    'No bills added yet.':'Sin facturas registradas.',
    '+ Add Bill / Debt':'+ Agregar Factura / Deuda',
    'Schedule':'Programar',
    'Schedule Now':'Programar Ahora',
    'Scheduled':'Programado',
    'Pending':'Pendiente',
    'Paid':'Pagado',
    'Overdue':'Vencido',
    'Cancel':'Cancelar',
    // Debt Planner
    'No debts entered yet':'Sin deudas registradas',
    'Go to Bills':'Ir a Facturas',
    'Available Cash Breakdown':'Desglose de Efectivo',
    'Available for Debt Payments':'Disponible para Deudas',
    'Avalanche':'Avalancha',
    'Snowball':'Bola de Nieve',
    'Deadline Smart':'Plazo Inteligente',
    'Total Debt':'Deuda Total',
    'Payoff Time':'Tiempo de Pago',
    'Total Interest':'Interes Total',
    'Monthly Pool':'Fondo Mensual',
    // Cards
    'Overall Credit Utilization':'Utilizacion de Credito',
    'Total Credit Limit':'Limite de Credito Total',
    'Total Balance Used':'Saldo Utilizado',
    'Available Credit':'Credito Disponible',
    'Utilization':'Utilizacion',
    'Credit Cards':'Tarjetas de Credito',
    'Inactive Card Reminders':'Recordatorios de Tarjetas',
    "Track rarely-used cards so they don't get canceled.":"Registra tarjetas poco usadas para que no sean canceladas.",
    'Credit cards with a $0 balance automatically appear here. Use them every 90 days to keep them active.':'Las tarjetas con saldo $0 aparecen aqui automaticamente. Usaelas cada 90 dias para mantenerlas activas.',
    '+ Add Reminder Card':'+ Agregar Tarjeta',
    '✅ Mark Used':'✅ Marcar Usada',
    '📅 Remind':'📅 Recordar',
    'No purchases in 90+ days - use this card!':'Sin compras en 90+ dias - usa esta tarjeta!',
    'No purchases logged yet':'Sin compras registradas',
    'Last purchase:':'Ultima compra:',
    'days ago':'dias atras',
    'No inactive cards. Cards with a $0 balance will appear here automatically.':'Sin tarjetas inactivas. Las tarjetas con saldo $0 apareceran automaticamente.',
    // Accounts
    'No accounts added yet.':'Sin cuentas registradas.',
    '+ Add Account':'+ Agregar Cuenta',
    // Insights
    'Monthly Spending Trend':'Tendencia de Gastos',
    'Last 1 month':'Ultimo mes',
    'Last 3 months':'Ultimos 3 meses',
    'Last 6 months':'Ultimos 6 meses',
    'Last 12 months':'Ultimos 12 meses',
    'Budget vs Actual':'Presupuesto vs Real',
    'Categories':'Categorias',
    'Budget':'Presupuesto',
    '+ Set Target':'+ Meta',
    'No targets set. Click \"+ Set Target\" to add one.':'Sin metas. Haz clic en \"+ Meta\" para agregar una.',
    'Over budget by':'Excede el presupuesto por',
    'used this month':'usado este mes',
    'Credit Utilization':'Utilizacion de Credito',
    // Net Worth
    'Assets':'Activos',
    'Total Assets':'Activos Totales',
    'No assets added yet.':'Sin activos registrados.',
    '+ Add Asset':'+ Agregar Activo',
    // Quick Update
    'Transaction Log':'Registro de Transacciones',
    'All':'Todos',
    'Withdrawals':'Retiros',
    'Purchases':'Compras',
    'Cash Withdrawal':'Retiro de Efectivo',
    'New Purchase':'Nueva Compra',
    'No updates logged yet.':'Sin actualizaciones registradas.',
    'Log Withdrawal':'Registrar Retiro',
    'Log Transaction':'Registrar Compra',
    // Settings
    'Auto-Save Active':'Guardado Automatico Activo',
    'Backup & Restore':'Respaldo y Restauracion',
    'Demo Mode':'Modo Demo',
    'Monthly Snapshot':'Resumen Mensual',
    'Overall Payoff Progress':'Progreso de Pago',
    'This month vs last month':'Este mes vs mes anterior',
    'Reset All Data':'Restablecer Datos',
    'Backup':'Respaldo',
    'Saved just now':'Guardado ahora',
    'Not saved yet':'Sin guardar',
    'Backup downloaded!':'Respaldo descargado!',
    'Set Up PIN':'Configurar PIN',
    'Change PIN':'Cambiar PIN',
    'PIN Lock':'Bloqueo PIN',
    'Language':'Idioma',
    '⬇️ Export Backup':'⬇️ Exportar Respaldo',
    '⬆️ Import Backup':'⬆️ Importar Respaldo',
    '🎭 Load Demo Data':'🎭 Cargar Demo',
    '🗑️ Reset Everything':'🗑️ Restablecer Todo',
    // Forms
    'Source':'Fuente',
    'Amount ($)':'Monto ($)',
    'Date Received':'Fecha de Recibo',
    'Deposit to Account':'Depositar en Cuenta',
    'Frequency':'Frecuencia',
    'One-time':'Una vez',
    'Weekly':'Semanal',
    'Bi-weekly':'Quincenal',
    'Monthly':'Mensual',
    'Yearly':'Anual',
    'Save Income':'Guardar Ingreso',
    'Category':'Categoria',
    'Description':'Descripcion',
    'Description (optional)':'Descripcion (opcional)',
    'Date':'Fecha',
    'Pay from Account':'Pagar desde Cuenta',
    'Save Expense':'Guardar Gasto',
    'Name':'Nombre',
    'Type':'Tipo',
    'Regular Bill':'Factura Regular',
    'Credit Card':'Tarjeta de Credito',
    'Loan (Car, Student, Mortgage)':'Prestamo (Auto, Estudiante, Hipoteca)',
    'Min. Payment ($)':'Pago Minimo ($)',
    'Due Date':'Fecha de Vencimiento',
    'Current Balance ($)':'Saldo Actual ($)',
    'APR (%)':'APR (%)',
    'Credit Limit ($)':'Limite de Credito ($)',
    'Recurring?':'Recurrente?',
    'Save':'Guardar',
    '🗑️ Remove this Bill / Debt':'🗑️ Eliminar Factura / Deuda',
    'Card Name / Bank':'Nombre de Tarjeta / Banco',
    'Last 4 Digits':'Ultimos 4 Digitos',
    'Remind me every':'Recordarme cada',
    '30 days':'30 dias',
    '60 days':'60 dias',
    '90 days':'90 dias',
    'Notes (optional)':'Notas (opcional)',
    'Save Card':'Guardar Tarjeta',
    'Account Name':'Nombre de Cuenta',
    'Current Value ($)':'Valor Actual ($)',
    'Save Asset':'Guardar Activo',
    'Target Type':'Tipo de Meta',
    'Expense Category':'Categoria de Gasto',
    'Credit Card Spending':'Gasto en Tarjeta',
    'Monthly Limit ($)':'Limite Mensual ($)',
    'Save Target':'Guardar Meta',
    'Payment Method':'Metodo de Pago',
    'Category (optional)':'Categoria (opcional)',
    'Housing':'Vivienda',
    'Food':'Comida',
    'Transport':'Transporte',
    'Utilities':'Servicios',
    'Subscriptions':'Suscripciones',
    'Healthcare':'Salud',
    'Entertainment':'Entretenimiento',
    'Savings':'Ahorros',
    'Other':'Otro',
    'Select category...':'Seleccionar categoria...',
    // Modals
    'Add Income':'Agregar Ingreso',
    'Edit Income':'Editar Ingreso',
    'Add Expense':'Agregar Gasto',
    'Edit Expense':'Editar Gasto',
    'Add Bill / Debt':'Agregar Factura / Deuda',
    'Edit Bill / Debt':'Editar Factura / Deuda',
    'Add Inactive Card':'Agregar Tarjeta Inactiva',
    'Add Asset':'Agregar Activo',
    'Edit Asset':'Editar Activo',
    'Set Budget Target':'Establecer Meta',
    'Add Account':'Agregar Cuenta',
    'Edit Account':'Editar Cuenta',
    '🛒 New Transaction':'🛒 Nueva Compra',
    '📅 Schedule Payment':'📅 Programar Pago',
    '💳 Record Payment':'💳 Registrar Pago',
    '📅 Add to Calendar':'📅 Agregar al Calendario',
    '⚙️ Settings':'⚙️ Configuracion',
    'Cash Withdrawal':'Retiro de Efectivo',
    'Edit:':'Editar:',
    'Add to Calendar':'Agregar al Calendario',
    'Pay from Account':'Pagar desde Cuenta',
    'Payment Amount':'Monto de Pago',
    'Minimum Payment':'Pago Minimo',
    'Suggested (Planner)':'Sugerido (Planificador)',
    'Pay in Full':'Pagar Total',
    'Or enter custom amount ($)':'O ingresa monto personalizado ($)',
    'Confirm Payment':'Confirmar Pago',
    'Minimum / Standard':'Minimo / Estandar',
    'Confirm Schedule':'Confirmar Programacion',
    // Calendar
    'Apple Calendar':'Calendario Apple',
    'Google Calendar':'Google Calendar',
    'Outlook / Other':'Outlook / Otro',
    'Downloads .ics file - opens in Apple Calendar':'Descarga archivo .ics para Apple Calendar',
    'Opens Google Calendar in your browser':'Abre Google Calendar en tu navegador',
    'Downloads .ics - works with any calendar app':'Descarga .ics para cualquier app de calendario',
    // PIN
    'Enter your PIN to continue':'Ingresa tu PIN para continuar',
    'Clear':'Limpiar',
    'Set Up PIN':'Configurar PIN',
    'New PIN (4 digits)':'Nuevo PIN (4 digitos)',
    'Confirm PIN':'Confirmar PIN',
    'Remove PIN Lock':'Eliminar PIN',
    'Save PIN':'Guardar PIN',
    'No PIN set. Add a PIN to lock the app on startup.':'Sin PIN. Agrega un PIN para bloquear la app al inicio.',
    'PIN is active. App locks on startup.':'PIN activo. La app se bloquea al inicio.',
    // Dynamic JS strings
    'No inactive cards. Cards with a $0 balance will appear here automatically.':'Sin tarjetas inactivas. Las tarjetas con saldo $0 apareceran automaticamente.',
    'No credit cards with a limit set. Edit a debt in Bills and add a Credit Limit.':'Sin tarjetas con limite. Edita una deuda en Facturas y agrega un Limite de Credito.',
    'Track your checking, savings, and cash accounts. Link income and expenses to keep balances accurate.':'Registra tus cuentas para mantener saldos precisos.',
    'No account linked':'Sin cuenta vinculada',
    'No card / cash purchase':'Sin tarjeta / efectivo',
    '-- Select payment method --':'-- Selecciona metodo de pago --',
    'No debt cards found':'Sin tarjetas de credito registradas',
    'No category':'Sin categoria',
    'Due TODAY':'Vence HOY',
    'days overdue':'dias vencido',
    'Due in':'Vence en',
    'day':'dia',
    'days':'dias',
    'No activity in the past 7 days.':'Sin actividad en los ultimos 7 dias.',
    'No activity in the past or next 7 days.':'Sin actividad esta semana.',
    'Upcoming':'Proximos',
    'Recent':'Recientes',
    'TODAY':'HOY',
    'APR:':'APR:',
    'Balance:':'Saldo:',
    'No purchases in 90+ days - use this card!':'Sin compras en 90+ dias - usa esta tarjeta!',
    'No purchases logged yet':'Sin compras registradas',
    'Last purchase:':'Ultima compra:',
    'days ago':'dias atras',
    'Over budget by':'Excede el presupuesto por',
    'used this month':'usado este mes',
    '-- No account linked --':'-- Sin cuenta vinculada --',
    // Settings static text
    'Auto-Save Active':'Guardado Automatico Activo',
    'Data saves automatically in':'Los datos se guardan automaticamente en',
    'this browser only':'este navegador',
    'via local storage. Nothing is ever sent anywhere.':'via almacenamiento local. Nada se envia a ningun lugar.',
    'v4 format':'formato v4',
    'export a backup before updating if you have real data.':'exporta un respaldo antes de actualizar si tienes datos reales.',
    'Backup & Restore':'Respaldo y Restauracion',
    '⬇️ Export Backup':'⬇️ Exportar Respaldo',
    '⬆️ Import Backup':'⬆️ Importar Respaldo',
    'Demo Mode':'Modo Demo',
    'Load sample data to explore all features.':'Carga datos de muestra para explorar todas las funciones.',
    '🎭 Load Demo Data':'🎭 Cargar Demo',
    'Reset All Data':'Restablecer Datos',
    'Backup':'Respaldo',
    'Saved just now':'Guardado ahora',
    'Not saved yet':'Sin guardar',
    'Backup downloaded!':'Respaldo descargado!',
    'This will permanently delete all your data.':'Esto eliminara permanentemente todos tus datos.',
    'Loads realistic sample data across all sections - income, expenses, bills, debts, cards, and transactions. Great for testing or showcasing the app.':'Carga datos de muestra en todas las secciones. Ideal para explorar o demostrar la app.',
    'Export your data as a .json file saved to your device. Import it any time to restore - even after app updates or on a new device.':'Exporta tus datos como archivo .json. Importalos en cualquier momento para restaurar.',
    'Permanently erases all data from this browser. Cannot be undone.':'Elimina permanentemente todos los datos de este navegador. No se puede deshacer.',
    'Data saves automatically in this browser only via local storage. Nothing is ever sent anywhere. v4 format - export a backup before updating if you have real data.':'Los datos se guardan automaticamente en este navegador. Nada se envia a ningun lugar. Formato v4 - exporta un respaldo antes de actualizar.',
    '🗑️ Reset Everything':'🗑️ Restablecer Todo',

    // Alerts
        // Alerts / toasts
    'Saved':'Guardado',
    'Payment scheduled':'Pago programado',
    'Purchase logged!':'Compra registrada!',
    'Backup downloaded!':'Respaldo descargado!',
    'Data imported!':'Datos importados!',
    'PIN saved!':'PIN guardado!',
    'PIN removed.':'PIN eliminado.',
    'Demo data loaded!':'Datos de demo cargados!',
    'Account removed.':'Cuenta eliminada.',
    'Removed.':'Eliminado.',
  }
};
function t(key){
  if(appLang==='en') return key;
  return TRANSLATIONS.es[key]||key;
}
function setLanguage(lang){
  appLang=lang;
  localStorage.setItem(LANG_KEY,lang);
  applyTranslations();
  renderAll();
  // Update language button highlights
  ['en','es'].forEach(l=>{
    const btn=$('lang-'+l);
    if(btn) btn.style.background=appLang===l?'var(--accent)':'rgba(255,255,255,.06)';
    if(btn) btn.style.color=appLang===l?'#fff':'var(--text)';
  });
  // Seed timestamp if data exists but no timestamp recorded yet
  if(!localStorage.getItem(SAVE_TS_KEY)&&(data.income.length||data.bills.length||data.transactions.length)){
    localStorage.setItem(SAVE_TS_KEY,Date.now().toString());
  }
  updateLastSavedUI();
  checkBackupReminder();
  showOnboarding();
  initPWA();
}
function applyTranslations(){
  document.querySelectorAll('[data-i18n]').forEach(el=>{
    el.textContent=t(el.getAttribute('data-i18n'));
  });
  // Handle descriptions with embedded HTML (can't use textContent)
  const autosave=$('autosave-desc');
  if(autosave){
    if(appLang==='es'){
      autosave.innerHTML='Los datos se guardan automaticamente en <strong style="color:var(--text)">este navegador</strong> via almacenamiento local. Nada se envia a ningun lugar. <strong class="txt-accent">Formato v4</strong> - exporta un respaldo antes de actualizar.';
    } else {
      autosave.innerHTML='Data saves automatically in <strong style="color:var(--text)">this browser only</strong> via local storage. Nothing is ever sent anywhere. <strong class="txt-accent">v4 format</strong> - export a backup before updating if you have real data.';
    }
  }
  document.title='FinanceOS';
}

// ── SIDEBAR MOBILE ──────────────────────────────
function toggleSidebar(){
  $('sidebar').classList.toggle('open');
  $('overlay-bg').classList.toggle('show');
}
function closeSidebar(){
  $('sidebar').classList.remove('open');
  $('overlay-bg').classList.remove('show');
}

// ── PERSISTENCE ──────────────────────────────────
function saveData(){
  // Enrich latest transaction with pending promo data
  if(window._pendingPromo && data.transactions.length){
    const last=data.transactions[data.transactions.length-1];
    if(!last.promoType) Object.assign(last,window._pendingPromo);
    window._pendingPromo=null;
  }
  // Persist to localStorage
  try{
    localStorage.setItem(STORAGE_KEY,JSON.stringify(data));
    localStorage.setItem(SAVE_TS_KEY,Date.now().toString());
    haptic('light');
    showToast();
    updateLastSavedUI();
    checkBackupReminder();
  }
  catch(e){console.warn(e);}
}
function loadData(){
  // Load language preference
  const savedLang=localStorage.getItem(LANG_KEY);
  if(savedLang){ appLang=savedLang; }
  else{
    const bl=(navigator.language||navigator.userLanguage||'en').toLowerCase();
    appLang=bl.startsWith('es')?'es':'en';
    localStorage.setItem(LANG_KEY,appLang);
  }
  try{ const s=localStorage.getItem(STORAGE_KEY);
    if(s) data=JSON.parse(s);
    // Ensure all arrays exist
    if(!data.assets) data.assets=[];
    if(!data.targets) data.targets=[];
    if(!data.accounts) data.accounts=[];
    if(!data._pendingTransfers) data._pendingTransfers=[];
    if(!data.goals) data.goals=[];
    // Restore debt payoff method (Avalanche/Snowball), defaulting for older data
    if(!DEBT_METHODS.includes(data.debtMethod)) data.debtMethod='avalanche';
    debtMethod=data.debtMethod;
    // Ensure reconciliation fields on accounts
    (data.accounts||[]).forEach(a=>{ if(!a.lastReconciled) a.lastReconciled=null; });
    // Migrate revolvingBalance for existing cards
    data.bills.forEach(b=>{
      if(b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo') migrateRevolvingBalance(b);
    });
    // ── Repair: catch up bills stuck on a past due date — for REAL, not just
    // by moving the date. Previously this just fast-forwarded dueDate without
    // ever creating a payment/reducing balance, which could silently "skip"
    // real payment cycles if the app wasn't opened for a while. Now it actually
    // runs the same processing that creates a transaction and applies interest.
    (data.bills||[]).forEach(b=>{
      if(!b.dueDate || b.recurring==='One-time' || !b.recurring) return;
      if(b.status==='Paid'){
        // Already paid — just roll the due date forward one cycle to prep the
        // next occurrence. No money moves here, so no loop/guard needed.
        if(daysUntil(b.dueDate) < 0){
          const dd=new Date(b.dueDate+'T12:00:00');
          if(b.recurring==='Monthly')        dd.setMonth(dd.getMonth()+1);
          else if(b.recurring==='Weekly')    dd.setDate(dd.getDate()+7);
          else if(b.recurring==='Bi-weekly') dd.setDate(dd.getDate()+14);
          else if(b.recurring==='Quarterly') dd.setMonth(dd.getMonth()+3);
          else if(b.recurring==='Annually')  dd.setFullYear(dd.getFullYear()+1);
          b.dueDate=dd.toISOString().split('T')[0];
          b.status=b.autoLog?'Scheduled':'Pending';
          b.scheduledAmount=null;
          b.scheduledAccountId=null;
        }
        return;
      }
      if(b.status!=='Scheduled') return; // Pending bills legitimately show Overdue — leave them alone
      let guard=0;
      while(b.status==='Scheduled' && daysUntil(b.paymentDueDate||b.dueDate) < 0 && guard++ < 24){
        autoProcessScheduledBills();
        // If it's autoLog and still overdue after that cycle, revive it to Scheduled
        // so the loop can catch up the next missed cycle too.
        if(b.status==='Pending' && b.autoLog && b.autoLogAccountId && !b._userCancelled && daysUntil(b.dueDate) < 0){
          b.status='Scheduled';
        }
      }
    });
    // Auto-reset recurring bills on new month
    autoResetRecurringBills();
    // Auto-expire promo APRs when end date passes
    autoExpirePromos();
    // Auto-log recurring transactions
    runAutoLog();
    // Normalize: auto-log bills that are still Pending should be Scheduled
    let autoLogFixed=false;
    data.bills.forEach(b=>{
      if(b.autoLog&&b.autoLogAccountId&&b.status==='Pending'&&!b._userCancelled){ b.status='Scheduled'; autoLogFixed=true; }
    });
    if(autoLogFixed) saveData();
    // Reset stale expense paid flags from previous months
    resetStaleExpensePaid();
    // Purge obsolete transaction types
    const obsolete=['Extra Payment','Adjustment'];
    data.transactions=data.transactions.filter(t=>!obsolete.includes(t.type));
    // Auto-clear stale income overrides from previous months
    const thisMonth=today().slice(0,7);
    data.income.forEach(i=>{
      if(i.actualMonth&&i.actualMonth!==thisMonth){
        i.actualAmount=null;i.actualMonth=null;
      }
    });
    // Track when each credit card's balance last reached $0, so the inactive
    // card reminder counts days since it was last paid off rather than days
    // since it was last purchased on — a card can go a long time between
    // purchases while still being actively paid down, so "last purchase"
    // alone doesn't reflect how long it's actually been sitting unused.
    if(syncZeroBalanceTracking()) saveData();
  }
  catch(e){console.warn(e);}
}
// Stamps b.zeroBalanceSince the first time a credit card is observed at $0
// (runs once per app load, after all balance repairs for the session have
// settled), and clears it once the balance goes positive again so the next
// payoff gets its own fresh stamp. Returns true if anything changed.
function syncZeroBalanceTracking(){
  let changed=false;
  (data.bills||[]).forEach(b=>{
    if(b.btype!=='creditcard') return;
    if(!(b.balance>0)){
      if(!b.zeroBalanceSince){ b.zeroBalanceSince=today(); changed=true; }
    } else if(b.zeroBalanceSince){
      b.zeroBalanceSince=null; changed=true;
    }
  });
  return changed;
}
// Returns effective income - actual override if set this month, otherwise scheduled
function getIncomeOccurrences(income, yr, mo){
  // Returns [{date:'YYYY-MM-DD', amount:number}] for every occurrence in the given month
  const now = new Date();
  const targetYr = yr != null ? yr : now.getFullYear();
  const targetMo = mo != null ? mo : now.getMonth();
  // Don't show income in months before it was created
  if(income.createdAt){
    const viewKey = targetYr+'-'+String(targetMo+1).padStart(2,'0');
    if(viewKey < income.createdAt.slice(0,7)) return [];
  }
  const base = parseFloat((income.amount||0).toFixed(2));
  const monthStart = new Date(targetYr, targetMo, 1);
  const monthEnd   = new Date(targetYr, targetMo+1, 0);

  // Helper: resolve amount for a date (checks occurrenceOverrides)
  const resolveAmt = (dateStr) => {
    const ov = (income.occurrenceOverrides || {})[dateStr];
    return ov != null ? parseFloat(ov) : base;
  };

  if(income.frequency === 'Weekly'){
    const anchorStr = income.date || new Date().toISOString().split('T')[0];
    const anchor = new Date(anchorStr + 'T12:00:00');
    const lastDay = new Date(targetYr, targetMo+1, 0).getDate();
    const mStart  = new Date(targetYr, targetMo, 1, 12, 0, 0);
    const mEnd    = new Date(targetYr, targetMo, lastDay, 12, 0, 0);
    let d = new Date(anchor);
    while(d > mEnd)   d.setDate(d.getDate() - 7);
    while(d < mStart) d.setDate(d.getDate() + 7);
    const dates = [];
    while(d <= mEnd){
      const ds = d.toISOString().split('T')[0];
      if(d >= mStart) dates.push({ date: ds, amount: resolveAmt(ds) });
      d = new Date(d);
      d.setDate(d.getDate() + 7);
    }
    return dates;
  }

  if(income.frequency === 'Bi-weekly'){
    // Use lastPayDate if set, otherwise fall back to income.date as anchor
    const anchorStr = income.lastPayDate || income.date;
    const tempIncome = Object.assign({}, income, { lastPayDate: anchorStr });
    const paycheckDates = getPaycheckDates(tempIncome, targetYr, targetMo) || [];
    return paycheckDates.map(d => {
      const ds = d.toISOString().split('T')[0];
      return { date: ds, amount: resolveAmt(ds) };
    });
  }

  // Monthly: project to same day-of-month in target month
  if(income.frequency === 'Monthly'){
    const rawDate = income.date || new Date().toISOString().split('T')[0];
    const day = parseInt(rawDate.split('-')[2]) || 1;
    const daysInTarget = new Date(targetYr, targetMo+1, 0).getDate();
    const clampedDay = Math.min(day, daysInTarget);
    const projected = targetYr+'-'+String(targetMo+1).padStart(2,'0')+'-'+String(clampedDay).padStart(2,'0');
    return [{ date: projected, amount: resolveAmt(projected) }];
  }

  // Yearly: only show in its anniversary month
  if(income.frequency === 'Yearly' || income.frequency === 'Annually'){
    const rawDate = income.date || new Date().toISOString().split('T')[0];
    const [, srcMoStr, srcDay] = rawDate.split('-');
    const srcMo = parseInt(srcMoStr) - 1;
    if(srcMo !== targetMo) return [];
    const daysInTarget = new Date(targetYr, targetMo+1, 0).getDate();
    const clampedDay = Math.min(parseInt(srcDay), daysInTarget);
    const projected = targetYr+'-'+String(targetMo+1).padStart(2,'0')+'-'+String(clampedDay).padStart(2,'0');
    return [{ date: projected, amount: resolveAmt(projected) }];
  }

  // One-time: only show in its exact month
  const rawDate = income.date || new Date().toISOString().split('T')[0];
  const targetKey = targetYr+'-'+String(targetMo+1).padStart(2,'0');
  if(rawDate.slice(0,7) !== targetKey) return [];
  return [{ date: rawDate, amount: base }];
}

function getEffectiveIncome(i, yr, mo){
  const now = new Date();
  const targetYr = yr != null ? yr : now.getFullYear();
  const targetMo = mo != null ? mo : now.getMonth();
  const targetMonthStr = targetYr+'-'+String(targetMo+1).padStart(2,'0');
  // Actual override takes highest priority
  if(i.actualAmount && i.actualMonth === targetMonthStr) return i.actualAmount;
  // Sum all occurrences in the month
  const occs = getIncomeOccurrences(i, targetYr, targetMo);
  return parseFloat(occs.reduce((s,o) => s + o.amount, 0).toFixed(2));
}
function haptic(type){try{navigator.vibrate&&navigator.vibrate(type==='heavy'?20:type==='medium'?12:6);}catch(e){}}

// ── STYLED CONFIRM / ALERT HELPERS ───────────────────────────
let _confirmCallback=null;
function showConfirm(opts){
  // opts: { title, msg, icon, okLabel, okStyle, onOk, onCancel }
  const o=Object.assign({title:'Are you sure?',msg:'',icon:'⚠️',okLabel:'Confirm',okStyle:'background:var(--accent);color:#fff'},opts);
  $('confirm-icon').textContent=o.icon;
  $('confirm-title').textContent=o.title;
  $('confirm-msg').textContent=o.msg;
  const btn=$('confirm-ok-btn');
  btn.textContent=o.okLabel;
  btn.style.cssText=o.okStyle;
  _confirmCallback={onOk:o.onOk||null,onCancel:o.onCancel||null};
  document.getElementById('modal-confirm').classList.add('open');
}
function _confirmOk(){
  document.getElementById('modal-confirm').classList.remove('open');
  if(_confirmCallback&&_confirmCallback.onOk) _confirmCallback.onOk();
  _confirmCallback=null;
}
function _confirmCancel(){
  document.getElementById('modal-confirm').classList.remove('open');
  if(_confirmCallback&&_confirmCallback.onCancel) _confirmCallback.onCancel();
  _confirmCallback=null;
}
function showAlert(opts){
  // opts: { title, msg, icon }
  const o=Object.assign({title:'Notice',msg:'',icon:'ℹ️'},opts);
  $('alert-icon').textContent=o.icon;
  $('alert-title').textContent=o.title;
  $('alert-msg').textContent=o.msg;
  document.getElementById('modal-alert').classList.add('open');
}
// ─────────────────────────────────────────────────────────────

function showToast(msg, type){
  const el=$('toast');
  if(!el) return;
  el.textContent=msg||(appLang==='es'?'Guardado':'Saved');
  if(type==='error'){
    el.style.background='rgba(239,68,68,.15)';
    el.style.borderColor='rgba(239,68,68,.4)';
    el.style.color='var(--red)';
  } else {
    el.style.background='rgba(34,197,94,.15)';
    el.style.borderColor='rgba(34,197,94,.35)';
    el.style.color='var(--green)';
  }
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t=setTimeout(()=>el.classList.remove('show'),2400);
}
function confirmReset(){
  showConfirm({
    icon:'🗑️', title:'Reset all data?',
    msg:'This will permanently erase everything. Cannot be undone.',
    okLabel:'Reset Everything', okStyle:'background:var(--red);color:#fff',
    onOk:()=>{
      data={income:[],expenses:[],bills:[],cards:[],transactions:[],goals:[],_pendingTransfers:[]};
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(SAVE_TS_KEY);
      localStorage.removeItem(ONBOARD_KEY);
      localStorage.removeItem(THEME_KEY);
      localStorage.removeItem(BILL_RESET_KEY);
      localStorage.removeItem(AUTO_LOG_KEY);
      localStorage.removeItem(BACKUP_KEY);
      localStorage.removeItem('financeOS_billResetNotify');
      localStorage.removeItem('financeOS_autoLogNotify');
      localStorage.removeItem('financeOS_autoProcessNotify');
      localStorage.removeItem('financeOS_debtInfoDismissed');
      appTheme='auto';
      applyTheme('auto');
      updateThemeButtons();
      closeModal('settings');
      const si=$('txn-search');if(si)si.value='';
      txnAllMonths=false;_updateAllMonthsBtn();
      const sc=$('txn-clear');if(sc)sc.style.display='none';renderAll();updateLastSavedUI();showOnboarding();
      showToast('All data has been reset.');
    }
  });
}
function exportData(){
  try{
    const filename=`financeos-backup-${today()}.json`;
    const exportObj={...data,_appVersion:APP_VERSION,_exportedAt:new Date().toISOString()};
    const json=JSON.stringify(exportObj,null,2);
    const blob=new Blob([json],{type:'application/json'});
    const isIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent);
    const file=new File([blob],filename,{type:'application/json'});
    // No title param — avoids the duplicate .txt bug on iOS
    if(isIOS && navigator.canShare && navigator.canShare({files:[file]})){
      navigator.share({files:[file]})
        .then(()=>{ markBackupDone(); })
        .catch(err=>{ if(err.name!=='AbortError') showAlert({icon:'❌',title:'Export failed',msg:err.message}); });
      return;
    }
    // Desktop / fallback
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url; a.download=filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(url),10000);
    showToast(t('Backup downloaded!'));
    markBackupDone();
  }catch(e){showAlert({icon:'❌',title:'Export failed',msg:e.message});}
}
function importData(skipConfirm){
  const input=document.createElement('input');
  input.type='file';input.accept='.json';
  input.style.cssText='position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none;';
  input.onchange=e=>{
    document.body.removeChild(input);
    const file=e.target.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=ev=>{
      try{
        const parsed=JSON.parse(ev.target.result);
        // Validate structure
        if(typeof parsed!=='object'||Array.isArray(parsed)) throw new Error('Invalid file format');
        const valid={income:[],expenses:[],bills:[],cards:[],transactions:[]};
        Object.keys(valid).forEach(k=>{ if(Array.isArray(parsed[k])) valid[k]=parsed[k]; });
        // Carry over optional arrays
        ['assets','targets','accounts','goals','_pendingTransfers'].forEach(k=>{
          if(Array.isArray(parsed[k])) valid[k]=parsed[k];
        });
        // Carry over debt payoff method preference (default for older backups without it)
        valid.debtMethod=DEBT_METHODS.includes(parsed.debtMethod)?parsed.debtMethod:'avalanche';
        debtMethod=valid.debtMethod;
        const doImport=()=>{
          data=valid;
          saveData();
          // Set month guard keys so autoResetRecurringBills and runAutoLog
          // don't fire on the next load and corrupt the imported state
          const curMo=today().slice(0,7);
          localStorage.setItem(BILL_RESET_KEY, curMo);
          localStorage.setItem(AUTO_LOG_KEY, curMo);
          document.getElementById('onboarding-overlay').classList.add('hidden');
          closeModal('settings');
          localStorage.setItem(ONBOARD_KEY,'1');
          const firstNav=document.querySelector('[data-section=bills]');
          show('bills', firstNav);
          renderAll();
          showToast(t('Data imported!'));
        };
        if(skipConfirm){
          doImport();
        } else {
          showConfirm({
            icon:'⬆️', title:'Import backup?',
            msg:`This will replace your current data.\n\nFound: ${valid.income.length} income, ${valid.expenses.length} expenses, ${valid.bills.length} bills, ${valid.cards.length} cards, ${valid.transactions.length} transactions.`,
            okLabel:'Import', okStyle:'background:var(--accent);color:#fff',
            onOk: doImport
          });
        }
      }catch(err){showAlert({icon:'❌',title:'Import failed',msg:'Invalid backup file. '+err.message});}
    };
    reader.readAsText(file);
  };
  document.body.appendChild(input);
  input.click();
}

function obImportBackup(){ importData(true); }

function loadDemoData(skipConfirm){
  const _run=()=>{
    const now=new Date();
  const dt=days=>{ const d=new Date(now); d.setDate(d.getDate()+days); return d.toISOString().split('T')[0]; };
  const ago=days=>dt(-days);
  const thisMonth=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  const monthAgo=(m,day)=>{ const d=new Date(now); d.setMonth(d.getMonth()-m); d.setDate(day); return d.toISOString().split('T')[0]; };
  const nextMonth=(m,day)=>{ const d=new Date(now); d.setMonth(d.getMonth()+m); d.setDate(day); return d.toISOString().split('T')[0]; };

  data={
    // ── INCOME ─────────────────────────────────────────────────
    income:[
      // Bi-weekly salary — last pay was May 23, next is June 6
      {id:1001, source:'Salary - Main Job', amount:1800, frequency:'Bi-weekly', date:ago(10),
       lastPayDate:ago(10),
       occurrenceOverrides:{ [ago(10)]:1950 },
       incomeStatusOverrides:{ [ago(10)]:'Received' },
      },
      // Weekly side gig
      {id:1004, source:'Side Gig', amount:250, frequency:'Weekly', date:ago(22),
       occurrenceOverrides:{}, incomeStatusOverrides:{ [ago(22)]:'Received', [ago(15)]:'Received', [ago(8)]:'Received' },
      },
      // Monthly freelance — due around the 5th
      {id:1002, source:'Freelance', amount:600, frequency:'Monthly', date:dt(3),
       occurrenceOverrides:{}, incomeStatusOverrides:{},
      },
    ],

    // ── EXPENSES ───────────────────────────────────────────────
    expenses:[
      // Rent — auto-log, already processed June 1 (has transaction)
      {id:2001, category:'Housing', description:'Rent', amount:1000, frequency:'Monthly', date:ago(1),
       autoLog:true, autoLogAccountId:8001},
      // Electric — paid manually this month
      {id:2002, category:'Utilities', description:'Electric & Gas', amount:140, frequency:'Monthly', date:dt(5),
       paidMonth:thisMonth},
      // Groceries — pending
      {id:2003, category:'Food', description:'Grocery Budget', amount:280, frequency:'Monthly', date:dt(8)},
      // Subscriptions — pending
      {id:2004, category:'Subscriptions', description:'Netflix, Spotify', amount:38, frequency:'Monthly', date:dt(12)},
      // Health — overdue (was due May 28)
      {id:2005, category:'Healthcare', description:'Health Insurance Copay', amount:95, frequency:'Monthly', date:ago(5)},
      // Gas — pending
      {id:2006, category:'Transport', description:'Gas & Tolls', amount:120, frequency:'Monthly', date:dt(10)},
    ],

    // ── BILLS ──────────────────────────────────────────────────
    bills:[
      // Due in 3 days — pending
      {id:3001, name:'Phone Bill', amount:65, dueDate:dt(3), recurring:'Monthly', status:'Pending',
       btype:'bill', balance:0, apr:0, creditLimit:0, scheduledAmount:null, scheduledAccountId:null, url:'https://verizon.com'},
      // Scheduled for June 5
      {id:3002, name:'Internet', amount:79, dueDate:dt(5), recurring:'Monthly', status:'Scheduled',
       btype:'bill', balance:0, apr:0, creditLimit:0, scheduledAmount:79, scheduledAccountId:8001, url:'https://xfinity.com'},
      // Already paid June 1
      {id:3003, name:'Car Insurance', amount:187, dueDate:ago(1), recurring:'Monthly', status:'Paid',
       btype:'bill', balance:0, apr:0, creditLimit:0, scheduledAmount:null, scheduledAccountId:null, url:'https://geico.com'},
      // Overdue — was due May 31
      {id:3004, name:'Gym Membership', amount:45, dueDate:ago(2), recurring:'Monthly', status:'Overdue',
       btype:'bill', balance:0, apr:0, creditLimit:0, scheduledAmount:null, scheduledAccountId:null},
      // Credit card with balance — due June 4
      {id:3005, name:'Chase Sapphire', amount:85, dueDate:dt(4), recurring:'Monthly', status:'Pending',
       btype:'creditcard', balance:2801, apr:22.99, creditLimit:10000,
       scheduledAmount:null, scheduledAccountId:null, originalBalance:5800, revolvingBalance:2801,
       statementBalance:1240, url:'https://chase.com'},
      // $0 balance card — filters out of active items
      {id:3009, name:'Citi Double Cash', amount:25, dueDate:dt(8), recurring:'Monthly', status:'Pending',
       btype:'creditcard', balance:0, apr:20.49, creditLimit:8000,
       scheduledAmount:null, scheduledAccountId:null, url:'https://citi.com'},
      // Car loan — due June 2 (today), scheduled
      {id:3006, name:'Car Loan', amount:340, dueDate:dt(0), recurring:'Monthly', status:'Scheduled',
       btype:'loan', balance:9800, apr:7.49, creditLimit:0,
       scheduledAmount:340, scheduledAccountId:8001, originalBalance:14000, originalLoanAmount:14000, url:'https://pnc.com'},
      // Student loan — due June 7
      {id:3007, name:'Student Loan', amount:210, dueDate:dt(5), recurring:'Monthly', status:'Scheduled',
       btype:'loan', balance:18400, apr:5.75, creditLimit:0,
       scheduledAmount:210, scheduledAccountId:8001, originalBalance:24000, originalLoanAmount:24000, url:'https://mohela.com'},
    ],

    // ── INACTIVE REMINDER CARD ──────────────────────────────────
    cards:[
      {id:4001, name:'Discover it', last4:'4823', reminderDays:90, nextReminder:ago(5), notes:'Keep open for credit age'},
    ],

    // ── TRANSACTIONS ───────────────────────────────────────────
    transactions:[
      // ── 2 months ago ─────────────────────────────────────────
      {id:5001, description:'Whole Foods',       amount:90,  type:'Purchase',     date:monthAgo(2,8),  cardId:3005, accountId:0,    category:'Food',          methodLabel:'Chase Sapphire'},
      {id:5002, description:'Shell Gas',         amount:48,  type:'Purchase',     date:monthAgo(2,12), cardId:3005, accountId:0,    category:'Transport',     methodLabel:'Chase Sapphire'},
      {id:5003, description:'AMC Theaters',      amount:30,  type:'Purchase',     date:monthAgo(2,20), cardId:3005, accountId:0,    category:'Entertainment', methodLabel:'Chase Sapphire'},
      {id:5004, description:'ATM',               amount:100, type:'Withdrawal',   date:monthAgo(2,15), accountId:8001,              category:'',              methodLabel:'Chase Checking'},
      // ── Last month ───────────────────────────────────────────
      {id:5005, description:'Trader Joes',       amount:110, type:'Purchase',     date:monthAgo(1,6),  cardId:3005, accountId:0,    category:'Food',          methodLabel:'Chase Sapphire'},
      {id:5006, description:'Uber Eats',         amount:42,  type:'Purchase',     date:monthAgo(1,10), cardId:3005, accountId:0,    category:'Dining',        methodLabel:'Chase Sapphire'},
      {id:5007, description:'Shell Gas',         amount:55,  type:'Purchase',     date:monthAgo(1,14), cardId:3005, accountId:0,    category:'Transport',     methodLabel:'Chase Sapphire'},
      {id:5008, description:'ATM',               amount:80,  type:'Withdrawal',   date:monthAgo(1,5),  accountId:8001,              category:'',              methodLabel:'Chase Checking'},
      {id:5009, description:'Car Loan',          amount:340, type:'Debt Payment', date:monthAgo(1,20), accountId:8001,              category:'',              methodLabel:'Chase Checking'},
      {id:5010, description:'Phone Bill',        amount:65,  type:'Bill Payment', date:monthAgo(1,3),  accountId:8001,              category:'',              methodLabel:'Chase Checking'},
      // ── This month ───────────────────────────────────────────
      // Rent auto-logged June 1 (autoLogRef links to expense 2001)
      {id:5020, description:'Rent',              amount:1000, type:'Bill Payment', date:ago(1), accountId:8001, autoLogRef:2001,   category:'Housing',       methodLabel:'Chase Checking'},
      // Car Insurance paid June 1
      {id:5021, description:'Car Insurance',     amount:187,  type:'Bill Payment', date:ago(1), accountId:8001,                   category:'',              methodLabel:'Chase Checking'},
      // Electric paid manually
      {id:5022, description:'Electric & Gas',    amount:140,  type:'Bill Payment', date:ago(1), accountId:8001,                   category:'Utilities',     methodLabel:'Chase Checking'},
      // Today's transactions
      {id:5023, description:'Whole Foods',       amount:95,   type:'Purchase',     date:dt(0),  cardId:3005, accountId:0,         category:'Food',          methodLabel:'Chase Sapphire'},
      {id:5024, description:'ATM Withdrawal',    amount:60,   type:'Withdrawal',   date:dt(0),  accountId:8001,                   category:'',              methodLabel:'Chase Checking'},
      // Yesterday
      {id:5025, description:'Chipotle',          amount:18,   type:'Purchase',     date:ago(1), cardId:3005, accountId:0,         category:'Dining',        methodLabel:'Chase Sapphire'},
      {id:5026, description:'Amazon',            amount:43,   type:'Purchase',     date:ago(1), cardId:3005, accountId:0,         category:'Shopping',      methodLabel:'Chase Sapphire'},
      // Transfer to savings
      {id:5016, description:'Transfer → Marcus Savings', amount:500, type:'Transfer', date:ago(1), accountId:8001, toAccountId:8002, methodLabel:'Chase Checking', note:'Monthly savings'},
      // Promo purchase
      {id:5080, description:'iPhone 15 Pro',     amount:999,  type:'Purchase',     date:monthAgo(1,5), cardId:3005, accountId:0,  category:'Electronics',   methodLabel:'Chase Sapphire',
        promoType:'installment', promoMonths:24, promoApr:0,
        promoEnd:(()=>{const d=new Date();d.setMonth(d.getMonth()+23);return d.toISOString().split('T')[0];})(),
        monthlyRequired:41.63},
    ],

    // ── ASSETS ─────────────────────────────────────────────────
    assets:[
      {id:6001, name:'Fidelity 401k',      category:'invest',   value:31000, notes:'Employer matched 6%', purchaseDate:null, originalValue:0,      depreciationRate:0,  linkedBillId:0},
      {id:6002, name:'Honda Civic 2021',   category:'vehicle',  value:18000, notes:'KBB estimate',
       purchaseDate:(()=>{const d=new Date();d.setFullYear(d.getFullYear()-3);return d.toISOString().split('T')[0];})(),
       originalValue:26000, depreciationRate:15, linkedBillId:0},
      {id:6003, name:'Jersey City Condo',  category:'property', value:320000, notes:'Zillow estimate',
       purchaseDate:(()=>{const d=new Date();d.setFullYear(d.getFullYear()-4);return d.toISOString().split('T')[0];})(),
       originalValue:275000, depreciationRate:0, linkedBillId:3006},
      {id:6004, name:'Robinhood Portfolio',category:'invest',   value:5200,  notes:'Index funds', purchaseDate:null, originalValue:0, depreciationRate:0, linkedBillId:0},
    ],

    // ── BUDGET TARGETS ─────────────────────────────────────────
    targets:[
      {id:7001, type:'category', category:'Food',          amount:350},
      {id:7002, type:'category', category:'Entertainment', amount:120},
      {id:7003, type:'category', category:'Transport',     amount:200},
      {id:7004, type:'card',     cardId:3005,              amount:400},
    ],

    // ── SAVINGS GOALS ──────────────────────────────────────────
    goals:[
      {id:9001, name:'Emergency Fund', target:15000, date:nextMonth(6,1),  accountId:8002, saved:9200, notes:'6 months expenses', createdAt:monthAgo(4,1)},
      {id:9002, name:'Japan Trip',     target:4500,  date:nextMonth(12,1), accountId:0,    saved:900,  notes:'Flights + hotels + fun', createdAt:monthAgo(2,1)},
    ],

    // ── ACCOUNTS ───────────────────────────────────────────────
    // Checking: reflects rent ($1000) + car insurance ($187) + electric ($140)
    // + today's ATM ($60) already out. Scheduled still pending: Internet ($79)
    // + Car Loan ($340) + Student Loan ($210) = $629 committed
    // Money Left = $3,966 − $629 = ~$3,337
    accounts:[
      {id:8001, name:'Chase Checking', type:'checking', balance:3966, notes:'Primary',        isDefault:true,  apy:0,   url:'https://chase.com'},
      {id:8002, name:'Marcus Savings', type:'savings',  balance:9700, notes:'Emergency fund', isDefault:false, apy:4.6, url:'https://marcus.com'},
      {id:8003, name:'Cash Wallet',    type:'cash',     balance:60,   notes:'',               isDefault:false, apy:0},
    ]
  };

  updateOriginalBalances();
  saveData();
  localStorage.setItem(SAVE_TS_KEY, Date.now().toString());

  // ── Seed Net Worth History (6 months for chart) ─────────────
  const nwHistory=[];
  const baseNW=308000;
  const monthlyGrowth=[2200, -800, 1500, 3100, -400, 2800];
  let runningNW=baseNW;
  for(let i=6;i>=1;i--){
    const d=new Date(now); d.setMonth(d.getMonth()-i);
    const mo=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
    runningNW+=monthlyGrowth[6-i];
    nwHistory.push({month:mo, value:runningNW});
  }
  // Current month
  const currentMo=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  nwHistory.push({month:currentMo, value:runningNW+3200});
  localStorage.setItem('financeOS_nwHistory', JSON.stringify(nwHistory));

  // ── Reset bill reset key so demo starts fresh ───────────────
  localStorage.removeItem('financeOS_billResetMonth');
  localStorage.removeItem(AUTO_LOG_KEY);
  runAutoLog(); // fire immediately so auto-log expenses/bills show as Paid

  // Reset UI state
  txnFilter='All';
  billSort='date';billSortDir='asc';billStatusCycle=0;billTypeCycle=0;
  txnSearch='';
  txnAllMonths=false;
  txnMonth=today().slice(0,7);
  insightsTab='categories';
  closeModal('settings');
  document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.remove('active'));
  const mob=$('mobile-brand'); if(mob) mob.innerHTML='<span>FinanceOS</span>';
  const firstNav=document.querySelector('[data-section=bills]');
  show('bills', firstNav);
  renderAll();
  showToast(t('Demo data loaded!'));
  }; // end _run
  if(skipConfirm){ _run(); } else {
    showConfirm({
      icon:'🎭', title:'Load demo data?',
      msg:'This will replace your current data with realistic sample data. Export a backup first if you have real data to keep.',
      okLabel:'Load Demo', okStyle:'background:#fb923c;color:#fff',
      onOk: _run
    });
  }
}

const acTypeIcon={checking:'🏦',savings:'💰',cash:'💵'};
const acTypeLabel={checking:'Checking',savings:'Savings',cash:'Cash'};

function populateAccountSelects(){
  const accs=data.accounts||[];
  const opts='<option value="">-- No account linked --</option>'+accs.map(a=>`<option value="${a.id}">${acTypeIcon[a.type]||''} ${a.name} (${usd(a.balance)})</option>`).join('');
  ['i-account','sb-account','pd-account','pu-account','t-account'].forEach(id=>{
    const el=$(id); if(!el) return;
    const prev=el.value;
    el.innerHTML=opts;
    if(prev) el.value=prev;
  });
}

function getDefaultAccountId(){
  const def=(data.accounts||[]).find(a=>a.isDefault);
  return def?def.id:((data.accounts||[])[0]?.id||0);
}

function getAccountBalance(id){
  const a=(data.accounts||[]).find(x=>x.id===parseInt(id));
  return a?a.balance:null;
}

function adjustAccountBalance(id,delta){
  if(!id) return;
  const a=(data.accounts||[]).find(x=>x.id===parseInt(id));
  if(a) a.balance=parseFloat((a.balance+delta).toFixed(2));
}

function toggleAcApyField(){
  const t=$('ac-type').value;
  const wrap=$('ac-apy-wrap');
  if(wrap) wrap.style.display=(t==='checking'||t==='savings')?'block':'none';
}

function openEditAccount(id){
  const a=(data.accounts||[]).find(x=>x.id===id);if(!a)return;
  $('account-modal-title').textContent='Edit Account';
  $('ac-id').value=a.id;$('ac-name').value=a.name;$('ac-type').value=a.type;
  $('ac-balance').value=a.balance;$('ac-notes').value=a.notes||'';
  $('ac-apy').value=a.apy||'';
  if($('ac-url'))$('ac-url').value=a.url||'';
  $('ac-default').checked=a.isDefault||false;
  toggleAcApyField();
  $('account-delete-wrap').style.display='block';
  $('modal-account').classList.add('open');
}

function saveAccount(){
  const name=$('ac-name').value.trim(),type=$('ac-type').value,bal=parseFloat($('ac-balance').value)||0,notes=$('ac-notes').value.trim();
  const apy=(type==='cash')?0:(parseFloat($('ac-apy').value)||0);
  const rawUrl=($('ac-url')&&$('ac-url').value.trim())||'';
  const acUrl=rawUrl?normUrl(rawUrl):'';
  if(!name)return;
  if(!data.accounts)data.accounts=[];
  const isDefault=$('ac-default').checked;
  const eid=parseInt($('ac-id').value);
  const item={id:eid||Date.now(),name,type,balance:bal,notes,isDefault,apy,url:acUrl||undefined};
  // If this is default, clear isDefault on all others
  if(isDefault) (data.accounts||[]).forEach(a=>{ if(a.id!==item.id) a.isDefault=false; });
  data.accounts=eid?data.accounts.map(a=>a.id===eid?item:a):[...data.accounts,item];
  $('ac-name').value='';$('ac-balance').value='';$('ac-notes').value='';$('ac-apy').value='';$('ac-id').value='';if($('ac-url'))$('ac-url').value='';
  $('account-delete-wrap').style.display='none';
  closeModal('account');saveData();renderSections('alerts','bills','debt','networth','insights','txns');
}

function deleteAccountFromModal(){
  const id=parseInt($('ac-id').value);
  const a=(data.accounts||[]).find(x=>x.id===id);if(!a)return;
  closeModal('account');
  deleteItem('accounts',id);
}

// ── ACCOUNT TRANSFER ─────────────────────────────
function openTransferModal(){
  const accs=data.accounts||[];
  if(accs.length<2){showToast('Add at least 2 accounts to transfer between them.','error');return;}
  const opts=accs.map(a=>`<option value="${a.id}">${acTypeIcon[a.type]||'🏦'} ${a.name} (${usd(a.balance)})</option>`).join('');
  $('tr-from').innerHTML='<option value="">-- Select account --</option>'+opts;
  $('tr-to').innerHTML='<option value="">-- Select account --</option>'+opts;
  const defId=getDefaultAccountId();
  if(defId) $('tr-from').value=defId;
  $('tr-amount').value='';$('tr-date').value=today();$('tr-note').value='';
  $('tr-overdraft-warn').style.display='none';
  delete $('modal-transfer').dataset.editId;
  $('modal-transfer').classList.add('open');
  setTimeout(()=>$('tr-amount').focus(),260);
}

function checkTransferOverdraft(){
  const fromId=parseInt($('tr-from').value);
  const amt=parseFloat($('tr-amount').value)||0;
  const warn=$('tr-overdraft-warn');
  if(!fromId||!amt){warn.style.display='none';return;}
  const acc=(data.accounts||[]).find(a=>a.id===fromId);
  if(acc&&amt>acc.balance){
    warn.style.display='block';
    warn.textContent='Warning: this transfer of '+usd(amt)+' would overdraw '+acc.name+' by '+usd(amt-acc.balance)+'.';
  } else {warn.style.display='none';}
}

function saveTransfer(){
  const fromId=parseInt($('tr-from').value);
  const toId=parseInt($('tr-to').value);
  const amt=parseFloat($('tr-amount').value)||0;
  const dt=$('tr-date').value||today();
  const note=$('tr-note').value.trim();
  if(!fromId||!toId||!amt){showToast('Please fill in all required fields.','error');return;}
  if(fromId===toId){showToast('From and To accounts must be different.','error');return;}
  const fromAcc=(data.accounts||[]).find(a=>a.id===fromId);
  const toAcc=(data.accounts||[]).find(a=>a.id===toId);
  if(!fromAcc||!toAcc)return;

  // Edit mode — reverse the original transfer first
  const editId=$('modal-transfer').dataset.editId;
  if(editId){
    const orig=data.transactions.find(tx=>tx.id===parseInt(editId));
    if(orig){
      const origFrom=(data.accounts||[]).find(a=>a.id===orig.accountId);
      const origTo=(data.accounts||[]).find(a=>a.id===orig.toAccountId);
      if(origFrom) origFrom.balance=parseFloat((origFrom.balance+orig.amount).toFixed(2));
      if(origTo)   origTo.balance=parseFloat((origTo.balance-orig.amount).toFixed(2));
      data.transactions=data.transactions.filter(tx=>tx.id!==parseInt(editId));
    }
    delete $('modal-transfer').dataset.editId;
  }

  const _doTransfer=()=>{
    fromAcc.balance=parseFloat((fromAcc.balance-amt).toFixed(2));
    toAcc.balance=parseFloat((toAcc.balance+amt).toFixed(2));
    data.transactions.push({
      id:Date.now(),
      description:'Transfer → '+toAcc.name,
      amount:amt,
      type:'Transfer',
      date:dt,
      accountId:fromId,
      toAccountId:toId,
      methodLabel:fromAcc.name,
      note
    });
    closeModal('transfer');saveData();renderSections('networth','txns');
    showToast(editId?'Transfer updated!':'Transfer saved!');
  };
  if(amt>fromAcc.balance){
    showConfirm({
      icon:'⚠️', title:'Overdraft warning',
      msg:'This transfer of '+usd(amt)+' would overdraw '+fromAcc.name+' by '+usd(amt-fromAcc.balance)+'. Continue anyway?',
      okLabel:'Continue', okStyle:'background:var(--yellow);color:#000',
      onOk:_doTransfer
    });
  } else { _doTransfer(); }
}

// ── NEW PURCHASE ──────────────────────────────────
function openPurchaseModal(){
  $('pu-desc').value='';$('pu-amount').value='';$('pu-date').value=today();
  $('pu-category').value='';
  if($('pu-note'))$('pu-note').value='';
  if($('pu-edit-id')) $('pu-edit-id').value='';
  if($('pu-modal-title')) $('pu-modal-title').textContent='🛒 New Transaction';
  $('pu-method').value='';
  $('pu-overdraft-warn').style.display='none';
  // Populate unified payment method dropdown
  const accs=data.accounts||[];
  const cards=data.bills.filter(b=>b.btype==='creditcard');
  $('pu-accounts-group').innerHTML=accs.map(a=>
    `<option value="acc-${a.id}">${acTypeIcon[a.type]||''} ${a.name} (${usd(a.balance)})</option>`
  ).join('');
  $('pu-cards-group').innerHTML=cards.map(c=>
    `<option value="card-${c.id}">💳 ${c.name} (Balance: ${usd(c.balance)})</option>`
  ).join('');
  // Default to primary account for new purchases
  const defAcId=getDefaultAccountId();
  if(defAcId) $('pu-method').value='acc-'+defAcId;
  // Reset promo fields
  const check=$('pu-promo-check'); if(check) check.checked=false;
  const fields=$('pu-promo-fields'); if(fields) fields.style.display='none';
  const calc=$('pu-promo-calc'); if(calc) calc.style.display='none';
  _promoType='deferred';
  if(typeof setPromoType==='function') setPromoType('deferred');
  const months=$('pu-promo-months'); if(months) months.value='6';
  const apr=$('pu-promo-apr'); if(apr) apr.value='';
  $('modal-purchase').classList.add('open');
  setTimeout(()=>$('pu-desc').focus(),260);
}

function openEditPurchase(id){
  const tx=data.transactions.find(x=>x.id===id);if(!tx)return;
  // Reuse openPurchaseModal to populate dropdowns, then override fields
  openPurchaseModal();
  if($('pu-edit-id')) $('pu-edit-id').value=tx.id;
  if($('pu-modal-title')) $('pu-modal-title').textContent='Edit Purchase';
  $('pu-desc').value=tx.description||'';
  $('pu-amount').value=tx.amount||'';
  $('pu-date').value=tx.date||today();
  $('pu-category').value=tx.category||'';
  if($('pu-note')) $('pu-note').value=tx.note||'';
  // Restore payment method — card-{id} or acc-{id}
  if(tx.cardId) $('pu-method').value='card-'+tx.cardId;
  else if(tx.accountId) $('pu-method').value='acc-'+tx.accountId;
  else $('pu-method').value='';
  // Restore tags
  _puTags=tx.tags?[...tx.tags]:[];
  // Hide promo section — editing promo details not supported
  const fields=$('pu-promo-fields'); if(fields) fields.style.display='none';
  const check=$('pu-promo-check'); if(check) check.checked=false;
}

function checkPurchaseOverdraft(){
  const method=$('pu-method').value;
  const amt=parseFloat($('pu-amount').value)||0;
  const warn=$('pu-overdraft-warn');
  if(!method||!amt||!method.startsWith('acc-')){warn.style.display='none';return;}
  const acId=parseInt(method.replace('acc-',''));
  const bal=getAccountBalance(acId);
  if(bal!==null&&amt>bal){
    warn.style.display='block';
    warn.textContent='Warning: this purchase of '+usd(amt)+' would overdraw this account by '+usd(amt-bal)+'.';
  } else { warn.style.display='none'; }
}

function confirmPurchase(){
  const desc=$('pu-desc').value.trim(),amt=parseFloat($('pu-amount').value),dt=$('pu-date').value||today();
  const method=$('pu-method').value;
  const category=$('pu-category').value||'';
  if(!desc||!amt)return;
  if(!method){showToast(t('Please select a payment method'),'error');return;}

  // ── Edit mode: reverse the old transaction's balance effects ──
  const editId=parseInt($('pu-edit-id')?.value)||0;
  if(editId){
    const prev=data.transactions.find(x=>x.id===editId);
    if(prev){
      if(prev.cardId){
        const oldCard=data.bills.find(b=>b.id===prev.cardId);
        if(oldCard){
          oldCard.balance=parseFloat(Math.max(0,oldCard.balance-prev.amount).toFixed(2));
          if(oldCard.revolvingBalance!=null)
            oldCard.revolvingBalance=parseFloat(Math.max(0,(oldCard.revolvingBalance||0)-prev.amount).toFixed(2));
        }
      } else if(prev.accountId){
        adjustAccountBalance(prev.accountId,prev.amount); // restore debited amount
      }
    }
  }

  // ── Promo check ───────────────────────────────────────────
  const promoCheck=$('pu-promo-check');
  const isPromo=promoCheck&&promoCheck.checked;
  if(isPromo){
    const months=parseInt($('pu-promo-months').value)||0;
    const apr=parseFloat($('pu-promo-apr').value)||0;
    if(!months){showToast('Enter promo months','error');return;}
    if(_promoType==='deferred'&&!method.startsWith('card-')){
      showToast('Deferred interest requires a credit card','error');return;
    }
    const endDate=new Date();endDate.setMonth(endDate.getMonth()+months);
    window._pendingPromo={
      promoType:_promoType,
      promoMonths:months,
      promoApr:_promoType==='deferred'?apr:0,
      promoEnd:endDate.toISOString().split('T')[0],
      monthlyRequired:parseFloat((amt/months).toFixed(2))
    };
  } else {
    window._pendingPromo=null;
  }

  let cardId=0,acId=0,methodLabel='';
  if(method.startsWith('card-')){
    cardId=parseInt(method.replace('card-',''));
    const card=data.bills.find(b=>b.id===cardId);
    if(card){
      methodLabel=card.name;
      // Normalize revolvingBalance against the PRE-purchase balance. Doing this after the
      // balance changed made a $0 card infer revolving = new balance, then add the
      // purchase again on top (double count).
      migrateRevolvingBalance(card);
      card.balance=parseFloat((card.balance+amt).toFixed(2));
      if(!(window._pendingPromo&&window._pendingPromo.promoType)){
        card.revolvingBalance=parseFloat(((card.revolvingBalance||0)+amt).toFixed(2));
      }
      if(card.status==='Paid') card.status='Pending';
      // A charge on a card whose due date is stuck in the past should snap
      // back into the current cycle instead of staying frozen and racking up
      // "Nd overdue". Credit cards run on a monthly statement cycle in
      // practice — even a card left as "One-time" (recurring stored as "No")
      // from sitting dormant at $0 is, once charged again, an active card
      // that needs a real recurring due date going forward.
      if(card.btype==='creditcard'&&card.dueDate&&daysUntil(card.dueDate)<0){
        card.dueDate=advanceDueDate(card.dueDate,'Monthly');
        card.recurring='Monthly';
        if(card.status==='Overdue') card.status='Pending';
      } else if(card.recurring&&card.recurring!=='No'&&card.dueDate&&daysUntil(card.dueDate)<0){
        card.dueDate=advanceDueDate(card.dueDate,card.recurring);
        if(card.status==='Overdue') card.status='Pending';
      }
    }
  } else if(method.startsWith('acc-')){
    acId=parseInt(method.replace('acc-',''));
    const acc=(data.accounts||[]).find(a=>a.id===acId);
    if(acc){
      methodLabel=acc.name;
      const _finishPurchase=()=>{
        adjustAccountBalance(acId,-amt);
        const puNote=$('pu-note')?$('pu-note').value.trim():'';
        const tx={
          id:editId||Date.now(),description:desc,amount:amt,type:'Purchase',
          date:dt,accountId:acId,cardId,category,methodLabel,note:puNote,tags:[..._puTags]
        };
        if(window._pendingPromo){
          Object.assign(tx,{
            promoType:window._pendingPromo.promoType,
            promoMonths:window._pendingPromo.promoMonths,
            promoApr:window._pendingPromo.promoApr,
            promoEnd:window._pendingPromo.promoEnd,
            monthlyRequired:window._pendingPromo.monthlyRequired
          });
          window._pendingPromo=null;
        }
        if(editId) data.transactions=data.transactions.map(x=>x.id===editId?tx:x);
        else data.transactions.push(tx);
        resetInactiveCardForPurchase(cardId);
        closeModal('purchase');saveData();renderSections('txns','insights','cards');
        showToast(editId?'Purchase updated!':t('Purchase logged!'));
      };
      if(amt>acc.balance){
        showConfirm({
          icon:'⚠️', title:'Overdraft warning',
          msg:'This purchase of '+usd(amt)+' would overdraw '+acc.name+' by '+usd(amt-acc.balance)+'. Continue anyway?',
          okLabel:'Continue', okStyle:'background:var(--yellow);color:#000',
          onOk:_finishPurchase
        });
      } else { _finishPurchase(); }
      return;
    }
  }

  const puNote=$('pu-note')?$('pu-note').value.trim():'';
  const tx={
    id:editId||Date.now(),description:desc,amount:amt,type:'Purchase',
    date:dt,accountId:acId,cardId,category,methodLabel,note:puNote,tags:[..._puTags]
  };
  if(window._pendingPromo){
    Object.assign(tx,{
      promoType:window._pendingPromo.promoType,
      promoMonths:window._pendingPromo.promoMonths,
      promoApr:window._pendingPromo.promoApr,
      promoEnd:window._pendingPromo.promoEnd,
      monthlyRequired:window._pendingPromo.monthlyRequired
    });
    window._pendingPromo=null;
  }
  if(editId) data.transactions=data.transactions.map(x=>x.id===editId?tx:x);
  else data.transactions.push(tx);
  resetInactiveCardForPurchase(cardId);
  closeModal('purchase');saveData();renderSections('txns','insights','cards');
  showToast(editId?'Purchase updated!':t('Purchase logged!'));
}

function renderNetWorth(){
  if(!$('account-list'))return;
  renderGoals();
  const assets=data.assets||[];
  const accs=data.accounts||[];
  // Render accounts in Net Worth section
  const acList=$('account-list');
  if(acList){
    const acTypeColor={checking:'#5070f0',savings:'#1aa8d8',cash:'#22c55e'};
    acList.innerHTML=accs.length?accs.map(a=>{
      const ac=acTypeColor[a.type]||'#5070f0';
      const defaultBadge=a.isDefault?'<span style="margin-left:7px;font-size:10px;font-weight:700;background:rgba(80,112,240,.18);color:var(--accent);border-radius:5px;padding:2px 7px;vertical-align:middle">DEFAULT</span>':'';
      const reconHtml=a.lastReconciled?'<div class="recon-badge">&#10003; Reconciled '+fmtDate(a.lastReconciled)+'</div><div class="recon-history">Bank: '+usd(a.lastReconciledBal||0)+' confirmed</div>':'';
      const apyHtml=a.apy>0?'<div style="display:flex;align-items:center;gap:8px;margin-top:8px;padding:7px 10px;background:rgba(34,197,94,.07);border-radius:8px;border:1px solid rgba(34,197,94,.15)"><span style="font-size:11px;font-weight:700;color:var(--green)">APY '+a.apy.toFixed(2)+'%</span><span class="txt-muted-sm">· ~'+usd(parseFloat((a.balance*a.apy/100).toFixed(2)))+' / yr</span></div>':'';
      const urlHtml=a.url?'<button class="btn btn-secondary btn-sm" style="margin-top:8px;width:100%;justify-content:flex-start;gap:8px;padding:8px 12px;border:1px solid rgba(80,112,240,.2);background:rgba(80,112,240,.07)" onclick="openLink(this.dataset.url)" data-url="'+a.url+'"><span>🌐</span><span style="font-size:12px;color:var(--accent2)">'+linkHost(a.url)+'</span><span style="margin-left:auto;color:var(--muted);font-size:13px">›</span></button>':'';
      const acctId='acct'+a.id;
      const cardHtml='<div class="card" style="margin-bottom:0;border-left:3px solid '+ac+';border-radius:4px 12px 12px 4px;cursor:pointer" onclick="toggleCardExpand(\''+acctId+'\')">'
        +'<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">'
        +'<div><div style="font-size:15px;font-weight:600;margin-bottom:3px">'+a.name+defaultBadge+'</div>'
        +'<div class="txt-muted-xs">'+(acTypeLabel[a.type]||a.type)+(a.notes?' - '+a.notes:'')+'</div></div>'
        +'<div style="display:flex;align-items:center;gap:8px">'
        +'<span style="font-family:var(--font-d);font-size:22px;color:'+(a.balance>=0?'var(--green)':'var(--red)')+'">'+usd(a.balance)+'</span>'
        +'<span id="cchev-'+acctId+'" style="color:var(--muted);font-size:11px">&#9662;</span>'
        +'</div></div>'
        +reconHtml+apyHtml+urlHtml
        +'<div id="cact-'+acctId+'" style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:wrap;gap:6px">'
        +'<button class="btn btn-secondary btn-sm" onclick="event.stopPropagation();openReconcile('+a.id+')" title="Reconcile">&#x2696;&#xFE0F; Reconcile</button>'
        +'<button class="btn btn-secondary btn-sm" onclick="event.stopPropagation();openEditAccount('+a.id+')">Edit</button>'
        +'<button class="btn btn-danger btn-sm" onclick="event.stopPropagation();deleteItem(\'accounts\','+a.id+')">&#x2715;</button>'
        +'</div>'
        +'</div>';
      return '<div style="margin-bottom:11px">'+cardHtml+'</div>';
    }).join('')
    :emptyState('🏦','No accounts yet','Add your checking, savings, and cash accounts to track live balances.','+ Add Account',"openModal('account')");
  }
  const catIcon={cash:'💵',invest:'📈',property:'🏠',vehicle:'🚗'};
  const catLabel={cash:'Savings / Cash',invest:'Investments',property:'Property',vehicle:'Vehicle'};
  const aList=$('asset-list');
  if(aList) aList.innerHTML=assets.length?assets.map(a=>{
    // Depreciation estimate
    let deprHtml='';
    if((a.category==='vehicle')&&a.originalValue>0&&a.purchaseDate&&a.depreciationRate>0){
      const years=(Date.now()-new Date(a.purchaseDate))/(365.25*24*3600*1000);
      const estimated=parseFloat((a.originalValue*Math.pow(1-a.depreciationRate/100,years)).toFixed(2));
      const lost=a.originalValue-estimated;
      deprHtml=`<div class="txt-muted-sm-top">
        Purchased ${fmtDate(a.purchaseDate)} · Est. depreciated: <span class="txt-red">${usd(Math.max(0,estimated))}</span>
        <span style="color:var(--muted);margin-left:4px">(~${usd(lost)} lost)</span>
      </div>`;
    }
    if((a.category==='property')&&a.originalValue>0&&a.purchaseDate){
      const years=(Date.now()-new Date(a.purchaseDate))/(365.25*24*3600*1000);
      deprHtml=`<div class="txt-muted-sm-top">
        Purchased ${fmtDate(a.purchaseDate)} · ${years.toFixed(1)} yr${years>=2?'s':''} ago · Original: ${usd(a.originalValue)}
      </div>`;
    }
    // Home equity
    let equityHtml='';
    if(a.category==='property'&&a.linkedBillId){
      const loan=data.bills.find(b=>b.id===a.linkedBillId);
      if(loan){
        const equity=a.value-(loan.balance||0);
        equityHtml=`<div style="display:flex;gap:16px;margin-top:6px;padding:6px 10px;background:rgba(255,255,255,.04);border-radius:8px;flex-wrap:wrap">
          <span class="txt-muted-sm">🏠 Value: <strong style="color:var(--text)">${usd(a.value)}</strong></span>
          <span class="txt-muted-sm">🏦 Mortgage: <strong class="txt-red">${usd(loan.balance||0)}</strong></span>
          <span class="txt-muted-sm">💰 Equity: <strong style="color:${equity>=0?'var(--green)':'var(--red)'}">${usd(equity)}</strong></span>
        </div>`;
      }
    }
    const assetColor={cash:'#1aa8d8',invest:'#5070f0',property:'#f59e0b',vehicle:'#fb923c'};
    const ac2=assetColor[a.category]||'#5070f0';
    const assetId='asst'+a.id;
    const innerHtml='<div style="display:flex;justify-content:space-between;align-items:center;cursor:pointer" onclick="toggleCardExpand(\''+assetId+'\')">'
      +'<div><div class="row-label">'+(catIcon[a.category]||'💼')+' '+a.name+'</div>'
      +'<div class="row-sub">'+(catLabel[a.category]||a.category)+(a.notes?' · '+a.notes:'')+'</div></div>'
      +'<div class="row-actions" style="gap:8px">'
      +'<span style="color:var(--green);font-weight:600">'+usd(a.value)+'</span>'
      +'<span id="cchev-'+assetId+'" style="color:var(--muted);font-size:11px">&#9662;</span>'
      +'</div></div>'
      +deprHtml+equityHtml
      +'<div id="cact-'+assetId+'" style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:wrap;gap:6px">'
      +'<button class="btn btn-secondary btn-sm" onclick="event.stopPropagation();openEditAsset('+a.id+')">Edit</button>'
      +'<button class="btn btn-danger btn-sm" onclick="event.stopPropagation();deleteItem(\'assets\','+a.id+')">&#x2715;</button>'
      +'</div>';
    const assetCard='<div class="card" style="margin-bottom:0;border-left:3px solid '+ac2+';border-radius:4px 12px 12px 4px;">'+innerHtml+'</div>';
    return '<div style="margin-bottom:11px">'+assetCard+'</div>';
  }).join(''):emptyState('📈','No assets yet','Add investments, property, and vehicles to see your full net worth.','+ Add Asset',"openModal('asset')");
}

function checkPinOnLoad(){
  const pin=localStorage.getItem(PIN_KEY);
  if(pin){$('pin-screen').classList.add('show');$('lock-nav-btn').style.display='flex';}
}
function lockApp(){
  const pin=localStorage.getItem(PIN_KEY);
  if(!pin){showToast('No PIN set - go to Settings');return;}
  pinBuffer='';updatePinDots();$('pin-error').textContent='';
  $('pin-screen').classList.add('show');closeSidebar();
}
function pinKey(k){
  if(pinBuffer.length>=4)return;
  pinBuffer+=k;updatePinDots();
  if(pinBuffer.length===4)setTimeout(checkPin,120);
}
function pinDel(){pinBuffer=pinBuffer.slice(0,-1);updatePinDots();}
function pinClear(){pinBuffer='';updatePinDots();}
function updatePinDots(){
  for(let i=0;i<4;i++)$('pd'+i).classList.toggle('filled',i<pinBuffer.length);
}
function checkPin(){
  const stored=localStorage.getItem(PIN_KEY);
  if(pinBuffer===stored){
    $('pin-screen').classList.remove('show');
    pinBuffer='';updatePinDots();$('pin-error').textContent='';
  }else{
    $('pin-error').textContent='Incorrect PIN. Try again.';
    pinBuffer='';updatePinDots();
  }
}
function openPinSetup(){
  const existing=localStorage.getItem(PIN_KEY);
  $('pinsetup-title').textContent=existing?'Change PIN':'Set Up PIN';
  $('pinsetup-desc').textContent=existing?'Enter a new 4-digit PIN.':'Choose a 4-digit PIN to lock the app on startup.';
  $('pin-remove-btn').style.display=existing?'block':'none';
  $('pin-new').value='';$('pin-confirm').value='';$('pinsetup-error').textContent='';
  $('modal-pinsetup').classList.add('open');
}
function savePinSetup(){
  const n=$('pin-new').value.trim(),c=$('pin-confirm').value.trim();
  if(!/^\d{4}$/.test(n)){$('pinsetup-error').textContent='PIN must be exactly 4 digits.';return;}
  if(n!==c){$('pinsetup-error').textContent='PINs do not match.';return;}
  localStorage.setItem(PIN_KEY,n);
  $('lock-nav-btn').style.display='flex';
  closeModal('pinsetup');closeModal('settings');
  showToast(t('PIN saved!'));
}
function removePin(){
  showConfirm({
    icon:'🔓', title:'Remove PIN lock?',
    msg:'The app will no longer lock on startup.',
    okLabel:'Remove PIN', okStyle:'background:var(--red);color:#fff',
    onOk:()=>{
      localStorage.removeItem(PIN_KEY);
      $('lock-nav-btn').style.display='none';
      closeModal('pinsetup');showToast(t('PIN removed.'));
    }
  });
}

// ── ASSETS ───────────────────────────────────────
function toggleAssetFields(){
  const cat=$('a-cat').value;
  const showDepr=cat==='vehicle'||cat==='property';
  const showMortgage=cat==='property';
  const showDeprRate=cat==='vehicle'; // property appreciates, so hide rate for it
  if($('a-depreciation-wrap')) $('a-depreciation-wrap').style.display=showDepr?'block':'none';
  if($('a-mortgage-wrap')) $('a-mortgage-wrap').style.display=showMortgage?'block':'none';
  if($('a-depr-rate-wrap')) $('a-depr-rate-wrap').style.display=showDeprRate?'block':'none';
  if(showMortgage){
    const loans=data.bills.filter(b=>b.btype==='loan'&&b.balance>0);
    const curVal=$('a-linked-bill').value;
    $('a-linked-bill').innerHTML='<option value="">-- None --</option>'+
      loans.map(b=>`<option value="${b.id}">${b.name} (${usd(b.balance)} remaining)</option>`).join('');
    if(curVal) $('a-linked-bill').value=curVal;
  }
}

function openEditAsset(id){
  const a=data.assets.find(x=>x.id===id);if(!a)return;
  $('asset-modal-title').textContent='Edit Asset';
  $('a-id').value=a.id;$('a-name').value=a.name;$('a-cat').value=a.category;
  $('a-value').value=a.value;$('a-notes').value=a.notes||'';
  $('a-purchase-date').value=a.purchaseDate||'';
  $('a-original-value').value=a.originalValue||'';
  $('a-depr-rate').value=a.depreciationRate||'';
  toggleAssetFields();
  if($('a-linked-bill')) $('a-linked-bill').value=a.linkedBillId||'';
  $('asset-delete-wrap').style.display='block';
  $('modal-asset').classList.add('open');
}

function saveAsset(){
  const name=$('a-name').value.trim(),cat=$('a-cat').value,val=parseFloat($('a-value').value),notes=$('a-notes').value.trim();
  if(!name||!val)return;
  const purchaseDate=$('a-purchase-date').value||null;
  const originalValue=parseFloat($('a-original-value').value)||0;
  const depreciationRate=parseFloat($('a-depr-rate').value)||0;
  const linkedBillId=(cat==='property'&&$('a-linked-bill').value)?parseInt($('a-linked-bill').value):0;
  const eid=parseInt($('a-id').value);
  const item={id:eid||Date.now(),name,category:cat,value:val,notes,purchaseDate,originalValue,depreciationRate,linkedBillId};
  data.assets=eid?data.assets.map(a=>a.id===eid?item:a):[...data.assets,item];
  $('a-name').value='';$('a-value').value='';$('a-notes').value='';
  $('a-purchase-date').value='';$('a-original-value').value='';$('a-depr-rate').value='';$('a-id').value='';
  $('asset-delete-wrap').style.display='none';
  closeModal('asset');saveData();renderSections('networth');
}

function deleteAssetFromModal(){
  const id=parseInt($('a-id').value);
  if(!id)return;
  closeModal('asset');
  deleteItem('assets',id);
}

// ── BUDGET TARGETS ────────────────────────────────
function saveTarget(){
  const ttype=$('tg-type').value;
  const amt=parseFloat($('tg-amount').value);
  if(!amt)return;
  if(!data.targets)data.targets=[];
  const eid=parseInt($('tg-id').value);
  let item;
  if(ttype==='card'){
    const cardId=parseInt($('tg-card').value);
    if(!cardId)return;
    item={id:eid||Date.now(),type:'card',cardId,amount:amt};
  } else {
    const cat=$('tg-cat').value;
    if(!cat)return;
    item={id:eid||Date.now(),type:'category',category:cat,amount:amt};
  }
  data.targets=eid?data.targets.map(t=>t.id===eid?item:t):[...data.targets,item];
  $('tg-amount').value='';$('tg-id').value='';
  closeModal('target');saveData();renderSections('insights');
}

// ── CHART ─────────────────────────────────────────
function getMonthlyExpenses(months){
  const result=[];
  for(let i=months-1;i>=0;i--){
    const d=new Date();d.setMonth(d.getMonth()-i);
    const yr=d.getFullYear(),mo=d.getMonth();
    const label=d.toLocaleString('default',{month:'short',year:'2-digit'});
    const expenses=data.expenses.filter(e=>{
      if(!e.date)return false;
      const ed=new Date(e.date);
      return ed.getFullYear()===yr&&ed.getMonth()===mo;
    }).reduce((s,e)=>s+e.amount,0);
    const txns=data.transactions.filter(tx=>{
      if(!tx.date||tx.type==='Transfer'||tx.type==='Deposit'||tx.type==='Bill Payment'||tx.type==='Debt Payment'||tx.type==='Reconciliation')return false;
      const td=new Date(tx.date);
      return td.getFullYear()===yr&&td.getMonth()===mo;
    }).reduce((s,tx)=>s+tx.amount,0);
    result.push({label,total:expenses+txns,expenses,txns});
  }
  return result;
}
function drawChart(pts){
  const canvas=$('spending-chart');if(!canvas)return;
  const W=canvas.parentElement.offsetWidth||0;
  if(W===0){setTimeout(()=>drawChart(pts),150);return;}
  const ctx=canvas.getContext('2d');
  const H=220;
  canvas.width=W;canvas.height=H;
  ctx.clearRect(0,0,W,H);
  const pad={t:28,r:20,b:36,l:56};
  const cw=W-pad.l-pad.r,ch=H-pad.t-pad.b;
  const maxVal=Math.max(...pts.map(p=>p.total),1);
  const xStep=cw/(pts.length-1||1);

  // Store pts on canvas for touch lookup
  canvas._chartPts=pts;canvas._chartPad=pad;canvas._chartH=H;

  // Legend
  ctx.font='10px -apple-system,sans-serif';
  ctx.fillStyle='#5070f0';ctx.fillRect(pad.l,6,10,8);
  ctx.fillStyle='#777777';ctx.textAlign='left';ctx.fillText('Expenses',pad.l+13,14);
  ctx.fillStyle='#f59e0b';ctx.fillRect(pad.l+80,6,10,8);
  ctx.fillStyle='#777777';ctx.fillText('Purchases & Withdrawals',pad.l+93,14);

  // Grid
  ctx.strokeStyle='#2a2a2a';ctx.lineWidth=1;
  for(let i=0;i<=4;i++){
    const y=pad.t+ch-(ch*i/4);
    ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(pad.l+cw,y);ctx.stroke();
    ctx.fillStyle='#777777';ctx.font='11px -apple-system,sans-serif';ctx.textAlign='right';
    ctx.fillText('$'+(maxVal*i/4).toFixed(0),pad.l-6,y+4);
  }

  // Fill gradient under total line
  const grad=ctx.createLinearGradient(0,pad.t,0,pad.t+ch);
  grad.addColorStop(0,'rgba(80,112,240,0.2)');grad.addColorStop(1,'rgba(80,112,240,0.02)');
  ctx.beginPath();
  pts.forEach((p,i)=>{const x=pad.l+i*xStep,y=pad.t+ch-(ch*p.total/maxVal);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);});
  ctx.lineTo(pad.l+(pts.length-1)*xStep,pad.t+ch);ctx.lineTo(pad.l,pad.t+ch);
  ctx.closePath();ctx.fillStyle=grad;ctx.fill();

  // Expenses line (purple)
  ctx.beginPath();ctx.strokeStyle='#5070f0';ctx.lineWidth=2.5;ctx.lineJoin='round';
  pts.forEach((p,i)=>{const x=pad.l+i*xStep,y=pad.t+ch-(ch*(p.expenses||0)/maxVal);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);});
  ctx.stroke();
  pts.forEach((p,i)=>{
    const x=pad.l+i*xStep,y=pad.t+ch-(ch*(p.expenses||0)/maxVal);
    ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);
    ctx.fillStyle='#5070f0';ctx.fill();ctx.strokeStyle='#111111';ctx.lineWidth=1.5;ctx.stroke();
  });

  // Transactions line (orange) — only if there's txn data
  const hasTxns=pts.some(p=>(p.txns||0)>0);
  if(hasTxns){
    ctx.beginPath();ctx.strokeStyle='#f59e0b';ctx.lineWidth=2;ctx.lineJoin='round';
    ctx.setLineDash([4,3]);
    pts.forEach((p,i)=>{const x=pad.l+i*xStep,y=pad.t+ch-(ch*(p.txns||0)/maxVal);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);});
    ctx.stroke();ctx.setLineDash([]);
    pts.forEach((p,i)=>{
      const x=pad.l+i*xStep,y=pad.t+ch-(ch*(p.txns||0)/maxVal);
      ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);
      ctx.fillStyle='#f59e0b';ctx.fill();ctx.strokeStyle='#111111';ctx.lineWidth=1.5;ctx.stroke();
    });
  }

  // X labels
  pts.forEach((p,i)=>{
    const x=pad.l+i*xStep;
    ctx.fillStyle='#777777';ctx.font='10px -apple-system,sans-serif';ctx.textAlign='center';
    ctx.fillText(p.label,x,H-8);
  });

  // Wire touch tooltip (once)
  if(!canvas._touchBound){
    canvas._touchBound=true;
    canvas.addEventListener('touchstart',e=>{
      e.preventDefault();
      const rect=canvas.getBoundingClientRect();
      const tx=e.touches[0].clientX-rect.left;
      chartShowTooltip(canvas,tx);
    },{passive:false});
    canvas.addEventListener('click',e=>{
      const rect=canvas.getBoundingClientRect();
      chartShowTooltip(canvas,e.clientX-rect.left);
    });
  }
}

function chartShowTooltip(canvas,tapX){
  const pts=canvas._chartPts;
  const pad=canvas._chartPad;
  if(!pts||pts.length<2)return;
  const cw=canvas.width-pad.l-pad.r;
  const xStep=cw/(pts.length-1);
  // Find nearest point
  let nearest=0,minDist=Infinity;
  pts.forEach((p,i)=>{
    const x=pad.l+i*xStep;
    const d=Math.abs(tapX-x);
    if(d<minDist){minDist=d;nearest=i;}
  });
  const p=pts[nearest];
  // Show tooltip div
  let tip=$('chart-tooltip');
  if(!tip){
    tip=document.createElement('div');
    tip.id='chart-tooltip';
    tip.style.cssText='position:absolute;background:var(--surface);border:1px solid var(--border2);border-radius:10px;padding:8px 12px;font-size:12px;pointer-events:none;z-index:10;box-shadow:0 4px 16px rgba(0,0,0,.3);min-width:130px;';
    canvas.parentElement.style.position='relative';
    canvas.parentElement.appendChild(tip);
  }
  tip.innerHTML=`<div style="font-weight:700;color:var(--text);margin-bottom:4px">${p.label}</div>
    <div style="color:#5070f0">Expenses: <strong>${usd(p.expenses||0)}</strong></div>
    ${(p.txns||0)>0?`<div style="color:#f59e0b">Purchases: <strong>${usd(p.txns)}</strong></div>`:''}`;
  // Position tooltip
  const xPos=pad.l+(nearest*cw/(pts.length-1));
  const left=Math.min(xPos-65,canvas.width-150);
  tip.style.left=Math.max(4,left)+'px';
  tip.style.top='28px';
  tip.style.display='block';
  // Auto-hide after 2.5s
  clearTimeout(canvas._tipTimer);
  canvas._tipTimer=setTimeout(()=>{tip.style.display='none';},2500);
}

const PAGE_ORDER=['bills','insights','networth'];
const TAB_MAP={bills:'bills',networth:'networth',cards:'networth',loans:'networth',insights:'insights',debt:'insights',cashflow:'insights',quick:'insights'};
let _currentSec='bills';
let _swipeDir=null;
let _touchStartX=0,_touchStartY=0,_touchLocked=false;

function showSub(sec,parentSec){
  _swipeDir=null;
  syncAccountChipsForSection(sec);
  document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));
  $(sec).classList.add('active');
  _currentSec=parentSec;
  document.querySelectorAll('.mtab').forEach(t=>t.classList.remove('active'));
  const mt=$('mtab-'+(TAB_MAP[parentSec]||parentSec));
  if(mt) mt.classList.add('active');
  renderAlerts();
  if(sec==='bills'){ renderBills(); document.body.style.overflow='hidden'; requestAnimationFrame(()=>requestAnimationFrame(()=>_lockBodyForSection('bills'))); }
  else {
    document.body.style.overflow='';
    if(sec==='networth') { renderNetWorth(); setTimeout(()=>renderIncomeManage(),50); }
    else if(sec==='debt') renderDebt();
    else if(sec==='insights') renderInsights();
  }
  if(sec==='cards') setTimeout(()=>renderCards(),50);
  if(sec==='loans') setTimeout(()=>renderLoans(),50);
  if(sec==='quick') setTimeout(()=>renderTxns(),50);
  if(sec==='bills-manage') setTimeout(()=>renderBillsManage(),50);
}

function _initSwipe(){
  const el=$('content');
  if(!el)return;
  el.addEventListener('touchstart',e=>{
    if(e.touches.length!==1)return;
    _touchStartX=e.touches[0].clientX;
    _touchStartY=e.touches[0].clientY;
    _touchLocked=false;
  },{passive:true});
  el.addEventListener('touchmove',e=>{
    if(_touchLocked||e.touches.length!==1)return;
    const dx=e.touches[0].clientX-_touchStartX;
    const dy=e.touches[0].clientY-_touchStartY;
    if(Math.abs(dx)<8&&Math.abs(dy)<8)return;
    // Lock to vertical if mostly vertical — let normal scroll happen
    if(Math.abs(dy)>Math.abs(dx)){_touchLocked=true;}
  },{passive:true});
  el.addEventListener('touchend',e=>{
    if(_touchLocked)return;
    if(window.innerWidth>680)return; // desktop — don't intercept
    if(e.target.closest('.swipe-wrap'))return; // item swipe in progress — don't navigate
    const dx=e.changedTouches[0].clientX-_touchStartX;
    const dy=e.changedTouches[0].clientY-_touchStartY;
    if(Math.abs(dx)<48||Math.abs(dx)<Math.abs(dy)*1.4)return;
    // Sidebar open + swipe left → close sidebar
    if(dx<0&&$('sidebar').classList.contains('open')){
      haptic('light');
      closeSidebar();
      return;
    }
    const idx=PAGE_ORDER.indexOf(_currentSec);
    if(dx<0&&idx<PAGE_ORDER.length-1){
      _swipeDir='right';
      haptic('light');
      show(PAGE_ORDER[idx+1],null);
    } else if(dx>0&&idx>0){
      _swipeDir='left';
      haptic('light');
      show(PAGE_ORDER[idx-1],null);
    } else if(dx>0&&idx===0){
      // Swipe right from the first tab → open sidebar (Menu)
      haptic('light');
      $('sidebar').classList.add('open');
    }
  },{passive:true});
}
function show(sec,btn){
  // The Insights tab opens on its Cash Flow sub-view; Spending is reached via its sub-tab (showSub)
  if(sec==='insights') sec='cashflow';
  syncAccountChipsForSection(sec);

  // Collapse simulator when leaving debt section
  if(sec!=='debt'){
    const inputs=$('promo-sim-inputs'); if(inputs) inputs.style.display='none';
    const actions=$('promo-sim-actions'); if(actions) actions.style.display='none';
    const res=$('promo-result'); if(res) res.innerHTML='';
    document.querySelectorAll('.promo-tab').forEach(b=>b.classList.remove('active'));
    promoScenario='promo';
  }
  document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.remove('active'));
  // Determine swipe direction for animation
  const dir=_swipeDir||'right';
  _swipeDir=null;
  const el=$(sec);
  el.classList.add('active');
  if(window.innerWidth<=680){
    el.classList.add(dir==='right'?'swipe-in-right':'swipe-in-left');
    setTimeout(()=>el.classList.remove('swipe-in-right','swipe-in-left'),280);
  }
  if(btn) btn.classList.add('active');
  // Sync mobile tab strip using TAB_MAP
  document.querySelectorAll('.mtab').forEach(t=>t.classList.remove('active'));
  const activeTab=$('mtab-'+(TAB_MAP[sec]||sec));
  if(activeTab){
    activeTab.classList.add('active');
    const strip=$('mobile-tabs');
    if(strip){
      const tabCenter=activeTab.offsetLeft+activeTab.offsetWidth/2;
      strip.scrollTo({left:tabCenter-strip.offsetWidth/2,behavior:'smooth'});
    }
  }
  _currentSec=PAGE_ORDER.includes(sec)?sec:(
    sec==='quick'?'insights':sec==='cards'?'networth':sec==='debt'?'insights':sec==='cashflow'?'insights':sec
  );
  closeSidebar();
  renderAlerts();
  if(sec==='bills'){ renderBills(); document.body.style.overflow='hidden'; requestAnimationFrame(()=>requestAnimationFrame(()=>_lockBodyForSection('bills'))); }
  else {
    document.body.style.overflow='';
    if(sec==='networth') renderNetWorth();
    else if(sec==='debt') renderDebt();
    else if(sec==='cashflow') renderCashFlow();
    else if(sec==='insights') renderInsights();
  }
  // Deferred renders for sections that need visibility or extra passes
  if(sec==='insights'){
    const months=parseInt($('chart-months')?$('chart-months').value:3)||3;
    setTimeout(()=>drawChart(getMonthlyExpenses(months)),80);
  }
  if(sec==='networth') setTimeout(()=>renderIncomeManage(),50);
  if(sec==='cards') setTimeout(()=>renderCards(),50);
  if(sec==='loans') setTimeout(()=>renderLoans(),50);
  if(sec==='quick') setTimeout(()=>renderTxns(),50);
  if(sec==='bills-manage') setTimeout(()=>renderBillsManage(),50);
}

// ── MODALS ───────────────────────────────────────
function openModal(type,extra){
  if(type==='goal'){openModal_goal();return;}
  if(type==='income'){$('i-id').value='';$('i-source').value='';$('i-amount').value='';$('i-date').value=today();$('i-freq').value='Monthly';$('i-account').value='';const n=$('i-update-note');if(n)n.style.display='none';if($('i-lastpay'))$('i-lastpay').value='';if($('i-lastpay-wrap'))$('i-lastpay-wrap').style.display='none';populateAccountSelects();}
  if(type==='expense'){
    clearOverlapWarn('expense-overlap-warn');
    $('expense-modal-title').textContent='Add Expense / Bill';
    $('e-id').value='';$('e-entry-type').value='expense';
    $('e-cat').value='';
    $('e-desc').value='';$('e-amount').value='';$('e-date').value=today();$('e-freq').value='One-time';
    if($('e-autolog'))$('e-autolog').checked=false;
    if($('autolog-account-wrap'))$('autolog-account-wrap').style.display='none';
    // Bill fields reset
    $('e-bill-name').value='';$('e-bill-amount').value='';$('e-bill-date').value='';
    $('e-bill-recur').value='No';$('e-bill-balance').value='';$('e-bill-apr').value='';
    $('e-bill-limit').value='';$('e-bill-original').value='';$('e-bill-url').value='';
    if($('e-bill-autolog'))$('e-bill-autolog').checked=false;
    if($('e-bill-autolog-account-wrap'))$('e-bill-autolog-account-wrap').style.display='none';
    if($('e-bill-autolog-section'))$('e-bill-autolog-section').style.display='none';
    $('e-expense-fields').style.display='block';
    $('e-bill-fields').style.display='none';
    $('e-save-btn').textContent='Save';
    populateAccountSelects();
  }
  if(type==='bill'){clearOverlapWarn('bill-overlap-warn');$('bill-modal-title').textContent='Add Bill / Debt';$('b-id').value='';$('b-name').value='';if($('b-autolog'))$('b-autolog').checked=false;if($('b-autolog-wrap'))$('b-autolog-wrap').style.display='none';if($('b-autolog-account-wrap'))$('b-autolog-account-wrap').style.display='none';$('b-amount').value='';$('b-date').value='';$('b-recur').value='No';$('b-type').value='bill';$('b-balance').value='';$('b-apr').value='';$('b-limit').value='';$('b-original').value='';if($('b-spending-card'))$('b-spending-card').checked=false;setBillPromoFields(null);if($('b-url'))$('b-url').value='';
  // Collapse More options on fresh add
  if($('b-more-fields'))$('b-more-fields').style.display='none';
  if($('b-more-chevron'))$('b-more-chevron').textContent='▾';
  toggleDebtFields();$('bill-delete-wrap').style.display='none';}
  if(type==='account'){$('account-modal-title').textContent='Add Account';$('ac-id').value='';$('ac-name').value='';$('ac-type').value='checking';$('ac-balance').value='';$('ac-notes').value='';$('ac-apy').value='';if($('ac-url'))$('ac-url').value='';$('ac-default').checked=false;$('account-delete-wrap').style.display='none';toggleAcApyField();}
  if(type==='purchase'){openPurchaseModal();return;}
  if(type==='txn'){openWithdrawal();return;}
  if(type==='goal'){openModal_goal();return;}
  if(type==='asset'){$('asset-modal-title').textContent='Add Asset';$('a-id').value='';$('a-name').value='';$('a-cat').value='cash';$('a-value').value='';$('a-notes').value='';$('a-purchase-date').value='';$('a-original-value').value='';$('a-depr-rate').value='';$('a-linked-bill').value='';$('asset-delete-wrap').style.display='none';toggleAssetFields();}
  if(type==='target'){openAddTarget();return;}
  if(type==='settings'){
    const pin=localStorage.getItem(PIN_KEY);
    $('pin-status-text').textContent=t(pin?'PIN is active. App locks on startup.':'No PIN set. Add a PIN to lock the app on startup.');
    $('pin-setup-btn').textContent=t(pin?'Change PIN':'Set Up PIN');
    // Highlight active language
    ['en','es'].forEach(l=>{
      const btn=$('lang-'+l);
      if(btn) btn.style.background=appLang===l?'var(--accent)':'rgba(255,255,255,.06)';
      if(btn) btn.style.color=appLang===l?'#fff':'var(--text)';
    });
    updateThemeButtons();
  }
  $('modal-'+type).classList.add('open');
  setTimeout(()=>{const f=$('modal-'+type).querySelector('input:not([type=hidden])');if(f)f.focus();},260);
}
function closeModal(type){$('modal-'+type).classList.remove('open');}
document.querySelectorAll('.overlay').forEach(o=>o.addEventListener('click',e=>{if(e.target===o&&o.id!=='modal-confirm'&&o.id!=='modal-alert')o.classList.remove('open');}));

function toggleDebtFields(){
  const t=$('b-type').value;
  const isDebt=t==='creditcard'||t==='loan';
  $('debt-fields').style.display=isDebt?'block':'none';
  $('b-limit-wrap').style.display=t==='creditcard'?'block':'none';
  $('b-spending-wrap').style.display=t==='creditcard'?'block':'none';
  if($('b-promo-wrap')) $('b-promo-wrap').style.display=t==='creditcard'?'block':'none';
  $('b-original-wrap').style.display=t==='loan'?'block':'none';
  // Auto-expand More options when credit card or loan is selected
  if(isDebt) expandBillMore();
  // Default Recurring to Monthly for new credit cards/loans (cards/loans are inherently
  // monthly bills). Only applies to new items (b-id empty) and only if still at the
  // untouched default 'No', so editing an existing bill never overwrites its stored value.
  const isNewBill=!$('b-id').value;
  if(isDebt && isNewBill && $('b-recur').value==='No'){
    $('b-recur').value='Monthly';
  }
}

// ── COMBINED EXPENSE/BILL MODAL HELPERS ──────────────────────
function onExpenseCatChange(){
  const cat=$('e-cat').value;
  const isDebt=cat==='creditcard'||cat.startsWith('loan_');
  $('e-expense-fields').style.display=isDebt?'none':'block';
  $('e-bill-fields').style.display=isDebt?'block':'none';
  $('e-save-btn').textContent=isDebt?'Save Bill':'Save Expense';
  if(isDebt){
    const isCard=cat==='creditcard';
    $('e-bill-limit-wrap').style.display=isCard?'block':'none';
    $('e-bill-original-wrap').style.display=isCard?'none':'block';
    // Pre-fill name placeholder hint
    const hints={creditcard:'e.g. Chase Visa, Discover',loan_car:'e.g. Car Loan',loan_student:'e.g. Student Loan',loan_mortgage:'e.g. Mortgage'};
    $('e-bill-name').placeholder=hints[cat]||'Name';
    if(!$('e-bill-date').value) $('e-bill-date').value=today();
    populateAutoLogAccountSelect('e-bill-autolog-account');
    // Default Recurring to Monthly for credit cards/loans (this modal is add-only,
    // never used to edit an existing bill, so it's always safe to default here).
    if($('e-bill-recur').value==='No'){
      $('e-bill-recur').value='Monthly';
    }
  }
}

function onExpenseBillRecurChange(){
  const recurring=$('e-bill-recur').value!=='No';
  $('e-bill-autolog-section').style.display=recurring?'block':'none';
  if(!recurring){
    if($('e-bill-autolog'))$('e-bill-autolog').checked=false;
    if($('e-bill-autolog-account-wrap'))$('e-bill-autolog-account-wrap').style.display='none';
  }
}

function toggleAutoLogExpenseBill(){
  const chk=$('e-bill-autolog');
  if(chk) chk.checked=!chk.checked;
  const wrap=$('e-bill-autolog-account-wrap');
  if(wrap) wrap.style.display=chk&&chk.checked?'block':'none';
  if(chk&&chk.checked) populateAutoLogAccountSelect('e-bill-autolog-account');
}

function toggleBillMore(){
  const fields=$('b-more-fields');
  const chev=$('b-more-chevron');
  const open=fields.style.display==='block';
  fields.style.display=open?'none':'block';
  if(chev) chev.textContent=open?'▾':'▴';
}

function expandBillMore(){
  const fields=$('b-more-fields');
  const chev=$('b-more-chevron');
  if(fields&&fields.style.display!=='block'){
    fields.style.display='block';
    if(chev) chev.textContent='▴';
  }
}

// ── EDIT OPENERS ─────────────────────────────────
function openEditIncome(id){
  const i=data.income.find(x=>x.id===id);if(!i)return;
  $('income-modal-title').textContent='Edit Income';
  $('i-id').value=i.id;$('i-source').value=i.source;$('i-amount').value=i.amount;
  $('i-date').value=i.date||'';$('i-freq').value=i.frequency;
  onIncomeFreqChange();
  if($('i-lastpay')) $('i-lastpay').value=i.lastPayDate||'';
  populateAccountSelects();
  $('i-account').value=i.accountId||'';
  // Show actual override field only for recurring income
  const isRecurring=i.frequency!=='One-time';
  const note=$('i-update-note');
  if(note) note.style.display=isRecurring?'block':'none';
  $('modal-income').classList.add('open');
}
function openEditBill(id){
  const b=data.bills.find(x=>x.id===id);if(!b)return;
  $('bill-modal-title').textContent='Edit Bill / Debt';
  $('b-id').value=b.id;$('b-name').value=b.name;$('b-amount').value=b.amount;$('b-date').value=b.dueDate;$('b-recur').value=b.recurring;
  $('b-type').value=b.btype||'bill';$('b-balance').value=b.balance||'';$('b-apr').value=b.apr!=null?b.apr:'';$('b-limit').value=b.creditLimit||'';$('b-original').value=b.originalLoanAmount||'';
  if($('b-spending-card')) $('b-spending-card').checked=!!b.isSpendingCard;
  setBillPromoFields(b);
  if($('b-url'))$('b-url').value=b.url||'';
  // Show zero-balance hint beneath the min payment field
  let zeroHintEl=$('b-zero-balance-hint');
  if(!zeroHintEl){
    zeroHintEl=document.createElement('div');
    zeroHintEl.id='b-zero-balance-hint';
    zeroHintEl.className='txt-muted-sm-top';
    const amtField=$('b-amount');
    if(amtField&&amtField.parentNode) amtField.parentNode.appendChild(zeroHintEl);
  }
  if(zeroHintEl){
    const isZeroBalEdit=isZeroBalanceCard(b);
    if(isZeroBalEdit&&b.btype==='creditcard'){
      zeroHintEl.textContent='Typical minimum: '+usd(b.amount||0)+' — will apply when balance is added.';
      zeroHintEl.style.display='block';
    } else if(isZeroBalEdit&&b.btype==='loan'){
      zeroHintEl.textContent='✅ Loan is paid off — consider removing this entry.';
      zeroHintEl.style.display='block';
    } else {
      zeroHintEl.style.display='none';
    }
  }
  toggleDebtFields();
  // Always expand More options on edit so existing data is visible
  expandBillMore();
  $('bill-delete-wrap').style.display='block';
  // Wire auto-log fields
  const wrap=$('b-autolog-wrap'); const chk=$('b-autolog'); const aWrap=$('b-autolog-account-wrap');
  if(wrap) wrap.style.display=(b.recurring&&b.recurring!=='No')?'block':'none';
  if(chk) chk.checked=!!b.autoLog;
  if(aWrap) aWrap.style.display=b.autoLog?'block':'none';
  if(b.autoLog) populateAutoLogAccountSelect('b-autolog-account');
  const sel=$('b-autolog-account'); if(sel&&b.autoLogAccountId) sel.value=b.autoLogAccountId;
  $('modal-bill').classList.add('open');
}
function deleteBillFromModal(inlineId){
  const id=inlineId||parseInt($('b-id').value);
  const b=data.bills.find(x=>x.id===id);
  if(!b)return;
  if(!inlineId) closeModal('bill');
  deleteItem('bills',id);
}
function openEditTxn(id){
  const t=data.transactions.find(x=>x.id===id);if(!t)return;
  // Route to dedicated modals by type
  if(t.type==='Transfer'){
    openEditTransfer(id);
    return;
  }
  if(t.type==='Purchase'){
    openEditPurchase(id);
    return;
  }
  currentTxnType=t.type;
  $('txn-title').textContent='Edit: '+t.type;
  $('t-id').value=t.id;$('t-desc').value=t.description;$('t-amount').value=t.amount;$('t-date').value=t.date||today();
  $('t-note').value=t.note||'';
  $('t-overdraft-warn').style.display='none';
  populateAccountSelects();
  $('t-account').value=t.accountId||'';
  $('modal-txn').classList.add('open');
}

function openEditTransfer(id){
  const t=data.transactions.find(x=>x.id===id);if(!t)return;
  const accs=data.accounts||[];
  if(accs.length<2){showToast('Need at least 2 accounts to edit a transfer.','error');return;}
  const opts=accs.map(a=>`<option value="${a.id}">${acTypeIcon[a.type]||'🏦'} ${a.name} (${usd(a.balance)})</option>`).join('');
  $('tr-from').innerHTML='<option value="">-- Select account --</option>'+opts;
  $('tr-to').innerHTML='<option value="">-- Select account --</option>'+opts;
  $('tr-from').value=t.accountId||'';
  $('tr-to').value=t.toAccountId||'';
  $('tr-amount').value=t.amount;
  $('tr-date').value=t.date||today();
  $('tr-note').value=t.note||'';
  $('tr-overdraft-warn').style.display='none';
  // Store original tx id so saveTransfer knows it's an edit
  $('modal-transfer').dataset.editId=id;
  $('modal-transfer').classList.add('open');
  setTimeout(()=>$('tr-amount').focus(),260);
}

// ── SAVE FUNCTIONS ───────────────────────────────
function saveIncome(){
  const src=$('i-source').value.trim(),amt=sanitizeNum($('i-amount').value),freq=$('i-freq').value,dt=$('i-date').value,acId=parseInt($('i-account').value)||0;
  const lastPayDate=freq==='Bi-weekly'&&$('i-lastpay')?$('i-lastpay').value:null;
  if(!src||!amt)return;
  const eid=parseInt($('i-id').value);
  const prev=eid?data.income.find(i=>i.id===eid):null;
  // If base amount changed, clear occurrenceOverrides so new amount reflects on all cards
  const amountChanged=prev&&prev.amount!==amt;
  const occurrenceOverrides=amountChanged?{}:(prev&&prev.occurrenceOverrides?prev.occurrenceOverrides:{});
  // Only touch account balance for brand-new income entries.
  // Editing an existing income (recurring or otherwise) must NOT re-credit or re-debit
  // the account — the original deposit already happened and occurrence overrides handle
  // per-paycheck adjustments via saveOccurrenceOverride.
  const isNew=!eid;
  // Auto-mark as Received if the logged date is today or in the past
  // One-time: mark that specific date
  // Recurring: mark only the initial date entry (user manages future occurrences manually)
  const existingOverrides=prev&&prev.incomeStatusOverrides?{...prev.incomeStatusOverrides}:{};
  if(dt&&dt<=today()&&!existingOverrides[dt]){
    existingOverrides[dt]='Received';
  }
  const item={id:eid||Date.now(),source:src,amount:amt,frequency:freq,date:dt,accountId:acId,
    actualAmount:null,actualMonth:null,
    lastPayDate:lastPayDate||null,
    occurrenceOverrides,
    incomeStatusOverrides:existingOverrides,
    createdAt:eid?(prev&&prev.createdAt||undefined):today()};
  data.income=eid?data.income.map(i=>i.id===eid?item:i):[...data.income,item];
  if(isNew&&acId){
    adjustAccountBalance(acId,amt);
    // If this entry was just auto-marked Received above (date is today/past),
    // log the matching Deposit transaction — otherwise it silently bumps the
    // account balance but never shows up in Transaction History.
    if(dt&&dt<=today()){
      data.transactions.push({
        id:Date.now()+1,
        description:src+' deposit',
        amount:amt,
        type:'Deposit',
        date:dt,
        accountId:acId,
        incomeRef:item.id
      });
    }
  }
  closeModal('income');saveData();renderSections('alerts','bills','insights');
}

// ── OCCURRENCE OVERRIDE ───────────────────────────────────────
function openOccurrenceModal(incomeId, date, scheduledAmount){
  const i=data.income.find(x=>x.id===incomeId);
  if(!i) return;
  $('occ-income-id').value=incomeId;
  $('occ-date').value=date;
  $('occ-source-label').textContent=i.source;
  $('occ-date-label').textContent=fmtDate(date);
  $('occ-scheduled').textContent=usd(scheduledAmount);
  const existing=(i.occurrenceOverrides||{})[date];
  $('occ-amount').value=existing!=null?existing:'';
  $('modal-occurrence').classList.add('open');
}
function saveOccurrenceOverride(){
  const id=parseInt($('occ-income-id').value);
  const date=$('occ-date').value;
  const raw=$('occ-amount').value.trim();
  const val=parseFloat(raw);
  const i=data.income.find(x=>x.id===id);
  if(!i) return;
  if(!i.occurrenceOverrides) i.occurrenceOverrides={};

  // Determine previous and new amounts so we can adjust the account by the difference
  const prevOverride=(i.occurrenceOverrides)[date];
  const scheduledAmt=i.amount; // base scheduled amount
  const prevAmt=prevOverride!=null?prevOverride:scheduledAmt;

  let newAmt;
  if(raw===''||isNaN(val)||val<0){
    delete i.occurrenceOverrides[date];
    newAmt=scheduledAmt; // reverting to scheduled
  } else {
    i.occurrenceOverrides[date]=parseFloat(val.toFixed(2));
    newAmt=parseFloat(val.toFixed(2));
  }

  // Apply the difference to the linked account only if this paycheck has already been
  // marked Received (the money is actually in the account). For an Expected paycheck the
  // override is just stored: marking it Received later deposits the override amount in full,
  // so adjusting the balance here as well double-counted the difference.
  const diff=parseFloat((newAmt-prevAmt).toFixed(2));
  if(diff!==0&&i.accountId&&getIncomeOccurrenceStatus(i,date)==='Received') adjustAccountBalance(i.accountId,diff);

  // Keep the logged Deposit transaction (if this occurrence was already marked Received) in sync
  const depositTx=data.transactions.find(tx=>
    tx.type==='Deposit'&&tx.incomeRef===id&&tx.date===date
  );
  if(depositTx) depositTx.amount=newAmt;

  saveData();closeModal('occurrence');renderSections('bills','insights','networth');
  showToast('Payment updated');
}
function clearOccurrenceOverride(){
  const id=parseInt($('occ-income-id').value);
  const date=$('occ-date').value;
  const i=data.income.find(x=>x.id===id);
  if(i&&i.occurrenceOverrides) delete i.occurrenceOverrides[date];
  saveData();closeModal('occurrence');renderSections('bills','insights');
  showToast('Override cleared');
}



// ── TAP TO EXPAND CARDS ───────────────────────────────────────
function toggleCardExpand(id){
  const panel=$('cact-'+id);
  const chev=$('cchev-'+id);
  if(!panel) return;
  const open=panel.style.display==='flex';
  panel.style.display=open?'none':'flex';
  if(chev) chev.innerHTML=open?'&#9662;':'&#9652;';
}

// ── INCOME STATUS (in Bills view) ────────────────────────────
function getIncomeOccurrenceStatus(income, date){
  return (income.incomeStatusOverrides||{})[date]||'Expected';
}
function setIncomeOccurrenceStatus(incomeId, date, status){
  const i=data.income.find(x=>x.id===incomeId);
  if(!i) return;
  if(!i.incomeStatusOverrides) i.incomeStatusOverrides={};

  const prevStatus=i.incomeStatusOverrides[date]||'Expected';

  // Resolve actual amount for this occurrence
  const occAmt=(i.occurrenceOverrides&&i.occurrenceOverrides[date]!=null)
    ?i.occurrenceOverrides[date]:i.amount;

  if(status==='Expected'){
    // Undo Received: reverse the deposit if one exists
    if(prevStatus==='Received'&&i.accountId){
      const txnIdx=data.transactions.findIndex(tx=>
        tx.incomeRef===incomeId&&tx.date===date&&tx.type==='Deposit'
      );
      if(txnIdx!==-1){
        const txn=data.transactions[txnIdx];
        const acct=data.accounts.find(a=>a.id===i.accountId);
        if(acct) acct.balance=parseFloat((acct.balance-txn.amount).toFixed(2));
        data.transactions.splice(txnIdx,1);
      }
    }
    delete i.incomeStatusOverrides[date];
  } else {
    i.incomeStatusOverrides[date]=status;
    // On Received: deposit to linked account and log transaction
    if(status==='Received'&&i.accountId&&prevStatus!=='Received'){
      const acct=data.accounts.find(a=>a.id===i.accountId);
      if(acct){
        acct.balance=parseFloat((acct.balance+occAmt).toFixed(2));
        data.transactions.push({
          id:Date.now(),
          description:i.source+' deposit',
          amount:occAmt,
          type:'Deposit',
          date:date,
          accountId:i.accountId,
          incomeRef:incomeId
        });
      }
    }
  }
  saveData(); renderSections('alerts','bills');
}
function incomeStatusColor(s){
  return{Expected:'#f59e0b',Received:'#22c55e',Missed:'#ef4444'}[s]||'#888';
}

function renderIncomeCard(income, occ, idx, total){
  const cid='inc'+income.id+'d'+occ.date.replace(/-/g,'');
  const status=getIncomeOccurrenceStatus(income,occ.date);
  const sc=incomeStatusColor(status);
  const isFirst=idx===0;
  const isRecurring=income.frequency==='Weekly'||income.frequency==='Bi-weekly';
  const occLabel=income.frequency==='Weekly'?'Week':'Paycheck';
  const hasOccOverride=(income.occurrenceOverrides||{})[occ.date]!=null;
  const subLine=isRecurring
    ?(fmtDate(occ.date)+' \u00b7 '+occLabel+' '+(idx+1)+' of '+total)
    :(fmtDate(occ.date)+' \u00b7 '+income.frequency);
  const amtStr=hasOccOverride
    ?('<span style="color:var(--muted);text-decoration:line-through;font-size:11px">'+usd(income.amount)+'</span>'
      +' <span style="font-weight:700;color:var(--accent2)">'+usd(occ.amount)+'</span>')
    :('<span style="font-weight:700;color:var(--green)">'+usd(occ.amount)+'</span>');
  const statusBadge='<span style="font-size:12px;font-weight:700;padding:2px 8px;border-radius:20px;'
    +'background:'+sc+'22;color:'+sc+'">'+status+'</span>';
  const _btn='flex:1;padding:8px 4px;font-size:13px;font-weight:700;justify-content:center;text-align:center;min-width:0';
  let actionBtns='';
  if(status==='Received'){
    actionBtns='<button class="btn btn-sm" style="'+_btn+';background:rgba(34,197,94,.15);color:var(--green)"'
      +' onclick="event.stopPropagation();setIncomeOccurrenceStatus('+income.id+',\''+occ.date+'\',\'Expected\')">'
      +'&#x2713; Received</button>'
      +'<button class="btn btn-sm" style="'+_btn+';background:rgba(239,68,68,.1);color:var(--red)"'
      +' onclick="event.stopPropagation();setIncomeOccurrenceStatus('+income.id+',\''+occ.date+'\',\'Missed\')">'
      +'&#x2715; Missed</button>';
  } else if(status==='Missed'){
    actionBtns='<button class="btn btn-sm" style="'+_btn+';background:rgba(34,197,94,.15);color:var(--green)"'
      +' onclick="event.stopPropagation();setIncomeOccurrenceStatus('+income.id+',\''+occ.date+'\',\'Received\')">'
      +'&#x2713; Received</button>'
      +'<button class="btn btn-sm" style="'+_btn+';background:rgba(255,255,255,.06);color:var(--muted)"'
      +' onclick="event.stopPropagation();setIncomeOccurrenceStatus('+income.id+',\''+occ.date+'\',\'Expected\')">'
      +'Undo</button>';
  } else {
    actionBtns='<button class="btn btn-sm" style="'+_btn+';background:rgba(34,197,94,.15);color:var(--green)"'
      +' onclick="event.stopPropagation();setIncomeOccurrenceStatus('+income.id+',\''+occ.date+'\',\'Received\')">'
      +'&#x2713; Received</button>'
      +'<button class="btn btn-sm" style="'+_btn+';background:rgba(239,68,68,.1);color:var(--red)"'
      +' onclick="event.stopPropagation();setIncomeOccurrenceStatus('+income.id+',\''+occ.date+'\',\'Missed\')">'
      +'&#x2715; Missed</button>';
  }
  actionBtns+='<button class="btn btn-sm"'
    +' style="'+_btn+';background:rgba(80,112,240,.12);color:var(--accent2);border:1px solid rgba(80,112,240,.25)"'
    +' onclick="event.stopPropagation();openOccurrenceModal('+income.id+',\''+occ.date+'\','+income.amount+')">$ Update</button>';

  return '<div class="card" style="margin-bottom:8px;border-left:3px solid #22c55e;border-radius:4px 12px 12px 4px;cursor:pointer"'
    +' onclick="toggleCardExpand(\''+cid+'\')">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">'
    +'<div style="min-width:0;flex:1">'
    +(isFirst&&income.frequency&&income.frequency!=='One-time'?'<div style="margin-bottom:3px;display:flex;gap:4px;flex-wrap:wrap">'+recurBadge(income.frequency)+'</div>':'')
    +'<div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+income.source+'</div>'
    +'<div class="txt-muted-sm">'+subLine+'</div>'
    +'</div>'
    +'<div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0">'
    +statusBadge
    +'<div style="display:flex;align-items:center;gap:6px">'
    +amtStr
    +'<span id="cchev-'+cid+'" style="color:var(--muted);font-size:11px">&#9662;</span>'
    +'</div></div></div>'
    +'<div id="cact-'+cid+'"'
    +' style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:nowrap;gap:4px">'
    +actionBtns+'</div>'
    +'</div>';
}
function openEditExpense(id){
  const e=data.expenses.find(x=>x.id===id); if(!e) return;
  openModal('expense');
  $('expense-modal-title').textContent='Edit Expense';
  $('e-entry-type').value='expense';
  $('e-id').value=e.id;
  $('e-cat').value=e.category||'';
  $('e-desc').value=e.description||'';
  $('e-amount').value=e.amount||'';
  $('e-date').value=e.date||today();
  $('e-freq').value=e.frequency||'One-time';
  // Ensure expense fields visible, bill fields hidden
  $('e-expense-fields').style.display='block';
  $('e-bill-fields').style.display='none';
  $('e-save-btn').textContent='Save Expense';
  if($('e-autolog')){
    $('e-autolog').checked=!!e.autoLog;
    const wrap=$('autolog-account-wrap');
    if(wrap) wrap.style.display=e.autoLog?'block':'none';
  }
  if(e.autoLog) populateAutoLogAccountSelect('e-autolog-account');
  if($('e-autolog-account')&&e.autoLogAccountId) $('e-autolog-account').value=e.autoLogAccountId;
  populateAccountSelects();
}

function saveExpense(){
  const cat=$('e-cat').value;
  const isDebt=cat==='creditcard'||cat.startsWith('loan_');

  if(isDebt){
    // ── Route to data.bills ──────────────────────────────────
    const name=$('e-bill-name').value.trim();
    if(!name) return;
    const amt=sanitizeNum($('e-bill-amount').value);
    const dueDate=$('e-bill-date').value||today();
    const recur=$('e-bill-recur').value;
    const balance=sanitizeNum($('e-bill-balance').value)||0;
    const apr=sanitizeNum($('e-bill-apr').value)||0;
    const creditLimit=sanitizeNum($('e-bill-limit').value)||0;
    const originalLoanAmount=sanitizeNum($('e-bill-original').value)||0;
    const url=$('e-bill-url').value.trim();
    const btype=cat==='creditcard'?'creditcard':'loan';
    const autoLog=$('e-bill-autolog')?$('e-bill-autolog').checked:false;
    const autoLogAccountId=parseInt($('e-bill-autolog-account')?.value)||0;
    const item={
      id:Date.now(),name,amount:amt,dueDate,recurring:recur,status:'Pending',
      btype,balance,apr,creditLimit,originalLoanAmount,originalBalance:originalLoanAmount||balance,
      autoLog,autoLogAccountId,url,createdAt:today(),
      scheduledAmount:null,scheduledAccountId:null
    };
    data.bills=[...data.bills,item];
    closeModal('expense');saveData();renderSections('alerts','bills','insights','debt');
    return;
  }

  // ── Regular expense path ─────────────────────────────────
  const autoLog=$('e-autolog')?$('e-autolog').checked:false;
  const autoLogAccountId=parseInt($('e-autolog-account')?.value)||0;
  const desc=$('e-desc').value.trim(),amt=sanitizeNum($('e-amount').value),dt=$('e-date').value,freq=$('e-freq').value,acId=0;
  if(!cat||!amt)return;
  const eid=parseInt($('e-id').value);
  const prev=eid?data.expenses.find(e=>e.id===eid):null;
  const _doSaveExpense=()=>{
    if(prev&&prev.accountId) adjustAccountBalance(prev.accountId,prev.amount);
    const item={id:eid||Date.now(),category:cat,description:desc,amount:amt,date:dt,frequency:freq,accountId:acId,autoLog,autoLogAccountId,createdAt:eid?(prev&&prev.createdAt||undefined):today()};
    data.expenses=eid?data.expenses.map(e=>e.id===eid?item:e):[...data.expenses,item];
    if(acId) adjustAccountBalance(acId,-amt);
    closeModal('expense');saveData();renderSections('alerts','bills','insights','debt');
  };
  if(acId){
    const bal=getAccountBalance(acId);
    if(bal!==null&&amt>bal){
      showConfirm({
        icon:'⚠️', title:'Overdraft warning',
        msg:'This expense of '+usd(amt)+' would overdraw this account by '+usd(amt-bal)+'. Continue anyway?',
        okLabel:'Continue', okStyle:'background:var(--yellow);color:#000',
        onOk:_doSaveExpense
      });
      return;
    }
  }
  _doSaveExpense();
}
// Strip non-numeric chars from pasted values (%, $, commas, spaces, etc.)
const sanitizeNum = s => parseFloat(String(s).replace(/[^0-9.\-]/g,'')) || 0;

// ── PAYMENT LINKS ─────────────────────────────────────────────────────────────
const BILLER_URLS = {
  'chase':              'https://chase.com',
  'pnc':               'https://pnc.com',
  'bank of america':   'https://bankofamerica.com',
  'boa':               'https://bankofamerica.com',
  'wells fargo':       'https://wellsfargo.com',
  'capital one':       'https://capitalone.com',
  'citi':              'https://citi.com',
  'citibank':          'https://citi.com',
  'us bank':           'https://usbank.com',
  'usbank':            'https://usbank.com',
  'discover':          'https://discover.com',
  'amex':              'https://americanexpress.com',
  'american express':  'https://americanexpress.com',
  'synchrony':         'https://mysynchrony.com',
  'paypal':            'https://paypal.com',
  'venmo':             'https://venmo.com',
  'sofi':              'https://sofi.com',
  'ally':              'https://ally.com',
  'marcus':            'https://marcus.com',
  'sallie mae':        'https://salliemae.com',
  'navient':           'https://navient.com',
  'mohela':            'https://mohela.com',
  'nelnet':            'https://nelnet.com',
  'netflix':           'https://netflix.com',
  'hulu':              'https://hulu.com',
  'disney':            'https://disneyplus.com',
  'spotify':           'https://spotify.com',
  'apple':             'https://appleid.apple.com',
  'amazon':            'https://amazon.com',
  'google':            'https://myaccount.google.com',
  'youtube':           'https://youtube.com/premium',
  'microsoft':         'https://account.microsoft.com',
  'xbox':              'https://account.microsoft.com',
  'playstation':       'https://account.playstation.com',
  'comcast':           'https://xfinity.com',
  'xfinity':           'https://xfinity.com',
  'verizon':           'https://verizon.com',
  't-mobile':          'https://t-mobile.com',
  'tmobile':           'https://t-mobile.com',
  'att':               'https://att.com',
  'at&t':              'https://att.com',
  'pseg':              'https://pseg.com',
  'con edison':        'https://coned.com',
  'conedison':         'https://coned.com',
  'geico':             'https://geico.com',
  'progressive':       'https://progressive.com',
  'state farm':        'https://statefarm.com',
  'allstate':          'https://allstate.com',
};

function linkHost(url){
  if(!url)return '';
  try{return new URL(url.startsWith('http')?url:'https://'+url).hostname.replace('www.','');}
  catch{return url;}
}

function normUrl(url){
  if(!url)return '';
  return url.startsWith('http')?url:'https://'+url;
}

function suggestBillerUrl(query){
  if(!query||query.length<2)return null;
  const q=query.toLowerCase();
  for(const[k,v] of Object.entries(BILLER_URLS)){
    if(q.includes(k)||k.includes(q))return v;
  }
  return null;
}

function openLink(url){
  if(!url)return;
  window.open(normUrl(url),'_blank','noopener,noreferrer');
}

function saveBill(){
  const autoLog = $('b-autolog') ? $('b-autolog').checked : false;
  const autoLogAccountId = sanitizeNum($('b-autolog-account')?.value);
  const name=$('b-name').value.trim(),amt=sanitizeNum($('b-amount').value),dt=$('b-date').value,rec=$('b-recur').value,btype=$('b-type').value;
  const balance=sanitizeNum($('b-balance').value);
  const apr=sanitizeNum($('b-apr').value);
  const creditLimit=btype==='creditcard'?sanitizeNum($('b-limit').value):0;
  const originalLoanAmount=btype==='loan'?(sanitizeNum($('b-original').value)||0):0;
  const rawUrl=($('b-url')&&$('b-url').value.trim())||'';
  const billUrl=rawUrl?normUrl(rawUrl):'';
  if(!name || (!amt && btype !== 'creditcard' && btype !== 'loan'))return;
  // Validate original loan amount
  if(btype==='loan' && originalLoanAmount>0 && originalLoanAmount<balance){
    showToast('Original loan amount can\'t be less than current balance.','error');
    return;
  }
  const eid=parseInt($('b-id').value);
  const prev=eid?data.bills.find(b=>b.id===eid):null;
  const isDebt=btype==='creditcard'||btype==='loan';
  // For loans: use user-entered original amount as originalBalance anchor; for cards: preserve prev or default to balance
  const computedOriginalBalance = btype==='loan' && originalLoanAmount>0
    ? originalLoanAmount
    : (prev&&prev.originalBalance ? Math.max(prev.originalBalance, balance) : balance);
  const isSpendingCard=btype==='creditcard'&&!!($('b-spending-card')&&$('b-spending-card').checked);
  // Promotional APR (credit cards only - the section is hidden for other types)
  const promoOn=btype==='creditcard'&&!!($('b-promo-check')&&$('b-promo-check').checked);
  const promoEnd=promoOn?($('b-promo-end').value||''):'';
  const promoRaprRaw=promoOn?($('b-promo-rapr').value||'').trim():'';
  if(promoOn&&!promoEnd){ showToast('Enter the date the promo ends','error'); return; }
  if(promoOn&&promoRaprRaw===''){ showToast('Enter the APR that applies after the promo','error'); return; }
  // Start from the existing bill so fields the form doesn't show (revolvingBalance,
  // statementBalance, skipMonths, noInterestPayment, scheduledAllocation, promo
  // fields, zeroBalanceSince, _userCancelled...) survive an edit.
  const item={...(prev||{}),id:eid||Date.now(),name,amount:amt,dueDate:dt,recurring:rec,
    status: autoLog && (!prev || prev.status==='Pending') ? 'Scheduled' : (prev?prev.status:'Pending'),btype,
    balance:isDebt?balance:0,apr:isDebt?apr:0,creditLimit,
    originalLoanAmount:btype==='loan'?originalLoanAmount:0,
    originalBalance:isDebt?computedOriginalBalance:0,
    autoLog,autoLogAccountId,isSpendingCard,
    scheduledAmount:prev?prev.scheduledAmount:null,
    scheduledAccountId:prev?prev.scheduledAccountId:null,
    url:billUrl||undefined,
    createdAt:eid?(prev&&prev.createdAt||undefined):today()
  };
  if(prev){
    // A manual balance edit moves the revolving portion by the same amount (promo purchases are unchanged)
    if(prev.revolvingBalance!=null && isDebt && balance!==prev.balance){
      item.revolvingBalance=parseFloat(Math.max(0,prev.revolvingBalance+(balance-(prev.balance||0))).toFixed(2));
    }
    // A Pay-by date only makes sense for the due date it was set against
    if(prev.paymentDueDate && dt!==prev.dueDate) delete item.paymentDueDate;
  }
  if(btype==='creditcard'){
    if(promoOn){
      item.promoEndDate=promoEnd;
      item.regularApr=sanitizeNum(promoRaprRaw);
      item.promoScenario=prev&&prev.promoScenario||'promo';
      if(item.promoFee==null) item.promoFee=0;
    } else {
      delete item.promoEndDate; delete item.regularApr; delete item.promoScenario; delete item.promoFee;
    }
  }
  data.bills=eid?data.bills.map(b=>b.id===eid?item:b):[...data.bills,item];
  closeModal('bill');updateOriginalBalances();saveData();renderSections('alerts','bills','debt','networth','insights');
}

function onBillUrlInput(val){
  const inCombined=$('e-bill-fields')&&$('e-bill-fields').style.display!=='none';
  const urlField=inCombined?$('e-bill-url'):$('b-url');
  if(!urlField||urlField.value.trim())return;
  const suggested=suggestBillerUrl(val);
  if(suggested) urlField.value=suggested;
}

function autofillBillUrl(){
  // Works for both modal-bill (b-name/b-url) and the combined modal (e-bill-name/e-bill-url)
  const nameVal=($('e-bill-name')&&$('e-bill-fields')&&$('e-bill-fields').style.display!=='none'
    ?$('e-bill-name').value.trim()
    :$('b-name')&&$('b-name').value.trim());
  const urlField=$('e-bill-fields')&&$('e-bill-fields').style.display!=='none'?$('e-bill-url'):$('b-url');
  if(!urlField||!nameVal||urlField.value.trim())return;
  const suggested=suggestBillerUrl(nameVal);
  if(suggested) urlField.value=suggested;
}

function saveCard(){
  const name=$('c-name').value.trim(),last4=$('c-last4').value.trim(),days=parseInt($('c-days').value),notes=$('c-notes').value.trim();
  if(!name)return;
  const next=new Date();next.setDate(next.getDate()+days);
  data.cards.push({id:Date.now(),name,last4,reminderDays:days,nextReminder:next.toISOString().split('T')[0],notes});
  $('c-name').value='';$('c-last4').value='';$('c-notes').value='';
  closeModal('card');saveData();renderSections('cards');
}
function openWithdrawal(){
  currentTxnType='Withdrawal'; 
  $('txn-title').textContent='Cash Withdrawal';
  $('t-id').value='';$('t-desc').value='';$('t-amount').value='';$('t-date').value=today();
  $('t-overdraft-warn').style.display='none';
  populateAccountSelects();
  $('t-account').value=getDefaultAccountId()||'';
  $('modal-txn').classList.add('open');
  setTimeout(()=>$('t-desc').focus(),260);
}
function checkWithdrawalOverdraft(){
  const acId=$('t-account').value;
  const amt=parseFloat($('t-amount').value)||0;
  const warn=$('t-overdraft-warn');
  if(!acId||!amt){warn.style.display='none';return;}
  const bal=getAccountBalance(acId);
  if(bal!==null&&amt>bal){
    warn.style.display='block';
    warn.textContent='Warning: this withdrawal of '+usd(amt)+' would overdraw this account by '+usd(amt-bal)+'.';
  } else { warn.style.display='none'; }
}
function saveTxn(){
  const desc=$('t-desc').value.trim(),amt=parseFloat($('t-amount').value),dt=$('t-date').value||today();
  const acId=parseInt($('t-account').value)||0;
  const note=$('t-note')?$('t-note').value.trim():'';
  if(!desc||!amt)return;
  if(!acId){showToast(t('Please select a Pay From account'),'error');return;}
  const _doSaveTxn=()=>{
    const eid=parseInt($('t-id').value);
    const prev=eid?data.transactions.find(t=>t.id===eid):null;
    if(prev&&prev.accountId){
      // Reconciliation amounts are signed (added/removed directly); every other type
      // stores a positive magnitude of money that left the account.
      adjustAccountBalance(prev.accountId, prev.type==='Reconciliation'?-prev.amount:prev.amount);
    }
    // Reverse this payment's prior effect on its linked bill/card balance before re-applying
    if(prev&&(prev.type==='Bill Payment'||prev.type==='Debt Payment')&&prev.billId){
      const linkedBill=data.bills.find(bl=>bl.id===prev.billId);
      if(linkedBill&&(linkedBill.btype==='creditcard'||linkedBill.btype==='loan'||linkedBill.btype==='promo')){
        linkedBill.balance=parseFloat(((linkedBill.balance||0)+prev.amount).toFixed(2));
      }
    }
    // Preserve type and any other fields (billId, cardId, category, tags, etc.) when editing;
    // only new transactions default to a plain Withdrawal.
    const item=prev?{...prev,description:desc,amount:amt,date:dt,accountId:acId,note}
                   :{id:Date.now(),description:desc,amount:amt,type:'Withdrawal',date:dt,accountId:acId,note};
    data.transactions=eid?data.transactions.map(t=>t.id===eid?item:t):[...data.transactions,item];
    if(acId) adjustAccountBalance(acId, item.type==='Reconciliation'?amt:-amt);
    // Re-apply the payment's effect on its linked bill/card balance with the corrected amount
    if((item.type==='Bill Payment'||item.type==='Debt Payment')&&item.billId){
      const linkedBill=data.bills.find(bl=>bl.id===item.billId);
      if(linkedBill&&(linkedBill.btype==='creditcard'||linkedBill.btype==='loan'||linkedBill.btype==='promo')){
        linkedBill.balance=parseFloat(Math.max(0,(linkedBill.balance||0)-amt).toFixed(2));
        linkedBill.status=linkedBill.balance>0.01?'Pending':'Paid';
      }
    }
    closeModal('txn');saveData();renderSections('txns','insights','cards','bills','debt','networth');
  };
  const _editingType=(()=>{const eid=parseInt($('t-id').value);const p=eid?data.transactions.find(t=>t.id===eid):null;return p?p.type:'Withdrawal';})();
  if(acId&&_editingType!=='Reconciliation'){
    const bal=getAccountBalance(acId);
    if(bal!==null&&amt>bal){
      showConfirm({
        icon:'⚠️', title:'Overdraft warning',
        msg:'This withdrawal of '+usd(amt)+' would overdraw this account by '+usd(amt-bal)+'. Continue anyway?',
        okLabel:'Continue', okStyle:'background:var(--yellow);color:#000',
        onOk:_doSaveTxn
      });
      return;
    }
  }
  _doSaveTxn();
}

// ── SWIPE TO DELETE ────────────────────────────────
function initSwipe(wrap, onDeleteFn, onEditFn){
  const inner=wrap.firstElementChild;
  const twoBtn=!!onEditFn;
  const snapDist=twoBtn?160:80;
  const swipedClass=twoBtn?'swiped-2':'swiped';
  let startX=0,startY=0,dx=0,swiped=false,locked=false,_swipeFired=false;
  wrap.addEventListener('touchstart',e=>{
    startX=e.touches[0].clientX;startY=e.touches[0].clientY;
    dx=0;locked=false;inner.style.transition='none';
  },{passive:true});
  wrap.addEventListener('touchmove',e=>{
    const diffX=e.touches[0].clientX-startX,diffY=e.touches[0].clientY-startY;
    if(!locked){
      if(Math.abs(diffX)<8&&Math.abs(diffY)<8)return;
      if(Math.abs(diffY)>Math.abs(diffX)){locked=true;return;}
    }
    if(locked)return;
    dx=Math.min(0,diffX);
    inner.style.transform='translateX('+Math.max(dx,-snapDist)+'px)';
    e.preventDefault();
    e.stopPropagation();
  },{passive:false});
  wrap.addEventListener('touchend',e=>{
    inner.style.transition='';
    if(dx<-50){inner.style.transform='translateX(-'+snapDist+'px)';wrap.classList.add(swipedClass);swiped=true;_swipeFired=true;e.stopPropagation();setTimeout(()=>{_swipeFired=false;},350);}
    else{inner.style.transform='';wrap.classList.remove(swipedClass);swiped=false;}
    dx=0;
  });
  wrap.addEventListener('click',e=>{
    if(_swipeFired) return;
    if(swiped&&!e.target.closest('.swipe-actions')){
      inner.style.transform='';wrap.classList.remove(swipedClass);swiped=false;
    }
  });
  if(twoBtn){
    const actions=wrap.querySelector('.swipe-actions');
    if(actions){
      const delBtn=actions.querySelector('.swipe-action-del');
      const editBtn=actions.querySelector('.swipe-action-edit');
      if(delBtn) delBtn.addEventListener('click',()=>onDeleteFn());
      if(editBtn) editBtn.addEventListener('click',()=>onEditFn());
    }
  }
}

function wrapSwipeable(html, key, id, editAction){
  return '<div class="swipe-wrap">'+html
    +'<div class="swipe-actions" data-key="'+key+'" data-id="'+id+'" data-edit="'+editAction+'">'
    +'<div class="swipe-action-edit"><svg viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg></div>'
    +'<div class="swipe-action-del"><svg viewBox="0 0 24 24"><path d="M9 3h6l1 1h4v2H4V4h4zm-4 5h14l-1 13H6zm5 2v9h1v-9zm4 0v9h1v-9z"/></svg></div>'
    +'</div></div>';
}

function attachSwipes(){
  document.querySelectorAll('.swipe-wrap').forEach(wrap=>{
    if(wrap._swipeInited) return;
    wrap._swipeInited=true;
    const actions=wrap.querySelector('.swipe-actions');
    if(!actions) return;
    const key=actions.getAttribute('data-key');
    const id=parseFloat(actions.getAttribute('data-id'));
    const editFnName=actions.getAttribute('data-edit');
    const onDelete=()=>{ if(key&&id) deleteItem(key,id); };
    const onEdit=()=>{ if(editFnName) eval(editFnName); };
    initSwipe(wrap, onDelete, onEdit);
  });
}

// ── BILL SORT ─────────────────────────────────────────
function clearBillSort(){
  billSort='date';
  billSortDir='asc';
  billStatusCycle=0;
  billTypeCycle=0;
  updateFilterPill();
  renderBills();
}

function updateFilterPill(){
  const pill=$('bill-filter-pill');
  if(!pill) return;
  const parts=[];
  if(billSort==='date'&&billSortDir==='desc') parts.push('Oldest ↑');
  else if(billSort==='amount'&&billSortDir==='desc') parts.push('Highest ↑');
  else if(billSort==='amount'&&billSortDir==='asc') parts.push('Lowest ↓');
  if(billStatusCycle>0){
    const labels=[null,'Pending','Scheduled','Paid','Overdue'];
    parts.push(labels[billStatusCycle]);
  }
  if(billTypeCycle>0){
    const labels=[null,'Cards','Loans','Expenses','Bills','Income'];
    parts.push(labels[billTypeCycle]);
  }
  if(parts.length){
    pill.textContent=parts.join(' · ')+' ✕';
    pill.style.display='';
  } else {
    pill.style.display='none';
  }
}

function _sizeScrollArea(id, staticElIds){
  const el=$(id);
  if(!el) return;
  let usedH=76; // fixed header height
  staticElIds.forEach(sid=>{
    const s=$(sid);
    if(s){
      const rect=s.getBoundingClientRect();
      const cs=window.getComputedStyle(s);
      usedH += rect.height + parseFloat(cs.marginTop||0) + parseFloat(cs.marginBottom||0);
    }
  });
  el.style.height=(window.innerHeight-usedH-24)+'px'; // 24px = bottom padding
}

function _lockBodyForSection(sec){
  if(sec==='bills'){
    _sizeScrollArea('bill-scroll-area',['money-summary-cards','view-toggle-wrap']);
    const bsa=$('bill-scroll-area'); if(bsa) bsa.scrollTop=0;
  }
}

function updateSortBtnActive(){
  ['date','amount'].forEach(k=>{
    const el=$('bs-'+k);
    if(el) el.classList.toggle('active', billSort===k);
  });
  const statusEl=$('bs-status');
  if(statusEl) statusEl.classList.toggle('active', billStatusCycle>0);
  const typeEl=$('bs-type');
  if(typeEl) typeEl.classList.toggle('active', billTypeCycle>0);
}

function setBillSort(s){
  if(s==='date'){
    if(billSort==='date') billSortDir=billSortDir==='asc'?'desc':'asc';
    else { billSort='date'; billSortDir='asc'; }
  } else if(s==='amount'){
    if(billSort==='amount') billSortDir=billSortDir==='desc'?'asc':'desc';
    else { billSort='amount'; billSortDir='desc'; }
  } else if(s==='status'){
    billStatusCycle=(billStatusCycle+1)%5;
  } else if(s==='type'){
    billTypeCycle=(billTypeCycle+1)%6;
  }
  updateSortBtnActive();
  updateFilterPill();
  renderBills();
}

function initBillMonth(){
  if(!_billMonth) _billMonth=today().slice(0,7);
}

function shiftBillMonth(dir){
  initBillMonth();
  const [y,m]=_billMonth.split('-').map(Number);
  const d=new Date(y,m-1+dir,1);
  _billMonth=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  renderBills();
}

function goToCurrentMonth(){
  const cur=today().slice(0,7);
  if(_billMonth===cur) return;
  _billMonth=cur;
  renderBills();
  showToast("Back to "+new Date().toLocaleString("default",{month:"long",year:"numeric"}));
}

// ── TRANSACTION SEARCH ──────────────────────────────
function setTxnSearch(val){
  txnSearch=val.trim().toLowerCase();
  const clr=$('txn-clear');if(clr)clr.style.display=txnSearch?'block':'none';
  // Auto-enable all-months when searching so results aren't hidden by month filter
  if(txnSearch && !txnAllMonths){ txnAllMonths=true; _updateAllMonthsBtn(); }
  renderTxns();
}
function clearTxnSearch(){
  txnSearch='';
  const inp=$('txn-search');if(inp)inp.value='';
  const clr=$('txn-clear');if(clr)clr.style.display='none';
  // Reset all-months when search is cleared
  if(txnAllMonths){ txnAllMonths=false; _updateAllMonthsBtn(); }
  renderTxns();
}
function toggleTxnAllMonths(){
  txnAllMonths=!txnAllMonths;
  _updateAllMonthsBtn();
  renderTxns();
}
function _updateAllMonthsBtn(){
  const btn=$('txn-all-months-btn');
  if(!btn)return;
  btn.style.background=txnAllMonths?'var(--accent)':'rgba(255,255,255,.06)';
  btn.style.color=txnAllMonths?'#fff':'var(--muted)';
  btn.style.borderColor=txnAllMonths?'var(--accent)':'var(--border2)';
  // Show/hide the month nav arrows when in all-months mode
  const nav=$('txn-month-label');
  const prev=document.querySelector('.mn-btn');
  const next=$('txn-month-next');
  [prev,next,nav].forEach(el=>{ if(el) el.style.opacity=txnAllMonths?'0.3':'1'; });
}

// ── EMPTY STATE HELPER ──────────────────────────────
function emptyState(icon,title,desc,btnLabel,btnAction){
  return '<div class="empty-state">'
    +'<div class="es-icon">'+icon+'</div>'
    +'<div class="es-title">'+title+'</div>'
    +'<div class="es-desc">'+desc+'</div>'
    +(btnLabel?'<button class="es-btn" onclick="'+btnAction+'">'+btnLabel+'</button>':'')
    +'</div>';
}

// ── DATA HELPERS ─────────────────────────────────

function autoProcessScheduledBills(){
  let changed=false;
  data.bills.forEach(b=>{
    if(b.status!=='Scheduled') return;
    const effectiveDue=b.paymentDueDate||b.dueDate;
    const d=daysUntil(effectiveDue);
    if(d>0) return; // only process today (d===0) or overdue (d<0)
    // Fall back to autoLogAccountId for auto-log bills that never had scheduledAccountId set
    const acId=b.scheduledAccountId||b.autoLogAccountId||0;
    if(b.scheduledAllocation){
      // ── Scheduled payment allocation (revolving + promo split) ──
      const {toRevolving=0,promoAllocs=[]}=b.scheduledAllocation;
      const total=parseFloat((toRevolving+promoAllocs.reduce((s,p)=>s+p.amount,0)).toFixed(2));
      migrateRevolvingBalance(b);
      if(toRevolving>0){
        const interest=b.noInterestPayment?0:calcAccruedInterest(b,effectiveDue);
        const principal=Math.max(0,toRevolving-interest);
        b.revolvingBalance=parseFloat(Math.max(0,(b.revolvingBalance||0)-principal).toFixed(2));
        b.balance=parseFloat(Math.max(0,(b.balance||0)-principal).toFixed(2));
        data.transactions.push({
          id:Date.now()+Math.random(),description:b.name+' - revolving payment',
          amount:parseFloat(toRevolving.toFixed(2)),type:'Debt Payment',date:today(),
          accountId:acId,methodLabel:'',billId:b.id
        });
      }
      promoAllocs.forEach(alloc=>{
        const txn=data.transactions.find(t=>t.id===alloc.id);if(!txn)return;
        b.balance=parseFloat(Math.max(0,(b.balance||0)-alloc.amount).toFixed(2));
        data.transactions.push({
          id:Date.now()+Math.random(),description:b.name+' - promo: '+txn.description,
          amount:parseFloat(alloc.amount.toFixed(2)),type:'Debt Payment',date:today(),
          accountId:acId,methodLabel:'',promoRef:txn.id,billId:b.id
        });
      });
      if(acId) adjustAccountBalance(acId,-total);
      delete b.noInterestPayment;
      delete b.scheduledAllocation;
    } else {
      const amt=b.scheduledAmount||b.amount||0;
      // Debit linked account
      if(acId) adjustAccountBalance(acId,-amt);
      // If debt, reduce balance
      if((b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo')&&b.balance>0){
        migrateRevolvingBalance(b);
        // Interest only on revolving portion (skip if flagged as no-interest payment)
        const interest=b.noInterestPayment?0:calcAccruedInterest(b,effectiveDue);
        const principal=Math.max(0,amt-interest);
        b.revolvingBalance=parseFloat(Math.max(0,(b.revolvingBalance||0)-principal).toFixed(2));
        b.balance=parseFloat(Math.max(0,b.balance-principal).toFixed(2));
        delete b.noInterestPayment; // clear after use
      }
      // Log transaction
      data.transactions.push({
        id:Date.now()+Math.random(),
        description:b.name+' payment (auto-processed)',
        amount:parseFloat(amt.toFixed(2)),
        type:(b.btype==='creditcard'||b.btype==='loan')?'Debt Payment':'Bill Payment',
        date:b.dueDate||today(),
        accountId:acId,
        billId:b.id,
        autoLogRef: b.autoLog ? b.id : undefined
      });
    }
    // Mark this cycle's payment as Paid, then advance the due date to the next
    // cycle if recurring. Previously this set status='Pending' for recurring
    // bills instead of 'Paid', so a bill that was just auto-paid would never
    // show as Paid for the cycle it was actually paid in — it jumped straight
    // to Pending for the next cycle, even though the payment and transaction
    // were already correctly recorded.
    b.status='Paid';
    if(b.dueDate&&b.recurring&&b.recurring!=='No'){
      b.dueDate=advanceDueDate(b.dueDate,b.recurring);
      b.scheduledAmount=null;
      b.scheduledAccountId=null;
      delete b.paymentDueDate;
    }
    changed=true;
  });

  // ── Process future extra payments whose date has arrived ──
  data.transactions.filter(tx=>tx.extraPayment&&!tx.processed&&tx.date&&tx.date<=today()).forEach(tx=>{
    if(tx.accountId){
      const ac=data.accounts.find(a=>a.id===tx.accountId);
      if(ac) ac.balance=parseFloat((ac.balance-tx.amount).toFixed(2));
    }
    tx.processed=true;
    changed=true;
  });

  // Single save after all mutations are complete
  if(changed) saveData();
}
let _extraPayTxnId=null; // null=new, set=editing existing

function openExtraPayment(billId, txnId){
  const b=data.bills.find(x=>x.id===billId);if(!b)return;
  _extraPayId=billId;
  _extraPayTxnId=txnId||null;
  const existingTxn=txnId?data.transactions.find(t=>t.id===txnId):null;
  const accs=data.accounts.filter(a=>a.type==='checking'||a.type==='savings'||a.type==='cash');
  const defId=existingTxn?existingTxn.accountId:(getDefaultAccountId()||'');
  $('ep-account').innerHTML='<option value="">-- No account linked --</option>'
    +accs.map(a=>`<option value="${a.id}"${a.id==defId?' selected':''}>${acTypeIcon[a.type]||''} ${a.name} (${usd(a.balance)})</option>`).join('');
  $('ep-amount').value=existingTxn?existingTxn.amount:'';
  $('ep-date').value=existingTxn?existingTxn.date:today();
  $('ep-zero-warning').style.display='none';
  const titleEl=$('modal-extrapay').querySelector('.modal-title');
  const btnEl=$('modal-extrapay').querySelector('.btn-primary');
  if(titleEl) titleEl.textContent=existingTxn?'Edit Extra Payment':'Extra Payment';
  if(btnEl) btnEl.textContent=existingTxn?'Update Payment':'Confirm Extra Payment';
  $('modal-extrapay').classList.add('open');
  setTimeout(()=>$('ep-amount').focus(),80);
}

function onEpAmountChange(){
  const b=data.bills.find(x=>x.id===_extraPayId);if(!b)return;
  const existingAmt=_extraPayTxnId?(data.transactions.find(t=>t.id===_extraPayTxnId)||{}).amount||0:0;
  const amt=sanitizeNum($('ep-amount').value)||0;
  // For edit: effective new balance = current balance + old amount - new amount
  const currentBal=b.balance||0;
  const newBal=Math.max(0,_extraPayTxnId?(currentBal+existingAmt-amt):(currentBal-amt));
  const warn=$('ep-zero-warning');
  if(newBal===0 && amt>0 && b.scheduledAmount){
    $('ep-zero-msg').textContent=`You have a scheduled payment of ${usd(b.scheduledAmount)} still set. You may want to cancel it after this payment.`;
    warn.style.display='block';
  } else if(newBal===0 && amt>0){
    $('ep-zero-msg').textContent='This payment will clear the remaining balance.';
    warn.style.display='block';
  } else {
    warn.style.display='none';
  }
}

function confirmExtraPayment(){
  const b=data.bills.find(x=>x.id===_extraPayId);if(!b)return;
  const amt=sanitizeNum($('ep-amount').value)||0;
  if(amt<=0){$('ep-amount').focus();return;}
  const acId=parseInt($('ep-account').value)||0;
  const date=$('ep-date').value||today();
  const isFuture=date>today();

  if(_extraPayTxnId){
    // ── EDIT existing extra payment ──
    const txn=data.transactions.find(t=>t.id===_extraPayTxnId);
    if(!txn)return;
    const oldAmt=txn.amount;
    const oldAcId=txn.accountId;
    const wasProcessed=!!txn.processed;
    const wasFuture=txn.date>today()&&!wasProcessed;
    // Reverse old card balance effect
    b.balance=parseFloat(((b.balance||0)+oldAmt).toFixed(2));
    // Reverse old account deduction only if it was already deducted
    if(!wasFuture&&oldAcId){
      const oldAc=data.accounts.find(a=>a.id===oldAcId);
      if(oldAc) oldAc.balance=parseFloat((oldAc.balance+oldAmt).toFixed(2));
    }
    // Apply new card balance effect
    b.balance=Math.max(0,parseFloat((b.balance-amt).toFixed(2)));
    // Apply new account deduction only if not future
    if(!isFuture&&acId){
      const ac=data.accounts.find(a=>a.id===acId);
      if(ac) ac.balance=parseFloat((ac.balance-amt).toFixed(2));
    }
    // Update transaction in place
    txn.amount=parseFloat(amt.toFixed(2));
    txn.accountId=acId;
    txn.date=date;
    if(isFuture){ delete txn.processed; } else { txn.processed=true; }
  } else {
    // ── NEW extra payment ──
    // Always reduce card balance immediately (committed reduction)
    b.balance=Math.max(0,parseFloat(((b.balance||0)-amt).toFixed(2)));
    // Only deduct from account if today or past
    if(!isFuture&&acId){
      const ac=data.accounts.find(a=>a.id===acId);
      if(ac) ac.balance=parseFloat((ac.balance-amt).toFixed(2));
    }
    const newTxn={
      id:Date.now(),
      description:b.name+' extra payment',
      amount:parseFloat(amt.toFixed(2)),
      type:'Debt Payment',
      date,
      accountId:acId,
      methodLabel:b.name,
      extraPayment:true,
      billId:_extraPayId
    };
    if(!isFuture) newTxn.processed=true;
    data.transactions.push(newTxn);
  }
  closeModal('extrapay');
  saveData();renderAll();
  haptic('medium');
}

function cancelExtraPayment(txnId){
  const txn=data.transactions.find(t=>t.id===txnId);if(!txn)return;
  const wasProcessed=!!txn.processed;
  // Always restore card balance (was always reduced at creation)
  const b=data.bills.find(x=>x.id===txn.billId||(txn.description&&txn.description.startsWith(x.name)&&(x.btype==='creditcard'||x.btype==='loan')));
  if(b) b.balance=parseFloat(((b.balance||0)+txn.amount).toFixed(2));
  // Only restore account if payment was already processed (account was debited)
  if(wasProcessed&&txn.accountId){
    const ac=data.accounts.find(a=>a.id===txn.accountId);
    if(ac) ac.balance=parseFloat((ac.balance+txn.amount).toFixed(2));
  }
  deleteItem('transactions',txnId);
}
// ─────────────────────────────────────────────────────────────────

function revertToPending(id){
  const b=data.bills.find(x=>x.id===id);if(!b)return;
  const isAutoLog=b.autoLog&&b.autoLogAccountId;
  showConfirm({
    icon:'↩️', title:'Cancel scheduled payment?',
    msg:b.name+' will return to Pending status.'+(isAutoLog?' It will not auto-pay until you schedule it again.':''),
    okLabel:'Cancel Payment', okStyle:'background:var(--red);color:#fff',
    onOk:()=>{
      b.status='Pending';
      b.scheduledAmount=null;
      b.scheduledAccountId=null;
      // Auto-log bills are normally never "really" Pending — they pass through it
      // briefly right after paying, then flip back to Scheduled on the monthly reset.
      // This flag marks a genuine user cancellation so the health card can count it
      // as Pending without also counting that normal transient window.
      if(isAutoLog) b._userCancelled=true; else delete b._userCancelled;
      saveData();renderSections('alerts','bills','debt');renderBillsManage();
    }
  });
}

function skipBillMonth(id){
  const b=data.bills.find(x=>x.id===id);if(!b)return;
  const m=today().slice(0,7);
  const mLabel=new Date(m+'-02').toLocaleString('default',{month:'long',year:'numeric'});
  showConfirm({
    icon:'»', title:'Skip this month?',
    msg:b.name+' will be hidden from '+mLabel+'. The balance stays unchanged and it will reappear next month.',
    okLabel:'Skip Month', okStyle:'background:var(--accent);color:#fff',
    onOk:()=>{
      b.skipMonths=[...(b.skipMonths||[]),m];
      saveData();renderSections('alerts','bills','debt');
    }
  });
}

function unskipBillMonth(id){
  const b=data.bills.find(x=>x.id===id);if(!b)return;
  const m=today().slice(0,7);
  b.skipMonths=(b.skipMonths||[]).filter(x=>x!==m);
  saveData();renderSections('alerts','bills','debt');
}

function flashBillCard(id, color){
  // Brief color flash on the bill card after a status change
  setTimeout(()=>{
    const card=document.querySelector('#bill-list .card[data-bill-id="'+id+'"]');
    if(!card) return;
    const col=color==='green'?'rgba(34,197,94,.2)':'rgba(59,130,246,.2)';
    card.style.transition='background .1s';
    card.style.background=col;
    setTimeout(()=>{ card.style.background=''; },600);
  },100);
}


let _scheduleExpenseId=null;

function openScheduleExpense(id){
  const e=data.expenses.find(x=>x.id===id);if(!e)return;
  _scheduleExpenseId=id;
  _scheduleBillId=null;
  $('sb-name').textContent=e.description||e.category;
  $('sb-due').textContent=e.date?'Due: '+fmtDate(e.date):'';
  $('sb-min-val').textContent=usd(e.amount);
  $('sb-custom').value='';
  $('sb-custom').placeholder='e.g. '+e.amount;
  checkNoAccountsNudge('sb-no-accounts-nudge');
  populateAccountSelects();
  $('sb-account').value=getDefaultAccountId()||'';
  _sbAmount=e.amount;
  $('sb-min-btn').style.outline='2px solid var(--accent)';
  const sbWrap=$('sb-website-wrap');
  if(sbWrap) sbWrap.style.display='none';
  $('modal-schedulebill').classList.add('open');
}

function confirmScheduleExpense(){
  const e=data.expenses.find(x=>x.id===_scheduleExpenseId);if(!e)return;
  const amt=sanitizeNum($('sb-custom').value)||_sbAmount||e.amount;
  const acId=parseInt($('sb-account').value)||0;
  if(!amt||amt<=0){showToast('Enter a valid amount','error');return;}
  if(!acId){showToast('Please select a Pay From account','error');return;}
  const doMark=()=>{
    e.paidMonth=today().slice(0,7);
    adjustAccountBalance(acId,-amt);
    data.transactions.push({
      id:Date.now()+Math.random(),
      description:e.description||e.category,
      amount:amt,type:'Bill Payment',
      date:today(),accountId:acId,
      category:e.category,
      methodLabel:(data.accounts||[]).find(a=>a.id===acId)?.name||'',
      note:'Manual expense payment'
    });
    _scheduleExpenseId=null;
    closeModal('schedulebill');
    saveData();renderSections('bills','insights');
    showToast('Expense logged — '+usd(amt));
  };
  const bal=getAccountBalance(acId);
  if(bal!==null&&amt>bal){
    showConfirm({
      icon:'⚠️',title:'Overdraft warning',
      msg:'This would overdraw the account by '+usd(amt-bal)+'. Continue anyway?',
      okLabel:'Continue',okStyle:'background:var(--yellow);color:#000',
      onOk:doMark
    });
    return;
  }
  doMark();
}

// ── Paid early (auto-log expense paid ahead of its date) ────────
// Records the chosen month (current or future) as Paid so the auto-log skips it. Default:
// the payment is deducted from the item's auto-log account NOW (you are paying now, so the
// balance drops now). Alternative: "no balance change" for when the account balance in the
// app already reflects the payment (e.g. it was caught by a reconciliation).
// The transaction is dated the 1st of a future month (today for the current month) so the
// autoLogRef+month checks (runAutoLog, status, Scheduled totals) see that month as paid;
// the note records the real payment date. Delete/Undo credit the account back via accountId.
function _paidEarlyDate(key){
  return key===today().slice(0,7)?today():(key+'-01');
}
function findPaidEarlyTxn(e,key){
  const mo=key||today().slice(0,7);
  return data.transactions.find(tx=>tx.prepaid&&tx.autoLogRef===e.id&&tx.date&&tx.date.slice(0,7)===mo);
}
function _recordPaidEarly(e,mo,deduct){
  const acId=e.autoLogAccountId||getDefaultAccountId()||0;
  const useAcct=deduct&&acId?acId:0;
  if(useAcct) adjustAccountBalance(useAcct,-e.amount);
  data.transactions.push({
    id:Date.now()+Math.random(),
    description:e.description||e.category,
    amount:e.amount,type:'Bill Payment',
    date:_paidEarlyDate(mo),accountId:useAcct,
    methodLabel:useAcct?((data.accounts||[]).find(a=>a.id===useAcct)?.name||''):'',
    category:e.category,
    autoLogRef:e.id,prepaid:true,
    note:'Paid early on '+today()+(mo!==today().slice(0,7)?' for '+mo:'')+(useAcct?'':' - no balance change')
  });
  saveData();renderSections('bills','insights','networth');
  showToast((e.description||e.category)+' marked paid'+(useAcct?' - '+usd(e.amount)+' deducted':' - no balance change'));
}
function markExpensePaidEarly(id,key){
  const e=data.expenses.find(x=>x.id===id);if(!e)return;
  const mo=key||today().slice(0,7);
  if(mo<today().slice(0,7)){showToast('Only the current or a future month','error');return;}
  const already=data.transactions.some(tx=>tx.autoLogRef===e.id&&tx.date&&tx.date.slice(0,7)===mo);
  if(already){showToast('Already logged for that month','error');return;}
  const acId=e.autoLogAccountId||getDefaultAccountId()||0;
  const acName=((data.accounts||[]).find(a=>a.id===acId)||{}).name||'your account';
  const bal=acId?getAccountBalance(acId):null;
  const warn=(bal!==null&&e.amount>bal)?' This would overdraw it by '+usd(e.amount-bal)+'.':'';
  showConfirm({
    icon:'💸',title:'Pay '+(e.description||e.category)+' early?',
    msg:'Deduct '+usd(e.amount)+' from '+acName+' now and mark '+mo+' as paid.'+warn,
    okLabel:'Deduct '+usd(e.amount)+' now',
    okStyle:'background:var(--green);color:#000',
    onOk:()=>_recordPaidEarly(e,mo,true),
    onCancel:()=>setTimeout(()=>{
      // Second chance: the money may already be reflected in the app's balance.
      // (Deferred: _confirmCancel clears the callback right after onCancel returns.)
      showConfirm({
        icon:'🧾',title:'Already counted in your balance?',
        msg:'Mark '+mo+' as paid WITHOUT changing any balance. Use this only if the app balance already reflects this payment.',
        okLabel:'Mark paid, no change',
        okStyle:'background:var(--accent);color:#fff',
        onOk:()=>_recordPaidEarly(e,mo,false)
      });
    },0)
  });
}
function undoExpensePaidEarly(id,key){
  const e=data.expenses.find(x=>x.id===id);if(!e)return;
  const tx=findPaidEarlyTxn(e,key);
  if(!tx)return;
  // Credit back whatever this payment deducted (accountId 0 = nothing was deducted).
  if(tx.accountId) adjustAccountBalance(tx.accountId,tx.amount);
  data.transactions=data.transactions.filter(t=>t!==tx);
  saveData();renderSections('bills','insights','networth');
  showToast('Paid early removed');
}
function undoExpensePaid(id){
  const e=data.expenses.find(x=>x.id===id);if(!e)return;
  e.paidMonth=null;
  saveData();renderSections('bills','insights');
  showToast('Expense marked unpaid');
}
// Schedule regular (non-debt) bill
let _scheduleBillId=null;
function openScheduleBill(id){
  const b=data.bills.find(x=>x.id===id);if(!b)return;
  _scheduleBillId=id;
  _scheduleExpenseId=null;
  $('sb-name').textContent=b.name;
  $('sb-due').textContent='Due: '+fmtDate(b.dueDate);
  $('sb-min-val').textContent=usd(b.amount);
  $('sb-custom').value='';
  $('sb-custom').placeholder='e.g. '+b.amount;
  checkNoAccountsNudge('sb-no-accounts-nudge');
  populateAccountSelects();
  $('sb-account').value=getDefaultAccountId()||'';
  _sbAmount=b.amount;
  $('sb-min-btn').style.outline='2px solid var(--accent)';
  // Website button
  const sbWrap=$('sb-website-wrap'), sbBtn=$('sb-website-btn');
  if(sbWrap&&sbBtn){
    const url=b.url?normUrl(b.url):'';
    sbWrap.style.display=url?'block':'none';
    if(url){ sbBtn.href='https://'+url.replace(/^https?:\/\//,''); sbBtn.textContent=''; sbBtn.innerHTML='🌐 Go to '+linkHost(url)+' &nbsp;→'; }
  }
  $('modal-schedulebill').classList.add('open');
}
let _sbAmount=0;
function sbSelect(type){
  if(type==='min'){
    $('sb-min-btn').style.outline='2px solid var(--accent)';
    $('sb-custom').value='';
    const b=data.bills.find(x=>x.id===_scheduleBillId);
    if(b) _sbAmount=b.amount;
    // For expenses _sbAmount was already set in openScheduleExpense
  } else {
    $('sb-min-btn').style.outline='none';
    _sbAmount=sanitizeNum($('sb-custom').value)||0;
  }
}
function confirmScheduleBill(){
  if(_scheduleExpenseId){ confirmScheduleExpense(); return; }
  const b=data.bills.find(x=>x.id===_scheduleBillId);if(!b)return;
  const amt=sanitizeNum($('sb-custom').value)||_sbAmount||b.amount;
  const acId=parseInt($('sb-account').value)||0;
  if(!amt||amt<=0){showToast(t('Enter a valid amount'),'error');return;}
  if(!acId){showToast(t('Please select a Pay From account'),'error');return;}
  const _doSchedule=()=>{
    b.status='Scheduled';
    b.scheduledAmount=amt;
    b.scheduledAccountId=acId;
    delete b._userCancelled;
    closeModal('schedulebill');
    haptic('medium');
    saveData();renderSections('alerts','bills','debt');
    flashBillCard(_scheduleBillId,'blue');
    showToast('Payment scheduled - '+usd(amt));
  };
  const bal=getAccountBalance(acId);
  if(bal!==null&&amt>bal){
    showConfirm({
      icon:'⚠️', title:'Overdraft warning',
      msg:'Scheduling '+usd(amt)+' would overdraw this account by '+usd(amt-bal)+'. Continue anyway?',
      okLabel:'Continue', okStyle:'background:var(--yellow);color:#000',
      onOk:_doSchedule
    });
  } else { _doSchedule(); }
}

// ── DEBT PAYMENT FLOW ────────────────────────────
let _payDebtId=null;
let _payDebtAmount=0;
let _payDebtType='min';
let _noInterest=false;
let _extraPayId=null;

function openPayDebt(id){
  const b=data.bills.find(x=>x.id===id);if(!b)return;
  _payDebtId=id;
  $('pd-name').textContent=b.name;
  $('pd-balance').textContent=usd(b.balance||0);
  $('pd-apr').textContent=pct(b.apr||0);
  const minAmt=b.balance>0?(b.amount||0):0;
  const fullAmt=b.balance||0;
  $('pd-min-val').textContent=usd(minAmt);
  $('pd-sug-val').textContent=usd(minAmt);
  $('pd-full-val').textContent=usd(fullAmt);
  // Debt Plan recommendation — recomputed live each time, never cached, so it's
  // always based on your current income/expenses/bills rather than a stale snapshot.
  const debtPlanRec=getDebtPlanRecommendation(id);
  const dpWrap=$('pd-debtplan-wrap'), dpLinkWrap=$('pd-debtplan-link-wrap');
  if(debtPlanRec){
    dpWrap.style.display='block';
    dpLinkWrap.style.display='block';
    $('pd-debtplan-method').textContent=debtPlanRec.method;
    $('pd-debtplan-val').textContent=usd(debtPlanRec.amount);
    $('pd-debtplan-note').textContent=debtPlanRec.isPriority
      ? 'Priority debt this month'
      : 'Minimum only — focus is on '+debtPlanRec.priorityName;
  } else {
    dpWrap.style.display='none';
    dpLinkWrap.style.display='none';
  }
  $('pd-custom').value='';
  $('pd-breakdown').style.display='none';
  // Statement Balance button
  const stmtBal=b.statementBalance||0;
  $('pd-sug-btn').style.display='';
  $('pd-sug-val').textContent=stmtBal>0?usd(stmtBal):'Set amount';
  // Reset no-interest state
  _noInterest=false;
  const niChk=$('pd-no-interest'),niWrap=$('pd-no-interest-wrap');
  if(niChk) niChk.checked=false;
  if(niWrap) niWrap.style.display='none';
  // Edit mode: pre-fill if already scheduled
  const confirmBtn=$('pd-confirm-btn');
  if(b.scheduledAmount){
    $('pd-custom').value=b.scheduledAmount;
    _payDebtAmount=b.scheduledAmount;
    _payDebtType='custom';
    highlightPayBtn(null);
    if(b.noInterestPayment){
      _noInterest=true;
      if(niChk){niChk.checked=true;}
    }
    if(niWrap) niWrap.style.display='block';
    updatePayBreakdown(b,b.scheduledAmount);
    if(confirmBtn) confirmBtn.textContent='Update Payment';
  } else {
    if(confirmBtn) confirmBtn.textContent='Confirm Payment';
    if(b.isSpendingCard){
      selectPayAmount('statement');
    } else {
      _payDebtAmount=minAmt;
      _payDebtType='min';
      highlightPayBtn('pd-min-btn');
      updatePayBreakdown(b,minAmt);
    }
  }
  checkNoAccountsNudge('pd-no-accounts-nudge');
  populateAccountSelects();
  $('pd-account').value=getDefaultAccountId()||'';
  // ── Promo split balance display ───────────────────────────
  migrateRevolvingBalance(b);
  const revolving=getRevolvingBalance(b);
  const promoTotal=Math.max(0,(b.balance||0)-revolving);
  // Only show promo split if there are actual active promo transactions on this card
  const activePromoItems=data.transactions.filter(tx=>tx.cardId===id&&tx.promoType&&tx.promoEnd).filter(tx=>{
    const paid=data.transactions.filter(t=>t.promoRef===tx.id).reduce((s,t)=>s+t.amount,0);
    return tx.amount-paid>0.01;
  });
  const hasPromo=promoTotal>0&&activePromoItems.length>0;
  const splitEl=$('pd-balance-split');
  if(splitEl) splitEl.style.display=hasPromo?'flex':'none';
  if(hasPromo){
    const revInterest=calcAccruedInterest(b,b.paymentDueDate||b.dueDate||today(),revolving);
    if($('pd-revolving-val')) $('pd-revolving-val').textContent=usd(revolving);
    if($('pd-revolving-interest')) $('pd-revolving-interest').textContent=
      revolving>0?`~${usd(revInterest)}/mo interest`:'No revolving balance';
    if($('pd-promo-val')) $('pd-promo-val').textContent=usd(promoTotal);
    const promoItems=data.transactions.filter(tx=>tx.cardId===id&&tx.promoType&&tx.promoEnd);
    const activeItems=promoItems.filter(tx=>{
      const paid=data.transactions.filter(t=>t.promoRef===tx.id).reduce((s,t)=>s+t.amount,0);
      return tx.amount-paid>0.01;
    });
    if($('pd-promo-count')) $('pd-promo-count').textContent=activeItems.length+' active item'+(activeItems.length===1?'':'s');
  }
  const allocSec=$('pd-alloc-section');
  if(allocSec) allocSec.style.display=hasPromo?'block':'none';
  if(hasPromo) buildAllocRows(b);
  // Website button
  const pdWrap=$('pd-website-wrap'), pdBtn=$('pd-website-btn');
  if(pdWrap&&pdBtn){
    const url=b.url?normUrl(b.url):'';
    pdWrap.style.display=url?'block':'none';
    if(url){ pdBtn.href='https://'+url.replace(/^https?:\/\//,''); pdBtn.innerHTML='🌐 Go to '+linkHost(url)+' &nbsp;→'; }
  }
  if($('pd-due-date')) $('pd-due-date').value=b.paymentDueDate||b.dueDate||'';
  if($('pd-date-warning')) $('pd-date-warning').style.display='none';
  if($('pd-bill-due-display')){
    const d=b.dueDate?new Date(b.dueDate+'T12:00:00').toLocaleDateString('default',{month:'long',day:'numeric',year:'numeric'}):'Not set';
    $('pd-bill-due-display').textContent=d;
  }
  $('modal-paydebt').classList.add('open');
}

function checkPayByDate(){
  const b=data.bills.find(x=>x.id===_payDebtId);
  const warn=$('pd-date-warning');
  if(!warn||!b||!b.dueDate) return;
  const payBy=$('pd-due-date')?.value;
  warn.style.display=(payBy&&payBy>b.dueDate)?'block':'none';
}

function selectPayAmount(type){
  const b=data.bills.find(x=>x.id===_payDebtId);if(!b)return;
  _payDebtType=type;
  const niChk=$('pd-no-interest'),niWrap=$('pd-no-interest-wrap');
  if(type==='min'){
    _payDebtAmount=b.balance>0?(b.amount||0):0;
    highlightPayBtn('pd-min-btn');
    _noInterest=false;
    if(niChk) niChk.checked=false;
    if(niWrap) niWrap.style.display='none';
  } else if(type==='statement'){
    const stmtAmt=b.statementBalance||0;
    if(stmtAmt>0){ $('pd-custom').value=stmtAmt; _payDebtAmount=stmtAmt; }
    else{ $('pd-custom').value=''; _payDebtAmount=0; setTimeout(()=>$('pd-custom').focus(),50); }
    highlightPayBtn('pd-sug-btn');
    _noInterest=true;
    if(niChk) niChk.checked=true;
    if(niWrap) niWrap.style.display='block';
  } else if(type==='debtplan'){
    const rec=getDebtPlanRecommendation(b.id);
    _payDebtAmount=rec?rec.amount:(b.amount||0);
    highlightPayBtn('pd-debtplan-btn');
    _noInterest=false;
    if(niChk) niChk.checked=false;
    if(niWrap) niWrap.style.display='none';
  } else if(type==='full'){
    _payDebtAmount=b.balance||0;
    highlightPayBtn('pd-full-btn');
    _noInterest=true;
    if(niChk) niChk.checked=true;
    if(niWrap) niWrap.style.display='block';
  } else if(type==='custom'){
    _payDebtAmount=sanitizeNum($('pd-custom').value)||0;
    highlightPayBtn(null);
    if(niWrap) niWrap.style.display='block';
    _noInterest=niChk?niChk.checked:false;
  }
  updatePayBreakdown(b,_payDebtAmount);
}

function highlightPayBtn(activeId){
  ['pd-min-btn','pd-sug-btn','pd-debtplan-btn','pd-full-btn'].forEach(id=>{
    const el=$(id);if(!el)return;
    el.style.outline=id===activeId?'2px solid var(--accent)':'none';
  });
}

function updatePayBreakdown(b,amount){
  if(!amount||amount<=0){$('pd-breakdown').style.display='none';return;}
  let interest,principal,newBal;
  if(_noInterest){
    interest=0;
    principal=parseFloat(Math.min(amount,b.balance||0).toFixed(2));
    newBal=parseFloat(Math.max(0,(b.balance||0)-principal).toFixed(2));
  } else {
    const payDate=$('pd-due-date')?.value||b.paymentDueDate||b.dueDate||today();
    interest=calcAccruedInterest(b,payDate,b.balance||0);
    principal=parseFloat(Math.min(amount-interest,b.balance||0).toFixed(2));
    newBal=parseFloat(Math.max(0,(b.balance||0)-principal).toFixed(2));
  }
  $('pd-interest-portion').textContent=usd(Math.max(0,interest));
  $('pd-principal-portion').textContent=usd(Math.max(0,principal));
  $('pd-new-balance').textContent=usd(newBal);
  $('pd-breakdown').style.display='block';
}

function toggleNoInterest(){
  const chk=$('pd-no-interest');
  const b=data.bills.find(x=>x.id===_payDebtId);if(!b||!chk)return;
  if(document.activeElement!==chk) chk.checked=!chk.checked;
  _noInterest=chk.checked;
  const amt=_payDebtType==='custom'?sanitizeNum($('pd-custom').value)||0:_payDebtAmount;
  updatePayBreakdown(b,amt);
}

function confirmDebtPayment(){
  const b=data.bills.find(x=>x.id===_payDebtId);if(!b)return;
  const hasPromo=$('pd-alloc-section')&&$('pd-alloc-section').style.display!=='none';

  if(hasPromo){
    // ── Allocation mode (split revolving + promo items) ───────
    const toRevolving=parseFloat($('pd-alloc-revolving')?.value)||0;
    const promoAllocs=[];
    document.querySelectorAll('[id^="pd-alloc-promo-"]').forEach(inp=>{
      const pid=parseInt(inp.dataset.promoId);
      const amt=parseFloat(inp.value)||0;
      if(amt>0) promoAllocs.push({id:pid,amount:amt});
    });
    const total=parseFloat((toRevolving+promoAllocs.reduce((s,p)=>s+p.amount,0)).toFixed(2));
    const acId=parseInt($('pd-account').value)||0;
    if(!total||total<=0){showToast(t('Enter a valid amount'),'error');return;}
    if(!acId){showToast(t('Please select a Pay From account'),'error');return;}
    const _doScheduleAlloc=()=>{
      b.scheduledAmount=total;
      b.scheduledAccountId=acId;
      b.scheduledAllocation={toRevolving,promoAllocs};
      b.status='Scheduled';
      delete b._userCancelled;
      if(_noInterest) b.noInterestPayment=true; else delete b.noInterestPayment;
      const newDue=$('pd-due-date')?.value;
      if(newDue) b.paymentDueDate=newDue; else delete b.paymentDueDate;
      const effDue=b.paymentDueDate||b.dueDate;
      const isPastDue=effDue&&daysUntil(effDue)<=0;
      if(isPastDue) autoProcessScheduledBills();
      closeModal('paydebt');saveData();renderSections('alerts','bills','debt','networth','txns');
      showToast(isPastDue?'Payment of '+usd(total)+' processed!':'Payment of '+usd(total)+' scheduled!');
    };
    if(acId){
      const bal=getAccountBalance(acId);
      if(bal!==null&&total>bal){
        showConfirm({
          icon:'⚠️', title:'Overdraft warning',
          msg:'Payment of '+usd(total)+' would overdraw this account by '+usd(total-bal)+'. Continue anyway?',
          okLabel:'Continue', okStyle:'background:var(--yellow);color:#000',
          onOk:_doScheduleAlloc
        });
        return;
      }
    }
    _doScheduleAlloc();
  } else {
    // ── Standard scheduling mode ──────────────────────────────
    const amount=_payDebtType==='custom'
      ? sanitizeNum($('pd-custom').value)||0
      : _payDebtAmount;
    const acId=parseInt($('pd-account').value)||0;
    if(!amount||amount<=0){showToast(t('Enter a valid amount'),'error');return;}
    if(!acId){showToast(t('Please select a Pay From account'),'error');return;}
    if(acId){
      const bal=getAccountBalance(acId);
      if(bal!==null&&amount>bal){
        showConfirm({
          icon:'⚠️', title:'Overdraft warning',
          msg:'This payment of '+usd(amount)+' would overdraw this account by '+usd(amount-bal)+'. Continue anyway?',
          okLabel:'Continue', okStyle:'background:var(--yellow);color:#000',
          onOk:()=>{
            applyGeneralPaymentToPromos(b.id,amount);
            b.scheduledAmount=parseFloat(amount.toFixed(2));
            b.scheduledAccountId=acId;
            b.status='Scheduled';
            delete b._userCancelled;
            if(_noInterest) b.noInterestPayment=true; else delete b.noInterestPayment;
            const newDue=$('pd-due-date')?.value;
            if(newDue) b.paymentDueDate=newDue; else delete b.paymentDueDate;
            const effDue1=b.paymentDueDate||b.dueDate;
            const isPastDue1=effDue1&&daysUntil(effDue1)<=0;
            if(isPastDue1) autoProcessScheduledBills();
            closeModal('paydebt');saveData();renderSections('alerts','bills','debt','networth','txns');
            showToast(isPastDue1?'Payment of '+usd(amount)+' processed!':'Payment of '+usd(amount)+' scheduled!');
          }
        });
        return;
      }
    }
    applyGeneralPaymentToPromos(b.id,amount);
    b.scheduledAmount=parseFloat(amount.toFixed(2));
    b.scheduledAccountId=acId;
    b.status='Scheduled';
    delete b._userCancelled;
    if(_noInterest) b.noInterestPayment=true; else delete b.noInterestPayment;
    const newDue=$('pd-due-date')?.value;
    if(newDue) b.paymentDueDate=newDue; else delete b.paymentDueDate;
    const effDue=b.paymentDueDate||b.dueDate;
    const isPastDue=effDue&&daysUntil(effDue)<=0;
    if(isPastDue) autoProcessScheduledBills();
    closeModal('paydebt');saveData();renderSections('alerts','bills','debt','networth','txns');
    showToast(isPastDue?'Payment of '+usd(amount)+' processed!':'Payment of '+usd(amount)+' scheduled!');
  }
}
// Check if an inactive card has been used recently (within 90 days via logged purchases)
function getLastPurchaseDate(billId,nameHint){
  let purchases;
  if(billId){
    purchases=data.transactions.filter(t=>t.type==='Purchase'&&t.cardId===billId&&t.date);
  } else if(nameHint){
    const creditCards=data.bills.filter(b=>b.btype==='creditcard');
    const match=creditCards.find(c=>
      c.name.toLowerCase().includes(nameHint.toLowerCase().split(' ')[0])||
      nameHint.toLowerCase().includes(c.name.toLowerCase().split(' ')[0])
    );
    purchases=match?data.transactions.filter(t=>t.type==='Purchase'&&t.cardId===match.id&&t.date):[];
  } else { return null; }
  if(!purchases.length) return null;
  return purchases.sort((a,b)=>b.date.localeCompare(a.date))[0].date;
}
function cardLastUsed(cardName){ return getLastPurchaseDate(null,cardName); }

// After a purchase on a credit card, reset any matching inactive card reminder
function resetInactiveCardForPurchase(cardId){
  if(!cardId) return;
  const bill=data.bills.find(b=>b.id===cardId);if(!bill) return;
  // Find inactive card that matches this credit card by name
  const match=data.cards.find(c=>
    c.name.toLowerCase().includes(bill.name.toLowerCase().split(' ')[0])||
    bill.name.toLowerCase().includes(c.name.toLowerCase().split(' ')[0])
  );
  if(match){
    const next=new Date();next.setDate(next.getDate()+90);
    match.nextReminder=next.toISOString().split('T')[0];
    match.reminderDays=90;
  }
}

// Compute whether inactive card alert should show (no purchases in 90 days)
function cardIsInactive(c){
  const last=cardLastUsed(c.name);
  if(!last) return daysUntil(c.nextReminder)<=0; // fallback to old logic if no purchases logged
  return daysUntil(last) <= -90; // more than 90 days since last purchase
}
// calendar picker state
let _calPending={name:'',date:'',notes:''};
function addToCalendar(name,date,notes){
  _calPending={name,date,notes};
  $('cal-event-name').textContent=name;
  $('cal-event-date').textContent=date;
  $('modal-calpick').classList.add('open');
}
function calGoogle(){
  const{name,date,notes}=_calPending;
  const d=new Date(date+'T12:00:00'),pad=n=>String(n).padStart(2,'0');
  const dt=`${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}`;
  window.open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('💰 '+name)}&dates=${dt}/${dt}&details=${encodeURIComponent(notes||'')}`, '_blank');
  closeModal('calpick');
}
function calIcal(){
  const{name,date,notes}=_calPending;
  const d=new Date(date+'T12:00:00'),pad=n=>String(n).padStart(2,'0');
  const dt=`${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}`;
  const uid=`financeos-${Date.now()}@local`;
  const stamp=new Date().toISOString().replace(/[-:.]/g,'').slice(0,15)+'Z';
  const ics=[
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FinanceOS//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dt}`,
    `DTEND;VALUE=DATE:${dt}`,
    `SUMMARY:💰 ${name}`,
    `DESCRIPTION:${(notes||'').replace(/\n/g,'\\n')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT1440M',
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder: ${name}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
  const blob=new Blob([ics],{type:'text/calendar;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=`${name.replace(/[^a-z0-9]/gi,'-').toLowerCase()}.ics`;
  a.click();
  URL.revokeObjectURL(url);
  closeModal('calpick');
  showToast('Calendar file downloaded!');
}
function toggleSchedule(id){
  const el=$(id);if(!el)return;
  el.style.display=el.style.display==='none'?'block':'none';
}

// ── VISUAL HELPERS ───────────────────────────────
function statusColor(s){return{Paid:'#22c55e',Scheduled:'#3b82f6',Pending:'#f59e0b',Overdue:'#ef4444',Skipped:'#6b7280'}[s]||'#888';}

// Is this card/loan effectively "nothing owed right now"? Used throughout the
// app to hide $0 debts from bill lists, overdue counts, and cash-flow totals.
// Cards flagged isSpendingCard (paid in full every month, e.g. used for
// ongoing spending like gas) are deliberately excluded from this check:
// they legitimately sit at $0 for stretches of the cycle but are still a
// real recurring obligation and shouldn't vanish from every month's view
// just because nothing happens to be owed at this exact moment.
function isZeroBalanceCard(b){
  if(b.isSpendingCard) return false;
  return (b.btype==='creditcard'||b.btype==='loan')&&!(b.balance>0);
}
// A spending card sitting at $0 owes nothing right now. It stays a real recurring bill
// (so isZeroBalanceCard/Debt deliberately exempt it), but for *this month's* overdue /
// pending / due-soon tallies there is nothing to pay, so it must not count as one.
// Once it has a balance again it behaves as normal.
function isNothingDueNow(b){
  return !!b.isSpendingCard&&b.btype==='creditcard'&&!(b.balance>0);
}
function isZeroBalanceDebt(b){
  if(b.isSpendingCard) return false;
  return (b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo')&&!(b.balance>0);
}

// Roll a due date forward to the next occurrence on/after today, based on recurrence.
// Shared by the monthly bill reset and by purchase logging (so a charge on a stale
// overdue card snaps its due date back into the current cycle instead of staying frozen).
function advanceDueDate(dueDate, recurring){
  if(!dueDate) return dueDate;
  let d=new Date(dueDate+'T12:00:00');
  let steps=0;
  do{
    if(recurring==='Monthly')         d.setMonth(d.getMonth()+1);
    else if(recurring==='Weekly')     d.setDate(d.getDate()+7);
    else if(recurring==='Bi-weekly')  d.setDate(d.getDate()+14);
    else if(recurring==='Quarterly')  d.setMonth(d.getMonth()+3);
    else if(recurring==='Yearly'||recurring==='Annually') d.setFullYear(d.getFullYear()+1);
    else return dueDate; // "No"/One-time or unrecognized: leave as-is
    steps++;
  } while(d.getTime() < Date.now() && steps < 60);
  return d.toISOString().split('T')[0];
}
function recurBadge(freq){
  if(!freq||freq==='One-time')return'';
  const map={Weekly:['#06b6d4','🔁'],'Bi-weekly':['#8b5cf6','🔁'],Monthly:['#5070f0','🔄'],Yearly:['#f59e0b','📆']};
  const[c,icon]=map[freq]||['#888','🔁'];
  return`<span class="recur-badge" style="background:${c}22;color:${c}">${freq} ${icon}</span>`;
}

// Computes the calendar due date for the Nth scheduled payment (1-based) of a
// debt, starting from its current due date and stepping forward by its
// recurrence. monthIndex=1 returns the due date itself. Falls back to a
// monthly cadence if the recurrence is missing/unrecognized, since debt
// payoff schedules are overwhelmingly monthly by nature.
function scheduleDateFor(baseDueDate, recurring, monthIndex){
  if(!baseDueDate) return null;
  const d=new Date(baseDueDate+'T12:00:00');
  const steps=monthIndex-1;
  if(recurring==='Weekly')          d.setDate(d.getDate()+steps*7);
  else if(recurring==='Bi-weekly')  d.setDate(d.getDate()+steps*14);
  else if(recurring==='Quarterly')  d.setMonth(d.getMonth()+steps*3);
  else if(recurring==='Yearly'||recurring==='Annually') d.setFullYear(d.getFullYear()+steps);
  else                               d.setMonth(d.getMonth()+steps); // Monthly or fallback
  return d.toISOString().split('T')[0];
}
// Compact display format for a schedule row's due date, e.g. "Oct 4, 26".
function fmtSchedDate(dateStr){
  if(!dateStr) return '—';
  const d=new Date(dateStr+'T12:00:00');
  return d.toLocaleDateString('default',{month:'short',day:'numeric',year:'2-digit'});
}

// ── DEBT PLANNER ENGINE ──────────────────────────
function setMethod(m){
  if(!DEBT_METHODS.includes(m)) m='avalanche';
  debtMethod=m;
  data.debtMethod=m;
  syncMethodButtons(m);
  saveData();
  renderDebt();
}
function syncMethodButtons(m){
  DEBT_METHODS.forEach(k=>{
    const b=$('btn-'+k), c=$('chk-'+k);
    if(b) b.classList.toggle('active',m===k);
    if(c) c.style.display=m===k?'inline':'none';
  });
}

// APR the planner should use for a debt on a given projected payment date.
// A tracked promo (promoEndDate + regularApr) reverts to regularApr for any
// payment dated after the promo ends, mirroring what autoExpirePromos() does
// to the real bill once that date arrives.
function planAprFor(d, dateStr){
  if(d.promoEndDate && d.regularApr!=null && dateStr && dateStr>d.promoEndDate) return d.regularApr||0;
  return d.apr||0;
}

// ── PROMO-AWARE PLANNING HELPERS ─────────────────────────────
// Purchase-level promos (deferred / installment) still owing on a card, soonest end first.
// Capped so they never add up to more than the card's balance.
function getPlanPromoLines(billId, balance){
  if(billId==null) return [];
  let left=(balance==null)?Infinity:balance;
  const out=[];
  data.transactions
    .filter(tx=>tx.cardId===billId&&tx.promoType&&tx.promoEnd&&tx.amount>0)
    .map(tx=>{
      const paid=data.transactions.filter(t=>t.promoRef===tx.id).reduce((s,t)=>s+t.amount,0);
      return {tx, remaining:Math.max(0,tx.amount-paid), end:tx.promoEnd};
    })
    .filter(p=>p.remaining>0.01)
    .sort((a,b)=>a.end<b.end?-1:(a.end>b.end?1:0))
    .forEach(p=>{
      const take=parseFloat(Math.min(p.remaining,left).toFixed(2));
      if(take>0.01){ out.push({tx:p.tx,remaining:take,end:p.end}); left-=take; }
    });
  return out;
}

// A debt's balance split into the regular (interest-bearing) part and its promo purchases.
// Payments reduce the regular part first, then promos soonest-ending first.
function buildPlanParts(d){
  const lines=getPlanPromoLines(d.id,d.balance);
  const promoTot=lines.reduce((s,p)=>s+p.remaining,0);
  const reg=parseFloat(Math.max(0,d.balance-promoTot).toFixed(2));
  const parts=[];
  if(reg>0.005||!lines.length) parts.push({kind:'reg',bal:reg});
  lines.forEach(p=>parts.push({kind:'promo',bal:p.remaining,end:p.end,tx:p.tx}));
  return parts;
}

// Monthly APR basis for one part of a debt on a given payment date. A promo purchase is 0%
// until its end date, then falls back to the card's regular APR.
function partAprFor(d, part, dateStr){
  if(part.kind==='promo'){
    if(part.end && dateStr && dateStr>part.end) return (d.afterApr!=null?d.afterApr:d.apr)||0;
    return 0;
  }
  return planAprFor(d,dateStr);
}

function _planAddDays(dateStr,n){
  const d=new Date(dateStr+'T12:00:00');
  d.setDate(d.getDate()+n);
  return d.toISOString().split('T')[0];
}
function _planBillId(d){ return d.billId!=null?d.billId:d.id; }

// Deadline Smart: a card with promo purchases becomes one line for its regular balance plus one
// line per promo purchase, so each promo can be given its own deadline.
function buildDeadlineLines(debts){
  const out=[];
  debts.forEach(b=>{
    const lines=getPlanPromoLines(b.id,b.balance);
    const billLevelPromo=!!(b.promoEndDate&&b.regularApr!=null&&b.promoEndDate>=today());
    if(!lines.length&&!billLevelPromo){ out.push({...b,billId:b.id,cardName:b.name,lineKind:'single'}); return; }
    const promoTot=lines.reduce((s,p)=>s+p.remaining,0);
    const regBal=parseFloat(Math.max(0,b.balance-promoTot).toFixed(2));
    const base={...b,billId:b.id,cardName:b.name,
      groupTotal:Math.max(b.scheduledAmount||0,b.amount||0),groupMin:b.amount||0,groupStatus:b.status};
    if(regBal>0.005){
      out.push({...base,balance:regBal,scheduledAmount:0,
        lineKind:billLevelPromo?'promo':'regular',lineEnd:billLevelPromo?b.promoEndDate:undefined});
    }
    lines.forEach(p=>{
      out.push({...base,id:b.id+'-p'+p.tx.id,
        name:b.name+' — '+(p.tx.description||'Promo purchase'),
        balance:p.remaining,apr:0,afterApr:b.apr,amount:0,scheduledAmount:0,noInterestPayment:false,
        lineKind:'promo',lineEnd:p.end,lineTx:p.tx,promoEndDate:undefined,regularApr:undefined});
    });
  });
  return out;
}

// opts.unlockId: treat this one bill as unlocked in month 1 even if Scheduled
// (used by the payment modal so editing a scheduled payment still shows what
// the plan would put there).
//
// Methods: avalanche (highest APR first), snowball (lowest balance first), deadline
// ("Deadline Smart": interest-bearing debts first by APR, each promo purchase on its own
// line with even monthly payments so it clears a week before its end date).
// For every method, interest is charged only on the non-promo part of a card.
function calcDebtPlan(debts, extra, opts){
  opts=opts||{};
  const isDL=(debtMethod==='deadline');
  const source=isDL?buildDeadlineLines(debts):debts;
  // Clone debts preserving original min payments.
  // lockFirst: a debt whose current payment is already Scheduled (manually or via
  // auto-log) is fixed at that amount for month 1 - the plan doesn't pile
  // leftover cash onto a payment that's already been set.
  let items=source.map(d=>{
    const parts=isDL
      ?((d.lineTx)?[{kind:'promo',bal:d.balance,end:d.lineEnd,tx:d.lineTx}]:[{kind:'reg',bal:d.balance}])
      :buildPlanParts(d);
    return {...d,parts,bal:d.balance,
      minPay:Math.max(d.scheduledAmount||0,d.amount||0)||d.amount||0,
      skipInterest:!!d.noInterestPayment,
      lockFirst:d.status==='Scheduled'&&_planBillId(d)!==opts.unlockId};
  });
  // Sort by method
  if(debtMethod==='avalanche') items.sort((a,b)=>b.apr-a.apr);
  else if(isDL) items.sort((a,b)=>{
    const ka=a.lineEnd?1:0, kb=b.lineEnd?1:0;
    if(ka!==kb) return ka-kb;
    if(ka) return a.lineEnd<b.lineEnd?-1:(a.lineEnd>b.lineEnd?1:0);
    return b.apr-a.apr;
  });
  else items.sort((a,b)=>a.bal-b.bal);

  // Deadline Smart: lines of one card share its minimum and its Scheduled lock
  const groups={};
  if(isDL) items.forEach(d=>{
    if(d.lineKind==='single') return;
    const k=_planBillId(d);
    const g=groups[k]||(groups[k]={total:d.groupTotal||0,cardMin:d.groupMin||0,
      lock:d.groupStatus==='Scheduled'&&k!==opts.unlockId,lines:[]});
    g.lines.push(d);
  });

  const totalMinPayment=items.reduce((s,d)=>s+d.minPay,0);
  const totalMonthly=totalMinPayment+extra;
  let months=0;
  let totalInterestPaid=0;
  let carry=0;          // month-1 leftover that couldn't go anywhere because payments were locked
  let carriedExtra=0;
  let promoReservedM1=0;
  const promoMisses=[], promoShortfalls=[];
  const MAX_MONTHS=600;
  items.forEach(d=>d.sched=[]);

  // Payment reduces the regular part first, then promo parts soonest-ending first
  function applyToParts(d,x){
    let left=x;
    d.parts.forEach(p=>{
      if(left<=0||p.bal<=0) return;
      const t=Math.min(p.bal,left);
      p.bal=parseFloat((p.bal-t).toFixed(2));
      left=parseFloat((left-t).toFixed(2));
    });
    d.bal=parseFloat(d.parts.reduce((s,p)=>s+p.bal,0).toFixed(2));
  }
  // Payments left (this month included) dated on/before the cutoff, one week before the promo ends
  function promoNeed(d,m){
    const cutoff=_planAddDays(d.lineEnd,-7);
    const due=d.dueDate||today();
    let left=0;
    for(let k=m;k<m+240;k++){
      const dt=scheduleDateFor(due,d.recurring,k);
      if(!dt||dt>cutoff) break;
      left++;
    }
    const now=scheduleDateFor(due,d.recurring,m);
    return {left,cutoff,late:!now||now>cutoff};
  }
  const evenAmt=(bal,n)=>n.left<=1?bal:parseFloat((Math.ceil(bal/n.left*100)/100).toFixed(2));

  while(items.some(d=>d.bal>0.01) && months<MAX_MONTHS){
    months++;

    // A card's minimum keeps being owed while any of its lines is open
    if(isDL) Object.values(groups).forEach(g=>{
      g.lines.forEach(l=>{l._floor=0;});
      const mainOpen=g.lines.some(l=>!l.lineTx&&l.bal>0.01);
      const firstPromo=g.lines.find(l=>l.lineTx&&l.bal>0.01);
      g.open=g.lines.some(l=>l.bal>0.01);
      if(!mainOpen&&firstPromo) firstPromo._floor=g.cardMin;
    });

    // Step 1: collect freed minimums from already-paid debts (cascade/roll effect)
    const freedMinimums=items.filter(d=>{
      if(d.bal>0.01) return false;
      if(isDL&&d.lineKind!=='single'&&!d.lineTx){ const g=groups[_planBillId(d)]; if(g&&g.open) return false; }
      return true;
    }).reduce((s,d)=>s+d.minPay,0);
    // Total available for focus debt = user extra + freed minimums + anything carried from month 1
    let available=parseFloat((extra+freedMinimums+carry).toFixed(2));
    carry=0;

    // Step 2a: accrue interest on each active debt (regular part only; promo parts are 0% until they end)
    items.forEach(d=>{
      d._idle=false; d._lockPay=null; d._need=null;
      if(d.bal<=0.01){d.bal=0;d.parts.forEach(p=>{p.bal=0;});d._idle=true;return;}
      d._date=scheduleDateFor(d.dueDate,d.recurring,months);
      let interest=0;
      d.parts.forEach(p=>{
        // A promo still unpaid on its end date has been missed
        if(p.kind==='promo'&&p.end&&d._date&&d._date>p.end&&p.bal>0.01&&!p._miss){
          p._miss=true;
          promoMisses.push({id:d.id,billId:_planBillId(d),name:d.name,end:p.end,remaining:p.bal,month:months});
        }
        if(d.skipInterest) return;
        const i=parseFloat((p.bal*partAprFor(d,p,d._date)/100/12).toFixed(2));
        p.bal=parseFloat((p.bal+i).toFixed(2));
        interest+=i;
      });
      interest=parseFloat(interest.toFixed(2));
      d.skipInterest=false; // only skip interest for the first scheduled month
      totalInterestPaid+=interest;
      d.bal=parseFloat(d.parts.reduce((s,p)=>s+p.bal,0).toFixed(2));
      d._int=interest;
    });

    // Month 1 of a Scheduled card: its scheduled amount is split between its lines
    // (minimum first, then promo payments, the rest to the regular balance)
    if(isDL&&months===1) Object.values(groups).forEach(g=>{
      if(!g.lock) return;
      let amt=g.total;
      const act=g.lines.filter(l=>!l._idle);
      act.forEach(l=>{l._lockPay=0;});
      act.filter(l=>!l.lineTx).forEach(l=>{ const p=Math.min(l.minPay,amt,l.bal); l._lockPay=p; amt=parseFloat((amt-p).toFixed(2)); });
      act.filter(l=>l.lineTx).forEach(l=>{ const p=Math.min(evenAmt(l.bal,promoNeed(l,1)),amt,l.bal); l._lockPay=p; amt=parseFloat((amt-p).toFixed(2)); });
      act.filter(l=>!l.lineTx).forEach(l=>{ const p=Math.min(l.bal-l._lockPay,amt); l._lockPay+=p; amt=parseFloat((amt-p).toFixed(2)); });
    });

    // Step 2b: pay the minimum on each active debt
    items.forEach(d=>{
      if(d._idle) return;
      const pay=parseFloat(Math.min(d._lockPay!=null?d._lockPay:(d.minPay+(d._floor||0)),d.bal).toFixed(2));
      applyToParts(d,pay);
      d.sched.push({month:months,date:d._date,payment:pay,interest:d._int,balance:d.bal,
        locked:months===1&&d.lockFirst,base:pay});
      if(isDL&&d.lineEnd&&!(months===1&&d.lockFirst)){ d._need=promoNeed(d,months); d._need.pre=parseFloat((d.bal+pay).toFixed(2)); }
    });

    // Step 2c (Deadline Smart): promo payments.
    // Final payments are always made in full. Earlier months get an even share when the pool
    // can cover it; otherwise only the minimum is paid until the final payment comes due.
    if(isDL){
      const timed=items.filter(d=>d._need&&d.bal>0.01);
      timed.filter(d=>d._need.left<=1).forEach(d=>{
        const row=d.sched[d.sched.length-1];
        const topup=d.bal;
        const covered=Math.min(available,topup);
        applyToParts(d,topup);
        row.payment=parseFloat((row.payment+topup).toFixed(2)); row.balance=d.bal; row.forced=true;
        if(months===1) promoReservedM1+=topup;
        if(topup-covered>0.009) promoShortfalls.push({id:d.id,name:d.name,date:row.date,amount:row.payment,
          short:parseFloat((topup-covered).toFixed(2)),month:months});
        available=parseFloat(Math.max(0,available-topup).toFixed(2));
      });
      timed.filter(d=>d._need.left>1&&d.bal>0.01).forEach(d=>{
        const row=d.sched[d.sched.length-1];
        const topup=Math.max(0,parseFloat((evenAmt(d._need.pre,d._need)-row.payment).toFixed(2)));
        if(topup<=0.005) return;
        if(topup>available+0.005){ row.minOnly=true; return; }
        const t=Math.min(topup,d.bal);
        applyToParts(d,t);
        row.payment=parseFloat((row.payment+t).toFixed(2)); row.balance=d.bal;
        if(months===1) promoReservedM1+=t;
        available=parseFloat((available-t).toFixed(2));
      });
    }

    // Step 3: apply available (extra + freed) to focus debt in priority order,
    // skipping month-1 payments that are already locked in.
    // Deadline Smart: leftover cash never goes to a 0% promo while interest-bearing debt is still open
    const interestOpen=isDL&&items.some(x=>!x.lineEnd&&x.bal>0.01);
    for(let d of items){
      if(available<=0) break;
      if(d.bal<=0.01) continue;
      if(months===1&&d.lockFirst) continue;
      if(interestOpen&&d.lineEnd) continue;
      const bonus=parseFloat(Math.min(available,d.bal).toFixed(2));
      applyToParts(d,bonus);
      const last=d.sched[d.sched.length-1];
      if(last){
        last.payment=parseFloat((last.payment+bonus).toFixed(2));
        last.balance=d.bal;   // keep the row's balance in sync with the extra applied
      }
      available=parseFloat((available-bonus).toFixed(2));
    }
    // Grace period: a credit card paid in full on its first projected payment
    // owes no interest (statement paid in full by the due date).
    if(months===1){
      items.forEach(d=>{
        const last=d.sched[0];
        if(d.btype!=='creditcard'||!last||last.interest<=0||d.bal>0.01) return;
        totalInterestPaid-=last.interest;
        last.payment=parseFloat((last.payment-last.interest).toFixed(2));
        last.interest=0;
      });
    }
    // Whatever month 1 couldn't place rolls into month 2's pool
    if(months===1&&available>0.009){ carry=available; carriedExtra=available; }
  }
  return{items,months,totalInterestPaid,totalMonthly,carriedExtra,promoMisses,promoShortfalls,promoReservedM1};
}

// Computes the current Debt Plan's recommended payment for one specific bill,
// recalculated live from current data every time it's called (never cached),
// for use in the Record Payment modal.
// This month's payments on spending cards. They stay out of the payoff plan, but the
// money still leaves the same income, so every "available for debt" calc subtracts it.
// Uses the scheduled amount when one is set, otherwise the minimum (if there's a balance).
function getSpendingCardPayments(){
  return data.bills
    .filter(b=>b.btype==='creditcard'&&b.isSpendingCard)
    .reduce((s,b)=>{
      if(b.scheduledAmount>0) return s+b.scheduledAmount;
      if((b.balance||0)>0) return s+Math.min(b.amount||0,b.balance);
      return s;
    },0);
}

function getDebtPlanRecommendation(billId){
  const debts=data.bills.filter(b=>(b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo')&&b.balance>0&&(b.apr>=0)&&!b.isSpendingCard);
  if(!debts.length||!debts.some(d=>d.id===billId)) return null;
  const totalIncome=data.income.reduce((s,i)=>s+getEffectiveIncome(i,new Date().getFullYear(),new Date().getMonth()),0);
  const totalExpenses=data.expenses.reduce((s,e)=>s+e.amount,0);
  const totalBillsPmt=data.bills.filter(b=>b.btype==='bill').reduce((s,b)=>s+b.amount,0);
  const totalDebtMins=debts.reduce((s,d)=>s+Math.max(d.scheduledAmount||0,d.amount||0),0);
  const afterMins=totalIncome-totalExpenses-totalBillsPmt-getSpendingCardPayments()-totalDebtMins;
  const extra=Math.max(0,afterMins);
  const plan=calcDebtPlan(debts,extra,{unlockId:billId});
  // Deadline Smart splits a card into several lines; the card's payment is the sum of its lines
  const mine=plan.items.filter(d=>_planBillId(d)===billId&&d.sched&&d.sched.length);
  if(!mine.length) return null;
  const priorityItem=plan.items[0];
  return{
    amount:parseFloat(mine.reduce((s,d)=>s+d.sched[0].payment,0).toFixed(2)),
    isPriority:_planBillId(priorityItem)===billId,
    priorityName:priorityItem.cardName||priorityItem.name,
    method:DEBT_METHOD_LABELS[debtMethod]||'Avalanche'
  };
}

function dismissDebtInfo(){
  localStorage.setItem('financeOS_debtInfoDismissed','1');
  const card=$('debt-info-card');
  if(card) card.style.display='none';
}

function renderDebt(){
  // Show info card until dismissed
  const card=$('debt-info-card');
  if(card) card.style.display=localStorage.getItem('financeOS_debtInfoDismissed')?'none':'block';

  const debts=data.bills.filter(b=>(b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo')&&b.balance>0&&(b.apr>=0)&&!b.isSpendingCard);
  if(!debts.length){
    $('debt-no-data').style.display='block';
    $('debt-planner-content').style.display='none';
    return;
  }
  $('debt-no-data').style.display='none';
  $('debt-planner-content').style.display='block';
  renderDebtCountdown();
  // Reset simulator to unselected state if inputs hidden
  const simInputs=$('promo-sim-inputs');
  if(simInputs&&simInputs.style.display==='none'){
    document.querySelectorAll('.promo-tab').forEach(b=>b.classList.remove('active'));
  }

  const desc={
    avalanche:'Sorted by highest APR first - focus payments on most expensive debt to minimize total interest paid.',
    snowball:'Sorted by lowest balance first - knock out small debts quickly to build momentum and free up cash.',
    deadline:'Interest-bearing debts first (highest APR). Each 0% promo purchase gets even monthly payments so it is cleared a week before its deadline - if your budget cannot cover an even payment, it pays the minimum until the final payment comes due.'
  };
  const isDL=(debtMethod==='deadline');
  $('method-current').textContent='Currently using: '+(DEBT_METHOD_LABELS[debtMethod]||'Avalanche');
  $('method-desc').textContent=desc[debtMethod];
  syncMethodButtons(debtMethod);

  // ── CASH FLOW CALCULATION ─────────────────────
  const totalIncome   = data.income.reduce((s,i)=>s+getEffectiveIncome(i,new Date().getFullYear(),new Date().getMonth()),0);
  const totalExpenses = data.expenses.reduce((s,e)=>s+e.amount,0);
  const totalBillsPmt = data.bills.filter(b=>b.btype==='bill').reduce((s,b)=>s+b.amount,0);
  const spendingCardPmt = getSpendingCardPayments();
  const totalDebtMins = debts.reduce((s,d)=>s+Math.max(d.scheduledAmount||0,d.amount||0),0);
  const manualExtra = 0;
  // Plan is computed up front so Deadline Smart can show what it reserves for promo deadlines
  const _plan = calcDebtPlan(debts,Math.max(0,(totalIncome-totalExpenses-totalBillsPmt-spendingCardPmt-totalDebtMins))+manualExtra);
  const promoReserved = isDL ? (_plan.promoReservedM1||0) : 0;

  // Available = income - expenses - non-debt bills - debt minimums + manual extra
  const afterExpenses  = totalIncome - totalExpenses;
  const afterBills     = afterExpenses - totalBillsPmt - spendingCardPmt;
  const afterMins      = afterBills - totalDebtMins;
  const availableExtra = Math.max(0, afterMins) + manualExtra;
  // Total monthly pool = minimums + available extra
  const totalPool      = totalDebtMins + availableExtra;

  // ── RENDER CASH BREAKDOWN ────────────────────
  const cfRows=[
    {label:'Total Income (all sources)', value:totalIncome, color:'var(--teal)', sign:'+'},
    {label:'Living Expenses', value:totalExpenses, color:'var(--red)', sign:'-'},
    {label:'Regular Bills', value:totalBillsPmt, color:'var(--yellow)', sign:'-'},
    ...(spendingCardPmt>0?[{label:'Spending Card Payments', value:spendingCardPmt, color:'var(--yellow)', sign:'-'}]:[]),
    {label:'Debt Payments (scheduled where set)', value:totalDebtMins, color:'var(--muted)', sign:'-'},
    ...(promoReserved>0.005?[{label:'Promo deadline payments (Deadline Smart)', value:promoReserved, color:'var(--accent2)', sign:'-'}]:[]),
  ];
  if($('cash-flow-rows')){
    $('cash-flow-rows').innerHTML=cfRows.map(r=>`
      <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border)">
        <span style="font-size:13px;color:var(--muted)">${r.sign === '+' ? '' : ''}${r.label}</span>
        <span style="font-size:13px;font-weight:600;color:${r.color}">${r.sign === '-' ? '-' : '+'}${usd(r.value)}</span>
      </div>`).join('');
    if($('cash-available')){
      const shownExtra=Math.max(0,availableExtra-promoReserved);
      $('cash-available').textContent=usd(shownExtra);
      $('cash-available').style.color=shownExtra>0?'var(--green)':'var(--red)';
    }
  }

  // ── WARN IF INCOME CANT COVER MINIMUMS ───────
  if(afterBills<totalDebtMins && $('cash-flow-rows')){
    const shortfall=totalDebtMins-Math.max(0,afterBills);
    $('cash-flow-rows').innerHTML+=`
      <div style="background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.3);border-radius:8px;padding:8px 12px;margin-top:8px;font-size:12px;color:var(--red)">
        ⚠️ Income is ${usd(shortfall)} short of covering this month's payments. The difference comes from cash already in your accounts.
      </div>`;
  }

  const extra=availableExtra;
  const plan=_plan;
  // Leftover that couldn't be applied this month because every eligible payment is already scheduled
  if(plan.carriedExtra>0.009 && $('cash-flow-rows')){
    const nm=new Date(); nm.setDate(1); nm.setMonth(nm.getMonth()+1);
    const nmLabel=nm.toLocaleDateString('default',{month:'long'});
    $('cash-flow-rows').innerHTML+=`
      <div style="font-size:12px;color:var(--muted);padding:8px 0 2px;line-height:1.5">
        This month's payments are already scheduled, so ${usd(plan.carriedExtra)} rolls into ${nmLabel}'s plan.
      </div>`;
  }
  renderDebtProgress(plan.months);
  const totalDebt=debts.reduce((s,d)=>s+d.balance,0);
  const yrs=Math.floor(plan.months/12),mos=plan.months%12;

  // Summary boxes
  // Compare methods to show interest saved vs opposite method
  // Deadline Smart is compared with Avalanche; the other two compare with each other
  const altMethod = isDL?'avalanche':(debtMethod==='avalanche'?'snowball':'avalanche');
  const origMethod = debtMethod;
  debtMethod = altMethod;
  const altPlan = calcDebtPlan(debts, extra);
  debtMethod = origMethod;
  const interestSaved = isDL?0:Math.max(0, altPlan.totalInterestPaid - plan.totalInterestPaid);
  // Deadline Smart: what clearing promos on time costs, and which deadlines Avalanche would miss
  let dlCompareHtml='';
  if(isDL){
    const diff=plan.totalInterestPaid-altPlan.totalInterestPaid;
    const missSum=altPlan.promoMisses.reduce((s,m)=>s+m.remaining,0);
    const parts=[];
    if(altPlan.promoMisses.length) parts.push(`Avalanche would leave ${usd(missSum)} of promo balance unpaid past ${altPlan.promoMisses.length===1?'its deadline':'their deadlines'}, which can trigger deferred interest.`);
    if(diff>0.5) parts.push(`Meeting every deadline costs ${usd(diff)} more interest than Avalanche.`);
    else if(diff<-0.5) parts.push(`Saves ${usd(-diff)} in interest vs Avalanche.`);
    if(parts.length) dlCompareHtml=`<div class="summary-box" style="grid-column:1/-1;background:rgba(34,197,94,.07);border-color:rgba(34,197,94,.2)"><div class="stat-label" style="color:var(--green)">vs Avalanche method</div><div style="font-size:13px;font-weight:600;color:var(--text);line-height:1.5">${parts.join(' ')}</div></div>`;
  }
  const timeStr2 = plan.months>=600?'500+ months':(yrs>0?`${yrs}y ${mos}m`:`${mos} months`);

  $('debt-summary').innerHTML=`
    <div class="summary-box"><div class="stat-label">Total Debt</div><div class="stat-value" style="color:var(--red);font-size:18px">${usd(totalDebt)}</div></div>
    <div class="summary-box"><div class="stat-label">Payoff Time</div><div class="stat-value" style="color:var(--accent2);font-size:18px">${timeStr2}</div></div>
    <div class="summary-box"><div class="stat-label">Total Interest</div><div class="stat-value" style="color:var(--yellow);font-size:18px">${usd(plan.totalInterestPaid)}</div></div>
    <div class="summary-box"><div class="stat-label">Monthly Pool</div><div class="stat-value" style="color:var(--green);font-size:18px">${usd(totalPool)}</div></div>
    ${dlCompareHtml}
    ${interestSaved>0?`<div class="summary-box" style="grid-column:1/-1;background:rgba(34,197,94,.07);border-color:rgba(34,197,94,.2)"><div class="stat-label" class="txt-green">vs ${altMethod.charAt(0).toUpperCase()+altMethod.slice(1)} method</div><div style="font-size:14px;font-weight:700;color:var(--green)">Save ${usd(interestSaved)} in interest with ${debtMethod}</div></div>`:''}
    `;

  // Debt cards
  const rankColors=['#22c55e','#5070f0','#f59e0b','#ef4444','#06b6d4','#8b5cf6'];
  const focusLabel=(debtMethod==='avalanche'||isDL)
    ? (d,idx)=>idx===0?`<span style="font-size:10px;font-weight:700;color:#22c55e;margin-left:6px">HIGHEST APR</span>`:''
    : (d,idx)=>idx===0?`<span style="font-size:10px;font-weight:700;color:#22c55e;margin-left:6px">LOWEST BALANCE</span>`:'';
  // Deadline Smart: one card per promo deadline, listing what to pay and by when
  const dlPromoPanel=$('debt-promo-plan');
  if(dlPromoPanel){
    const timed=isDL?plan.items.filter(d=>d.lineEnd):[];
    if(!timed.length){ dlPromoPanel.innerHTML=''; dlPromoPanel.style.display='none'; }
    else{
      dlPromoPanel.style.display='block';
      const rows=timed.map(d=>{
        const first=d.sched[0];
        const lastRow=d.sched[d.sched.length-1];
        const miss=plan.promoMisses.find(m=>m.id===d.id);
        const short=plan.promoShortfalls.find(m=>m.id===d.id);
        const cutoff=_planAddDays(d.lineEnd,-7);
        let status;
        if(miss) status=`<span class="txt-red">Cannot be cleared before ${fmtSchedDate(d.lineEnd)} - pay it off as soon as you can</span>`;
        else if(short) status=`<span class="txt-yellow">Not enough room for even payments - have ${usd(short.amount)} ready by ${fmtSchedDate(short.date)}</span>`;
        else if(first.minOnly) status=`<span class="txt-yellow">Minimum only for now - final payment ${usd(lastRow.payment)} due ${fmtSchedDate(lastRow.date)}</span>`;
        else status=`<span class="txt-green">On track - ${usd(first.payment)}/mo, done ${fmtSchedDate(lastRow.date)}</span>`;
        return `<div style="padding:9px 0;border-bottom:1px solid var(--border)">
          <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
            <div style="font-size:13px;font-weight:700">${d.name}</div>
            <div style="font-size:13px;font-weight:700;color:var(--accent2);white-space:nowrap">${usd(d.balance)}</div>
          </div>
          <div class="txt-muted-xs" style="margin-top:3px">0% until ${fmtSchedDate(d.lineEnd)} &middot; last payment by ${fmtSchedDate(cutoff)}</div>
          <div style="font-size:12px;margin-top:3px">${status}</div>
        </div>`;
      }).join('');
      dlPromoPanel.innerHTML=`<div class="card" style="margin-bottom:18px"><div class="section-label txt-muted">Promo deadlines</div>${rows}</div>`;
    }
  }
  $('debt-list').innerHTML=plan.items.map((d,idx)=>{
    const rc=rankColors[idx%rankColors.length];
    const schedId='sched-'+d.id;
    const lastPaid=d.sched.findIndex(s=>s.balance<0.01);
    const payoffMonth=lastPaid>=0?lastPaid+1:d.sched.length;
    const py=Math.floor(payoffMonth/12),pm=payoffMonth%12;
    const payoffStr=py>0?`${py}y ${pm}m`:`${pm} months`;
    const totalInt=d.sched.reduce((s,r)=>s+r.interest,0);

    // Schedule table (first 24 months max)
    const showRows=d.sched.slice(0,24);
    const tableRows=showRows.map(r=>`
      <tr>
        <td>${fmtSchedDate(r.date)}</td>
        <td>${usd(r.payment)}${r.locked?'<div style="font-size:10px;color:var(--muted)">Scheduled</div>':''}${r.forced?'<div style="font-size:10px;color:var(--yellow)">Final payment</div>':''}${r.minOnly?'<div style="font-size:10px;color:var(--muted)">Minimum only</div>':''}</td>
        <td class="txt-red">${usd(r.interest)}</td>
        <td>${usd(r.balance)}</td>
      </tr>`).join('');

    const promoBadgeHtml=getPromoBadgeHtml(d);
    // Per-loan progress bar (only for loans with a user-set original amount)
    const loanOriginal = d.btype==='loan' ? (d.originalLoanAmount || (d.originalBalance > d.balance ? d.originalBalance : 0)) : 0;
    const loanProgressHtml = (d.btype==='loan' && loanOriginal>0) ? (()=>{
      const paid = loanOriginal - d.balance;
      const pct  = Math.min(100, Math.max(0, Math.round(paid / loanOriginal * 100)));
      return `<div style="margin-top:10px;padding:10px 12px;background:rgba(255,255,255,.04);border-radius:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <span style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.8px">Payoff Progress</span>
          <span style="font-size:12px;font-weight:700;color:var(--green)">${pct}% paid off</span>
        </div>
        <div style="background:var(--border);border-radius:4px;height:7px;overflow:hidden">
          <div style="height:7px;border-radius:4px;width:${pct}%;background:var(--green);transition:width .4s ease"></div>
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:5px">
          <span class="txt-muted-sm">Paid: <strong style="color:var(--text)">${usd(paid)}</strong></span>
          <span class="txt-muted-sm">Original: <strong style="color:var(--text)">${usd(loanOriginal)}</strong></span>
        </div>
      </div>`;
    })() : '';
    return`<div class="debt-card"${d.btype==='promo'?' style="border-color:rgba(34,197,94,.3)"':''}>
      <div style="display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap">
        <div class="debt-rank" style="background:${rc}22;color:${rc}">${idx+1}</div>
        <div style="flex:1;min-width:160px">
          <div style="font-size:15px;font-weight:700;margin-bottom:4px">${d.name}${focusLabel(d,idx)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
            <span class="apr-badge"${(d.btype==='promo'||d.lineEnd)?' style="background:rgba(34,197,94,.15);color:var(--green)"':''}>APR ${pct(d.apr)}</span>
            ${d.lineTx?`<span class="promo-badge">&#127873; 0% until ${fmtSchedDate(d.lineEnd)} (${pct(d.afterApr||0)} after)</span>`:''}
            ${promoBadgeHtml}
            ${getPromoSortNote(d)}
            <span class="txt-muted-xs">${d.scheduledAmount&&d.scheduledAmount!==d.amount?'Scheduled: '+usd(d.scheduledAmount)+' · Min: '+usd(d.amount)+'/mo':'Min: '+usd(d.amount)+'/mo'}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px">
            <div class="surface-chip">
              <div style="font-size:10px;color:var(--muted);font-weight:700;text-transform:uppercase;margin-bottom:3px">Balance</div>
              <div style="font-size:15px;font-weight:700;color:var(--red)">${usd(d.balance)}</div>
            </div>
            <div class="surface-chip">
              <div style="font-size:10px;color:var(--muted);font-weight:700;text-transform:uppercase;margin-bottom:3px">Payoff</div>
              <div style="font-size:15px;font-weight:700;color:var(--green)">${payoffStr}</div>
            </div>
            <div class="surface-chip">
              <div style="font-size:10px;color:var(--muted);font-weight:700;text-transform:uppercase;margin-bottom:3px">Total Interest</div>
              <div style="font-size:15px;font-weight:700;color:var(--yellow)">${usd(totalInt)}</div>
            </div>
          </div>
        </div>
      </div>
      ${loanProgressHtml}
      <button class="expand-btn" onclick="toggleSchedule('${schedId}')">▼ Show payment schedule</button>
      <div id="${schedId}" style="display:none;overflow-x:auto">
        <table class="schedule-table">
          <thead><tr><th>Date</th><th>Payment</th><th>Interest</th><th>Balance</th></tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
        ${d.sched.length>24?`<div style="font-size:11px;color:var(--muted);padding:8px 0">Showing first 24 months of ${d.sched.length}</div>`:''}
      </div>
    </div>`;
  }).join('');
}

// ── RENDERS ──────────────────────────────────────
function buildAlerts(){
  const now=new Date();
  const alerts=[];

  // ── BILLS: overdue + due within 7 days ──────────────────────
  data.bills.forEach(b=>{
    const d=daysUntil(b.dueDate);
    const isZeroBalance=isZeroBalanceCard(b);
    if(isZeroBalance||isNothingDueNow(b)) return;
    if(b.status==='Paid'||b.status==='Scheduled') return;
    // Check if a payment transaction already exists for this bill this month
    const curMo=today().slice(0,7);
    const hasPaidTxn=data.transactions.some(tx=>
      !tx.extraPayment
      &&(tx.autoLogRef===b.id||(tx.description&&tx.description.startsWith(b.name)))&&!/ - (revolving payment|promo:)/.test(tx.description||'')
      &&tx.date&&tx.date.slice(0,7)===curMo
      &&(tx.type==='Bill Payment'||tx.type==='Debt Payment')
    );
    if(hasPaidTxn) return;
    if(d<0){
      alerts.push({
        section:'bills', color:'#ef4444', icon:'📋',
        msg:`${b.name} is overdue by ${Math.abs(d)} day${Math.abs(d)===1?'':'s'}`,
      });
    } else if(d<=7&&d>=0){
      const effAmt=isZeroBalanceCard(b)?0:(b.amount||0);
      alerts.push({
        section:'bills', color:'#f59e0b', icon:'📋',
        msg:`${b.name} due in ${d===0?'today':(d+' day'+(d===1?'':'s'))} - ${usd(effAmt)}`,
      });
    }
  });

  // ── CARDS: inactive 90+ days ─────────────────────────────────
  // Counts days since the balance actually hit $0 (zeroBalanceSince), not days
  // since the last purchase — see Cards/Settings for the same reasoning.
  data.bills.filter(b=>b.btype==='creditcard'&&(!b.balance||b.balance<=0)).forEach(b=>{
    const zeroSince=b.zeroBalanceSince||null;
    const days=zeroSince?-daysUntil(zeroSince):null;
    if(days===null||days>=90){
      alerts.push({
        section:'cards', color:'#7090f5', icon:'💳',
        msg:`${b.name} - paid off for ${days===null?'90+':days} days. Use it to keep it active.`,
      });
    }
  });
  data.cards.forEach(c=>{
    if(cardIsInactive(c)){
      alerts.push({
        section:'cards', color:'#7090f5', icon:'💳',
        msg:`${c.name} - no purchases in 90+ days. Use it to keep it active.`,
      });
    }
  });

  // ── PROMO: expiry warnings ─────────────────────────────────
  // ── PROMO PURCHASES: per-transaction expiry warnings ───────────
  data.transactions.filter(tx=>tx.promoType&&tx.promoEnd&&tx.amount>0).forEach(tx=>{
    const daysLeft=Math.round((new Date(tx.promoEnd)-now)/86400000);
    const paid=data.transactions.filter(t=>t.promoRef===tx.id).reduce((s,t)=>s+t.amount,0);
    const remaining=Math.max(0,tx.amount-paid);
    if(remaining<=0) return; // fully paid
    if(daysLeft<0){
      alerts.push({section:'bills',color:'#ef4444',icon:'🚨',
        msg:`${tx.description} promo EXPIRED - ${usd(remaining)} unpaid${tx.promoType==='deferred'?' (deferred interest may apply)':''}`});
    } else if(daysLeft<=7){
      alerts.push({section:'bills',color:'#ef4444',icon:'🚨',
        msg:`${tx.description} promo expires in ${daysLeft}d - ${usd(remaining)} still due`});
    } else if(daysLeft<=30){
      alerts.push({section:'bills',color:'#f59e0b',icon:'⚠️',
        msg:`${tx.description} promo expires in ${daysLeft}d - ${usd(remaining)} remaining`});
    }
  });

  data.bills.filter(b=>b.promoEndDate&&b.regularApr!=null&&b.balance>0).forEach(b=>{
    const daysLeft=Math.round((new Date(b.promoEndDate)-now)/86400000);
    if(daysLeft<0){
      alerts.push({section:'debt',color:'#ef4444',icon:'🚨',
        msg:`${b.name} promo EXPIRED - now at ${b.regularApr||0}% APR`});
    } else if(daysLeft<=7){
      alerts.push({section:'debt',color:'#ef4444',icon:'🚨',
        msg:`${b.name} promo expires in ${daysLeft} day${daysLeft===1?'':'s'} - ${usd(b.balance)} remaining`});
    } else if(daysLeft<=30){
      alerts.push({section:'debt',color:'#f59e0b',icon:'⚠️',
        msg:`${b.name} promo expires in ${daysLeft} days - pay ${usd(Math.ceil(b.balance/(Math.ceil(daysLeft/30))))} /mo to clear it`});
    }
  });

  // ── INSIGHTS: budget targets ≥ 80% ───────────────────────────
  (data.targets||[]).forEach(tg=>{
    let spent=0, label='';
    if(tg.type==='card'){
      const card=data.bills.find(b=>b.id===tg.cardId);
      label=card?card.name:'Card';
      spent=data.transactions.filter(tr=>{
        if(tr.cardId!==tg.cardId||!tr.date)return false;
        const d=new Date(tr.date);
        return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
      }).reduce((s,tr)=>s+tr.amount,0);
    } else {
      label=tg.category;
      const expSpent=data.expenses.filter(e=>{
        if(e.category!==tg.category||!e.date)return false;
        const d=new Date(e.date);
        return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
      }).reduce((s,e)=>s+e.amount,0);
      const txnSpent=data.transactions.filter(tr=>{
        if(tr.type!=='Purchase'||tr.category!==tg.category||!tr.date)return false;
        const d=new Date(tr.date);
        return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
      }).reduce((s,tr)=>s+tr.amount,0);
      spent=expSpent+txnSpent;
    }
    if(tg.amount>0){
      const pct=Math.round(spent/tg.amount*100);
      if(pct>=100){
        alerts.push({
          section:'insights', color:'#ef4444', icon:'📈',
          msg:`${label} - over budget by ${usd(spent-tg.amount)} (${pct}% used)`,
        });
      } else if(pct>=80){
        alerts.push({
          section:'insights', color:'#f59e0b', icon:'📈',
          msg:`${label} - ${pct}% of ${usd(tg.amount)} budget used this month`,
        });
      }
    }
  });

  return alerts;
}

function renderAlerts(){
  const alerts=buildAlerts();
  const navTarget={
    bills:"show('bills',document.querySelector('[data-section=bills]'))",
    cards:"show('cards',document.querySelector('[data-section=cards]'))",
    insights:"showSub('insights','insights')",
  };

  // ── Per-section: only relevant alerts ────────────────────────
  ['cards','insights','debt','networth','quick'].forEach(sec=>{
    const el=$(sec+'-alerts');
    if(!el) return;
    const relevant=alerts.filter(a=>a.section===sec);
    el.innerHTML=relevant.map(a=>`
      <div class="alert" style="background:${a.color}18;border:1px solid ${a.color}44;color:${a.color}">
        ${a.icon} ${a.msg}
      </div>`).join('');
  });

  renderStatStrip();
}

// Stat strip (Accounts/Debt/Pending/Net Worth) + account chip row — lives
// above the Cash Flow/Debt/Spending/Log sub-tab bar in Insights (moved from
// Dashboard). Since each of the 4 sub-tab sections is an independent sibling
// .section rather than sharing one wrapper, the strip is duplicated once per
// section with a unique ID suffix so it stays visually "locked in place" as
// you switch sub-tabs; this function updates all present copies at once.
const STAT_STRIP_SUFFIXES=['cf','debt','ins','quick'];
function renderStatStrip(){
  if(!STAT_STRIP_SUFFIXES.some(sfx=>$('d-acct-total-'+sfx))) return; // none in DOM

  const todayStr=today();
  const curMonthStr=todayStr.slice(0,7);
  const accounts=data.accounts||[];

  const liquidAccounts=accounts.filter(a=>a.type==='checking'||a.type==='savings');
  const totalLiquid=liquidAccounts.reduce((s,a)=>s+(a.balance||0),0);

  const td=data.bills.filter(b=>b.btype==='creditcard'||b.btype==='loan').reduce((s,b)=>s+(b.balance||0),0);

  const pendingBills=data.bills.filter(b=>{
    if(b.status!=='Pending') return false;
    if(!b.dueDate||b.dueDate.slice(0,7)!==curMonthStr) return false;
    if(isZeroBalanceCard(b)||isNothingDueNow(b)) return false;
    if(b.skipMonths&&b.skipMonths.includes(curMonthStr)) return false;
    const hasPaidTxn=data.transactions.some(tx=>
      !tx.extraPayment
      &&(tx.autoLogRef===b.id||(tx.description&&tx.description.startsWith(b.name)))&&!/ - (revolving payment|promo:)/.test(tx.description||'')
      &&tx.date&&tx.date.slice(0,7)===curMonthStr
      &&(tx.type==='Bill Payment'||tx.type==='Debt Payment')
    );
    return !hasPaidTxn;
  });
  const pendingAmt=pendingBills.reduce((s,b)=>s+(b.amount||0),0);

  const totalAssets=(data.assets||[]).reduce((s,a)=>s+(a.value||0),0);
  const netWorth=totalLiquid+totalAssets-td;

  const chipHtml=accounts.map(a=>`<div style="background:var(--surface);border:1px solid var(--green);border-radius:14px;padding:6px 14px;flex-shrink:0;text-align:center"><div style="font-size:13px;font-weight:600;color:${a.balance>=0?'var(--text)':'var(--red)'}">${usd(a.balance)}</div><div style="font-size:11px;color:var(--muted);margin-top:1px">${escHtml(a.name)}</div></div>`).join('');

  STAT_STRIP_SUFFIXES.forEach(sfx=>{
    const acctTotalEl=$('d-acct-total-'+sfx);
    if(!acctTotalEl) return; // this copy isn't in the DOM
    acctTotalEl.textContent=usd(totalLiquid);
    const debtEl=$('d-debt-'+sfx);
    if(debtEl) debtEl.textContent=usd(td);
    const pendingEl=$('d-pending-'+sfx);
    if(pendingEl) pendingEl.textContent=usd(pendingAmt);
    const nwEl=$('d-networth-'+sfx);
    if(nwEl){ nwEl.textContent=usd(netWorth); nwEl.style.color=netWorth>=0?'var(--green)':'var(--red)'; }
    const grid=$('d-accounts-'+sfx);
    if(grid) grid.innerHTML=chipHtml;
  });
}

// Whether the account-chip row is expanded. A single shared flag (not
// per-element) so the open/closed state persists as you move between the 4
// Insights sub-tabs (Cash Flow/Debt/Spending/Log) — switching among those
// should feel like one continuous toggle, not 4 independent ones. It only
// resets when you leave Insights entirely (Money, Accounts, Cards, Loans).
let _acctChipsOpen=false;
// Which sections carry the stat strip at all, and their ID suffix.
const SEC_TO_STRIP_SUFFIX={cashflow:'cf',debt:'debt',insights:'ins',quick:'quick'};

function toggleDashAccounts(suffix){
  _acctChipsOpen=!_acctChipsOpen;
  applyAccountChipsState();
}

function applyAccountChipsState(){
  STAT_STRIP_SUFFIXES.forEach(sfx=>{
    const wrap=$('d-accounts-wrap-'+sfx);
    const chev=$('d-acct-chevron-'+sfx);
    if(!wrap) return;
    if(_acctChipsOpen){
      wrap.style.maxHeight='200px';
      wrap.style.opacity='1';
      wrap.style.marginBottom='14px';
      wrap.dataset.open='1';
      if(chev) chev.textContent='▴';
    } else {
      wrap.style.maxHeight='0';
      wrap.style.opacity='0';
      wrap.style.marginBottom='0';
      wrap.dataset.open='0';
      if(chev) chev.textContent='▾';
    }
  });
}

function collapseAllAccountChips(){
  _acctChipsOpen=false;
  applyAccountChipsState();
}

// Called on every navigation (show/showSub) with the section being entered:
// preserves/syncs the open state when landing on a section that has the
// stat strip, resets it otherwise.
function syncAccountChipsForSection(sec){
  if(SEC_TO_STRIP_SUFFIX[sec]) applyAccountChipsState();
  else collapseAllAccountChips();
}

function toggleMscDetails(){
  const r1=$('msc-sub-rows'), r2=$('msc-sub-rows-2'), r3=$('msc-sub-rows-3');
  const hint=$('msc-toggle-hint');
  if(!r1) return;
  const open=r1.style.display==='block';
  const val=open?'none':'block';
  if(r1) r1.style.display=val;
  if(r2) r2.style.display=val;
  if(r3) r3.style.display=val;
  if(hint) hint.textContent=open?'▾':'▴';
}

function renderMoneySummaryCards(){
  const el=$('money-summary-cards');
  if(!el) return;
  const now=new Date();
  const todayStr=today();
  const curMonthStr=todayStr.slice(0,7);

  // Which month is the bills view showing?
  initBillMonth();
  const viewMonth=_billMonth||curMonthStr;
  const [viewYr,viewMoRaw]=viewMonth.split('-').map(Number);
  const viewMo=viewMoRaw-1;
  const viewMonthName=new Date(viewYr,viewMo,1).toLocaleString('default',{month:'long',year:'numeric'});
  const isPast=viewMonth<curMonthStr;
  const isCurrent=viewMonth===curMonthStr;
  const isFuture=viewMonth>curMonthStr;

  // Default account balance
  const accounts=data.accounts||[];
  const defaultAcct=(accounts).find(a=>a.isDefault)||(accounts).find(a=>a.type==='checking')||(accounts)[0]||{};
  const availableNow=defaultAcct.balance||0;

  // ── Helper: bill passes zero-balance filter ──────────────────
  const billHasBalance=b=>{
    if(isZeroBalanceDebt(b)) return false;
    return true;
  };

  const _billInMonth=(b,vYr,vMo,vKey)=>{
    if(!b.dueDate) return false;
    if(b.createdAt&&vKey<b.createdAt.slice(0,7)) return false;
    if(!b.recurring||b.recurring==='No'||b.recurring==='One-time'){
      return b.dueDate.slice(0,7)===vKey;
    }
    if(b.recurring==='Monthly'){
      const startMonth = b.createdAt ? b.createdAt.slice(0,7) : b.dueDate.slice(0,7);
      if(vKey < startMonth) return false;
      return true;
    }
    return b.dueDate.slice(0,7)===vKey;
  };
  const _expInMonth=(e,vKey)=>{
    if(!e.date) return false;
    if(e.createdAt&&vKey<e.createdAt.slice(0,7)) return false;
    if(!e.frequency||e.frequency==='One-time') return e.date.slice(0,7)===vKey;
    if(e.frequency==='Monthly'){
      if(vKey<e.date.slice(0,7)) return false;
      return true;
    }
    return e.date.slice(0,7)===vKey;
  };
  const viewBills=data.bills.filter(b=>billHasBalance(b)&&_billInMonth(b,viewYr,viewMo,viewMonth));
  const viewExps=data.expenses.filter(e=>_expInMonth(e,viewMonth));

  // ── Bills Paid progress ───────────────────────────────────
  const viewTotal=viewBills.length+viewExps.length;
  const isAutoHandled=b=>b.autoLog&&b.autoLogAccountId&&!b._userCancelled;
  const isAutoExpHandled=e=>e.autoLog&&e.autoLogAccountId;
  const viewPaid=isFuture
    ? viewBills.filter(b=>isAutoHandled(b)||(b.status==='Scheduled'&&b.dueDate&&b.dueDate.slice(0,7)===viewMonth)).length
      + viewExps.filter(e=>isAutoExpHandled(e)||e.scheduledMonth===viewMonth).length
    : viewBills.filter(b=>(b.status==='Paid'||(b.status==='Scheduled'&&b.dueDate&&b.dueDate.slice(0,7)===viewMonth)||isAutoHandled(b))).length
      + viewExps.filter(e=>e.paidMonth===viewMonth||isAutoExpHandled(e)).length;
  const viewPct=viewTotal>0?Math.round(viewPaid/viewTotal*100):0;
  const viewPCol=viewPct===100?'var(--green)':viewPct>=50?'var(--blue)':'var(--yellow)';

  // ── Pending amount ─────────────────────────────────────────
  // A bill is truly pending only if dueDate is in viewMonth AND no payment txn exists for it this month
  const billDueInViewMonth=b=>b.dueDate&&b.dueDate.slice(0,7)===viewMonth;
  const billHasPaidTxn=b=>data.transactions.some(tx=>
    !tx.extraPayment
    &&(tx.autoLogRef===b.id||(tx.description&&tx.description.startsWith(b.name)))&&!/ - (revolving payment|promo:)/.test(tx.description||'')
    &&tx.date&&tx.date.slice(0,7)===viewMonth
    &&(tx.type==='Bill Payment'||tx.type==='Debt Payment')
  );
  const billExtraPaidAmt=b=>data.transactions.filter(tx=>
    tx.extraPayment&&tx.processed
    &&(tx.billId===b.id||(tx.description&&tx.description.startsWith(b.name)))&&!/ - (revolving payment|promo:)/.test(tx.description||'')
    &&tx.date&&tx.date.slice(0,7)===viewMonth
  ).reduce((s,tx)=>s+tx.amount,0);
  const viewPendingAmt=isFuture
    ? viewBills.filter(b=>!b.autoLog).reduce((s,b)=>s+(b.amount||0),0)
      + viewExps.filter(e=>!e.autoLog).reduce((s,e)=>s+e.amount,0)
    : viewBills.filter(b=>(!b.autoLog||b._userCancelled)&&(b.status==='Pending'||b.status==='Overdue')&&billDueInViewMonth(b)&&!billHasPaidTxn(b)&&!isNothingDueNow(b)).reduce((s,b)=>s+(b.amount||0),0)
      + viewExps.filter(e=>!e.autoLog&&e.paidMonth!==viewMonth).reduce((s,e)=>s+e.amount,0);

  // ── Scheduled amount ────────────────────────────────────────
  // Future extra payments (unprocessed, date in viewMonth) count as scheduled
  const futureExtraPayAmt=data.transactions.filter(tx=>
    tx.extraPayment&&!tx.processed&&tx.date&&tx.date.slice(0,7)===viewMonth
  ).reduce((s,tx)=>s+tx.amount,0);

  const viewScheduledAmt=isFuture
    ? viewBills.filter(b=>b.autoLog&&b.autoLogAccountId).reduce((s,b)=>s+(b.scheduledAmount||b.amount||0),0)
      + viewExps.filter(e=>e.autoLog&&e.autoLogAccountId
          &&!data.transactions.some(tx=>tx.prepaid&&tx.autoLogRef===e.id&&tx.date&&tx.date.slice(0,7)===viewMonth)
        ).reduce((s,e)=>s+e.amount,0)
    : viewBills.filter(b=>{
        if(b.autoLog&&b.autoLogAccountId) return b.status!=='Paid'&&!b._userCancelled;
        return b.status==='Scheduled'&&b.dueDate&&b.dueDate.slice(0,7)===viewMonth;
      }).reduce((s,b)=>s+Math.max(0,(b.scheduledAmount||b.amount||0)-billExtraPaidAmt(b)),0)
      + viewExps.filter(e=>{
        if(e.autoLog&&e.autoLogAccountId){
          const hasRun=data.transactions.some(tx=>tx.autoLogRef===e.id&&tx.date&&tx.date.slice(0,7)===viewMonth);
          return !hasRun;
        }
        return e.scheduledMonth===viewMonth&&e.paidMonth!==viewMonth;
      }).reduce((s,e)=>s+e.amount,0)
      + futureExtraPayAmt;

  // ── Paid dollar total ────────────────────────────────────────
  const viewPaidAmt=
    viewBills.filter(b=>{
      if(b.status==='Paid') return true;
      if(b.autoLog&&b.autoLogAccountId){
        return data.transactions.some(tx=>tx.autoLogRef===b.id&&tx.date&&tx.date.slice(0,7)===viewMonth);
      }
      return false;
    }).reduce((s,b)=>s+(b.scheduledAmount||b.amount||0),0)
    + viewExps.filter(e=>{
      if(e.paidMonth===viewMonth) return true;
      if(e.autoLog&&e.autoLogAccountId){
        return data.transactions.some(tx=>tx.autoLogRef===e.id&&tx.date&&tx.date.slice(0,7)===viewMonth);
      }
      return false;
    }).reduce((s,e)=>s+e.amount,0);

  let moneyLeftVal, moneyLeftLabel, moneyLeftNote;
  if(isFuture){
    // Rolling projection chain: start from current month Committed Balance, walk forward month by month
    // Each month: + received income for that month - scheduled (auto-log) - pending (non-auto)
    const curBills=data.bills.filter(b=>billHasBalance(b)&&_billInMonth(b,now.getFullYear(),now.getMonth(),curMonthStr));
    const curExps=data.expenses.filter(e=>_expInMonth(e,curMonthStr));
    const curMonthScheduled=curBills.filter(b=>{
        if(b.autoLog&&b.autoLogAccountId) return b.status!=='Paid';
        return b.status==='Scheduled'&&b.dueDate&&b.dueDate.slice(0,7)===curMonthStr;
      }).reduce((s,b)=>s+(b.scheduledAmount||b.amount||0),0)
      +curExps.filter(e=>{
        if(e.autoLog&&e.autoLogAccountId){
          const hasRun=data.transactions.some(tx=>tx.autoLogRef===e.id&&tx.date&&tx.date.slice(0,7)===curMonthStr);
          return !hasRun;
        }
        return e.scheduledMonth===curMonthStr&&e.paidMonth!==curMonthStr;
      }).reduce((s,e)=>s+e.amount,0);
    let projBal=parseFloat((availableNow-curMonthScheduled).toFixed(2));
    // Walk from next month up to viewMonth
    let scanYr=now.getFullYear(), scanMo=now.getMonth()+1;
    while(true){
      if(scanMo>11){scanMo=0;scanYr++;}
      const scanKey=scanYr+'-'+String(scanMo+1).padStart(2,'0');
      // Add only received income for this scan month
      const receivedInScan=data.income.reduce((s,inc)=>{
        const occs=getIncomeOccurrences(inc,scanYr,scanMo);
        return s+occs.filter(o=>getIncomeOccurrenceStatus(inc,o.date)==='Received').reduce((a,o)=>a+o.amount,0);
      },0);
      projBal=parseFloat((projBal+receivedInScan).toFixed(2));
      if(scanKey===viewMonth) break;
      // Only deduct bills for intermediate months (not the viewed month — card handles that)
      const scanSched=data.bills.filter(b=>billHasBalance(b)&&b.autoLog&&b.autoLogAccountId&&_billInMonth(b,scanYr,scanMo,scanKey))
        .reduce((s,b)=>s+(b.scheduledAmount||b.amount||0),0)
        +data.expenses.filter(e=>e.autoLog&&e.autoLogAccountId&&_expInMonth(e,scanKey)).reduce((s,e)=>s+e.amount,0);
      const scanPend=data.bills.filter(b=>billHasBalance(b)&&!b.autoLog&&_billInMonth(b,scanYr,scanMo,scanKey))
        .reduce((s,b)=>s+(b.amount||0),0)
        +data.expenses.filter(e=>!e.autoLog&&_expInMonth(e,scanKey)).reduce((s,e)=>s+e.amount,0);
      projBal=parseFloat((projBal-scanSched-scanPend).toFixed(2));
      scanMo++;
      if(scanKey>viewMonth) break;
    }
    moneyLeftVal=projBal;
    moneyLeftLabel='Projected Balance';
    moneyLeftNote=null;
  } else if(isPast){
    const pastIncome=data.income.reduce((s,inc)=>{
      const occs=getIncomeOccurrences(inc,viewYr,viewMo);
      return s+occs.filter(o=>getIncomeOccurrenceStatus(inc,o.date)==='Received').reduce((a,o)=>a+o.amount,0);
    },0);
    const pastBillsPaid=viewBills.filter(b=>b.status==='Paid'||b.status==='Scheduled').reduce((s,b)=>s+(b.scheduledAmount||b.amount||0),0);
    const pastExpsPaid=viewExps.filter(e=>e.paidMonth===viewMonth).reduce((s,e)=>s+e.amount,0);
    const pastOut=parseFloat((pastBillsPaid+pastExpsPaid).toFixed(2));
    moneyLeftVal=parseFloat((pastIncome-pastOut).toFixed(2));
    moneyLeftLabel='Net Cash Flow';
    moneyLeftNote=null;
    var _pastIncome=pastIncome, _pastOut=pastOut;
  }

  // ── Health status — always based on current month ────────────
  const yr=now.getFullYear(), mo=now.getMonth();
  const effBillAmt=b=>(isZeroBalanceCard(b)||isNothingDueNow(b))?0:(b.amount||0);
  const _hasPaidTxnThisMo=b=>data.transactions.some(tx=>
    !tx.extraPayment
    &&(tx.autoLogRef===b.id||(tx.description&&tx.description.startsWith(b.name)))&&!/ - (revolving payment|promo:)/.test(tx.description||'')
    &&tx.date&&tx.date.slice(0,7)===curMonthStr
    &&(tx.type==='Bill Payment'||tx.type==='Debt Payment')
  );
  const overdue=data.bills.filter(b=>{
    if(b.status==='Paid'||b.status==='Scheduled') return false;
    if(!b.dueDate) return false;
    if(isZeroBalanceCard(b)||isNothingDueNow(b)) return false;
    if(_hasPaidTxnThisMo(b)) return false;
    return b.dueDate<todayStr;
  });
  const in7=new Date(now); in7.setDate(in7.getDate()+7);
  const in7Str=in7.toISOString().slice(0,10);
  const dueSoon=data.bills.filter(b=>{
    if(b.status==='Paid'||b.status==='Scheduled') return false;
    if(!b.dueDate) return false;
    if(isZeroBalanceCard(b)||isNothingDueNow(b)) return false;
    if(_hasPaidTxnThisMo(b)) return false;
    return b.dueDate>=todayStr&&b.dueDate<=in7Str;
  });
  const expectedIncome=data.income.reduce((s,i)=>s+getEffectiveIncome(i,yr,mo),0);
  // Income already received this month is already in the account balance — only add what's still pending
  const receivedIncome=data.income.reduce((s,i)=>{
    const occs=getIncomeOccurrences(i,yr,mo);
    return s+occs.filter(o=>getIncomeOccurrenceStatus(i,o.date)==='Received').reduce((a,o)=>a+o.amount,0);
  },0);
  const pendingIncome=parseFloat((expectedIncome-receivedIncome).toFixed(2));
  const totalBillsOut=data.bills.filter(b=>b.amount>0&&!(isZeroBalanceDebt(b))).reduce((s,b)=>s+(b.scheduledAmount||b.amount),0);
  const netMonth=expectedIncome-totalBillsOut-data.expenses.reduce((s,e)=>s+e.amount,0);
  const overdueAmt=overdue.reduce((s,b)=>s+effBillAmt(b),0);
  let healthStatus,healthColor,healthIcon,healthMsg;
  if(isFuture){
    const futureAfterAll=parseFloat((moneyLeftVal-viewScheduledAmt-viewPendingAmt).toFixed(2));
    if(futureAfterAll>=0){
      healthStatus='Healthy';healthColor='var(--green)';healthIcon='✅';
      healthMsg='Projected balance covers all bills this month.';
    } else if(futureAfterAll>=-500){
      healthStatus='Caution';healthColor='var(--yellow)';healthIcon='⚠️';
      healthMsg='Projected balance may fall short. Consider scheduling income or reducing payments.';
    } else {
      healthStatus='At Risk';healthColor='var(--red)';healthIcon='🔴';
      healthMsg='Projected balance will not cover all bills this month. Income needed.';
    }
  } else if(overdue.length===0&&netMonth>=0&&availableNow>=totalBillsOut*0.5){
    healthStatus='Healthy';healthColor='var(--green)';healthIcon='✅';
    healthMsg=dueSoon.length?dueSoon.length+' bill'+(dueSoon.length>1?'s':'')+' due this week totaling '+usd(dueSoon.reduce((s,b)=>s+effBillAmt(b),0))+'. You are on track.'
      :'Bills paid & positive cash flow. Looking good this month.';
  } else if(overdue.length<=2&&netMonth>=-200){
    healthStatus='Caution';healthColor='var(--yellow)';healthIcon='⚠️';
    healthMsg=overdue.length?overdue.length+' overdue bill'+(overdue.length>1?'s':'')+' totaling '+usd(overdueAmt)+'. Take care of '+(overdue.length>1?'these':'this')+' soon.'
      :'Cash flow is tight this month. Watch your spending.';
  } else {
    healthStatus='At Risk';healthColor='var(--red)';healthIcon='🔴';
    healthMsg=overdue.length?overdue.length+' overdue bill'+(overdue.length>1?'s':'')+' totaling '+usd(overdueAmt)+'. Immediate attention needed.'
      :'Spending exceeds income this month. Review your bills and expenses.';
  }


  // Month context badge
  const monthBadge=isCurrent?''
    :isPast?'<span style="font-size:9px;font-weight:700;padding:1px 7px;border-radius:10px;background:rgba(119,119,119,.15);color:var(--muted);margin-left:6px">PAST</span>'
    :'<span style="font-size:9px;font-weight:700;padding:1px 7px;border-radius:10px;background:rgba(80,112,240,.15);color:var(--accent2);margin-left:6px">FUTURE</span>';

  // ── Ledger rows helper ────────────────────────────────────────────
  const ledgerRow=(label,val,col,bold,topBorder,large,lblCol)=>{
    const fs=large?'15px':'13px';
    const fw=bold?'800':'500';
    const border=topBorder?'border-top:1px solid var(--border);margin-top:6px;padding-top:6px;':'';
    const valCol=col||'var(--text)';
    const labelCol=lblCol||'var(--muted)';
    return '<div style="display:flex;justify-content:space-between;align-items:center;'+border+'padding:2px 0">'
      +'<span style="font-size:'+fs+';font-weight:'+fw+';color:'+labelCol+'">'+label+'</span>'
      +'<span style="font-size:'+fs+';font-weight:'+fw+';color:'+valCol+'">'+val+'</span>'
      +'</div>';
  };

  const endOfMonth=parseFloat((availableNow-viewScheduledAmt-viewPendingAmt+pendingIncome).toFixed(2));
  const afterCommitted=parseFloat((availableNow-viewScheduledAmt-viewPendingAmt).toFixed(2));

  el.innerHTML=
    '<div style="background:linear-gradient(135deg,rgba(80,112,240,.18),rgba(80,112,240,.06));border:1px solid rgba(80,112,240,.25);border-radius:14px;padding:12px 14px;position:relative;overflow:hidden">'
    +'<div style="position:absolute;inset:0;background:linear-gradient(135deg,'+healthColor+'08,transparent);pointer-events:none"></div>'
    +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">'
    +'<div style="display:flex;align-items:center;font-size:15px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:var(--accent)">'
    +viewMonthName+monthBadge+'</div>'
    +'<div style="display:flex;align-items:center;gap:6px">'
    +'<div style="font-size:11px;font-weight:800;color:'+healthColor+';background:'+healthColor+'18;border:1px solid '+healthColor+'33;border-radius:20px;padding:2px 9px">'+healthIcon+' '+healthStatus+'</div>'
    +'<div id="msc-toggle-hint" onclick="toggleMscDetails()" style="font-size:14px;color:var(--muted);cursor:pointer;padding:2px 4px;-webkit-tap-highlight-color:transparent">▾</div>'
    +'</div>'
    +'</div>'
    +(isCurrent
      ? ledgerRow('Current Balance',usd(availableNow),'var(--text)',true,false,false,'var(--text)')
        +'<div id="msc-sub-rows" style="display:none">'
        +ledgerRow('− Scheduled','−'+usd(viewScheduledAmt),'var(--yellow)',false,false,false)
        +'</div>'
        +ledgerRow('Committed Balance',usd(parseFloat((availableNow-viewScheduledAmt).toFixed(2))),(availableNow-viewScheduledAmt)>=0?'var(--blue)':'var(--red)',false,true,false,'var(--text)')
        +'<div id="msc-sub-rows-2" style="display:none">'
        +ledgerRow('− Pending','−'+usd(viewPendingAmt),'var(--red)',false,false,false)
        +'</div>'
        +ledgerRow('Fully Committed Balance',usd(afterCommitted),afterCommitted>=0?'var(--blue)':'var(--red)',false,true,false,'var(--text)')
        +'<div id="msc-sub-rows-3" style="display:none">'
        +ledgerRow('+ Expected Income'+(receivedIncome>0?' (remaining)':''),'+'+usd(pendingIncome),'var(--green)',false,false,false)
        +'</div>'
        +ledgerRow('End of Month',usd(endOfMonth),endOfMonth>=0?'var(--green)':'var(--red)',true,true,true,'var(--text)')
        +'<div style="font-size:11.5px;color:var(--muted);line-height:1.4;border-top:1px solid var(--border);margin-top:7px;padding-top:7px">'+healthMsg+'</div>'
      : isPast
        ? ledgerRow('Total In','+'+usd(_pastIncome||0),'var(--green)',false,false,false,'var(--text)')
          +ledgerRow('Total Out','−'+usd(_pastOut||0),'var(--red)',false,false,false,'var(--text)')
          +ledgerRow('Net Cash Flow',usd(moneyLeftVal),moneyLeftVal>=0?'var(--green)':'var(--red)',true,true,true,'var(--text)')
          +'<div style="font-size:12px;color:var(--muted);line-height:1.5;border-top:1px solid var(--border);margin-top:8px;padding-top:8px">Income received minus bills &amp; expenses paid that month.</div>'
        : (()=>{
          const runwayItems=[]
            .concat(viewBills.map(b=>{
              let projDate=b.dueDate||viewMonth+'-28';
              if(b.recurring==='Monthly'&&b.dueDate&&b.dueDate.slice(0,7)!==viewMonth){
                projDate=viewMonth+'-'+b.dueDate.slice(8,10);
              }
              return {name:b.name,date:projDate,amt:b.amount||0,isAuto:!!(b.autoLog&&b.autoLogAccountId)};
            }))
            .concat(viewExps.map(e=>{
              let projDate=e.date||viewMonth+'-28';
              if(e.frequency==='Monthly'&&e.date&&e.date.slice(0,7)!==viewMonth){
                projDate=viewMonth+'-'+e.date.slice(8,10);
              }
              return {name:e.description||e.category,date:projDate,amt:e.amount||0,isAuto:!!(e.autoLog&&e.autoLogAccountId)};
            }))
            .filter(i=>i.amt>0)
            .sort((a,b)=>{if(a.isAuto!==b.isAuto)return a.isAuto?-1:1;return a.date.localeCompare(b.date);});
          let runBal=moneyLeftVal;
          let lastPayable=null;
          let coversAll=true;
          for(const item of runwayItems){
            if(runBal-item.amt>=0){
              runBal-=item.amt;
              lastPayable=item;
            } else { coversAll=false; break; }
          }
          const fmtRunDate=ds=>new Date(ds+'T12:00:00').toLocaleDateString('default',{month:'short',day:'numeric'});
          const runwayMsg=coversAll
            ?'Your balance covers all bills this month.'
            :lastPayable
              ?'Your balance covers bills through <strong>'+escHtml(lastPayable.name)+'</strong> on '+fmtRunDate(lastPayable.date)+'.'
              :'Your balance may not cover bills this month.';
          const afterSched=parseFloat((moneyLeftVal-viewScheduledAmt).toFixed(2));
          const afterAll=parseFloat((moneyLeftVal-viewScheduledAmt-viewPendingAmt).toFixed(2));
          return ledgerRow('Projected Balance',usd(moneyLeftVal),'var(--text)',true,false,false,'var(--text)')
            +ledgerRow('− Scheduled','−'+usd(viewScheduledAmt),'var(--yellow)',false,false,false)
            +ledgerRow('Committed Balance',usd(afterSched),afterSched>=0?'var(--blue)':'var(--red)',false,true,false,'var(--text)')
            +ledgerRow('− Pending','−'+usd(viewPendingAmt),'var(--red)',false,false,false)
            +ledgerRow('Fully Committed Balance',usd(afterAll),afterAll>=0?'var(--blue)':'var(--red)',false,true,false,'var(--text)')
            +'<div style="font-size:12px;color:var(--muted);line-height:1.5;border-top:1px solid var(--border);margin-top:8px;padding-top:8px">'+runwayMsg+'</div>';
        })()
    )
    +'</div>';
}
function renderBills(){
  autoProcessScheduledBillsWithNotify();
  renderMoneySummaryCards();
  initBillMonth();

  // Show/hide Today button
  const todayBtn=$('bill-today-btn');
  if(todayBtn) todayBtn.style.display=_billMonth===today().slice(0,7)?'none':'';

  // Parse selected month
  const [showYr, showMoRaw]=_billMonth.split('-').map(Number);
  const showMo=showMoRaw-1; // 0-indexed
  const showKey=_billMonth; // YYYY-MM

  // Build income occurrence items for the selected month only
  const incomeItems=[];
  data.income.forEach(inc=>{
    const occs=getIncomeOccurrences(inc,showYr,showMo);
    occs.forEach((occ,idx)=>{
      incomeItems.push({
        _kind:'income', income:inc, occ, idx, total:occs.length,
        _date:occ.date, _amount:occ.amount,
        _status:getIncomeOccurrenceStatus(inc,occ.date)
      });
    });
  });

  // Deduplicate income items
  const _seenOcc=new Set();
  const incomeItemsUniq=incomeItems.filter(it=>{
    const key=it.income.id+'|'+it.occ.date;
    if(_seenOcc.has(key)) return false;
    _seenOcc.add(key);
    return true;
  });

  // Walk a date forward/backward by one recurrence step
  function stepDate(dateStr, recurring, forward){
    const d=new Date(dateStr+'T12:00:00');
    const dir=forward?1:-1;
    if(recurring==='Monthly')    d.setMonth(d.getMonth()+dir);
    else if(recurring==='Weekly')     d.setDate(d.getDate()+(7*dir));
    else if(recurring==='Bi-weekly')  d.setDate(d.getDate()+(14*dir));
    else if(recurring==='Quarterly')  d.setMonth(d.getMonth()+(3*dir));
    else if(recurring==='Annually')   d.setFullYear(d.getFullYear()+dir);
    else return null; // unknown recurrence
    return d.toISOString().split('T')[0];
  }

  // Helper: given a bill's stored dueDate and recurrence, find its due date in showKey.
  // Walks forward or backward from dueDate until we hit showKey or overshoot. Returns null if no match.
  function projectedBillDate(b){
    if(!b.dueDate) return null;
    // Don't show item in months before it was created
    if(b.createdAt && showKey < b.createdAt.slice(0,7)) return null;
    // If bill has a payment transaction in showKey, always show it in that month
    // This covers: status=Paid, AND recurring bills that were paid then advanced to next cycle (status reset to Pending)
    const paidTxn=data.transactions.find(tx=>
      !tx.extraPayment
      &&(tx.autoLogRef===b.id||(tx.description&&tx.description.startsWith(b.name)))&&!/ - (revolving payment|promo:)/.test(tx.description||'')
      &&tx.date&&tx.date.slice(0,7)===showKey
      &&(tx.type==='Bill Payment'||tx.type==='Debt Payment')
    );
    if(paidTxn) return paidTxn.date;
    if(!b.recurring || b.recurring==='No' || b.recurring==='One-time'){
      return b.dueDate.slice(0,7)===showKey ? b.dueDate : null;
    }
    // Monthly is by far the most common — fast path: just construct the date directly
    if(b.recurring==='Monthly'){
      // Don't show in months before the bill was created.
      // Note: dueDate may have been advanced past showKey (e.g. paid early, auto-processed to next cycle).
      // In that case we still want to show the bill for the skipped month(s) — use createdAt as the
      // earliest allowed month, not dueDate, so recurring bills don't disappear between cycles.
      const startMonth = b.createdAt ? b.createdAt.slice(0,7) : b.dueDate.slice(0,7);
      if(showKey < startMonth) return null;
      const day=parseInt(b.dueDate.split('-')[2])||1;
      const daysInTarget=new Date(showYr,showMo+1,0).getDate();
      const clampedDay=Math.min(day,daysInTarget);
      return showYr+'-'+String(showMo+1).padStart(2,'0')+'-'+String(clampedDay).padStart(2,'0');
    }
    // For other recurrences: walk from dueDate toward showKey
    const targetStart=showKey+'-01';
    const targetEnd=showKey+'-'+String(new Date(showYr,showMo+1,0).getDate()).padStart(2,'0');
    let cur=b.dueDate;
    // Walk forward toward showKey (max 60 steps)
    let steps=0;
    if(cur < targetStart){
      while(cur < targetStart && steps++ < 60){
        const next=stepDate(cur,b.recurring,true);
        if(!next) return null;
        cur=next;
      }
    } else if(cur > targetEnd){
      while(cur > targetEnd && steps++ < 60){
        const next=stepDate(cur,b.recurring,false);
        if(!next) return null;
        cur=next;
      }
    }
    // Check if we landed in showKey
    return cur.slice(0,7)===showKey ? cur : null;
  }

  // Real (non-split) payment transaction for this bill in the given YYYY-MM, if any.
  // Same matching rules the Paid-status check uses.
  function findBillPaymentTxn(b, key){
    return data.transactions.find(tx=>
      !tx.extraPayment
      &&(tx.autoLogRef===b.id||(tx.description&&tx.description.startsWith(b.name)))&&!/ - (revolving payment|promo:)/.test(tx.description||'')
      &&tx.date&&tx.date.slice(0,7)===key
      &&(tx.type==='Bill Payment'||tx.type==='Debt Payment')
    );
  }

  // Single source of truth for a bill's effective status in the currently viewed
  // month (showKey). Used by both the card badge AND the Status filter — previously
  // each had its own separate copy of this logic, and they could disagree (e.g. the
  // filter not checking for an existing payment in a future month while the badge did).
  function computeBillEffStatus(b, showKey, isZeroBalance){
    const hasPaidTxn=data.transactions.some(tx=>
      !tx.extraPayment
      &&(tx.autoLogRef===b.id||(tx.description&&tx.description.startsWith(b.name)))&&!/ - (revolving payment|promo:)/.test(tx.description||'')
      &&tx.date&&tx.date.slice(0,7)===showKey
      &&(tx.type==='Bill Payment'||tx.type==='Debt Payment')
    );
    if(hasPaidTxn) return 'Paid';
    if(showKey===today().slice(0,7)){
      let eff=b.status;
      if(eff!=='Paid'&&eff!=='Scheduled'&&daysUntil(b.dueDate)<0&&!isZeroBalance) eff='Overdue';
      return eff;
    }
    if(b.status==='Scheduled' && b.scheduledAmount>0 && ((b.paymentDueDate||b.dueDate||'').slice(0,7)===showKey)){
      return 'Scheduled';
    }
    if(b.autoLog&&b.autoLogAccountId){
      return b.status==='Paid'?'Paid':b.status==='Scheduled'?'Scheduled':b.status==='Overdue'?'Overdue':'Pending';
    }
    return 'Pending';
  }

  // Helper: same logic for expenses
  function projectedExpenseDate(e){
    if(!e.date) return null;
    // Don't show item in months before it was created
    if(e.createdAt && showKey < e.createdAt.slice(0,7)) return null;
    if(!e.frequency || e.frequency==='One-time'){
      return e.date.slice(0,7)===showKey ? e.date : null;
    }
    if(e.frequency==='Monthly'){
      // Don't show in months before the expense's own start month
      if(showKey < e.date.slice(0,7)) return null;
      const day=parseInt(e.date.split('-')[2])||1;
      const daysInTarget=new Date(showYr,showMo+1,0).getDate();
      const clampedDay=Math.min(day,daysInTarget);
      return showYr+'-'+String(showMo+1).padStart(2,'0')+'-'+String(clampedDay).padStart(2,'0');
    }
    const targetStart=showKey+'-01';
    const targetEnd=showKey+'-'+String(new Date(showYr,showMo+1,0).getDate()).padStart(2,'0');
    // Map expense frequency to bill recurring label
    const rec={'Weekly':'Weekly','Bi-weekly':'Bi-weekly','Quarterly':'Quarterly','Annually':'Annually','Annual':'Annually','Yearly':'Annually'}[e.frequency];
    if(!rec) return null;
    let cur=e.date;
    let steps=0;
    if(cur < targetStart){
      while(cur < targetStart && steps++ < 60){ const n=stepDate(cur,rec,true); if(!n)return null; cur=n; }
    } else if(cur > targetEnd){
      while(cur > targetEnd && steps++ < 60){ const n=stepDate(cur,rec,false); if(!n)return null; cur=n; }
    }
    return cur.slice(0,7)===showKey ? cur : null;
  }

  if(!data.bills.length && !incomeItemsUniq.length){
    $('bill-list').innerHTML=emptyState('📋','No bills or income yet','Add bills, loans, credit cards, and income to track everything in one place.',"+ Add Expense / Bill","openModal('expense')");
    return;
  }

  // Helper: render a bill card (Option B - tap to expand)
  function renderBillCard(b, isFirst, displayDate){
    const cid='bill'+b.id;
    const useDate = displayDate || b.dueDate;
    const isCurrentMonth = showKey===today().slice(0,7);
    const d=daysUntil(useDate);
    const isDebt=b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo';
    const isSkipped=!!(b.skipMonths&&b.skipMonths.includes(showKey));
    let eff;
    const isZeroBalance=isDebt&&!(b.balance>0)&&!b.isSpendingCard;
    if(isSkipped){
      eff='Skipped';
    } else {
      eff=computeBillEffStatus(b, showKey, isZeroBalance);
    }
    const sc=statusColor(eff);
    // Left border color by type
    const typeColor=b.btype==='creditcard'?'#ef4444':b.btype==='loan'?'#3b82f6':'#f59e0b';
    // Sub line
    const subLine='Due: '+fmtDate(useDate)+(b.recurring&&b.recurring!=='No'?' \u00b7 '+b.recurring:'');
    // Type badge
    const typeBadge=b.btype==='creditcard'?'<span style="font-size:12px;font-weight:700;padding:2px 7px;border-radius:6px;background:rgba(239,68,68,.15);color:#ef4444;flex-shrink:0">Card</span>'
      :b.btype==='loan'?'<span style="font-size:12px;font-weight:700;padding:2px 7px;border-radius:6px;background:rgba(59,130,246,.15);color:#3b82f6;flex-shrink:0">Loan</span>'
      :b.btype==='bill'?'<span style="font-size:12px;font-weight:700;padding:2px 7px;border-radius:6px;background:rgba(245,158,11,.15);color:#f59e0b;flex-shrink:0">Bill</span>':'';
    const scheduledAmt=b.scheduledAmount?' \u00b7 '+usd(b.scheduledAmount):'';
    // For Paid cards, look up actual paid amount from transaction log
    const paidTxn=eff==='Paid'?data.transactions.find(tx=>
      (tx.autoLogRef===b.id||(tx.description&&tx.description.startsWith(b.name)))&&!/ - (revolving payment|promo:)/.test(tx.description||'')
      &&tx.date&&tx.date.slice(0,7)===showKey
      &&(tx.type==='Bill Payment'||tx.type==='Debt Payment')
    ):null;
    const paidAmt=paidTxn?' \u00b7 '+usd(paidTxn.amount):scheduledAmt;
    const statusBadge='<span style="font-size:12px;font-weight:700;padding:2px 8px;border-radius:20px;background:'+sc+'22;color:'+sc+'">'+eff+'</span>';
    // Action buttons
    let actionBtns='';
    if(eff==='Skipped'){
      actionBtns='<span style="font-size:12px;color:var(--muted);font-weight:600">&raquo; Skipped this month</span>'
        +'<button class="btn btn-sm" style="background:rgba(255,255,255,.06);color:var(--muted)"'
        +' onclick="event.stopPropagation();unskipBillMonth('+b.id+')">Undo</button>';
    } else if(eff==='Paid'){
      actionBtns='<span style="font-size:12px;color:var(--green);font-weight:700">&#x2713; Paid'+paidAmt+'</span>';
      if(isDebt&&b.balance>0){
        actionBtns+='<button class="btn btn-sm" style="background:rgba(34,197,94,.15);color:var(--green)"'
          +' onclick="event.stopPropagation();openExtraPayment('+b.id+')">Extra Payment</button>';
      }
    } else if(eff==='Scheduled'){
      actionBtns='<button class="btn btn-sm" style="background:rgba(59,130,246,.15);color:var(--blue)"'
        +' onclick="event.stopPropagation();openPayDebt('+b.id+')">Edit Payment</button>'
        +'<button class="btn btn-sm" style="background:rgba(255,255,255,.06);color:var(--muted)"'
        +' onclick="event.stopPropagation();revertToPending('+b.id+')">Cancel</button>';
      if(isDebt&&b.balance>0){
        actionBtns+='<button class="btn btn-sm" style="background:rgba(34,197,94,.15);color:var(--green)"'
          +' onclick="event.stopPropagation();openExtraPayment('+b.id+')">Extra Payment</button>';
      }
    } else if(isZeroBalance){
      if(b.btype==='loan'){
        actionBtns='<span class="txt-muted-xs" style="color:var(--green)">✅ Paid off</span>'
          +'<button class="btn btn-sm" style="background:rgba(239,68,68,.15);color:var(--red)"'
          +' onclick="event.stopPropagation();deleteBillFromModal('+b.id+')">Remove</button>';
      } else {
        actionBtns='<span class="txt-muted-xs">No balance</span>';
      }
    } else {
      const schedLabel=eff==='Overdue'?'Schedule Now':'Schedule';
      actionBtns='<button class="btn btn-sm" style="background:rgba(59,130,246,.15);color:var(--blue)"'
        +' onclick="event.stopPropagation();'+(isDebt?'openPayDebt('+b.id+')':'openScheduleBill('+b.id+')')+'">'
        +schedLabel+'</button>';
    }
    if(b.btype==='creditcard'&&eff==='Pending'){
      actionBtns+='<button class="btn btn-sm" style="background:rgba(59,130,246,.15);color:var(--blue);"'
        +' onclick="event.stopPropagation();quickUpdateCardBalance('+b.id+')">$ Update Balance</button>';
    }
    if(isCurrentMonth&&(eff==='Pending'||eff==='Overdue')){
      actionBtns+='<button class="btn btn-sm" style="background:rgba(59,130,246,.15);color:var(--blue);"'
        +' onclick="event.stopPropagation();skipBillMonth('+b.id+')">&raquo; Skip Month</button>';
    }
    const utilBar=(()=>{
      if(b.btype!=='creditcard'||!b.creditLimit||!b.balance) return '';
      const util=Math.min(100,Math.round(b.balance/b.creditLimit*100));
      const uc=util<30?'var(--green)':util<50?'var(--yellow)':'var(--red)';
      return '<div style="height:3px;background:var(--border);border-radius:2px;margin-top:7px">'
        +'<div style="height:3px;width:'+util+'%;background:'+uc+';border-radius:2px"></div></div>';
    })();

    return '<div class="card" data-bill-id="'+b.id+'" style="margin-bottom:8px;border-left:3px solid '+typeColor+';border-radius:4px 12px 12px 4px;cursor:pointer"'
      +' onclick="toggleCardExpand(\''+cid+'\')">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">'
      +'<div style="min-width:0;flex:1">'
      +((b.autoLog||typeBadge)?'<div style="margin-bottom:3px;display:flex;gap:4px;flex-wrap:wrap">'
        +(b.autoLog?'<span class="autolog-badge">&#128259; Auto</span>':'')+typeBadge+'</div>':'')
      +'<div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+b.name+'</div>'
      +'<div class="txt-muted-sm">'+subLine+'</div>'
      +(isDebt&&b.balance?'<div class="txt-muted-sm">'+getBalanceSplitHtml(b)+'</div>':'')
      +'</div>'
      +'<div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0">'
      +statusBadge
      +(eff==='Paid'&&paidTxn&&paidTxn.amount!==b.amount
        // Paid with different amount: strikethrough expected, actual in white
        ?'<div style="display:flex;align-items:center;gap:6px">'
          +'<span style="color:var(--muted);text-decoration:line-through;font-size:11px">'+usd(b.amount)+'</span>'
          +' <span style="font-weight:700;font-size:15px">'+usd(paidTxn.amount)+'</span>'
          +(isDebt&&b.balance>0?'<span id="cchev-'+cid+'" style="color:var(--muted);font-size:11px">&#9662;</span>':'')
          +'</div>'
        // Paid: show amount; add chevron if extra payment available
        :(eff==='Paid'
          ?'<div style="display:flex;align-items:center;gap:6px">'
            +'<span style="font-weight:700;font-size:15px">'+usd(paidTxn?paidTxn.amount:(isZeroBalance?0:(b.scheduledAmount||b.amount)))+'</span>'
            +(isDebt&&b.balance>0?'<span id="cchev-'+cid+'" style="color:var(--muted);font-size:11px">&#9662;</span>':'')
            +'</div>'
          // Not paid: normal display with chevron
          :'<div style="display:flex;align-items:center;gap:6px">'
            +'<span style="font-weight:700;font-size:15px">'+usd(isZeroBalance?0:(b.scheduledAmount||b.amount))+'</span>'
            +'<span id="cchev-'+cid+'" style="color:var(--muted);font-size:11px">&#9662;</span>'
            +'</div>'
            +((!isZeroBalance&&b.scheduledAmount)?'<div style="font-size:11px;color:var(--muted)">min '+usd(b.amount)+'</div>':'')
        ))
      +'</div></div>'
      +utilBar
      +(isDebt?renderPromoItems(b.id):'')
    +(actionBtns
      ?'<div id="cact-'+cid+'"'
        +' style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:nowrap;gap:6px;overflow:hidden">'
        +actionBtns+'</div>'
      :'')
      +'</div>';
  }

  // Helper: render an extra payment card
  function renderExtraPayCard(tx){
    const sc=statusColor(tx.date<=today()?'Paid':'Scheduled');
    const eff=tx.date<=today()?'Paid':'Scheduled';
    const statusBadge='<span style="font-size:12px;font-weight:700;padding:2px 8px;border-radius:20px;background:'+sc+'22;color:'+sc+'">'+eff+'</span>';
    const acct=data.accounts.find(a=>a.id===tx.accountId);
    const subLine='Date: '+fmtDate(tx.date)+(acct?' · '+acct.name:'');
    // Find the parent bill id — stored on txn or match by name
    const parentBill=data.bills.find(b=>tx.billId===b.id||(tx.description&&tx.description.startsWith(b.name)&&(b.btype==='creditcard'||b.btype==='loan')));
    const billId=parentBill?parentBill.id:null;
    const cid='ep-'+tx.id;
    return '<div class="card" style="margin-bottom:8px;border-left:3px solid var(--green);border-radius:4px 12px 12px 4px;cursor:pointer" onclick="toggleCardExpand(\''+cid+'\')">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">'
      +'<div style="min-width:0;flex:1">'
      +'<div style="margin-bottom:3px;display:flex;gap:4px;flex-wrap:wrap">'
      +'<span style="font-size:12px;font-weight:700;padding:2px 7px;border-radius:6px;background:rgba(34,197,94,.15);color:var(--green);flex-shrink:0">Extra Payment</span>'
      +'</div>'
      +'<div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+escHtml(tx.description)+'</div>'
      +'<div class="txt-muted-sm">'+subLine+'</div>'
      +'</div>'
      +'<div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0">'
      +statusBadge
      +'<div style="display:flex;align-items:center;gap:4px">'
      +'<span style="font-weight:700;font-size:15px">'+usd(tx.amount)+'</span>'
      +'<span id="cchev-'+cid+'" style="color:var(--muted);font-size:11px">&#9662;</span>'
      +'</div></div></div>'
      +'<div id="cact-'+cid+'" style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:nowrap;gap:6px;overflow:hidden">'
      +(billId?'<button class="btn btn-sm" style="background:rgba(59,130,246,.15);color:var(--blue)" onclick="event.stopPropagation();openExtraPayment('+billId+','+tx.id+')">Edit</button>':'')
      +'<button class="btn btn-sm" style="background:rgba(239,68,68,.12);color:#ef4444" onclick="event.stopPropagation();cancelExtraPayment('+tx.id+')">Cancel Payment</button>'
      +'</div>'
      +'</div>';
  }

  let html='';
  const currentMonth=today().slice(0,7);

  // Helper: render an expense card
  function renderExpenseCard(e, displayDate){
    const ecid='exp'+e.id;
    const isCurrentMonth = showKey===today().slice(0,7);
    const useDate = displayDate || e.date;
    const isPaid=isCurrentMonth&&(e.paidMonth===currentMonth);
    const hasAutoLogTxn=e.autoLog&&data.transactions.some(tx=>
      tx.autoLogRef===e.id&&tx.date&&tx.date.slice(0,7)===showKey
    );
    const d=daysUntil(useDate);
    let eff;
    if(isCurrentMonth){
      eff=(isPaid||hasAutoLogTxn)?'Paid':(e.autoLog&&e.autoLogAccountId?'Scheduled':(e.frequency&&e.frequency!=='One-time'&&d<0?'Overdue':'Pending'));
    } else {
      eff = hasAutoLogTxn ? 'Paid' : (d < 0 ? 'Paid' : (e.autoLog&&e.autoLogAccountId ? 'Scheduled' : 'Pending'));
    }
    const sc=statusColor(eff);
    const statusBadge='<span style="font-size:12px;font-weight:700;padding:2px 8px;border-radius:20px;background:'+sc+'22;color:'+sc+'">'+eff+'</span>';
    const subLine=(useDate?'Due: '+fmtDate(useDate):'')+(e.frequency&&e.frequency!=='One-time'?' · '+e.frequency:'')+(e.category?' · '+e.category:'');
    let actionBtns='';
    if(e.autoLog&&showKey>=currentMonth){
      // Auto-log items have no manual flow, but a payment made outside the app (e.g. rent
      // sent early) would otherwise be deducted again on the 1st. "Paid early" records it
      // as paid for this month WITHOUT touching any account balance.
      if(eff==='Scheduled'){
        actionBtns='<button class="btn btn-sm" style="background:rgba(34,197,94,.15);color:var(--green)"'
          +' onclick="event.stopPropagation();markExpensePaidEarly('+e.id+',\''+showKey+'\')">Paid early</button>';
      } else if(findPaidEarlyTxn(e,showKey)){
        actionBtns='<button class="btn btn-sm" style="background:rgba(255,255,255,.06);color:var(--muted)"'
          +' onclick="event.stopPropagation();undoExpensePaidEarly('+e.id+',\''+showKey+'\')">Undo paid early</button>';
      }
    }
    if(!e.autoLog){
      if(eff==='Paid'){
        actionBtns='<button class="btn btn-sm" style="background:rgba(255,255,255,.06);color:var(--muted)"'
          +' onclick="event.stopPropagation();undoExpensePaid('+e.id+')">Undo</button>';
      } else {
        actionBtns='<button class="btn btn-sm" style="background:rgba(59,130,246,.15);color:var(--blue)"'
          +' onclick="event.stopPropagation();openScheduleExpense('+e.id+')">Schedule</button>';
      }
    }
    const hasActions=!!actionBtns;
    const chevron=hasActions?'<span id="cchev-'+ecid+'" style="color:var(--muted);font-size:11px">&#9662;</span>':'';
    const cardClick=hasActions?' onclick="toggleCardExpand(\''+ecid+'\')">':'>';
    return '<div class="card"'+(hasActions?' onclick="toggleCardExpand(\''+ecid+'\')"':'')+' style="margin-bottom:8px;border-left:3px solid #a855f7;border-radius:4px 12px 12px 4px'+(hasActions?';cursor:pointer':'')+'">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">'
      +'<div style="min-width:0;flex:1">'
      +'<div style="margin-bottom:3px;display:flex;gap:4px;flex-wrap:wrap">'
      +(e.autoLog?'<span class="autolog-badge">&#128259; Auto</span>':'')
      +'<span style="font-size:12px;font-weight:700;padding:2px 7px;border-radius:6px;background:rgba(168,85,247,.15);color:#a855f7;flex-shrink:0">Expense</span>'
      +'</div>'
      +'<div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+escHtml(e.description||e.category)+'</div>'
      +'<div class="txt-muted-sm">'+subLine+'</div>'
      +'</div>'
      +'<div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0">'
      +statusBadge
      +'<div style="display:flex;align-items:center;gap:4px">'
      +'<span style="font-weight:700;font-size:15px">'+usd(e.amount)+'</span>'
      +chevron
      +'</div></div></div>'
      +(hasActions?'<div id="cact-'+ecid+'" style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:wrap;gap:6px">'+actionBtns+'</div>':'')
      +'</div>';
  }

  {
    // ── UNIFIED LIST: sort (date/amount) + stacking filters (status + type) ──
    const isCurrentMonthView = showKey===today().slice(0,7);
    const allItems=[
      ...data.bills
        .filter(b=>{
          const isDebt=b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo';
          const proj=projectedBillDate(b);
          if(b.skipMonths&&b.skipMonths.includes(showKey)) return false;
          // A paid-off card/loan (balance $0) stays hidden, unless it was actually paid in this
          // month: then it must still show as Paid for that month (otherwise paying a debt to
          // $0 makes its own payment vanish from the month it was made in).
          return proj!==null&&(!isDebt||(b.balance>0)||!!findBillPaymentTxn(b, showKey));
        })
        .map(b=>{
        const proj=projectedBillDate(b)||b.dueDate||'';
        const isDebt=b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo';
        const isZeroBalance=isDebt&&!(b.balance>0)&&!b.isSpendingCard;
        const eff=computeBillEffStatus(b, showKey, isZeroBalance);
        const _pt=(isDebt&&!(b.balance>0))?findBillPaymentTxn(b, showKey):null;
        return{_kind:'bill',bill:b,_date:proj,_amount:_pt?_pt.amount:(isZeroBalance?0:(b.amount||0)),_status:eff};
      }),
      // Extra payment transactions — show as their own line items
      ...data.transactions
        .filter(tx=>tx.extraPayment&&tx.date&&tx.date.slice(0,7)===showKey)
        .map(tx=>({
          _kind:'extrapay',
          txn:tx,
          _date:tx.date,
          _amount:tx.amount,
          _status: tx.date<=today()?'Paid':'Scheduled'
        })),
      ...data.expenses
        .filter(e=>e.amount>0&&projectedExpenseDate(e)!==null)
        .map(e=>{
          const proj=projectedExpenseDate(e)||e.date||'';
          const isPaid=isCurrentMonthView&&(e.paidMonth===currentMonth);
          const hasAutoLogTxn=e.autoLog&&data.transactions.some(tx=>
            tx.autoLogRef===e.id&&tx.date&&tx.date.slice(0,7)===showKey
          );
          const projD=daysUntil(proj);
          const eff=(isPaid||hasAutoLogTxn)?'Paid':(projD<0&&!isCurrentMonthView?(
            data.transactions.some(tx=>tx.autoLogRef===e.id&&tx.date&&tx.date.slice(0,7)===showKey)?'Paid':'Pending'
          ):(e.autoLog&&e.autoLogAccountId)?'Scheduled':projD<0?'Overdue':'Pending');
          return{_kind:'expense',expense:e,_date:proj,_amount:e.amount,_status:eff};
        }),
      ...incomeItemsUniq
    ];

    // Apply sort (date or amount)
    if(billSort==='date') allItems.sort((a,b)=>billSortDir==='asc'?new Date(a._date||'9999')-new Date(b._date||'9999'):new Date(b._date||'0000')-new Date(a._date||'0000'));
    else if(billSort==='amount') allItems.sort((a,b)=>billSortDir==='desc'?b._amount-a._amount:a._amount-b._amount);

    // Apply status filter (independent, stackable)
    let filteredItems=allItems;
    if(billStatusCycle>0){
      const allGroups=['Pending','Scheduled','Paid','Overdue'];
      const filterGroup=allGroups[billStatusCycle-1];
      const matchesGroup=(it,group)=>it._status===group||(group==='Overdue'&&it._status==='Missed')||(group==='Paid'&&it._status==='Received');
      filteredItems=filteredItems.filter(it=>matchesGroup(it,filterGroup));
    }

    // Apply type filter (independent, stackable)
    if(billTypeCycle>0){
      const typeMap=['creditcard','loan','expense','bill','income'];
      const filterType=typeMap[billTypeCycle-1];
      filteredItems=filteredItems.filter(it=>{
        if(filterType==='income') return it._kind==='income';
        if(filterType==='expense') return it._kind==='expense';
        if(filterType==='creditcard') return it._kind==='bill'&&it.bill.btype==='creditcard';
        if(filterType==='loan') return it._kind==='bill'&&(it.bill.btype==='loan'||it.bill.btype==='promo');
        if(filterType==='bill') return it._kind==='bill'&&it.bill.btype==='bill';
        return true;
      });
    }

    if(!filteredItems.length){
      html+=emptyState('✓','No matching items','Try adjusting your filters.','','');
    } else {
      filteredItems.forEach(item=>{
        if(item._kind==='bill') html+=renderBillCard(item.bill,false,item._date);
        else if(item._kind==='expense') html+=renderExpenseCard(item.expense,item._date);
        else if(item._kind==='extrapay') html+=renderExtraPayCard(item.txn);
        else html+=renderIncomeCard(item.income,item.occ,item.idx,item.total);
        html+='<div class="mb-8"></div>';
      });
    }
  }

  $('bill-list').innerHTML=html||emptyState('📋','Nothing here yet','Add bills, loans, credit cards, and income to get started.',"+ Add Expense / Bill","openModal('expense')");
  updateSortBtnActive();
}


function renderBillsManage(){
  // Bills list
  const bl=$('bills-manage-list');
  if(bl){
    {
      const typeColor={creditcard:'#ef4444',loan:'#3b82f6',bill:'#f59e0b',promo:'#8b5cf6'};
      const typeLabel={creditcard:'Card',loan:'Loan',bill:'Bill',promo:'Promo'};
      const billsOnly=data.bills.filter(b=>b.btype==='bill');
      if(!billsOnly.length){ bl.innerHTML='<div style="color:var(--muted);font-size:13px;text-align:center;padding:12px 0">No bills added yet.</div>'; }
      else bl.innerHTML=billsOnly.map(b=>{
        const tc=typeColor[b.btype]||'#888';
        const tl=typeLabel[b.btype]||'Bill';
        return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-bottom:1px solid var(--border)">
          <div style="min-width:0;flex:1">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px">
              <span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:5px;background:${tc}22;color:${tc};flex-shrink:0">${tl}</span>
              <span style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(b.name)}</span>
            </div>
            <div style="font-size:12px;color:var(--muted)">${b.dueDate?'Due: '+fmtDate(b.dueDate)+' · ':''}${usd(b.amount)}${b.balance?' · Bal: '+usd(b.balance):''}</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0">
            <button class="btn btn-secondary btn-sm" onclick="openEditBill(${b.id})">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteBillFromModal(${b.id})">&#x2715;</button>
          </div>
        </div>`;
      }).join('');
    }
  }
  // Expenses list
  const el=$('expenses-manage-list');
  if(el){
    if(!data.expenses.length){
      el.innerHTML='<div style="color:var(--muted);font-size:13px;text-align:center;padding:12px 0">No expenses added yet.</div>';
    } else {
      el.innerHTML=data.expenses.map(e=>`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-bottom:1px solid var(--border)">
        <div style="min-width:0;flex:1">
          <div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:2px">${escHtml(e.description||e.category)}</div>
          <div style="font-size:12px;color:var(--muted)">${e.date?'Due: '+fmtDate(e.date)+' · ':''}${usd(e.amount)}${e.frequency&&e.frequency!=='One-time'?' · '+e.frequency:''}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0">
          <button class="btn btn-secondary btn-sm" onclick="openEditExpense(${e.id})">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteItem('expenses',${e.id});renderBillsManage()">&#x2715;</button>
        </div>
      </div>`).join('');
    }
  }
}

function renderIncomeManage(){
  const el=$('income-manage-list');
  if(!el) return;
  const recurring=data.income.filter(i=>i.frequency&&i.frequency!=='One-time');
  if(!recurring.length){
    el.innerHTML='<div style="color:var(--muted);font-size:13px;text-align:center;padding:12px 0">No recurring income added yet.</div>';
    return;
  }
  el.innerHTML=recurring.map(i=>{
    const freqColor='#22c55e';
    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-bottom:1px solid var(--border)">
      <div style="min-width:0;flex:1">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px">
          <span style="font-size:12px;font-weight:700;padding:2px 7px;border-radius:6px;background:${freqColor}22;color:${freqColor};flex-shrink:0">${escHtml(i.frequency)}</span>
          <span style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(i.source)}</span>
        </div>
        <div style="font-size:12px;color:var(--muted)">${usd(i.amount)} · Started ${fmtDate(i.date)}</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0">
        <button class="btn btn-secondary btn-sm" onclick="openEditIncome(${i.id})">Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteItem('income',${i.id});renderIncomeManage()">&#x2715;</button>
      </div>
    </div>`;
  }).join('');
}

let _qbBillId=null;
function quickUpdateCardBalance(id){
  const b=data.bills.find(x=>x.id===id);
  if(!b) return;
  _qbBillId=id;
  $('qb-name').textContent=b.name;
  $('qb-amount').value=b.balance||'';
  $('modal-quickbalance').classList.add('open');
  setTimeout(()=>{$('qb-amount').focus();$('qb-amount').select();},260);
}

function confirmQuickBalance(){
  const b=data.bills.find(x=>x.id===_qbBillId);
  if(!b){ closeModal('quickbalance'); return; }
  const parsed=parseFloat(sanitizeNum($('qb-amount').value));
  if(isNaN(parsed)||parsed<0){ showToast('Invalid balance','error'); return; }
  b.balance=parseFloat(parsed.toFixed(2));
  if(!b.originalBalance||b.balance>b.originalBalance) b.originalBalance=b.balance;
  // A balance of $0 via manual override means this card is being wiped clean —
  // fully remove any promo purchases tracked against it (not just settle them),
  // since this isn't a real payoff, it's a reset. Actual payment transactions
  // (real money that left an account) are left untouched either way — this only
  // removes the promo *purchase* records themselves.
  if(b.balance<=0.01){
    data.transactions=data.transactions.filter(tx=>!(tx.cardId===b.id&&tx.promoType&&tx.promoEnd));
    b.revolvingBalance=0;
    b.scheduledAllocation=null;
    if(b.status==='Scheduled'){ b.status='Pending'; b.scheduledAmount=null; b.scheduledAccountId=null; }
  }
  saveData(); renderSections('bills','debt','networth');
  showToast('Balance updated to '+usd(b.balance));
  closeModal('quickbalance');
  _qbBillId=null;
}

function renderCards(){
  // ── CREDIT UTILIZATION ──────────────────────────
  const creditCards=data.bills.filter(b=>b.btype==='creditcard'&&b.creditLimit>0);
  const totalLimit=creditCards.reduce((s,c)=>s+(c.creditLimit||0),0);
  const totalBal=creditCards.reduce((s,c)=>s+(c.balance||0),0);
  const totalAvail=Math.max(0,totalLimit-totalBal);
  const utilPct=totalLimit>0?Math.min(100,Math.round(totalBal/totalLimit*100)):0;
  const utilColor=utilPct<30?'var(--green)':utilPct<50?'var(--yellow)':'var(--red)';
  const tip=utilPct<30?t('Great! Utilization under 30% is ideal for your credit score.')
    :utilPct<50?t('Moderate utilization. Try to pay down balances to stay under 30%.')
    :t('High utilization. This may be impacting your credit score.');

  // Summary
  const crLimit=$('cr-limit'),crUsed=$('cr-used'),crAvail=$('cr-avail'),crPct=$('cr-pct'),crBar=$('cr-bar'),crTip=$('cr-tip');
  if(crLimit) crLimit.textContent=usd(totalLimit);
  if(crUsed){crUsed.textContent=usd(totalBal);crUsed.style.color=utilColor;}
  if(crAvail) crAvail.textContent=usd(totalAvail);
  if(crPct){crPct.textContent=utilPct+'%';crPct.style.color=utilColor;}
  if(crBar){crBar.style.width=utilPct+'%';crBar.style.background=utilColor;}
  if(crTip) crTip.textContent=tip;

  // Per-card list — show all cards with a balance (even if no credit limit set yet)
  const activeCards=data.bills.filter(b=>b.btype==='creditcard'&&b.balance>0);
  const ccList=$('credit-card-list');
  if(ccList){
    ccList.innerHTML=activeCards.length?activeCards.map(c=>{
      const cardUtil=c.creditLimit>0?Math.min(100,Math.round(c.balance/c.creditLimit*100)):0;
      const cardColor=cardUtil<30?'var(--green)':cardUtil<50?'var(--yellow)':'var(--red)';
      const avail=Math.max(0,c.creditLimit-c.balance);
      // Card drill-down transactions
      const now2=new Date();
      const cardTxns=data.transactions.filter(tr=>{
        if(!tr.date)return false;
        const d=new Date(tr.date);
        return tr.cardId===c.id&&d.getFullYear()===now2.getFullYear()&&d.getMonth()===now2.getMonth();
      }).sort((a,b)=>b.date.localeCompare(a.date));
      const cardDrillId='drill-card-'+c.id;
      const cardDrillHtml=cardTxns.length
        ? cardTxns.map(tr=>`<div class="drill-row">
            <div class="dr-left">
              <div class="dr-desc">${tr.description||'Purchase'}</div>
              <div class="dr-sub">${fmtDate(tr.date)}${tr.category?' · '+tr.category:''}</div>
            </div>
            <div class="dr-amt">-${usd(tr.amount)}</div>
          </div>`).join('')
        : '<div class="drill-empty">No purchases on this card this month.</div>';

      return`<div class="card" style="margin-bottom:11px;border-color:${cardColor}44">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px">
          <div style="flex:1;min-width:160px">
            <div style="font-size:15px;font-weight:600;margin-bottom:4px">💳 ${c.name}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px;margin-bottom:10px">
              <div class="surface-chip">
                <div class="txt-label">Balance</div>
                <div style="font-size:15px;font-weight:700;color:${cardColor}">${usd(c.balance)}</div>
              </div>
              <div class="surface-chip">
                <div class="txt-label">Limit</div>
                <div style="font-size:15px;font-weight:700">${usd(c.creditLimit)}</div>
              </div>
              <div class="surface-chip">
                <div class="txt-label">Available</div>
                <div style="font-size:15px;font-weight:700;color:var(--green)">${usd(avail)}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px">
              <div class="target-bar-bg" style="flex:1"><div class="target-bar-fill" style="width:${cardUtil}%;background:${cardColor}"></div></div>
              <span style="font-size:12px;font-weight:700;color:${cardColor};min-width:36px">${cardUtil}%</span>
            </div>
            <div style="font-size:10px;color:var(--muted);margin-top:3px">APR: ${pct(c.apr)}</div>
            <div class="drill-toggle" onclick="toggleDrill('${cardDrillId}',this)">
              <i class="dt-icon">›</i> <span class="dt-label">${cardTxns.length} purchase${cardTxns.length===1?'':'s'} this month</span>
            </div>
            <div class="drill-panel" id="${cardDrillId}">${cardDrillHtml}</div>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="openEditBill(${c.id})">Edit</button>
        </div>
      </div>`;
    }).join('')
    :emptyState('💳','No credit cards yet','Add a Credit Card in Cash Flow - tap the + Bill button and choose Credit Card as the type.','Go to Cash Flow',"show('bills',null);closeModal&&closeModal('settings')");
  }

  // ── INACTIVE CARD REMINDERS ──────────────────────
  // Show only credit cards with $0 balance (not actively carrying debt)
  const allCreditCards=data.bills.filter(b=>b.btype==='creditcard');
  const zeroBalanceCards=allCreditCards.filter(b=>!b.balance||b.balance<=0);

  // Also include manually tracked inactive cards (data.cards) that are not already in bills
  const trackedCards=(data.cards||[]);

  // Merge: tracked cards + zero-balance credit cards
  const inactiveSection=[];
  // Add zero-balance credit cards from bills. The reminder counts days since
  // the balance last reached $0 (zeroBalanceSince), not days since the last
  // purchase — a card can go untouched for a long stretch while still being
  // actively paid down, so "last purchase" alone doesn't reflect how long
  // it's actually been sitting paid-off and unused.
  zeroBalanceCards.forEach(b=>{
    const lastUsed=getLastPurchaseDate(b.id,'card');
    const zeroSince=b.zeroBalanceSince||null;
    const daysSince=zeroSince?-daysUntil(zeroSince):null;
    const inactive=daysSince===null||daysSince>=90;
    inactiveSection.push({id:'bill-'+b.id,name:b.name,last4:'',notes:'',lastUsed,zeroSince,daysSince,inactive,isCard:true,billId:b.id});
  });
  // Add manually tracked reminder cards
  trackedCards.forEach(c=>{
    const lastUsed=getLastPurchaseDate(null,null,c.name);
    const daysSince=lastUsed?-daysUntil(lastUsed):null;
    const inactive=daysSince===null||daysSince>=90;
    inactiveSection.push({id:'card-'+c.id,name:c.name,last4:c.last4,notes:c.notes,lastUsed,daysSince,inactive,isCard:false,cardId:c.id});
  });

  const cardListEl=$('card-list');
  if(!inactiveSection.length){
    cardListEl.innerHTML=emptyState('💳','No inactive cards','Cards with a $0 balance appear here automatically once paid off. Great for tracking cards you own but rarely use.','','');
  } else {
    cardListEl.innerHTML=inactiveSection.map(c=>{
      const borderColor=c.inactive?'var(--accent2)':'var(--border)';
      const lastUsedText=c.isCard
        ? (c.zeroSince
            ? `Paid off: ${fmtDate(c.zeroSince)} (${c.daysSince} days ago)`+(c.lastUsed?` · Last purchase: ${fmtDate(c.lastUsed)}`:'')
            : 'No balance history yet')
        : (c.lastUsed?`Last purchase: ${fmtDate(c.lastUsed)} (${c.daysSince} days ago)`:'No purchases logged yet');
      const inactiveMsg=c.isCard?'⚡ Paid off for 90+ days - use this card!':'⚡ No purchases in 90+ days - use this card!';
      return`<div class="card" style="margin-bottom:11px;border-color:${borderColor}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px">
          <div>
            <div style="font-size:15px;font-weight:600;margin-bottom:3px">💳 ${c.name}${c.last4?` <span style="color:var(--muted);font-size:13px">....${c.last4}</span>`:''}</div>
            <div class="txt-muted-xs">${lastUsedText}</div>
            ${c.notes?`<div style="font-size:12px;color:#444;margin-top:2px">${c.notes}</div>`:''}
            ${c.inactive?`<div style="color:var(--accent2);font-size:12px;font-weight:700;margin-top:5px">${inactiveMsg}</div>`:''}
          </div>
          <div class="row-actions">
            ${c.isCard?`<button class="btn btn-secondary btn-sm" onclick="openEditBill(${c.billId})">Edit</button>`:''}
            <button class="btn btn-secondary btn-sm" onclick="addToCalendar('Use ${c.name} card','${c.lastUsed||today()}','Keep card active')">📅 Remind</button>
            ${!c.isCard?`<button class="btn btn-danger btn-sm" onclick="deleteItem('cards',${c.cardId})">✕</button>`:`<button class="btn btn-danger btn-sm" onclick="deleteItem('bills',${c.billId})">✕</button>`}
          </div>
          </div>
        </div>
      </div>`;
    }).join('');
  }
}

function renderLoans(){
  const loans = data.bills.filter(b => b.btype === 'loan');

  // ── SUMMARY ──────────────────────────────────────
  const totalBal  = loans.reduce((s,l) => s + (l.balance||0), 0);
  const totalOrig = loans.reduce((s,l) => s + (l.originalLoanAmount||l.originalBalance||l.balance||0), 0);
  const totalPaid = Math.max(0, totalOrig - totalBal);
  const paidPct   = totalOrig > 0 ? Math.min(100, Math.round(totalPaid / totalOrig * 100)) : 0;
  const barColor  = paidPct < 30 ? 'var(--blue)' : paidPct < 70 ? 'var(--accent)' : 'var(--green)';

  const lTotalBal  = $('loan-total-bal');
  const lTotalOrig = $('loan-total-orig');
  const lTotalPaid = $('loan-total-paid');
  const lTotalPct  = $('loan-total-pct');
  const lTotalBar  = $('loan-total-bar');
  if(lTotalBal)  lTotalBal.textContent  = usd(totalBal);
  if(lTotalOrig) lTotalOrig.textContent = usd(totalOrig);
  if(lTotalPaid) lTotalPaid.textContent = usd(totalPaid);
  if(lTotalPct){  lTotalPct.textContent = paidPct + '%'; lTotalPct.style.color = barColor; }
  if(lTotalBar){  lTotalBar.style.width = paidPct + '%'; lTotalBar.style.background = barColor; }

  // ── PER-LOAN LIST ─────────────────────────────────
  const el = $('loans-list');
  if(!el) return;

  if(!loans.length){
    el.innerHTML = emptyState('🏦','No loans yet','Add a loan in Money → Bills. Tap + and choose Loan as the type.','Go to Money',"show('bills',null)");
    return;
  }

  el.innerHTML = loans.map(l => {
    const orig     = l.originalLoanAmount || l.originalBalance || l.balance || 0;
    const paid     = Math.max(0, orig - (l.balance||0));
    const lPct     = orig > 0 ? Math.min(100, Math.round(paid / orig * 100)) : 0;
    const lColor   = lPct < 30 ? 'var(--blue)' : lPct < 70 ? 'var(--accent)' : 'var(--green)';
    const statusC  = statusColor(l.status||'Pending');

    // Drill-down: transactions this month linked to this bill
    const now2 = new Date();
    const loanTxns = data.transactions.filter(tr => {
      if(!tr.date) return false;
      const d = new Date(tr.date);
      return (tr.cardId === l.id || tr.autoLogRef === l.id) &&
             d.getFullYear() === now2.getFullYear() &&
             d.getMonth()    === now2.getMonth();
    }).sort((a,b) => b.date.localeCompare(a.date));

    const drillId  = 'drill-loan-' + l.id;
    const drillHtml = loanTxns.length
      ? loanTxns.map(tr => `<div class="drill-row">
          <div class="dr-left">
            <div class="dr-desc">${tr.description||'Payment'}</div>
            <div class="dr-sub">${fmtDate(tr.date)}${tr.category?' · '+tr.category:''}</div>
          </div>
          <div class="dr-amt" class="txt-green">-${usd(tr.amount)}</div>
        </div>`).join('')
      : '<div class="drill-empty">No payments logged this month.</div>';

    return `<div class="card" style="margin-bottom:11px;border-color:${lColor}44">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px">
        <div style="flex:1;min-width:160px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
            <span style="font-size:15px;font-weight:600">🏦 ${escHtml(l.name)}</span>
            <span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:10px;background:${statusC}22;color:${statusC}">${l.status||'Pending'}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px;margin-bottom:10px">
            <div class="surface-chip">
              <div class="txt-label">Balance</div>
              <div style="font-size:15px;font-weight:700;color:var(--red)">${usd(l.balance||0)}</div>
            </div>
            <div class="surface-chip">
              <div class="txt-label">Original</div>
              <div style="font-size:15px;font-weight:700">${usd(orig)}</div>
            </div>
            <div class="surface-chip">
              <div class="txt-label">Paid Off</div>
              <div style="font-size:15px;font-weight:700;color:var(--green)">${usd(paid)}</div>
            </div>
            <div class="surface-chip">
              <div class="txt-label">Min. Payment</div>
              <div style="font-size:15px;font-weight:700;color:var(--yellow)">${usd(l.amount||0)}</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
            <div class="target-bar-bg" style="flex:1"><div class="target-bar-fill" style="width:${lPct}%;background:${lColor}"></div></div>
            <span style="font-size:12px;font-weight:700;color:${lColor};min-width:36px">${lPct}%</span>
          </div>
          <div style="font-size:10px;color:var(--muted);margin-bottom:6px">APR: ${pct(l.apr||0)}${l.dueDate?' · Due '+fmtDate(l.dueDate):''}</div>
          <div class="drill-toggle" onclick="toggleDrill('${drillId}',this)">
            <i class="dt-icon">›</i> <span class="dt-label">${loanTxns.length} payment${loanTxns.length===1?'':'s'} this month</span>
          </div>
          <div class="drill-panel" id="${drillId}">${drillHtml}</div>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="openEditBill(${l.id})">Edit</button>
      </div>
    </div>`;
  }).join('');
}

function setTxnFilter(f){
  txnFilter=f;
  const map={'All':'tf-all','Withdrawal':'tf-withdrawal','Purchase':'tf-purchase','Transfer':'tf-transfer','Payments':'tf-payments','Reconciliation':'tf-reconciliation'};
  Object.values(map).forEach(id=>{ const el=$(id); if(el) el.classList.remove('active'); });
  const active=$(map[f]); if(active) active.classList.add('active');
  renderTxns();
}
// ── TRANSACTION MONTH PAGINATION ────────────────────────────
function initTxnMonth(){
  if(!txnMonth) txnMonth=today().slice(0,7);
}
function shiftTxnMonth(dir){
  initTxnMonth();
  const [y,m]=txnMonth.split('-').map(Number);
  const d=new Date(y,m-1+dir,1);
  txnMonth=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  renderTxns();
}

function renderTxns(){
  initTxnMonth();
  const [y,m]=txnMonth.split('-').map(Number);
  const now=new Date();
  const isCurrentMonth=y===now.getFullYear()&&m-1===now.getMonth();

  // Update month label
  const lbl=$('txn-month-label');
  if(lbl) lbl.textContent=new Date(y,m-1,1).toLocaleString('default',{month:'long',year:'numeric'});

  // Disable next if already at current month
  const nextBtn=$('txn-month-next');
  if(nextBtn){
    nextBtn.style.opacity=isCurrentMonth?'0.3':'1';
    nextBtn.style.pointerEvents=isCurrentMonth?'none':'auto';
  }

  // Log shows full transaction history now — nothing is hidden by type.
  const excluded=[];

  // All transactions for selected month (or all-time if toggle active)
  const monthAll=[...data.transactions].filter(tx=>{
    if(excluded.includes(tx.type)||!tx.date)return false;
    if(txnAllMonths) return true;
    return tx.date.slice(0,7)===txnMonth;
  }).sort((a,b)=>b.date.localeCompare(a.date));

  // Apply type filter
  let filtered=txnFilter==='All'?monthAll
    :txnFilter==='Payments'?monthAll.filter(tx=>tx.type==='Bill Payment'||tx.type==='Debt Payment')
    :monthAll.filter(tx=>tx.type===txnFilter);

  // Apply search
  if(txnSearch){
    filtered=filtered.filter(tx=>{
      const method=tx.methodLabel||'';
      return (tx.description||'').toLowerCase().includes(txnSearch)
        ||(tx.category||'').toLowerCase().includes(txnSearch)
        ||method.toLowerCase().includes(txnSearch)
        ||(tx.note||'').toLowerCase().includes(txnSearch)
        ||(tx.tags||[]).some(tag=>('#'+tag).includes(txnSearch)||tag.includes(txnSearch.replace('#','')));
    });
  }
  // Apply tag filter
  if(_activeTxnTagFilter){
    filtered=filtered.filter(tx=>(tx.tags||[]).includes(_activeTxnTagFilter));
  }
  renderTagFilterStrip();

  // Monthly summary bar
  const sumEl=$('txn-summary');
  if(sumEl){
    if(monthAll.length){
      const spendingTxns=monthAll.filter(tx=>tx.type==='Withdrawal'||tx.type==='Purchase');
      const totalSpent=spendingTxns.reduce((s,tx)=>s+tx.amount,0);
      const purchaseCt=monthAll.filter(tx=>tx.type==='Purchase').length;
      const withdrawCt=monthAll.filter(tx=>tx.type==='Withdrawal').length;
      sumEl.innerHTML=`<div class="txn-stats-grid">
        <div class="txn-stat-card">
          <div class="txn-stat-label">Total Spent</div>
          <div class="txn-stat-val" class="txt-red">-${usd(totalSpent)}</div>
          <div class="txn-stat-sub">${spendingTxns.length} transaction${spendingTxns.length===1?'':'s'}</div>
        </div>
        <div class="txn-stat-card">
          <div class="txn-stat-label">Purchases</div>
          <div class="txn-stat-val" class="txt-yellow">${purchaseCt}</div>
          <div class="txn-stat-sub">-${usd(monthAll.filter(tx=>tx.type==='Purchase').reduce((s,tx)=>s+tx.amount,0))}</div>
        </div>
        <div class="txn-stat-card">
          <div class="txn-stat-label">Withdrawals</div>
          <div class="txn-stat-val" class="txt-accent">${withdrawCt}</div>
          <div class="txn-stat-sub">-${usd(monthAll.filter(tx=>tx.type==='Withdrawal').reduce((s,tx)=>s+tx.amount,0))}</div>
        </div>
        <div class="txn-stat-card">
          <div class="txn-stat-label">Avg / Transaction</div>
          <div class="txn-stat-val" class="txt-muted">${spendingTxns.length?usd(parseFloat((totalSpent/spendingTxns.length).toFixed(2))):usd(0)}</div>
          <div class="txn-stat-sub">${new Date(y,m-1,1).toLocaleString('default',{month:'short',year:'numeric'})}</div>
        </div>
      </div>`;
    } else {
      sumEl.innerHTML='';
    }
  }

  const typeColor={'Withdrawal':'var(--red)','Purchase':'var(--yellow)','Bill Payment':'var(--blue)','Debt Payment':'var(--accent2)','Transfer':'var(--green)','Deposit':'var(--green)','Reconciliation':'var(--muted)'};
  const typeIcon={'Withdrawal':'💵','Purchase':'🛒','Bill Payment':'📋','Debt Payment':'💳','Transfer':'🔁','Deposit':'💰','Reconciliation':'⚖️'};

  if(!filtered.length){
    const noData=!data.transactions.length;
    const noMonth=data.transactions.length>0&&!monthAll.length;
    $('txn-list').innerHTML=noData
      ? emptyState('⚡','Log your first transaction','Tap Cash Withdrawal or New Transaction above to start tracking your spending.','','')
      : noMonth
        ? emptyState('📅','No transactions this month','Use the arrows to browse other months, or log a new transaction above.','','')
        : '<div class="empty-state"><div class="es-icon">🔍</div><div class="es-title">No results</div><div class="es-desc">No transactions match your search.</div></div>';
    return;
  }

  $('txn-list').innerHTML=filtered.map(tx=>{
    const color=typeColor[tx.type]||'var(--muted)';
    const icon=typeIcon[tx.type]||'📝';
    const method=tx.methodLabel||(tx.accountId?(data.accounts||[]).find(a=>a.id===tx.accountId)?.name:'');
    const catLabel=tx.category?catIcon(tx.category)+tx.category:'';
    const sub=[fmtDate(tx.date),tx.type,method,catLabel].filter(Boolean).join(' - ');
    const rowHtml=`<div class="row" style="margin-bottom:0;border-radius:12px${(tx.type==='Transfer'||tx.type==='Deposit')?';background:rgba(34,197,94,.05);border:1px solid rgba(34,197,94,.12)':''}">
      <div>
        <div class="row-label">${tx.description}</div>
        <div class="row-sub">${sub}</div>
        ${tx.note?`<div class="txn-note-wrap" onclick="event.stopPropagation();this.nextElementSibling&&this.nextElementSibling.classList.toggle('open');this.querySelector('.txn-note-preview').style.display=this.nextElementSibling.classList.contains('open')?'none':''" title="${tx.note.replace(/"/g,'&quot;')}">
          <span class="txn-note-icon">📝</span>
          <span class="txn-note-preview">${tx.note}</span>
        </div>
        <div class="txn-note-full">${tx.note}</div>`:''}
        ${tx.tags&&tx.tags.length?`<div class="txn-tags">${tx.tags.map(g=>`<span class="txn-tag${_activeTxnTagFilter===g?' active-filter':''}" onclick="setTagFilter(_activeTxnTagFilter==='${g}'?null:'${g}')">#${g}</span>`).join('')}</div>`:''}
      </div>
      <div class="row-actions">
        <span style="color:${color};font-weight:600">${tx.type==='Transfer'?'→ ':tx.type==='Deposit'?'+ ':tx.type==='Reconciliation'?(tx.amount>=0?'+ ':'- '):'- '}${usd(Math.abs(tx.amount))}</span>
        <button class="btn btn-secondary btn-sm show-desktop" onclick="openEditTxn(${tx.id})">Edit</button>
        <button class="btn btn-danger btn-sm show-desktop" onclick="deleteItem('transactions',${tx.id})">✕</button>
      </div>
    </div>`;
    return wrapSwipeable(rowHtml,'transactions',tx.id,`openEditTxn(${tx.id})`);
  }).join('');
  setTimeout(attachSwipes,50);
}

function setInsightsTab(tab){
  insightsTab=tab;
  const cats=$('tab-categories'),cards=$('tab-cards'),trends=$('tab-trends');
  if(cats) cats.classList.toggle('active',tab==='categories');
  if(cards) cards.classList.toggle('active',tab==='cards');
  if(trends) trends.classList.toggle('active',tab==='trends');
  renderInsights();
}

function openAddTarget(){
  $('target-modal-title').textContent='Set Budget Target';
  $('tg-id').value='';$('tg-type').value='category';$('tg-cat').value='Food';$('tg-amount').value='';
  // Populate card dropdown
  const debtCards=data.bills.filter(b=>b.btype==='creditcard');
  $('tg-card').innerHTML=debtCards.length
    ? debtCards.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')
    : '<option value="">No debt cards found</option>';
  toggleTargetType();
  $('modal-target').classList.add('open');
}

function toggleTargetType(){
  const isCard=$('tg-type').value==='card';
  $('tg-cat-wrap').style.display=isCard?'none':'block';
  $('tg-card-wrap').style.display=isCard?'block':'none';
}

function renderInsights(){
  // Chart
  const months=parseInt($('chart-months')?$('chart-months').value:3)||3;
  const pts=getMonthlyExpenses(months);
  const hasSpending=pts.some(p=>p.total>0);
  const chartWrap=$('spending-chart')?.parentElement;
  if(!hasSpending&&chartWrap){
    chartWrap.innerHTML=emptyState('📊','No spending data yet','Once you add expenses and log transactions, your monthly trend will appear here.','+ Add Expense / Bill',"openModal('expense')");
  } else {
    // Restore canvas if it was replaced by empty state
    if(chartWrap&&!$('spending-chart')){
      const newWrap=document.createElement('div');
      newWrap.className='chart-wrap';
      newWrap.innerHTML='<canvas id="spending-chart"></canvas>';
      const tipNote=document.createElement('div');
      tipNote.style.cssText='font-size:10px;color:var(--muted);text-align:center;margin-top:6px;opacity:.7';
      tipNote.textContent='Tap any point to see values';
      chartWrap.parentElement.replaceChild(newWrap,chartWrap);
      newWrap.parentElement.insertBefore(tipNote,newWrap.nextSibling);
    }
    setTimeout(()=>drawChart(pts),100);
  }

  // Budget vs Actual
  if(!$('budget-targets'))return;
  const targets=data.targets||[];
  const now=new Date();
  const tab=insightsTab||'categories';

  // Show/hide trends vs budget view
  const trendsWrap = $('trends-wrap');
  const budgetTargets = $('budget-targets');
  if(tab==='trends'){
    if(trendsWrap) trendsWrap.style.display='block';
    if(budgetTargets) budgetTargets.style.display='none';
    renderSpendingTrends();
    return;
  } else {
    if(trendsWrap) trendsWrap.style.display='none';
    if(budgetTargets) budgetTargets.style.display='block';
  }

  // Filter targets by active tab
  const catTargets=targets.filter(tg=>!tg.type||tg.type==='category');
  const cardTargets=targets.filter(tg=>tg.type==='card');
  const activeTargets=tab==='cards'?cardTargets:catTargets;

  if(!activeTargets.length){
    $('budget-targets').innerHTML=emptyState(
      tab==='cards'?'💳':'🎯',
      tab==='cards'?'No card targets set':'No budget targets set',
      tab==='cards'?'Set a spending limit for your credit cards to track utilization against your goal.':'Set monthly targets for categories like Food, Housing, or Transport to see how you\'re tracking.',
      '+ Set Target','openAddTarget()'
    );
    return;
  }

  $('budget-targets').innerHTML=activeTargets.map(tg=>{
    let label,spent;
    if(tg.type==='card'){
      // Card: show both monthly spend vs limit AND utilization
      const card=data.bills.find(b=>b.id===tg.cardId);
      label=(card?card.name:'Unknown Card');
      // Monthly spend this month on this card
      spent=data.transactions.filter(tr=>{
        if(tr.cardId!==tg.cardId||!tr.date)return false;
        const d=new Date(tr.date);
        return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
      }).reduce((s,tr)=>s+tr.amount,0);
    } else {
      label=catIcon(tg.category)+tg.category;
      // Expenses with this category this month
      const expSpent=data.expenses.filter(e=>{
        if(e.category!==tg.category||!e.date)return false;
        const d=new Date(e.date);
        return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
      }).reduce((s,e)=>s+e.amount,0);
      // Tagged purchases with this category this month
      const txnSpent=data.transactions.filter(tr=>{
        if(tr.type!=='Purchase'||tr.category!==tg.category||!tr.date)return false;
        const d=new Date(tr.date);
        return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
      }).reduce((s,tr)=>s+tr.amount,0);
      spent=expSpent+txnSpent;
    }
    const pctVal=Math.min(100,Math.round(spent/tg.amount*100));
    const over=spent>tg.amount;
    const barColor=over?'var(--red)':pctVal>80?'var(--yellow)':'var(--green)';
    const icon=tg.type==='card'?'💳 ':'';
    // For card targets: also show utilization if credit limit is set
    const cardBill=tg.type==='card'?data.bills.find(b=>b.id===tg.cardId):null;
    const utilRow=cardBill&&cardBill.creditLimit>0?`
      <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <span class="txt-muted-sm">Credit Utilization</span>
          <span style="font-size:11px;font-weight:700;color:${cardBill.balance/cardBill.creditLimit<0.3?'var(--green)':cardBill.balance/cardBill.creditLimit<0.5?'var(--yellow)':'var(--red)'}">
            ${usd(cardBill.balance)} / ${usd(cardBill.creditLimit)} (${Math.round(cardBill.balance/cardBill.creditLimit*100)}%)
          </span>
        </div>
        <div class="target-bar-bg"><div class="target-bar-fill" style="width:${Math.min(100,Math.round(cardBill.balance/cardBill.creditLimit*100))}%;background:${cardBill.balance/cardBill.creditLimit<0.3?'var(--green)':cardBill.balance/cardBill.creditLimit<0.5?'var(--yellow)':'var(--red)'}"></div></div>
      </div>`:'';
    // Gather transactions for drill-down
    const drillId='drill-tg-'+tg.id;
    let drillRows=[];
    if(tg.type==='card'){
      drillRows=data.transactions.filter(tr=>{
        if(!tr.date)return false;
        const d=new Date(tr.date);
        return tr.cardId===tg.cardId&&d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
      }).sort((a,b)=>b.date.localeCompare(a.date));
    } else {
      const exps=data.expenses.filter(e=>{
        if(e.category!==tg.category||!e.date)return false;
        const d=new Date(e.date);
        return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
      }).map(e=>({date:e.date,desc:e.description||e.category,sub:'Expense',amt:e.amount}));
      const txns=data.transactions.filter(tr=>{
        if(tr.type!=='Purchase'||tr.category!==tg.category||!tr.date)return false;
        const d=new Date(tr.date);
        return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
      }).map(tr=>{
        const cardName=tr.cardId?(data.bills.find(b=>b.id===tr.cardId)||{}).name||'':
          tr.accountId?(data.accounts||[]).find(a=>a.id===tr.accountId)?.name||'':'';
        return{date:tr.date,desc:tr.description,sub:cardName||tr.methodLabel||'Purchase',amt:tr.amount};
      });
      drillRows=[...exps,...txns].sort((a,b)=>b.date.localeCompare(a.date));
    }
    const drillHtml=drillRows.length
      ? drillRows.map(r=>`<div class="drill-row">
          <div class="dr-left">
            <div class="dr-desc">${r.desc?catIcon(r.desc)+r.desc:'--'}</div>
            <div class="dr-sub">${fmtDate(r.date)}${r.sub?' · '+r.sub:''}</div>
          </div>
          <div class="dr-amt">-${usd(r.amt)}</div>
        </div>`).join('')
      : '<div class="drill-empty">No transactions this month for this target.</div>';

    return`<div style="margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;cursor:pointer" onclick="toggleDrill('${drillId}',this)">
        <span style="font-size:13px;font-weight:600">${icon}${label}</span>
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:12px;color:${over?'var(--red)':'var(--muted)'}">${usd(spent)} / ${usd(tg.amount)}</span>
          <button class="btn btn-danger btn-sm" style="padding:3px 7px;font-size:10px" onclick="event.stopPropagation();deleteItem('targets',${tg.id})">✕</button>
        </div>
      </div>
      <div class="target-bar-bg"><div class="target-bar-fill" style="width:${pctVal}%;background:${barColor}"></div></div>
      <div style="font-size:10px;color:${over?'var(--red)':'var(--muted)'};margin-top:3px">${over?t('Over budget by')+' '+usd(spent-tg.amount):pctVal+'% '+t('used this month')}</div>
      ${tg.amount>0&&!over?velocityHtml(pctVal,getVelocityInfo().monthPct):''}
      ${utilRow}
      <div class="drill-toggle" onclick="toggleDrill('${drillId}',this.previousElementSibling.previousElementSibling.previousElementSibling)">
        <i class="dt-icon">›</i> <span class="dt-label">${drillRows.length} transaction${drillRows.length===1?'':'s'}</span>
      </div>
      <div class="drill-panel" id="${drillId}">${drillHtml}</div>
    </div>`;
  }).join('');
}

// ── DEBT PAYOFF PROGRESS ─────────────────────────────────────
function updateOriginalBalances(){
  // For loans with a user-set original amount, always anchor to that value.
  // For credit cards (no user input), auto-track the highest ever balance.
  data.bills.forEach(b => {
    if(b.btype === 'loan' && b.originalLoanAmount > 0){
      b.originalBalance = b.originalLoanAmount;
    } else if((b.btype === 'creditcard' || b.btype === 'loan') && b.balance > 0){
      if(!b.originalBalance || b.balance > b.originalBalance){
        b.originalBalance = b.balance;
      }
    }
  });
}

function renderDebtProgress(months){
  const debts = data.bills.filter(b => (b.btype==='creditcard'||b.btype==='loan') && b.originalBalance > 0);
  const wrap  = $('debt-progress-wrap');
  if(!wrap) return;
  if(!debts.length){ wrap.style.display = 'none'; return; }

  const totalOriginal = debts.reduce((s,b) => s + b.originalBalance, 0);
  const totalCurrent  = debts.reduce((s,b) => s + (b.balance||0), 0);
  const totalPaid     = totalOriginal - totalCurrent;
  const pct           = Math.min(100, Math.round(totalPaid / totalOriginal * 100));

  wrap.style.display = 'block';
  const fill  = $('debt-progress-fill');
  const label = $('debt-progress-label');
  const pctEl = $('debt-progress-pct');
  const paid  = $('debt-progress-paid');
  const orig  = $('debt-progress-original');
  const eta   = $('debt-progress-eta');

  if(fill)  fill.style.width = pct + '%';
  if(pctEl) pctEl.textContent = pct + '% paid off';
  if(label) label.textContent = usd(totalPaid) + ' paid down from original balances';
  if(paid)  paid.textContent  = usd(totalCurrent) + ' remaining';
  if(orig)  orig.textContent  = 'Started at ' + usd(totalOriginal);
  if(eta){
    if(typeof months==='number' && months>0 && months<600){
      const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()+months);
      eta.textContent = 'Estimated payoff: ' + d.toLocaleDateString('default',{month:'long',year:'numeric'});
    } else {
      eta.textContent = '';
    }
  }
}

// ── SPENDING ALERT BADGE ─────────────────────────────────────
function updateInsightsBadge(){
  const badge = $('insights-badge');
  if(!badge) return;
  const now = new Date();
  const targets = data.targets || [];
  let warnCount = 0;

  targets.forEach(tg => {
    let spent = 0;
    if(tg.type === 'card'){
      spent = data.transactions.filter(tr => {
        if(tr.cardId !== tg.cardId || !tr.date) return false;
        const d = new Date(tr.date);
        return d.getFullYear()===now.getFullYear() && d.getMonth()===now.getMonth();
      }).reduce((s,tr) => s + tr.amount, 0);
    } else {
      const cat = tg.category;
      const expSpent = data.expenses.filter(e => {
        if(e.category !== cat || !e.date) return false;
        const d = new Date(e.date);
        return d.getFullYear()===now.getFullYear() && d.getMonth()===now.getMonth();
      }).reduce((s,e) => s + e.amount, 0);
      const txnSpent = data.transactions.filter(tr => {
        if(tr.type!=='Purchase'||tr.category!==cat||!tr.date) return false;
        const d = new Date(tr.date);
        return d.getFullYear()===now.getFullYear() && d.getMonth()===now.getMonth();
      }).reduce((s,tr) => s + tr.amount, 0);
      spent = expSpent + txnSpent;
    }
    if(tg.amount > 0 && spent / tg.amount >= 0.8) warnCount++;
  });

  if(warnCount > 0){
    badge.textContent = warnCount;
    badge.style.display = 'inline-block';
  } else {
    badge.style.display = 'none';
  }
}

// ── DRILL-DOWN TOGGLE ────────────────────────────────────────
function toggleDrill(id, toggleEl){
  const panel=$(id);
  if(!panel) return;
  const isOpen=panel.classList.toggle('open');
  if(toggleEl){
    toggleEl.classList.toggle('open', isOpen);
    const lbl=toggleEl.querySelector('.dt-label');
    const icon=toggleEl.querySelector('.dt-icon');
    if(icon) icon.style.transform=isOpen?'rotate(90deg)':'rotate(0)';
  }
}

// ── BILLS OVERDUE BADGE ──────────────────────────────────────
function updateBillsBadge(){
  const badge=$('bills-badge');
  if(!badge) return;
  const overdue=data.bills.filter(b=>{
    if(b.status==='Paid'||b.status==='Scheduled') return false;
    return daysUntil(b.dueDate)<0;
  }).length;
  badge.textContent=overdue;
  badge.style.display=overdue>0?'inline-block':'none';
}


// ── LAST SAVED TIMESTAMP ─────────────────────────────────────
function updateLastSavedUI(){
  const ts=localStorage.getItem(SAVE_TS_KEY);
  const dot=$('ls-dot');
  const txt=$('ls-text');
  if(!dot||!txt) return;
  if(!ts){
    txt.textContent='Not saved yet';
    dot.style.background='var(--yellow)';
    return;
  }
  dot.style.background='var(--green)';
  const saved=new Date(parseInt(ts));
  const now=new Date();
  const diffMs=now-saved;
  const diffMins=Math.floor(diffMs/60000);
  const diffHrs=Math.floor(diffMs/3600000);
  const diffDays=Math.floor(diffMs/86400000);
  let label='';
  if(diffMins<1) label='Saved just now';
  else if(diffMins<60) label=`Saved ${diffMins}m ago`;
  else if(diffHrs<24) label=`Saved ${diffHrs}h ago`;
  else label=`Saved ${diffDays}d ago`;
  txt.textContent=label;
  // Dot goes yellow if >1 hour since save (unusual)
  if(dot) dot.classList.toggle('stale', diffHrs>=1);
}

// ── BACKUP REMINDER ───────────────────────────────────────────
function checkBackupReminder(){
  const badge=$('settings-badge');
  if(!badge) return;
  // Don't show if no real data
  const hasData=data.income.length||data.expenses.length||data.bills.length||data.transactions.length;
  if(!hasData){ badge.style.display='none'; return; }
  const last=localStorage.getItem(BACKUP_KEY);
  if(!last){
    // Never backed up - show after 1st save
    badge.style.display='inline-block';
    return;
  }
  const daysSince=Math.floor((Date.now()-parseInt(last))/86400000);
  badge.style.display=daysSince>=7?'inline-block':'none';
}

function markBackupDone(){
  localStorage.setItem(BACKUP_KEY, Date.now().toString());
  checkBackupReminder();
}



// ── THEME SYSTEM ─────────────────────────────────────────────
function applyTheme(theme){
  const root=document.documentElement;
  if(theme==='light'){
    root.setAttribute('data-theme','light');
  } else if(theme==='dark'){
    root.setAttribute('data-theme','dark');
  } else {
    // Auto - detect browser preference
    const prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.setAttribute('data-theme', prefersDark?'dark':'light');
  }
}

function setTheme(theme){
  appTheme=theme;
  localStorage.setItem(THEME_KEY,theme);
  applyTheme(theme);
  updateThemeButtons();
}

function updateThemeButtons(){
  ['dark','light','auto'].forEach(t=>{
    const btn=$('theme-'+t);
    if(!btn) return;
    btn.style.background=appTheme===t?'var(--accent)':'rgba(255,255,255,.06)';
    btn.style.color=appTheme===t?'#fff':'var(--text)';
  });
}

function loadTheme(){
  const saved=localStorage.getItem(THEME_KEY)||'auto';
  appTheme=saved;
  applyTheme(saved);
  // Listen for system preference changes when in Auto mode
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{
    if(appTheme==='auto') applyTheme('auto');
  });
}



// ── ONBOARDING ───────────────────────────────────────────────
const ONBOARD_KEY='financeOS_onboarded';
const BILL_RESET_KEY='financeOS_billResetMonth';
const PWA_PROMPT_KEY='financeOS_pwaPromptDismissed';
// ══════════════════════════════════════════════════════════════
// ONBOARDING - clean rewrite
// ══════════════════════════════════════════════════════════════
let obStep = 0;

function showOnboarding(){
  // Skip if already onboarded
  if(localStorage.getItem(ONBOARD_KEY)) return;
  // Skip if user already has data — don't interrupt returning users after a version push
  try {
    const existing = localStorage.getItem('financeOS_v4');
    if(existing){
      const parsed = JSON.parse(existing);
      const hasData = (parsed.bills&&parsed.bills.length) || (parsed.income&&parsed.income.length)
        || (parsed.accounts&&parsed.accounts.length) || (parsed.transactions&&parsed.transactions.length);
      if(hasData){ localStorage.setItem(ONBOARD_KEY,'1'); return; }
    }
  } catch(e){}
  obStep = 0;
  var ov = document.getElementById('onboarding-overlay');
  if(ov) ov.classList.remove('hidden');
  obRender();
}

function obSkipOnboarding(){
  localStorage.setItem(ONBOARD_KEY,'1');
  var ov = document.getElementById('onboarding-overlay');
  if(ov) ov.classList.add('hidden');
}



function obDots(current, total){
  var s = '';
  for(var i=0;i<total;i++){
    s += '<div class="ob-step-dot' + (i===current?' active':'') + '"></div>';
  }
  return '<div class="ob-steps">' + s + '</div>';
}

function obRender(){
  var card = document.getElementById('ob-card-inner');
  if(!card) return;
  var html = '';

  if(obStep===0){
    html =
      '<div class="ob-icon">&#128075;</div>' +
      '<div class="ob-title">Welcome to FinanceOS</div>' +
      '<div class="ob-desc">Your personal finance co-pilot. Everything stays private on your device &mdash; nothing is ever sent anywhere.</div>' +
      '<div class="ob-btns" style="flex-direction:column;gap:10px;margin-top:8px">' +
        '<button class="btn btn-primary" onclick="obStep=1;obRender()" style="padding:12px 28px;width:100%">&#128640; Get Started</button>' +
        '<button class="btn btn-secondary" onclick="obImportBackup()" style="padding:12px 28px;width:100%">&#128190; Load Backup</button>' +
        '<button class="btn btn-secondary" onclick="obDemo()" style="padding:12px 28px;width:100%">&#127917; Explore with Demo Data</button>' +
      '</div>';
  }


  else if(obStep===1){
    html = obDots(1,5) +
      '<div class="ob-icon">&#127974;</div>' +
      '<div class="ob-title">Step 1 of 3 &mdash; Your Main Account</div>' +
      '<div class="ob-desc">What bank account do you use most? Enter its current balance.</div>' +
      '<div class="ob-form">' +
        '<div class="ob-field"><label>Account Name</label>' +
          '<input class="ob-input" id="ob-ac-name" placeholder="e.g. Chase Checking" value="Checking Account"/></div>' +
        '<div class="ob-input-row">' +
          '<div class="ob-field"><label>Type</label>' +
            '<select class="ob-select" id="ob-ac-type">' +
              '<option value="checking">Checking</option>' +
              '<option value="savings">Savings</option>' +
              '<option value="cash">Cash</option>' +
            '</select></div>' +
          '<div class="ob-field"><label>Current Balance ($)</label>' +
            '<input class="ob-input" id="ob-ac-bal" type="number" inputmode="decimal" placeholder="0.00"/></div>' +
        '</div>' +
      '</div>' +
      '<div id="ob-err-1" style="color:var(--red);font-size:12px;margin-bottom:6px;display:none"></div>' +
      '<div class="ob-btns">' +
        '<button class="btn btn-primary" onclick="obSaveAccount()" style="padding:10px 28px">Save &amp; Continue</button>' +
      '</div>' +
      '<div class="ob-skip-label"><a href="#" onclick="event.preventDefault();obStep=2;obRender()" style="color:var(--muted);font-size:11px;text-decoration:underline">skip &mdash; I\'ll add this later</a></div>';
  }

  else if(obStep===2){
    html = obDots(2,5) +
      '<div class="ob-icon">&#128176;</div>' +
      '<div class="ob-title">Step 2 of 3 &mdash; Your Income</div>' +
      '<div class="ob-desc">Add your primary income source. Powers the Debt Planner and monthly projections.</div>' +
      '<div class="ob-form">' +
        '<div class="ob-field"><label>Income Source</label>' +
          '<input class="ob-input" id="ob-inc-source" placeholder="e.g. Salary, Freelance"/></div>' +
        '<div class="ob-input-row">' +
          '<div class="ob-field"><label>Amount ($)</label>' +
            '<input class="ob-input" id="ob-inc-amount" type="number" inputmode="decimal" placeholder="0.00"/></div>' +
          '<div class="ob-field"><label>Frequency</label>' +
            '<select class="ob-select" id="ob-inc-freq">' +
              '<option value="Monthly">Monthly</option>' +
              '<option value="Bi-weekly">Bi-weekly</option>' +
              '<option value="Weekly">Weekly</option>' +
              '<option value="Yearly">Yearly</option>' +
            '</select></div>' +
        '</div>' +
      '</div>' +
      '<div id="ob-err-2" style="color:var(--red);font-size:12px;margin-bottom:6px;display:none"></div>' +
      '<div class="ob-btns">' +
        '<button class="btn btn-primary" onclick="obSaveIncome()" style="padding:10px 28px">Save &amp; Continue</button>' +
      '</div>' +
      '<div class="ob-skip-label"><a href="#" onclick="event.preventDefault();obStep=3;obRender()" style="color:var(--muted);font-size:11px;text-decoration:underline">skip &mdash; I\'ll add this later</a></div>';
  }

  else if(obStep===3){
    html = obDots(3,5) +
      '<div class="ob-icon">&#128203;</div>' +
      '<div class="ob-title">Step 3 of 3 &mdash; Your Biggest Bill</div>' +
      '<div class="ob-desc">Add your largest recurring expense. Rent, mortgage, or a loan payment.</div>' +
      '<div class="ob-form">' +
        '<div class="ob-field"><label>Bill Name</label>' +
          '<input class="ob-input" id="ob-bill-name" placeholder="e.g. Rent, Mortgage, Car Loan"/></div>' +
        '<div class="ob-input-row">' +
          '<div class="ob-field"><label>Monthly Amount ($)</label>' +
            '<input class="ob-input" id="ob-bill-amt" type="number" inputmode="decimal" placeholder="0.00"/></div>' +
          '<div class="ob-field"><label>Due Day of Month</label>' +
            '<input class="ob-input" id="ob-bill-day" type="number" placeholder="1" min="1" max="31" value="1"/></div>' +
        '</div>' +
      '</div>' +
      '<div id="ob-err-3" style="color:var(--red);font-size:12px;margin-bottom:6px;display:none"></div>' +
      '<div class="ob-btns">' +
        '<button class="btn btn-primary" onclick="obSaveBill()" style="padding:10px 28px">Save &amp; Continue</button>' +
      '</div>' +
      '<div class="ob-skip-label"><a href="#" onclick="event.preventDefault();obStep=4;obRender()" style="color:var(--muted);font-size:11px;text-decoration:underline">skip &mdash; I\'ll add this later</a></div>';
  }

  else if(obStep===4){
    // Build summary
    // Use staged onboarding data only - not old saved data
    var totalBal = (window._obAccount) ? (window._obAccount.balance||0) : 0;
    var monthlyInc = 0;
    if(window._obIncome){
      var freq = window._obIncome.frequency;
      var amt  = window._obIncome.amount||0;
      monthlyInc = freq==='Bi-weekly'?amt*26/12:freq==='Weekly'?amt*52/12:freq==='Yearly'?amt/12:amt;
      monthlyInc = parseFloat(monthlyInc.toFixed(2));
    }
    var monthlyBills = (window._obBill) ? (window._obBill.amount||0) : 0;
    var leftover = monthlyInc - monthlyBills;
    var summaryRows = '';
    if(totalBal>0) summaryRows += '<div class="ob-insight-row"><span class="ob-insight-label">Account Balance</span><span class="ob-insight-val" class="txt-green">'+usd(totalBal)+'</span></div>';
    if(monthlyInc>0) summaryRows += '<div class="ob-insight-row"><span class="ob-insight-label">Monthly Income</span><span class="ob-insight-val" style="color:var(--teal)">'+usd(monthlyInc)+'</span></div>';
    if(monthlyBills>0) summaryRows += '<div class="ob-insight-row"><span class="ob-insight-label">Monthly Bills</span><span class="ob-insight-val" class="txt-red">'+usd(monthlyBills)+'</span></div>';
    if(monthlyInc>0&&monthlyBills>0) summaryRows += '<div class="ob-insight-row"><span class="ob-insight-label">Left Over</span><span class="ob-insight-val" style="color:'+(leftover>=0?'var(--green)':'var(--red)')+'">'+usd(leftover)+'</span></div>';
    var summaryHtml = summaryRows ? '<div class="ob-insight">'+summaryRows+'</div>' : '';

    html = obDots(4,5) +
      '<div class="ob-icon">&#127881;</div>' +
      '<div class="ob-title">You\'re all set!</div>' +
      '<div class="ob-desc">Here\'s your starting picture.</div>' +
      summaryHtml +
      '<div class="ob-btns">' +
        '<button class="btn btn-primary" onclick="obFinish()" style="padding:10px 28px">Open FinanceOS</button>' +
      '</div>';
  }

  card.innerHTML = html;
}

function obDemo(){
  obSkipOnboarding();
  loadDemoData(true);
}

function obSaveAccount(){
  var nameEl = document.getElementById('ob-ac-name');
  var typeEl = document.getElementById('ob-ac-type');
  var balEl  = document.getElementById('ob-ac-bal');
  var name   = (nameEl && nameEl.value) ? nameEl.value.trim() : '';
  var type   = (typeEl && typeEl.value) ? typeEl.value : 'checking';
  var balRaw = balEl ? balEl.value.trim() : '';
  var err    = document.getElementById('ob-err-1');
  if(!name){
    if(err){err.textContent='Please enter an account name.';err.style.display='block';}
    if(nameEl) nameEl.focus(); return;
  }
  if(balRaw===''){
    if(err){err.textContent='Please enter the current balance (use 0 if unsure).';err.style.display='block';}
    if(balEl) balEl.focus(); return;
  }
  window._obAccount = { name: name, type: type, balance: parseFloat(balRaw)||0 };
  obStep = 2; obRender();
}

function obSaveIncome(){
  var srcEl  = document.getElementById('ob-inc-source');
  var amtEl  = document.getElementById('ob-inc-amount');
  var freqEl = document.getElementById('ob-inc-freq');
  var source = (srcEl && srcEl.value) ? srcEl.value.trim() : '';
  var amount = (amtEl && amtEl.value) ? (parseFloat(amtEl.value)||0) : 0;
  var freq   = (freqEl && freqEl.value) ? freqEl.value : 'Monthly';
  var err    = document.getElementById('ob-err-2');
  if(!source){
    if(err){err.textContent='Please enter an income source name.';err.style.display='block';}
    if(srcEl) srcEl.focus(); return;
  }
  if(!amount||amount<=0){
    if(err){err.textContent='Please enter an amount greater than 0.';err.style.display='block';}
    if(amtEl) amtEl.focus(); return;
  }
  window._obIncome = { source: source, amount: amount, frequency: freq };
  obStep = 3; obRender();
}

function obSaveBill(){
  var nameEl = document.getElementById('ob-bill-name');
  var amtEl  = document.getElementById('ob-bill-amt');
  var dayEl  = document.getElementById('ob-bill-day');
  var name   = (nameEl && nameEl.value) ? nameEl.value.trim() : '';
  var amount = (amtEl && amtEl.value) ? (parseFloat(amtEl.value)||0) : 0;
  var day    = (dayEl && dayEl.value) ? (parseInt(dayEl.value)||1) : 1;
  var err    = document.getElementById('ob-err-3');
  if(!name){
    if(err){err.textContent='Please enter a bill name.';err.style.display='block';}
    if(nameEl) nameEl.focus(); return;
  }
  if(!amount||amount<=0){
    if(err){err.textContent='Please enter an amount greater than 0.';err.style.display='block';}
    if(amtEl) amtEl.focus(); return;
  }
  window._obBill = { name: name, amount: amount, day: day };
  obStep = 4; obRender();
}


function obFinish(){
  // Commit staged onboarding data
  if(window._obAccount){
    if(!data.accounts) data.accounts = [];
    var acId = Date.now();
    data.accounts.push({ id:acId, name:window._obAccount.name, type:window._obAccount.type,
      balance:window._obAccount.balance, notes:'', isDefault:true });
    window._obAccount = null;
  }
  if(window._obIncome){
    if(!data.income) data.income = [];
    var acId2 = (data.accounts && data.accounts[0]) ? data.accounts[0].id : 0;
    data.income.push({ id:Date.now(), source:window._obIncome.source,
      amount:window._obIncome.amount, frequency:window._obIncome.frequency,
      date:today(), accountId:acId2 });
    window._obIncome = null;
  }
  if(window._obBill){
    if(!data.bills) data.bills = [];
    var d2 = new Date(); d2.setDate(window._obBill.day);
    if(d2 < new Date()) d2.setMonth(d2.getMonth()+1);
    data.bills.push({ id:Date.now(), name:window._obBill.name,
      amount:window._obBill.amount, dueDate:d2.toISOString().split('T')[0],
      recurring:'Monthly', status:'Pending', btype:'bill',
      balance:0, apr:0, creditLimit:0, scheduledAmount:null, scheduledAccountId:null });
    window._obBill = null;
  }
  try{ saveData(); }catch(e){}
  obSkipOnboarding();
  renderAll();
  var firstNav = document.querySelector('[data-section=bills]');
  show('bills', firstNav);
}




// ── AUTO-PROCESS NOTIFICATION ────────────────────────────────
function autoProcessScheduledBillsWithNotify(){
  autoProcessScheduledBills();
  const processed=data.transactions.filter(tx=>{
    if(!tx.date) return false;
    return tx.date===today()&&(tx.description||'').includes('auto-processed');
  }).length;
  if(processed>0){
    localStorage.setItem('financeOS_autoProcessNotify', JSON.stringify({count:processed}));
  }
}

// ── UNDO DELETE ───────────────────────────────────────────────
let _undoTimer=null;
let _undoState=null;

function cleanupOrphanedRefs(key, id){
  if(key==='accounts'){
    data.income.forEach(i=>{ if(i.accountId===id) i.accountId=0; });
    data.expenses.forEach(e=>{ if(e.accountId===id) e.accountId=0; });
    data.transactions.forEach(tx=>{ if(tx.accountId===id) tx.accountId=0; });
    data.bills.forEach(b=>{ if(b.scheduledAccountId===id){ b.scheduledAccountId=null; b.scheduledAmount=null; if(b.status==='Scheduled') b.status='Pending'; } });
    data.expenses.forEach(e=>{ if(e.autoLogAccountId===id) e.autoLogAccountId=0; });
    data.bills.forEach(b=>{ if(b.autoLogAccountId===id) b.autoLogAccountId=0; });
  }
  if(key==='bills'){
    const bill=data.bills.find(b=>b.id===id);
    if(bill&&(bill.btype==='creditcard'||bill.btype==='promo')){
      data.transactions=data.transactions.filter(tx=>tx.cardId!==id);
    }
    data.transactions.forEach(tx=>{ if(tx.cardId===id) tx.cardId=0; });
  }
}

function deleteItem(key,id){
  const item=data[key].find(i=>i.id===id);
  if(!item) return;
  haptic('heavy');
  _undoState={key,id,item,index:data[key].findIndex(i=>i.id===id)};
  cleanupOrphanedRefs(key,id);
  // Reverse the monetary effect of a Bill/Debt Payment or Purchase transaction before
  // removing it, so deleting a mis-recorded item doesn't leave a balance wrong.
  if(key==='transactions'&&(item.type==='Bill Payment'||item.type==='Debt Payment')){
    if(item.accountId) adjustAccountBalance(item.accountId,item.amount);
    if(item.billId){
      const linkedBill=data.bills.find(bl=>bl.id===item.billId);
      if(linkedBill&&(linkedBill.btype==='creditcard'||linkedBill.btype==='loan'||linkedBill.btype==='promo')){
        linkedBill.balance=parseFloat(((linkedBill.balance||0)+item.amount).toFixed(2));
        linkedBill.status=linkedBill.balance>0.01?'Pending':'Paid';
      }
    }
  } else if(key==='transactions'&&item.type==='Purchase'){
    if(item.cardId){
      const card=data.bills.find(bl=>bl.id===item.cardId);
      if(card){
        card.balance=parseFloat(Math.max(0,(card.balance||0)-item.amount).toFixed(2));
        if(!item.promoType&&card.revolvingBalance!=null){
          card.revolvingBalance=parseFloat(Math.max(0,(card.revolvingBalance||0)-item.amount).toFixed(2));
        }
      }
    } else if(item.accountId){
      adjustAccountBalance(item.accountId,item.amount);
    }
  } else if(key==='transactions'&&item.type==='Reconciliation'){
    // Reconciliation amounts are signed (positive = was added, negative = was removed),
    // so reversing means subtracting that signed amount back out.
    if(item.accountId) adjustAccountBalance(item.accountId,-item.amount);
  }
  data[key]=data[key].filter(i=>i.id!==id);
  saveData();renderAll();
  showUndoPill(key);
}

function showUndoPill(key){
  const labels={income:'Income entry',expenses:'Expense',bills:'Bill',transactions:'Transaction',assets:'Asset',targets:'Target',accounts:'Account',cards:'Card'};
  // Remove any existing pill
  const existing=document.getElementById('undo-pill');
  if(existing) existing.remove();
  clearTimeout(_undoTimer);
  // Build pill from scratch each time — no CSS class toggling, no fixed+transform
  const pill=document.createElement('div');
  pill.id='undo-pill';
  const label=(labels[key]||'Item')+' deleted';
  pill.innerHTML=
    '<span style="flex:1;font-size:13px;font-weight:600;white-space:nowrap">'+label+'</span>'+
    '<button onclick="undoDelete()" style="background:var(--accent);color:#fff;border:none;border-radius:8px;'+
      'padding:5px 13px;font-size:12px;font-weight:700;cursor:pointer;font-family:var(--font-b);flex-shrink:0">Undo</button>'+
    '<div id="undo-pill-bar" style="position:absolute;bottom:0;left:0;height:3px;background:var(--accent);border-radius:0 0 10px 10px;width:100%;transition:none"></div>';
  Object.assign(pill.style,{
    position:'fixed',
    bottom:'84px',
    left:'50%',
    transform:'translateX(-50%)',
    background:'var(--surface)',
    border:'1px solid var(--border2)',
    borderRadius:'12px',
    padding:'10px 14px',
    display:'flex',
    alignItems:'center',
    gap:'12px',
    zIndex:'9999',
    boxShadow:'0 6px 28px rgba(0,0,0,.45)',
    minWidth:'220px',
    maxWidth:'calc(100vw - 32px)',
    opacity:'0',
    transition:'opacity .2s',
    pointerEvents:'auto',
  });
  document.body.appendChild(pill);
  // Fade in
  requestAnimationFrame(()=>{ pill.style.opacity='1'; });
  // Progress bar shrink
  const bar=document.getElementById('undo-pill-bar');
  if(bar){
    setTimeout(()=>{
      bar.style.transition='width 7.5s linear';
      bar.style.width='0%';
    },50);
  }
  // Auto-dismiss after 8 s
  _undoTimer=setTimeout(()=>dismissUndoPill(),8000);
}

function dismissUndoPill(){
  clearTimeout(_undoTimer);
  _undoState=null;
  const pill=document.getElementById('undo-pill');
  if(!pill) return;
  pill.style.opacity='0';
  setTimeout(()=>{ const p=document.getElementById('undo-pill'); if(p) p.remove(); },220);
}

function undoDelete(){
  if(!_undoState) return;
  const{key,item,index}=_undoState;
  data[key].splice(index,0,item);
  // Re-apply the monetary effect that was reversed on delete
  if(key==='transactions'&&(item.type==='Bill Payment'||item.type==='Debt Payment')){
    if(item.accountId) adjustAccountBalance(item.accountId,-item.amount);
    if(item.billId){
      const linkedBill=data.bills.find(bl=>bl.id===item.billId);
      if(linkedBill&&(linkedBill.btype==='creditcard'||linkedBill.btype==='loan'||linkedBill.btype==='promo')){
        linkedBill.balance=parseFloat(Math.max(0,(linkedBill.balance||0)-item.amount).toFixed(2));
        linkedBill.status=linkedBill.balance>0.01?'Pending':'Paid';
      }
    }
  } else if(key==='transactions'&&item.type==='Purchase'){
    if(item.cardId){
      const card=data.bills.find(bl=>bl.id===item.cardId);
      if(card){
        card.balance=parseFloat(((card.balance||0)+item.amount).toFixed(2));
        if(!item.promoType&&card.revolvingBalance!=null){
          card.revolvingBalance=parseFloat(((card.revolvingBalance||0)+item.amount).toFixed(2));
        }
      }
    } else if(item.accountId){
      adjustAccountBalance(item.accountId,-item.amount);
    }
  } else if(key==='transactions'&&item.type==='Reconciliation'){
    if(item.accountId) adjustAccountBalance(item.accountId,item.amount);
  }
  saveData();renderAll();
  _undoState=null;
  dismissUndoPill();
  showToast('Restored!');
}

// ── BILL PAID ANIMATION ───────────────────────────────────────
// ── INCOME PROJECTION ─────────────────────────────────────────
let projWindow=3;

function setProjWindow(w, btn){
  projWindow=w;
  document.querySelectorAll('.proj-btn').forEach(b=>b.classList.remove('active'));
  if(btn) btn.classList.add('active');
  renderProjection();
}

function renderProjection(){
  const el=$('proj-content');
  if(!el) return;
  const now=new Date();
  let months=[];
  if(projWindow==='year'){
    const remaining=12-now.getMonth();
    for(let i=1;i<=remaining;i++){
      const d=new Date(now.getFullYear(),now.getMonth()+i,1);
      months.push(d);
    }
  } else {
    for(let i=1;i<=projWindow;i++){
      const d=new Date(now.getFullYear(),now.getMonth()+i,1);
      months.push(d);
    }
  }

  const recurring=data.income.filter(i=>i.frequency!=='One-time');
  if(!recurring.length){
    el.innerHTML='<div style="font-size:12px;color:var(--muted);padding:8px 0">Add recurring income in Cash Flow to see projections.</div>';
    return;
  }

  // Per-month totals using actual paycheck dates
  const monthlyTotals = months.map(d=>{
    const yr = d.getFullYear(), mo = d.getMonth();
    return{
      date: d,
      total: parseFloat(recurring.reduce((s,i)=>s+getEffectiveIncome(i,yr,mo),0).toFixed(2)),
      label: d.toLocaleString('default',{month:'short',year:'2-digit'})
    };
  });

  const grandTotal = parseFloat(monthlyTotals.reduce((s,m)=>s+m.total,0).toFixed(2));
  const avgMonthly = parseFloat((grandTotal/months.length).toFixed(2));
  const maxMonth   = monthlyTotals.reduce((a,b)=>b.total>a.total?b:a);
  const hasSpike   = monthlyTotals.some(m=>m.total > avgMonthly*1.2);

  const endLabel = projWindow==='year'?'end of '+now.getFullYear():(projWindow+' months');

  const monthRows = hasSpike ? monthlyTotals.map(m=>{
    const isSpike = m.total > avgMonthly*1.2;
    return`<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid var(--border)">
      <span class="txt-muted-xs">${m.label}</span>
      <span style="font-size:13px;font-weight:700;color:${isSpike?'var(--yellow)':'var(--green)'}">
        ${usd(m.total)}${isSpike?' <span style="font-size:9px;font-weight:700;background:rgba(245,158,11,.15);color:var(--yellow);border-radius:4px;padding:1px 4px">3 checks</span>':''}
      </span>
    </div>`;
  }).join('') : '';

  el.innerHTML=`
    <div style="background:rgba(34,197,94,.07);border-radius:8px;padding:10px 12px;margin-bottom:${hasSpike?'10px':'0'}">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
        <span class="txt-muted-sm">Expected by ${endLabel}</span>
        <span style="font-size:18px;font-weight:700;color:var(--green)">${usd(grandTotal)}</span>
      </div>
      <div class="txt-muted-sm">${usd(avgMonthly)} avg/month &times; ${months.length} months</div>
      ${hasSpike?`<div style="font-size:11px;color:var(--yellow);margin-top:4px">&#127881; Includes ${monthlyTotals.filter(m=>m.total>avgMonthly*1.2).length} 3-paycheck month${monthlyTotals.filter(m=>m.total>avgMonthly*1.2).length>1?'s':''}</div>`:''}
    </div>
    ${hasSpike?`<div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px">Monthly Breakdown</div>${monthRows}`:''}`;
}



// ── CATEGORY ICONS ────────────────────────────────────────────
const CAT_ICONS={
  'Food':'🍕','Groceries':'🛒','Transport':'🚗','Gas':'⛽',
  'Entertainment':'🎬','Shopping':'🛍️','Healthcare':'🏥',
  'Housing':'🏠','Rent':'🏠','Utilities':'💡','Electric':'💡',
  'Subscriptions':'📱','Education':'📚','Travel':'✈️',
  'Savings':'💰','Investment':'📈','Dining':'🍽️',
  'Gym':'💪','Insurance':'🛡️','Personal':'👤',
  'Clothing':'👕','Electronics':'💻','Other':'📦',
};
function catIcon(cat){
  if(!cat) return '';
  const icon=CAT_ICONS[cat];
  return icon?icon+' ':'';
}

// Haptic feedback removed

// ── RECURRING BILL RESET ──────────────────────────────────────
function autoResetRecurringBills(){
  const currentMonth=today().slice(0,7);
  const lastReset=localStorage.getItem(BILL_RESET_KEY);
  if(lastReset===currentMonth) return;
  let changed=0;
  const resetNames=[];

  data.bills.forEach(b=>{
    if(b.recurring==='No') return; // true one-time bills: never auto-reset
    if(b.status==='Paid'){
      b.status = b.autoLog ? 'Scheduled' : 'Pending';
      if(daysUntil(b.dueDate) <= 0) b.dueDate = advanceDueDate(b.dueDate, b.recurring);
      b.scheduledAmount=null;
      b.scheduledAccountId=null;
      changed++;
      resetNames.push(b.name);
    } else if(b.status==='Scheduled'){
      // A payment scheduled ahead of time for a due date that hasn't arrived
      // yet (e.g. scheduled in August for a Sept 4 payment) is still valid —
      // don't wipe it just because the calendar rolled to a new month. Only
      // reset it once the due date it was actually scheduled for has passed.
      if(daysUntil(b.paymentDueDate||b.dueDate) <= 0){
        b.status = b.autoLog ? 'Scheduled' : 'Pending';
        b.dueDate = advanceDueDate(b.dueDate, b.recurring);
        b.scheduledAmount=null;
        b.scheduledAccountId=null;
        delete b.paymentDueDate;
        changed++;
        resetNames.push(b.name);
      }
    } else if(b.status==='Pending'&&b._userCancelled){
      // A cancellation only applies to the cycle it was made in — the new month
      // should resume normal auto-scheduling.
      b.status='Scheduled';
      delete b._userCancelled;
      if(daysUntil(b.dueDate) <= 0) b.dueDate = advanceDueDate(b.dueDate, b.recurring);
      changed++;
    }
    // Purge expired skip entries so they don't accumulate
    if(b.skipMonths&&b.skipMonths.length){
      b.skipMonths=b.skipMonths.filter(m=>m>=currentMonth);
    }
  });
  localStorage.setItem(BILL_RESET_KEY, currentMonth);
  if(changed>0){
    saveData();
    // Store reset notification for the notification center
    localStorage.setItem('financeOS_billResetNotify', JSON.stringify({
      month: currentMonth, count: changed, names: resetNames.slice(0,3)
    }));
  }
}

// ── PWA INSTALL PROMPT ────────────────────────────────────────
let _pwaPrompt=null;

function initPWA(){
  // Register service worker for offline support
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('/sw.js').catch(err=>console.warn('[PWA] SW registration failed:',err));
  }
  if(localStorage.getItem(PWA_PROMPT_KEY)) return;
  const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
  const isInStandalone=window.navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;
  if(isInStandalone) return; // Already installed

  if(isIOS){
    // iOS: show manual tip after 10 seconds
    setTimeout(()=>{
      if(localStorage.getItem(PWA_PROMPT_KEY)) return;
      const banner=$('pwa-banner');
      const sub=$('pwa-sub');
      const btn=$('pwa-install-btn');
      if(banner&&sub&&btn){
        sub.textContent='Tap '+String.fromCharCode(0x2B06)+' Share then "Add to Home Screen"';
        btn.style.display='none';
        banner.style.display='flex';
      }
    },10000);
  } else {
    // Android/Chrome: capture install event
    window.addEventListener('beforeinstallprompt',e=>{
      e.preventDefault();
      _pwaPrompt=e;
      setTimeout(()=>{
        if(localStorage.getItem(PWA_PROMPT_KEY)) return;
        const banner=$('pwa-banner');
        if(banner) banner.style.display='flex';
      },5000);
    });
  }
  // Hide if already installed
  window.addEventListener('appinstalled',()=>{ pwaDismiss(); });
}

function pwaInstall(){
  if(_pwaPrompt){
    _pwaPrompt.prompt();
    _pwaPrompt.userChoice.then(r=>{ if(r.outcome==='accepted') pwaDismiss(); });
  }
}

function pwaDismiss(){
  localStorage.setItem(PWA_PROMPT_KEY,'1');
  const banner=$('pwa-banner');
  if(banner) banner.style.display='none';
}


// ── SPENDING VELOCITY ─────────────────────────────────────────
function getVelocityInfo(){
  const now=new Date();
  const daysInMonth=new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
  const daysPassed=now.getDate();
  const monthPct=Math.round(daysPassed/daysInMonth*100);
  return { monthPct, daysPassed, daysInMonth };
}

function velocityHtml(spentPct, monthPct){
  const diff=spentPct-monthPct;
  let color, dotColor, msg;
  if(diff>20){
    color='var(--red)'; dotColor='var(--red)';
    msg=`${spentPct}% spent, ${monthPct}% through month - ahead of pace`;
  } else if(diff>0){
    color='var(--yellow)'; dotColor='var(--yellow)';
    msg=`${spentPct}% spent, ${monthPct}% through month - slightly ahead`;
  } else {
    color='var(--green)'; dotColor='var(--green)';
    msg=`${spentPct}% spent, ${monthPct}% through month - on track`;
  }
  return `<div class="velocity-row">
    <span class="vel-dot" style="background:${dotColor}"></span>
    <span style="color:${color}">${msg}</span>
  </div>`;
}



// ── DEBT-FREE DATE COUNTDOWN ──────────────────────────────────
function renderDebtCountdown(){
  const wrap=$('debt-countdown-wrap');
  if(!wrap) return;
  const debts=data.bills.filter(b=>(b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo')&&b.balance>0&&(b.apr>=0)&&!b.isSpendingCard);
  if(!debts.length){ wrap.innerHTML=''; return; }

  const extra=Math.max(0,(data.income.reduce((s,i)=>s+getEffectiveIncome(i,new Date().getFullYear(),new Date().getMonth()),0))
    -(data.expenses.reduce((s,e)=>s+e.amount,0))
    -(data.bills.filter(b=>b.btype==='bill').reduce((s,b)=>s+b.amount,0))
    -getSpendingCardPayments()
    -(debts.reduce((s,b)=>s+Math.max(b.scheduledAmount||0,b.amount||0),0)));
  const plan=calcDebtPlan(debts.map(b=>({...b,balance:b.balance,amount:b.amount,apr:b.apr})), Math.max(0,extra));
  if(!plan||!plan.months){ wrap.innerHTML=''; return; }

  // Find actual payoff month for each debt from sched data (plan order)
  const payoffs=plan.items.map(d=>{
    const idx=d.sched.findIndex(s=>s.balance<0.01);
    const payoffMonth=idx>=0?idx+1:d.sched.length;
    const date=new Date();
    date.setMonth(date.getMonth()+payoffMonth);
    return{name:d.name, payoffMonth, date};
  }).sort((a,b)=>a.payoffMonth-b.payoffMonth);

  if(!payoffs.length){ wrap.innerHTML=''; return; }

  const methodLabel=DEBT_METHOD_LABELS[debtMethod]||'Avalanche';
  const methodColor=debtMethod==='avalanche'?'var(--red)':(debtMethod==='deadline'?'var(--accent2)':'var(--green)');

  // Show next 2 payoffs
  const nextTwo=payoffs.slice(0,2).map((p,i)=>`
    <div style="display:flex;justify-content:space-between;align-items:center;${i>0?'margin-top:6px;padding-top:6px;border-top:1px solid var(--border)':''}">
      <div>
        <div style="font-size:12px;font-weight:700;color:var(--text)">${i===0?'Next:':'Then:'} <strong>${p.name}</strong></div>
        <div class="txt-muted-sm">${p.date.toLocaleString('default',{month:'long',year:'numeric'})}</div>
      </div>
      <div style="font-size:14px;font-weight:700;color:var(--accent)">${p.payoffMonth}mo</div>
    </div>`).join('');

  wrap.innerHTML=`
    <div class="debt-countdown">
      <div class="dc-icon">🎯</div>
      <div class="dc-body">
        <div class="dc-label">Next Payoff - <span style="color:${methodColor}">${methodLabel}</span></div>
        ${nextTwo}
      </div>
    </div>`;
}


// ── SMART BILL REMINDER ───────────────────────────────────────
// ── EXPORT TO EXCEL / NUMBERS ─────────────────────────────────
function exportToExcel(){
  if(typeof XLSX==='undefined'){
    showToast('Loading Excel library…');
    const s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js';
    s.onload=()=>exportToExcel();
    s.onerror=()=>showToast('Could not load Excel library. Check your connection.','error');
    document.head.appendChild(s);
    return;
  }

  const now  = new Date();
  const fmtD = d => d ? new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) : '';
  const fmtN = n => typeof n==='number' ? parseFloat(n.toFixed(2)) : 0;

  // ── STYLE CONSTANTS ──────────────────────────────────────────
  const H  = { font:{name:'Arial',sz:10,bold:true,color:{rgb:'FFFFFF'}},
                fill:{patternType:'solid',fgColor:{rgb:'6C63FF'}},
                border:{top:{style:'thin',color:{rgb:'6C63FF'}},bottom:{style:'thin',color:{rgb:'6C63FF'}},left:{style:'thin',color:{rgb:'6C63FF'}},right:{style:'thin',color:{rgb:'6C63FF'}}},
                alignment:{horizontal:'left',vertical:'center'} };
  const D  = { font:{name:'Arial',sz:10},
                border:{top:{style:'thin',color:{rgb:'EEEEEE'}},bottom:{style:'thin',color:{rgb:'EEEEEE'}},left:{style:'thin',color:{rgb:'EEEEEE'}},right:{style:'thin',color:{rgb:'EEEEEE'}}},
                alignment:{horizontal:'left',vertical:'center'} };
  const DA = { ...D, fill:{patternType:'solid',fgColor:{rgb:'F0EFFF'}} };
  const DR = { ...D,  alignment:{horizontal:'right',vertical:'center'}, numFmt:'"$"#,##0.00' };
  const DRA= { ...DA, alignment:{horizontal:'right',vertical:'center'}, numFmt:'"$"#,##0.00' };
  const HR = { ...H,  alignment:{horizontal:'right',vertical:'center'} };
  const SEC= { font:{name:'Arial',sz:10,bold:true,color:{rgb:'6C63FF'}},
                fill:{patternType:'solid',fgColor:{rgb:'F0EFFF'}},
                alignment:{horizontal:'left',vertical:'center'} };
  const TOT= { font:{name:'Arial',sz:11,bold:true,color:{rgb:'22C55E'}},
                fill:{patternType:'solid',fgColor:{rgb:'F0EFFF'}},
                alignment:{horizontal:'right',vertical:'center'},
                numFmt:'"$"#,##0.00' };

  // ── CELL BUILDER ─────────────────────────────────────────────
  function c(v, s){ return {v, s, t: typeof v==='number'?'n': v instanceof Date?'d':'s'}; }

  // ── SHEET BUILDER ────────────────────────────────────────────
  function makeSheet(headers, rows, numColIdxs=[]){
    // headers: array of strings
    // rows: array of arrays (values)
    // numColIdxs: 0-based column indices that are currency
    const aoa = [];
    aoa.push(headers.map((h,i)=> c(h, numColIdxs.includes(i)?HR:H)));
    rows.forEach((row,ri)=>{
      const isAlt = ri%2===1;
      aoa.push(row.map((v,ci)=>{
        const isNum = numColIdxs.includes(ci) && typeof v==='number';
        if(isNum) return c(v, isAlt?DRA:DR);
        return c(v==null?'':v, isAlt?DA:D);
      }));
    });
    // Totals row
    if(numColIdxs.length){
      const totals = headers.map((_,ci)=>{
        if(numColIdxs.includes(ci)){
          const sum = rows.reduce((s,r)=>s+(typeof r[ci]==='number'?r[ci]:0),0);
          return c(fmtN(sum), TOT);
        }
        return c(ci===0?'TOTAL':'', {font:{name:'Arial',sz:10,bold:true},fill:{patternType:'solid',fgColor:{rgb:'F0EFFF'}}});
      });
      aoa.push(totals);
    }
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!rows'] = [{hpt:20},...rows.map(()=>({hpt:16}))];
    ws['!freeze'] = {xSplit:0, ySplit:1};
    ws['!cols']  = headers.map((_,i)=>({wch: Math.max(headers[i].length+4,14)}));
    return ws;
  }

  const wb = XLSX.utils.book_new();

  // ── CALCULATED TOTALS ────────────────────────────────────────
  const totalIncome   = data.income.reduce((s,i)=>s+getEffectiveIncome(i,new Date().getFullYear(),new Date().getMonth()),0);
  const totalExpenses = data.expenses.reduce((s,e)=>s+e.amount,0);
  const totalBills    = data.bills.filter(b=>!(isZeroBalanceCard(b))).reduce((s,b)=>s+(b.scheduledAmount||b.amount||0),0);
  const totalDebt     = data.bills.filter(b=>b.btype==='creditcard'||b.btype==='loan').reduce((s,b)=>s+(b.balance||0),0);
  const totalAssets   = (data.assets||[]).reduce((s,a)=>s+a.value,0);
  const totalAccounts = (data.accounts||[]).reduce((s,a)=>s+a.balance,0);
  const netWorth      = totalAssets+totalAccounts-totalDebt;

  // ── SHEET 1: SUMMARY ─────────────────────────────────────────
  const summaryAOA = [
    [c('FinanceOS Export',{font:{name:'Arial',sz:14,bold:true,color:{rgb:'6C63FF'}}}), c(''),c('')],
    [c('Generated',{font:{name:'Arial',sz:10,bold:true}}), c(now.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}),D), c('')],
    [c(''),c(''),c('')],
    [c('INCOME & SPENDING',SEC),c('',SEC),c('',SEC)],
    [c('Total Income',D),              c(fmtN(totalIncome),DR),      c('')],
    [c('Total Expenses',DA),           c(fmtN(totalExpenses),DRA),   c('')],
    [c('Total Bills',D),               c(fmtN(totalBills),DR),       c('')],
    [c('Net Cash Flow',DA),            c(fmtN(totalIncome-totalExpenses-totalBills),DRA), c('')],
    [c(''),c(''),c('')],
    [c('NET WORTH',SEC),c('',SEC),c('',SEC)],
    [c('Account Balances',D),          c(fmtN(totalAccounts),DR),    c('')],
    [c('Total Assets',DA),             c(fmtN(totalAssets+totalAccounts),DRA), c('')],
    [c('Total Debt',D),                c(fmtN(totalDebt),DR),        c('')],
    [c('Net Worth',{font:{name:'Arial',sz:10,bold:true}}), c(fmtN(netWorth),TOT), c('')],
    [c(''),c(''),c('')],
    [c('DEBT BREAKDOWN',SEC),c('Amount Remaining',{...H,alignment:{horizontal:'right'}}),c('APR',H)],
    ...data.bills.filter(b=>b.btype==='creditcard'||b.btype==='loan').map((b,i)=>[
      c(b.name, i%2?DA:D),
      c(fmtN(b.balance), i%2?DRA:DR),
      c((b.apr||0).toFixed(2)+'%', i%2?DA:D),
    ]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryAOA);
  wsSummary['!cols'] = [{wch:30},{wch:22},{wch:12}];
  wsSummary['!rows'] = summaryAOA.map((_,i)=>({hpt:i===0?26:i===1?15:14}));
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // ── SHEET 2: INCOME ──────────────────────────────────────────
  const wsIncome = makeSheet(
    ['Source','Amount ($)','Frequency','Date','Actual Override ($)','Account'],
    data.income.map(i=>[
      i.source, fmtN(i.amount), i.frequency, fmtD(i.date),
      i.actualAmount?fmtN(i.actualAmount):null,
      (data.accounts||[]).find(a=>a.id===i.accountId)?.name||'',
    ]),
    [1,4]
  );
  wsIncome['!cols']=[{wch:28},{wch:14},{wch:14},{wch:16},{wch:20},{wch:20}];
  XLSX.utils.book_append_sheet(wb, wsIncome, 'Income');

  // ── SHEET 3: EXPENSES ────────────────────────────────────────
  const wsExp = makeSheet(
    ['Category','Description','Amount ($)','Frequency','Date','Account'],
    data.expenses.map(e=>[
      e.category, e.description||'', fmtN(e.amount),
      e.frequency||'', fmtD(e.date),
      (data.accounts||[]).find(a=>a.id===e.accountId)?.name||'',
    ]),
    [2]
  );
  wsExp['!cols']=[{wch:18},{wch:28},{wch:14},{wch:14},{wch:16},{wch:20}];
  XLSX.utils.book_append_sheet(wb, wsExp, 'Expenses');

  // ── SHEET 4: BILLS ───────────────────────────────────────────
  const wsBills = makeSheet(
    ['Name','Type','Min Payment ($)','Due Date','Recurring','Status','Balance ($)','APR (%)','Credit Limit ($)'],
    data.bills.map(b=>[
      b.name,
      b.btype==='creditcard'?'Credit Card':b.btype==='loan'?'Loan':'Bill',
      fmtN(b.amount), fmtD(b.dueDate), b.recurring||'', b.status||'',
      b.balance?fmtN(b.balance):null,
      b.apr?fmtN(b.apr):null,
      b.creditLimit?fmtN(b.creditLimit):null,
    ]),
    [2,6,7,8]
  );
  wsBills['!cols']=[{wch:24},{wch:14},{wch:16},{wch:14},{wch:12},{wch:12},{wch:14},{wch:10},{wch:16}];
  XLSX.utils.book_append_sheet(wb, wsBills, 'Bills');

  // ── SHEET 5: TRANSACTIONS ────────────────────────────────────
  const sorted=[...data.transactions].sort((a,b)=>b.date.localeCompare(a.date));
  const wsTxn = makeSheet(
    ['Date','Description','Type','Amount ($)','Category','Account','Card'],
    sorted.map(tx=>[
      fmtD(tx.date), tx.description, tx.type, fmtN(tx.amount),
      tx.category||'',
      tx.methodLabel||(data.accounts||[]).find(a=>a.id===tx.accountId)?.name||'',
      data.bills.find(b=>b.id===tx.cardId)?.name||'',
    ]),
    [3]
  );
  wsTxn['!cols']=[{wch:16},{wch:32},{wch:16},{wch:14},{wch:16},{wch:22},{wch:22}];
  XLSX.utils.book_append_sheet(wb, wsTxn, 'Transactions');

  // ── SHEET 6: NET WORTH ───────────────────────────────────────
  const accs   = (data.accounts||[]).map((a,i)=>[
    c(a.name,i%2?DA:D), c(a.type.charAt(0).toUpperCase()+a.type.slice(1),i%2?DA:D),
    c(fmtN(a.balance),i%2?DRA:DR), c(a.notes||'',i%2?DA:D)
  ]);
  const assets = (data.assets||[]).map((a,i)=>[
    c(a.name,i%2?DA:D), c(a.category.charAt(0).toUpperCase()+a.category.slice(1),i%2?DA:D),
    c(fmtN(a.value),i%2?DRA:DR), c(a.notes||'',i%2?DA:D)
  ]);
  const wsNW = XLSX.utils.aoa_to_sheet([
    [c('ACCOUNTS',SEC),c('',SEC),c('',SEC),c('',SEC)],
    [c('Name',H),c('Type',H),c('Balance ($)',HR),c('Notes',H)],
    ...accs,
    [c(''),c(''),c(''),c('')],
    [c('ASSETS',SEC),c('',SEC),c('',SEC),c('',SEC)],
    [c('Name',H),c('Category',H),c('Value ($)',HR),c('Notes',H)],
    ...assets,
    [c(''),c(''),c(''),c('')],
    [c('NET WORTH',{font:{name:'Arial',sz:11,bold:true}}),c(''),c(fmtN(netWorth),TOT),c('')],
  ]);
  wsNW['!cols']=[{wch:28},{wch:16},{wch:16},{wch:28}];
  XLSX.utils.book_append_sheet(wb, wsNW, 'Net Worth');

  // ── DOWNLOAD ─────────────────────────────────────────────────
  const filename=`FinanceOS-${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}.xlsx`;
  const wbout=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  const blob=new Blob([wbout],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const isIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent);
  if(isIOS && navigator.share && navigator.canShare){
    const file=new File([blob],filename,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    if(navigator.canShare({files:[file]})){
      // No title param — avoids the duplicate .txt bug on iOS
      navigator.share({files:[file]})
        .then(()=>{ markBackupDone(); })
        .catch(err=>{ if(err.name!=='AbortError') showAlert({icon:'❌',title:'Export failed',msg:err.message}); });
      return;
    }
  }
  // Desktop / fallback
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url; a.download=filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url),10000);
  showToast('Excel file downloaded!');
  markBackupDone();
}



// ── PROMO / 0% OFFER SYSTEM ───────────────────────────────────

let promoScenario = 'promo';

function setPromoScenario(s, btn){
  promoScenario = s;
  document.querySelectorAll('.promo-tab').forEach(b => b.classList.remove('active'));
  if(btn) btn.classList.add('active');
  // Reveal inputs on first tab click
  const inputs = $('promo-sim-inputs');
  if(inputs) inputs.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px';
  const actions = $('promo-sim-actions');
  if(actions) actions.style.display = 'block';
  // Clear previous result when switching tabs
  const res = $('promo-result'); if(res) res.innerHTML='';
  // Show/hide current APR field (transfer only)
  const wrap = $('promo-current-apr-wrap');
  if(wrap) wrap.style.display = s==='transfer' ? 'block' : 'none';
  const amtLabel = $('promo-amount-label');
  if(amtLabel) amtLabel.textContent = s==='transfer' ? 'Transfer Amount ($)' : 'Amount ($)';
  calcPromo();
}

function calcPromo(){
  const amount      = parseFloat($('promo-amount').value) || 0;
  const months      = parseInt($('promo-months').value)   || 0;
  const feeVal      = parseFloat($('promo-fee').value)    || 0;
  const feeType     = $('promo-fee-type').value;
  const regularApr  = parseFloat($('promo-regular-apr').value) || 0;
  const currentApr  = parseFloat($('promo-current-apr').value) || 0;
  const el          = $('promo-result');
  if(!el) return;

  if(!amount || !months){ el.innerHTML = ''; return; }

  // Fee calculation
  const feeCost = feeType==='percent' ? amount*(feeVal/100)
                : feeType==='fixed'   ? feeVal
                : 0;
  const totalOwed  = amount + feeCost;
  const monthlyNeeded = months > 0 ? totalOwed / months : totalOwed;

  // What if NOT paid off in time: interest on remaining at regularApr
  // Assume user pays monthlyNeeded - if they stop at month 0 (pays nothing)
  // Cost of carrying at regularApr for same period
  const regularRate = regularApr / 100 / 12;
  const interestIfKept = regularRate > 0
    ? amount * regularRate * (Math.pow(1+regularRate,months)-1) / (Math.pow(1+regularRate,months)) * months
    : 0;

  // For transfer: interest saved vs keeping debt at current APR
  let interestSaved = 0;
  if(promoScenario === 'transfer' && currentApr > 0){
    const curRate = currentApr / 100 / 12;
    const interestAtCurrentApr = curRate > 0
      ? amount * curRate * months
      : 0;
    interestSaved = Math.max(0, interestAtCurrentApr - feeCost);
  }

  // Verdict
  let verdict, verdictClass;
  if(promoScenario === 'transfer'){
    if(interestSaved > feeCost * 2){
      verdict = `Strong move - you save approximately ${usd(interestSaved)} in interest vs the ${usd(feeCost)} fee. Do it.`;
      verdictClass = 'go';
    } else if(interestSaved > 0){
      verdict = `Marginal - interest savings (${usd(interestSaved)}) barely exceed the fee (${usd(feeCost)}). Only worth it if you can pay it off.`;
      verdictClass = 'caution';
    } else {
      verdict = `Not recommended - the fee (${usd(feeCost)}) exceeds any interest savings at your current APR.`;
      verdictClass = 'nogo';
    }
  } else if(promoScenario === 'promo'){
    verdict = feeCost === 0
      ? `Free money if you pay ${usd(monthlyNeeded)}/mo and clear it by the end of the promo. Watch the expiry date!`
      : `Worth it if you pay ${usd(monthlyNeeded)}/mo to clear it in time. Fee is only ${usd(feeCost)}.`;
    verdictClass = feeCost < amount * 0.03 ? 'go' : 'caution';
  } else {
    verdict = feeCost === 0
      ? `Free - just pay ${usd(monthlyNeeded)}/mo to clear it in ${months} months.`
      : feeCost < amount * 0.05
      ? `Low cost - ${usd(feeCost)} fee to spread ${usd(amount)} over ${months} months. Pay ${usd(monthlyNeeded)}/mo.`
      : `High fee - ${usd(feeCost)} (${feeType==='percent'?feeVal+'%':'fixed'}) on ${usd(amount)}. Make sure you can pay ${usd(monthlyNeeded)}/mo.`;
    verdictClass = feeCost < amount*0.03 ? 'go' : feeCost < amount*0.06 ? 'caution' : 'nogo';
  }

  const items = [
    {label:'Fee Cost', val:usd(feeCost), color: feeCost===0?'var(--green)':feeCost<amount*0.05?'var(--yellow)':'var(--red)'},
    {label:'Total to Pay Back', val:usd(totalOwed), color:'var(--text)'},
    {label:'Monthly Needed', val:usd(monthlyNeeded)+'/mo', color:'var(--accent)'},
    {label: promoScenario==='transfer'?'Interest Saved':'Interest If Late', 
     val: promoScenario==='transfer'?usd(interestSaved):usd(interestIfKept),
     color: promoScenario==='transfer'?'var(--green)':'var(--red)'},
  ];

  el.innerHTML = `
    <div class="promo-result">
      <div class="promo-result-grid">
        ${items.map(i=>`
          <div class="promo-result-item">
            <div class="promo-result-label">${i.label}</div>
            <div class="promo-result-val" style="color:${i.color}">${i.val}</div>
          </div>`).join('')}
      </div>
      <div class="promo-verdict ${verdictClass}">${verdict}</div>
    </div>`;
}

function trackPromo(){
  const amount  = parseFloat($('promo-amount').value) || 0;
  const months  = parseInt($('promo-months').value) || 0;
  const feeVal  = parseFloat($('promo-fee').value) || 0;
  const feeType = $('promo-fee-type').value;
  const rapr    = parseFloat($('promo-regular-apr').value) || 0;
  if(!amount || !months){ showToast('Enter amount and months first','error'); return; }

  const feeCost       = feeType==='percent'?amount*(feeVal/100):feeType==='fixed'?feeVal:0;
  const totalOwed     = parseFloat((amount+feeCost).toFixed(2));
  const monthlyNeeded = parseFloat((totalOwed/months).toFixed(2));
  const endDate       = new Date(); endDate.setMonth(endDate.getMonth()+months);
  const endDateStr    = endDate.toISOString().split('T')[0];

  // Set modal title
  const titles = {promo:'🎁 Track Promo APR', transfer:'🔄 Track Balance Transfer'};
  const titleEl = $('promo-modal-title');
  if(titleEl) titleEl.textContent = titles[promoScenario]||'Track Promo';
  $('promo-modal-scenario').value = promoScenario;

  // Show/hide scenario sections
  $('promo-apr-fields').style.display      = promoScenario==='promo'    ?'block':'none';
  $('promo-transfer-fields').style.display = promoScenario==='transfer' ?'block':'none';

  const creditCards = data.bills.filter(b=>b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo');
  const accounts    = data.accounts||[];

  if(promoScenario==='promo'){
    // Card selector
    const cardSel = $('promo-apr-card');
    if(cardSel) cardSel.innerHTML =
      '<option value="">-- Select card --</option>'
      +'<option value="new">+ Create New Card</option>'
      + creditCards.map(b=>`<option value="${b.id}">${b.name} (${usd(b.balance)} @ ${b.apr}% APR)</option>`).join('');
    if($('promo-apr-new-fields')) $('promo-apr-new-fields').style.display='none';
    // Deposit account selector
    const destSel = $('promo-apr-dest');
    if(destSel) destSel.innerHTML =
      '<option value="">-- Select account --</option>'
      + accounts.map(a=>`<option value="${a.id}">${acTypeIcon[a.type]||''} ${a.name} (${usd(a.balance)})</option>`).join('');
    const defId = getDefaultAccountId();
    if(destSel && defId) destSel.value = defId;
    if($('promo-apr-draw-check')) $('promo-apr-draw-check').checked = false;
    if($('promo-apr-draw-dest-wrap')) $('promo-apr-draw-dest-wrap').style.display='none';
    const balLabel = $('promo-bal-label');
    if(balLabel) balLabel.textContent = 'Balance / Draw Amount ($)';
  }

  if(promoScenario==='transfer'){
    const srcWrap = $('promo-transfer-sources');
    if(srcWrap) srcWrap.innerHTML = creditCards.map(b=>`
      <div class="promo-card-toggle" id="ptog-${b.id}" onclick="togglePromoCard(${b.id})">
        <div class="pct-left">
          <div class="pct-check" id="ptog-check-${b.id}"></div>
          <div class="pct-info">
            <div class="pct-name">${b.name}</div>
            <div class="pct-sub">${b.apr}% APR</div>
          </div>
        </div>
        <div class="pct-bal">${usd(b.balance)}</div>
      </div>`).join('');
    // Reset selection state
    if(typeof _promoSelectedCards !== 'undefined') _promoSelectedCards = new Set();
    const destSel = $('promo-transfer-dest');
    if(destSel) destSel.innerHTML =
      '<option value="">-- Select or create new card --</option>'
      +'<option value="new">+ Create New Card</option>'
      + creditCards.map(b=>`<option value="${b.id}">${b.name} (${usd(b.balance)} balance)</option>`).join('');
    destSel.value='';
    $('promo-new-card-fields').style.display='none';
    const balLabel = $('promo-bal-label');
    if(balLabel) balLabel.textContent = 'Total Transfer Amount ($)';
  }

  // Pre-fill shared fields
  $('promo-id').value      = '';
  $('promo-bal').value     = totalOwed;
  $('promo-pay').value     = monthlyNeeded;
  $('promo-papr').value    = 0;
  $('promo-end').value     = endDateStr;
  $('promo-rapr').value    = rapr;
  $('promo-feepaid').value = feeCost>0 ? feeCost.toFixed(2) : '';
  const note = $('promo-summary-note'); if(note) note.style.display='none';
  $('modal-promo').classList.add('open');
}

function togglePromoDrawDest(){
  const checked = $('promo-apr-draw-check').checked;
  const wrap = $('promo-apr-draw-dest-wrap');
  if(wrap) wrap.style.display = checked ? 'block' : 'none';
}

function onPromoAprCardChange(){
  const val = $('promo-apr-card').value;
  if($('promo-apr-new-fields')) $('promo-apr-new-fields').style.display = val==='new'?'block':'none';
  if(val && val!=='new'){
    const b = data.bills.find(x=>x.id===parseInt(val));
    if(b){
      $('promo-bal').value  = b.balance||0;
      $('promo-rapr').value = b.regularApr||b.apr||0;
      const months = parseInt($('promo-months').value)||0;
      if(months && b.balance) $('promo-pay').value = parseFloat((b.balance/months).toFixed(2));
    }
  }
}

function onPromoTransferDestChange(){
  const val = $('promo-transfer-dest').value;
  $('promo-new-card-fields').style.display = val==='new'?'block':'none';
  updateTransferTotal();
}

// Legacy - kept for safety



let _promoSelectedCards = new Set();

function togglePromoCard(id){
  const tog = $('ptog-'+id);
  const chk = $('ptog-check-'+id);
  if(!tog) return;
  if(_promoSelectedCards.has(id)){
    _promoSelectedCards.delete(id);
    tog.classList.remove('selected');
    if(chk) chk.textContent = '';
  } else {
    _promoSelectedCards.add(id);
    tog.classList.add('selected');
    if(chk) chk.textContent = '✓';
  }
  updateTransferTotal();
}

function updateTransferTotal(){
  let total = 0;
  const names = [];
  _promoSelectedCards.forEach(id=>{
    const b = data.bills.find(x=>x.id===id);
    if(b){ total += b.balance||0; names.push(b.name); }
  });

  const feeVal  = parseFloat($('promo-fee').value)||0;
  const feeType = $('promo-fee-type').value;
  const fee     = feeType==='percent'?total*(feeVal/100):feeType==='fixed'?feeVal:0;
  const totalOwed = parseFloat((total+fee).toFixed(2));
  const months    = parseInt($('promo-months').value)||0;

  if(total>0){
    $('promo-bal').value = totalOwed;
    if(months) $('promo-pay').value = parseFloat((totalOwed/months).toFixed(2));
    const note = $('promo-summary-note');
    if(note){
      note.style.display='block';
      note.innerHTML=`Transferring <strong>${usd(total)}</strong> from ${names.join(', ')}${fee>0?' + <strong>'+usd(fee)+'</strong> fee':''} = <strong>${usd(totalOwed)}</strong> on destination card.`;
    }
  } else {
    const note = $('promo-summary-note'); if(note) note.style.display='none';
  }

  // ── Credit limit check ──────────────────────────────────────
  const warn = $('promo-limit-warn');
  if(!warn){ return; }
  const destVal = $('promo-transfer-dest').value;
  let limit = 0;
  if(destVal === 'new'){
    limit = parseFloat($('promo-new-card-limit').value)||0;
  } else if(destVal){
    const destCard = data.bills.find(b=>b.id===parseInt(destVal));
    limit = destCard ? (destCard.creditLimit||0) - (destCard.balance||0) : 0;
  }
  if(limit>0 && totalOwed>limit){
    warn.style.display = 'block';
    warn.textContent = `Total (${usd(totalOwed)}) exceeds available credit (${usd(limit)}) on destination card by ${usd(totalOwed-limit)}.`;
  } else {
    warn.style.display = 'none';
  }
}

function savePromoDebt(){
  const scenario = $('promo-modal-scenario').value;
  const bal      = parseFloat($('promo-bal').value)||0;
  const pay      = parseFloat($('promo-pay').value)||0;
  const papr     = parseFloat($('promo-papr').value)||0;
  const endDate  = $('promo-end').value;
  const rapr     = parseFloat($('promo-rapr').value)||0;
  const feePaid  = parseFloat($('promo-feepaid').value)||0;
  if(!bal)    { showToast('Enter a balance','error'); return; }
  if(!endDate){ showToast('Enter a promo end date','error'); return; }

  // ── PROMO APR (combined draw + intro) ────────────────────────
  if(scenario==='promo'){
    const cardVal = $('promo-apr-card').value;
    if(!cardVal){ showToast('Select or create a card','error'); return; }

    let card;
    if(cardVal==='new'){
      const nm  = ($('promo-apr-new-name').value||'').trim();
      const lim = parseFloat($('promo-apr-new-limit').value)||0;
      if(!nm){ showToast('Enter a name for the new card','error'); return; }
      const nextDue1=(()=>{const d=new Date();d.setMonth(d.getMonth()+1);return d.toISOString().split('T')[0];})();
      card = {
        id:Date.now(), name:nm, btype:'creditcard',
        balance:bal, amount:pay, dueDate:nextDue1,
        recurring:'Monthly', status:'Pending',
        apr:papr, creditLimit:lim,
        promoEndDate:endDate, regularApr:rapr,
        promoFee:feePaid, promoScenario:'promo',
        originalBalance:bal,
      };
      data.bills.push(card);
    } else {
      card = data.bills.find(b=>b.id===parseInt(cardVal));
      if(!card){ showToast('Card not found','error'); return; }
      // Store original APR before overwriting
      if(!card.regularApr) card.regularApr = card.apr;
      card.apr           = papr;
      card.promoEndDate  = endDate;
      card.regularApr    = rapr || card.regularApr || 0;
      card.promoFee      = feePaid;
      card.promoScenario = 'promo';
      card.amount        = pay || card.amount;
      // Add draw amount to card balance if it's a cash draw
      const isDraw = $('promo-apr-draw-check').checked;
      if(isDraw && bal > (card.balance||0)){
        card.balance = bal; // balance set to draw amount (already includes fee)
      }
      if(!card.originalBalance || card.balance > card.originalBalance)
        card.originalBalance = card.balance;
    }

    // Cash draw: deposit to account
    const isDraw = $('promo-apr-draw-check').checked;
    if(isDraw){
      const destId = parseInt($('promo-apr-dest').value)||0;
      if(!destId){ showToast('Select a deposit account','error'); return; }
      adjustAccountBalance(destId, bal - feePaid);
      data.transactions.push({
        id:Date.now(), description:'Cash draw - '+card.name,
        amount:bal-feePaid, type:'Withdrawal', date:today(),
        accountId:destId, methodLabel:card.name
      });
    }

    updateOriginalBalances();
    closeModal('promo'); saveData(); renderSections('bills','debt','networth');
    showToast('Promo applied to '+card.name+'!'); return;
  }

  // ── BALANCE TRANSFER ─────────────────────────────────────────
  if(scenario==='transfer'){
    if(!_promoSelectedCards.size){ showToast('Select at least one source card','error'); return; }
    const checked = [..._promoSelectedCards].map(id=>({dataset:{id}}));
    const destVal = $('promo-transfer-dest').value;
    if(!destVal){ showToast('Select or create a destination card','error'); return; }

    let destCard;
    if(destVal==='new'){
      const nm  = ($('promo-new-card-name').value||'').trim();
      const lim = parseFloat($('promo-new-card-limit').value)||0;
      if(!nm){ showToast('Enter a name for the new card','error'); return; }
      const nextDue2=(()=>{const d=new Date();d.setMonth(d.getMonth()+1);return d.toISOString().split('T')[0];})();
      destCard = {
        id:Date.now(), name:nm, btype:'creditcard',
        balance:0, amount:pay, dueDate:nextDue2,
        recurring:'Monthly', status:'Pending',
        apr:papr, creditLimit:lim,
        promoEndDate:endDate, regularApr:rapr,
        promoFee:feePaid, promoScenario:'transfer',
        originalBalance:0,
      };
      data.bills.push(destCard);
    } else {
      destCard = data.bills.find(b=>b.id===parseInt(destVal));
      if(!destCard){ showToast('Destination card not found','error'); return; }
      if(!destCard.regularApr) destCard.regularApr = destCard.apr;
      destCard.apr           = papr;
      destCard.promoEndDate  = endDate;
      destCard.regularApr    = rapr || destCard.regularApr || 0;
      destCard.promoFee      = feePaid;
      destCard.promoScenario = 'transfer';
      destCard.amount        = pay || destCard.amount;
    }

    // Zero out source cards + move balances to destination
    let totalTransferred = 0;
    checked.forEach(cb=>{
      const src = data.bills.find(b=>b.id===(typeof cb==='number'?cb:parseInt(cb.dataset.id)));
      if(!src) return;
      totalTransferred += src.balance||0;
      data.transactions.push({
        id:Date.now()+Math.random(),
        description:'Balance transfer to '+destCard.name,
        amount:parseFloat((src.balance||0).toFixed(2)),
        type:'Debt Payment', date:today(),
        accountId:0, methodLabel:destCard.name
      });
      src.balance = 0; src.status = 'Paid';
      // Note: in reality transfer takes 3-7 days; balance zeroed immediately for tracking simplicity
    });

    destCard.balance = parseFloat((totalTransferred+feePaid).toFixed(2));
    if(!destCard.originalBalance || destCard.balance > destCard.originalBalance)
      destCard.originalBalance = destCard.balance;

    updateOriginalBalances();
    // Store transfer record for pending notification
    data._pendingTransfers = data._pendingTransfers||[];
    data._pendingTransfers.push({
      date: today(), destName: destCard.name,
      amount: totalTransferred, fee: feePaid,
      completionDate: (()=>{const d=new Date();d.setDate(d.getDate()+5);return d.toISOString().split('T')[0];})()
    });
    closeModal('promo'); saveData(); renderSections('bills','debt','networth');
    showToast('Transfer initiated - '+usd(totalTransferred)+' moving to '+destCard.name+' (3-5 business days)');
    return;
  }
}


// ── AUTO EXPIRE PROMOS ────────────────────────────────────────
function autoExpirePromos(){
  const todayStr = today();
  let changed = false;
  data.bills.forEach(b=>{
    // Apply to any bill type that has a promoEndDate set
    if(!b.promoEndDate || b.promoEndDate > todayStr) return;
    if(b.regularApr == null || b.apr === b.regularApr) return; // already expired or no promo
    b.apr = b.regularApr;
    changed = true;
  });
  if(changed) saveData();
}

// ── PROMO BADGE HELPER ────────────────────────────────────────
function getPromoBadgeHtml(b){
  if(!b.promoEndDate || b.regularApr == null) return '';
  const daysLeft = Math.round((new Date(b.promoEndDate) - new Date()) / 86400000);
  const monthsLeft = Math.ceil(daysLeft / 30);
  const monthlyNeeded = monthsLeft > 0 ? b.balance / monthsLeft : b.balance;

  if(daysLeft < 0){
    return `<div class="promo-badge danger">🔴 Promo EXPIRED - now ${b.regularApr||0}% APR</div>`;
  }
  const badgeClass = daysLeft <= 30 ? 'danger' : daysLeft <= 60 ? 'warn' : '';
  const icon = daysLeft <= 30 ? '🚨' : daysLeft <= 60 ? '⚠️' : '🎁';
  return `
    <div class="promo-badge ${badgeClass}">${icon} 0% promo: ${daysLeft}d left (${b.regularApr||0}% after)</div>
    <div class="promo-needed">Pay ${usd(monthlyNeeded)}/mo to clear before expiry</div>`;
}



// ── PROMO PURCHASE TRACKER ────────────────────────────────────

let _promoType = 'deferred'; // 'deferred' | 'installment'

function togglePromoFields(){
  const check = $('pu-promo-check');
  const fields = $('pu-promo-fields');
  if(!check||!fields) return;
  // If called from row click, toggle the checkbox manually
  if(document.activeElement !== check) check.checked = !check.checked;
  fields.style.display = check.checked ? 'block' : 'none';
  if(check.checked) calcPromoRequired();
}

function setPromoType(type){
  _promoType = type;
  ['deferred','installment'].forEach(t=>{
    const btn = $('ptype-'+t);
    if(btn) btn.classList.toggle('active', t===type);
  });
  // Show/hide APR field (deferred only)
  const aprWrap = $('pu-deferred-apr-wrap');
  if(aprWrap) aprWrap.style.display = type==='deferred' ? 'block' : 'none';
  calcPromoRequired();
}

function calcPromoRequired(){
  const amt    = parseFloat($('pu-amount').value) || 0;
  const months = parseInt($('pu-promo-months').value) || 0;
  const apr    = parseFloat($('pu-promo-apr').value) || 0;
  const calc   = $('pu-promo-calc');
  if(!calc) return;
  if(!amt || !months){ calc.style.display='none'; return; }

  const monthly = parseFloat((amt/months).toFixed(2));
  const endDate = new Date();
  endDate.setMonth(endDate.getMonth()+months);
  const endStr = endDate.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});

  if(_promoType==='deferred'){
    const dailyRate = apr/100/365;
    const projectedInterest = parseFloat((amt * dailyRate * months * 30).toFixed(2));
    calc.style.display='block';
    calc.innerHTML = `Pay <strong>${usd(monthly)}/mo</strong> to clear by <strong>${endStr}</strong><br>`
      + (apr>0 ? `<span class="txt-red">Miss deadline = <strong>${usd(projectedInterest)}</strong> in deferred interest charged retroactively</span>` : '');
  } else {
    calc.style.display='block';
    calc.innerHTML = `Fixed <strong>${usd(monthly)}/mo</strong> for ${months} months &mdash; paid off by <strong>${endStr}</strong>`;
  }
}

// ── PROMO ITEM RENDERING IN BILLS ─────────────────────────────
function getPromoItemsForCard(cardId){
  if(!cardId) return [];
  return data.transactions.filter(tx=>{
    if(!(tx.cardId===cardId && tx.promoType && tx.promoEnd)) return false;
    // Hide promo items that are fully paid off — once settled, they shouldn't
    // keep showing up in the list.
    const paid=data.transactions.filter(t=>t.promoRef===tx.id).reduce((s,t)=>s+t.amount,0);
    return tx.amount-paid>0.01;
  });
}

function renderPromoItems(cardId){
  const items = getPromoItemsForCard(cardId);
  if(!items.length) return '';

  const todayStr = today();
  const rows = items.map(tx=>{
    const daysLeft = Math.round((new Date(tx.promoEnd)-new Date())/86400000);
    const monthsLeft = Math.max(1, Math.ceil(daysLeft/30));
    const paidToward = data.transactions
      .filter(t=>t.promoRef===tx.id)
      .reduce((s,t)=>s+t.amount,0);
    const remaining = Math.max(0, tx.amount - paidToward);
    const pct = tx.amount>0 ? Math.min(100, Math.round(paidToward/tx.amount*100)) : 0;
    const monthlyNeeded = monthsLeft>0 ? parseFloat((remaining/monthsLeft).toFixed(2)) : remaining;
    const isExpired = daysLeft < 0;
    const isDanger = daysLeft>=0 && daysLeft<=30;
    const isWarn = daysLeft>30 && daysLeft<=60;

    let rowClass = tx.promoType;
    if(isExpired||isDanger) rowClass+=' danger';

    let deadlineHtml='';
    if(isExpired){
      deadlineHtml=`<div class="pi-deadline" class="txt-red">EXPIRED ${Math.abs(daysLeft)}d ago</div>`;
      deadlineHtml += getDeferredInterestWarning(tx, remaining, daysLeft);
    } else if(isDanger){
      deadlineHtml=`<div class="pi-deadline" class="txt-red">&#128680; ${daysLeft}d left - pay ${usd(remaining)} now!</div>`;
      deadlineHtml += getDeferredInterestWarning(tx, remaining, daysLeft);
    } else if(isWarn){
      deadlineHtml += getDeferredInterestWarning(tx, remaining, daysLeft);
      deadlineHtml=`<div class="pi-deadline" class="txt-yellow">&#9888;&#65039; ${daysLeft}d left &mdash; ${usd(monthlyNeeded)}/mo needed</div>`;
    } else {
      const endFmt = new Date(tx.promoEnd).toLocaleDateString('en-US',{month:'short',year:'numeric'});
      deadlineHtml=`<div class="pi-deadline" class="txt-muted">${tx.promoType==='deferred'?'Pay in full by':'Last payment'}: ${endFmt}</div>`;
    }

    const barColor = isExpired||isDanger?'var(--red)':isWarn?'var(--yellow)':'var(--accent)';

    return `<div class="promo-item-row ${rowClass}">
      <div class="pi-left">
        <div class="pi-desc">${tx.promoType==='deferred'?'&#9888;&#65039;':'&#128197;'} ${tx.description}</div>
        <div class="pi-sub">${fmtDate(tx.date)} &bull; ${tx.promoType==='deferred'?'Deferred Interest':'Installment'} &bull; ${tx.promoMonths||0}mo</div>
        ${deadlineHtml}
        <div class="pi-progress"><div class="pi-progress-fill" style="width:${pct}%;background:${barColor}"></div></div>
      </div>
      <div class="pi-right">
        <div class="pi-amount" style="color:${remaining>0?'var(--text)':'var(--green)'}">${usd(remaining)}</div>
        <div class="pi-monthly">${remaining>0?usd(monthlyNeeded)+'/mo needed':'Paid off!'}</div>
        <div class="pi-monthly" class="txt-muted">${pct}% paid</div>
      </div>
    </div>`;
  }).join('');

  const totalRemaining = items.reduce((s,tx)=>{
    const paid = data.transactions.filter(t=>t.promoRef===tx.id).reduce((s2,t)=>s2+t.amount,0);
    return s + Math.max(0,tx.amount-paid);
  },0);

  const hasDanger=items.some(tx=>{
    const daysLeft=Math.round((new Date(tx.promoEnd)-new Date())/86400000);
    return daysLeft<0||daysLeft<=30;
  });

  // Collapsed by default unless there's a danger item
  const collapseId='promo-collapse-'+cardId;
  const isOpen=hasDanger; // danger items auto-expand

  return `<div class="promo-items-wrap">
    <button onclick="togglePromoCollapse('${collapseId}')" style="width:100%;background:none;border:none;display:flex;align-items:center;gap:8px;padding:0 0 6px;cursor:pointer;text-align:left">
      <span class="promo-items-header" style="margin:0;flex:1">🎁 ${items.length} promo${items.length>1?'s':''} · ${usd(totalRemaining)} remaining${hasDanger?' 🚨':''}</span>
      <span id="${collapseId}-chev" class="txt-muted-sm">${isOpen?'▴':'▾'}</span>
    </button>
    <div id="${collapseId}" style="display:${isOpen?'block':'none'}">
      ${rows}
    </div>
  </div>`;
}

function togglePromoCollapse(id){
  const el=$(id);
  const chev=$(id+'-chev');
  if(!el) return;
  const open=el.style.display==='block';
  el.style.display=open?'none':'block';
  if(chev) chev.textContent=open?'▾':'▴';
}
// confirmPurchase — promo logic merged into base function above




// ── SPLIT BALANCE HELPERS ─────────────────────────────────────

function getPromoBalance(billId){
  // Sum of active (unpaid) promo purchase amounts on this card
  return data.transactions
    .filter(tx => tx.cardId===billId && tx.promoType && tx.promoEnd && tx.amount>0)
    .reduce((s,tx)=>{
      const paid = data.transactions
        .filter(t=>t.promoRef===tx.id)
        .reduce((s2,t)=>s2+t.amount, 0);
      return s + Math.max(0, tx.amount - paid);
    }, 0);
}

function getRevolvingBalance(b){
  // revolvingBalance stored explicitly, or inferred
  if(b.revolvingBalance != null) return b.revolvingBalance;
  // Fallback: total minus promo
  const promoTotal = getPromoBalance(b.id);
  return Math.max(0, (b.balance||0) - promoTotal);
}

function migrateRevolvingBalance(b){
  const promoBalance=getPromoBalance(b.id);
  // If revolvingBalance is null, set it
  if(b.revolvingBalance == null){
    b.revolvingBalance = Math.max(0, (b.balance||0) - promoBalance);
  }
  // If revolvingBalance is 0 but there are no promo items, it was set incorrectly — fix it
  if(b.revolvingBalance===0 && promoBalance===0 && (b.balance||0)>0){
    b.revolvingBalance = b.balance;
  }
  // The interest-bearing part can never exceed what's actually owed outside promos.
  // Repairs cards inflated by the pre-v2.4.7 purchase double count.
  const maxRevolving=parseFloat(Math.max(0,(b.balance||0)-promoBalance).toFixed(2));
  if(b.revolvingBalance>maxRevolving+0.005) b.revolvingBalance=maxRevolving;
}

// ── OPEN PAY DEBT - ENHANCED ──────────────────────────────────
// openPayDebt — promo logic merged into base function above

function buildAllocRows(b){
  const revolving = getRevolvingBalance(b);
  const revInterest = calcAccruedInterest(b, b.paymentDueDate||b.dueDate||today(), revolving);
  const revMinimum = revolving>0 ? parseFloat((revInterest + revolving*0.01).toFixed(2)) : 0;

  // Hint on revolving input
  if($('pd-alloc-revolving-hint'))
    $('pd-alloc-revolving-hint').textContent =
      revolving>0 ? `${usd(revolving)} balance - ${usd(revInterest)}/mo interest` : 'No revolving balance';

  if($('pd-alloc-revolving')) $('pd-alloc-revolving').value = revolving>0 ? revMinimum.toFixed(2) : '0';

  // Promo item rows sorted by soonest expiry
  const promoItems = data.transactions
    .filter(tx=>tx.cardId===b.id && tx.promoType && tx.promoEnd)
    .map(tx=>{
      const paid = data.transactions.filter(t=>t.promoRef===tx.id).reduce((s,t)=>s+t.amount,0);
      const remaining = Math.max(0, tx.amount-paid);
      const daysLeft = Math.round((new Date(tx.promoEnd)-new Date())/86400000);
      const monthsLeft = Math.max(1, Math.ceil(daysLeft/30));
      return {...tx, remaining, daysLeft, monthsLeft, monthlyNeeded: parseFloat((remaining/monthsLeft).toFixed(2))};
    })
    .filter(tx=>tx.remaining>0.01)
    .sort((a,b)=>a.daysLeft-b.daysLeft);

  const wrap = $('pd-alloc-promo-rows');
  if(!wrap) return;
  wrap.innerHTML = promoItems.map((tx,i)=>{
    const urgentClass = tx.daysLeft<=30?'urgent':'';
    const icon = tx.promoType==='deferred'?'&#9888;&#65039;':'&#128197;';
    return `<div class="alloc-row">
      <div class="alloc-label">
        <div class="alloc-promo-item ${urgentClass}">${icon} ${tx.description}</div>
        <div style="font-size:10px;color:${tx.daysLeft<=30?'var(--red)':'var(--muted)'}">
          ${tx.daysLeft>0?tx.daysLeft+'d left':'EXPIRED'} &bull; ${usd(tx.remaining)} remaining
        </div>
      </div>
      <input class="alloc-input" id="pd-alloc-promo-${tx.id}" type="number"
        inputmode="decimal" placeholder="0.00" data-promo-id="${tx.id}"
        value="${tx.monthlyNeeded.toFixed(2)}"
        oninput="onAllocInput('promo')"/>
    </div>`;
  }).join('');

  updateAllocTotal(b);
}

function onAllocInput(type){
  const id = _payDebtId;
  const b = data.bills.find(x=>x.id===id);
  if(!b) return;
  updateAllocTotal(b);
  // Sync total to pd-custom so existing payment flow works
  const total = getAllocTotal();
  if($('pd-custom')) $('pd-custom').value = total>0 ? total.toFixed(2) : '';
  selectPayAmount('custom');
}

function getAllocTotal(){
  const rev = parseFloat($('pd-alloc-revolving')?.value)||0;
  let promoSum = 0;
  document.querySelectorAll('[id^="pd-alloc-promo-"]').forEach(inp=>{
    promoSum += parseFloat(inp.value)||0;
  });
  return parseFloat((rev+promoSum).toFixed(2));
}

function updateAllocTotal(b){
  const total = getAllocTotal();
  const totalEl = $('pd-alloc-total');
  if(totalEl) totalEl.textContent = usd(total);

  const warn = $('pd-alloc-warn');
  if(!warn) return;
  if(total > (b.balance||0)){
    warn.style.display='block';
    warn.textContent = 'Total exceeds card balance by '+usd(total-(b.balance||0));
  } else {
    warn.style.display='none';
  }
}

// ── CONFIRM DEBT PAYMENT - ENHANCED ──────────────────────────
// confirmDebtPayment — promo logic merged into base function above
function getBalanceSplitHtml(b){
  const rev = getRevolvingBalance(b);
  const promo = Math.max(0,(b.balance||0)-rev);
  if(promo>0.01){
    return '<span class="txt-red">Revolving: '+usd(rev)+'</span>'
      +' &bull; <span class="txt-accent">Promo: '+usd(promo)+'</span>'
      +' &bull; Total: '+usd(b.balance)+(b.apr?' | APR: '+pct(b.apr):'');
  }
  return 'Balance: '+usd(b.balance)+(b.apr?' | APR: '+pct(b.apr):'');
}


// ── FEATURE 1: PROMO SORT EXPLANATION ────────────────────────
function getPromoSortNote(d){
  // d = item from calcDebtPlan - has promoEndDate if it came from a promo card
  const bill = data.bills.find(b=>b.id===d.id);
  if(!bill || !bill.promoEndDate) return '';
  const daysLeft = Math.round((new Date(bill.promoEndDate)-new Date())/86400000);
  if(daysLeft < 0){
    return `<div class="promo-sort-note">&#9888; Promo expired - now ${pct(bill.regularApr||0)} APR</div>`;
  }
  const endFmt = new Date(bill.promoEndDate).toLocaleDateString('en-US',{month:'short',year:'numeric'});
  return `<div class="promo-sort-note">&#127873; 0% promo - sorted last intentionally. Expires ${endFmt}, then ${pct(bill.regularApr||0)} APR</div>`;
}

// ── FEATURE 2: ACCOUNT BALANCE CORRECTION ────────────────────

// ── FEATURE 3: OVERLAP DETECTION ─────────────────────────────
// Returns true if two strings share at least one word of 4+ characters.
// This avoids false positives from short tokens like "net", "my", "gas".
function _sharesSignificantWord(a, b){
  const wordsOf = s => s.toLowerCase().trim().split(/\s+/).filter(w => w.length >= 4);
  const wb = new Set(wordsOf(b));
  return wordsOf(a).some(w => wb.has(w));
}

function checkBillExpenseOverlap(name, warnId){
  if(!name || name.length < 3) return false;
  const nameLower = name.toLowerCase().trim();
  const warn = $(warnId);
  if(!warn) return false;

  // Check expenses for similar description
  const matchingExp = data.expenses.find(e=>{
    const d = (e.description||'').toLowerCase();
    return d === nameLower || _sharesSignificantWord(e.description||'', name);
  });

  // Check bills for similar name
  const matchingBill = data.bills.find(b=>{
    const n = (b.name||'').toLowerCase();
    return n === nameLower || _sharesSignificantWord(b.name||'', name);
  });

  if(matchingExp && warnId==='bill-overlap-warn'){
    warn.style.display='block';
    warn.innerHTML='&#9888; Heads up: "'+matchingExp.description+'" already exists as an expense in Cash Flow. Adding this as a bill too will double-count it in your totals.';
    return true;
  }
  if(matchingBill && warnId==='expense-overlap-warn'){
    warn.style.display='block';
    warn.innerHTML='&#9888; Heads up: "'+matchingBill.name+'" already exists as a bill. Adding it as an expense too will double-count it in Cash Flow.';
    return true;
  }
  warn.style.display='none';
  return false;
}

function clearOverlapWarn(warnId){
  const warn = $(warnId);
  if(warn) warn.style.display='none';
}



// ── BI-WEEKLY PAYCHECK CALCULATOR ────────────────────────────

function onIncomeFreqChange(){
  const freq = $('i-freq').value;
  const wrap = $('i-lastpay-wrap');
  if(wrap) wrap.style.display = freq==='Bi-weekly' ? 'block' : 'none';
}

function getPaycheckDates(income, year, month){
  // Returns array of Date objects for paychecks in the given year/month
  if(income.frequency !== 'Bi-weekly' || !income.lastPayDate) return null;

  // Use T12:00:00 noon throughout to avoid DST/timezone midnight edge cases
  const anchor = new Date(income.lastPayDate + 'T12:00:00');
  const monthStart = new Date(year, month, 1, 12, 0, 0);
  const lastDay    = new Date(year, month+1, 0).getDate();
  const monthEnd   = new Date(year, month, lastDay, 12, 0, 0);

  // Walk to vicinity of month
  let d = new Date(anchor);
  while(d > monthEnd)   d.setDate(d.getDate() - 14);
  while(d < monthStart) d.setDate(d.getDate() + 14);

  // Collect all paychecks within the month
  const dates = [];
  while(d <= monthEnd){
    if(d >= monthStart) dates.push(new Date(d));
    d.setDate(d.getDate() + 14);
  }
  return dates;
}


let _paycheckCalOpen = true;

// ── BANNER DISMISS HANDLERS (banners now render via notification center) ──
function dismissBillResetBanner(){
  localStorage.removeItem('financeOS_billResetNotify');
  renderNotificationCenter();
}
function dismissTransfer(date){
  data._pendingTransfers=(data._pendingTransfers||[]).filter(t=>t.date!==date);
  saveData(); renderNotificationCenter();
}

// ── #7 PROMO PAYMENT GAP - simple card payment reduces promo items ──
// Hook into the NON-allocation payment path (original confirmDebtPayment)
// When hasPromo=false but card has promo items, apply payment to oldest promo first
function applyGeneralPaymentToPromos(billId, paymentAmount){
  const promoItems = data.transactions
    .filter(tx=>tx.cardId===billId && tx.promoType && tx.promoEnd && tx.amount>0)
    .map(tx=>{
      const paid = data.transactions.filter(t=>t.promoRef===tx.id).reduce((s,t)=>s+t.amount,0);
      return {...tx, remaining: Math.max(0, tx.amount-paid)};
    })
    .filter(tx=>tx.remaining>0.01)
    .sort((a,b)=>a.promoEnd.localeCompare(b.promoEnd)); // pay soonest-expiring first

  if(!promoItems.length) return 0;
  const b = data.bills.find(x=>x.id===billId);
  if(!b) return 0;
  migrateRevolvingBalance(b);

  let remaining = paymentAmount;
  let applied = 0;

  promoItems.forEach(tx=>{
    if(remaining <= 0) return;
    const toApply = Math.min(remaining, tx.remaining);
    if(toApply < 0.01) return;
    data.transactions.push({
      id: Date.now()+Math.random(),
      description: b.name+' - promo: '+tx.description,
      amount: parseFloat(toApply.toFixed(2)),
      type: 'Debt Payment', date: today(),
      accountId: 0, methodLabel: '', promoRef: tx.id
    });
    remaining -= toApply;
    applied += toApply;
  });
  return applied;
}

// ── #8 FIRST-TIME USER: no-accounts nudge in payment modals ──
function checkNoAccountsNudge(nudgeId){
  const nudge = $(nudgeId);
  if(!nudge) return;
  const hasAccounts = (data.accounts||[]).length > 0;
  nudge.style.display = hasAccounts ? 'none' : 'block';
}

// ── #9 INCOME EFFECTIVE MONTHLY IN CASH FLOW ─────────────────


// ── #10 CLEAR NW HISTORY ON RESET ────────────────────────────
// (wired into confirmReset below via patch)



// ══════════════════════════════════════════════════════════════
// FEATURE 12: DEFERRED INTEREST RETROACTIVE WARNING (enhanced)
// ══════════════════════════════════════════════════════════════

function calcDeferredInterest(tx, daysElapsed){
  // Deferred interest = full original amount x daily rate x days
  // (issuer charges interest on the ORIGINAL amount from day 1)
  if(tx.promoType !== 'deferred' || !tx.promoApr || tx.promoApr <= 0) return 0;
  const dailyRate = tx.promoApr / 100 / 365;
  return parseFloat((tx.amount * dailyRate * daysElapsed).toFixed(2));
}

function getDeferredInterestWarning(tx, remaining, daysLeft){
  if(tx.promoType !== 'deferred') return '';
  const apr = tx.promoApr || 0;
  if(!apr) return '';

  if(daysLeft < 0){
    // Already expired - show retroactive interest on unpaid portion
    const daysLate = Math.abs(daysLeft);
    // Interest accrues on whatever was unpaid at expiry
    const interest = calcDeferredInterest({...tx, amount: remaining + (tx.amount - tx.amount)}, 
      Math.abs(daysLeft) + (tx.promoMonths||6)*30);
    const retroInterest = parseFloat((tx.amount * (apr/100/365) * ((tx.promoMonths||6)*30)).toFixed(2));
    return `<div class="pi-interest-bomb">
      &#9888; Retroactive interest: ~${usd(retroInterest)} charged on original ${usd(tx.amount)} at ${apr}% APR from day 1
    </div>`;
  }

  if(daysLeft <= 30 && remaining > 0){
    // Approaching deadline - show what happens if not cleared
    const totalDays = (tx.promoMonths||6) * 30;
    const retroInterest = parseFloat((tx.amount * (apr/100/365) * totalDays).toFixed(2));
    return `<div class="pi-interest-bomb">
      &#128680; Miss deadline = ~${usd(retroInterest)} retroactive interest on ${usd(tx.amount)} at ${apr}% APR
    </div>`;
  }

  if(remaining > 0){
    // Show accumulating interest as a heads-up
    const totalDays = (tx.promoMonths||6) * 30;
    const retroInterest = parseFloat((tx.amount * (apr/100/365) * totalDays).toFixed(2));
    return `<div class="pi-interest-accruing">
      If unpaid by deadline: ~${usd(retroInterest)} interest will be charged retroactively
    </div>`;
  }
  return '';
}

// ══════════════════════════════════════════════════════════════
// FEATURE 5: BILL CALENDAR VIEW
// ══════════════════════════════════════════════════════════════

let _calMonth = null; // {year, month} object
let _billView = 'list';

function setBillView(view){
  _billView = view;
  const listEl = $('bill-list');
  const calEl  = $('bill-calendar');
  const sortBar = $('bill-sort-bar');
  const listBtn = $('bill-view-list');
  const calBtn  = $('bill-view-cal');

  const monthToggle = null; // removed — arrows now in sort bar
  if(view === 'calendar'){
    if(listEl) listEl.classList.add('calendar-mode');
    if(calEl)  calEl.classList.add('active');
    if(sortBar) sortBar.style.display = 'none';
    if(listBtn) listBtn.classList.remove('active');
    if(calBtn)  calBtn.classList.add('active');
    renderBillCalendar();
  } else {
    if(listEl) listEl.classList.remove('calendar-mode');
    if(calEl)  calEl.classList.remove('active');
    if(sortBar) sortBar.style.display = 'flex';
    if(listBtn) listBtn.classList.add('active');
    if(calBtn)  calBtn.classList.remove('active');
    renderBills();
    _lockBodyForSection('bills');
  }
}

function shiftCalMonth(dir){
  if(!_calMonth){
    const now = new Date();
    _calMonth = {year: now.getFullYear(), month: now.getMonth()};
  }
  _calMonth.month += dir;
  if(_calMonth.month > 11){ _calMonth.month = 0; _calMonth.year++; }
  if(_calMonth.month < 0){  _calMonth.month = 11; _calMonth.year--; }
  renderBillCalendar();
}

function renderBillCalendar(){
  const grid = $('cal-grid');
  const label = $('cal-month-label');
  if(!grid) return;

  const now = new Date();
  if(!_calMonth) _calMonth = {year: now.getFullYear(), month: now.getMonth()};
  const {year, month} = _calMonth;

  if(label) label.textContent = new Date(year, month, 1)
    .toLocaleString('default', {month:'long', year:'numeric'});

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month+1, 0).getDate();
  const todayStr = today();

  // Day headers
  const dayHeaders = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
    .map(d=>`<div class="cal-day-header">${d}</div>`).join('');

  // Build day cells
  let cells = '';
  // Leading empty cells
  for(let i=0; i<firstDay; i++){
    cells += '<div class="cal-day other-month"></div>';
  }

  // Build income occurrence map for this month
  const incomeByDate = {};
  data.income.forEach(inc => {
    const occs = getIncomeOccurrences(inc, year, month);
    occs.forEach((occ, idx) => {
      if(!incomeByDate[occ.date]) incomeByDate[occ.date] = [];
      incomeByDate[occ.date].push({ inc, occ, idx, total: occs.length });
    });
  });

  // Day cells with bills + income
  for(let d=1; d<=daysInMonth; d++){
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isToday = dateStr === todayStr;
    const bills = data.bills.filter(b=>b.dueDate===dateStr);

    const billDots = bills.map(b=>{
      let eff = b.status;
      if(eff!=='Paid'&&eff!=='Scheduled'&&b.dueDate<todayStr) eff='Overdue';
      const sc = {Paid:'#22c55e',Scheduled:'#3b82f6',Pending:'#f59e0b',Overdue:'#ef4444'}[eff]||'#888';
      const typeIcon = b.btype==='creditcard'?'$ ':b.btype==='loan'?'$ ':'';
      const name = b.name.length>9?b.name.slice(0,8)+'…':b.name;
      return '<div class="cal-bill-dot" style="background:'+sc+'28;color:'+sc+';border:1.5px solid '+sc+'55"'
        +' title="'+b.name+' - '+usd(b.amount)+' · '+eff+'"'
        +' onclick="event.stopPropagation();setBillView(\'list\');setTimeout(()=>setBillSort(\'date\'),50)">'
        +name+'</div>';
    }).join('');

    const incomeDots = (incomeByDate[dateStr]||[]).map(({inc, occ, idx, total})=>{
      const status = getIncomeOccurrenceStatus(inc, dateStr);
      const sc = incomeStatusColor(status);
      const isRecurring = inc.frequency==='Weekly'||inc.frequency==='Bi-weekly';
      const occLabel = isRecurring ? ' ('+(idx+1)+'/'+total+')' : '';
      const label = (inc.source.length>8?inc.source.slice(0,7)+'…':inc.source)+occLabel;
      return '<div class="cal-bill-dot" style="background:'+sc+'28;color:'+sc+';border:1.5px solid '+sc+'66;font-weight:800"'
        +' title="Income: '+inc.source+' '+usd(occ.amount)+' · '+status+'"'
        +' onclick="event.stopPropagation();setBillView(\'list\');setTimeout(()=>setBillSort(\'date\'),50)">'
        +'$ '+label+'</div>';
    }).join('');

    cells += `<div class="cal-day${isToday?' today':''}">
      <div class="cal-day-num">${d}</div>
      ${incomeDots}${billDots}
    </div>`;
  }

  // Trailing empty cells to complete grid
  const total = firstDay + daysInMonth;
  const trailing = total%7===0 ? 0 : 7-(total%7);
  for(let i=0; i<trailing; i++){
    cells += '<div class="cal-day other-month"></div>';
  }

  grid.innerHTML = dayHeaders + cells;
}

// ══════════════════════════════════════════════════════════════
// FEATURE 6: SAVINGS GOALS
// ══════════════════════════════════════════════════════════════

function openModal_goal(){
  $('goal-modal-title').textContent = 'Add Savings Goal';
  $('g-id').value=''; $('g-name').value=''; $('g-target').value='';
  $('g-date').value=''; $('g-notes').value=''; $('g-saved').value='0';
  const sel = $('g-account');
  if(sel){
    sel.innerHTML = '<option value="">-- No account linked --</option>'
      + (data.accounts||[]).map(a=>`<option value="${a.id}">${acTypeIcon[a.type]||''} ${a.name} (${usd(a.balance)})</option>`).join('');
  }
  $('modal-goal').classList.add('open');
}

function openEditGoal(id){
  const g = (data.goals||[]).find(x=>x.id===id); if(!g)return;
  $('goal-modal-title').textContent = 'Edit Goal';
  $('g-id').value=g.id; $('g-name').value=g.name; $('g-target').value=g.target;
  $('g-date').value=g.date||''; $('g-notes').value=g.notes||'';
  $('g-saved').value=g.saved||0;
  const sel = $('g-account');
  if(sel){
    sel.innerHTML = '<option value="">-- No account linked --</option>'
      + (data.accounts||[]).map(a=>`<option value="${a.id}">${acTypeIcon[a.type]||''} ${a.name} (${usd(a.balance)})</option>`).join('');
    sel.value = g.accountId||'';
  }
  $('modal-goal').classList.add('open');
}

function saveGoal(){
  const name   = $('g-name').value.trim();
  const target = parseFloat($('g-target').value)||0;
  const date   = $('g-date').value;
  const notes  = $('g-notes').value.trim();
  const acId   = parseInt($('g-account').value)||0;
  const saved  = parseFloat($('g-saved').value)||0;
  if(!name||!target){ showToast('Enter a name and target amount','error'); return; }

  if(!data.goals) data.goals=[];
  const eid = parseInt($('g-id').value);
  const item = {id:eid||Date.now(), name, target, date, notes, accountId:acId, saved, createdAt:eid?undefined:today()};
  if(eid) item.createdAt = (data.goals.find(g=>g.id===eid)||{}).createdAt;
  data.goals = eid ? data.goals.map(g=>g.id===eid?item:g) : [...data.goals, item];
  closeModal('goal'); saveData(); renderSections('networth');
  showToast(eid?'Goal updated!':'Goal added!');
}

function renderGoals(){
  const el = $('goals-list');
  if(!el) return;
  if(!(data.goals||[]).length){
    el.innerHTML = emptyState('🎯','No savings goals yet',
      'Set a goal - emergency fund, vacation, down payment - and track your progress.','+ Add Goal',"openModal('goal')");
    return;
  }
  const now = new Date();
  el.innerHTML = (data.goals||[]).map(g=>{
    // Get saved amount - use linked account balance if set, else manual
    const acc = (data.accounts||[]).find(a=>a.id===g.accountId);
    const saved = acc ? Math.min(acc.balance, g.target) : (g.saved||0);
    const pct = g.target>0 ? Math.min(100, Math.round(saved/g.target*100)) : 0;
    const remaining = Math.max(0, g.target-saved);
    const isComplete = saved >= g.target;

    // Monthly contribution needed
    let monthlyNote = '';
    if(!isComplete && g.date){
      const months = Math.max(1, Math.round((new Date(g.date)-now)/2592000000));
      const monthly = parseFloat((remaining/months).toFixed(2));
      monthlyNote = `Save ${usd(monthly)}/mo to reach goal`;
    }

    // Target date display
    const dateStr = g.date
      ? new Date(g.date+'T12:00:00').toLocaleDateString('en-US',{month:'short',year:'numeric'})
      : '';

    // Circular ring
    const r=28, circ=2*Math.PI*r;
    const filled=circ*(1-pct/100);
    const ringColor=isComplete?'#22c55e':pct>=80?'#f59e0b':'#5070f0';

    const goalId='goal'+g.id;
    const goalCardHtml = `<div class="goal-card" style="border-left:3px solid ${ringColor};border-color:${ringColor}" onclick="toggleCardExpand('${goalId}')">
      <div class="goal-header">
        <div>
          <div class="goal-name">🎯 ${g.name}</div>
          <div class="goal-meta">${dateStr?'By '+dateStr:'No deadline'}${acc?' · '+acc.name:''}</div>
          ${g.notes?`<div class="goal-meta" style="font-style:italic">${g.notes}</div>`:''}
        </div>
        <div class="goal-amounts" style="display:flex;align-items:center;gap:8px">
          <div><div class="goal-saved">${usd(saved)}</div><div class="goal-target">of ${usd(g.target)}</div></div>
          <span id="cchev-${goalId}" style="color:var(--muted);font-size:11px">&#9662;</span>
        </div>
      </div>
      <div class="goal-ring-wrap">
        <svg class="goal-ring" width="72" height="72" viewBox="0 0 72 72">
          <circle cx="36" cy="36" r="${r}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="6"/>
          <circle cx="36" cy="36" r="${r}" fill="none" stroke="${ringColor}" stroke-width="6"
            stroke-dasharray="${circ}" stroke-dashoffset="${filled}"
            stroke-linecap="round" transform="rotate(-90 36 36)"
            style="transition:stroke-dashoffset .6s ease"/>
          <text x="36" y="40" text-anchor="middle" font-size="13" font-weight="800" fill="currentColor" style="fill:var(--text)">${pct}%</text>
        </svg>
        <div class="goal-ring-info">
          <div class="goal-ring-pct">${isComplete?'🎉 Done!':usd(remaining)+' to go'}</div>
          <div class="goal-ring-sub">${isComplete?'Goal reached!':monthlyNote||pct+'% saved'}</div>
        </div>
      </div>
      <div id="cact-${goalId}" style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:wrap;gap:6px">
        <button class="btn btn-secondary btn-sm" onclick="event.stopPropagation();openEditGoal(${g.id})">Edit</button>
        <button class="btn btn-danger btn-sm" onclick="event.stopPropagation();deleteItem('goals',${g.id})">&#x2715;</button>
      </div>
    </div>`;
    return '<div style="margin-bottom:11px">'+goalCardHtml+'</div>';
  }).join('');
}



// ══════════════════════════════════════════════════════════════
// BANK RECONCILIATION
// ══════════════════════════════════════════════════════════════

let _reconAccountId = null;

function openReconcile(id){
  const a = (data.accounts||[]).find(x=>x.id===id);
  if(!a) return;
  _reconAccountId = id;

  $('recon-account-id').value = id;
  $('recon-account-name').textContent = (acTypeIcon[a.type]||'') + ' ' + a.name;
  $('recon-bank-bal').value = '';
  $('recon-summary').style.display = 'none';
  $('recon-analyze-btn').style.display = 'none';
  $('recon-step2').style.display = 'none';
  $('recon-step1').style.display = 'block';
  $('modal-recon').classList.add('open');
}

function updateReconDiff(){
  const id = _reconAccountId;
  const a = (data.accounts||[]).find(x=>x.id===id);
  if(!a) return;
  const bankBal = parseFloat($('recon-bank-bal').value);
  if(isNaN(bankBal)){
    $('recon-summary').style.display='none';
    $('recon-analyze-btn').style.display='none';
    return;
  }

  const appBal = a.balance||0;
  const diff   = parseFloat((bankBal - appBal).toFixed(2));

  $('recon-app-bal').textContent    = usd(appBal);
  $('recon-bank-display').textContent = usd(bankBal);

  const diffEl = $('recon-diff-display');
  if(diff===0){
    diffEl.textContent   = 'None - perfectly balanced!';
    diffEl.className     = 'recon-diff-zero';
  } else {
    diffEl.textContent   = (diff>0?'+':'')+usd(diff);
    diffEl.className     = diff>0?'recon-diff-pos':'recon-diff-neg';
  }

  $('recon-summary').style.display   = 'block';
  $('recon-analyze-btn').style.display = 'block';
  $('recon-analyze-btn').textContent  = diff===0
    ? '✓ Confirm Reconciliation'
    : 'Analyze Difference';
}

function runReconAnalysis(){
  const id     = _reconAccountId;
  const a      = (data.accounts||[]).find(x=>x.id===id);
  if(!a) return;
  const bankBal = parseFloat($('recon-bank-bal').value)||0;
  const diff    = parseFloat((bankBal - (a.balance||0)).toFixed(2));

  // Perfect balance - skip analysis
  if(diff===0){ confirmReconcile(); return; }

  // ── Pattern-match for likely missing transactions ─────────
  const suggestions = [];
  const now = new Date();
  const thisMonth = today().slice(0,7);

  // 1. Bills marked Paid/Scheduled this month but no matching debit transaction on this account
  data.bills.forEach(b=>{
    if(b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo') return;
    if(b.status!=='Paid'&&b.status!=='Scheduled') return;
    const billMonth = b.dueDate?b.dueDate.slice(0,7):'';
    if(billMonth!==thisMonth) return;
    // Check if a payment transaction exists for this bill on this account this month
    const hasTxn = data.transactions.some(t=>
      t.accountId===id &&
      t.date&&t.date.slice(0,7)===thisMonth &&
      t.amount===b.amount &&
      (t.type==='Bill Payment'||t.description.toLowerCase().includes(b.name.toLowerCase()))
    );
    if(!hasTxn){
      suggestions.push({
        desc: b.name+' payment',
        sub: 'Bill marked '+b.status+' but no debit found on this account',
        amount: b.amount,
        type: 'debit'
      });
    }
  });

  // 2. Income entries this month with deposit to this account but no matching credit
  data.income.forEach(i=>{
    if(i.accountId!==id) return;
    const incMonth = i.date?i.date.slice(0,7):'';
    if(incMonth!==thisMonth) return;
    const hasTxn = data.transactions.some(t=>
      t.accountId===id &&
      t.date&&t.date.slice(0,7)===thisMonth &&
      t.type==='Income' &&
      Math.abs(t.amount - getEffectiveIncome(i, now.getFullYear(), now.getMonth())) < 1
    );
    if(!hasTxn){
      const eff = getEffectiveIncome(i, now.getFullYear(), now.getMonth());
      suggestions.push({
        desc: i.source+' deposit',
        sub: 'Income entry found but no matching deposit transaction',
        amount: eff,
        type: 'credit'
      });
    }
  });

  // 3. Scheduled bills auto-processed this month
  data.transactions.filter(t=>
    t.accountId===id &&
    t.date&&t.date.slice(0,7)===thisMonth &&
    t.description&&t.description.includes('auto-processed')
  ).forEach(t=>{
    suggestions.push({
      desc: t.description,
      sub: 'Auto-processed payment - verify it cleared your bank',
      amount: t.amount,
      type: 'debit'
    });
  });

  // 4. Large round-number gap hints
  if(Math.abs(diff)>=5 && Math.abs(diff)<=50 && Math.round(diff)===diff){
    suggestions.push({
      desc: 'Bank fee or small charge',
      sub: usd(Math.abs(diff))+' is a common bank fee or rounding amount',
      amount: Math.abs(diff),
      type: diff<0?'debit':'credit'
    });
  }

  // Build suggestions HTML
  const suggWrap = $('recon-suggestions');
  if(suggestions.length){
    suggWrap.innerHTML = `
      <div class="recon-suggestion-title">Possible explanations (${suggestions.length} found)</div>
      ${suggestions.map(s=>`
        <div class="recon-suggestion-item">
          <div class="rsi-left">
            <div class="rsi-desc">${s.type==='debit'?'&#8595;':'&#8593;'} ${s.desc}</div>
            <div class="rsi-sub">${s.sub}</div>
          </div>
          <div class="rsi-amount">${s.type==='debit'?'-':'+'} ${usd(s.amount)}</div>
        </div>`).join('')}`;
  } else {
    suggWrap.innerHTML = `<div class="recon-suggestion-title">No obvious patterns found</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:10px">
        Log an adjustment below to close the gap and mark this account reconciled.
      </div>`;
  }

  // Pre-fill adjustment amount with the difference
  const adjHint = $('recon-adj-hint');
  if(adjHint) adjHint.textContent = diff<0
    ? `App shows ${usd(Math.abs(diff))} more than your bank. Log a debit adjustment to match.`
    : `Your bank shows ${usd(diff)} more than the app. Log a credit adjustment to match.`;

  const adjAuto = $('recon-adj-auto');
  if(adjAuto) adjAuto.textContent = '(auto-filled: '+usd(Math.abs(diff))+')';

  $('recon-adj-amount').value = Math.abs(diff).toFixed(2);

  $('recon-step1').style.display = 'none';
  $('recon-step2').style.display = 'block';
}

function confirmReconcile(){
  const id      = _reconAccountId;
  const a       = (data.accounts||[]).find(x=>x.id===id);
  if(!a) return;
  const bankBal  = parseFloat($('recon-bank-bal').value)||0;
  const diff     = parseFloat((bankBal - (a.balance||0)).toFixed(2));
  const adjAmt   = parseFloat($('recon-adj-amount').value)||0;
  const reason   = $('recon-adj-reason')?$('recon-adj-reason').value:'Unknown';

  // Apply adjustment if non-zero and step2 was shown
  if($('recon-step2').style.display!=='none' && adjAmt>0){
    adjustAccountBalance(id, diff); // bring app balance in line with bank
    data.transactions.push({
      id: Date.now(),
      description: 'Reconciliation adjustment: '+reason,
      amount: parseFloat(diff.toFixed(2)), // signed: positive = added, negative = removed
      type: 'Reconciliation',
      date: today(),
      accountId: id,
      methodLabel: a.name,
      category: 'Reconciliation'
    });
  } else if(diff!==0){
    // Direct confirm without step2 - still adjust
    adjustAccountBalance(id, diff);
    data.transactions.push({
      id: Date.now(),
      description: 'Reconciliation - balance confirmed',
      amount: 0,
      type: 'Reconciliation',
      date: today(),
      accountId: id,
      methodLabel: a.name
    });
  }

  // Mark account as reconciled
  a.lastReconciled    = today();
  a.lastReconciledBal = bankBal;

  closeModal('recon');
  saveData(); renderSections('networth','txns');
  showToast('Account reconciled!');
}



// ══════════════════════════════════════════════════════════════
// FEATURE: SPENDING TRENDS BY CATEGORY
// ══════════════════════════════════════════════════════════════

let _trendCat = null; // selected category, null = all
let _puTags   = []; // working set for purchase modal











// ══════════════════════════════════════════════════════════════
// FEATURE 4: SPENDING TRENDS - ENHANCED
// ══════════════════════════════════════════════════════════════

let _trendCat2 = null; // second category for comparison

function getCategoryTotal(cat, monthStr){
  const txnTotal = data.transactions
    .filter(t=>t.category===cat && t.type==='Purchase' && t.date && t.date.slice(0,7)===monthStr)
    .reduce((s,t)=>s+t.amount, 0);
  const expTotal = data.expenses
    .filter(e=>e.category===cat && e.date && e.date.slice(0,7)===monthStr)
    .reduce((s,e)=>s+e.amount, 0);
  return parseFloat((txnTotal+expTotal).toFixed(2));
}

function renderSpendingTrends(){
  const el = $('trends-wrap');
  if(!el) return;

  const months = parseInt($('chart-months')?$('chart-months').value:6)||6;

  // All categories from transactions + expenses
  const allCats = [...new Set([
    ...data.transactions.filter(t=>t.category&&t.type==='Purchase').map(t=>t.category),
    ...data.expenses.map(e=>e.category).filter(Boolean)
  ])].sort();

  if(!allCats.length){
    el.innerHTML = '<div style="font-size:13px;color:var(--muted);text-align:center;padding:20px">No categorized spending found. Add categories to your transactions.</div>';
    return;
  }

  if(!_trendCat || !allCats.includes(_trendCat)) _trendCat = allCats[0];

  // Build month buckets for primary + optional compare category
  const now = new Date();
  const buckets = [];
  for(let i=months-1; i>=0; i--){
    const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
    const yr = d.getFullYear(), mo = d.getMonth();
    const label = d.toLocaleString('default',{month:'short', year:'2-digit'});
    const monthStr = `${yr}-${String(mo+1).padStart(2,'0')}`;
    const total1 = getCategoryTotal(_trendCat, monthStr);
    const total2 = _trendCat2 ? getCategoryTotal(_trendCat2, monthStr) : null;
    buckets.push({label, total:total1, total2, monthStr});
  }

  const vals1   = buckets.map(b=>b.total);
  const vals2   = _trendCat2 ? buckets.map(b=>b.total2||0) : [];
  const maxVal  = Math.max(...vals1, ...vals2, 1);
  const avg1    = parseFloat((vals1.reduce((s,v)=>s+v,0)/vals1.length).toFixed(2));
  const avg2    = _trendCat2 ? parseFloat((vals2.reduce((s,v)=>s+v,0)/vals2.length).toFixed(2)) : null;
  const highest = buckets.reduce((a,b)=>b.total>a.total?b:a);

  // Month-over-month change for most recent month
  const lastTotal  = vals1[vals1.length-1];
  const prevTotal  = vals1[vals1.length-2]||0;
  const momChange  = prevTotal>0 ? parseFloat(((lastTotal-prevTotal)/prevTotal*100).toFixed(1)) : null;
  const momBadge   = momChange===null ? ''
    : momChange===0 ? `<span class="trend-change-badge trend-change-flat">Flat</span>`
    : momChange>0   ? `<span class="trend-change-badge trend-change-up">+${momChange}% vs prev mo</span>`
    :                 `<span class="trend-change-badge trend-change-down">${momChange}% vs prev mo</span>`;

  // Category pills - primary
  const catPills = allCats.map(c=>`
    <button class="trend-cat-btn${c===_trendCat?' active':''}"
      onclick="_trendCat='${c}';renderSpendingTrends()">
      ${c}
    </button>`).join('');

  // Compare select
  const compareOpts = ['<option value="">-- Compare with --</option>']
    .concat(allCats.filter(c=>c!==_trendCat).map(c=>
      `<option value="${c}"${c===_trendCat2?' selected':''}>${c}</option>`
    )).join('');

  // Bar rows
  const bars = buckets.map((b,i)=>{
    const w1 = maxVal>0 ? Math.round(b.total/maxVal*100) : 0;
    const w2 = (_trendCat2&&maxVal>0) ? Math.round((b.total2||0)/maxVal*100) : 0;
    const isHighest = b.total===highest.total && b.total>0;
    const barColor = isHighest?'var(--red)':b.total>avg1?'var(--yellow)':'var(--accent)';

    // MoM badge on bars
    const prevB = buckets[i-1];
    const barMom = (prevB&&prevB.total>0&&b.total>0)
      ? parseFloat(((b.total-prevB.total)/prevB.total*100).toFixed(0)) : null;
    const barMomStr = barMom===null?''
      : `<span style="font-size:9px;color:${barMom>0?'var(--red)':'var(--green)'};margin-left:4px">${barMom>0?'+':''}${barMom}%</span>`;

    return `<div class="trend-bar-row">
      <div class="trend-bar-label">${b.label}</div>
      <div style="flex:1">
        <div class="trend-bar-bg">
          <div class="trend-bar-fill" style="width:${w1}%;background:${barColor}">
            ${w1>20?`<div class="trend-bar-val">${usd(b.total)}</div>`:''}
          </div>
          ${w1<=20&&b.total>0?`<span style="font-size:11px;color:var(--muted);margin-left:${w1+1}%">${usd(b.total)}${barMomStr}</span>`:''}
          ${b.total===0?`<span style="font-size:11px;color:var(--border2);padding-left:8px">$0</span>`:''}
        </div>
        ${_trendCat2&&b.total2>0?`<div class="trend-bar-compare" style="width:${w2}%;background:rgba(59,130,246,.6);max-width:100%"></div>`:''}
      </div>
      ${w1>20?barMomStr:''}
    </div>`;
  }).join('');

  // Summary stats
  const trendDir = vals1[vals1.length-1] > vals1[0] ? 'up' : 'down';
  const trendPct = vals1[0]>0 ? parseFloat(((vals1[vals1.length-1]-vals1[0])/vals1[0]*100).toFixed(1)) : null;

  el.innerHTML = `
    <div style="margin-bottom:12px">
      <div style="font-size:11px;color:var(--muted);font-weight:700;text-transform:uppercase;
        letter-spacing:.5px;margin-bottom:6px">Primary Category ${momBadge}</div>
      <div class="trends-cat-select">${catPills}</div>
    </div>
    <div class="trend-compare-row">
      <span class="trend-compare-label">Compare with:</span>
      <select style="background:var(--surface);border:1px solid var(--border2);border-radius:8px;
        padding:5px 10px;color:var(--text);font-size:12px;flex:1"
        onchange="_trendCat2=this.value||null;renderSpendingTrends()">
        ${compareOpts}
      </select>
      ${_trendCat2?`<span style="display:inline-block;width:16px;height:4px;background:rgba(59,130,246,.6);border-radius:2px"></span> ${_trendCat2}`:''}
    </div>
    <div style="margin-bottom:10px">${bars}</div>
    <div class="trend-avg-line">
      <span class="txt-muted-sm">Avg: <strong>${usd(avg1)}/mo</strong>${_trendCat2?` &nbsp;|&nbsp; ${_trendCat2} avg: <strong>${usd(avg2)}/mo</strong>`:''}</span>
    </div>
    <div class="trend-summary">
      <div class="trend-stat">
        <div class="trend-stat-label">Avg / month</div>
        <div class="trend-stat-val">${usd(avg1)}</div>
      </div>
      <div class="trend-stat">
        <div class="trend-stat-label">Highest</div>
        <div class="trend-stat-val" class="txt-red">${usd(highest.total)}<div style="font-size:9px;color:var(--muted)">${highest.label}</div></div>
      </div>
      <div class="trend-stat">
        <div class="trend-stat-label">${months}-mo trend</div>
        <div class="trend-stat-val" style="color:${trendDir==='up'?'var(--red)':'var(--green)'}">
          ${trendPct!==null?(trendDir==='up'?'+':'')+trendPct+'%':'N/A'}
        </div>
      </div>
    </div>`;
}

// ══════════════════════════════════════════════════════════════
// FEATURE 8: NOTES & TAGS - ENHANCED
// ══════════════════════════════════════════════════════════════

let _activeTxnTagFilter = null;



function getAllTagsForMonth(monthStr){
  return [...new Set(
    data.transactions
      .filter(t=>t.tags&&t.tags.length&&t.date&&t.date.slice(0,7)===monthStr)
      .flatMap(t=>t.tags)
  )].sort();
}

function renderTagFilterStrip(){
  const strip = $('tag-filter-strip');
  if(!strip) return;
  const tags = getAllTagsForMonth(txnMonth);
  if(!tags.length){ strip.style.display='none'; return; }
  strip.style.display='flex';
  strip.innerHTML = `<span style="font-size:10px;color:var(--muted);padding:4px 2px;flex-shrink:0">Filter:</span>`
    + tags.map(tag=>`
    <button class="tag-filter-chip${_activeTxnTagFilter===tag?' active':''}"
      onclick="setTagFilter('${tag}')">
      #${tag}
    </button>`).join('')
    + (_activeTxnTagFilter?`<button class="tag-filter-chip" style="border-color:var(--red);color:var(--red)"
      onclick="setTagFilter(null)">&#x2715; Clear</button>`:'');
}

function setTagFilter(tag){
  _activeTxnTagFilter = tag;
  renderTxns();
}



// ══════════════════════════════════════════════════════════════
// RECURRING AUTO-LOG
// ══════════════════════════════════════════════════════════════

const AUTO_LOG_KEY = 'financeOS_autoLogMonth';

function toggleAutoLogExpense(){
  const chk = $('e-autolog');
  const wrap = $('autolog-account-wrap');
  if(!chk||!wrap) return;
  if(document.activeElement !== chk) chk.checked = !chk.checked;
  wrap.style.display = chk.checked ? 'block' : 'none';
  if(chk.checked) populateAutoLogAccountSelect('e-autolog-account');
}

function toggleAutoLogBill(){
  const chk = $('b-autolog');
  const wrap = $('b-autolog-account-wrap');
  if(!chk||!wrap) return;
  if(document.activeElement !== chk) chk.checked = !chk.checked;
  wrap.style.display = chk.checked ? 'block' : 'none';
  if(chk.checked) populateAutoLogAccountSelect('b-autolog-account');
}

function toggleBillPromo(){
  const chk=$('b-promo-check');
  if(!chk) return;
  chk.checked=!chk.checked;
  if($('b-promo-fields')) $('b-promo-fields').style.display=chk.checked?'block':'none';
}
function setBillPromoFields(b){
  const has=!!(b&&b.promoEndDate);
  if($('b-promo-check')) $('b-promo-check').checked=has;
  if($('b-promo-fields')) $('b-promo-fields').style.display=has?'block':'none';
  if($('b-promo-end')) $('b-promo-end').value=has?b.promoEndDate:'';
  if($('b-promo-rapr')) $('b-promo-rapr').value=has&&b.regularApr!=null?b.regularApr:'';
}

function toggleSpendingCard(){
  const chk = $('b-spending-card');
  if(!chk) return;
  if(document.activeElement !== chk) chk.checked = !chk.checked;
}

function onBillRecurChange(){
  const rec = $('b-recur').value;
  const wrap = $('b-autolog-wrap');
  if(wrap) wrap.style.display = (rec && rec!=='No') ? 'block' : 'none';
}

function populateAutoLogAccountSelect(selId){
  const sel = $(selId);
  if(!sel) return;
  const accs = data.accounts||[];
  sel.innerHTML = '<option value="">-- Select account --</option>'
    + accs.map(a=>`<option value="${a.id}"${a.isDefault?' selected':''}>${acTypeIcon[a.type]||''} ${a.name} (${usd(a.balance)})</option>`).join('');
}

// ── Wire auto-log fields into openModal for expense ──────────
// Reset auto-log fields when expense modal opens (handled in openModal patch below)












// ── MAIN AUTO-LOG RUNNER ──────────────────────────────────────
function resetStaleExpensePaid(){
  const thisMonth=today().slice(0,7);
  data.expenses.forEach(e=>{ if(e.paidMonth&&e.paidMonth!==thisMonth) e.paidMonth=null; });
}

function runAutoLog(){
  const currentMonth = today().slice(0,7);
  const lastRun = localStorage.getItem(AUTO_LOG_KEY);
  if(lastRun === currentMonth) return; // Already ran this month

  const logged = [];
  const now = new Date();

  // ── Auto-log recurring expenses ──────────────────────────
  (data.expenses||[]).forEach(e=>{
    if(!e.autoLog || !e.autoLogAccountId) return;
    if(!e.frequency || e.frequency==='One-time') return;

    // Check if already logged this month
    const alreadyLogged = data.transactions.some(tx=>
      tx.autoLogRef === e.id &&
      tx.date && tx.date.slice(0,7) === currentMonth
    );
    if(alreadyLogged) return;

    const amt = parseFloat(e.amount)||0;
    if(!amt) return;

    // Deduct from account
    adjustAccountBalance(e.autoLogAccountId, -amt);

    // Log transaction
    data.transactions.push({
      id: Date.now()+Math.random(),
      description: e.description || e.category,
      amount: amt,
      type: 'Bill Payment',
      date: today(),
      accountId: e.autoLogAccountId,
      category: e.category,
      methodLabel: (data.accounts||[]).find(a=>a.id===e.autoLogAccountId)?.name||'',
      autoLogRef: e.id,
      note: 'Auto-logged'
    });

    logged.push({ name: e.description||e.category, amount: amt, type:'expense' });
  });

  // ── Auto-log recurring bills (non-debt only) ──────────────
  (data.bills||[]).forEach(b=>{
    if(!b.autoLog || !b.autoLogAccountId) return;
    if(b.recurring==='No' || !b.recurring) return;
    if(b.btype==='creditcard'||b.btype==='loan'||b.btype==='promo') return;

    // Check if already logged this month
    const alreadyLogged = data.transactions.some(tx=>
      tx.autoLogRef === b.id &&
      tx.date && tx.date.slice(0,7) === currentMonth
    );
    if(alreadyLogged) return;

    const amt = parseFloat(b.amount)||0;
    if(!amt) return;

    // Deduct from account
    adjustAccountBalance(b.autoLogAccountId, -amt);

    // Mark bill as Paid and advance due date for next cycle
    b.status = 'Paid';
    if(b.dueDate && b.recurring && b.recurring!=='One-time'){
      const dd=new Date(b.dueDate+'T12:00:00');
      if(b.recurring==='Monthly')   dd.setMonth(dd.getMonth()+1);
      else if(b.recurring==='Weekly')    dd.setDate(dd.getDate()+7);
      else if(b.recurring==='Bi-weekly') dd.setDate(dd.getDate()+14);
      else if(b.recurring==='Quarterly') dd.setMonth(dd.getMonth()+3);
      else if(b.recurring==='Annually')  dd.setFullYear(dd.getFullYear()+1);
      b.dueDate = dd.toISOString().split('T')[0];
    }

    // Log transaction
    data.transactions.push({
      id: Date.now()+Math.random(),
      description: b.name+' payment',
      amount: amt,
      type: 'Bill Payment',
      date: today(),
      accountId: b.autoLogAccountId,
      methodLabel: (data.accounts||[]).find(a=>a.id===b.autoLogAccountId)?.name||'',
      autoLogRef: b.id,
      note: 'Auto-logged'
    });

    logged.push({ name: b.name, amount: amt, type:'bill' });
  });

  if(logged.length){
    // Store notification for the notification center
    const total = logged.reduce((s,l)=>s+l.amount,0);
    localStorage.setItem('financeOS_autoLogNotify', JSON.stringify({
      month: currentMonth,
      count: logged.length,
      total,
      items: logged.slice(0,5).map(l=>l.name)
    }));
    saveData();
  }

  localStorage.setItem(AUTO_LOG_KEY, currentMonth);
}

// ── AUTO-LOG BANNER DISMISS (banner renders via notification center) ──
function dismissAutoLogBanner(){
  localStorage.removeItem('financeOS_autoLogNotify');
  renderNotificationCenter();
}


// ══════════════════════════════════════════════════════════════
// NOTIFICATION CENTER
// ══════════════════════════════════════════════════════════════

function buildNotifications(){
  const notifs=[];
  const navTarget={
    bills:"show('bills',document.querySelector('[data-section=bills]'))",
    debt:"show('debt',document.querySelector('[data-section=debt]'))",
    cards:"show('cards',document.querySelector('[data-section=cards]'))",
    insights:"showSub('insights','insights')",
  };

  // ── Alerts from buildAlerts() ─────────────────────────────
  buildAlerts().forEach((a,i)=>{
    notifs.push({
      id:'alert-'+i,
      group: a.color==='#ef4444'?'urgent':'warning',
      icon:a.icon, color:a.color, msg:a.msg,
      action: navTarget[a.section]||'',
      dismissable:false
    });
  });

  // ── Auto-processed payments ────────────────────────────────
  try{
    const raw=localStorage.getItem('financeOS_autoProcessNotify');
    if(raw){
      const n=JSON.parse(raw);
      notifs.push({
        id:'autoprocess', group:'info',
        icon:'✅', color:'var(--green)',
        msg:n.count+' payment'+(n.count>1?'s':'')+' auto-processed today',
        sub:'Tap Bills & Payments to review',
        action:navTarget.bills,
        dismissable:true, dismissFn:"dismissAutoProcess()"
      });
    }
  }catch(e){}

  // ── Bill reset ─────────────────────────────────────────────
  try{
    const raw=localStorage.getItem('financeOS_billResetNotify');
    if(raw){
      const n=JSON.parse(raw);
      const mo=new Date(n.month+'-15').toLocaleString('default',{month:'long',year:'numeric'});
      notifs.push({
        id:'billreset', group:'info',
        icon:'📅', color:'var(--blue)',
        msg:n.count+' bill'+(n.count>1?'s':'')+' reset to Pending for '+mo,
        sub:n.names.join(', ')+(n.count>3?' +more':''),
        action:navTarget.bills,
        dismissable:true, dismissFn:"dismissBillResetBanner()"
      });
    }
  }catch(e){}

  // ── Auto-log ───────────────────────────────────────────────
  try{
    const raw=localStorage.getItem('financeOS_autoLogNotify');
    if(raw){
      const n=JSON.parse(raw);
      const mo=new Date(n.month+'-15').toLocaleString('default',{month:'long',year:'numeric'});
      notifs.push({
        id:'autolog', group:'info',
        icon:'🔄', color:'var(--green)',
        msg:'Auto-logged '+n.count+' payment'+(n.count>1?'s':'')+' for '+mo,
        sub:n.items.join(', ')+(n.count>5?' +more':'')+'  —  Total: '+usd(n.total),
        action:navTarget.bills,
        dismissable:true, dismissFn:"dismissAutoLogBanner()"
      });
    }
  }catch(e){}

  // ── Pending transfers ──────────────────────────────────────
  (data._pendingTransfers||[]).filter(t=>t.completionDate>=today()).forEach(t=>{
    notifs.push({
      id:'transfer-'+t.date, group:'info',
      icon:'⏳', color:'var(--yellow)',
      msg:usd(t.amount)+' transfer to '+t.destName,
      sub:'Completes ~'+fmtDate(t.completionDate),
      action:'',
      dismissable:true, dismissFn:`dismissTransfer('${t.date}')`
    });
  });

  return notifs;
}

function renderNotificationCenter(){
  const notifs=buildNotifications();
  const badge=$('mobile-bell-badge');
  if(badge) badge.style.display=notifs.length>0?'block':'none';
}

function openNotifDrawer(){
  const notifs=buildNotifications();
  const content=$('notif-drawer-content');
  const dismissAll=$('notif-dismiss-all');
  if(!content) return;

  // Show/hide dismiss all based on whether any are dismissable
  const hasDismissable=notifs.some(n=>n.dismissable);
  if(dismissAll) dismissAll.style.display=hasDismissable?'inline-flex':'none';

  if(!notifs.length){
    content.innerHTML=`<div class="nc-empty">
      <div class="nc-empty-icon">🎉</div>
      <div class="nc-empty-title">You're all caught up!</div>
      <div class="nc-empty-sub">No alerts or notifications right now.</div>
    </div>`;
    $('notif-drawer-overlay').classList.add('open');
    return;
  }

  const groups=[
    {key:'urgent', label:'🚨 Action Required', color:'#ef4444'},
    {key:'warning', label:'⚠️ Coming Up', color:'#f59e0b'},
    {key:'info', label:'ℹ️ Info', color:'var(--muted)'},
  ];

  let html='';
  groups.forEach(g=>{
    const items=notifs.filter(n=>n.group===g.key);
    if(!items.length) return;
    html+=`<div class="nc-group-header" style="color:${g.color}">${g.label}</div>`;
    items.forEach(item=>{
      const bg=item.color.startsWith('#')?item.color+'18':item.color.replace('var(','').replace(')','');
      const border=item.color.startsWith('#')?item.color+'44':item.color;
      html+=`<div class="nc-item" style="background:${item.color.startsWith('#')?item.color+'12':'rgba(255,255,255,.04)'};border-color:${item.color.startsWith('#')?item.color+'33':item.color};"
        onclick="${item.action?item.action+';closeNotifDrawer()':''}">
        <div class="nc-item-icon">${item.icon}</div>
        <div class="nc-item-body">
          <div class="nc-item-msg">${item.msg}</div>
          ${item.sub?`<div class="nc-item-sub">${item.sub}</div>`:''}
        </div>
        <div class="nc-item-actions">
          ${item.action?`<div class="nc-chevron">›</div>`:''}
          ${item.dismissable?`<button class="nc-dismiss" onclick="event.stopPropagation();${item.dismissFn};closeNotifDrawer()" title="Dismiss">✕</button>`:''}
        </div>
      </div>`;
    });
  });

  content.innerHTML=html;
  $('notif-drawer-overlay').classList.add('open');
}

function closeNotifDrawer(){
  const overlay=$('notif-drawer-overlay');
  if(overlay) overlay.classList.remove('open');
  renderNotificationCenter();
}

function dismissAutoProcess(){
  localStorage.removeItem('financeOS_autoProcessNotify');
  renderNotificationCenter();
}

function dismissAllNotifs(){
  localStorage.removeItem('financeOS_billResetNotify');
  localStorage.removeItem('financeOS_autoLogNotify');
  localStorage.removeItem('financeOS_autoProcessNotify');
  data._pendingTransfers=[];
  saveData();
  closeNotifDrawer();
}




// ── CASH FLOW CHART ───────────────────────────────────────────
// Shared date walker for non-monthly recurrences, used to project a bill/expense's
// occurrences into an arbitrary month (mirrors the logic the Money tab already
// uses in projectedBillDate/projectedExpenseDate, but callable from anywhere).
function _cfStepDate(dateStr, recurring, forward){
  const d=new Date(dateStr+'T12:00:00');
  const dir=forward?1:-1;
  if(recurring==='Weekly')         d.setDate(d.getDate()+(7*dir));
  else if(recurring==='Bi-weekly') d.setDate(d.getDate()+(14*dir));
  else if(recurring==='Quarterly') d.setMonth(d.getMonth()+(3*dir));
  else if(recurring==='Yearly'||recurring==='Annually'||recurring==='Annual') d.setFullYear(d.getFullYear()+dir);
  else return null;
  return d.toISOString().split('T')[0];
}
// Does a recurring bill/expense (given its base date + recurrence) land in yr/mo?
function _cfDateInMonth(baseDate, recurring, createdAt, yr, mo){
  if(!baseDate) return false;
  const monthKey=yr+'-'+String(mo+1).padStart(2,'0');
  if(createdAt && monthKey < createdAt.slice(0,7)) return false;
  if(!recurring || recurring==='No' || recurring==='One-time'){
    return baseDate.slice(0,7)===monthKey;
  }
  if(recurring==='Monthly'){
    const startMonth = createdAt ? createdAt.slice(0,7) : baseDate.slice(0,7);
    return monthKey >= startMonth;
  }
  const targetStart=monthKey+'-01';
  const targetEnd=monthKey+'-'+String(new Date(yr,mo+1,0).getDate()).padStart(2,'0');
  let cur=baseDate, steps=0;
  if(cur<targetStart){
    while(cur<targetStart&&steps++<60){ const n=_cfStepDate(cur,recurring,true); if(!n) return false; cur=n; }
  } else if(cur>targetEnd){
    while(cur>targetEnd&&steps++<60){ const n=_cfStepDate(cur,recurring,false); if(!n) return false; cur=n; }
  }
  return cur>=targetStart&&cur<=targetEnd;
}
// A bill's contribution to Money Out for a specific month — prefers the actual
// paid transaction amount for that month (same lookup the Money tab bill cards
// use), falling back to the scheduled/minimum amount if nothing's been paid yet.
// Note: a real payment found for the month always counts, even if the bill's
// *current* balance is now $0 (e.g. it's since been paid off) — otherwise a
// loan's final payoff month would silently vanish from its own history. The
// zero-balance suppression only kicks in as a fallback for months with no
// recorded payment, so it still keeps paid-off debts out of future projections.
// A bill explicitly skipped for a given month (skipMonths) contributes $0 for
// that month too, unless a real payment was made anyway.
function getBillOutForMonth(b, yr, mo){
  if(!(b.amount>0)) return 0;
  if(!_cfDateInMonth(b.dueDate, b.recurring, b.createdAt, yr, mo)) return 0;
  const monthKey=yr+'-'+String(mo+1).padStart(2,'0');
  const paidTxn=data.transactions.find(tx=>
    !tx.extraPayment
    &&(tx.autoLogRef===b.id||(tx.description&&tx.description.startsWith(b.name)))
    &&!/ - (revolving payment|promo:)/.test(tx.description||'')
    &&tx.date&&tx.date.slice(0,7)===monthKey
    &&(tx.type==='Bill Payment'||tx.type==='Debt Payment')
  );
  if(paidTxn) return paidTxn.amount;
  if(b.skipMonths&&b.skipMonths.includes(monthKey)) return 0;
  if(isZeroBalanceDebt(b)) return 0;
  return b.scheduledAmount||b.amount;
}
// An expense's contribution to Money Out for a specific month (recurring expenses
// project forward the same way recurring bills do in the Money tab).
function getExpenseOutForMonth(e, yr, mo){
  if(!(e.amount>0)) return 0;
  const freq=e.frequency==='One-time'?null:e.frequency;
  if(!_cfDateInMonth(e.date, freq, e.createdAt, yr, mo)) return 0;
  return e.amount;
}

function getCashFlowMonths(months, offset){
  offset=offset||0;
  const result=[];
  for(let i=months-1;i>=0;i--){
    const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()-i-offset);
    const yr=d.getFullYear(), mo=d.getMonth();
    const label=d.toLocaleString('default',{month:'short',year:'2-digit'});
    const totalIn=data.income.reduce((s,inc)=>s+getEffectiveIncome(inc,yr,mo),0);
    const totalOut=data.expenses.reduce((s,e)=>s+getExpenseOutForMonth(e,yr,mo),0)
      +data.bills.reduce((s,b)=>s+getBillOutForMonth(b,yr,mo),0);
    result.push({label,totalIn,totalOut,yr,mo});
  }
  return result;
}

function drawCashFlowChart(pts){
  const canvas=$('cf-chart'); if(!canvas) return;
  const W=canvas.parentElement.offsetWidth||0;
  if(W===0){setTimeout(()=>drawCashFlowChart(pts),150);return;}
  const H=220;
  canvas.width=W; canvas.height=H;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,W,H);
  const pad={t:28,r:20,b:36,l:56};
  const cw=W-pad.l-pad.r, ch=H-pad.t-pad.b;
  const maxVal=Math.max(...pts.map(p=>Math.max(p.totalIn,p.totalOut)),1);
  const xStep=cw/(pts.length-1||1);

  canvas._cfPts=pts; canvas._cfPad=pad; canvas._cfH=H;

  // Legend
  ctx.font='10px -apple-system,sans-serif';
  ctx.fillStyle='#22c55e'; ctx.fillRect(pad.l,6,10,8);
  ctx.fillStyle='#777777'; ctx.textAlign='left'; ctx.fillText('Money In',pad.l+13,14);
  ctx.fillStyle='#ef4444'; ctx.fillRect(pad.l+80,6,10,8);
  ctx.fillStyle='#777777'; ctx.fillText('Money Out',pad.l+93,14);

  // Grid lines
  ctx.strokeStyle='#2a2a2a'; ctx.lineWidth=1;
  for(let i=0;i<=4;i++){
    const y=pad.t+ch-(ch*i/4);
    ctx.beginPath(); ctx.moveTo(pad.l,y); ctx.lineTo(pad.l+cw,y); ctx.stroke();
    ctx.fillStyle='#777777'; ctx.font='11px -apple-system,sans-serif';
    ctx.textAlign='right';
    ctx.fillText('$'+(maxVal*i/4>=1000?((maxVal*i/4)/1000).toFixed(0)+'k':(maxVal*i/4).toFixed(0)),pad.l-6,y+4);
  }

  function drawLine(key,color,dash){
    ctx.beginPath(); ctx.strokeStyle=color; ctx.lineWidth=2.5;
    ctx.lineJoin='round'; if(dash) ctx.setLineDash([4,3]);
    pts.forEach((p,i)=>{
      const x=pad.l+i*xStep, y=pad.t+ch-(ch*p[key]/maxVal);
      i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
    });
    ctx.stroke(); ctx.setLineDash([]);
    pts.forEach((p,i)=>{
      const x=pad.l+i*xStep, y=pad.t+ch-(ch*p[key]/maxVal);
      ctx.beginPath(); ctx.arc(x,y,3.5,0,Math.PI*2);
      ctx.fillStyle=color; ctx.fill();
      ctx.strokeStyle='#111111'; ctx.lineWidth=1.5; ctx.stroke();
    });
  }

  // Fill area between lines
  ctx.beginPath();
  pts.forEach((p,i)=>{ const x=pad.l+i*xStep,y=pad.t+ch-(ch*p.totalIn/maxVal); i===0?ctx.moveTo(x,y):ctx.lineTo(x,y); });
  pts.slice().reverse().forEach((p,i)=>{ const x=pad.l+(pts.length-1-i)*xStep,y=pad.t+ch-(ch*p.totalOut/maxVal); ctx.lineTo(x,y); });
  ctx.closePath();
  const grad=ctx.createLinearGradient(0,pad.t,0,pad.t+ch);
  grad.addColorStop(0,'rgba(34,197,94,0.08)'); grad.addColorStop(1,'rgba(239,68,68,0.04)');
  ctx.fillStyle=grad; ctx.fill();

  drawLine('totalOut','#ef4444',false);
  drawLine('totalIn','#22c55e',false);

  // X labels
  pts.forEach((p,i)=>{
    ctx.fillStyle='#777777'; ctx.font='10px -apple-system,sans-serif';
    ctx.textAlign='center';
    ctx.fillText(p.label,pad.l+i*xStep,H-8);
  });

  // Edge chevrons — visual hint that tapping the chart edges pages through months.
  // Right chevron dims when already at the current month (can't page into the future).
  const chevY=pad.t+ch/2;
  const atPresent=_cfMonthOffset<=0;
  ctx.font='700 16px -apple-system,sans-serif'; ctx.textBaseline='middle';
  ctx.fillStyle='rgba(255,255,255,.35)'; ctx.textAlign='left';
  ctx.fillText('\u2039',pad.l-2,chevY);
  ctx.fillStyle=atPresent?'rgba(255,255,255,.12)':'rgba(255,255,255,.35)'; ctx.textAlign='right';
  ctx.fillText('\u203a',pad.l+cw+18,chevY);
  ctx.textBaseline='alphabetic';

  // Touch / click: tapping the left/right edge zones pages the window back/forward
  // by one month; tapping the middle still shows the value tooltip.
  if(!canvas._cfTouchBound){
    canvas._cfTouchBound=true;
    const handler=e=>{
      e.preventDefault();
      const rect=canvas.getBoundingClientRect();
      const tx=(e.touches?e.touches[0].clientX:e.clientX)-rect.left;
      const edgeZone=32;
      const p=canvas._cfPad;
      if(tx < p.l + edgeZone){
        shiftCashFlowChart(1); // further into the past
      } else if(tx > canvas.width - p.r - edgeZone){
        shiftCashFlowChart(-1); // toward the present
      } else {
        cfChartTooltip(canvas,tx);
      }
    };
    canvas.addEventListener('touchstart',handler,{passive:false});
    canvas.addEventListener('click',handler);
  }
}

// Page the cash-flow chart's month window back (dir=1) or forward toward the
// present (dir=-1). Clamped so it can't page into the future or wander too far back.
function shiftCashFlowChart(dir){
  const maxOffset=36;
  _cfMonthOffset=Math.max(0,Math.min(maxOffset,_cfMonthOffset+dir));
  renderCashFlow();
}
function resetCashFlowChart(){
  _cfMonthOffset=0;
  renderCashFlow();
}

function cfChartTooltip(canvas,tapX){
  const pts=canvas._cfPts, pad=canvas._cfPad;
  if(!pts||pts.length<2) return;
  const cw=canvas.width-pad.l-pad.r;
  const xStep=cw/(pts.length-1);
  let nearest=0,minDist=Infinity;
  pts.forEach((p,i)=>{ const d=Math.abs(tapX-(pad.l+i*xStep)); if(d<minDist){minDist=d;nearest=i;} });
  const p=pts[nearest];
  let tip=$('cf-chart-tooltip');
  if(!tip){
    tip=document.createElement('div'); tip.id='cf-chart-tooltip';
    tip.style.cssText='position:absolute;background:var(--surface);border:1px solid var(--border2);border-radius:10px;padding:8px 12px;font-size:12px;pointer-events:none;z-index:10;box-shadow:0 4px 16px rgba(0,0,0,.3);min-width:140px;';
    canvas.parentElement.style.position='relative';
    canvas.parentElement.appendChild(tip);
  }
  const net=p.totalIn-p.totalOut;
  tip.innerHTML='<div style="font-weight:700;color:var(--text);margin-bottom:4px">'+p.label+'</div>'
    +'<div style="color:#22c55e">In: <strong>'+usd(p.totalIn)+'</strong></div>'
    +'<div style="color:#ef4444">Out: <strong>'+usd(p.totalOut)+'</strong></div>'
    +'<div style="color:'+(net>=0?'#22c55e':'#ef4444')+';margin-top:3px;border-top:1px solid var(--border);padding-top:3px">Net: <strong>'+(net>=0?'+':'')+usd(net)+'</strong></div>';
  const xPos=pad.l+(nearest*cw/(pts.length-1));
  tip.style.left=Math.min(xPos,canvas.width-160)+'px';
  tip.style.top=(pad.t-10)+'px';
  setTimeout(()=>{ if(tip)tip.remove(); },2800);
}

// ── CASH FLOW VIEW (Insights sub-view) ───────────────────────
function renderCashFlow(){
  // Set sidebar version
  const vEl=$('sidebar-version');
  if(vEl) vEl.textContent=APP_VERSION;
  // Draw chart
  const cfMonths=parseInt($('cf-chart-months')?$('cf-chart-months').value:3)||3;
  const cfPts=getCashFlowMonths(cfMonths,_cfMonthOffset);
  setTimeout(()=>{
    drawCashFlowChart(cfPts);
    const rangeEl=$('cf-chart-range');
    if(rangeEl){
      rangeEl.innerHTML=cfPts.length?cfPts[0].label+' \u2013 '+cfPts[cfPts.length-1].label+(_cfMonthOffset>0?'  ·  <a href="#" onclick="event.preventDefault();resetCashFlowChart()" style="color:var(--blue)">Back to current</a>':''):'';
    }
  },60);

  const el=$('cashflow-content');
  if(!el) return;
  const now=new Date(); now.setDate(1); now.setMonth(now.getMonth()-_cfMonthOffset);
  const yr=now.getFullYear(), mo=now.getMonth();
  const monthName=now.toLocaleString('default',{month:'long',year:'numeric'});

  // ── Money In ──────────────────────────────────
  const incomeRows=data.income.map(i=>{
    const amt=getEffectiveIncome(i,yr,mo);
    const freqLabel=i.frequency!=='One-time'?' · '+i.frequency:'';
    return{label:i.source,sub:freqLabel,amt,color:'var(--green)'};
  }).filter(r=>r.amt>0);
  const totalIn=incomeRows.reduce((s,r)=>s+r.amt,0);

  // ── Money Out ─────────────────────────────────
  const expenseRows=data.expenses.map(e=>{
    const amt=getExpenseOutForMonth(e,yr,mo);
    return{
      label:e.description||e.category,
      sub:' · '+e.category+(e.frequency&&e.frequency!=='One-time'?' · '+e.frequency:''),
      amt, color:'var(--red)'
    };
  }).filter(r=>r.amt>0);
  const billRows=data.bills.map(b=>{
    const amt=getBillOutForMonth(b,yr,mo);
    return{
      label:b.name,
      sub:' · '+(b.btype==='creditcard'?'Credit Card':b.btype==='loan'?'Loan':'Bill')+(b.recurring&&b.recurring!=='No'?' · '+b.recurring:''),
      amt, color:'var(--red)'
    };
  }).filter(r=>r.amt>0);
  const outRows=[...expenseRows,...billRows];
  const totalOut=outRows.reduce((s,r)=>s+r.amt,0);
  const net=totalIn-totalOut;
  const netColor=net>=0?'var(--green)':'var(--red)';

  function rowHtml(r){
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)">'
      +'<div style="min-width:0;flex:1;padding-right:12px">'
      +'<div style="font-size:13px;font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+r.label+'</div>'
      +(r.sub?'<div class="txt-muted-sm">'+r.sub+'</div>':'')
      +'</div>'
      +'<div style="font-size:14px;font-weight:700;color:'+r.color+';white-space:nowrap">'+usd(r.amt)+'</div>'
      +'</div>';
  }

  function sectionHtml(title, rows, total, totalColor){
    return '<div class="mb-16">'
      +'<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:var(--muted);margin-bottom:6px">'+title+'</div>'
      +(rows.length
        ? rows.map(rowHtml).join('')
        : '<div style="font-size:13px;color:var(--muted);padding:8px 0;border-bottom:1px solid var(--border)">None added yet</div>')
      +'<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;margin-top:2px">'
      +'<div style="font-size:12px;font-weight:700;color:var(--muted)">TOTAL</div>'
      +'<div style="font-size:15px;font-weight:800;color:'+totalColor+'">'+usd(total)+'</div>'
      +'</div></div>';
  }

  el.innerHTML='<div class="card">'
    +'<div style="font-size:13px;font-weight:700;color:var(--muted);margin-bottom:16px;text-transform:uppercase;letter-spacing:.5px">'+monthName+'</div>'
    +sectionHtml('Money In', incomeRows, totalIn, 'var(--green)')
    +sectionHtml('Money Out', outRows, totalOut, 'var(--red)')
    +'<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-top:2px solid var(--border2);margin-top:4px">'
    +'<div style="font-size:13px;font-weight:800;color:var(--text)">NET</div>'
    +'<div style="font-size:18px;font-weight:800;color:'+netColor+'">'+(net>=0?'+':'')+usd(net)+'</div>'
    +'</div>'
    +'</div>';
}

// ── TARGETED RENDERING ───────────────────────────────────────
// Call renderSections() after data mutations instead of renderAll().
// Only re-renders sections whose data actually changed.
function renderSections(...keys){
  const s=new Set(keys);
  if(s.has('debt')||s.has('networth')) updateOriginalBalances();
  if(s.has('alerts'))    { renderAlerts(); updateBillsBadge(); }
  if(s.has('bills'))     { renderBills(); }
  if(s.has('debt'))      { renderDebt(); }
  if(s.has('networth'))  { renderNetWorth(); }
  if(s.has('insights'))  { renderInsights(); renderCashFlow(); renderProjection(); updateInsightsBadge(); }
  if(s.has('cards'))     { renderCards(); }
  if(s.has('loans'))     { renderLoans(); }
  if(s.has('txns'))      { renderTxns(); setTimeout(attachSwipes,50); }
  updateLastSavedUI();
  checkBackupReminder();
}

// renderAll() is kept for full resets (init, import, language change, delete/undo).
// rAF gate collapses any double-calls within the same frame to one pass.
let _renderAllScheduled=false;
function renderAll(){
  if(_renderAllScheduled) return;
  _renderAllScheduled=true;
  requestAnimationFrame(()=>{
    _renderAllScheduled=false;
    const _safe=(fn,name)=>{ try{ fn(); }catch(e){ console.error('[render] '+name+' failed:',e); } };
    _safe(updateOriginalBalances,'updateOriginalBalances');
    _safe(renderAlerts,'renderAlerts');_safe(renderNotificationCenter,'renderNotificationCenter');_safe(renderBills,'renderBills');_safe(renderDebt,'renderDebt');
    _safe(renderNetWorth,'renderNetWorth');_safe(renderInsights,'renderInsights');_safe(renderCashFlow,'renderCashFlow');_safe(renderCards,'renderCards');_safe(renderLoans,'renderLoans');_safe(renderTxns,'renderTxns');_safe(renderIncomeManage,'renderIncomeManage');
    _safe(renderProjection,'renderProjection');_safe(updateInsightsBadge,'updateInsightsBadge');_safe(updateBillsBadge,'updateBillsBadge');
    _safe(updateLastSavedUI,'updateLastSavedUI');_safe(checkBackupReminder,'checkBackupReminder');
    setTimeout(attachSwipes,50);
  });
}

// ── INIT ─────────────────────────────────────────
setInterval(updateLastSavedUI, 60000);

document.addEventListener('DOMContentLoaded',()=>{
  const _safe=(fn,name)=>{ try{ fn(); }catch(e){ console.error('[init] '+name+' failed:',e); } };
  _safe(()=>{ const vEl=$('sidebar-version'); if(vEl) vEl.textContent=APP_VERSION; },'version');
  // Ensure any stale undo pill is cleared on load
  _safe(dismissUndoPill,'dismissUndoPill');
  _safe(()=>{ const av=$('about-version-text'); if(av) av.textContent=`FinanceOS \u2022 Built for personal use \u2022 Data never leaves your device \u2022 ${APP_VERSION} \u2022 2026`; },'aboutVersion');
  _safe(loadTheme,'loadTheme');
  _safe(toggleDebtFields,'toggleDebtFields');
  _safe(loadData,'loadData');
  _safe(checkPinOnLoad,'checkPinOnLoad');
  _safe(applyTranslations,'applyTranslations');
  _safe(renderAll,'renderAll');
  _safe(showOnboarding,'showOnboarding');
  _safe(initPWA,'initPWA');
  _safe(_initSwipe,'_initSwipe');
  // Recompute scroll area heights on resize/orientation change
  window.addEventListener('resize',()=>{
    if(_currentSec==='bills') _lockBodyForSection('bills');
  });
  window.addEventListener('orientationchange',()=>{
    setTimeout(()=>{
      if(_currentSec==='bills') _lockBodyForSection('bills');
    },300);
  });
  setTimeout(()=>{
    _safe(renderAll,'renderAll(deferred)');
    _safe(()=>{
      const months=parseInt($('chart-months')?$('chart-months').value:3)||3;
      drawChart(getMonthlyExpenses(months));
    },'drawChart');
  },350);
});

