// 01-CONFIG.JS — CFG, constants, TAB_SCR

let _toastTimer=null;
let _uid=null; // current patient being updated/edited
const VTRANS={Waiting:['Call In'],'Call In':['In Room','Waiting'],'In Room':['Checked Out'],'Checked Out':[],Done:['Checked Out']};

// ONE release stamp, set in index.html as ?v=<build> on every script/css tag. It (1) busts the browser's cached JS/CSS and
// (2) invalidates the local data cache, so a new deployment can never run against old code or old cached data.
const APP_VERSION=(()=>{try{const m=((document.currentScript&&document.currentScript.src)||'').match(/[?&]v=([\w.\-]+)/);return(m&&m[1]!=='__BUILD__')?m[1]:'dev'}catch(e){return'dev'}})();
const CACHE_VER=APP_VERSION;

const LOGO_SRC="data:image/png;base64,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";

const CFG={
  SCRIPT_URL:'https://script.google.com/macros/s/AKfycbwGJ8LVaBQz6fX3UEk0g_Wx2OMNEgGbbYuz49s7v_s9DdGv7g7V4uiM5kYv3ZTojfo/exec',
  REVIEW:'https://g.page/r/CSGzeE8OqgmEEBM/review',
  MS:['11:00','11:30','12:00','12:30','13:00'],
  ES:['18:30','19:00','19:30','20:00','20:30','21:00'],
  SL:{'11:00':'11:00 am','11:30':'11:30 am','12:00':'12:00 pm','12:30':'12:30 pm','13:00':'1:00 pm','18:30':'6:30 pm','19:00':'7:00 pm','19:30':'7:30 pm','20:00':'8:00 pm','20:30':'8:30 pm','21:00':'9:00 pm'},
  SRCS:['Google Search','Walk-in','Friends & Family','Website','WhatsApp / Instagram','Other'],

  // ── Clinic identity ──────────────────────────────────────
  NAME:'Dr. Hathi\'s Homeopathy Heals',
  DR_NAME:'Dr. Hathi',
  TZ:'Asia/Kolkata',   // the clinic's timezone: used to read dates/times the server returns as absolute timestamps
  PHONE:'9974706314',           // Doctor's WhatsApp for EOD report
  COUNTRY_CODE:'91',             // India

  // ── Timing rules ─────────────────────────────────────────
  MORNING_LABEL:'Morning (11am–1pm)',
  EVENING_LABEL:'Evening (6:30pm–9pm)',
  LAPSED_DAYS:45,               // Days before patient is considered lapsed
  REVIEW_AFTER_DAYS:15,          // a Google review is asked for this many days after a patient's first follow-up visit
  FOLLOWUP_DEFAULT_DAYS:7,      // Default follow-up reminder days

  // ── Follow-up options (shown in checkout modal) ──────────
  FOLLOWUP_OPTIONS:[
    {val:'3',  label:'3 days'},
    {val:'7',  label:'1 week'},
    {val:'14', label:'2 weeks'},
    {val:'30', label:'1 month'},
  ],
  TABS:{c:'Consultations',f:'Followups',i:'Inquiries',m:'MedicineCollection',a:'Appointments',t:'Tasks',fc:'Fitness Certificate',p:'Patients',med:'Medicines',disp:'Dispensing',slog:'StockLog'}
};

const TAB_SCR={home:'scr-home',queue:'scr-queue',appts:'scr-appts',briefing:'scr-briefing',analytics:'scr-analytics',search:'scr-search'};
