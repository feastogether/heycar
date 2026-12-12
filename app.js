(function () {
  const cfg = window.AFIDE_CONFIG || {};
  const logoUrl = "./assets/heycar-wordmark.svg";
  const airportFlightsUrl = "https://www.taoyuan-airport.com/";
  const airportWeatherUrl = "https://api.open-meteo.com/v1/forecast?latitude=25.0797&longitude=121.2342&current=temperature_2m,weather_code,wind_speed_10m&timezone=Asia%2FTaipei";
  const weatherAirports = [
    { key: "TPE", label: "桃園機場", url: airportWeatherUrl },
    { key: "KHH", label: "高雄機場", url: "https://api.open-meteo.com/v1/forecast?latitude=22.5771&longitude=120.3500&current=temperature_2m,weather_code,wind_speed_10m&timezone=Asia%2FTaipei" }
  ];
  const dataApiUrl = cfg.DATA_API_URL || `${cfg.SUPABASE_URL}/functions/v1/data-api`;
  const lineChannelId = cfg.LINE_CHANNEL_ID || cfg.LINE_LOGIN_CHANNEL_ID || (cfg.LIFF_ID ? String(cfg.LIFF_ID).split("-")[0] : "");
  const storageApiUrl = location.hostname === "heycar.airvan.workers.dev"
    ? "/api/storage"
    : cfg.STORAGE_API_URL || `${cfg.SUPABASE_URL}/functions/v1/storage-api`;
  const supabaseStorageApiUrl = cfg.SUPABASE_URL ? `${cfg.SUPABASE_URL}/functions/v1/storage-api` : storageApiUrl;
  const hasApi = Boolean(dataApiUrl);
  const app = document.getElementById("app");
  const directDriverViews = new Set(["heyPoints","equipmentLoans","vehicleInspections", "driverReporting", "dispatchCenter", "messagesCenter", "myVehicle", "calendar", "maintenance", "payments", "feedback", "driverHelper", "flights", "emergency", "broadcast"]);
  const initialDriverView = requestedDriverView();

  const state = {
    mode: "driver",
    user: null,
    partner: null,
    admin: false,
    adminProfile: null,
    view: "home",
    adminView: "officeSpace",
    driverMaintenanceTab:"pending",
    driverStatusFilter: "全部",
    driverDealerFilter: "",
    driverSearch: "",
    vehicleSearch: "",
    vehicleStatusFilter: "",
    vehicleRegionFilter: "",
    vehicleFuelFilter: "",
    vehicleDealerFilter: "",
    vehicleViewMode: localStorage.getItem("afide-vehicle-view-mode") || "list",
    vehicleTypeSearch: "",
    insuranceStatusFilter: "",
    partnerView: "insurance",
    partnerCollapsed: true,
    loanSearch: "",
    loanDateFilter: "",
    onboardingFilter: "active",
    onboardingDealerFilter: "",
    serviceSearch: "",
    serviceTypeFilter: "",
    serviceMonthFilter: "",
    serviceVehicleFilter: "",
    bomSearch: "",
    bomSupplierFilter: "",
    bomStatusFilter: "",
    loanStatusFilter: "all",
    loanHistoryScope: "",
    messageReadFilter: "unread",
    storageFiles: [],
    storageUsedBytes: 0,
    storageQuotaBytes: 1024 * 1024 * 1024,
    storageLoading: false,
    storageSearch: "",
    storageFolderFilter: "",
    eupLoading: false,
    eupSnapshot: null,
    eupError: "",
    eupSelectedVehicle: "",
    loginHistoryFilter: "",
    loginHistoryOutcome: "",
    loginHistoryPage: 1,
    loginHistoryTotal: 0,
    loginHistoryLoading: false,
    loginHistoryError: "",
    mailTab: "addresses",
    hiringApplicationFilter: "unnotified",
    dispatchDateFilter: today(),
    dispatchAdminDateFilter: today(),
    flightSearch: { query: "", date: today(), source: "taoyuan" },
    dispatchFiltersOpen: false,
    dispatchSearch: "",
    dispatchDriverFilter: "",
    dispatchTimeFilter: "",
    dispatchImportSummary: "",
    adminChatOpen: false,
    adminChatMobileConversation: false,
    adminChatContactId: "",
    adminChatDraft: "",
    adminChatEmojiOpen: false,
    adminChatUnreadOnly: false,
    adminChatError: "",
    adminCollapsed: localStorage.getItem("afide-admin-collapsed") !== "false",
    page: 1,
    calendarMonth: `${today().slice(0, 7)}-01`,
    data: {},
    weather: null,
    weatherByAirport: {},
    weatherAirportIndex: 0,
    weatherFetchedAt: 0,
    weatherLoading: false,
    dispatchFlightStatuses: {},
    error: "",
    apiSession: "",
    loginLoading: false,
    appLoading: false,
    loadingText: "",
    loginSlogansLoaded: false,
    lineProfile: null,
    lineReady: false,
    lineAutoLoginTried: false,
    lineBindingMessage: "",
    lastLinePushResult: null,
    unlockedSalaryPayments: new Set()
  };
  const FLIGHT_CACHE_MS = 10 * 60 * 1000;
  const flightRequestCache = new Map();
  const dispatchFlightRequests = new Map();
  let flightQueryRevision = 0;
  let dispatchFlightRefreshTimer = null;
  let dispatchRefreshTimer = null;
  let adminChatRefreshTimer = null;
  let adminChatLoadPromise = null;
  let adminChatLoadSession = "";
  let loginHistoryRequest = 0;
  let weatherTicker = null;
  let satelliteMap = null;
  let satelliteMarkerLayer = null;
  let satelliteLeafletPromise = null;
  let workspaceSession="",adminNavigation=0;
  const workspaceReady=new Set(),workspacePending=new Map();
  let officeWeatherPromise = null;
  let officeWeatherData = null;
  let officeWeatherFailedAt = 0;
  const optionalLibraryPromises = new Map();

  function ensureOptionalLibrary(name) {
    const libraries = {
      officeOrders:["HeycarOfficeOrders","./assets/office-orders.js?v=20261125-1"],
      vehicleChanges:["HeycarVehicleChanges","./assets/vehicle-changes.js?v=20261212-picker1"],
      accidents:["HeycarAccidents","./assets/accidents.js?v=20261212-picker1"],
      officeFeatures:["HeycarOfficeFeatures","./assets/office-features.js?v=20261210-parking1"],
      serviceManagement:["HeycarServiceManagement","./assets/service-management.js?v=20261211-review1"],
      offboarding:["HeycarOffboarding","./assets/driver-offboarding.js?v=20261212-picker1"],
      staff:["HeycarStaffManagement","./assets/staff-management.js?v=20261211-road3d"],
      notifications:["HeycarStaffNotifications","./assets/staff-notifications.js?v=20261201-1"],
      office:["HeycarOfficeTodos","./assets/office-todos.js?v=20261121-4"],
      payments:["HeycarPayments","./assets/admin-payments.js?v=20261212-picker1"],
      equipmentTools:["HeycarEquipmentTools","./assets/equipment-tools.js?v=20261210-1"],
      benefits:["HeycarBenefits","./assets/driver-benefits.js?v=20261211-office-road1"],
      inspections:["HeycarVehicleInspections","./assets/vehicle-inspections.js?v=20261212-picker1"],
      reporting:["HeycarDriverReporting","./assets/driver-reporting.js?v=20261210-reporting1"],
      archive:["HeycarArchive","./assets/archive-download.js?v=20261120-1"],
      mailPrint:["HeycarMailPrinting","./assets/mail-printing.js?v=20261211-sticker3"],
      board:["HeycarBoardManagement","./assets/board-management.js?v=20261123-2"],
      excel: ["XLSX", "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"],
      screenshot: ["html2canvas", "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"],
      ocr: ["Tesseract", "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"],
      line: ["liff", "https://static.line-scdn.net/liff/edge/2/sdk.js"]
    };
    const library = libraries[name];
    if (!library) return Promise.reject(new Error("未知的功能套件"));
    if (window[library[0]]) return Promise.resolve(window[library[0]]);
    if (optionalLibraryPromises.has(name)) return optionalLibraryPromises.get(name);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const fail = () => { clearTimeout(timeout); script.remove(); optionalLibraryPromises.delete(name); reject(new Error("功能套件載入失敗，請稍後再試")); };
      const timeout = setTimeout(fail, 20000);
      script.async = true;
      script.src = library[1];
      script.dataset.optionalLibrary = name;
      script.onload = () => { if (!window[library[0]]) return fail(); clearTimeout(timeout); resolve(window[library[0]]); };
      script.onerror = fail;
      document.head.appendChild(script);
    });
    optionalLibraryPromises.set(name, promise);
    return promise;
  }

  window.matchMedia("(max-width: 900px)").addEventListener("change", event => {
    state.dispatchFiltersOpen = false;
    document.querySelectorAll(".dispatch-toolbar").forEach(element => { element.open = !event.matches; });
  });
  window.visualViewport?.addEventListener("resize", syncAdminChatViewport);
  window.visualViewport?.addEventListener("scroll", syncAdminChatViewport);

  function requestedDriverView() {
    try {
      const params = new URLSearchParams(location.search || "");
      const raw = params.get("open") || params.get("view") || params.get("driverView") || String(location.hash || "").replace(/^#\/?/, "");
      const normalized = raw === "flight" ? "flights" : raw;
      return directDriverViews.has(normalized) ? normalized : "";
    } catch {
      return "";
    }
  }

  function requestedAdminView() {
    try {
      const params = new URLSearchParams(location.search || "");
      const raw = params.get("desktop") || params.get("adminView") || "";
      const allowed = new Set(["vehicleLoans", "mailManagement"]);
      return allowed.has(raw) ? raw : "";
    } catch {
      return "";
    }
  }

  const initialAdminView = requestedAdminView();
  const desktopMode = Boolean(initialAdminView);
  if (initialAdminView) state.adminView = initialAdminView;

  const tables = [
    "drivers",
    "vehicles",
    "maintenance_records",
    "announcements",
    "announcement_reads",
    "maintenance_notifications",
    "personal_messages",
    "payment_notices",
    "calendar_events",
    "marquee_messages",
    "emergency_events",
    "insurance_partners",
    "insurance_requests",
    "admin_users",
    "vehicle_loans",
    "vehicle_service_records",
    "feedbacks",
    "driver_links",
    "driver_helper_articles",
    "login_slogans",
    "vehicle_types",
    "bom_parts",
    "bom_packages",
    "login_audit_logs",
    "key_access_codes",
    "mail_recipients",
    "mail_shipments",
    "hiring_pages",
    "hiring_applications",
    "dispatch_orders",
    "admin_chat_messages", "staff_announcements", "staff_calendar_events", "staff_notes", "maintenance_notification_batches"
  ];

  const insuranceStatuses = [
    ["broker_quoting", "保經報價中"],
    ["broker_returned", "保經退回補件"],
    ["vehicle_dept_review", "車輛部確認中"],
    ["dealer_review", "待車商確認"],
    ["stamping", "車輛部用印中"],
    ["awaiting_policy", "保經出單中"],
    ["completed", "完成"],
    ["amendment_requested", "批改需求"],
    ["amendment_stamping", "批改用印中"],
    ["amendment_stamped", "保經確認收件"],
    ["amendment_return_required", "需寄回"],
    ["amendment_return_not_required", "不須寄回"],
    ["amendment_completed", "批改結案"],
    ["addition_quoting", "批加報價中"],
    ["addition_review", "批加內容確認"],
    ["addition_dealer_review", "待車商確認批加"],
    ["addition_stamping", "批加用印中"],
    ["addition_policy_pending", "批加保經出單"],
    ["addition_completed", "批加完成"],
    ["document_requested", "保單收據補發中"],
    ["document_received", "文件已回覆"],
    ["quote_confirmed_issue_application", "報價確認請出要保書"],
    ["payment_pending", "等待付款"],
    ["receipt_pending", "等待收據"]
  ];

  const labels = {
    pending: "待處理",
    done: "已完成",
    completed: "已完成",
    returned: "已退回",
    cancelled:"取消",canceled:"取消",
    read: "已閱讀",
    paid: "已確認"
  };

  const vehicleStatuses = ["正常", "待修", "維修中", "閒置", "備用車", "公務車", "報廢"];
  const vehicleLeaseStatuses = ["自有", "租購", "月租", "短租", "長租", "集團", "特殊", "出售"];
  const fleets = ["亞菲得車隊", "亞緻車隊", "合作車隊"];
  const loanStatuses = [["", "進行中"], ["pending_approval", "待審核"], ["approved", "已核准借用中"], ["return_pending", "待確認還車"], ["completed", "已結案"]];

  const featureIcons = {
    driverReporting: "M7 3v4M17 3v4M4 9h16M5 5h14v15H5V5Zm3 9 3 3 5-6",
    announcements: "M4 6.5A2.5 2.5 0 0 1 6.5 4H20v13H7.5A3.5 3.5 0 0 0 4 20.5v-14Zm3 0h10M7.5 10h8M7.5 13.5h6",
    maintenance: "M14.7 6.3a4.5 4.5 0 0 0-5.9 5.9L4 17l3 3 4.8-4.8a4.5 4.5 0 0 0 5.9-5.9l-3 3-3-3 3-3Z",
    payments: "M4 7h16v10H4V7Zm2 3h12M7 14h4",
    messages: "M4 5h16v11H8l-4 3V5Zm4 5h8M8 13h5",
    emergency: "M12 3 3 20h18L12 3Zm0 6v5m0 3h.01",
    broadcast: "M4 6h16v12H4V6Zm6 12v2m4-2v2M8 22h8M9 10l6 2-6 2v-4Z",
    flights: "M2.5 13.5 10 11l3.5-8 2 1-1 7 6 3v2l-6-1-4 7-2-1 1-8-8-4v-2Z",
    calendar: "M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm3 8h3v3H7v-3Z",
    myVehicle: "M4 13l1.4-4.2A2.6 2.6 0 0 1 7.9 7h8.2a2.6 2.6 0 0 1 2.5 1.8L20 13M5 13h14v5H5v-5Zm2 5v2m10-2v2M7.5 15.5h.01m9 0h.01"
    ,dispatchCenter: "M4 5h16v14H4V5Zm4 4h8M8 13h5M16 13h.01M16 16h.01M8 16h5"
    ,messagesCenter: "M4 5h16v12H7l-3 3V5Zm4 4h8m-8 4h5"
    ,heyPoints:"m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z",equipmentLoans:"M6 4h12v8H6Zm-1 8h14v7H5Zm3 7v3m8-3v3",feedback: "M5 4h14v13H9l-4 3V4Zm4 5h6m-6 4h4"
    ,links: "M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1.1-1.1"
    ,driverHelper: "M5 4h14v15H5V4Zm3 4h8M8 12h8M8 16h5"
  };

  featureIcons.vehicleInspections = featureIcons.myVehicle;
  const driverFrontendFeatures = [
    ["heyPoints","HEY POINT 點數"],
    ["equipmentLoans","用品租借"],
    ["vehicleInspections", "車輛檢查"],
    ["driverReporting", "司機報班"],
    ["dispatchCenter", "派趟中心"],
    ["messagesCenter", "訊息中心"],
    ["myVehicle", "我的車輛"],
    ["calendar", "共同行事曆"],
    ["maintenance", "保養維修"],
    ["payments", "費用管理"],
    ["feedback", "意見反饋"],
    ["driverHelper", "司機幫手"],
    ["flights", "航班資訊"],
    ["emergency", "緊急事件"],
    ["broadcast", "機場轉播"]
  ];

  const seed = {
    drivers: [
      { id: uid(), national_id: "A123456789", phone: "0912345678", name: "王小明", fleet_name: "亞菲得車隊", employment_type: "全職", driver_status: "待上線", license_expiry: "2027-12-31", notes: "示範司機" }
    ],
    vehicles: [
      { id: uid(), plate_no: "ABC-1234", brand: "Toyota", model: "Altis", body_color: "白色", fuel_type: "95", year: "2022", fleet_name: "亞菲得車隊", status: "正常", current_driver_id: "", insurance_company: "示範保險", insurance_expiry: "2027-12-31", last_inspection_date: "", next_inspection_date: "", last_self_inspection_date: "", notes: "示範車輛" }
    ],
    maintenance_records: [],
    announcements: [
      { id: uid(), title: "歡迎使用亞菲得", target_fleet: "全部車隊", content: "後台公告會顯示在司機前台，每頁五則。", created_at: now() }
    ],
    announcement_reads: [],
    maintenance_notifications: [],
    personal_messages: [],
    payment_notices: [],
    calendar_events: [],
    marquee_messages: [],
    emergency_events: [
      { id: uid(), title: "車輛事故處理流程", category: "交通事故", summary: "確保人員安全、保留現場資料並立即回報。", content: "1. 先確認人員安全並開啟警示燈。\n2. 撥打 110，必要時撥打 119。\n3. 拍攝現場、車損與對方資料。\n4. 聯絡車隊管理人員並依指示處理。", active: true }
    ],
    insurance_partners: [],
    insurance_requests: [],
    admin_users: [],
    vehicle_loans: [],
    vehicle_loan_occupancy: [],
    vehicle_service_records: [],
    feedbacks: [],
    driver_links: [],
    driver_helper_articles: [],
    login_slogans: [],
    vehicle_types: [],
    bom_parts: [],
    bom_packages: [],
    login_audit_logs: [],
    key_access_codes: [],
    mail_recipients: [],
    mail_shipments: [],
    hiring_pages: [{
      id: uid(),
      slug: "main",
      title: "禮賓司機招募",
      subtitle: "Hey!car 亞菲得租車",
      hero_title: "載旅客出發，也載你的未來起飛。",
      hero_summary: "我們正在尋找重視服務細節、駕駛安全與準時承諾的夥伴，一起完成每一趟高品質接送。",
      content_html: "<h3>工作內容</h3><p>提供機場接送、商務接送與旅客禮賓服務，維持車輛整潔，並依照派車流程完成每趟任務。</p><h3>我們重視</h3><ul><li>安全駕駛與守時</li><li>良好的溝通與服務態度</li><li>願意配合教育訓練與車隊規範</li></ul><h3>適合的人</h3><p>有職業駕照、熟悉機場接送或願意學習高規格服務流程者，歡迎留下資料，我們會盡快與你聯繫。</p>",
      apply_button_text: "立即應徵",
      active: true,
      sort_order: 0
    }],
    hiring_applications: [],
    dispatch_orders: [],
    admin_chat_messages: [], staff_announcements: [], staff_calendar_events: [], staff_notes: [], maintenance_notification_batches: []
  };

  function uid() {
    return crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
  }

  function now() {
    return new Date().toISOString();
  }

  function taipeiParts(date = new Date()) {
    const formatter = taipeiParts.formatter ||= new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Taipei",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    });
    const parts = formatter.formatToParts(date);
    return Object.fromEntries(parts.map((part) => [part.type, part.value]));
  }

  function today() {
    const second = Math.floor(Date.now() / 1000);
    if (today.cache?.second === second) return today.cache.value;
    const parts = taipeiParts();
    const value = `${parts.year}-${parts.month}-${parts.day}`;
    today.cache = { second, value };
    return value;
  }

  function formatDateTime(value) {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const parts = taipeiParts(date);
    return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}`;
  }

  function taipeiDateTimeInput(value = null) {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return String(value || "").slice(0, 16);
    const parts = taipeiParts(date);
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  }

  function taipeiLocalDateTimeToIso(value) {
    const text = String(value || "");
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return value || null;
    const date = new Date(`${text}:00+08:00`);
    return Number.isNaN(date.getTime()) ? value : date.toISOString();
  }

  function localLoad() {
    const raw = localStorage.getItem("afide-data");
    if (!raw) {
      localStorage.setItem("afide-data", JSON.stringify(seed));
      return structuredClone(seed);
    }
    return JSON.parse(raw);
  }

  function localSave() {
    localStorage.setItem("afide-data", JSON.stringify(state.data));
  }

  function emptyData() {
    return Object.fromEntries(tables.map((table) => [table, []]));
  }

  function saveSession(type, user, token, adminProfile = null) {
    localStorage.setItem("afide-session", JSON.stringify({ type, user, token, adminProfile }));
  }

  function viewStateIdentity(){
    return state.admin?'admin:'+(state.adminProfile?.is_super_admin?'super-admin':state.adminProfile?.id||'unknown'):state.partner?'partner:'+state.partner.id:state.user?'driver:'+state.user.id:'';
  }

  function currentViewState() {
    return {
      identity:viewStateIdentity(),
      type: state.admin ? "admin" : state.partner ? "partner" : state.user ? "driver" : "",
      view: state.view,
      adminView: state.adminView,
      partnerView: state.partnerView,
      insuranceStatusFilter: state.insuranceStatusFilter,
      messageReadFilter: state.messageReadFilter,
      driverMaintenanceTab:state.driverMaintenanceTab,
      loanStatusFilter: state.loanStatusFilter,
      onboardingFilter: state.onboardingFilter,
      onboardingDealerFilter: state.onboardingDealerFilter,
      driverDealerFilter: state.driverDealerFilter,
      dispatchDateFilter: state.dispatchDateFilter,
      dispatchAdminDateFilter: state.dispatchAdminDateFilter
    };
  }

  function saveViewState() {
    if (!state.user && !state.admin && !state.partner) return;
    const value=JSON.stringify(currentViewState());
    try{sessionStorage.setItem("afide-tab-view-state",value);}catch{}
    try{localStorage.setItem("afide-view-state",value);}catch{}
  }

  function restoreViewState(type) {
    try {
      let raw;try{raw=sessionStorage.getItem("afide-tab-view-state");}catch{}
      const saved = JSON.parse(raw||localStorage.getItem("afide-view-state")||"{}");
      if (!saved || saved.type !== type || saved.identity&&saved.identity!==viewStateIdentity()) return;
      if (saved.view) state.view = saved.view;
      if (saved.adminView) state.adminView = ({ fleetOperations: "idleManagement", calendar: "maintenanceManagement",
        maintenanceNotifications: "maintenanceManagement" })[saved.adminView] || saved.adminView;
      if (saved.partnerView) state.partnerView = saved.partnerView === "fleetOperations" ? "idleManagement" : saved.partnerView;
      if (type === "admin" && ["calendar", "maintenanceNotifications"].includes(saved.adminView)) {
        const section = saved.adminView === "calendar" ? "calendar" : "notifications";
        if (fleetWorkspaceTabs().some(([key]) => key === section)) fleetOperationsState("maintenanceManagement").section = section;
      }
      if (saved.insuranceStatusFilter !== undefined) state.insuranceStatusFilter = saved.insuranceStatusFilter;
      if(['pending','completed','cancelled'].includes(saved.driverMaintenanceTab))state.driverMaintenanceTab=saved.driverMaintenanceTab;
      if (saved.messageReadFilter) state.messageReadFilter = saved.messageReadFilter;
      if (saved.loanStatusFilter !== undefined) state.loanStatusFilter = saved.loanStatusFilter;
      if (saved.onboardingFilter) state.onboardingFilter = saved.onboardingFilter;
      if (saved.onboardingDealerFilter !== undefined) state.onboardingDealerFilter = saved.onboardingDealerFilter;
      if (saved.driverDealerFilter !== undefined) state.driverDealerFilter = saved.driverDealerFilter;
      state.dispatchDateFilter = today();
      state.dispatchAdminDateFilter = today();
    } catch {}
  }

  function applyRequestedDriverView() {
    if (!state.user || !initialDriverView) return;
    if (canShowDriverFeature(initialDriverView)) {
      state.view = initialDriverView;
      state.page = 1;
    }
  }

  function startWeatherTicker() {
    if (weatherTicker) return;
    weatherTicker = setInterval(() => {
      if (!document.getElementById("airportWeather")) return;
      for(let step=1;step<=weatherAirports.length;step++){
        const index=(state.weatherAirportIndex+step)%weatherAirports.length;
        if(state.weatherByAirport?.[weatherAirports[index].key]){state.weatherAirportIndex=index;break;}
      }
      updateAirportWeather();
    }, 5000);
  }

  function clearSession() {
    localStorage.removeItem("afide-session");
    localStorage.removeItem("afide-view-state");
    try{sessionStorage.removeItem("afide-tab-view-state");}catch{}
  }

  function restoreSession() {
    const raw = localStorage.getItem("afide-session");
    if (!raw) return;
    try {
      const saved = JSON.parse(raw);
      state.apiSession = saved.token || "";
      if (saved.type === "admin") {
        state.admin = true;
        state.adminProfile = saved.adminProfile || { name: "最高管理員", is_super_admin: true, permissions: { all: true } };
        state.user = null;
        state.partner = null;
        restoreViewState("admin");
        state.adminView = initialAdminView || state.adminView || "officeSpace";
        return;
      }
      if (saved.type === "partner" && saved.user) {
        state.partner = saved.user;
        state.user = null;
        state.admin = false;
        restoreViewState("partner");
        return;
      }
      if (saved.user) {
        state.user = saved.user;
        state.partner = null;
        state.admin = false;
        restoreViewState("driver");
      } else {
        clearSession();
      }
    } catch {
      clearSession();
    }
  }

  async function apiRequest(action, payload = {}) {
    const response = await fetch(dataApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(state.apiSession ? { "x-afide-session": state.apiSession } : {})
      },
      body: JSON.stringify({ action, ...payload })
    });
    const result = await response.json();
    if (!response.ok) {
      if (result.error === "SESSION_EXPIRED") {
        state.apiSession = "";
        clearSession();
      }
      throw Object.assign(new Error(result.error === "SESSION_EXPIRED" ? "登入已逾時，請重新登入。" : (result.error || "資料服務暫時無法連線，請稍後再試。")),{status:response.status});
    }
    if((['insert','update','delete'].includes(action)&&['drivers','vehicles','insurance_partners','calendar_events'].includes(payload.table))||['save_vehicle_change','cancel_vehicle_change','save_driver_onboarding','complete_driver_onboarding','cancel_service_schedule','complete_vehicle_service_schedule'].includes(action))window.HeycarDriverReporting?.invalidate?.();
    if((['insert','update','delete'].includes(action)&&['drivers','vehicles'].includes(payload.table))||['save_vehicle_change','cancel_vehicle_change','complete_driver_onboarding'].includes(action)||action==='offboarding_write'&&payload.operation==='close')window.HeycarPayments?.invalidate();
    if((['insert','update','delete'].includes(action)&&['maintenance_notifications','calendar_events'].includes(payload.table))||['save_service_schedule','sync_service_schedule','complete_service_schedule','cancel_service_schedule','admin_complete_maintenance','driver_cancel_maintenance','review_service_exception'].includes(action))window.HeycarServiceManagement?.invalidate();
    if(action==='vehicle_loan_action'||action==='quick_loan_write'||['insert','update','delete'].includes(action)&&payload.table==='vehicle_loans'){state.loanPending=undefined;state.loanCountVersion=(state.loanCountVersion||0)+1;}
    if(result.line_push&&['create_maintenance_broadcast','inspection_create','inspection_create_handover','inspection_edit_batch','inspection_review','offboarding_write'].includes(action))await showAlert(linePushSummary(result.line_push),'LINE 推播結果');
    return result;
  }

  function lineProfilePayload() {
    if (!state.lineProfile?.userId) return null;
    return {
      id_token: window.liff?.getIDToken ? window.liff.getIDToken() : "",
      client_id: lineChannelId,
      line_user_id: state.lineProfile.userId,
      line_display_name: state.lineProfile.displayName || "",
      line_picture_url: state.lineProfile.pictureUrl || ""
    };
  }

  async function bindLineProfileIfAvailable() {
    const payload = lineProfilePayload();
    if (!payload || !state.apiSession || !state.user) return;
    try {
      const result = await apiRequest("bind_line_driver", payload);
      if (result.user) {
        state.user = result.user;
        state.lineBindingMessage = "LINE 帳號已綁定，下次從 LINE 開啟可自動登入。";
      }
    } catch (error) {
      if (error.message === "LINE_ALREADY_BOUND") {
        state.lineBindingMessage = "此 LINE 帳號已綁定其他司機。";
      } else {
        console.warn("LINE binding failed", error);
      }
    }
  }

  async function initLiffAutoLogin() {
    if (state.lineAutoLoginTried || state.apiSession || !cfg.LIFF_ID) return;
    if (!window.liff) {
      if (!/Line\//i.test(navigator.userAgent)) return;
      try { await ensureOptionalLibrary("line"); } catch { return; }
    }
    if (typeof window.liff.isInClient === "function" && !window.liff.isInClient()) return;
    state.lineAutoLoginTried = true;
    state.loginLoading = true;
    state.error = "";
    renderLogin();
    try {
      await window.liff.init({ liffId: cfg.LIFF_ID });
      state.lineReady = true;
      if (!window.liff.isLoggedIn()) {
        if (window.liff.isInClient()) window.liff.login({ redirectUri: location.href });
        return;
      }
      const profile = await window.liff.getProfile();
      state.lineProfile = profile;
      const result = await apiRequest("login_line_driver", lineProfilePayload());
      state.apiSession = result.token;
      state.mode = "driver";
      state.admin = false;
      state.adminProfile = null;
      state.partner = null;
      state.user = result.user || null;
      saveSession("driver", state.user, result.token, null);
      await loadAll();
      applyRequestedDriverView();
    } catch (error) {
      if (["LINE_NOT_BOUND", "LINE_USER_REQUIRED"].includes(error.message)) {
        state.lineBindingMessage = "首次使用 LINE 開啟時，請輸入手機號碼登入一次完成綁定。";
      } else {
        console.warn("LIFF auto login failed", error);
      }
    } finally {
      state.loginLoading = false;
      render();
    }
  }

  async function loadPublicLoginSlogans() {
    if (!hasApi || state.loginSlogansLoaded) return;
    state.loginSlogansLoaded = true;
    try {
      const result = await apiRequest("public_login_slogans");
      state.data = state.data && Object.keys(state.data).length ? state.data : emptyData();
      state.data.login_slogans = result.login_slogans || [];
      if (!state.user && !state.admin && !state.partner) {
        const old = document.querySelector('.modern-air-login .login-slogans');
        if (old) old.outerHTML = loginSloganMarkup();
      }
    } catch (error) {
      console.warn("Login slogans unavailable", error);
    }
  }

  function loginSloganMarkup() {
    const slogans = (state.data.login_slogans || [])
      .filter((item) => item.active !== false && item.message)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(b.created_at || "").localeCompare(String(a.created_at || "")))
      .slice(0, 3);
    if (!slogans.length) return "";
    return `<div class="login-slogans">${slogans.map((item) => `<span>${escapeHtml(item.message)}</span>`).join("")}</div>`;
  }

  function isHiringPath() {
    return location.pathname.replace(/\/+$/, "") === "/hiring";
  }

  function defaultHiringPage() {
    return {
      title: "禮賓司機招募",
      subtitle: "Hey!car 亞菲得租車",
      hero_title: "成為專業禮賓司機",
      hero_summary: "我們正在尋找重視服務細節、駕駛安全與準時承諾的夥伴，一起完成每一趟高品質接送。",
      content_html: "<h3>工作內容</h3><p>提供機場接送、商務接送與旅客禮賓服務，維持車輛整潔，並依照派車流程完成每趟任務。</p><h3>我們重視</h3><ul><li>安全駕駛與守時</li><li>良好的溝通與服務態度</li><li>願意配合教育訓練與車隊規範</li></ul><h3>適合的人</h3><p>有職業駕照、熟悉機場接送或願意學習高規格服務流程者，歡迎留下資料，我們會盡快與你聯繫。</p>",
      about_title: "關於我們",
      about_html: "<p>Hey!car 亞菲得租車專注於機場接送、商務接待與高品質禮賓服務。我們重視準時、安全、整潔與溝通，讓每一趟旅程都能被妥善安排。</p>",
      salary_title: "薪資方案",
      salary_html: "<p>依照趟次、服務型態與排班合作方式計算收入。適合想穩定接案、重視長期合作，也願意一起提升服務品質的司機夥伴。</p><ul><li>機場接送與商務接送趟次</li><li>依車型與任務內容安排派遣</li><li>透明紀錄與後台管理</li></ul>",
      rental_title: "車輛承租",
      rental_html: "<p>若已有合適車輛，可依車隊標準與服務需求進行合作；若需承租車輛，也可由車隊協助媒合合適車源與使用方式。</p>",
      lease_title: "車輛租購",
      lease_html: "<p>想長期投入禮賓接送服務的夥伴，可洽詢租購方案，依個人規劃與車款需求評估適合的合作方式。</p>",
      stories_title: "司機分享",
      stories_html: "<p>我們希望每位司機都不只是開車，而是旅客抵達台灣後第一個安心的接觸點。好的服務來自細節，也來自穩定的團隊支持。</p>",
      apply_title: "立即應徵",
      apply_summary: "留下基本資料後，招募窗口會依可接聽時間與你聯繫。",
      apply_button_text: "立即應徵"
    };
  }

  async function loadPublicHiringPage() {
    state.data = state.data && Object.keys(state.data).length ? state.data : emptyData();
    if (!hasApi) return;
    try {
      const result = await apiRequest("public_hiring_page");
      state.data.hiring_pages = result.hiring_page ? [result.hiring_page] : [];
    } catch (error) {
      console.warn("Hiring page unavailable", error);
    }
  }

  function activeHiringPage() {
    return (state.data.hiring_pages || []).find((item) => item.active !== false) || defaultHiringPage();
  }

  function hiringPlans(page = activeHiringPage()) {
    const defaults = defaultHiringPage();
    return [
      { key:"salary", title:page.salary_title || defaults.salary_title, html:page.salary_html || defaults.salary_html, label:"了解合作與收入安排", icon:"M4 7h16v13H4z M8 7V4h8v3 M4 12h16 M10 12v3h4v-3" },
      { key:"rental", title:page.rental_title || defaults.rental_title, html:page.rental_html || defaults.rental_html, label:"依需求評估合適車源", icon:"M3 14l2-7h14l2 7v5H3z M3 14h18 M7 17h1 M16 17h1 M6 19v2 M18 19v2" },
      { key:"lease", title:page.lease_title || defaults.lease_title, html:page.lease_html || defaults.lease_html, label:"為長期投入規劃下一步", icon:"M5 20V9l7-6 7 6v11z M9 20v-7h6v7" }
    ];
  }

  function hiringWorkTypes() { return { full_time:"專職", part_time:"兼職", undecided:"想先了解" }; }

  function publicBrandMarkup() {
    return `<span class="public-brand-lockup"><img src="${escapeHtml(logoUrl)}" alt="Hey!car 亞菲得租車"></span>`;
  }

  function hiringPlanDetails(page, key) {
    const item = page.plan_details?.[key] || {};
    return Object.fromEntries(["price","deposit","term","coverage","ownership"].map(field=>[field, String(item[field] || "").trim()]));
  }

  function hiringPlanDetailsForm(page) {
    return `<div class="form-section-title field full">方案價格與比較表</div><p class="field full muted-line">金額可輸入「NT$ 28,000／月」等文字；留空會顯示「請洽招募窗口」。卡片與比較表會同步更新，不會自動更動既有方案內文。</p>` + hiringPlans(page).map(plan=>{
      const details = hiringPlanDetails(page, plan.key);
      return `<div class="form-section-title field full">${escapeHtml(plan.title)}</div>` + [["price","每月金額／計酬方式"],["deposit","起步費用／押金／頭期款"],["term","合約期間／租期"],["coverage","保險與保養"],["ownership","車輛歸屬／期滿安排"]].map(([field,label])=>input(`plan_${plan.key}_${field}`,label,details[field])).join("");
    }).join("");
  }

  function normalizeHiringPlanDetails(record) {
    if (!Object.keys(record).some(key=>/^plan_(salary|lease|rental)_(price|deposit|term|coverage|ownership)$/.test(key))) return;
    record.plan_details = Object.fromEntries(["salary","lease","rental"].map(key=>[key,Object.fromEntries(["price","deposit","term","coverage","ownership"].map(field=>{
      const name = `plan_${key}_${field}`, value = String(record[name] || "").trim().slice(0,200);
      delete record[name]; return [field,value];
    }))]));
  }

  function selectHiringPlan(key, focus = false) {
    if (!["salary","rental","lease"].includes(key)) return;
    state.hiringPlan = key;
    document.querySelectorAll("[data-hiring-plan]").forEach(button => {
      const active = button.dataset.hiringPlan === key;
      button.setAttribute("aria-selected", String(active)); button.tabIndex = active ? 0 : -1;
      if (active && focus) button.focus();
    });
    document.querySelectorAll("[data-hiring-panel]").forEach(panel => { panel.hidden = panel.dataset.hiringPanel !== key; });
  }

  async function submitHiringApplication(form) {
    if (form.dataset.sending === "true" || !form.reportValidity()) return;
    form.dataset.sending = "true";
    const status = form.querySelector("[data-hiring-submit-status]");
    const button = form.querySelector("button[type='submit']");
    const label = button.innerHTML;
    try {
      status.textContent = "正在送出，請稍候…"; button.disabled = true;
      button.innerHTML = '<span class="save-spinner" aria-hidden="true"></span>正在送出';
      await apiRequest("submit_hiring_application", { record:Object.fromEntries(new FormData(form).entries()) });
      form.reset(); status.textContent = "已收到你的資料，招募窗口將與你聯繫。";
      await showAlert("應徵資料已送出，我們會盡快與你聯繫。", "送出成功");
    } catch(error) {
      status.textContent = "送出失敗，資料已保留，請稍後重試。";
      await showAlert(error.message || error, "送出失敗");
    } finally { delete form.dataset.sending; button.disabled = false; button.innerHTML = label; }
  }

  function renderHiringPage() {
    const page = activeHiringPage(), defaults = defaultHiringPage(), plans = hiringPlans(page);
    const selected = ["salary","rental","lease"].includes(state.hiringPlan) ? state.hiringPlan : plans.some(plan=>`#${plan.key}`===location.hash) ? location.hash.slice(1) : "salary";
    const cta = escapeHtml(page.apply_button_text || "立即應徵");
    const nav = [["about",page.about_title || "關於我們"],["plans","合作方案"],["benefits","工作特色"],["flow","加入流程"],["faq","常見問題"]];
    const faqs = [
      ["沒有自己的車，也可以先了解嗎？","可以先查看車輛承租與租購內容，招募窗口會依車源及服務需求，說明適合你的合作方式。"],
      ["還沒有職業駕照，可以填寫資料嗎？","請在表單如實填寫持照狀態，由招募窗口確認應徵條件與後續需要準備的事項。"],
      ["薪資與合作條件怎麼確認？","可先參考上方的薪資方案；實際趟次、計酬、排班與合約內容，請於聯繫時向招募窗口確認。"],
      ["還不確定想選哪一種方案？","表單可以選擇「還不確定，想先了解」。留下聯絡方式後，再與招募窗口討論你的需求。"],
      ["送出資料後，接下來會怎麼進行？","招募窗口會依你填寫的可接聽時段聯繫，請確認電話正確，並保持電話暢通。"]
    ];
    document.title = `${page.title || "司機招募"}｜Hey!car 亞菲得`;
    app.innerHTML = `<main class="hiring-page" id="hiring-top">
      <a class="hiring-skip" href="#apply">跳至報名表單</a>
      <div class="hiring-announcement"><span>招募中</span> 機場接送・商務接待・禮賓服務 <a href="#plans">找到適合你的合作方式 ${iconSvg("M9 5l7 7-7 7")}</a></div>
      <header class="hiring-topbar"><div class="hiring-topbar-inner">
        <a class="hiring-logo" href="#hiring-top" aria-label="Hey!car 亞菲得招募首頁">${publicBrandMarkup()}<span class="hiring-brand-caption">司機招募<small>DRIVER RECRUITMENT</small></span></a>
        <button class="hiring-menu-button" type="button" data-hiring-menu aria-controls="hiringNav" aria-expanded="false" aria-label="展開招募導覽">${iconSvg("M4 6h16 M4 12h16 M4 18h16")}</button>
        <nav id="hiringNav" class="hiring-flow-nav" aria-label="招募導覽">${nav.map(([id,title])=>`<a href="#${id}" data-hiring-nav>${escapeHtml(title)}</a>`).join("")}<a class="hiring-nav-cta" href="#apply" data-hiring-nav>${cta} ${iconSvg("M5 12h14 M13 6l6 6-6 6")}</a></nav>
      </div></header>
      <section class="hiring-hero" aria-labelledby="hiringHeroTitle">
        <picture class="hiring-hero-picture"><source media="(max-width:700px)" srcset="./assets/hiring-airport-mobile.webp"><img src="./assets/hiring-airport-hero.webp" width="1600" height="700" fetchpriority="high" decoding="async" alt="機場航廈旁的黑色接送車輛，招募主視覺情境示意"></picture>
        <div class="hiring-hero-inner"><div class="hiring-hero-copy"><p class="hiring-eyebrow"><span></span>${escapeHtml(page.title || "禮賓司機招募")}</p><h1 id="hiringHeroTitle">${escapeHtml(page.hero_title || defaults.hero_title)}</h1><p class="hiring-hero-summary">${escapeHtml(page.hero_summary || defaults.hero_summary)}</p><div class="hiring-hero-actions"><a class="hiring-button" href="#apply">${cta} ${iconSvg("M5 12h14 M13 6l6 6-6 6")}</a><a class="hiring-button hiring-button-outline" href="#plans">看合作方案</a></div><div class="hiring-hero-tags"><span>機場接送</span><span>商務接待</span><span>禮賓服務</span></div></div></div>
        <span class="hiring-hero-caption">每一趟接送，都是新的出發。</span>
      </section>
      <nav class="hiring-shortcuts hiring-container" aria-label="快速連結">${plans.map(plan=>`<a href="#plans" data-hiring-plan-link="${plan.key}"><span class="hiring-shortcut-icon">${iconSvg(plan.icon)}</span><span>${escapeHtml(plan.title)}<small>${plan.label}</small></span>${iconSvg("M9 5l7 7-7 7")}</a>`).join("")}<a href="#flow"><span class="hiring-shortcut-icon">${iconSvg("M4 7h16 M4 12h16 M4 17h10")}</span><span>加入流程<small>從了解開始，一步步準備</small></span>${iconSvg("M9 5l7 7-7 7")}</a></nav>
      <section class="hiring-section hiring-about hiring-container" id="about"><div class="hiring-section-heading"><p class="hiring-eyebrow">MEET HEYCAR</p><h2>${escapeHtml(page.about_title || defaults.about_title)}</h2><p>把每一次出發，都當成值得用心的旅程。</p></div><div class="hiring-prose">${sanitizeRichHtml(page.about_html || page.content_html || defaults.about_html)}</div></section>
      <section class="hiring-plans-section" id="plans"><div class="hiring-container hiring-section"><div class="hiring-section-heading hiring-center"><p class="hiring-eyebrow">PLANS</p><h2>三種合作方案，選最適合你的</h2><p>不論有沒有自己的車，都能先了解適合的起步方式。</p></div>
        <div class="hiring-plan-cards">${[plans[0],plans[2],plans[1]].map((plan,i)=>{const details=hiringPlanDetails(page,plan.key);return `<article class="hiring-offer ${plan.key==='lease'?'hiring-offer-featured':''}"><span class="hiring-eyebrow">${['COMPANY CAR','LEASE TO OWN','MONTHLY RENTAL'][i]}</span><h3>${escapeHtml(plan.title)}</h3><p>${escapeHtml(plan.label)}</p><div class="hiring-offer-price"><small>金額／計酬方式</small><strong>${escapeHtml(details.price || '請洽招募窗口')}</strong></div><div class="hiring-offer-copy hiring-prose">${sanitizeRichHtml(plan.html)}</div><dl>${[['deposit','起步費用'],['term','合約期間'],['coverage','保險與保養'],['ownership','車輛安排']].map(([key,label])=>`<div><dt>${label}</dt><dd>${escapeHtml(details[key] || '依面談及合約說明')}</dd></div>`).join('')}</dl><a class="hiring-button hiring-button-outline" href="#plan-details" data-hiring-plan-link="${plan.key}">了解${escapeHtml(plan.title)} ${iconSvg('M5 12h14 M13 6l6 6-6 6')}</a></article>`;}).join('')}</div>
        <div class="hiring-comparison"><h3>方案比較</h3><p>左右滑動可查看完整比較，實際條件以面談及合約內容為準。</p><div class="hiring-comparison-scroll" role="region" aria-label="合作方案比較表，可左右捲動" tabindex="0"><table><thead><tr><th scope="col">項目</th>${[plans[0],plans[2],plans[1]].map(plan=>`<th scope="col">${escapeHtml(plan.title)}</th>`).join('')}</tr></thead><tbody>${[['deposit','起步費用'],['price','每月金額／計酬方式'],['coverage','保險與保養'],['ownership','車輛安排'],['term','合約期間']].map(([field,label])=>`<tr><th scope="row">${label}</th>${[plans[0],plans[2],plans[1]].map(plan=>`<td>${escapeHtml(hiringPlanDetails(page,plan.key)[field] || '請洽招募窗口')}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
        <div class="hiring-section-heading" id="plan-details"><h3>方案詳細介紹</h3><p>選擇方案，查看完整合作內容。</p></div>
        <div class="hiring-plan-tabs" role="tablist" aria-label="選擇合作方案">${plans.map((plan,i)=>`<button type="button" id="hiring-tab-${plan.key}" role="tab" data-hiring-plan="${plan.key}" aria-controls="${plan.key}" aria-selected="${plan.key===selected}" tabindex="${plan.key===selected?0:-1}"><span class="hiring-tab-number">0${i+1}</span><span><strong>${escapeHtml(plan.title)}</strong><small>${plan.label}</small></span>${iconSvg(plan.icon)}</button>`).join("")}</div>
        <div class="hiring-plan-content">${plans.map((plan,i)=>`<article class="hiring-plan-panel" id="${plan.key}" role="tabpanel" tabindex="0" aria-labelledby="hiring-tab-${plan.key}" data-hiring-panel="${plan.key}" ${plan.key===selected?"":"hidden"}><div class="hiring-plan-intro"><span class="hiring-plan-kicker">PLAN 0${i+1}</span><h3>${escapeHtml(plan.title)}</h3><p>${plan.label}</p><a class="hiring-button" href="#apply" data-hiring-apply-plan="${plan.key}">我想了解這個方案 ${iconSvg("M5 12h14 M13 6l6 6-6 6")}</a></div><div class="hiring-prose">${sanitizeRichHtml(plan.html)}</div></article>`).join("")}</div><p class="hiring-plan-note">薪資、車源、租金及合作條件，請以招募窗口說明及實際合約為準。</p>
      </div></section>
      <section class="hiring-section hiring-container" id="benefits"><div class="hiring-section-heading hiring-center"><p class="hiring-eyebrow">WHY JOIN US</p><h2>專心開車，一起做好每一趟服務</h2></div><div class="hiring-benefits">${[["01","統一派趟","透過派趟中心查看訂單與旅客需求，掌握每一次出發。"],["02","合作方式多元","專職、兼職都能先了解，再依可服務時段討論合作安排。"],["03","計酬清楚","合作前先確認趟次、計酬方式與結算安排，讓每一次服務有依據。"],["04","團隊聯繫","與車隊保持聯繫，接送途中有問題時能即時回報、協調。"]].map(([n,title,copy])=>`<article><span>${n}</span><h3>${title}</h3><p>${copy}</p></article>`).join("")}</div></section>
      <section class="hiring-flow-section" id="flow"><div class="hiring-container hiring-section"><div class="hiring-section-heading"><p class="hiring-eyebrow">YOUR NEXT CHAPTER</p><h2>從這裡，開啟下一段旅程</h2><p>先留下資料，讓我們認識你的經驗與想法。</p></div><ol class="hiring-steps">${[["留下資料","填寫基本資料與感興趣的方案。"],["招募聯繫","依方便接聽的時段進一步了解。"],["確認合作方式","與招募窗口確認條件及準備事項。"],["完成上線準備","依確認的合作安排，完成後續準備。"]].map(([title,copy],i)=>`<li><span>0${i+1}</span><h3>${title}</h3><p>${copy}</p></li>`).join("")}</ol></div></section>
      <section class="hiring-section hiring-stories hiring-container" id="stories"><div><p class="hiring-eyebrow">ON THE ROAD</p><h2>${escapeHtml(page.stories_title || defaults.stories_title)}</h2></div><div class="hiring-prose">${sanitizeRichHtml(page.stories_html || defaults.stories_html)}</div></section>
      <section class="hiring-qualifications hiring-container" aria-labelledby="hiringQualificationTitle"><div><p class="hiring-eyebrow">REQUIREMENTS</p><h2 id="hiringQualificationTitle">應徵資格</h2><p>先了解服務需要的準備，實際資格由招募窗口確認。</p></div><ul><li>持有職業小客車駕照，或規劃考取</li><li>執業登記與車輛資格依合作方式確認</li><li>重視安全駕駛，服務態度親切</li><li>願意熟悉機場接送流程與服務路線</li><li>會使用智慧型手機接收派趟與聯繫</li><li>填寫真實經驗，與招募窗口討論安排</li></ul></section>
      <section class="hiring-section hiring-faq hiring-container" id="faq"><div class="hiring-section-heading"><p class="hiring-eyebrow">BEFORE YOU START</p><h2>你可能還想知道</h2><p>常見問題，先在這裡找到方向。</p></div><div>${faqs.map(([question,answer])=>`<details><summary>${escapeHtml(question)}<span aria-hidden="true">＋</span></summary><p>${escapeHtml(answer)}</p></details>`).join("")}</div></section>
      <section class="hiring-apply-section" id="apply"><div class="hiring-container hiring-apply-layout"><div class="hiring-apply-copy"><p class="hiring-eyebrow">READY FOR YOUR NEXT JOURNEY?</p><h2>${escapeHtml(page.apply_title || defaults.apply_title)}</h2><p>${escapeHtml(page.apply_summary || defaults.apply_summary)}</p><span class="hiring-apply-rule"></span><p class="hiring-apply-reminder">不確定適合哪個方案也沒關係。<br>先留下資料，再一起聊聊下一步。</p></div>
        <div class="hiring-apply-card"><div class="hiring-form-heading"><h3>讓我們認識你</h3><p>姓名、電話、持照狀態與接送經驗為必填。</p></div><form id="hiringApplicationForm" class="hiring-form">
          <label>姓名 <span>必填</span><input name="name" required maxlength="80" autocomplete="name" placeholder="請輸入姓名"></label>
          <label>聯絡電話 <span>必填</span><input name="phone" required type="tel" maxlength="30" inputmode="tel" autocomplete="tel" placeholder="例如 0912 345 678"></label>
          <label>有興趣的方案<select name="interested_plan"><option value="undecided">還不確定，想先了解</option>${plans.map(plan=>`<option value="${plan.key}">${escapeHtml(plan.title)}</option>`).join("")}</select></label>
          <label>工作型態<select name="work_type"><option value="undecided">想先了解</option>${Object.entries(hiringWorkTypes()).filter(([key])=>key!=="undecided").map(([key,label])=>`<option value="${key}">${label}</option>`).join("")}</select></label>
          <label>居住縣市<input name="city" maxlength="80" autocomplete="address-level1" placeholder="例如 台中市"></label>
          <label>可接聽電話時間<select name="available_call_time"><option value="皆可">皆可</option><option value="早上">早上</option><option value="中午">中午</option><option value="晚上">晚上</option></select></label>
          <label>是否有職業駕照 <span>必填</span><select name="has_professional_license" required><option value="">請選擇</option><option value="有">有</option><option value="無">無</option></select></label>
          <label>是否曾跑過機場接送 <span>必填</span><select name="airport_transfer_experience" required><option value="">請選擇</option><option value="有">有</option><option value="無">無</option></select></label>
          <p class="hiring-form-privacy">送出後，招募窗口將使用你提供的資料聯繫你。請勿填寫身分證字號或證件資料。</p><button class="hiring-button" type="submit">送出報名資料 ${iconSvg("M5 12h14 M13 6l6 6-6 6")}</button><p data-hiring-submit-status role="status" aria-live="polite"></p>
        </form></div></div></section>
      <footer class="hiring-footer hiring-container"><div><strong>Hey!car <span>亞菲得租車</span></strong><p>${escapeHtml(page.subtitle || defaults.subtitle)}</p></div><nav aria-label="頁尾導覽"><a href="#plans">合作方案</a><a href="#flow">加入流程</a><a href="#faq">常見問題</a><a href="#hiring-top">回到頂端 ↑</a></nav><small>© ${new Date().getFullYear()} Hey!car 亞菲得租車</small></footer>
      <div class="hiring-mobile-cta"><span>下一段旅程，從這裡開始</span><a class="hiring-button" href="#apply">${cta} ${iconSvg("M5 12h14 M13 6l6 6-6 6")}</a></div>
    </main>`;
    document.querySelectorAll(".hiring-prose img").forEach(image=>{image.loading="lazy";image.decoding="async";});
    state.hiringPlan = selected;
  }


  async function storageRequest(action, payload = {}) {
    const response = await fetch(storageApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(state.apiSession ? { "x-afide-session": state.apiSession } : {})
      },
      body: JSON.stringify({ action, ...payload })
    });
    const responseText = await response.text();
    let result;
    try {
      result = JSON.parse(responseText);
    } catch {
      result = { error: `Storage service returned an invalid response (${response.status}). Please reload and try again.` };
    }
    if (!response.ok) throw new Error(result.error === "SESSION_EXPIRED" ? "登入已逾時，請重新登入。" : (result.error || "儲存空間服務連線失敗"));
    return result;
  }

  async function supabaseStorageRequest(action, payload = {}) {
    const response = await fetch(supabaseStorageApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(state.apiSession ? { "x-afide-session": state.apiSession } : {})
      },
      body: JSON.stringify({ action, ...payload })
    });
    const responseText = await response.text();
    let result;
    try {
      result = JSON.parse(responseText);
    } catch {
      result = { error: `Supabase Storage returned an invalid response (${response.status}).` };
    }
    if (!response.ok) throw new Error(result.error === "SESSION_EXPIRED" ? "登入已逾時，請重新登入。" : (result.error || "Supabase Storage 上傳失敗"));
    return result;
  }

  async function loadAll(options = {}) {
    state.error = "";
    if (hasApi && state.apiSession) {
      const session = state.apiSession;
      const requestedView=options.homeOnly?'home':options.view||state.adminView||'home';const view=requestedView==='officeSpace'?'home':requestedView;
      const scope = state.admin ? (options.homeOnly||view==='home'?'home':'view') : 'all';
      const date=state.admin?state.dispatchAdminDateFilter||today():state.dispatchDateFilter||today();
      const result = await apiRequest("load", { scope,view,dispatch_date:date });
      if (session !== state.apiSession) return;
      if(state.admin&&workspaceSession!==session)state.data=emptyData();
      for(const table of result.partial_tables||[]){const old=new Map((state.data[table]||[]).map(row=>[row.id,row]));result.data[table]=(result.data[table]||[]).map(row=>({...old.get(row.id),...row}));if(table==='drivers'){workspaceReady.delete('drivers');workspaceReady.delete('driverOnboarding');}}
      state.data = ["workspace","view","home"].includes(scope) && state.admin ? { ...state.data, ...result.data } : { ...emptyData(), ...result.data };
      if(state.admin){if(workspaceSession!==session){workspaceSession=session;workspaceReady.clear();workspacePending.clear();}workspaceReady.add(view);}
      if(result.dispatch_date&&Object.hasOwn(result.data||{},'dispatch_orders'))dispatchDayLoaded=state.apiSession+":"+(state.admin?"admin":"driver")+":"+result.dispatch_date;
      if(result.navigation)state.navigation=result.navigation;
      if(result.vehicle_stamp){currentVehicleStamp=result.vehicle_stamp;currentVehicleDay=result.vehicle_day;currentVehicleIdentity=session;}
      if (result.user) state.user = result.user;
      if (result.partner) state.partner = result.partner;
      if (result.admin_profile) state.adminProfile = result.admin_profile;
      return;
    }
    if (!hasApi) {
      state.data = localLoad();
      return;
    }
    state.data = emptyData();
  }

  function ensureAdminWorkspaceData(view=state.adminView||'home') {
    if(view==='officeSpace')view='home';
    if(!state.admin||!state.apiSession)return Promise.resolve();
    if(workspaceSession!==state.apiSession){workspaceSession=state.apiSession;workspaceReady.clear();workspacePending.clear();}
    if(view==='driverRoster'&&state.adminProfile){workspaceReady.add(view);return ensureOptionalLibrary('reporting').then(()=>undefined);}
    if(workspaceReady.has(view))return Promise.resolve();
    if(!workspacePending.has(view)){
      const pending=loadAll({view,workspaceOnly:true}).finally(()=>{if(workspacePending.get(view)===pending)workspacePending.delete(view);});
      workspacePending.set(view,pending);
    }
    return workspacePending.get(view);
  }

  async function insert(table, record) {
    if(table==="insurance_partners")window.HeycarDriverReporting?.invalidate();
    if(table==='payment_notices')window.HeycarPayments?.invalidate();
    const item = { id: uid(), created_at: now(), ...record };
    if (hasApi && state.apiSession) {
      const result = await apiRequest("insert", { table, record: item });
      const { data } = result;
      state.lastLinePushResult = result.line_push || null;
      state.data[table].unshift(data);
      return data;
    }
    state.lastLinePushResult = null;
    state.data[table] = state.data[table] || [];
    state.data[table].unshift(item);
    localSave();
    return item;
  }

  async function update(table, id, patch, options = {}) {
    if(table==="insurance_partners")window.HeycarDriverReporting?.invalidate();
    if(table==='payment_notices')window.HeycarPayments?.invalidate();
    const item = { ...patch, updated_at: now() };
    if (hasApi && state.apiSession) {
      const { data } = await apiRequest("update", { table, id, record: item, ...options });
      state.data[table] = state.data[table].map((row) => row.id === id ? data : row);
      return data;
    }
    state.data[table] = state.data[table].map((row) => row.id === id ? { ...row, ...item } : row);
    localSave();
    return state.data[table].find((row) => row.id === id);
  }

  function showAppDialog({ title = "系統訊息", message = "", kind = "info", input = false, inputRequired = false, defaultValue = "", confirmText = "確定", cancelText = "取消", showCancel = false } = {}) {
    return new Promise((resolve) => {
      const modal = document.createElement("div");
      modal.className = "modal-backdrop app-dialog-backdrop";
      modal.innerHTML = `<div class="app-dialog ${kind}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="app-dialog-icon">${kind === "danger" ? "!" : kind === "prompt" ? "↗" : "i"}</div>
        <div class="app-dialog-body">
          <h3>${escapeHtml(title)}</h3>
          ${message ? `<p>${escapeHtml(message)}</p>` : ""}
          ${input ? `<input class="app-dialog-input" value="${escapeHtml(defaultValue)}" autofocus>` : ""}
        </div>
        <div class="app-dialog-actions">
          ${showCancel ? `<button class="ghost-btn" data-dialog-cancel>${escapeHtml(cancelText)}</button>` : ""}
          <button class="${kind === "danger" ? "danger-btn" : "primary-btn"}" data-dialog-confirm>${escapeHtml(confirmText)}</button>
        </div>
      </div>`;
      document.body.appendChild(modal);
      const inputEl = modal.querySelector(".app-dialog-input");
      (inputEl || modal.querySelector("[data-dialog-cancel], [data-dialog-confirm]"))?.focus();
      const close = (value) => {
        modal.remove();
        resolve(value);
      };
      const confirm = () => {
        if (inputRequired && !inputEl.value.trim()) {
          inputEl.setCustomValidity("請填寫變更內容。");
          inputEl.reportValidity();
          return;
        }
        close(input ? inputEl.value : true);
      };
      if (inputRequired) inputEl.addEventListener("input", () => inputEl.setCustomValidity(""));
      modal.addEventListener("click", (event) => {
        if (event.target === modal || event.target.closest("[data-dialog-cancel]")) close(input ? null : false);
        if (event.target.closest("[data-dialog-confirm]")) confirm();
      });
      modal.addEventListener("keydown", (event) => {
        if (event.key === "Escape") close(input ? null : false);
        if (event.key === "Enter" && event.target === inputEl) {
          event.preventDefault();
          confirm();
        }
      });
    });
  }

  function showAlert(message, title = "系統訊息") {
    return showAppDialog({ title, message, confirmText: "知道了" });
  }
  window.AFIDE_SHOW_ALERT = showAlert;

  function showConfirm(message, title = "請確認") {
    return showAppDialog({ title, message, kind: "danger", showCancel: true, confirmText: "確定", cancelText: "取消" });
  }

  function showPrompt(message, defaultValue = "", title = "請輸入") {
    return showAppDialog({ title, message, kind: "prompt", input: true, defaultValue, showCancel: true, confirmText: "套用", cancelText: "取消" });
  }

  function linePushSummary(result) {
    if(!result)return '';const failed=result.failed??(result.results||[]).filter(r=>!r.ok&&!r.skipped).length;
    if(result.error)return '資料已儲存；LINE 通知未完成：'+result.error;
    return `LINE 已受理 ${result.sent||0} 位，未綁定 ${result.skipped||0} 位，失敗 ${failed} 位`+(result.already_sent?`，先前已受理 ${result.already_sent} 位`:'')+(result.pending?`，處理中 ${result.pending} 位`:'')+'。';
  }

  async function remove(table, id) {
    if(table==='payment_notices')window.HeycarPayments?.invalidate();
    if (!await showConfirm("確定要刪除這筆資料嗎？")) return;
    if (hasApi && state.apiSession) await apiRequest("delete", { table, id });
    state.data[table] = state.data[table].filter((row) => row.id !== id);
    localSave();
    render();
  }

  function driverName(id) {
    return state.data.drivers.find((d) => d.id === id)?.name || "未指定";
  }

  function vehicleName(id) {
    const v = state.data.vehicles.find((row) => row.id === id);
    return v ? `${v.plate_no} ${v.brand || ""} ${v.model || ""}`.trim() : "未指定";
  }

  function vehiclePlate(id) {
    const v = state.data.vehicles.find((row) => row.id === id);
    return v?.plate_no || "未指定車輛";
  }

  function normalizePhone(value) {
    const digits = String(value || "").replace(/\D/g, "");
    if (digits.startsWith("886")) return `0${digits.slice(3)}`;
    return digits;
  }

  function phoneMatches(left, right) {
    const a = normalizePhone(left);
    const b = normalizePhone(right);
    if (!a || !b) return false;
    return a === b || a.slice(-9) === b.slice(-9);
  }

  function yearsFrom(dateValue) {
    if (!dateValue) return "-";
    const start = new Date(`${fmtDate(dateValue)}T00:00:00`);
    if (Number.isNaN(start.getTime())) return "-";
    const nowDate = new Date();
    let years = nowDate.getFullYear() - start.getFullYear();
    let months = nowDate.getMonth() - start.getMonth();
    if (nowDate.getDate() < start.getDate()) months -= 1;
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    if (years <= 0) return `${Math.max(months, 0)} 個月`;
    return `${years} 年 ${months} 個月`;
  }

  function money(value) {
    const amount = Number(value || 0);
    return amount ? `$${amount.toLocaleString()}` : "-";
  }

  function driverPhoto(driver) {
    const initial = String(driver?.name || "?").trim().slice(0, 1) || "?";
    const photo = driver?.photo_url || "";
    return `<button class="driver-photo-stack ${photo ? "" : "no-photo"}" type="button" data-photo-preview data-photo-name="${escapeHtml(driver?.name || "司機")}" title="${escapeHtml(driver?.name || "\u672a\u547d\u540d\u53f8\u6a5f")}">
      ${photo ? `<img src="${escapeHtml(photo)}" alt="${escapeHtml(driver?.name || "司機照片")}" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';">` : ""}
      <span class="driver-avatar avatar-fallback" style="display:${photo ? "none" : "grid"}">${escapeHtml(initial)}</span>
    </button>`;
  }

  function driverVehicle(driverId) {
    const driver = (state.data.drivers || []).find((item) => item.id === driverId);
    return state.data.vehicles.find((vehicle) => vehicleMatchesDriver(vehicle, driver || { id: driverId })) || {};
  }

  function driverManagementCards() {
    if (!state.data.drivers.length) return `<div class="empty">目前沒有駕駛資料</div>`;
    return `<div class="driver-management-grid">${state.data.drivers.map((driver) => `
      <article class="driver-management-card">
        <div class="driver-card-main">
          ${driverPhoto(driver)}
          <div class="driver-card-identity">
            <div class="driver-card-title">
              <strong>${escapeHtml(driver.name || "未命名")}</strong>
              <span class="status ${["已離職", "已退出", "停派中"].includes(driver.driver_status) ? "returned" : "done"}">${escapeHtml(driver.driver_status || "待上線")}</span>
            </div>
            <span>${escapeHtml(driver.phone || "-")}</span>
          </div>
        </div>
        <dl class="driver-card-facts">
          <div><dt>服務區域</dt><dd>${escapeHtml(driver.service_area || driver.region || "-")}</dd></div>
          <div><dt>服務時段</dt><dd>${escapeHtml(driver.service_shift || driver.dispatch_time || "-")}</dd></div>
          <div><dt>年資</dt><dd>${escapeHtml(yearsFrom(driver.onboard_date))}</dd></div>
          <div><dt>審驗日期</dt><dd>${expiryDateBadge(driver.license_review_date || driver.license_expiry, 30)}</dd></div>
        </dl>
        <div class="driver-card-actions">
          <button class="primary-btn" data-modal="driver" data-id="${driver.id}">查看與編輯</button>
          <button class="danger-btn" data-delete="drivers:${driver.id}">刪除</button>
        </div>
      </article>
    `).join("")}</div>`;
  }

  function driverManagementRows() {
    if (!state.data.drivers.length) return `<div class="empty">目前沒有駕駛資料</div>`;
    const statusOrder = { "跑趟中": 0, "待上線": 1, "停派中": 2, "留停中": 3, "已離職": 4, "其他": 5, "未上線": 6, "已上線": 7, "已退出": 8 };
    const keyword = String(state.driverSearch || "").trim().toLowerCase();
    const drivers = [...state.data.drivers]
      .filter((driver) => onboardingMatchesDealer(driver, state.driverDealerFilter))
      .filter((driver) => state.driverStatusFilter === "全部" || (driver.driver_status || "待上線") === state.driverStatusFilter)
      .filter((driver) => !keyword || driverSearchText(driver).includes(keyword))
      .sort((a, b) => (statusOrder[a.driver_status] ?? 9) - (statusOrder[b.driver_status] ?? 9) || String(a.name || "").localeCompare(String(b.name || ""), "zh-Hant"));
    if (!drivers.length) return `<div class="empty">沒有符合篩選條件的駕駛</div>`;
    return `<div class="driver-management-list">${drivers.map((driver) => `
      <article class="driver-management-row">
        <div class="driver-row-identity">
          ${driverPhoto(driver)}
          <div>
            <div class="driver-card-title">
              <strong>${escapeHtml(driver.name || "未命名")}</strong>
              <span class="status ${["已離職", "已退出", "停派中"].includes(driver.driver_status) ? "returned" : "done"}">${escapeHtml(driver.driver_status || "待上線")}</span>
            </div>
            <span>${escapeHtml(driver.phone || "-")}</span>
          </div>
        </div>
        <dl class="driver-row-facts">
          <div><dt>服務區域</dt><dd>${escapeHtml(driver.service_area || driver.region || "-")}</dd></div>
          <div><dt>服務時段</dt><dd>${escapeHtml(driver.service_shift || driver.dispatch_time || "-")}</dd></div>
          <div><dt>所屬車商</dt><dd>${escapeHtml(driverDealerName(driver))}</dd></div>
          <div><dt>目前車輛</dt><dd>${escapeHtml(assignedVehicleNames(driver))}</dd></div>
          <div><dt>LINE 綁定</dt><dd>${driverLineStatus(driver)}</dd></div>
          <div><dt>年資</dt><dd>${escapeHtml(yearsFrom(driver.onboard_date))}</dd></div>
          <div><dt>審驗日期</dt><dd>${expiryDateBadge(driver.license_review_date || driver.license_expiry, 30)}</dd></div>
        </dl>
        <div class="driver-row-actions">
          <label class="permission-switch" title="控制此駕駛是否可以登入">
            <input type="checkbox" data-driver-login="${driver.id}" ${driver.login_enabled === false ? "" : "checked"}>
            <span></span><b>${driver.login_enabled === false ? "禁止登入" : "允許登入"}</b>
          </label>
          ${driver.line_user_id ? `<button class="soft-btn" data-line-test="${driver.id}">測試 LINE</button>` : ""}
          <button class="primary-btn" data-modal="driver" data-id="${driver.id}">查看與編輯</button>
          <button class="danger-btn" data-delete="drivers:${driver.id}">刪除</button>
        </div>
      </article>
    `).join("")}</div>`;
  }

  function driverSearchText(driver) {
    const assignedVehicles = (state.data.vehicles || [])
      .filter((vehicle) => vehicleMatchesDriver(vehicle, driver))
      .map((vehicle) => `${vehicle.plate_no || ""} ${vehicle.brand || ""} ${vehicle.model || ""} ${vehicle.vehicle_region || ""}`)
      .join(" ");
    return [
      driver.name,
      driver.phone,
      driver.national_id,
      driver.driver_code,
      driver.region,
      driver.service_area,
      driver.group_name,
      driver.driver_status,
      driver.fleet_name,
      driverDealerName(driver),
      assignedVehicles
    ].filter(Boolean).join(" ").toLowerCase();
  }

  function partnerName(id) {
    if (!id) return "";
    return (state.data.insurance_partners || []).find((item) => item.id === id)?.name || "";
  }

  function partnerById(id) {
    if (!id) return null;
    return (state.data.insurance_partners || []).find((item) => item.id === id) || null;
  }

  function preferredPartnerSort(a, b) {
    const aName = String(a?.name || a || "");
    const bName = String(b?.name || b || "");
    const preferred = "亞菲得股份有限公司";
    if (aName === preferred && bName !== preferred) return -1;
    if (bName === preferred && aName !== preferred) return 1;
    return aName.localeCompare(bName, "zh-Hant");
  }

  function dealerPartners() {
    return [...(state.data.insurance_partners || [])]
      .filter((item) => item.partner_type === "dealer" && item.active !== false)
      .sort(preferredPartnerSort);
  }

  function dealerPartnerOptions(selected = "", includeBlankLabel = "未指定") {
    const current = selected && !dealerPartners().some((item) => item.id === selected)
      ? (state.data.insurance_partners || []).find((item) => item.id === selected)
      : null;
    return [
      ["", includeBlankLabel],
      ...(current ? [[current.id, `${current.name || "舊資料"}（舊資料）`]] : []),
      ...dealerPartners().map((item) => [item.id, item.name])
    ];
  }

  function partnerTypeName(type) {
    return ({ dealer: "車商", broker: "保經", repair_shop: "保養廠", insurance_company: "保險公司" })[type] || type || "-";
  }

  function normalizedText(value) {
    return String(value || "").trim().replace(/\s+/g, "").toUpperCase();
  }

  function driverDealerName(driver) {
    return partnerName(driver.dealer_partner_id) || driver.fleet_name || "-";
  }

  function driverLineStatus(driver) {
    if (!driver.line_user_id) return `<span class="line-bind-badge unbound">未綁定</span>`;
    const title = driver.line_display_name ? `LINE：${escapeHtml(driver.line_display_name)}` : "已綁定 LINE";
    return `<span class="line-bind-badge bound" title="${title}">已綁定</span>`;
  }

  function assignedVehiclesForDriver(driver) {
    return (state.data.vehicles || []).filter((vehicle) => vehicleMatchesDriver(vehicle, driver));
  }

  function assignedVehicleNames(driver) {
    const plates = assignedVehiclesForDriver(driver).map((vehicle) => vehicle.plate_no).filter(Boolean);
    return plates.length ? plates.join(" / ") : "-";
  }

  function statusBadge(status) {
    const text = labels[status] || status || "待處理";
    return `<span class="status ${status || "pending"}">${escapeHtml(text)}</span>`;
  }

  function vehicleStatusBadge(status) {
    const statusClass = vehicleStatusColorClass(status);
    return `<span class="status vehicle-status ${statusClass}">${escapeHtml(status || "未設定")}</span>`;
  }

  function leaseStatusBadge(status) {
    const statusClass = leaseStatusColorClass(status);
    return `<span class="status vehicle-status lease-status ${statusClass}">${escapeHtml(status || "未設定")}</span>`;
  }

  function vehicleStatusColorClass(status) {
    if (status === "正常") return "vehicle-green";
    if (status === "閒置") return "vehicle-yellow";
    if (["維修", "維修中"].includes(status)) return "vehicle-red";
    if (["待修", "待修中"].includes(status)) return "vehicle-orange";
    if (status === "公務車") return "vehicle-blue";
    if (status === "備用車") return "vehicle-gray";
    return "vehicle-gray";
  }

  function leaseStatusColorClass(status) {
    if (status === "自有") return "vehicle-green";
    if (["租賃", "租購", "月租"].includes(status)) return "vehicle-yellow";
    if (["短租", "長租"].includes(status)) return "vehicle-red";
    if (status === "集團") return "vehicle-orange";
    if (status === "特殊") return "vehicle-gray";
    return "vehicle-gray";
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[c]));
  }

  function sanitizeRichHtml(value) {
    const template = document.createElement("template");
    template.innerHTML = String(value || "");
    const allowedTags = new Set(["P", "BR", "B", "STRONG", "I", "EM", "U", "UL", "OL", "LI", "A", "IMG", "H3", "H4", "SPAN", "DIV", "FONT"]);
    template.content.querySelectorAll("*").forEach((node) => {
      if (!allowedTags.has(node.tagName)) {
        node.replaceWith(document.createTextNode(node.textContent || ""));
        return;
      }
      [...node.attributes].forEach((attr) => {
        const name = attr.name.toLowerCase();
        const keep = ["href", "src", "alt", "target", "rel", "style", "color", "size", "face"].includes(name);
        if (!keep || /^javascript:/i.test(attr.value)) node.removeAttribute(attr.name);
      });
      if (node.tagName === "A") {
        node.setAttribute("target", "_blank");
        node.setAttribute("rel", "noreferrer");
      }
    });
    return template.innerHTML;
  }

  function fmtDate(value) {
    if (!value) return "-";
    const raw = String(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return raw.slice(0, 10);
    const parts = taipeiParts(date);
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  function expiryDateBadge(value, warningDays = 30) {
    if (!value) return "-";
    const dateText = fmtDate(value);
    const target = new Date(`${dateText}T00:00:00`);
    if (Number.isNaN(target.getTime())) return escapeHtml(dateText);
    const todayDate = new Date(`${today()}T00:00:00`);
    const daysLeft = Math.ceil((target - todayDate) / 86400000);
    if (daysLeft < 0) {
      return `<span class="expiry-badge expired">${escapeHtml(dateText)}<small>已過期</small></span>`;
    }
    if (daysLeft <= warningDays) {
      return `<span class="expiry-badge urgent">${escapeHtml(dateText)}<small>${daysLeft === 0 ? "今天到期" : `${daysLeft} 天內到期`}</small></span>`;
    }
    return `<span class="expiry-badge normal">${escapeHtml(dateText)}</span>`;
  }

  function formDate(value) {
    return value ? String(value).slice(0, 10) : "";
  }

  function fmtDateTime(value) {
    if (!value) return "-";
    const raw = String(value);
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return raw.replace("T", " ");
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return raw.replace("T", " ").slice(0, 16);
    return taipeiDateTimeInput(date).replace("T", " ");
  }

  async function compressPhoto(file) {
    const source = await createImageBitmap(file);
    const maxSize = 720;
    const scale = Math.min(1, maxSize / Math.max(source.width, source.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext("2d");
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    source.close?.();
    return canvas.toDataURL("image/jpeg", 0.78);
  }

  function rocYear() {
    return new Date().getFullYear() - 1911;
  }

  function renamedAttachment(file, plateNo, documentLabel = "") {
    const extension = file.name.includes(".") ? `.${file.name.split(".").pop()}` : "";
    const cleanPlate = String(plateNo || "未指定車牌").trim().toUpperCase();
    const cleanLabel = String(documentLabel || file.name.replace(/\.[^.]+$/, "") || "附件").trim();
    return `${cleanPlate} ${cleanLabel}${rocYear()}${extension}`;
  }

  function normalizeOcrText(text) {
    return String(text || "")
      .normalize("NFKC")
      .replace(/[\uff5c|]/g, " ")
      .replace(/[\uff0c,]/g, " ")
      .replace(/[\uff1a]/g, ":")
      .replace(/[\u5e74\u6708]/g, "/")
      .replace(/[\u65e5]/g, "")
      .replace(/\r/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{2,}/g, "\n")
      .trim();
  }

  function parseOcrDate(value = "") {
    const match = String(value).normalize("NFKC").match(/(\d{2,4})\s*[\.\/\-]\s*(\d{1,2})\s*[\.\/\-]\s*(\d{1,2})/);
    if (!match) return "";
    let year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (year < 1911) year += 1911;
    if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return "";
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function dateNearLabel(text, labels) {
    for (const label of labels) {
      const index = text.indexOf(label);
      if (index < 0) continue;
      const chunk = text.slice(index, index + 120);
      const date = parseOcrDate(chunk);
      if (date) return date;
    }
    return "";
  }

  function valueAfterLabel(text, labels, maxLength = 80) {
    for (const label of labels) {
      const regex = new RegExp(`${label}\\s*:?\\s*([^\\n]{1,${maxLength}})`);
      const match = text.match(regex);
      if (match) return match[1].trim();
    }
    return "";
  }

  function extractAddressFromOcr(text) {
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i += 1) {
      if (!/(\u4f4f\u5740|\u5730\u5740)/.test(lines[i])) continue;
      const first = lines[i].replace(/.*?(\u4f4f\u5740|\u5730\u5740)\s*:?\s*/, "");
      const extra = [];
      for (let j = i + 1; j < Math.min(lines.length, i + 3); j += 1) {
        if (/(\u51fa\u751f|\u5be9\u9a57|\u6709\u6548|\u99d5\u7167|\u7ba1\u8f44|\u59d3\u540d|\u6027\u5225)/.test(lines[j])) break;
        extra.push(lines[j]);
      }
      return `${first}${extra.join("")}`.replace(/\s+/g, "").slice(0, 80);
    }
    const compact = text.replace(/\s+/g, "");
    return compact.match(/(?:\u4f4f\u5740|\u5730\u5740)([^\u751f\u65e5\u5be9\u9a57\u6709\u6548\u99d5\u7167\u7ba1\u8f44\u59d3\u540d\u6027\u5225]{6,80})/)?.[1] || "";
  }

  function extractDriverLicenseFields(text) {
    const normalized = normalizeOcrText(text);
    const compact = normalized.replace(/\s+/g, "");
    const nationalId = compact.match(/[A-Z][12]\d{8}/)?.[0] || "";
    const name = valueAfterLabel(normalized, ["\u59d3\u540d", "\u540d"], 16).replace(/\u6027\u5225.*/, "").replace(/[^\u4e00-\u9fffA-Za-z\u00b7\uff0e]/g, "").trim();
    const birthday = dateNearLabel(normalized, ["\u51fa\u751f\u65e5\u671f", "\u751f\u65e5", "\u51fa\u751f"]);
    const reviewDate = dateNearLabel(normalized, ["\u5be9\u9a57\u65e5\u671f", "\u5be9\u9a57", "\u5be9\u9a57\u65e5"]);
    const validUntil = dateNearLabel(normalized, ["\u6709\u6548\u65e5\u671f", "\u6709\u6548\u65e5", "\u6709\u6548\u671f\u9650", "\u6709\u6548"]);
    return { nationalId, name, birthday, address: extractAddressFromOcr(normalized), reviewDate, validUntil };
  }

  async function prepareOcrImage(file) {
    try {
      const bitmap = await createImageBitmap(file);
      const maxWidth = 1800;
      const scale = Math.min(1, maxWidth / bitmap.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < image.data.length; i += 4) {
        const gray = image.data[i] * 0.299 + image.data[i + 1] * 0.587 + image.data[i + 2] * 0.114;
        const contrast = Math.max(0, Math.min(255, (gray - 128) * 1.35 + 128));
        image.data[i] = image.data[i + 1] = image.data[i + 2] = contrast;
      }
      ctx.putImageData(image, 0, 0);
      return canvas.toDataURL("image/jpeg", 0.92);
    } catch {
      return file;
    }
  }

  async function runDriverLicenseOcr(file, field) {
    if (!file?.type?.startsWith("image/")) return;
    const form = field?.closest("form");
    const status = field?.querySelector("[data-attachment-status]");
    try {
      await ensureOptionalLibrary("ocr");
      if (status) status.textContent = "OCR \u8fa8\u8b58\u4e2d...";
      const source = await prepareOcrImage(file);
      const result = await window.Tesseract.recognize(source, "chi_tra+eng", {
        logger: (progress) => {
          if (status && progress?.status === "recognizing text") status.textContent = `OCR \u8fa8\u8b58\u4e2d ${Math.round((progress.progress || 0) * 100)}%`;
        }
      });
      const text = result?.data?.text || "";
      const extracted = extractDriverLicenseFields(text);
      const setIfBlank = (name, value) => {
        const input = form?.querySelector(`[name="${name}"]`);
        if (input && value && !input.value) input.value = value;
      };
      setIfBlank("national_id", extracted.nationalId);
      setIfBlank("name", extracted.name);
      setIfBlank("birthday", extracted.birthday);
      setIfBlank("residential_address", extracted.address);
      const reviewDateInput = form?.querySelector('[name="license_review_date"]');
      const validUntilInput = form?.querySelector('[name="license_valid_until"]');
      const legacyExpiryInput = form?.querySelector('[name="license_expiry"]');
      if (reviewDateInput && extracted.reviewDate) reviewDateInput.value = extracted.reviewDate;
      if (validUntilInput && extracted.validUntil) validUntilInput.value = extracted.validUntil;
      if (legacyExpiryInput && extracted.reviewDate) legacyExpiryInput.value = extracted.reviewDate;
      const textInput = form?.querySelector('[name="license_ocr_text"]');
      const checkedInput = form?.querySelector('[name="license_ocr_checked_at"]');
      const confidenceInput = form?.querySelector('[name="license_ocr_confidence"]');
      if (textInput) textInput.value = text;
      if (checkedInput) checkedInput.value = now();
      if (confidenceInput) confidenceInput.value = String(Math.round(Number(result?.data?.confidence || 0)));
      const found = [
        extracted.nationalId ? "\u8eab\u5206\u8b49" : "",
        extracted.name ? "\u59d3\u540d" : "",
        extracted.birthday ? "\u751f\u65e5" : "",
        extracted.address ? "\u4f4f\u5740" : "",
        extracted.reviewDate ? "\u5be9\u9a57\u65e5\u671f" : "",
        extracted.validUntil ? "\u6709\u6548\u65e5\u671f" : ""
      ].filter(Boolean);
      if (status) status.textContent = found.length ? `OCR \u5df2\u5e36\u5165\uff1a${found.join("\u3001")}` : "OCR \u672a\u8b80\u5230\u53ef\u5e36\u5165\u6b04\u4f4d\uff0c\u8acb\u624b\u52d5\u78ba\u8a8d";
    } catch (error) {
      console.warn("Driver license OCR failed", error);
      if (status) status.textContent = "OCR \u8fa8\u8b58\u5931\u6557\uff0c\u6a94\u6848\u5df2\u4e0a\u50b3";
    }
  }

  async function uploadAttachment(file, plateNo = "", documentLabel = "") {
    if (file.size > 10 * 1024 * 1024) throw new Error("附件不可超過 10 MB");
    if (!hasApi) {
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const isDriverHelperDocument = String(documentLabel || "").includes("司機幫手");
    const name = isDriverHelperDocument
      ? renamedAttachment(file, "司機幫手", plateNo || "圖片")
      : renamedAttachment(file, plateNo, documentLabel);
    const vehicle = findVehicleByPlate(plateNo);
    const dealerName = vehicle?.dealer_partner_id ? partnerName(vehicle.dealer_partner_id) : "";
    const isInsuranceDocument = /保險|報價|要保|用印|保單|收據|批改|批加|刷卡/.test(String(documentLabel || name));
    const folder = isInsuranceDocument
      ? [dealerName || "未指定車商", plateNo || "未指定車牌"].map((part) => safeFolderPart(part)).join("/")
      : isDriverHelperDocument
      ? safeFolderPart("司機幫手")
      : safeFolderPart(plateNo || "general");
    return await storageRequest("upload", { name, type: inferAttachmentType(name, file.type), plate_no: plateNo, dealer_name: dealerName, folder, base64 });
  }

  function inferAttachmentType(name = "", type = "") {
    const explicitType = String(type || "").trim();
    if (explicitType && explicitType !== "application/octet-stream") return explicitType;
    const lowerName = String(name || "").toLowerCase();
    if (lowerName.endsWith(".pdf")) return "application/pdf";
    if (lowerName.endsWith(".png")) return "image/png";
    if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) return "image/jpeg";
    if (lowerName.endsWith(".webp")) return "image/webp";
    if (lowerName.endsWith(".gif")) return "image/gif";
    return explicitType || "";
  }

  function safeFolderPart(value) {
    return String(value || "general").trim().replace(/[\\/:*?"<>|#%{}]+/g, "_").replace(/\s+/g, "_").slice(0, 80) || "general";
  }

  function findVehicleByPlate(plateNo = "") {
    const normalized = String(plateNo || "").trim().toUpperCase();
    return (state.data.vehicles || []).find((vehicle) => String(vehicle.plate_no || "").trim().toUpperCase() === normalized);
  }

  async function uploadDriverDocument(file, driverName = "", documentLabel = "", folderKey = "") {
    if (file.size > 10 * 1024 * 1024) throw new Error("駕駛文件不可超過 10 MB");
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const name = renamedAttachment(file, driverName, documentLabel);
    const digits = String(folderKey || "").replace(/\D/g, "").slice(-10);
    const folder = digits ? `driver-documents-${digits}` : "driver-documents";
    return await supabaseStorageRequest("upload", { name, type: file.type, folder, base64 });
  }

  async function uploadPartnerLogo(file, partnerName = "") {
    if (file.size > 3 * 1024 * 1024) throw new Error("Logo 檔案不可超過 3 MB");
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const ext = file.name.includes(".") ? file.name.split(".").pop() : "png";
    const name = `${partnerName || "partner"} logo.${ext}`;
    return await supabaseStorageRequest("upload", { name, type: file.type, folder: "partner-logos", base64 });
  }

  async function uploadVehicleDocument(file, plateNo = "", documentLabel = "車輛文件") {
    if (file.size > 10 * 1024 * 1024) throw new Error("車輛文件不可超過 10 MB");
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const name = renamedAttachment(file, plateNo || "車輛", documentLabel);
    const folder = `vehicle-documents-${String(plateNo || "unknown").replace(/[^\w.-]+/g, "_")}`;
    return await supabaseStorageRequest("upload", { name, type: file.type, folder, base64 });
  }

  let featureRenderPending=null,workspaceRenderPending=null;
  function requiredFeatureLibraries(){
    const view=state.admin?state.adminView:state.partner?state.partnerView:state.view;
    const names=[];
    if(view==='mailManagement'&&state.admin)names.push(['mailPrint','HeycarMailPrinting']);
    if(view==='adminUsers'&&state.admin)names.push(['staff','HeycarStaffManagement']);
    if(view==='payments'&&state.admin)names.push(['payments','HeycarPayments']);
    if(state.admin&&['home','vehicleLoans','payments'].includes(view)||!state.admin&&!state.partner&&view==='payments')names.push(['officeFeatures','HeycarOfficeFeatures']);
    if(view==='payments'&&!state.admin)names.push(['inspections','HeycarVehicleInspections']);
    if(['heyPoints','equipmentManagement','equipmentLoans','maintenance','maintenanceManagement','serviceRecords','calendar','storage'].includes(view))names.push(['inspections','HeycarVehicleInspections'],['benefits','HeycarBenefits']);
    if(state.admin&&['serviceRecords','maintenanceManagement'].includes(view))names.push(['serviceManagement','HeycarServiceManagement']);
    if(['equipmentManagement','equipmentLoans'].includes(view))names.push(['equipmentTools','HeycarEquipmentTools']);
    if(view==='accidentManagement')names.push(['accidents','HeycarAccidents']);
    if(view==='driverOffboarding')names.push(['offboarding','HeycarOffboarding']);
    if(view==='vehicleInspections')names.push(['inspections','HeycarVehicleInspections'],['archive','HeycarArchive']);
    if(['driverReporting','driverRoster'].includes(view))names.push(['reporting','HeycarDriverReporting']);
    if(['mealOrdering','navigationManagement'].includes(view))names.push(['officeOrders','HeycarOfficeOrders']);
    if(view==='boardManagement')names.push(['board','HeycarBoardManagement']);
    return names.filter(([,global])=>!window[global]);
  }
  let currentVehicleStamp='',currentVehicleDay='',currentVehicleIdentity='',currentVehicleChecked=0,currentVehiclePending=false,assignmentRenderedDay='';
  async function refreshCurrentVehicle(){
    if(document.hidden||!state.apiSession||!state.user||state.admin||state.partner||currentVehiclePending)return;
    const day=today(),identity=state.apiSession;
    if(currentVehicleIdentity!==identity){currentVehicleStamp='';currentVehicleDay='';currentVehicleIdentity=identity;currentVehicleChecked=0;}
    if(day===currentVehicleDay&&state.view!=='myVehicle')return;
    if(Date.now()-currentVehicleChecked<300000)return;
    currentVehicleChecked=Date.now();currentVehiclePending=true;
    try{const result=(await apiRequest('refresh_current_vehicles',{stamp:currentVehicleStamp})).data;
      if(state.apiSession!==identity)return;
      currentVehicleDay=result.day;currentVehicleStamp=result.stamp;
      if(!result.unchanged){state.data.vehicles=result.vehicles||[];if(!document.querySelector('dialog[open],.modal.is-open')&&['home','myVehicle'].includes(state.view))render();}
    }catch(error){console.warn('目前車輛更新未完成');}finally{currentVehiclePending=false;}
  }
  setInterval(()=>{refreshCurrentVehicle();if(state.admin&&document.visibilityState==='visible')document.dispatchEvent(new Event('service-management-tick'));if(state.admin&&assignmentRenderedDay&&assignmentRenderedDay!==today()&&state.adminView==='vehicles'&&!document.querySelector('dialog[open],.modal.is-open'))render();},60000);
  window.addEventListener('focus',refreshCurrentVehicle);document.addEventListener('visibilitychange',refreshCurrentVehicle);
  function render() {
    if(!state.admin||state.adminView!=='officeSpace')disposeOfficeSpace();
    document.body.classList.toggle("is-driver-session",Boolean(state.user&&!state.admin&&!state.partner));
    assignmentRenderedDay=today();
    if(state.user&&!state.admin&&!state.partner&&state.view==='myVehicle')queueMicrotask(refreshCurrentVehicle);
    if (isHiringPath()) {
      renderHiringPage();
      return;
    }
    if (!state.user && !state.admin && !state.partner) {
      if (dispatchRefreshTimer) {
        clearInterval(dispatchRefreshTimer);
        dispatchRefreshTimer = null;
      }
      renderLogin();
      return;
    }
    if(state.admin&&hasApi&&!workspaceReady.has(state.adminView==='officeSpace'?'home':state.adminView||'home')){
      renderBootLoading('正在載入功能資料…');
      if(!workspaceRenderPending)workspaceRenderPending=ensureAdminWorkspaceData(state.adminView||'home').then(()=>{workspaceRenderPending=null;render();}).catch(async error=>{workspaceRenderPending=null;state.adminView='home';if(workspaceReady.has('home'))render();else renderBootLoading('功能資料暫時無法取得，請重新整理');await showAlert(error.message,'載入失敗');});
      return;
    }
    const missing=requiredFeatureLibraries();
    if(missing.length){
      renderBootLoading('正在載入功能…');
      if(!featureRenderPending)featureRenderPending=Promise.all(missing.map(([name])=>ensureOptionalLibrary(name))).then(()=>{featureRenderPending=null;render();}).catch(async error=>{featureRenderPending=null;if(state.admin)state.adminView='home';else if(state.partner)state.partnerView='fleetCases';else state.view='home';render();await showAlert(error.message,'功能載入失敗');});
      return;
    }
    void ensureOwnAvatar();
    saveViewState();
    ensureDispatchAutoRefresh();
    ensureDispatchFlightRefresh();
    ensureAdminChatAutoRefresh();
    if (state.admin) renderAdmin();
    else if (state.partner) renderPartnerPortal();
    else renderDriver();
  }

  function dispatchPageVisible() {
    return Boolean((state.admin && state.adminView === "dispatchCenter") || (state.partner && state.partnerView === "dispatchCenter") || (state.user && state.view === "dispatchCenter"));
  }

  function ensureDispatchFlightRefresh() {
    if (!dispatchPageVisible()) {
      clearInterval(dispatchFlightRefreshTimer);
      dispatchFlightRefreshTimer = null;
      return;
    }
    if (dispatchFlightRefreshTimer) return;
    dispatchFlightRefreshTimer = setInterval(() => {
      if (!dispatchPageVisible() || document.hidden) return;
      const ids = new Set(Array.from(document.querySelectorAll('[data-dispatch-detail]'), el => el.dataset.dispatchDetail));
      scheduleDispatchFlightMiniStatuses((state.data.dispatch_orders || []).filter(order => ids.has(String(order.id))));
    }, FLIGHT_CACHE_MS);
  }

  let dispatchDayLoaded='',dispatchDayPending=null;
  async function refreshDispatchDay(force=false){
    if(!state.apiSession||(!state.admin&&!state.user))return;
    const token=state.apiSession,admin=!!state.admin,date=admin?state.dispatchAdminDateFilter||today():state.dispatchDateFilter||today(),key=token+':'+(admin?'admin':'driver')+':'+date;
    if(!force&&dispatchDayLoaded===key)return;
    if(dispatchDayPending?.key===key)return dispatchDayPending.promise;
    const pending={key,promise:null};
    pending.promise=(async()=>{try{const result=await apiRequest('load_dispatch_day',{date});if(state.apiSession!==token||date!==(admin?state.dispatchAdminDateFilter||today():state.dispatchDateFilter||today()))return;state.data.dispatch_orders=[...(state.data.dispatch_orders||[]).filter(row=>String(row.reservation_date||'').slice(0,10)!==date),...(result.orders||[])];dispatchDayLoaded=key;if((admin&&state.adminView==='dispatchCenter')||(!admin&&state.view==='dispatchCenter'))render();}catch(error){console.warn('Dispatch refresh failed:',error.message);}finally{if(dispatchDayPending===pending)dispatchDayPending=null;}})();
    dispatchDayPending=pending;return pending.promise;
  }
  function ensureDispatchAutoRefresh() {
    const shouldRefresh = Boolean(state.user && state.view === "dispatchCenter" && state.apiSession);
    if (!shouldRefresh && dispatchRefreshTimer) {
      clearInterval(dispatchRefreshTimer);
      dispatchRefreshTimer = null;
      return;
    }
    if (!shouldRefresh || dispatchRefreshTimer) return;
    dispatchRefreshTimer = setInterval(async () => {
      if (!state.user || state.view !== "dispatchCenter" || !state.apiSession) {
        ensureDispatchAutoRefresh();
        return;
      }
      if(document.hidden||navigator.onLine===false)return;
      try {
        await refreshDispatchDay(true);
      } catch (error) {
        console.warn("dispatch refresh failed", error);
      }
    }, 20000);
  }

  function ensureAdminChatAutoRefresh() {
    const shouldRefresh = Boolean(state.admin && state.apiSession);
    if (!shouldRefresh && adminChatRefreshTimer) {
      clearInterval(adminChatRefreshTimer);
      adminChatRefreshTimer = null;
      return;
    }
    if (!shouldRefresh || adminChatRefreshTimer) return;
    void loadAdminChat().then(updateAdminChatDom).catch(error=>{state.adminChatError=error.message;});
    adminChatRefreshTimer = setInterval(async () => {
      if (!state.admin || !state.apiSession) {
        ensureAdminChatAutoRefresh();
        return;
      }
      try {
        const contactId = state.adminChatContactId;
        await loadAdminChat();
        if (state.adminChatOpen && state.adminChatContactId===contactId && (!window.matchMedia("(max-width: 700px)").matches || state.adminChatMobileConversation)) await markAdminChatRead(contactId);
        updateAdminChatDom();
      } catch (error) {
        state.adminChatError = `即時通訊更新失敗：${error.message || error}`;
        updateAdminChatDom();
        console.warn("admin chat refresh failed", error);
      }
    }, 15000);
  }

  function driverNotificationCount() {
    if (!state.user) return 0;
    const unreadAnnouncements = visibleAnnouncements().filter((a) => !isAnnouncementRead(a.id)).length;
    const pendingMessages = mine("personal_messages").filter((item) => item.status === "pending").length;
    const pendingPayments = mine("payment_notices").filter((item) => item.status === "pending").length;
    const pendingMaintenance = mine("maintenance_notifications").filter((item) => item.status === "pending").length;
    return unreadAnnouncements + pendingMessages + pendingPayments + pendingMaintenance;
  }

  function notificationBell() {
    if (!state.user) return "";
    const count = driverNotificationCount();
    return `<button class="notification-bell ${count ? "has-alert" : ""}" data-view="messagesCenter" title="訊息中心" aria-label="訊息中心">
      <span>🔔</span>${count ? `<b>${count > 99 ? "99+" : count}</b>` : ""}
    </button>`;
  }

  function shortDriverName() {
    const name = String(state.user?.name || "").trim();
    if (!name) return "";
    return name;
  }

  function cuteCarLoader(title = "資料載入中", subtitle = "正在整理車隊資料", extraClass = "") {
    return `<div class="cute-car-loader ${extraClass}" role="status" aria-live="polite">
      <div class="cute-car-scene" aria-hidden="true">
        <div class="cute-loader-plane">✈</div>
        <div class="cute-car-road"><span></span><span></span><span></span></div>
        <div class="cute-car">
          <span class="cute-car-body"></span>
          <span class="cute-car-window"></span>
          <span class="cute-car-light"></span>
          <span class="cute-car-wheel wheel-left"></span>
          <span class="cute-car-wheel wheel-right"></span>
        </div>
      </div>
      <strong>${escapeHtml(title)}</strong>
      ${subtitle ? `<small>${escapeHtml(subtitle)}</small>` : ""}
    </div>`;
  }

  function appLoadingMarkup() {
    if (!state.appLoading) return "";
    return `<div class="app-loading-overlay">${cuteCarLoader(state.loadingText || "資料載入中", "請稍候，系統正在更新畫面")}</div>`;
  }

  function renderBootLoading(text = "正在載入系統資料") {
    app.innerHTML = `<div class="login-wrap boot-loading-wrap">${cuteCarLoader(text, "請稍候，正在同步最新資料")}</div>`;
  }

  async function withAppLoading(text, task) {
    state.appLoading = true;
    state.loadingText = text;
    render();
    try {
      return await task();
    } finally {
      state.appLoading = false;
      state.loadingText = "";
      render();
    }
  }

  function layout(content) {
    if (state.admin) {
      app.innerHTML = `
        <div class="app-shell admin-shell">
          <header class="topbar admin-topbar">
            <div class="brand compact-brand">
              <button class="ghost-btn menu-btn" data-action="toggle-admin-sidebar" aria-label="${state.adminCollapsed ? "開啟選單" : "收合選單"}" aria-expanded="${!state.adminCollapsed}" aria-controls="adminSidebar">☰</button>
              <button class="brand-logo-button" data-admin-view="home" title="回到首頁"><img src="${logoUrl}" alt="heycar logo"></button>
              <div class="brand-copy">
                <div class="brand-title admin-position-label" title="${escapeHtml(adminPositionLabel())}">${escapeHtml(adminPositionLabel())}</div>
                <div class="brand-subtitle">${escapeHtml(state.adminProfile?.name || "亞菲得車隊管理")}</div>
              </div>
            </div>
            <div class="userbox">
              <section id="staffNotificationRoot"></section><section id="serviceTodayRoot" class="service-today-root"></section><div class="airport-weather" id="airportWeather">${weatherMarkup()}</div>
              ${ownAvatarButton()}<button class="ghost-btn" data-action="logout">登出</button>
            </div>
          </header>
          <main class="main admin-main">${content}</main>
          ${adminChatWidget()}
          ${appLoadingMarkup()}
        </div>
      `;
      loadAirportWeather();
      if (state.adminView === "home") loadOfficeWeather();
      return;
    }

    if (state.partner) {
      const isDealerPartner = state.partner.partner_type === "dealer";
      app.innerHTML = `
        <div class="app-shell partner-shell${isDealerPartner ? " dealer-shell" : ""}">
          <header class="topbar admin-topbar">
            <div class="brand compact-brand">
              ${isDealerPartner ? `<button class="ghost-btn menu-btn" data-action="toggle-partner-sidebar" aria-label="開啟選單">☰</button>` : ""}
              <img src="${logoUrl}" alt="heycar logo">
              ${state.partner?.logo_url ? `<img class="partner-brand-logo" src="${escapeHtml(state.partner.logo_url)}" alt="${escapeHtml(state.partner.name || "partner")} logo" onerror="this.remove()">` : ""}
              <div class="brand-copy">
                <div class="brand-title">${escapeHtml(state.partner.name || "合作單位")}</div>
                <div class="brand-subtitle">${state.partner.partner_type === "broker" ? "保經作業" : state.partner.partner_type === "repair_shop" ? "保修廠作業" : "合作單位"}</div>
              </div>
            </div>
            <div class="userbox">
              ${!isDealerPartner ? `<div class="airport-weather" id="airportWeather">${weatherMarkup()}</div>` : ""}
              ${ownAvatarButton()}<button class="ghost-btn" data-action="logout">登出</button>
            </div>
          </header>
          <main class="main admin-main">${content}</main>
          ${appLoadingMarkup()}
        </div>
      `;
      if (!isDealerPartner) loadAirportWeather();
      return;
    }

    app.innerHTML = `
      <div class="app-shell">
        <header class="topbar">
          <div class="brand compact-brand">
            <img src="${logoUrl}" alt="heycar logo">
            ${state.partner?.logo_url ? `<img class="partner-brand-logo" src="${escapeHtml(state.partner.logo_url)}" alt="${escapeHtml(state.partner.name || "partner")} logo" onerror="this.remove()">` : ""}
          </div>
          <div class="userbox">
            <div class="airport-weather" id="airportWeather">${weatherMarkup()}</div>
            ${ownAvatarButton()}<button class="ghost-btn" data-action="logout">登出</button>
          </div>
        </header>
        ${renderMarquee()}
        <main class="main">${content}</main>
        ${appLoadingMarkup()}
      </div>
    `;
    loadAirportWeather();
  }


  function activeMarqueeMessages() {
    return (state.data.marquee_messages || [])
      .filter((item) => item.active !== false && item.message)
      .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  }

  function renderMarquee() {
    const messages = activeMarqueeMessages();
    if (!messages.length) return "";
    const text = messages.map((item) => escapeHtml(item.message)).join("　　｜　　");
    return `<div class="marquee-alert"><div class="marquee-track"><span>${text}</span><span>${text}</span><span>${text}</span><span>${text}</span></div></div>`;
  }

  // All clients use Taiwan time; only the selected static image is requested.
  let loginSceneTimer;
  let loginRenderSignature;
  function loginSceneAt(now = new Date()) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(now).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
    const hour = parts.hour;
    const key = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
    const nextHour = hour < 5 ? 5 : hour < 12 ? 12 : hour < 18 ? 18 : 29;
    return { key, greeting: ({ morning: '早安', afternoon: '午安', evening: '晚安' })[key] + '，歡迎回來', nextIn: ((nextHour - hour) * 3600 - parts.minute * 60 - parts.second) * 1000 - now.getMilliseconds() + 100 };
  }

  function refreshLoginScene() {
    clearTimeout(loginSceneTimer);
    const root = document.querySelector('.modern-air-login[data-login-period]');
    if (!root) return;
    const scene = loginSceneAt();
    if (root.dataset.loginPeriod !== scene.key) {
      root.dataset.loginPeriod = scene.key;
      root.querySelector('#loginTitle').textContent = scene.greeting;
      root.querySelector('picture source').srcset = './assets/login-fleet-' + scene.key + '-small-20261126.webp';
      root.querySelector('picture img').src = './assets/login-fleet-' + scene.key + '-detail-20261126.webp';
    }
    loginSceneTimer = setTimeout(refreshLoginScene, scene.nextIn);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshLoginScene(); });

  function renderLogin() {
    loadPublicLoginSlogans();
    const loadingText = "正在驗證登入身分";
    const scene = loginSceneAt();
    const previous = document.querySelector('.modern-air-login');
    const signature = JSON.stringify([state.loginLoading, state.error || '', state.lineBindingMessage || '']);
    if (previous && signature === loginRenderSignature) { refreshLoginScene(); return; }
    loginRenderSignature = signature;
    const entering = !previous;
    app.innerHTML = `
      <div class="login-wrap modern-air-login" data-login-period="${scene.key}">
        <picture class="login-airport-picture" aria-hidden="true"><source media="(max-width:700px)" srcset="./assets/login-fleet-${scene.key}-small-20261126.webp"><img src="./assets/login-fleet-${scene.key}-detail-20261126.webp" alt="" width="1672" height="941" fetchpriority="high" decoding="async"></picture>
        <header class="login-brand-bar">
          <div class="login-brand-lockup">
            ${publicBrandMarkup()}
          </div>
          <span></span>
        </header>
        <section class="login-panel single-login-panel${entering ? ' login-panel-entering' : ''}" aria-labelledby="loginTitle">
          <div class="login-card">
            <div class="login-card-copy">
              <span class="login-eyebrow">HEY!CAR SERVICE PORTAL</span>
              <h1 id="loginTitle">${scene.greeting}</h1>
              ${loginSloganMarkup() || `<div class="login-slogans login-slogans-loading" aria-hidden="true"><span></span></div>`}
            </div>
            <form id="loginForm" class="form-grid ${state.loginLoading ? "is-loading" : ""}">
              <div class="field full login-code-field">

                <div class="login-input-wrap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 7c.8-3.2 3.2-5 7-5s6.2 1.8 7 5"/></svg><input id="loginCode" name="login" aria-label="手機號碼或登入代碼" autocomplete="one-time-code" inputmode="numeric" placeholder="請輸入手機號碼或登入代碼" required ${state.loginLoading ? "disabled" : ""}></div>
              </div>
              <button class="primary-btn field full login-submit" type="submit" ${state.loginLoading ? "disabled" : ""}>
                ${state.loginLoading ? `<span>${loadingText}</span>` : `<span>登入系統</span>`}
              </button>
            </form>
            ${state.loginLoading ? `
              <div class="login-loading-panel" role="status" aria-live="polite">
                ${cuteCarLoader(loadingText, "正在確認登入代碼", "login-car-loader")}
              </div>
            ` : ""}
            ${state.lineBindingMessage ? `<div class="login-line-note">${escapeHtml(state.lineBindingMessage)}</div>` : ""}
            ${state.error ? `<div class="error">${escapeHtml(state.error)}</div>` : ""}
          </div>
        </section>
        <small class="login-security-note">安全連線 · 亞菲得車隊營運系統</small>
      </div>
    `;
    refreshLoginScene();
  }

  function renderDriver() {
    const dispatchCount = dispatchOrdersForDriver().filter((item) => item.status !== "completed").length;
    const unread = visibleAnnouncements().filter((a) => !isAnnouncementRead(a.id)).length;
    const pendingMaint = mine("maintenance_notifications").filter((x) => x.status === "pending").length;
    const pendingPay = mine("payment_notices").filter((x) => x.status === "pending").length;
    const pendingMsg = mine("personal_messages").filter((x) => x.status === "pending").length;
    const showLinkCenter = (state.data.driver_links || []).length > 0;

        if (state.view === "home") {
          if (canShowDriverFeature("vehicleInspections")) void ensureInspectionSummary();
          layout(`
            <div class="dashboard-grid">
          ${driverFeature("dispatchCenter", "派趟中心", "今日與未完成派趟", dispatchCount)}
          ${driverFeature("driverReporting", "司機報班", "每月休假填報與審核進度", 0)}
          ${driverFeature("vehicleInspections", "車輛檢查", "外觀、車內與儀表照片回報", state.inspectionPendingCount || 0)}
          ${driverFeature("messagesCenter", "訊息中心", "公告與私人訊息", unread + pendingMsg)}
          ${driverFeature("myVehicle", "我的車輛", "行照與車輛資訊", 0)}
          ${driverFeature("calendar", "共同行事曆", "車隊派車與作業排程", 0)}
          ${driverFeature("maintenance", "保養維修", "保養與維修派工", pendingMaint)}
          ${driverFeature("payments", "費用管理", "費用與款項通知", pendingPay)}
          ${driverFeature("equipmentLoans","用品租借","安全座椅與增高墊借還",0)}
          ${driverFeature("heyPoints","HEY POINT","我的點數與禮品兌換",0)}
          ${driverFeature("feedback", "意見反饋", "回報問題與查看回覆", 0)}
          ${driverFeature("driverHelper", "\u53f8\u6a5f\u5e6b\u624b", "\u6559\u5b78\u6587\u7ae0\u8207\u5e38\u7528\u6307\u5357", 0)}

          ${driverFeature("flights", "航班資訊", "桃園機場航班查詢", 0)}
          ${driverFeature("emergency", "緊急事件", "查看事件處理流程", 0)}
          ${driverFeature("broadcast", "機場轉播", "即時觀看機場影像", 0)}
            </div>
          `);
      return;
    }

    const views = {
      heyPoints: benefitsPlaceholder,
      equipmentLoans: benefitsPlaceholder,
      vehicleInspections: inspectionPlaceholder,
      driverReporting: reportingPlaceholder,
      announcements: driverAnnouncements,
      dispatchCenter: driverDispatchCenter,
      messagesCenter: driverMessagesCenter,
      myVehicle: driverMyVehicle,
      maintenance: () => driverTaskList("maintenance_notifications", "保養維修"),
      payments: () => driverTaskList("payment_notices", "費用管理"),
      messages: () => driverTaskList("personal_messages", "私人訊息"),
      feedback: driverFeedback,
      driverHelper: driverHelper,

      emergency: driverEmergency,
      broadcast: driverBroadcast,
      flights: driverFlights,
      calendar: () => renderCalendar(false)
    };
    if (!canShowDriverFeature(state.view) || !views[state.view]) {
      state.view = "home";
      renderDriver();
      return;
    }
    layout(`<section class="driver-workspace" data-driver-view="${escapeHtml(state.view)}">${views[state.view]()}</section>`);
    if(state.view==="dispatchCenter")void refreshDispatchDay();
    if(["heyPoints","equipmentLoans"].includes(state.view))mountBenefits(false,state.view==="heyPoints"?"points":"equipment");
    if (state.view === "vehicleInspections") mountVehicleInspections(true);
    if (state.view === "driverReporting") mountDriverReporting(true);
  }

  let inspectionSummaryAt = 0, inspectionSummarySession = "", inspectionSummaryLoading = false;
  async function ensureInspectionSummary() {
    if (!state.user || !state.apiSession || inspectionSummaryLoading || inspectionSummarySession === state.apiSession && Date.now()-inspectionSummaryAt<60000) return;
    inspectionSummaryLoading=true;const token=state.apiSession;
    try {const result=await apiRequest("inspection_load",{page:1,status:"all"});if(state.apiSession===token){state.inspectionPendingCount=(result.data.counts.pending||0)+(result.data.counts.returned||0);inspectionSummarySession=token;inspectionSummaryAt=Date.now();if(state.view==="home")render();}}
    catch(error){inspectionSummaryAt=Date.now();inspectionSummarySession=token;}
    finally {inspectionSummaryLoading=false;}
  }
  function adminNavPending(key){if(key==='feedbacks')return state.feedbackPending??(state.data.feedbacks||[]).filter(row=>!row.admin_reply).length;if(key==='vehicleLoans')return state.loanPending??(adminCan('vehicleLoans')?vehicleLoanOccupancy().filter(row=>['pending_approval','return_pending'].includes(row.status)).length:0);return 0;}
  function benefitsPlaceholder(){return '<div id="benefitsRoot"></div>';}
  document.addEventListener("click",event=>{const b=event.target.closest("[data-service-photos]");if(b)window.HeycarBenefits.showPhotos({api:apiRequest,referenceId:b.dataset.servicePhotos,title:"保養完成照片"});});
  function mountBenefits(admin,mode){const root=document.getElementById("benefitsRoot");window.HeycarBenefits?.mount(root,{api:apiRequest,admin,mode,drivers:state.data.drivers||[],confirm:showConfirm});if(mode==="equipment")window.HeycarEquipmentTools?.mount(root,{api:apiRequest,admin,driverId:state.user?.id,confirm:showConfirm,refresh:()=>root.querySelector("[data-benefit-refresh]")?.click()});}
  function inspectionPlaceholder() {return '<div id="vehicleInspectionsRoot"></div>';}
  function mountVehicleInspections(driver) {
    window.HeycarVehicleInspections?.mount(document.getElementById("vehicleInspectionsRoot"), {driver,driverId:driver?state.user.id:null,identity:driver?'driver:'+state.user.id:'admin:'+currentAdminChatId(),api:apiRequest,confirm:showConfirm,prompt:showPrompt,alert:showAlert});
  }

  function reportingPlaceholder() {
    return '<div id="driverReportingRoot"></div>';
  }

  async function openVehicleChanges(){
    await ensureOptionalLibrary('vehicleChanges');
    await window.HeycarVehicleChanges.open({api:apiRequest,onSaved:async()=>{for(const view of ['vehicles','drivers','calendar','fleetMaintenance','fleetReports'])workspaceReady.delete(view);if(state.adminView==='vehicles'){await ensureAdminWorkspaceData('vehicles');render();}}});
  }
  document.addEventListener('click',event=>{if(event.target.closest('[data-vehicle-changes]')&&state.admin&&adminCan('vehicles'))openVehicleChanges().catch(error=>showAlert(error.message));});
  function mountDriverReporting(driver) {
    if (!window.HeycarDriverReporting) return;
    window.HeycarDriverReporting.mount(document.getElementById("driverReportingRoot"), {
      back:()=>{state.view="home";render();}, driver, roster:!driver&&state.adminView==="driverRoster", identity: driver ? `driver:${state.user.id}` : `admin:${currentAdminChatId()}:${state.adminView==="driverRoster"?"roster":"reporting"}`,
      api: apiRequest, confirm: showConfirm, prompt: showPrompt, alert: showAlert,
      changeVehicles: !driver&&adminCan("vehicles")?openVehicleChanges:null,
      manageDealers: !driver&&adminCan('insurancePartners') ? ()=>document.querySelector('[data-admin-view="insurancePartners"]')?.click() : null,
      editSchedule: !driver&&adminCan('calendar') ? async id=>{
        const session=state.apiSession,view=state.adminView;
        await ensureAdminWorkspaceData('calendar');
        const result=await apiRequest('workspace_record',{table:'calendar_events',id});
        if(state.apiSession!==session||state.adminView!==view)return;
        const i=state.data.calendar_events.findIndex(row=>row.id===id);
        if(i<0)state.data.calendar_events.push(result.data);else state.data.calendar_events[i]=result.data;
        await openModal('calendarEvent',id);
      }:null
    });
  }

  function feature(view, title, desc, count) {
    return `
      <button class="feature-card ${view === "dispatchCenter" ? "dispatch-feature-card" : ""}" data-view="${view}">
        ${count ? `<span class="badge alert-badge">${count}</span>` : ""}
        <span class="feature-icon">${iconSvg(featureIcons[view])}</span>
        <span class="feature-copy">
          <strong>${title}</strong>
        </span>
      </button>
    `;
  }

  function iconSvg(path) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" /></svg>`;
  }

  function mine(table) {
    return state.data[table].filter((row) => row.driver_id === state.user.id || row.target_driver_id === state.user.id);
  }

  function dispatchOrdersForDriver() {
    if (!state.user) return [];
    return (state.data.dispatch_orders || [])
      .filter((row) =>
        row.driver_id === state.user.id ||
        (row.driver_phone && phoneMatches(row.driver_phone, state.user.phone)) ||
        (row.driver_name && row.driver_name === state.user.name)
      )
      .sort(dispatchOrderSort);
  }

  function dispatchOrderSort(a, b) {
    return String(`${a.reservation_date || ""} ${a.reservation_time || ""}`)
      .localeCompare(String(`${b.reservation_date || ""} ${b.reservation_time || ""}`));
  }

  function platformClass(platform = "") {
    const text = String(platform || "");
    if (text.includes("肯驛")) return "canlead";
    if (text.includes("和運")) return "hotai";
    if (text.includes("格上")) return "car-plus";
    return "other";
  }

  function platformLink(platform = "") {
    const text = String(platform || "");
    if (text.includes("肯驛")) return "https://driver.canlead.com.tw/index.aspx";
    if (text.includes("格上")) return "https://apps.apple.com/tw/app/%E8%BB%8A%E9%9A%8A%E6%8E%A5%E9%80%81%E9%81%8A/id1331770557";
    if (text.includes("和運")) return "https://apps.apple.com/tw/app/%E5%92%8C%E9%9B%B2%E5%8F%B8%E6%A9%9F%E5%B9%B3%E5%8F%B0/id6677011032";
    return "";
  }

  function platformDeepLink(platform = "") {
    const text = String(platform || "");
    if (text.includes("肯驛")) return "https://driver.canlead.com.tw/index.aspx";
    if (text.includes("格上")) return "carschedule://";
    if (text.includes("和運")) return "hoyun-driver://";
    return platformLink(platform);
  }

  function platformStoreLink(platform = "") {
    const text = String(platform || "");
    if (text.includes("格上")) return "https://apps.apple.com/tw/app/%E8%BB%8A%E9%9A%8A%E6%8E%A5%E9%80%81%E9%81%8A/id1331770557";
    if (text.includes("和運")) return "https://apps.apple.com/tw/app/%E5%92%8C%E9%9B%B2%E5%8F%B8%E6%A9%9F%E5%B9%B3%E5%8F%B0/id6677011032";
    return platformLink(platform);
  }

  function openPlatformApp(platform = "") {
    const deepLink = platformDeepLink(platform);
    const fallback = platformStoreLink(platform);
    if (!deepLink && !fallback) return;
    const startedAt = Date.now();
    if (deepLink) window.location.href = deepLink;
    if (fallback && fallback !== deepLink) {
      setTimeout(() => {
        if (!document.hidden && Date.now() - startedAt < 1800) window.location.href = fallback;
      }, 1200);
    }
  }

  function dispatchSummaryLine(order) {
    return [order.trip_type || "派趟", [order.city, order.district].filter(Boolean).join(""), fmtDate(order.reservation_date)].filter(Boolean).join("｜");
  }

  function dispatchDisplayDate(value) {
    return fmtDate(value).replaceAll("-", "/");
  }

  function driverFleet() {
    return state.user.fleet_name || fleetNames(false)[0] || "亞菲得車隊";
  }

  function driverDealer() {
    const dealerId = state.user?.dealer_partner_id || "";
    if (dealerId) {
      const dealer = (state.data.insurance_partners || []).find((item) => item.id === dealerId);
      if (dealer) return dealer;
    }
    const fleet = String(state.user?.fleet_name || "").trim();
    return (state.data.insurance_partners || []).find((item) => item.partner_type === "dealer" && item.name === fleet) || null;
  }

  function currentDriverDealerName() {
    return driverDealer()?.name || state.user?.fleet_name || "";
  }

  function driverFrontendPermissions() {
    let permissions = driverDealer()?.frontend_permissions;
    if (typeof permissions === "string") {
      try { permissions = JSON.parse(permissions || "{}"); } catch { permissions = null; }
    }
    if (!permissions || typeof permissions !== "object" || Array.isArray(permissions)) return null;
    return permissions;
  }

  function canShowDriverFeature(view) {
    if (view === "links")return false;
    if (view === "vehicleInspections" && state.user?.pending_offboarding) return true;
    if (view === "driverReporting") return reportingEnabledForDealer(driverDealer()) && ["跑趟中", "待上線"].includes(state.user?.driver_status);
    const permissions = driverFrontendPermissions();
    return !permissions || permissions[view] !== false;
  }

  function reportingEnabledForDealer(dealer) {
    if (!dealer || dealer.partner_type !== "dealer" || dealer.active === false) return false;
    let permissions = dealer.frontend_permissions;
    if (typeof permissions === "string") { try { permissions = JSON.parse(permissions); } catch { permissions = {}; } }
    return Object.prototype.hasOwnProperty.call(permissions || {}, "driverReporting")
      ? permissions.driverReporting === true : dealer.name === "亞菲得股份有限公司";
  }

  function driverFeature(view, title, desc, count) {
    return canShowDriverFeature(view) ? feature(view, title, desc, count) : "";
  }

  function driverAssignedVehicles() {
    if (!state.user) return [];
    return (state.data.vehicles || []).filter((vehicle) => vehicleMatchesDriver(vehicle, state.user));
  }

  function driverDispatchCenter() {
    const selectedDate = state.dispatchDateFilter || today();
    const orders = dispatchOrdersForDriver().filter((item) => String(item.reservation_date || "").slice(0, 10) === selectedDate);
    scheduleDispatchFlightMiniStatuses(orders);
    return `<section class="driver-dispatch-page">
      <div class="dispatch-date-switcher driver-toolbar driver-dispatch-toolbar">
        ${backButton()}
        <button class="ghost-btn" data-dispatch-date-shift="-1" aria-label="前一天">‹</button>
        <input type="date" value="${escapeHtml(selectedDate)}" data-dispatch-date-input>
        <button class="ghost-btn" data-dispatch-date-shift="1" aria-label="後一天">›</button>
        ${driverRefreshButton()}
      </div>
      <div class="dispatch-card-list">
        ${orders.length ? orders.map(dispatchOrderCard).join("") : `<div class="empty">這一天沒有派趟資料</div>`}
      </div>
    </section>`;
  }

  function dispatchOrderCard(order,admin=false){
    const updated=!admin&&dispatchOrderNeedsAttention(order),flight=dispatchFlightStatusLabel(order),area=[order.city,order.district].filter(Boolean).join('')||'未填地區';
    const vendor=order.assigned_vendor||order.vendor_name||(admin?'未指定車商':driverFleet());
    return `<article class="dispatch-order-card dispatch-trip-card ${admin?'dispatch-admin-card':'dispatch-driver-card'} ${platformClass(order.source_platform)} ${order.status==='completed'?'is-completed':''} ${updated?'is-updated':''}">
      <button type="button" data-dispatch-detail="${escapeHtml(order.id)}" aria-label="查看訂單 ${escapeHtml(order.booking_no||'')}">
        <span class="dispatch-clock"><strong>${escapeHtml(order.reservation_time||'--:--')}</strong><small>${escapeHtml(order.trip_type||'接送')}</small></span>
        <span class="dispatch-card-content"><span class="dispatch-card-heading"><b class="dispatch-platform-tag">${escapeHtml(order.source_platform||'派趟')}</b><b class="dispatch-card-route">${escapeHtml(area)}</b><span class="dispatch-status-chip ${flight.className}" data-dispatch-flight-key="${escapeHtml(dispatchFlightCacheKey(order))}">${escapeHtml(flight.text)}</span></span>
          <span class="dispatch-card-reference"><b>${escapeHtml(order.booking_no||'未填單號')}</b>${order.flight_no?'<span>航班 '+escapeHtml(normalizeFlightNumber(order.flight_no))+'</span>':''}${updated?'<em class="dispatch-updated-chip">已更新</em>':''}</span>
          <span class="dispatch-card-people"><span class="dispatch-vendor">${escapeHtml(vendor)}</span><span class="${order.driver_name?'':'dispatch-unassigned'}">${escapeHtml(order.driver_name||(!admin&&state.user?.name)||'待指派司機')}</span></span>
        </span>
      </button></article>`;
  }

  function dispatchFlightCacheKey(order = {}) {
    const no = normalizeFlightNumber(order.flight_no);
    if (!no) return "";
    return `${no}|${fmtDate(order.reservation_date)}|${String(order.trip_type || "").includes("送") ? "departure" : "arrival"}`;
  }

  function dispatchFlightStatusLabel(order = {}) {
    if (!order.flight_no) return { text: "無航班", className: "unknown" };
    const cached = state.dispatchFlightStatuses[dispatchFlightCacheKey(order)];
    if (!cached) return { text: "查詢中", className: "loading" };
    if (cached.loading) return { text: "查詢中", className: "loading" };
    if (cached.error || !cached.flight) return { text: "查無", className: "unknown" };
    const status = flightStatusText(cached.flight, cached.direction);
    if (/已抵達|抵達|arriv|landed/i.test(status)) return { text: "已抵達", className: "landed" };
    if (/取消|cancel/i.test(status)) return { text: "取消", className: "cancelled" };
    if (/延|delay/i.test(status)) return { text: "延遲", className: "delayed" };
    return { text: "準點", className: "ontime" };
  }

  function dispatchFlightFresh(cached) {
    return Boolean(cached && Date.now() - cached.fetchedAt < FLIGHT_CACHE_MS);
  }

  async function loadDispatchFlightMiniStatus(order = {}) {
    const key = dispatchFlightCacheKey(order);
    if (!key) return null;
    if (dispatchFlightRequests.has(key)) return dispatchFlightRequests.get(key);
    if (dispatchFlightFresh(state.dispatchFlightStatuses[key])) return state.dispatchFlightStatuses[key];
    const request = (async () => {
      const direction = String(order.trip_type || "").includes("送") ? "departure" : "arrival";
      try {
        const flight = await fetchFlightStatus(order.flight_no, direction, fmtDate(order.reservation_date), "KHH", "kaohsiung", false);
        state.dispatchFlightStatuses[key] = { flight, direction, fetchedAt: Date.now() };
      } catch (error) {
        state.dispatchFlightStatuses[key] = { error: error.message || String(error), fetchedAt: Date.now() };
      }
      const status = dispatchFlightStatusLabel(order);
      document.querySelectorAll('[data-dispatch-flight-key]').forEach(element => {
        if (element.dataset.dispatchFlightKey !== key) return;
        element.textContent = [element.dataset.dispatchArea, status.text].filter(Boolean).join(" ");
        element.classList.remove("ontime", "landed", "delayed", "cancelled", "loading", "unknown");
        element.classList.add(status.className || "unknown");
      });
      return state.dispatchFlightStatuses[key];
    })();
    dispatchFlightRequests.set(key, request);
    try { return await request; } finally { dispatchFlightRequests.delete(key); }
  }

  function scheduleDispatchFlightMiniStatuses(orders = []) {
    const unique = new Map(orders.filter(order => order.flight_no).map(order => [dispatchFlightCacheKey(order), order]));
    unique.forEach(order => { void loadDispatchFlightMiniStatus(order); });
  }

  function dispatchSeenKey(id) {
    return `afide-dispatch-seen-${id}`;
  }

  function dispatchOrderNeedsAttention(order) {
    if (!order?.id || !order.updated_at) return false;
    return localStorage.getItem(dispatchSeenKey(order.id)) !== String(order.updated_at);
  }

  function markDispatchOrderSeen(order) {
    if (order?.id && order.updated_at) localStorage.setItem(dispatchSeenKey(order.id), String(order.updated_at));
  }

  function shiftDate(dateText, days) {
    const base = new Date(`${dateText || today()}T12:00:00+08:00`);
    if (Number.isNaN(base.getTime())) return today();
    base.setDate(base.getDate() + Number(days || 0));
    return base.toISOString().slice(0, 10);
  }

  function applyAdminDispatchDate(date, form) {
    state.dispatchAdminDateFilter = date;
    const data = new FormData(form);
    state.dispatchSearch = String(data.get("search") || "").trim();
    state.dispatchDriverFilter = String(data.get("driver") || "").trim();
    state.dispatchTimeFilter = String(data.get("time") || "").trim();
    state.dispatchFiltersOpen = Boolean(form.closest("details")?.open);
    render();
  }

  function openDispatchDetail(id) {
    const item = (state.data.dispatch_orders || []).find((row) => String(row.id) === String(id));
    if (!item) return;
    markDispatchOrderSeen(item);
    const link = platformLink(item.source_platform);
    const modal = document.createElement("div");
    modal.className = "modal-backdrop dispatch-detail-backdrop";
    modal.innerHTML = `<div class="modal dispatch-detail-modal" role="dialog" aria-modal="true" aria-labelledby="dispatchDetailTitle">
      <div class="loan-detail-hero dispatch-detail-hero ${platformClass(item.source_platform)}">
        <div>
          <small>${escapeHtml(item.source_platform || "派趟訂單")}</small>
          <h3 id="dispatchDetailTitle">${escapeHtml(item.booking_no || "-")}</h3>
          <p>${escapeHtml(dispatchSummaryLine(item))}</p>
        </div>
        <button class="icon-close-btn" data-close-modal aria-label="關閉">${iconSvg("M6 6l12 12M18 6 6 18")}</button>
      </div>
      <div class="dispatch-detail-body">
        <div class="dispatch-flight-box" data-dispatch-flight-status="${escapeHtml(item.id)}">
          ${item.flight_no ? `<strong>${escapeHtml(normalizeFlightNumber(item.flight_no) || item.flight_no)}</strong><span>查詢小港航班狀態中...</span>` : `<span>此訂單沒有航班編號</span>`}
        </div>
        <div class="dispatch-detail-list">
          ${[
            ["來源平台", item.source_platform],
            ["預約編號", item.booking_no],
            ["指定車商", item.assigned_vendor || item.vendor_name || "未指定車商"],
            ["會員姓名", item.member_name],
            ["電話", item.phone],
            ["類型", item.trip_type],
            ["預約日期", dispatchDisplayDate(item.reservation_date)],
            ["預約時間", item.reservation_time],
            ["車型", item.vehicle_type],
            ["航站", item.terminal],
            ["成人數", item.adult_count],
            ["兒童數", item.child_count],
            ["行李", item.luggage],
            ["航班編號", item.flight_no],
            ["停站地址", item.stop_address],
            ["請準備安全座椅", item.child_seat || "無"],
            ["備註", item.vendor_notes || item.other_notes]
          ].map(([label, value]) => `<div><small>${escapeHtml(label)}</small><strong>${escapeHtml(value || "-")}</strong></div>`).join("")}
        </div>
        <div class="dispatch-detail-actions">
          ${state.user && item.status !== "completed" ? `<button class="primary-btn" data-dispatch-complete="${escapeHtml(item.id)}">完成</button>` : ""}
          ${link ? `<button class="ghost-btn" type="button" data-open-platform="${escapeHtml(item.source_platform || "")}">連接平台</button>` : ""}
        </div>
      </div>
    </div>`;
    document.body.appendChild(modal);
    if (item.flight_no) loadDispatchFlightStatus(item);
  }

  async function loadDispatchFlightStatus(order) {
    const box = Array.from(document.querySelectorAll("[data-dispatch-flight-status]"))
      .find((element) => element.dataset.dispatchFlightStatus === String(order.id));
    if (!box || !cfg.FLIGHT_INFO_URL) return;
    try {
      const direction = String(order.trip_type || "").includes("送") ? "departure" : "arrival";
      const cached = await loadDispatchFlightMiniStatus(order);
      if (cached?.error) throw new Error(cached.error);
      const flight = cached?.flight;
      if (!flight) {
        box.innerHTML = `<strong>${escapeHtml(normalizeFlightNumber(order.flight_no) || order.flight_no)}</strong><span>高雄機場暫查無此航班狀態</span><small>支援正式班號與共掛班號，若日期太遠可能尚未進入即時資料。</small>`;
        return;
      }
      const status = flightStatusText(flight, direction);
      box.innerHTML = `<strong>${escapeHtml(normalizeFlightNumber(order.flight_no) || order.flight_no)}</strong><span class="flight-status ${flightStatusClass(status)}">${escapeHtml(status)}</span><small>表定 ${escapeHtml(formatFlightTime(flight.scheduledTime))}｜預計 ${escapeHtml(formatFlightTime(flight.estimatedTime))}</small>`;
    } catch (error) {
      box.innerHTML = `<strong>${escapeHtml(order.flight_no)}</strong><span>航班狀態暫時無法讀取</span>`;
    }
  }

  function vehicleHasDriverHistory(vehicle={}){const raw=vehicle.driver_history;if(raw&&typeof raw==='string'){try{const parsed=JSON.parse(raw);if(!Array.isArray(parsed))return true;}catch{return true;}}else if(raw!=null&&!Array.isArray(raw))return true;return parseVehicleDriverHistory(vehicle).some(item=>String(item.driver_name||item.driver_id||'').trim());}
  function vehicleMatchesDriver(vehicle = {}, driver = {}) {
    const id = String(driver.id || '').trim(), name = String(driver.name || '').trim();
    if (!id && !name) return false;
    const activeHistory = vehicleActiveDriverRecords(vehicle);
    if (vehicleHasDriverHistory(vehicle)) return activeHistory.some(item => item.driver_id ? Boolean(id) && String(item.driver_id) === id : Boolean(name) && String(item.driver_name || '').trim() === name);
    return Boolean(id) && (String(vehicle.current_driver_id || '') === id || parseAssignedDriverIds(vehicle).includes(id)) || Boolean(name) && String(vehicle.assigned_driver_names || '').split('/').map(n => n.trim()).filter(Boolean).includes(name);
  }

  function parseAssignedDriverIds(vehicle = {}) {
    const raw = vehicle.assigned_driver_ids;
    if (Array.isArray(raw)) return raw.map(String);
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw || "[]");
        if (Array.isArray(parsed)) return parsed.map(String);
      } catch {}
      return raw.split(/[,\s/]+/).map((value) => value.trim()).filter(Boolean);
    }
    return [];
  }

  function vehicleUpcomingCalendar(vehicle) {
    const plate = String(vehicle?.plate_no || "").trim().toUpperCase();
    const vehicleId = vehicle?.id || "";
    const todayValue = today();
    return calendarItems(false)
      .filter((item) => String(item.event_date || "") >= todayValue)
      .filter((item) => {
        const itemPlate = String(item.plate_no || "").trim().toUpperCase();
        return (vehicleId && item.vehicle_id === vehicleId) || (plate && itemPlate === plate);
      })
      .sort((a, b) => String(a.event_date || "").localeCompare(String(b.event_date || "")) || String(a.event_time || "").localeCompare(String(b.event_time || "")))
      .slice(0, 8);
  }

  async function showDriverVehicleLocation(button) {
    if(button.disabled||!state.user||state.admin||state.partner)return;
    const id=button.dataset.driverVehicleLocation;
    if(!driverAssignedVehicles().some(vehicle=>String(vehicle.id)===id))return;
    const panel=button.closest('.my-vehicle-location').querySelector('[data-driver-location-result]');
    const session=state.apiSession;
    button.disabled=true;panel.hidden=false;
    panel.textContent='正在向衛星犬查詢…';
    try{
      const result=await apiRequest('driver_vehicle_location',{vehicle_id:id});
      if(!button.isConnected||state.apiSession!==session)return;
      const point=result.location;
      if(!point){panel.textContent=result.message||'目前沒有可用的定位。';return;}
      const time=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(point.recorded_at));
      const map='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(point.lat+','+point.lng);
      panel.innerHTML='<strong>'+escapeHtml(point.address||'已取得衛星定位')+'</strong><small>回報時間 '+escapeHtml(time)+(point.stale?' · 定位待更新':'')+'</small><a class="soft-btn" href="'+escapeHtml(map)+'" target="_blank" rel="noopener noreferrer">在地圖查看</a>';
      button.textContent='更新車輛定位';
    }catch(error){
      if(button.isConnected&&state.apiSession===session)panel.textContent=error.message||'定位暫時無法查詢。';
    }finally{button.disabled=false;}
  }

  function driverMyVehicle() {
    const vehicles = driverAssignedVehicles();
    return `
      ${pageHeader("我的車輛")}
      <div class="my-vehicle-list enhanced-vehicles">
        ${vehicles.length ? vehicles.map((vehicle) => {
          const events = vehicleUpcomingCalendar(vehicle);
          const rescuePhone = insuranceCompanyPhone(vehicle.voluntary_insurance_company || vehicle.insurance_company) || vehicle.roadside_assistance_phone || "-";
          return `<article class="my-vehicle-card">${vehicleVisualArt(vehicle)}
            <header class="my-vehicle-head">
              <span class="plate-chip">${escapeHtml(vehicle.plate_no || "-")}</span>
              <div><strong>${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" ") || "未設定車型")}</strong><small>${escapeHtml(vehicle.status || "未設定狀態")}</small></div>
            </header>
            <div class="my-vehicle-info">
              <div><small>油品</small><strong>${escapeHtml(vehicle.fuel_type || "-")}</strong></div>
              <div><small>道路救援</small><strong>${rescuePhone !== "-" ? `<a href="tel:${escapeHtml(rescuePhone)}">${escapeHtml(rescuePhone)}</a>` : "-"}</strong></div>
              <div><small>行照</small>${vehicle.registration_doc_url ? `<button class="soft-btn" data-preview-file="${escapeHtml(vehicle.registration_doc_url)}" data-preview-name="${escapeHtml(vehicle.registration_doc_name || `${vehicle.plate_no || "車輛"} 行照`)}" data-preview-type="">查看行照</button>` : `<strong>-</strong>`}</div>
            </div>
            <section class="my-vehicle-location" aria-label="衛星犬車輛定位">
              <button type="button" class="ghost-btn" data-driver-vehicle-location="${escapeHtml(vehicle.id)}">查看車輛定位</button>
              <div class="my-vehicle-location-result" data-driver-location-result aria-live="polite" hidden></div>
            </section>
            <section class="my-vehicle-schedule">
              <h3>未來行事曆</h3>
              ${events.length ? events.map((event) => `<div class="my-vehicle-event ${escapeHtml(event.event_type || "other")}">
                <time>${fmtDate(event.event_date)} ${escapeHtml(event.event_time || "")}</time>
                <strong>${escapeHtml(calendarTypeName(event.event_type))}</strong>
                <span>${escapeHtml(event.vendor || "未指定廠商")}</span>
                <p>${escapeHtml(event.content || "無詳細內容")}</p>
              </div>`).join("") : `<div class="empty mini-empty">目前沒有未來行程</div>`}
            </section>
          </article>`;
        }).join("") : `<div class="empty">目前沒有指派車輛，若資料有誤請聯絡管理中心。</div>`}
      </div>
    `;
  }

  function visibleAnnouncements() {
    const dealerName = currentDriverDealerName();
    const legacyFleet = driverFleet();
    return state.data.announcements.filter((item) => {
      const target = item.target_fleet || item.target_dealer || "全部車隊";
      return !target || target === "全部車隊" || target === "全部車商" || target === dealerName || target === legacyFleet;
    });
  }

  function backButton() {return '<button type="button" class="ghost-btn driver-back" data-view="home" aria-label="返回司機首頁" title="返回"><span aria-hidden="true">返回</span></button>';}
  function driverRefreshButton(){return '<button type="button" class="ghost-btn driver-refresh" data-action="driver-refresh" aria-label="重新整理" title="重新整理"><span aria-hidden="true">↻</span></button>';}
  function pageHeader(_title='',actions=''){return '<div class="driver-page-head driver-toolbar">'+backButton()+'<div class="driver-head-actions driver-toolbar-controls">'+actions+'</div>'+driverRefreshButton()+'</div>';}

  function driverAnnouncements() {
    const list = [...visibleAnnouncements()].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const pageSize = 5;
    const maxPage = Math.max(1, Math.ceil(list.length / pageSize));
    state.page = Math.min(state.page, maxPage);
    const pageItems = list.slice((state.page - 1) * pageSize, state.page * pageSize);
    return `
      ${pageHeader("公佈欄", `      <div class="pager">
        <button class="ghost-btn" data-page="${state.page - 1}" ${state.page <= 1 ? "disabled" : ""}>上一頁</button>
        <span>${state.page} / ${maxPage}</span>
        <button class="ghost-btn" data-page="${state.page + 1}" ${state.page >= maxPage ? "disabled" : ""}>下一頁</button>
      </div>`)}
      <div class="luxury-card-mesh">
        ${pageItems.length ? pageItems.map((a) => `
          <article class="modern-luxury-item ${isAnnouncementRead(a.id) ? "is-muted" : ""}">
            <div class="lux-item-top">
              <div class="lux-item-title-group"><div class="lux-item-title">${escapeHtml(a.title)}</div><div class="lux-item-meta">發布日期：${fmtDate(a.created_at)}</div></div>
              ${statusBadge(isAnnouncementRead(a.id) ? "read" : "pending")}
            </div>
            <div class="lux-item-body">${escapeHtml(a.content)}</div>
            ${attachmentLink(a)}
            ${!isAnnouncementRead(a.id) ? `<div class="lux-item-actions"><button class="primary-btn" data-read-ann="${a.id}">確認已閱讀</button></div>` : ""}
          </article>
        `).join("") : `<div class="empty">目前沒有公告</div>`}
      </div>

    `;
  }

  function isAnnouncementRead(announcementId) {
    return state.data.announcement_reads.some((r) => r.announcement_id === announcementId && r.driver_id === state.user.id);
  }

  function driverMessagesCenter() {
    const announcements = visibleAnnouncements().map((item) => ({ ...item, message_kind: "公告" }));
    const personal = mine("personal_messages").map((item) => ({ ...item, message_kind: "私人訊息" }));
    const allItems = [...announcements, ...personal].sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
    const items = allItems.filter((item) => {
      const isRead = item.message_kind === "公告" ? isAnnouncementRead(item.id) : item.status !== "pending";
      return state.messageReadFilter === "read" ? isRead : !isRead;
    });
    return `
      ${pageHeader("訊息中心", `<div class="message-tabs">
        <button class="filter-btn ${state.messageReadFilter === "unread" ? "active" : ""}" data-message-filter="unread">未閱讀</button>
        <button class="filter-btn ${state.messageReadFilter === "read" ? "active" : ""}" data-message-filter="read">已閱讀</button>
      </div>`)}
      <div class="message-center-list">
        ${items.length ? items.map((item) => {
          const isAnnouncement = item.message_kind === "公告";
          const isRead = isAnnouncement ? isAnnouncementRead(item.id) : item.status !== "pending";
          return `<article class="message-center-row ${isRead ? "is-muted" : ""}">
            <span class="message-kind ${isAnnouncement ? "announcement" : "personal"}">${item.message_kind}</span>
            <div><strong>${escapeHtml(item.title || "私人訊息")}</strong><p>${escapeHtml(item.content || "")}</p>${attachmentLink(item)}</div>
            <time>${fmtDate(item.created_at)}</time>
            ${isAnnouncement && !isRead ? `<button class="primary-btn" data-read-ann="${item.id}">標記已讀</button>` : ""}
            ${!isAnnouncement && item.status === "pending" ? `<button class="primary-btn" data-task-status="personal_messages:${item.id}:completed">標記已讀</button>` : statusBadge(item.status === "completed" ? "read" : item.status || "read")}
          </article>`;
        }).join("") : `<div class="empty">${state.messageReadFilter === "read" ? "目前沒有已閱讀訊息" : "目前沒有未閱讀訊息"}</div>`}
      </div>
    `;
  }

  function helperReadKey() {
    return `afide-helper-read-${state.user?.id || "guest"}`;
  }

  function helperReadSet() {
    try { return new Set(JSON.parse(localStorage.getItem(helperReadKey()) || "[]")); } catch { return new Set(); }
  }

  function isHelperArticleRead(id) {
    return helperReadSet().has(id);
  }

  function markHelperArticleRead(id) {
    if (!id) return;
    const set = helperReadSet();
    set.add(id);
    localStorage.setItem(helperReadKey(), JSON.stringify([...set]));
  }

  function driverHelper() {
    const articles = (state.data.driver_helper_articles || [])
      .filter((item) => item.active !== false)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(b.created_at || "").localeCompare(String(a.created_at || "")));
    const defaultCategory = "一般教學";
    const categories = [...new Set(articles.map((item) => item.category || defaultCategory))];
    if (state.driverHelperCategory && !categories.includes(state.driverHelperCategory)) state.driverHelperCategory = "";
    const visible = state.driverHelperCategory ? articles.filter((item) => (item.category || defaultCategory) === state.driverHelperCategory) : articles;
    return `
      ${pageHeader("司機幫手", `<div class="helper-category-tabs">
        <button class="filter-btn ${state.driverHelperCategory === "" ? "active" : ""}" data-helper-category="">全部</button>
        ${categories.map((category) => `<button class="filter-btn ${state.driverHelperCategory === category ? "active" : ""}" data-helper-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join("")}
      </div>`)}
      <div class="helper-article-list helper-readable-list">
        ${visible.length ? visible.map((item) => {
          const read = isHelperArticleRead(item.id);
          return `<details class="helper-article-card ${read ? "is-read" : "is-unread"}" data-helper-detail="${item.id}">
            <summary>
              <span class="helper-article-title"><strong>${escapeHtml(item.title || "未命名文章")}</strong><small>${fmtDate(item.created_at)}</small></span>
              <span class="helper-article-category">${escapeHtml(item.category || defaultCategory)}</span>
            </summary>
            <div class="helper-content">
              ${item.cover_url ? `<button class="helper-cover-button" data-preview-file="${escapeHtml(item.cover_url)}" data-preview-name="${escapeHtml(item.cover_name || item.title || "圖片")}" data-preview-type="image/*"><img src="${escapeHtml(item.cover_url)}" alt="${escapeHtml(item.title || "文章圖片")}"></button>` : ""}
              ${sanitizeRichHtml(item.content_html || "")}
            </div>
          </details>`;
        }).join("") : `<div class="empty">目前沒有司機幫手文章</div>`}
      </div>
    `;
  }



  function driverFeedback() {
    const items = mine("feedbacks").sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
    return `
      ${pageHeader("意見反饋", `<button class="primary-btn" data-modal="feedback">新增反饋</button>`)}
      <div class="feedback-list feedback-workspace">
        ${items.length ? items.map((item) => `<article class="feedback-row feedback-card">
          <div><span class="message-kind personal">${escapeHtml(item.category || "其他")}</span><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.content)}</p></div>
          <div class="feedback-reply">${item.admin_reply ? `<small>管理中心回覆</small><p>${escapeHtml(item.admin_reply)}</p>` : `<small>等待管理中心回覆</small>`}</div>
          ${statusBadge(item.status === "待回覆" ? "pending" : "completed")}
        </article>`).join("") : `<div class="empty">尚未提出意見反饋</div>`}
      </div>
    `;
  }

  function maintenancePlate(item){
    const event=(state.data.calendar_events||[]).find(e=>e.id===item.service_schedule_id||e.maintenance_notification_id===item.id);
    return item.plate_no||event?.plate_no||(state.data.vehicles||[]).find(v=>v.id===item.vehicle_id)?.plate_no||'未綁定車牌';
  }
  function adminPositionLabel(){return state.adminProfile?.is_super_admin?'系統管理 · 最高管理員':[state.adminProfile?.department_name||'未設定部門',state.adminProfile?.job_title_name||'未設定職稱'].join(' · ');}

  function driverTaskList(table, title) {
    const isMaint=table==="maintenance_notifications",all=mine(table);
    const cancelPending=item=>item.cancellation_request?.state==='pending'&&item.status==='pending';
    const items=all.filter(item=>!isMaint||(state.driverMaintenanceTab==='completed'?item.status==='completed':state.driverMaintenanceTab==='cancelled'?['cancelled','canceled','returned'].includes(item.status):!['completed','cancelled','canceled','returned'].includes(item.status))).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
    return `
      ${pageHeader(title,isMaint?'<div class="driver-maintenance-tabs">'+[["pending","未完成"],["completed","已完成"],["cancelled","已取消"]].map(([key,label])=>'<button type="button" class="ghost-btn" data-maintenance-tab="'+key+'" aria-pressed="'+(state.driverMaintenanceTab===key)+'">'+label+' '+all.filter(item=>key==='completed'?item.status==='completed':key==='cancelled'?['cancelled','canceled','returned'].includes(item.status):!['completed','cancelled','canceled','returned'].includes(item.status)).length+'</button>').join('')+'</div>':'')}
      <div class="luxury-card-mesh">
        ${items.length ? items.map((item) => `
          <article class="modern-luxury-item ${isMaint?'driver-maintenance-card':''} ${item.status !== "pending" ? "is-muted" : ""}">
            <div class="lux-item-top">
              <div class="lux-item-title-group">
                <div class="lux-item-title">${escapeHtml(item.title || item.subject || item.fee_type || (isMaint?maintenancePlate(item):vehicleName(item.vehicle_id)))}</div>
                <div class="lux-item-meta">${taskMeta(table, item)}</div>
              </div>
              ${table==="payment_notices"&&item.payment_state&&item.payment_state!=="legacy"?'<span class="payment-workflow-state">'+escapeHtml(window.HeycarOfficeFeatures.paymentLabel(item))+'</span>':isMaint&&cancelPending(item)?'<span class="badge">取消待審核</span>':isMaint&&["returned","cancelled","canceled"].includes(item.status)?'<span class="badge">已取消</span>':statusBadge(item.status || "pending")}
            </div>
            ${isMaint&&cancelPending(item)?`<p class="maintenance-cancel-reason">申請取消：${escapeHtml(item.cancellation_request.reason)}<br>審核前原安排仍有效。</p>`:""}
            ${isMaint&&item.status==="pending"&&item.cancellation_request?.state==="rejected"?`<p class="maintenance-cancel-reason">取消未核准：${escapeHtml(item.cancellation_request.review_reason)}</p>`:""}
            ${isMaint&&item.cancelled_reason?`<p class="maintenance-cancel-reason">取消原因：${escapeHtml(item.cancelled_reason)}</p>`:""}
            ${driverTaskBody(table, item, isMaint)}
            ${canShowTaskDetail(table, item) ? attachmentLink(item) : ""}
            ${table==="payment_notices"&&item.payment_state&&item.payment_state!=="legacy" ? window.HeycarOfficeFeatures.driverPaymentActions(item) : item.status === "pending" && canShowTaskDetail(table, item) ? `
              <div class="lux-item-actions">
                ${!isMaint||!cancelPending(item)?`<button class="danger-btn" data-task-status="${table}:${item.id}:returned">${isMaint?"申請取消":"退回"}</button>`:""}
                <button class="primary-btn" data-task-status="${table}:${item.id}:${table === "payment_notices" ? "paid" : "completed"}">${table === "payment_notices" ? "確認" : isMaint ? "已完成" : "已完成"}</button>
              </div>
            ` : ""}
          </article>
        `).join("") : `<div class="empty">目前沒有資料</div>`}
      </div>
    `;
  }

  function taskMeta(table, item) {
    if (table === "maintenance_notifications") {
      return `車輛：${escapeHtml(maintenancePlate(item))}`;
    }
    if (table === "payment_notices") {
      return `金額：${canShowTaskDetail(table,item)?Number(item.amount || 0).toLocaleString():"驗證後查看"}｜日期：${fmtDate(item.due_date)}`;
    }
    return `發送日期：${fmtDate(item.created_at)}`;
  }

  function maintenanceSchedule(item) {
    const date = fmtDate(item.service_date);
    return `
      <div class="maintenance-schedule">
        <div class="schedule-date"><strong>${escapeHtml(date.slice(8) || "--")}</strong><span>${escapeHtml(date.slice(0, 7).replace("-", " / "))}</span></div>
        <div class="schedule-details">
          <span>預計時間</span><strong>${escapeHtml(item.service_time || "尚未指定")}</strong>
          <span>維修廠</span><strong class="maintenance-vendor">${escapeHtml(item.vendor || "尚未指定")}${item.vendor_address?`<a class="ghost-btn maintenance-navigate" href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(item.vendor_address)}&amp;travelmode=driving&amp;dir_action=navigate" target="_blank" rel="noopener" aria-label="導航至${escapeHtml(item.vendor||'維修廠')}">導航</a>`:'<button type="button" class="ghost-btn maintenance-navigate" disabled title="請由後台廠商管理填寫地址">導航</button>'}</strong>
        </div>
      </div>
    `;
  }

  function driverEmergency() {
    const items = (state.data.emergency_events || []).filter((item) => item.active !== false);
    return `
      ${pageHeader("緊急事件")}
      <div class="qa-list helper-article-list helper-readable-list">
        ${items.length ? items.map((item) => `
          <details class="qa-item helper-article-card">
            <summary>
              <span class="helper-article-title"><strong>${escapeHtml(item.title)}</strong></span>
              <span class="helper-article-category">${escapeHtml(item.category || "緊急處理")}</span>
            </summary>
            ${item.summary ? `<p class="qa-summary">${escapeHtml(item.summary)}</p>` : ""}
            <div class="qa-content helper-content">${escapeHtml(item.content || "").replace(/\n/g, "<br>")}</div>
          </details>
        `).join("") : `<div class="empty">目前沒有緊急事件處理流程</div>`}
      </div>
    `;
  }

  function driverBroadcast() {
    const streams = [
      ["桃園機場即時轉播 1", "y3_x8el5ZJY"],
      ["桃園機場即時轉播 2", "wWEnxWA7nnY"],
      ["高雄機場即時轉播", "_hx5akJfzso"]
    ];
    return `
      ${pageHeader("機場轉播")}
      <div class="broadcast-grid">
        ${streams.map(([title, id]) => `
          <article class="broadcast-item">
            <div class="broadcast-video"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0" title="${title}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
            <div class="broadcast-caption"><strong>${title}</strong><a href="https://youtu.be/${id}" target="_blank" rel="noreferrer">在 YouTube 開啟</a></div>
          </article>
        `).join("")}
      </div>
    `;
  }

  function driverFlights(){
    const date=state.flightSearch.date||today();
    return `<section class="flight-page driver-flight-page"><form id="flightSearchForm" class="driver-flight-search-form">
      <div class="driver-toolbar driver-flight-toolbar">${backButton()}<button type="button" class="ghost-btn" data-action="driver-flight-filters" aria-label="選擇機場與日期" aria-controls="driverFlightFilters" aria-expanded="false">篩選</button>
      <input name="flight" value="${escapeHtml(state.flightSearch.query)}" aria-label="航班號碼" placeholder="航班號碼" autocomplete="off" autocapitalize="characters"><button class="primary-btn" type="submit">查詢</button>${driverRefreshButton()}</div>
      <div id="driverFlightFilters" class="driver-flight-filter-panel" hidden><fieldset class="flight-source-choice"><legend class="driver-sr-only">機場資料</legend>${[['taoyuan','桃園'],['kaohsiung','高雄'],['tdx','TDX']].map(([value,label])=>'<label><input type="radio" id="source'+({taoyuan:'Taoyuan',kaohsiung:'Kaohsiung',tdx:'Tdx'})[value]+'" name="flight_source" value="'+value+'" '+(state.flightSearch.source===value?'checked':'')+'><span>'+label+'</span></label>').join('')}</fieldset><label class="driver-flight-date"><span>日期</span><input name="date" type="date" aria-label="航班日期" value="${escapeHtml(date)}"></label></div>
      </form><div id="flightList" class="luxury-card-mesh flight-grid" aria-live="polite"></div></section>`;
  }

  function calendarItemIsCancelled(item) {
    return /^(cancelled|canceled|已取消)$/i.test(String(item.status||'').trim());
  }

  function calendarItems(isAdmin) {
    const items = (state.data.calendar_events || []).filter(item=>!calendarItemIsCancelled(item));
    if (isAdmin) return items;
    if (state.partner?.partner_type === "repair_shop") return repairShopCalendarItems().filter(item=>!calendarItemIsCancelled(item));
    const dealerName = currentDriverDealerName();
    const legacyFleet = driverFleet();
    const visibleCalendarEvents = items.filter((item) => {
      const target = item.fleet_name || "全部車商";
      return !target || target === "全部車隊" || target === "全部車商" || target === dealerName || target === legacyFleet;
    });
    return [...visibleCalendarEvents, ...maintenanceNotificationsAsCalendarItems(visibleCalendarEvents)].filter(item=>!calendarItemIsCancelled(item));
  }

  function repairShopCalendarItems() {
    const partnerNameText = normalizedText(state.partner?.name);
    const assignedToShop = item => item.vendor_partner_id
      ? item.vendor_partner_id === state.partner.id : normalizedText(item.vendor) === partnerNameText;
    const visibleCalendarEvents = (state.data.calendar_events || []).filter(assignedToShop);
    const eventKeys = new Set(visibleCalendarEvents.map((item) => `${item.event_date || ""}|${String(item.plate_no || "").toUpperCase()}|${normalizedText(item.vendor)}`));
    const notificationEvents = (state.data.maintenance_notifications || [])
      .filter(assignedToShop)
      .filter((item) => item.service_date)
      .map((item) => {
        const plate = vehiclePlate(item.vehicle_id);
        return {
          id: `maintenance-${item.id}`,
          event_date: item.service_date,
          event_time: item.service_time || "",
          event_type: "maintenance",
          fleet_name: item.fleet_name || "",
          plate_no: plate,
          driver_id: item.driver_id,
          vendor: item.vendor || "",
          content: item.content || "保養通知",
          status: item.status || "pending",
          source_table: "maintenance_notifications"
        };
      })
      .filter((item) => !eventKeys.has(`${item.event_date || ""}|${String(item.plate_no || "").toUpperCase()}|${normalizedText(item.vendor)}`));
    return [...visibleCalendarEvents, ...notificationEvents];
  }

  function maintenanceNotificationsAsCalendarItems(existingEvents = []) {
    if (!state.user) return [];
    const eventNotificationIds = new Set(existingEvents.map((item) => item.maintenance_notification_id).filter(Boolean));
    const eventKeys = new Set(existingEvents.map((item) => `${item.event_date || ""}|${String(item.plate_no || "").toUpperCase()}|${item.driver_id || ""}`));
    return (state.data.maintenance_notifications || [])
      .filter((item) => item.driver_id === state.user.id)
      .filter((item) => item.service_date)
      .filter((item) => !eventNotificationIds.has(item.id))
      .map((item) => {
        const plate = vehiclePlate(item.vehicle_id);
        return {
          id: `maintenance-${item.id}`,
          event_date: item.service_date,
          event_time: item.service_time || "",
          event_type: "maintenance",
          fleet_name: currentDriverDealerName() || driverFleet(),
          plate_no: plate,
          driver_id: item.driver_id,
          vendor: item.vendor || "",
          content: item.content || "保養通知",
          status: item.status || "pending",
          source_table: "maintenance_notifications"
        };
      })
      .filter((item) => !eventKeys.has(`${item.event_date || ""}|${String(item.plate_no || "").toUpperCase()}|${item.driver_id || ""}`));
  }

  function calendarMonthItems(isAdmin) {
    const monthKey = state.calendarMonth.slice(0, 7);
    return calendarItems(isAdmin).filter((item) => String(item.event_date || "").slice(0, 7) === monthKey);
  }

  function shiftCalendarMonth(step) {
    const [year, month] = state.calendarMonth.slice(0, 7).split("-").map(Number);
    state.calendarMonth = localDateValue(new Date(year, month - 1 + step, 1));
  }

  function renderCalendar(isAdmin, suggestions = null, exportOnly = false) {
    const fleetOnly = suggestions !== null;
    const view = fleetOnly ? fleetOperationsState() : null;
    const items = calendarItems(isAdmin).filter(item => !fleetOnly || fleetCalendarMatches(item, view));
    const completedDates = fleetOnly ? fleetCompletedServiceDates(view.serviceBaselines || []) : null;
    const overdue = item => completedDates && fleetCalendarOverdue(item, completedDates);
    const byDate = new Map();
    for (const item of items) {
      if (!byDate.has(item.event_date)) byDate.set(item.event_date, []);
      byDate.get(item.event_date).push(item);
    }
    const focus = new Date(`${state.calendarMonth}T00:00:00`);
    const year = focus.getFullYear();
    const month = focus.getMonth();
    const start = new Date(year, month, 1);
    const firstOffset = start.getDay();
    const days = [];
    const cells = fleetOnly ? Math.ceil((firstOffset + new Date(year, month + 1, 0).getDate()) / 7) * 7 : 42;
    for (let index = 0; index < cells; index += 1) {
      const date = new Date(year, month, index - firstOffset + 1);
      const value = localDateValue(date);
      const events = byDate.get(value) || [];
      const proposed = suggestions?.get(value) || [];
      const dayLabel = `<span>${date.getDate()}</span>`;
      const preset = fleetOnly ? ' data-fleet-maintenance-day' : '';
      days.push(`
        <div class="calendar-cell ${date.getMonth() === month ? "" : "outside"} ${value === today() ? "today" : ""}" data-calendar-cell-date="${value}">
          ${exportOnly ? `<div class="calendar-day-button">${dayLabel}</div>` :
            `<button class="calendar-day-button" data-calendar-date="${value}"${preset} ${isAdmin ? 'title="新增此日行程"' : 'title="查看此日行程"'}>
              ${dayLabel}${isAdmin ? "<small>+</small>" : ""}</button>`}
          ${!exportOnly && events.length ? `<span class="calendar-count">${events.length}</span>` : ""}
          <div class="calendar-events">
            ${events.map((item) => exportOnly
              ? `<span class="calendar-pill ${escapeHtml(item.event_type || "other")}${overdue(item) ? " fleet-schedule-overdue" : ""}">${escapeHtml(item.plate_no || "未指定車牌")}${overdue(item) ? " · 逾期未完成" : ""}</span>`
              : isAdmin
              ? `<button class="calendar-pill ${escapeHtml(item.event_type || "other")}${overdue(item) ? " fleet-schedule-overdue" : ""}" data-modal="calendarEvent" data-id="${item.id}">${escapeHtml(item.plate_no || "未指定車牌")}${overdue(item) ? " · 逾期未完成" : ""}</button>`
              : `<button class="calendar-pill ${escapeHtml(item.event_type || "other")}" data-calendar-open-date="${value}">${escapeHtml(item.plate_no)}</button>`
            ).join("")}
            ${proposed.map(({ plate, id, kind }) => exportOnly
              ? `<span class="calendar-pill fleet-calendar-proposed ${kind}">${escapeHtml(plate)}</span>`
              : `<button class="calendar-pill fleet-calendar-proposed ${kind}" data-fleet-schedule="${escapeHtml(id)}" data-kind="${kind}" data-date="${value}" aria-label="安排 ${escapeHtml(plate)} ${calendarTypeName(kind)}">${escapeHtml(plate)}</button>`
            ).join("")}
          </div>
        </div>
      `);
    }
    const content = `
      <div class="panel calendar-panel ${fleetOnly ? "fleet-maintenance-calendar" : ""}">
        <div class="calendar-toolbar" ${!isAdmin&&!state.partner?'hidden':''}>
          ${exportOnly ? "" : `<button class="ghost-btn calendar-nav" data-calendar-month="-1" aria-label="上個月">${iconSvg("M15 18 9 12l6-6")}</button>`}
          <h3>${year} 年 ${month + 1} 月</h3>
          ${exportOnly ? "" : `<button class="ghost-btn calendar-nav" data-calendar-month="1" aria-label="下個月">${iconSvg("M9 18l6-6-6-6")}</button>`}
        </div>
        <div class="calendar-legend">
          <span class="maintenance">${exportOnly ? "紅色 · " : ""}保養</span><span class="repair">${exportOnly ? "橘色 · " : ""}維修</span><span class="tires">${exportOnly ? (fleetOnly ? "琥珀色 · " : "藍色 · ") : ""}調胎</span><span class="other">其他</span>${fleetOnly ? '<span class="fleet-calendar-proposed">虛線：預估，尚未排定</span>' : ""}
        </div>
        <div class="calendar-weekdays">${["日", "一", "二", "三", "四", "五", "六"].map((day) => `<span>${day}</span>`).join("")}</div>
        <div class="calendar-grid">${days.join("")}</div>
      </div>
    `;
    if (exportOnly) return content;
    const monthItems = items.filter(item => String(item.event_date || "").slice(0, 7) === state.calendarMonth.slice(0, 7))
      .sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)) || String(a.event_time || "").localeCompare(String(b.event_time || "")));
    if (!isAdmin) {
      const title = state.partner?.partner_type === "repair_shop" ? `${state.partner.name} 保養行事曆` : "共同行事曆";
      const header = state.partner ? `<div class="driver-page-head"><h2>${escapeHtml(title)}</h2></div>` : pageHeader(title, `<button class="ghost-btn calendar-nav" data-calendar-month="-1" aria-label="上個月">‹</button><strong class="driver-toolbar-month">${year} / ${String(month+1).padStart(2,"0")}</strong><button class="ghost-btn calendar-nav" data-calendar-month="1" aria-label="下個月">›</button>`);
      return `${header}${content}`;
    }
    return `
      <div class="section-head calendar-admin-head${fleetOnly ? " fleet-calendar-heading" : ""}">
        <div><h2>${fleetOnly ? "保養月曆" : "共同行事曆"}</h2>
        ${fleetOnly ? '<p class="fleet-forecast-note">實色為已登記行程。虛線是里程推算，點車牌可安排。</p>' : ""}</div>
        <div class="calendar-admin-actions">
          <input type="file" accept=".xlsx,.xls" data-maintenance-excel-import hidden>
          <button class="ghost-btn" type="button" data-action="pick-maintenance-excel">匯入保養排程</button>
          <input type="month" value="${escapeHtml(state.calendarMonth.slice(0, 7))}" data-fleet-calendar-month aria-label="選擇行事曆月份">
          <button class="ghost-btn" type="button" data-fleet-export="calendarExcel">匯出排程 Excel</button>
          <button class="ghost-btn" type="button" data-fleet-export="calendarPng">下載月曆 PNG</button>
          <button class="primary-btn" ${fleetOnly ? 'data-fleet-maintenance-new' : 'data-modal="calendarEvent"'}>新增行程</button>
        </div>
      </div>
      ${fleetOnly ? `<div class="fleet-calendar-counts"><strong>${monthItems.length} 項排程</strong><span>${[...suggestions.values()].reduce((n, entries) => n + entries.length, 0)} 項系統建議</span></div>` : ""}
      ${content}
      ${fleetOnly ? `<section class="fleet-calendar-agenda"><h3>本月排程</h3>
        ${monthItems.length ? monthItems.map(item => `<article><div><strong>${escapeHtml(item.plate_no || "未指定車牌")}</strong>
          <small>${escapeHtml(item.event_date)} ${escapeHtml(item.event_time?.slice(0, 5) || "")} · ${calendarTypeName(item.event_type)}</small>
          ${item.vendor ? `<small>${escapeHtml(item.vendor)}</small>` : ""}
          ${overdue(item) ? '<span class="fleet-status" data-tone="rose">逾期未完成</span>' : ""}</div>
          <button class="ghost-btn" data-modal="calendarEvent" data-id="${escapeHtml(item.id)}">查看／編輯</button></article>`).join("") :
          '<p class="empty">本月沒有已排定的保養、維修或調胎。</p>'}
        </section><section class="fleet-calendar-agenda fleet-calendar-suggestions"><h3>本月預估</h3>
        ${suggestions.size ? [...suggestions.entries()].sort(([a],[b]) => a.localeCompare(b)).map(([date, entries]) =>
          `<div class="fleet-calendar-suggestion-day"><strong>${date}</strong><div>${entries.map(({plate, id, kind}) =>
            `<button class="ghost-btn" data-fleet-schedule="${escapeHtml(id)}" data-kind="${kind}" data-date="${date}">${escapeHtml(plate)} · ${calendarTypeName(kind)}</button>`
          ).join("")}</div></div>`).join("") : '<p class="empty">本月沒有未排定的保養或調胎預估。</p>'}</section>` : ""}
      ${table(["日期", "時間", "類型", "車商", "車牌", "指定駕駛", "保養廠", "內容", "操作"], monthItems.map((item) => [
        ...[fmtDate(item.event_date), item.event_time || "-", calendarTypeName(item.event_type), item.fleet_name || "", item.plate_no || "",
          driverName(item.driver_id), item.vendor || "-", item.content || ""].map(escapeHtml),
          (overdue(item) ? '<span class="fleet-status" data-tone="rose">逾期未完成</span> ' : "") + rowActions("calendarEvent", "calendar_events", item.id)
      ]), fleetOnly ? "fleet-calendar-desktop-table" : "")}
    `;
  }

  function localDateValue(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function calendarTypeName(type) {
    return ({ maintenance: "保養", repair: "維修", tires: "調胎", other: "其他" })[type] || "其他";
  }

  function openCalendarDay(date) {
    const items = calendarItems(false).filter((item) => item.event_date === date);
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `
      <div class="modal calendar-detail-modal">
        <div class="modal-title"><h3>${fmtDate(date)} 行程</h3></div>
        <div class="modal-form-body">
          <div class="calendar-day-detail">
            ${items.length ? items.map((item) => `
              <article class="calendar-detail-item ${escapeHtml(item.event_type || "other")}">
                <div class="calendar-detail-title"><strong>${escapeHtml(item.plate_no || "-")}</strong><span>${calendarTypeName(item.event_type)}</span></div>
                <dl class="calendar-detail-grid">
                  <div><dt>時間</dt><dd>${escapeHtml(item.event_time || "未指定")}</dd></div>
                  <div><dt>指定駕駛</dt><dd>${escapeHtml(driverName(item.driver_id))}</dd></div>
                  <div><dt>保養廠</dt><dd>${escapeHtml(item.vendor || "-")}</dd></div>
                </dl>
                <p class="calendar-detail-content">${escapeHtml(item.content || "無詳細內容")}</p>
              </article>
            `).join("") : `<div class="empty">當日沒有車隊行程</div>`}
          </div>
        </div>
        <div class="modal-actions">
          <button class="ghost-btn" type="button" data-close-modal>關閉</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function insuranceStatusLabel(status) {
    return insuranceStatuses.find(([value]) => value === status)?.[1] || status || "\u672a\u5efa\u7acb";
  }

  function insuranceStatusBadge(status) {
    const index = Math.max(0, insuranceStatuses.findIndex(([value]) => value === status));
    return `<span class="insurance-status step-${index}">${escapeHtml(insuranceStatusLabel(status))}</span>`;
  }

  function insuranceRequestTypeLabel(item = {}) {
    if (item.request_type === "amendment") return "批改申請";
    if (item.request_type === "addition") return "批加申請";
    if (item.request_type === "document") return item.document_request_type ? `補發${item.document_request_type}` : "保單/收據補發";
    return "報價單";
  }

  function insuranceTypeDisplay(item = {}) {
    const value = String(item.insurance_type || "").trim();
    if (item.request_type === "quote" && (!value || ["報價請求", "報價單", "批改", "批加申請", "文件請求"].includes(value))) {
      return "強制險";
    }
    return value;
  }

  function insuranceFinishedStatuses() {
    return ["completed", "amendment_completed", "addition_completed", "document_received"];
  }

  function insurancePrimaryStatuses(requests) {
    const important = [
      "broker_quoting", "vehicle_dept_review", "dealer_review", "stamping", "awaiting_policy",
      "amendment_requested", "amendment_stamping", "amendment_stamped",
      "addition_quoting", "addition_review", "addition_dealer_review", "addition_stamping", "addition_policy_pending",
      "document_requested", "document_received", "completed"
    ];
    const counts = Object.fromEntries(insuranceStatuses.map(([status]) => [status, requests.filter((item) => item.status === status).length]));
    return insuranceStatuses.filter(([status]) => counts[status] || state.insuranceStatusFilter === status || important.includes(status));
  }

  const dealerInsuranceLabels = { active: "處理中", confirm: "待我確認", done: "已完成", all: "全部" };
  const legacyInsuranceStatuses = ["quote_confirmed_issue_application", "payment_pending", "receipt_pending"];

  function dealerInsuranceBucket(status) {
    if (["dealer_review", "addition_dealer_review"].includes(status)) return "confirm";
    return insuranceFinishedStatuses().includes(status) ? "done" : "active";
  }

  function insuranceControlCenter(requests = state.data.insurance_requests || [], editable = false) {
    const dealer = state.partner?.partner_type === "dealer";
    const activeLabel = dealer ? "處理中" : "進行中";
    const options = dealer ? [["", activeLabel], ["confirm", "待我確認"], ["done", "已完成"], ["all", "全部"]]
      : [["", activeLabel], ...insurancePrimaryStatuses(requests)];
    const matches = (item, status) => {
      if (!dealer) return status ? item.status === status : item.status === "document_received" || !insuranceFinishedStatuses().includes(item.status);
      const bucket = dealerInsuranceBucket(item.status);
      return status === "all" || bucket === (status || "active");
    };
    const filter = options.some(([status]) => status === state.insuranceStatusFilter) ? state.insuranceStatusFilter : "";
    const visibleRequests = requests.filter(item => matches(item, filter));
    return `
      <div class="insurance-filter-strip ${dealer ? "is-dealer" : ""}">
        ${options.map(([status, label]) => {
          const count = requests.filter(item => matches(item, status)).length;
          return `<button class="filter-btn ${count ? "has-items" : ""} ${filter === status ? "active" : ""}" data-insurance-filter="${status}" aria-pressed="${filter === status}">${label}<b>${count}</b></button>`;
        }).join("")}
      </div>
      <div class="insurance-request-list">
        ${visibleRequests.length ? visibleRequests.map(item => insuranceRequestRow(item, editable)).join("") : '<div class="empty">目前沒有符合條件的保險案件</div>'}
      </div>
    `;
  }

  function insurancePremium(amount) {
    return Number.isFinite(Number(amount)) && Number(amount) > 0
      ? "NT$ " + Number(amount).toLocaleString("zh-TW", { maximumFractionDigits: 2 }) : "";
  }

  function insuranceHistory(item) {
    const events = item.status_history || [];
    if (!events.length) return "";
    return `<details class="insurance-history"><summary>處理紀錄（${events.length}）</summary><ol>
      ${[...events].reverse().map(event => `<li><strong>${escapeHtml(dealerInsuranceLabels[event.to] || insuranceStatusLabel(event.to))}</strong>
        <span>${escapeHtml(event.actor_name || "系統")} · ${escapeHtml(formatDateTime(event.at))}</span>
        ${event.premium ? `<span>確認保費 ${escapeHtml(insurancePremium(event.premium))}</span>` : ""}
        ${event.note ? `<p>${escapeHtml(event.note)}</p>` : ""}</li>`).join("")}</ol></details>`;
  }

  function insuranceFileDeleteButton(item, key, index = "") {
    if (state.partner?.partner_type === "dealer") return "";
    if (["completed", "addition_completed"].includes(item.status) && ["policy", "receipt"].includes(key)) return "";
    if (!["broker_quoting", "addition_quoting"].includes(item.status) && ["quote", "quote_files"].includes(key)) return "";
    return `<button class="insurance-file-remove" type="button" data-insurance-file-delete="${escapeHtml([item.id, key, index].join(":"))}" title="刪除檔案" aria-label="刪除檔案">×</button>`;
  }

  function insuranceFileChip(item, key, url, name, label, index = "") {
    if (!url) return "";
    return `<span class="insurance-file-chip">
      <button class="insurance-file-link" data-preview-file="${escapeHtml(url)}" data-preview-name="${escapeHtml(name || label)}" data-preview-type="${escapeHtml(inferAttachmentType(name || label, ""))}">${escapeHtml(label || name || "附件")}</button>
      ${insuranceFileDeleteButton(item, key, index)}
    </span>`;
  }

  function insuranceFileLink(item, prefix, label) {
    const url = item?.[`${prefix}_url`];
    const name = item?.[`${prefix}_name`] || label;
    return insuranceFileChip(item, prefix, url, name, label);
  }

  function jsonFileLinks(item, key, label) {
    if (Array.isArray(item)) {
      const files = item;
      const fallbackLabel = key || "附件";
      return files.map((file, index) => `<button class="insurance-file-link" data-preview-file="${escapeHtml(file.url || "")}" data-preview-name="${escapeHtml(file.name || `${fallbackLabel}${index + 1}`)}" data-preview-type="${escapeHtml(file.type || "")}">${escapeHtml(file.name || `${fallbackLabel}${index + 1}`)}</button>`).join("");
    }
    const files = Array.isArray(item?.[key]) ? item[key] : [];
    return files.map((file, index) => insuranceFileChip(item, key, file.url || "", file.name || `${label}${index + 1}`, file.name || `${label}${index + 1}`, index)).join("");
  }

  function driverJsonFileLinks(value, label) {
    return (Array.isArray(value) ? value : []).map((file, index) => `
      <span class="driver-file-chip">
        <button class="insurance-file-link" type="button" data-preview-file="${escapeHtml(file.url || "")}" data-preview-name="${escapeHtml(file.name || `${label}${index + 1}`)}" data-preview-type="${escapeHtml(file.type || "")}">${escapeHtml(file.name || `${label}${index + 1}`)}</button>
        <button class="driver-file-remove" type="button" data-driver-multi-remove="${index}" title="刪除檔案">刪除</button>
      </span>
    `).join("");
  }

  function insuranceVisibleFiles(item) {
    const isDealer = state.partner?.partner_type === "dealer";
    const dealerCanSeeQuote = ["dealer_review", "stamping", "awaiting_policy", "completed", ...legacyInsuranceStatuses, "addition_dealer_review", "addition_stamping", "addition_policy_pending", "addition_completed"].includes(item.status);
    const dealerCanSeeFinal = ["quote", "addition", "document"].includes(item.request_type) && ["completed", "addition_completed", "document_received"].includes(item.status);
    const quoteFileGroup = Array.isArray(item.quote_files) && item.quote_files.length
      ? jsonFileLinks(item, "quote_files", "報價單")
      : insuranceFileLink(item, "quote", "\u5831\u50f9\u55ae");
    const files = [];
    if (!isDealer || dealerCanSeeQuote) files.push(quoteFileGroup);
    if (!isDealer) files.push(jsonFileLinks(item, "quote_request_files", "報價需求附件"), jsonFileLinks(item, "license_files", "\u99d5\u7167"), jsonFileLinks(item, "amendment_files", "\u6279\u6539\u7533\u8acb\u66f8"), insuranceFileLink(item, "application", "\u8981\u4fdd\u66f8"), insuranceFileLink(item, "stamped_application", "\u8981\u4fdd\u66f8(\u5df2\u7528\u5370)"), insuranceFileLink(item, "amendment_stamped", "\u6279\u6539\u7528\u5370\u5b8c\u6210"), insuranceFileLink(item, "payment_slip", "\u5237\u5361\u55ae"));
    if (!isDealer || dealerCanSeeFinal) files.push(insuranceFileLink(item, "policy", "\u4fdd\u55ae"), insuranceFileLink(item, "receipt", "\u6536\u64da"), insuranceFileLink(item, "document_policy", "\u88dc\u767c\u4fdd\u55ae"), insuranceFileLink(item, "document_receipt", "\u88dc\u767c\u6536\u64da"));
    const clean = files.filter(Boolean);
    return clean.length ? `<div class="insurance-files">${clean.join("")}</div>` : "";
  }

  async function deleteInsuranceFile(requestId, key, indexText = "") {
    const item = (state.data.insurance_requests || []).find((row) => String(row.id) === String(requestId));
    if (!item || !key) {
      await showAlert("找不到要刪除的檔案，請重新整理後再試一次。", "刪除失敗");
      return;
    }
    const confirmed = await showConfirm("確定要刪除此附件連結嗎？刪除後案件內將不再顯示此檔案。", "刪除附件");
    if (!confirmed) return;
    const patch = {};
    if (["quote_files", "quote_request_files", "license_files", "amendment_files"].includes(key)) {
      const files = Array.isArray(item[key]) ? [...item[key]] : [];
      const index = Number(indexText);
      if (!Number.isInteger(index) || index < 0 || index >= files.length) {
        await showAlert("找不到要刪除的檔案，請重新整理後再試一次。", "刪除失敗");
        return;
      }
      files.splice(index, 1);
      patch[key] = files;
    } else {
      patch[`${key}_url`] = null;
      patch[`${key}_name`] = null;
    }
    try {
      await update("insurance_requests", item.id, patch, { insurance_expected_updated_at: item.updated_at ?? null });
      render();
    } catch (error) {
      await showAlert(error.message || error, "刪除失敗");
    }
  }

  function insuranceRequestActions(item, editable) {
    const actions = [];
    if (editable) {
      const editModal = item.request_type === "amendment" ? "insuranceAmendmentRequest" : item.request_type === "addition" ? "insuranceAdditionRequest" : item.request_type === "document" ? "insuranceDocumentRequest" : "insuranceRequest";
      if (["broker_quoting", "broker_returned", "vehicle_dept_review", "amendment_requested", "addition_quoting", "addition_review", "document_requested"].includes(item.status)) actions.push(`<button class="soft-btn" data-modal="${editModal}" data-id="${item.id}">\u7de8\u8f2f</button>`);
      actions.push(`<button class="soft-btn" data-modal="insuranceStatusOverride" data-id="${item.id}">調整狀態</button>`);
      actions.push(`<button class="danger-btn" data-delete="insurance_requests:${item.id}">\u522a\u9664</button>`);
      if (item.status === "vehicle_dept_review") actions.push(`<button class="primary-btn" data-insurance-status="${item.id}:dealer_review">\u78ba\u8a8d\u7121\u8aa4\u9001\u8eca\u5546</button>`);
      if (item.status === "broker_returned") actions.push(`<button class="primary-btn" data-insurance-status="${item.id}:broker_quoting">補件完成，重新送保經</button>`);
      if (["vehicle_dept_review", "dealer_review", "addition_review"].includes(item.status)) actions.push(`<button class="soft-btn" data-insurance-status="${item.id}:${item.request_type === "addition" ? "addition_quoting" : "broker_quoting"}">退回保經重新報價</button>`);
      if (item.status === "addition_review") actions.push(`<button class="primary-btn" data-insurance-status="${item.id}:addition_dealer_review">確認批加，送車商</button>`);
      if (item.status === "stamping") actions.push(`<button class="primary-btn" data-modal="insuranceStamp" data-id="${item.id}">\u4e0a\u50b3\u7528\u5370\u8981\u4fdd\u66f8</button>`);
      if (item.status === "addition_stamping") actions.push(`<button class="primary-btn" data-modal="insuranceAdditionStamp" data-id="${item.id}">上傳批加用印檔</button>`);
      if (item.status === "payment_pending") actions.push(`<button class="primary-btn" data-modal="insurancePayment" data-id="${item.id}">\u4ed8\u6b3e\u5b8c\u6210</button>`);
      if (item.status === "amendment_stamping") actions.push(`<button class="primary-btn" data-modal="insuranceAmendmentStamp" data-id="${item.id}">\u4e0a\u50b3\u6279\u6539\u7528\u5370</button>`);
      if (["amendment_return_required", "amendment_return_not_required"].includes(item.status)) actions.push(`<button class="primary-btn" data-insurance-status="${item.id}:amendment_completed">車輛部結案</button>`);
      if (item.status === "document_received") actions.push(`<button class="primary-btn" data-insurance-status="${item.id}:completed">\u5b8c\u6210\u6b78\u6a94</button>`);
    }
    if (state.partner?.partner_type === "broker") {
      if (item.status === "broker_quoting") actions.push(`<button class="primary-btn" data-modal="insuranceQuote" data-id="${item.id}">\u8655\u7406\u5831\u50f9</button>`);
      if (item.status === "addition_quoting") actions.push(`<button class="primary-btn" data-modal="insuranceAdditionQuote" data-id="${item.id}">處理批加報價</button>`);
      if (item.status === "quote_confirmed_issue_application") actions.push(`<button class="primary-btn" data-modal="insuranceApplication" data-id="${item.id}">\u4e0a\u50b3\u8981\u4fdd\u66f8</button>`);
      if (item.status === "amendment_stamped") {
        actions.push(`<button class="primary-btn" data-insurance-status="${item.id}:amendment_return_required">確認收件：需寄回</button>`);
        actions.push(`<button class="soft-btn" data-insurance-status="${item.id}:amendment_return_not_required">確認收件：不須寄回</button>`);
      }
      if (item.status === "addition_policy_pending") actions.push(`<button class="primary-btn" data-modal="insuranceAdditionPolicy" data-id="${item.id}">提供批加保單</button>`);
      if (item.status === "awaiting_policy") actions.push(`<button class="primary-btn" data-modal="insuranceFinalDocs" data-id="${item.id}">提供保單/收據</button>`);
      if (item.status === "payment_pending") actions.push(`<button class="primary-btn" data-modal="insurancePolicy" data-id="${item.id}">\u4e0a\u50b3\u4fdd\u55ae</button>`);
      if (item.status === "receipt_pending") actions.push(`<button class="primary-btn" data-modal="insuranceReceipt" data-id="${item.id}">\u4e0a\u50b3\u6536\u64da</button>`);
      if (item.status === "amendment_requested") actions.push(`<button class="primary-btn" data-modal="insuranceAmendment" data-id="${item.id}">\u4e0a\u50b3\u6279\u6539\u7533\u8acb\u66f8</button>`);
      if (item.status === "document_requested") actions.push(`<button class="primary-btn" data-modal="insuranceDocumentReply" data-id="${item.id}">\u4e0a\u50b3\u6587\u4ef6</button>`);
    }
    if (state.partner?.partner_type === "dealer" && item.status === "dealer_review") {
      actions.push(`<button class="primary-btn" data-insurance-status="${item.id}:stamping">\u78ba\u8a8d\u5831\u50f9</button>`);
      actions.push(`<button class="soft-btn" data-insurance-status="${item.id}:vehicle_dept_review">\u66f4\u6539\u9700\u6c42</button>`);
    }
    if (state.partner?.partner_type === "dealer" && item.status === "addition_dealer_review") {
      actions.push(`<button class="primary-btn" data-insurance-status="${item.id}:addition_stamping">確認批加內容</button>`);
      actions.push(`<button class="soft-btn" data-insurance-status="${item.id}:addition_review">更改需求</button>`);
    }
    return actions.join("");
  }

  function insuranceRequestRow(item, editable) {
    const partner = (state.data.insurance_partners || []).find((row) => row.id === item.dealer_partner_id);
    const isDealer = state.partner?.partner_type === "dealer";
    const typeLabel = insuranceRequestTypeLabel(item);
    const insuranceType = insuranceTypeDisplay(item);
    const specParts = [item.coverage_spec, item.assigned_insurance_company].filter(Boolean);
    return `
      <article class="insurance-request-row insurance-stage-${escapeHtml(item.status)} ${isDealer ? "dealer-insurance-row" : ""}">
        <div class="insurance-row-main">
          <strong class="insurance-plate">${escapeHtml(item.plate_no || "未選車牌")}</strong>
          <div class="insurance-row-identity">
            <b>${escapeHtml(typeLabel)}${insuranceType ? `｜${escapeHtml(insuranceType)}` : ""}${specParts.length ? `｜${escapeHtml(specParts.join("｜"))}` : ""}</b>
            <small>${escapeHtml(partner?.name || "未指定車商")}${item.lienholder ? `｜抵押權人 ${escapeHtml(item.lienholder)}` : ""}</small>
          </div>
          ${isDealer ? `<span class="insurance-status dealer-stage-${dealerInsuranceBucket(item.status)}">${dealerInsuranceLabels[dealerInsuranceBucket(item.status)]}</span>` : insuranceStatusBadge(item.status)}
        </div>
        <div class="insurance-row-details">
          ${insurancePremium(item.quote_amount) ? `<span class="insurance-premium"><small>保費</small><b>${insurancePremium(item.quote_amount)}</b></span>` : ""}
          ${item.policy_start_on && item.policy_end_on ? `<span><small>保險期間</small><b>${escapeHtml(item.policy_start_on)} ～ ${escapeHtml(item.policy_end_on)}</b></span>` : ""}
          <span><small>旅客險</small><b>${item.passenger_limit ? `${escapeHtml(item.passenger_limit)} 萬` : "-"}</b></span>
          <span><small>車體險</small><b>${item.vehicle_body_limit ? `${escapeHtml(item.vehicle_body_limit)} 萬` : "-"}</b></span>
          <span><small>自付額</small><b>${item.deductible ? `${escapeHtml(item.deductible)} 萬` : "-"}</b></span>
          <span><small>駕駛</small><b>${escapeHtml(item.requested_driver || item.driver_change_names || "-")}</b></span>
          ${insuranceVisibleFiles(item)}
        </div>
        ${!isDealer && (item.vehicle_dept_notes || item.insurance_notes) ? `<p class="insurance-note">車輛部備註：${escapeHtml(item.vehicle_dept_notes || item.insurance_notes)}</p>` : ""}
        ${!isDealer && item.broker_reply ? `<p class="quote-note">保經回覆：${escapeHtml(item.broker_reply)}</p>` : ""}
        ${!isDealer && item.dealer_reply ? `<p class="quote-note">車商回覆：${escapeHtml(item.dealer_reply)}</p>` : ""}
        ${item.dealer_notes ? `<p class="insurance-note">車商備註：${escapeHtml(item.dealer_notes)}</p>` : ""}
        ${insuranceHistory(item)}
        <div class="insurance-card-actions">${insuranceRequestActions(item, editable)}</div>
      </article>
    `;
  }


  function renderPartnerPortal() {
    if (state.partner?.partner_type === "repair_shop") {
      layout(`<section class="partner-workspace">${renderCalendar(false)}</section>`);
      return;
    }
    if (state.partner?.partner_type === "dealer") {
      renderDealerPortal();
      return;
    }
    renderInsurancePortal();
  }

  let fleetFineView = { token: "", rows: null, loading: false, error: "", tab: "all", search: "", page: 1 };

  function fleetFineState() {
    if (fleetFineView.token !== state.apiSession) {
      fleetFineView = { token: state.apiSession, rows: null, loading: false, error: "", tab: "all", search: "", page: 1 };
    }
    return fleetFineView;
  }

  async function loadFleetFines(force = false) {
    const view = fleetFineState();
    if (view.loading || (!force && (view.rows || view.error))) return;
    view.loading = true;
    view.error = "";
    try {
      const result = await apiRequest("load_fleet_fines");
      view.rows = result.fines || [];
      if (!state.admin && view.token === state.apiSession && state.partner?.id) {
        const key = "afide-fleet-fines-seen:" + state.partner.id;
        try {
          const read = JSON.parse(localStorage.getItem(key) || "{}");
          const seen = new Set(read.date === today() && Array.isArray(read.ids) ? read.ids : []);
          view.newFineCount = view.rows.filter(row => fleetFineCreatedToday(row) && !seen.has(row.id)).length;
        } catch { view.newFineCount = 0; }
      }
    } catch (error) {
      view.error = error.message;
    } finally {
      view.loading = false;
      if (view.token === state.apiSession && (state.adminView === "fleetCases" || state.partnerView === "fleetCases")) render();
    }
  }

  function fleetFineMoney(amount) {
    return "NT$ " + Number(amount || 0).toLocaleString("zh-TW");
  }

  const fleetSectionViews = {
    fuel: "maintenanceManagement", calendar: "maintenanceManagement", notifications: "maintenanceManagement", importFuel: "maintenanceManagement",
    idle: "idleManagement", importIdle: "idleManagement", maintenanceSettings: "maintenanceManagement", idleSettings: "idleManagement", policy: "fleetPolicies", fines: "fleetCases"
  };

  function fleetListPage(rows, requested, size, attribute, unit = "輛") {
    const pages = Math.max(1, Math.ceil(rows.length / size));
    const page = Math.max(1, Math.min(requested || 1, pages));
    const controls = pages > 1 ? `<div class="fleet-case-pager">
      <button class="ghost-btn" ${attribute}="${page - 1}" ${page === 1 ? "disabled" : ""}>上一頁</button>
      <span>第 ${page} / ${pages} 頁 · ${rows.length} ${unit}</span>
      <button class="ghost-btn" ${attribute}="${page + 1}" ${page === pages ? "disabled" : ""}>下一頁</button>
    </div>` : "";
    return { rows: rows.slice((page - 1) * size, page * size), controls };
  }

  function fleetWorkspaceTabs() {
    if (!state.admin) return [["idle", "怠速管理"], ["policy", "保單資料"], ["fines", "我的罰單"]];
    const canReport = adminCan("fleetOperations");
    const canConfigure = canReport && adminCan("vehicles");
    return [
      ...(canReport ? [["fuel", "保養總覽"]] : []),
      ...(adminCan("calendar") ? [["calendar", "車輛日曆"]] : []),
      ...(adminCan("maintenanceNotifications") ? [["notifications", "保養通知"]] : []),
      ...(canReport ? [["importFuel", "匯入加油"], ["idle", "怠速報表"], ["importIdle", "匯入怠速"]] : []),
      ...(canConfigure ? [["maintenanceSettings", "報表設定"], ["idleSettings", "報表設定"]] : []),
      ...(canReport ? [["policy", "保單資料"]] : []),
      ...(adminCan("fleetCases") ? [["fines", "罰單管理"]] : [])
    ];
  }

  function fleetWorkspaceNav(active) {
    const group = fleetSectionViews[active];
    const title = group === "fleetCases" && !state.admin ? "我的罰單" : adminNavLabels[group];
    const tabs = fleetWorkspaceTabs().filter(([key]) => fleetSectionViews[key] === group);
    const showTitle = !["maintenanceManagement", "idleManagement"].includes(group);
    const exceptionButton = state.admin && group==="maintenanceManagement" && adminCan("maintenanceNotifications")
      ? '<button type="button" class="ghost-btn" data-action="service-exceptions">保養異況</button>' : "";
    if (!showTitle && tabs.length < 2 && !exceptionButton) return "";
    return `<header class="fleet-module-head" data-fleet-module="${group}">${showTitle ? `<h2>${title}</h2>` : ""}
      ${group === "fleetPolicies" ? state.admin && adminCan("vehicles")
        ? '<button type="button" class="ghost-btn" data-admin-view="vehicles">車輛管理</button>'
        : !state.admin ? '<button type="button" class="ghost-btn" data-partner-view="garage">我的車輛</button>' : "" : ""}
      ${exceptionButton}
      ${tabs.length > 1 ? `<nav class="fleet-workspace-nav" aria-label="${title}功能">${tabs.map(([key, label]) =>
        `<button type="button" data-fleet-go="${key}" aria-pressed="${active === key}">${label}</button>`).join("")}</nav>` : ""}
    </header>`;
  }

  function fleetVehicleLinks(plate, active) {
    const destinations = { fuel: "看保養", calendar: "看排程" };
    const group = fleetSectionViews[active];
    const available = fleetWorkspaceTabs().filter(([key]) => destinations[key] && key !== active && fleetSectionViews[key] === group);
    return available.length ? `<div class="fleet-vehicle-links">${available.map(([key]) =>
      `<button type="button" data-fleet-go="${key}" data-plate="${escapeHtml(plate)}">${destinations[key]}</button>`).join("")}</div>` : "";
  }

  function fleetScopedVehicle(search) {
    const key = window.HeycarFleetReports.plateKey(search);
    if (!key) return null;
    const vehicles = state.admin ? state.data.vehicles : dealerVehicles();
    return (vehicles || []).find(vehicle => window.HeycarFleetReports.plateKey(vehicle.plate_no) === key);
  }

  function fleetVehicleContext(search, active) {
    const vehicle = fleetScopedVehicle(search);
    if (!vehicle) return "";
    return `<aside class="fleet-vehicle-context">
      <div><small>目前查看車輛</small><strong>${escapeHtml(vehicle.plate_no)}</strong>
      <span>${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" "))}</span>
      <button type="button" class="fleet-clear-link" data-fleet-go="${active}" data-plate="">清除車牌</button></div>
      ${fleetVehicleLinks(vehicle.plate_no, active)}
    </aside>`;
  }

  const fleetFineStatuses = ["待處理", "處理中", "已繳待核對", "有異議", "公司已代繳待代扣", "已代扣", "已繳", "已處理", "完成", "結案", "撤銷", "免罰"];
  const fleetFineDealerStatuses = ["待處理", "已繳待核對", "有異議"];
  const fleetFineSettled = row => Boolean(row.paid_date) || /已繳|結案|撤銷|免罰|已處理|完成|已代扣|已代繳/.test(row.status || "");

  function fleetFineDatesConflict(row) {
    return Boolean(row.self_pay_deadline && row.due_date && row.self_pay_deadline > row.due_date);
  }

  function fleetFineIssues(row) {
    const name = String(row.driver_name || "").normalize("NFKC").trim();
    return [
      fleetFineDatesConflict(row) && "自繳期限晚於繳款期限",
      Number(row.amount) === 0 && "金額為 NT$ 0",
      !row.due_date && !fleetFineSettled(row) && "未填繳款期限",
      name && (/車隊|租賃|有限公司|旅行社|[\dA-Za-z]/.test(name) ||
        name.split(/[、/／]/).some(part => /^(看復|宸銍)$/.test(part.trim()) || [...part.trim()].length < 2)) && "駕駛名稱待核對",
    ].filter(Boolean);
  }

  async function reviewFleetFineInput(records, previous = null) {
    const invalid = records.filter(row => fleetFineDatesConflict(row) && (!previous ||
      String(previous.due_date || "") !== row.due_date || String(previous.self_pay_deadline || "") !== row.self_pay_deadline));
    if (invalid.length) {
      await showAlert(invalid.slice(0, 8).map(row => row.plate_no + "｜自繳 " + row.self_pay_deadline + " 晚於繳款 " + row.due_date).join("\n") +
        (invalid.length > 8 ? "\n另有 " + (invalid.length - 8) + " 筆" : "") + "\n請修正日期後再儲存。", "人工審核 · 期限異常");
      return false;
    }
    const flagged = records.map(row => ({ row, issues: fleetFineIssues(row) })).filter(item => item.issues.length);
    if (!flagged.length) return true;
    return showAppDialog({ title: "人工審核 · 罰單資料待核對", kind: "danger", showCancel: true, confirmText: "確認保留", cancelText: "返回修改",
      message: flagged.slice(0, 8).map(({ row, issues }) => row.plate_no + "｜" + issues.join("、")).join("\n") +
        (flagged.length > 8 ? "\n另有 " + (flagged.length - 8) + " 筆" : "") +
        "\n若已確認原始資料，可先保留，之後仍可在「資料待清理」找到。" });
  }

  function fleetFineUrgency(row, field = "due_date") {
    if (field === "self_pay_deadline" && fleetFineDatesConflict(row)) return "";
    if (fleetFineDeadline(row, field, "overdue")) return '<span class="fleet-fine-urgency" data-tone="rose">已逾期</span>';
    if (fleetFineDeadline(row, field, "today")) return '<span class="fleet-fine-urgency" data-tone="amber">今天到期</span>';
    if (fleetFineDeadline(row, field, "soon")) return '<span class="fleet-fine-urgency" data-tone="amber">快到期</span>';
    return "";
  }

  function fleetFineCanReport(row) {
    return !row.archived_at && (fleetFineDealerStatuses.includes(row.status) || row.status === "處理中");
  }

  function fleetFineStatusLabel(row) {
    if (row.archived_at) return "已封存";
    const reviewLabels = { unclaimed: "待認領", review: "待核對" };
    return (state.admin && reviewLabels[row.review_state]) || row.status || "待處理";
  }

  function fleetFineIssueMarker(row, showDetails) {
    if (!state.admin) return "";
    const issues = fleetFineIssues(row);
    if (!issues.length) return "";
    if (showDetails) return `<small class="fleet-fine-data-issue">${escapeHtml(issues.join("、"))}</small>`;
    return '<span class="fleet-fine-issue-icon" role="img" aria-label="資料待清理" title="資料待清理">!</span>';
  }

  function fleetFineMobileCard(row, showIssues) {
    const self = row.self_pay_deadline && !fleetFineDatesConflict(row) ? "自繳 " + fmtDate(row.self_pay_deadline) : "";
    const date = row.due_date ? "繳款 " + fmtDate(row.due_date) : "違規 " + fmtDate(row.fine_date);
    return `<article class="fleet-fine-mobile-card">
      <button class="fleet-fine-mobile-main" type="button" data-fleet-fine="${escapeHtml(row.id)}" aria-label="查看 ${escapeHtml(row.plate_no)} 罰單">
        <span><strong class="fleet-fine-plate">${escapeHtml(row.plate_no || "未填車牌")}</strong><strong>${fleetFineMoney(row.amount)}</strong>
          <small>${escapeHtml(fleetFineStatusLabel(row))}</small>${showIssues ? "" : fleetFineIssueMarker(row, false)}</span>
        <span><small>${escapeHtml([date, self].filter(Boolean).join(" · "))}</small>${fleetFineUrgency(row)}</span>
        ${showIssues ? fleetFineIssueMarker(row, true) : ""}
      </button>
      ${state.admin
        ? (!row.archived_at ? `<button type="button" class="soft-btn" data-fleet-fine-edit="${escapeHtml(row.id)}">${row.review_state === "unclaimed" ? "指派" : "編輯"}</button>` : "")
        : (fleetFineCanReport(row) ? `<button type="button" class="soft-btn" data-fleet-fine-progress="${escapeHtml(row.id)}">回報進度</button>` : "")}
    </article>`;
  }

  function fleetFineDuePriority(row, currentDate) {
    if (fleetFineSettled(row) || !row.due_date) return 2;
    return row.due_date === currentDate ? 0 : 1;
  }

  function fleetFineDeadline(row, field, filter) {
    if (!filter) return true;
    const date = row[field];
    const current = today();
    if (!date || fleetFineSettled(row) || (field === "self_pay_deadline" && fleetFineDatesConflict(row))) return false;
    return filter === "overdue" ? date < current : filter === "today" ? date === current
      : date >= current && date <= fleetShiftDate(current, 7);
  }

  function fleetFineFilters(view) {
    const selectFilter = (field, label, options) => `<select name="${field}" form="fleetFineSearch" aria-label="${label}">
      <option value="">${label}</option>${options.map(([value, name]) =>
        `<option value="${escapeHtml(value)}"${view[field] === value ? " selected" : ""}>${escapeHtml(name)}</option>`).join("")}</select>`;
    const names = values => values.map(value => [value, value]);
    const deadlines = [["overdue", "已逾期未繳"], ["today", "今天截止"], ["soon", "7 天內到期"]];
    return `<div class="fleet-fine-filters">
      ${state.admin ? selectFilter("dealer", "全部車商", dealerPartners().map(dealer => [dealer.id, dealer.name])) : ""}
      ${selectFilter("status", "全部狀態", names(fleetFineStatuses))}
      ${selectFilter("kind", "全部類型", names(["罰單", "停車催繳"]))}
      ${selectFilter("deadline", "繳款期限", deadlines)}
      ${selectFilter("selfDeadline", "自行繳款期限", deadlines)}
      <button type="button" class="ghost-btn" data-fleet-fine-command="reset">清除篩選</button>
    </div>`;
  }

  function fleetFineCreatedToday(row) {
    return Boolean(row.created_at && taipeiDateTimeInput(row.created_at).slice(0, 10) === today());
  }

  function renderFleetFines() {
    const view = fleetFineState();
    if (!view.rows && !view.loading && !view.error) void loadFleetFines();
    const rows = view.rows || [];
    const key = value => String(value || "").normalize("NFKC").toUpperCase().replace(/[\s-]/g, "");
    const search = key(view.search);
    const exact = fleetScopedVehicle(view.search);
    const unpaid = row => !fleetFineSettled(row);
    const matches = rows.filter(row =>
      Boolean(row.archived_at) === (view.tab === "archived") && (!view.todayOnly || fleetFineCreatedToday(row)) &&
      (!view.dealer || row.dealer_partner_id === view.dealer) &&
      (!view.status || row.status === view.status) &&
      (!view.kind || row.fine_type === view.kind) &&
      fleetFineDeadline(row, "due_date", view.deadline) && fleetFineDeadline(row, "self_pay_deadline", view.selfDeadline) &&
      (exact ? key(row.plate_no) === key(exact.plate_no) : !search ||
        [row.plate_no, row.ticket_number, row.original_dealer, row.violation, row.driver_name].some(value => key(value).includes(search))));
    const tabs = state.admin
      ? [["all", "全部案件"], ["unclaimed", "待認領／指派"], ["review", "待核對"], ["unpaid", "待繳款"], ["cleanup", "資料待清理"], ["archived", "已封存"]]
      : [["all", "我的罰單"], ["unpaid", "待繳款"]];
    const inTab = (row, tab) => tab === "archived" ? Boolean(row.archived_at) :
      !row.archived_at && (tab === "all" || (tab === "unpaid" ? unpaid(row) : tab === "cleanup" ? fleetFineIssues(row).length > 0 : row.review_state === tab));
    const sort = view.sort || (state.admin ? "date" : "due");
    const currentDate = today();
    const compare = sort === "due"
      ? (a, b) => fleetFineDuePriority(a, currentDate) - fleetFineDuePriority(b, currentDate)
        || (a.due_date || "9999").localeCompare(b.due_date || "9999")
      : sort === "amount" ? (a, b) => Number(b.amount) - Number(a.amount) : () => 0;
    const filtered = matches.filter(row => inTab(row, view.tab)).sort((a, b) =>
      compare(a, b) || String(b.fine_date || "").localeCompare(String(a.fine_date || "")) || String(a.id).localeCompare(String(b.id)));
    const pageSize = state.admin ? 100 : 25;
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const page = Math.min(view.page, pages);
    const cases = filtered.slice((page - 1) * pageSize, page * pageSize);
    const showIssues = view.tab === "cleanup";
    const unpaidRows = matches.filter(unpaid);
    return `<section class="fleet-case-page fleet-workspace fleet-fines-page">
      ${fleetWorkspaceNav("fines")}
      ${fleetVehicleContext(view.search, "fines")}
      ${!state.admin && view.newFineCount ? `<aside class="fleet-fine-notice">
        <strong>今天有 ${view.newFineCount} 筆新罰單</strong>
        <button class="ghost-btn" data-fleet-fine-command="read-today">查看今日新增</button>
      </aside>` : ""}
      ${fleetKpis([
        ["案件", matches.length.toLocaleString() + " 筆", "slate", "document"],
        ["未繳金額", fleetFineMoney(unpaidRows.reduce((total, row) => total + Number(row.amount || 0), 0)), "blue", "money", true],
        ["待繳款", unpaidRows.length + " 筆", "rose", "clock"],
        ["今日新增", matches.filter(fleetFineCreatedToday).length + " 筆", "amber", "document"]
      ])}
      <section class="fleet-surface">
        ${state.admin ? `<div class="fleet-fine-primary">
          <button class="primary-btn" data-fleet-fine-command="new">新增罰單</button>
          <details class="fleet-fine-more"><summary class="ghost-btn">更多</summary><div>
            <button class="ghost-btn" data-fleet-fine-command="batch">批次匯入</button>
            <button class="ghost-btn" data-fleet-fine-command="ocr">拍照辨識</button>
            <button class="ghost-btn" data-fleet-fine-command="daily">今日 LINE 通知</button>
            <button class="ghost-btn" data-fleet-fine-command="overview">罰單總覽</button>
            <button class="ghost-btn" data-fleet-refresh>重新整理</button>
          </div></details>
        </div>` : ""}
        <div class="fleet-list-toolbar">
          <div class="fleet-case-tabs" aria-label="案件分類">${tabs.map(([key, label]) => `<button class="ghost-btn" data-fleet-tab="${key}" aria-pressed="${view.tab === key}">${label} <small>${(key === "archived" || view.tab === "archived" ? rows : matches).filter(row => inTab(row, key)).length}</small></button>`).join("")}</div>
          <form id="fleetFineSearch">
            <input type="search" name="q" aria-label="搜尋車牌或罰單編號" placeholder="車牌、單號、駕駛或違規內容" value="${escapeHtml(view.search)}">
            <select name="sort" aria-label="罰單排序">${[["date", "最新違規日期"], ["due", "繳款期限優先"], ["amount", "金額由高到低"]].map(([key, label]) => `<option value="${key}" ${sort === key ? "selected" : ""}>${label}</option>`).join("")}</select>
            <button class="ghost-btn" type="submit">搜尋</button>
          </form>
        </div>
        <details class="fleet-fine-filter-bar" ${view.dealer || view.status || view.kind || view.deadline || view.selfDeadline ? "open" : ""}>
          <summary>進階篩選</summary>${fleetFineFilters(view)}</details>
        ${view.error ? `<div class="empty" role="alert">${escapeHtml(view.error)} <button class="ghost-btn" data-fleet-refresh>重試</button></div>` : view.loading ? '<div class="empty" role="status">正在載入罰單…</div>' : cases.length ? `
          <div class="fleet-table-scroll fleet-fines-desktop" tabindex="0" role="region" aria-label="罰單列表"><table class="fleet-data-table fleet-fines-table">
            <thead><tr>${["車牌／案件", "罰單編號／車商", "違規日期", "繳款期限", "金額", "狀態", "操作"].map(label => `<th scope="col"${label === "車牌／案件" ? ' class="fleet-frozen-column"' : label === "金額" ? ' class="fleet-fine-amount"' : ""}>${label}</th>`).join("")}</tr></thead>
            <tbody>${cases.map(row => `<tr>
                <th scope="row" class="fleet-frozen-column"><strong class="fleet-fine-plate">${escapeHtml(row.plate_no || "未填車牌")}</strong><small>${escapeHtml(row.fine_type || "—")}</small></th>
                <td data-label="罰單編號"><small class="fleet-fine-ticket">${escapeHtml(row.ticket_number || "—")}</small><small>${escapeHtml(row.original_dealer || "車商待確認")}</small>${row.driver_name ? `<small>駕駛 ${escapeHtml(row.driver_name)}</small>` : ""}</td>
                <td data-label="違規日期">${fmtDate(row.fine_date)}</td><td data-label="繳款期限"><span class="fleet-fine-date">${fmtDate(row.due_date)} ${fleetFineUrgency(row)}</span>
                  ${row.self_pay_deadline && (!fleetFineDatesConflict(row) || showIssues)
                    ? `<small>自繳 ${fmtDate(row.self_pay_deadline)} ${fleetFineUrgency(row, "self_pay_deadline")}</small>` : ""}</td>
                <td class="fleet-fine-amount" data-label="金額"><strong>${fleetFineMoney(row.amount)}</strong></td>
                <td data-label="狀態"><span class="fleet-case-badge" data-review="${escapeHtml(row.review_state)}">${escapeHtml(fleetFineStatusLabel(row))}</span>
                  ${fleetFineIssueMarker(row, showIssues)}</td>
                <td><div class="fleet-fine-row-actions"><button class="ghost-btn" data-fleet-fine="${escapeHtml(row.id)}" aria-label="查看 ${escapeHtml(row.plate_no)} 罰單">明細</button>
                ${state.admin && !row.archived_at ? `<button class="ghost-btn" data-fleet-fine-edit="${escapeHtml(row.id)}">${row.review_state === "unclaimed" ? "指派" : "編輯"}</button>` : ""}</div></td>
              </tr>`).join("")}</tbody></table></div>
          <div class="fleet-fine-mobile-list">${cases.map(row => fleetFineMobileCard(row, showIssues)).join("")}</div>
          <div class="fleet-case-pager"><button class="ghost-btn" data-fleet-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>上一頁</button><span>第 ${page} / ${pages} 頁 · ${filtered.length} 筆</span><button class="ghost-btn" data-fleet-page="${page + 1}" ${page >= pages ? "disabled" : ""}>下一頁</button></div>
        ` : '<div class="empty">目前沒有符合條件的罰單</div>'}
      </section>
    </section>`;
  }

  function fleetKpis(metrics) {
    const icons = {
      car: "M5 17H3v-5l3-5h12l3 5v5h-2m-14 0h14m-14 0v2m14-2v2M3 12h18m-14 2h1m8 0h1",
      clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
      idle: "M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8m13 1h2a2 2 0 0 1 0 4h-2M3 21h17M8 5V3m4 2V3",
      route: "M7 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm10 14a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM7 8v4a3 3 0 0 0 3 3h4",
      document: "M5 3h14v18H5zM8 8h8m-8 4h8m-8 4h5",
      money: "M3 6h18v12H3zM7 12h1m8 0h1m-3 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0"
    };
    return `<div class="fleet-kpis" style="--fleet-kpi-count:${metrics.length}">${metrics.map(([label, value, color, icon, primary]) =>
      `<div class="fleet-kpi${primary ? " fleet-kpi-primary" : ""}" data-tone="${color}"><span class="fleet-kpi-icon" aria-hidden="true">${iconSvg(icons[icon])}</span>
        <div><small>${label}</small><strong>${value}</strong></div></div>`).join("")}</div>`;
  }

  async function openFleetFine(id) {
    const view = fleetFineState();
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = '<section class="modal fleet-case-modal" role="dialog" aria-modal="true" aria-label="罰單明細"><div class="modal-title"><h3>罰單明細</h3><button class="ghost-btn" data-close-modal aria-label="關閉">×</button></div><div class="modal-form-body" data-fleet-detail role="status">正在載入…</div></section>';
    document.body.appendChild(modal);
    modal.querySelector("[data-close-modal]").focus();
    const detail = modal.querySelector("[data-fleet-detail]");
    try {
      const { fine, updates, files } = await apiRequest("load_fleet_fine", { id });
      if (view.token !== state.apiSession || !modal.isConnected) return;
      detail.removeAttribute("role");
      detail.innerHTML = `<div class="fleet-case-detail-title"><strong>${escapeHtml(fine.plate_no)}</strong><span>${fleetFineMoney(fine.amount)}</span></div>
        <dl class="fleet-case-detail-grid">${[
          ["罰單編號", fine.ticket_number], ["類型", fine.fine_type], ["車商", fine.original_dealer],
          ["駕駛", fine.driver_name], ["掛牌公司", fine.plate_owner_company],
          ["狀態", fine.status], ["違規日期", fmtDate(fine.fine_date)], ["繳款期限", fmtDate(fine.due_date)],
          ["自繳期限", !state.admin && fleetFineDatesConflict(fine) ? "待核對" : fmtDate(fine.self_pay_deadline)], ["繳款日期", fmtDate(fine.paid_date)]
        ].map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value || "—")}</dd></div>`).join("")}</dl>
        ${fleetScopedVehicle(fine.plate_no) ? fleetVehicleLinks(fine.plate_no, "fines") : ""}
        ${state.admin && fleetFineIssues(fine).length ? `<p class="fleet-fine-data-issue">資料待清理｜${escapeHtml(fleetFineIssues(fine).join("、"))}</p>` : ""}
        <h4>違規內容</h4><p>${escapeHtml(fine.violation || "—")}</p><p>${escapeHtml(fine.violation_location || "")}</p>
        <h4>處理紀錄</h4>${updates.length ? `<ul class="fleet-case-history">${updates.map(row => `<li><strong>${escapeHtml(row.status || "更新")}</strong><time>${escapeHtml(fmtDateTime(row.created_at))}</time><p>${escapeHtml(row.note || "")}</p></li>`).join("")}</ul>` : "<p>目前沒有可查看的紀錄</p>"}
        <h4>附件</h4>${files.length ? files.map(file => `<div class="fleet-file-row">
          ${file.url ? `<button class="ghost-btn" data-fine-preview="${escapeHtml(file.id)}">開啟附件 · ${escapeHtml(file.name || "罰單")}</button>` : fleetDocumentLinks(file)}
          ${state.admin && !fine.archived_at && !file.url ? fleetFileInput("fine", fine.id, file.id) : ""}
        </div>`).join("") : "<p>目前沒有可查看的附件</p>"}
        ${state.admin && !fine.archived_at ? fleetFileInput("fine", fine.id) : ""}
        <div class="fleet-fine-primary">
          ${fine.archived_at ? '<button class="ghost-btn" data-fine-detail-action="archive">還原罰單</button>' : `
            ${state.admin ? '<button class="ghost-btn" data-fine-detail-action="edit">編輯／核對車商</button><button class="ghost-btn" data-fine-detail-action="copy">複製 LINE 通知</button><button class="danger-btn" data-fine-detail-action="archive">移至封存</button>' : ""}
            ${state.admin || fleetFineCanReport(fine) ? '<button class="primary-btn" data-fine-detail-action="report">回報處理進度</button>' : ""}`}
        </div>`;
      detail.addEventListener("click", async event => {
        const previewId = event.target.closest("[data-fine-preview]")?.dataset.finePreview;
        const file = files.find(item => item.id === previewId);
        if (file?.url) { openFilePreview(file.url, file.name); return; }
        const action = event.target.closest("[data-fine-detail-action]")?.dataset.fineDetailAction;
        if (action === "edit") { modal.remove(); openFleetFineEditor(fine); }
        if (action === "report") { modal.remove(); openFleetFineProgress(fine); }
        if (action === "copy") await copyFleetFineNotice(fleetFineNotice(fine));
        if (action === "archive" && await showConfirm(fine.archived_at ? "確定還原這筆罰單？" : "將這筆罰單移到已封存？附件與處理紀錄會保留。", "罰單管理")) {
          try {
            await apiRequest("archive_fleet_fine", { id: fine.id, version: fine.updated_at, archive: !fine.archived_at });
            modal.remove();
            await loadFleetFines(true);
          } catch (error) { await showAlert(error.message, "更新失敗"); }
        }
      });
    } catch (error) {
      detail.textContent = error.message;
    }
  }

  function fleetFineNotice(fine) {
    return [
      "罰單通知｜車牌 " + fine.plate_no, fine.fine_type, fine.driver_name && "駕駛：" + fine.driver_name,
      fine.ticket_number && "罰單編號：" + fine.ticket_number,
      fine.fine_date && "違規日期：" + fine.fine_date, fleetFineMoney(fine.amount),
      fine.due_date && "繳款期限：" + fine.due_date,
      fine.self_pay_deadline && !fleetFineDatesConflict(fine) && "自行繳納期限：" + fine.self_pay_deadline,
      "請登入系統查看附件並回報進度。", location.origin + location.pathname
    ].filter(Boolean).join("\n");
  }

  async function copyFleetFineNotice(message) {
    try {
      await navigator.clipboard.writeText(message);
      await showAlert("通知已複製，可以貼到 LINE。");
    } catch {
      openFleetForm("LINE 通知內容", "fleetFineCopyForm",
        `<label class="field full"><span>通知文字</span><textarea rows="8" readonly>${escapeHtml(message)}</textarea></label>`,
        () => {}, "完成");
    }
  }

  function openFleetFineDaily() {
    const counts = new Map();
    for (const row of fleetFineState().rows || []) {
      if (!row.archived_at && row.review_state === "verified" && fleetFineCreatedToday(row)) {
        counts.set(row.original_dealer, (counts.get(row.original_dealer) || 0) + 1);
      }
    }
    const form = openFleetForm("今日 LINE 通知", "fleetFineDailyForm", counts.size ? [...counts].map(([name, count], index) =>
      `<div class="field full fleet-fine-daily-row"><strong>${escapeHtml(name)} · ${count} 筆</strong>
        <button type="button" class="ghost-btn" data-fine-copy-daily="${index}">複製通知</button></div>`).join("")
      : '<p class="field full">今天尚無已開放車商查看的新罰單。</p>', () => {}, "完成");
    form.addEventListener("click", event => {
      const index = event.target.closest("[data-fine-copy-daily]")?.dataset.fineCopyDaily;
      if (index === undefined) return;
      const count = [...counts.values()][Number(index)];
      void copyFleetFineNotice(`今天新增 ${count} 筆罰單，請登入系統查看並回報進度。\n${location.origin + location.pathname}`);
    });
  }

  function openFleetFineOverview() {
    const rows = (fleetFineState().rows || []).filter(item => !item.archived_at)
      .sort((a, b) => String(b.created_at || b.fine_date || "").localeCompare(String(a.created_at || a.fine_date || "")));
    openFleetForm("罰單總覽", "fleetFineOverviewForm", `
      <p class="field full">${rows.length} 筆案件 · ${rows.filter(row => !fleetFineSettled(row)).length} 筆待繳款 · ${fleetFineMoney(rows.reduce((sum, row) => sum + Number(row.amount || 0), 0))}</p>
      ${adminCan("fleetOperations") ? `<div class="field full fleet-fine-primary">
        <button type="button" class="ghost-btn" data-fleet-go="policy" data-plate="" data-policy-expiry="thisMonth">本月到期保單</button>
        <button type="button" class="ghost-btn" data-fleet-go="policy" data-plate="" data-policy-expiry="nextMonth">下月到期保單</button></div>` : ""}
      <div class="field full"><strong>最近罰單</strong>${rows.slice(0, 10).map(row =>
        `<button type="button" class="ghost-btn fleet-fine-overview-row" data-fleet-fine="${escapeHtml(row.id)}">
          ${escapeHtml(row.plate_no)} <span>${escapeHtml(row.fine_date || "—")}</span><strong>${fleetFineMoney(row.amount)}</strong></button>`).join("")}</div>
    `, () => {}, "關閉");
  }

  function openFleetFineProgress(fine) {
    const options = (state.admin ? fleetFineStatuses : fleetFineDealerStatuses).map(value => [value, value]);
    const selected = options.some(([value]) => value === fine.status) ? fine.status : "待處理";
    openFleetForm("回報罰單進度", "fleetFineProgressForm", `
      <p class="field full fleet-muted">${escapeHtml(fine.plate_no)} · ${escapeHtml(fine.ticket_number || "未填單號")}</p>
      ${select("status", "處理進度", selected, options)}
      ${input("paid_date", "繳款日期", fine.paid_date || "", "date")}
      ${text("note", "備註")}
      ${state.admin ? checkbox("share", "讓已核對車商看到這則紀錄", false) : ""}
    `, async fields => {
      await apiRequest("report_fleet_fine", { id: fine.id, version: fine.updated_at,
        status: fields.get("status"), note: fields.get("note"), paid_date: fields.get("paid_date"), share: fields.getAll("share").includes("true") });
      await loadFleetFines(true);
    });
  }

  function fleetFineFormRecord(fields) {
    const data = Object.fromEntries(fields);
    return Object.fromEntries(["plate_no", "dealer_partner_id", "fine_type", "ticket_number", "fine_date", "due_date",
      "self_pay_deadline", "paid_date", "status", "driver_name", "plate_owner_company", "violation", "violation_location"]
      .map(key => [key, String(data[key] || "").trim()]).concat([["amount", Number(data.amount)], ["share", data.share === "true"]]));
  }

  function openFleetFineEditor(fine = {}, ocr = false) {
    if (!state.admin || !adminCan("fleetCases") || document.querySelector("#fleetFineEditForm")) return;
    const id = fine.id || crypto.randomUUID();
    let saved = false;
    const form = openFleetForm(fine.id ? "編輯罰單" : ocr ? "拍照辨識罰單" : "新增罰單", "fleetFineEditForm", `
      ${ocr ? `<div class="field full fleet-fine-ocr">
        <label>拍攝照片<input type="file" accept="image/*" capture="environment" data-fine-ocr-camera></label>
        <label>從相簿選取<input type="file" accept="image/*" data-fine-ocr-file></label>
        <p data-fine-ocr-status role="status">辨識後請核對帶入的欄位。</p></div>` : ""}
      ${input("plate_no", "車牌", fine.plate_no, "text", true)}
      ${select("dealer_partner_id", "所屬車商", fine.dealer_partner_id || "", dealerPartnerOptions(fine.dealer_partner_id, "待指派"))}
      ${input("driver_name", "駕駛", fine.driver_name)}
      ${input("plate_owner_company", "掛牌公司", fine.plate_owner_company)}
      ${select("fine_type", "案件類型", fine.fine_type || "罰單", [["罰單", "罰單"], ["停車催繳", "停車催繳"]])}
      ${input("ticket_number", "罰單編號", fine.ticket_number)}
      ${input("fine_date", "違規日期", fine.fine_date || "", "date")}
      ${fleetNumericField("amount", "金額（元）", fine.amount ?? 0, "0.01")}
      ${input("due_date", "繳款期限", fine.due_date || "", "date")}
      ${input("self_pay_deadline", "自行繳款期限", fine.self_pay_deadline || "", "date")}
      ${input("paid_date", "繳款日期", fine.paid_date || "", "date")}
      ${select("status", "狀態", fine.status || "待處理", fleetFineStatuses.map(value => [value, value]))}
      ${input("violation_location", "違規地點", fine.violation_location)}
      ${text("violation", "違規內容", fine.violation)}
      ${checkbox("share", "已核對車牌，開放所選車商查看", fine.review_state === "verified")}
      ${fine.id && !fine.dealer_partner_id ? checkbox("assign_same_plate", "同時指派此車牌的其他待認領罰單，列為待核對", false) : ""}
      ${!fine.id && !ocr ? '<label class="field full"><span>罰單照片或 PDF（選填）</span><input name="attachment" type="file" accept="application/pdf,image/png,image/jpeg"></label>' : ""}
    `, async (fields, form) => {
      const record = fleetFineFormRecord(fields);
      const file = form.fineOcrFile || fields.get("attachment");
      const attachment = file?.size && !form.fineOcrUploaded ? await readFleetAttachment(file) : null;
      if (!saved) {
        if (!await reviewFleetFineInput([record], fine.id ? fine : null)) return false;
        await apiRequest("write_fleet_fines", { records: [{ ...record, id, original_dealer: fine.original_dealer,
          expected_version: fine.id ? fine.updated_at : undefined }], assign_same_plate: fields.getAll("assign_same_plate").includes("true") });
        saved = true;
        if (attachment) {
          for (const field of form.elements) {
            if (field.name && !["attachment"].includes(field.name)) field.disabled = true;
          }
          form.fineAttachmentShare = record.share;
        }
        await loadFleetFines(true);
      }
      if (attachment) {
        try { await apiRequest("save_fleet_file", { kind: "fine", id, ...attachment, share: form.fineAttachmentShare }); }
        catch (error) { throw new Error("罰單已儲存，附件上傳失敗。可重新選檔後再按儲存。 " + error.message); }
        form.fineOcrUploaded = true;
      }
      if (form.isConnected) {
        form.closest(".modal-backdrop")?.remove();
        await openFleetFine(id);
      }
    });
    form.addEventListener("change", event => {
      const field = event.target;
      if (field.name === "plate_no" && !form.elements.dealer_partner_id.value) {
        const vehicle = fleetScopedVehicle(field.value);
        if (vehicle?.dealer_partner_id && dealerPartners().some(item => item.id === vehicle.dealer_partner_id)) {
          form.elements.dealer_partner_id.value = vehicle.dealer_partner_id;
        }
      }
      if (field.matches("[data-fine-ocr-camera], [data-fine-ocr-file]") && field.files[0]) void recognizeFleetFine(form, field.files[0]);
    });
  }

  async function readFleetAttachment(file) {
    if (!file?.size || file.size > 5242880 || !["application/pdf", "image/png", "image/jpeg"].includes(file.type)) {
      throw new Error("請選擇 5 MB 以內的 PDF、PNG 或 JPG。");
    }
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",", 2)[1]);
      reader.onerror = () => reject(new Error("無法讀取文件"));
      reader.readAsDataURL(file);
    });
    return { name: file.name, base64 };
  }

  async function recognizeFleetFine(form, file) {
    const status = form.querySelector("[data-fine-ocr-status]");
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    form.fineOcrFile = file.size <= 5242880 && ["image/png", "image/jpeg"].includes(file.type) ? file : null;
    status.textContent = "載入辨識工具…";
    try {
      await ensureOptionalLibrary("ocr");
      const source = await prepareOcrImage(file);
      const result = await window.Tesseract.recognize(source, "chi_tra+eng", { logger: progress => {
        if (progress.status === "recognizing text") status.textContent = `辨識中 ${Math.round(progress.progress * 100)}%`;
      } });
      const raw = (result.data.text || "").normalize("NFKC");
      const detected = window.HeycarFleetReports.parseFinePhoto(raw);
      for (const [key, value] of Object.entries(detected)) {
        if (value && (["amount", "fine_type"].includes(key) || !form.elements[key].value)) form.elements[key].value = value;
      }
      form.elements.plate_no.dispatchEvent(new Event("change", { bubbles: true }));
      if (file.size <= 5242880 && ["image/png", "image/jpeg"].includes(file.type)) {
        form.fineOcrFile = file;
      } else if (typeof source === "string") {
        const jpeg = await (await fetch(source)).blob();
        form.fineOcrFile = new File([jpeg], "罰單照片.jpg", { type: "image/jpeg" });
      }
      status.textContent = form.fineOcrFile ? "辨識完成，請核對欄位。儲存時會一併附上照片。" : "辨識完成，請核對欄位。原照可在明細另行上傳。";
    } catch (error) {
      status.textContent = "辨識失敗，可改為手動填寫。 " + error.message;
    } finally { submit.disabled = false; }
  }

  function openFleetFineBatch() {
    const report = window.HeycarFleetReports;
    const dealers = dealerPartners();
    let records = [];
    let photos = [];
    let stored = false;
    const fields = `<div class="field full" data-fine-batch-source>
      <p>可貼上試算表，或選取 Excel、CSV、TSV。支援車牌、車商、單號、違規日期、繳款期限、金額及照片序號等欄位。</p>
      <label>貼上表格<textarea name="sheet_text" rows="6" placeholder="車牌　罰單編號　違規日期　金額"></textarea></label>
      <label>選取表格檔<input type="file" name="sheet" accept=".csv,.tsv,.xls,.xlsx"></label>
      <label>選取原始照片或 PDF（選填）<input type="file" name="photos" accept="image/png,image/jpeg,application/pdf" multiple></label>
      <label>未填時套用自繳期限（選填）<input type="date" name="default_self"></label>
    </div><div class="field full" data-fine-batch-preview></div>`;
    openFleetForm("批次匯入罰單", "fleetFineBatchForm", fields, async (data, form) => {
      const preview = form.querySelector("[data-fine-batch-preview]");
      const button = form.querySelector('[type="submit"]');
      if (!records.length) {
        const file = data.get("sheet");
        const pasted = String(data.get("sheet_text") || "").trim();
        if (!file?.size && !pasted) throw new Error("請貼上表格或選取檔案。");
        if (file?.size > 5 * 1024 * 1024) throw new Error("表格檔案上限 5 MB。");
        const XLSX = await ensureOptionalLibrary("excel");
        const book = file?.size ? XLSX.read(await file.arrayBuffer(), { type: "array" }) : XLSX.read(pasted, { type: "string", raw: true });
        photos = data.getAll("photos").filter(photo => photo.size);
        const raw = report.parseFineBatch(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, defval: "", raw: true }), XLSX.SSF.parse_date_code);
        if (!raw.length || raw.length > 200) throw new Error("表格須包含車牌欄及 1 至 200 筆罰單。");
        const normalizeTicket = value => String(value || "").normalize("NFKC").trim().toUpperCase();
        const seen = new Set((fleetFineState().rows || []).filter(row => !row.archived_at).map(row => normalizeTicket(row.ticket_number)).filter(Boolean));
        records = raw.map((row, index) => {
          const vehicle = fleetScopedVehicle(row.plate_no);
          const named = dealers.filter(item => item.name === row.original_dealer);
          const dealer = row.original_dealer ? named.length === 1 ? named[0] : null : dealers.find(item => item.id === vehicle?.dealer_partner_id);
          const problem = !report.plateKey(row.plate_no) || row.invalidDate || !Number.isFinite(row.amount) || row.amount < 0 ? "資料無效"
            : row.ticket_number && seen.has(row.ticket_number) ? "單號重複" : "";
          if (row.ticket_number && !problem) seen.add(row.ticket_number);
          const exactPhoto = photos.findIndex(item => item.name.toLowerCase() === row.photo.toLowerCase());
          const photoIndex = row.photo ? exactPhoto >= 0 ? exactPhoto : Number(row.photo) - 1 : index;
          return { ...row, id: crypto.randomUUID(), status: "待處理", dealer_partner_id: dealer?.id || "",
            self_pay_deadline: row.self_pay_deadline || String(data.get("default_self") || ""),
            photoIndex: photos[photoIndex] ? photoIndex : -1, problem, canShare: Boolean(vehicle?.dealer_partner_id) };
        });
        form.querySelector("[data-fine-batch-source]").hidden = true;
        preview.innerHTML = `<p>共 ${records.length} 筆。請核對車商與附件，再確認匯入。勾選「開放」前請確認案件歸屬。</p>
          <div class="fleet-fine-batch-scroll" tabindex="0" role="region" aria-label="匯入預覽"><table class="fleet-data-table"><thead><tr>
          <th>匯入</th><th>車牌／單號</th><th>車商</th><th>日期／金額</th><th>附件</th><th>開放</th>
          </tr></thead><tbody>${records.map((row, index) => `<tr>
            <td>${row.problem ? escapeHtml(row.problem) : `<input type="checkbox" name="include_${index}" checked aria-label="匯入第 ${index + 1} 筆">`}</td>
            <td>${escapeHtml(row.plate_no)}<small>${escapeHtml(row.ticket_number)}</small>
              ${row.problem ? "" : `<details><summary>編輯這筆</summary><div class="fleet-fine-batch-edit">
                ${[["plate_no", "車牌", "text"], ["ticket_number", "罰單編號", "text"], ["driver_name", "駕駛", "text"],
                  ["plate_owner_company", "掛牌公司", "text"], ["fine_date", "違規日期", "date"], ["due_date", "繳款期限", "date"],
                  ["self_pay_deadline", "自行繳款期限", "date"], ["amount", "金額", "number"], ["violation", "違規內容", "text"],
                  ["violation_location", "違規地點", "text"]].map(([key, label, type]) =>
                    `<label>${label}<input name="${key}_${index}" type="${type}" ${type === "number" ? 'min="0" step="0.01"' : ""} value="${escapeHtml(row[key])}"></label>`).join("")}
                <label>類型<select name="fine_type_${index}">${["罰單", "停車催繳"].map(kind => `<option ${kind === row.fine_type ? "selected" : ""}>${kind}</option>`).join("")}</select></label>
              </div></details>`}</td>
            <td><select name="dealer_${index}" aria-label="第 ${index + 1} 筆車商"><option value="">待指派</option>${dealers.map(dealer =>
              `<option value="${escapeHtml(dealer.id)}"${row.dealer_partner_id === dealer.id ? " selected" : ""}>${escapeHtml(dealer.name)}</option>`).join("")}</select>
              ${row.original_dealer && !row.dealer_partner_id ? `<small>${escapeHtml(row.original_dealer)}</small>` : ""}</td>
            <td>${escapeHtml(row.fine_date || "—")}<small>${fleetFineMoney(row.amount)}</small></td>
            <td><select name="photo_${index}" aria-label="第 ${index + 1} 筆附件"><option value="-1">無</option>${photos.map((file, i) =>
              `<option value="${i}"${row.photoIndex === i ? " selected" : ""}>${escapeHtml(file.name)}</option>`).join("")}</select></td>
            <td><input type="checkbox" name="share_${index}" ${row.canShare ? "" : "disabled"} aria-label="開放第 ${index + 1} 筆"></td>
          </tr>`).join("")}</tbody></table></div>`;
        button.dataset.submitLabel = "確認匯入";
        return false;
      }

      if (!stored) {
        records = records.map((row, index) => ({ ...row,
          ...Object.fromEntries(["plate_no", "ticket_number", "driver_name", "plate_owner_company", "fine_date", "due_date",
            "self_pay_deadline", "amount", "violation", "violation_location", "fine_type"]
            .filter(key => data.has(key + "_" + index)).map(key => [key, key === "amount" ? Number(data.get(key + "_" + index)) : String(data.get(key + "_" + index)).trim()])),
          included: !row.problem && data.has("include_" + index),
          dealer_partner_id: String(data.get("dealer_" + index) || ""),
          photoIndex: Number(data.get("photo_" + index)),
          share: data.has("share_" + index)
        }));
        const chosen = records.filter(row => row.included);
        if (!chosen.length) throw new Error("請至少勾選一筆可匯入的罰單。");
        const photoIndexes = chosen.map(row => row.photoIndex).filter(index => index >= 0);
        if (new Set(photoIndexes).size !== photoIndexes.length) throw new Error("同一張照片對應了多筆罰單，請先核對附件。");
        for (const index of photoIndexes) {
          const file = photos[index];
          if (file.size > 5242880 || !["application/pdf", "image/png", "image/jpeg"].includes(file.type)) {
            throw new Error(file.name + " 不是 5 MB 以內的 PDF、PNG 或 JPG。");
          }
        }
        if (!await reviewFleetFineInput(chosen)) return false;
        await apiRequest("write_fleet_fines", { records: chosen });
        stored = true;
        preview.querySelectorAll("input, select").forEach(field => { field.disabled = true; });
        await loadFleetFines(true);
      }
      let failures = 0;
      for (const row of records.filter(item => item.included && item.photoIndex >= 0 && !item.uploaded)) {
        try {
          const attachment = await readFleetAttachment(photos[row.photoIndex]);
          await apiRequest("save_fleet_file", { kind: "fine", id: row.id, ...attachment, share: row.share });
          row.uploaded = true;
        } catch { failures++; }
      }
      if (failures) {
        button.dataset.submitLabel = "重試附件";
        throw new Error(`罰單已匯入，${failures} 個附件上傳失敗。可按「重試附件」。`);
      }
      await showAlert(`已匯入 ${records.filter(item => item.included).length} 筆罰單。`, "批次匯入");
    }, "預覽資料");
  }

  const fleetServiceTypes = new Set(["maintenance", "repair", "tires"]);
  const fleetOpsViews = new Map();

  function fleetShiftDate(date, days) {
    return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
  }

  function fleetIdlePeriod(view, mode, anchor) {
    const date = new Date(anchor + "T00:00:00Z");
    if (!Number.isFinite(date.getTime())) return;
    const monday = fleetShiftDate(anchor, -((date.getUTCDay() + 6) % 7));
    Object.assign(view, {
      mode, anchor, weekIndex: 0,
      start: mode === "day" ? anchor : monday,
      end: mode === "day" ? anchor : fleetShiftDate(monday, 6)
    });
  }

  function fleetOperationsState(group = state.admin ? state.adminView : state.partnerView) {
    let view = fleetOpsViews.get(group);
    const sections = fleetWorkspaceTabs();
    if (!view || view.token !== state.apiSession || !sections.some(([key]) => key === view.section)) {
      const anchor = today();
      const section = sections.find(([key]) => fleetSectionViews[key] === group)?.[0] || "idle";
      view = { token: state.apiSession, section, mode: "week", anchor,
        start: fleetShiftDate(anchor, -6), end: anchor, latestWeek: true, weekIndex: 0,
        search: "", page: 1, rows: null, loading: false, error: "", draft: null, request: 0,
        forecastLayout: "cards", attention: false, calendarLayout: "month", calendarKind: "all", calendarVendor: "", showSuggestions: true,
        telemetry: null, importedDates: [], importRequest: 0 };
      fleetOpsViews.set(group, view);
    }
    return view;
  }

  async function loadFleetOperations(view = fleetOperationsState()) {
    if (["notifications", "importFuel"].includes(view.section) ||
        (view.section === "calendar" && !adminCan("fleetOperations"))) {
      view.rows = [];
      return;
    }
    const request = ++view.request;
    view.loading = true;
    view.error = "";
    view.rows = null;
    const section = view.section === "calendar" ? "fuel" : view.section;
    try {
      const latest = today();
      const fetchIdle = days => apiRequest("load_fleet_operations", { section: "idle", start: fleetShiftDate(latest, -(days - 1)), end: latest });
      const [first, related] = await Promise.all([
        section === "importIdle" || (section === "idle" && view.latestWeek) ? fetchIdle(31) : apiRequest("load_fleet_operations", { section, start: view.start, end: view.end }),
        section === "fuel" ? fetchIdle(7).catch(() => null) : null
      ]);
      let data = first;
      if (request !== view.request) return;
      if (section === "idle" && view.latestWeek) {
        view.latestWeek = false;
        const latest = data.rows?.reduce((max, row) => row.record_date > max ? row.record_date : max, "");
        const initialStart = view.start;
        const initialEnd = view.end;
        fleetIdlePeriod(view, "week", latest || today());
        if (view.start !== initialStart || view.end !== initialEnd) {
          data = await apiRequest("load_fleet_operations", { section, start: view.start, end: view.end });
        }
      }
      if (request === view.request) {
        view.rows = data.rows || [];
        view.migrationReviews = data.review_cases || [];
        if (section === "fuel") {view.telemetry = related?.rows || null; view.serviceBaselines = data.service_baselines || [];}
        if (section === "importIdle") view.importedDates = [...new Set(view.rows.map(row => row.record_date))].sort().reverse();
      }
    } catch (error) {
      if (request === view.request) view.error = error.message;
    } finally {
      if (request === view.request) {
        view.loading = false;
        if (view.token === state.apiSession &&
            fleetOpsViews.get(state.admin ? state.adminView : state.partnerView) === view) render();
      }
    }
  }

  function fleetDuration(value) {
    if (value === null || value === undefined) return "—";
    const minutes = Number(value);
    return minutes >= 60 ? Math.floor(minutes / 60) + " 時 " + minutes % 60 + " 分" : minutes + " 分";
  }

  function fleetReportRows(view) {
    const key = window.HeycarFleetReports.plateKey(view.search);
    const query = view.search.normalize("NFKC").toLowerCase();
    const exactVehicle = fleetScopedVehicle(view.search);
    const vehicles = state.admin ? state.data.vehicles : dealerVehicles();
    const byId = new Map((vehicles || []).map(vehicle => [vehicle.id, vehicle]));
    if (view.section === "policy") {
      const imported = new Map();
      for (const row of view.rows || []) {
        if (!imported.has(row.vehicle_id)) imported.set(row.vehicle_id, []);
        imported.get(row.vehicle_id).push(row);
      }
      const dealers = new Map((state.data.insurance_partners || []).map(item => [item.id, item.name]));
      return [...byId.values()].filter(v => !key || window.HeycarFleetReports.plateKey(v.plate_no).includes(key))
        .sort((a, b) => String(a.plate_no).localeCompare(String(b.plate_no)))
        .map(vehicle => fleetPolicyVehicle(vehicle, imported.get(vehicle.id), dealers.get(vehicle.dealer_partner_id)));
    }
    const visibility = view.section === "idle" ? "show_idle_report" : "show_maintenance_report";
    const reportRows = [...(view.rows || [])];
    if (["fuel", "calendar"].includes(view.section)) {
      const ids = new Set(reportRows.map(row => row.vehicle_id));
      const tracked = [...(view.telemetry || []), ...(state.data.vehicle_service_records || []).filter(record => /定期保養|輪胎|調胎/.test(record.record_type || ""))];
      for (const { vehicle_id } of tracked) {
        if (!byId.has(vehicle_id) || ids.has(vehicle_id)) continue;
        ids.add(vehicle_id);
        reportRows.push({ vehicle_id, avg_daily_km: null });
      }
    }
    return reportRows.map(row => {
      const vehicle = byId.get(row.vehicle_id);
      return { ...row, plate: vehicle?.[visibility] !== false ? vehicle?.plate_no : "", model: vehicle?.model || "",
        driver: view.section === "idle" ? String(row.driver_name || "").trim() || (state.admin && vehicle ? fleetDriverForDate(vehicle, row.record_date) : "")
          : state.admin && vehicle ? fleetCurrentDriver(vehicle) : "" };
    }).filter(row => {
      if (!row.plate) return false;
      if (exactVehicle) return row.vehicle_id === exactVehicle.id;
      return !query || (key && window.HeycarFleetReports.plateKey(row.plate).includes(key)) ||
        (state.admin && [row.driver, row.model].some(value => value.normalize("NFKC").toLowerCase().includes(query)));
    })
      .sort((a, b) => String(b.record_date || b.last_fill_date).localeCompare(String(a.record_date || a.last_fill_date)) || a.plate.localeCompare(b.plate));
  }

  function fleetDriverForDate(vehicle, date) {
    if (!date) return "";
    return parseVehicleDriverHistory(vehicle)
      .filter(item => {
        const start = formDate(item.start_at);
        const end = formDate(item.end_at);
        return (start || end) && (!start || start <= date) && (!end || end >= date);
      })
      .map(item => item.driver_name || (item.driver_id ? driverName(item.driver_id) : "")).filter(Boolean).join("／");
  }

  function fleetCurrentDriver(vehicle){return vehicleAssignedDriverLabel(vehicle,false);}

  function fleetDocumentLinks(file) {
    const href = /^https?:\/\//i.test(file.url || "") ? file.url : "";
    const original = /^https:\/\/drive\.google\.com\//i.test(file.legacy_url || "") ? file.legacy_url : "";
    return [
      href ? '<a class="ghost-btn" target="_blank" rel="noopener noreferrer" href="' + escapeHtml(href) + '">' + escapeHtml(file.name || "下載原檔") + '</a>' : "",
      original && !href ? '<a class="ghost-btn" target="_blank" rel="noopener noreferrer" href="' + escapeHtml(original) + '">' +
        (original.includes("/folders/") ? "開啟舊資料夾" : "開啟舊檔") + "</a>" : "",
      !href && !original ? "<small>" + escapeHtml(file.name || "附件") + " · 原檔待搬移</small>" : "",
    ].join("");
  }

  function fleetFileInput(kind, id, fileId = "") {
    return '<form class="fleet-file-upload" data-fleet-file-form data-kind="' + kind + '" data-id="' + escapeHtml(id) + '" data-file-id="' + escapeHtml(fileId) + '">' +
      '<input required type="file" name="file" accept="application/pdf,image/png,image/jpeg" aria-label="選擇文件">' +
      (kind === "fine" ? '<label><input type="checkbox" name="share"> 允許已核對車商查看</label>' : "") +
      '<button type="submit" class="ghost-btn">' + (fileId ? "上傳原檔" : "上傳文件") + "</button></form>";
  }

  function fleetPolicyExpiryMatches(item, filter) {
    const expiry = formDate(item.current_expiry || item.expiry_date);
    if (!expiry || expiry === "-") return false;
    const current = today();
    if (filter === "expired") return expiry < current;
    const next = new Date(current.slice(0, 7) + "-01T00:00:00Z");
    next.setUTCMonth(next.getUTCMonth() + 1);
    const month = filter === "nextMonth" ? next.toISOString().slice(0, 7) : current.slice(0, 7);
    return expiry >= current && expiry.startsWith(month);
  }

  function fleetPolicyVehicle(vehicle, rows = [], dealer = "") {
    return {
      id: vehicle.id,
      plate: vehicle.plate_no,
      model: [vehicle.brand, vehicle.model].filter(Boolean).join(" "),
      dealer,
      policies: ["compulsory", "voluntary"].map(type => ({
        ...rows.find(item => item.policy_type === type),
        policy_type: type,
        current_company: vehicle[type + "_insurance_company"],
        current_expiry: vehicle[type + "_insurance_expiry"],
      })),
    };
  }

  function fleetPolicyButtons(row, vehicleId, className = "ghost-btn") {
    const documents = row.documents?.length ? row.documents : [{ index: 0, name: "開啟保險文件" }];
    return documents.map(file => `<button class="${className}" type="button" data-fleet-policy-open="${escapeHtml(row.id)}" data-policy-vehicle="${escapeHtml(vehicleId)}" data-policy-file-index="${Number(file.index)}">${escapeHtml(file.name)}</button>`).join("");
  }

  function fleetPolicyCard(vehicle, inVehicleHistory = false) {
    return `<article class="fleet-policy-card">
      <header class="fleet-policy-vehicle">
        <h3>${escapeHtml(vehicle.plate)}</h3>
        ${vehicle.model ? `<span>${escapeHtml(vehicle.model)}</span>` : ""}
        ${vehicle.dealer ? `<span class="fleet-policy-dealer">${escapeHtml(vehicle.dealer)}</span>` : ""}
      </header>
      <div class="fleet-policy-sections">${vehicle.policies.map(row => {
        const type = row.policy_type === "compulsory" ? "強制險" : "任意險";
        const expiry = row.current_expiry || row.expiry_date;
        const attachment = row.has_file
          ? fleetPolicyButtons(row, vehicle.id)
          : state.admin && row.legacy_reference ? fleetDocumentLinks(row) : "<small>尚未上傳保單</small>";
        return `<section class="fleet-policy-section" data-policy-type="${row.policy_type}" aria-label="${type}">
          <h4>${type}</h4>
          <dl>
            <div><dt>保險公司</dt><dd>${escapeHtml(row.current_company || row.company || "未填寫")}</dd></div>
            <div><dt>${row.current_expiry || !expiry ? "到期日" : "舊保單到期日"}</dt><dd>${expiry ? expiryDateBadge(expiry, 30) : "未填寫"}</dd></div>
          </dl>
          ${row.policy_number || row.start_date ? `<div class="fleet-policy-history">
            ${row.policy_number ? `<small>舊保單號 ${escapeHtml(row.policy_number)}</small>` : ""}
            ${row.start_date ? `<small>舊保單期間 ${escapeHtml(row.start_date)} ～ ${escapeHtml(row.expiry_date || "—")}</small>` : ""}
          </div>` : ""}
          <div class="fleet-policy-actions">${attachment}
            ${!inVehicleHistory && state.admin && row.id && !row.has_file ? `<details class="fleet-policy-upload">
              <summary>上傳保單</summary>
              ${fleetFileInput("policy", row.id)}
            </details>` : ""}
          </div>
        </section>`;
      }).join("")}</div>
    </article>`;
  }

  function fleetKm(value) {
    return value == null ? "—" : Number(value).toLocaleString("zh-TW", { maximumFractionDigits: 1 }) + " km";
  }

  function fleetIdleMatrix(view, rows) {
    const start = fleetShiftDate(view.start, view.weekIndex * 7);
    const end = [fleetShiftDate(start, 6), view.end].sort()[0];
    const reportedDates = [...new Set(rows.map(row => row.record_date).filter(date => date >= start && date <= end))].sort();
    const displayStart = reportedDates[0] || start;
    const displayEnd = reportedDates.at(-1) || end;
    const dates = [];
    for (let date = displayStart; date <= displayEnd; date = fleetShiftDate(date, 1)) dates.push(date);
    const byPlate = new Map();
    const metrics = { count: 0, drive: 0, idle: 0, mileage: 0 };
    for (const row of rows) {
      if (row.record_date < start || row.record_date > end) continue;
      if (!byPlate.has(row.plate)) byPlate.set(row.plate, { vehicleId: row.vehicle_id, plate: row.plate, drivers: new Set(), days: new Map(), drive: 0, idle: 0, mileage: 0 });
      const entry = byPlate.get(row.plate);
      entry.days.set(row.record_date, row);
      for (const name of String(row.driver || "").split(/[／/、]/)) {
        if (name.trim()) entry.drivers.add(name.trim());
      }
      metrics.count++;
      for (const [key, field] of [["drive", "drive_mins"], ["idle", "idle_mins"], ["mileage", "mileage"]]) {
        entry[key] += Number(row[field]);
        metrics[key] += Number(row[field]);
      }
    }
    return { start, end, displayStart, displayEnd, dates, metrics, vehicles: [...byPlate.values()]
      .map(entry => ({ ...entry, driver: [...entry.drivers].join("／") }))
      .sort((a,b) => b.drive - a.drive || a.plate.localeCompare(b.plate)) };
  }

  function fleetIdleTitle(matrix) {
    return matrix.displayStart === matrix.displayEnd ? matrix.displayStart : matrix.displayStart + " ～ " + matrix.displayEnd;
  }

  function fleetIdleMetrics({ metrics, vehicles }) {
    return fleetKpis([
      ["出勤車輛 · " + metrics.count + " 筆日報", vehicles.length + " 輛", "amber", "car"],
      ["總開車時間", fleetDuration(metrics.drive), "blue", "clock"],
      ["總怠速時間", fleetDuration(metrics.idle), "violet", "idle"],
      ["總行駛里程", fleetKm(metrics.mileage), "green", "route"]
    ]);
  }

  function fleetIdleTable(matrix, exportOnly = false) {
    const multiDay = matrix.start !== matrix.end;
    const dateGroups = multiDay ? matrix.dates.map(date => `<th class="fleet-idle-date" scope="colgroup" colspan="2">
      <time datetime="${date}">${date.slice(5).replace("-", "/")}（${"日一二三四五六"[new Date(date).getUTCDay()]}）</time></th>`).join("") : "";
    const canEdit = !exportOnly && state.admin && adminCan("fleetOperations");
    const totals = `<th scope="col" class="fleet-drive-total">${multiDay ? "總開車" : "開車時間"}</th>
      <th scope="col" class="fleet-idle-total">${multiDay ? "總怠速" : "怠速時間"}</th>
      <th scope="col" class="fleet-mileage-total">${multiDay ? "總里程" : "里程"}</th>`;
    return `<table class="fleet-idle-table${multiDay ? " fleet-idle-table-week fleet-two-tier" : ""}" aria-label="怠速${multiDay ? "週報" : "日報"}">
      <colgroup span="1"></colgroup>
      ${multiDay ? matrix.dates.map(() => '<colgroup span="2"></colgroup>').join("") : ""}
      <colgroup span="3"></colgroup>
      <thead><tr><th scope="col" class="fleet-frozen-column" rowspan="${multiDay ? 2 : 1}">車牌／駕駛</th>
      ${dateGroups}${multiDay ? '<th scope="colgroup" colspan="3" class="fleet-group-summary">本段合計</th>' : totals}</tr>
      ${multiDay ? `<tr>${matrix.dates.map(() => '<th scope="col" class="fleet-day-drive">開車</th><th scope="col" class="fleet-day-idle">怠速</th>').join("")}${totals}</tr>` : ""}</thead>
      <tbody>${matrix.vehicles.map(row => `<tr>
        <th scope="row" class="fleet-frozen-column">${exportOnly ? escapeHtml(row.plate) : `<button class="fleet-plate-link" data-fleet-go="idle" data-plate="${escapeHtml(row.plate)}">${escapeHtml(row.plate)}</button>`}<small class="fleet-idle-driver-name">${escapeHtml(row.driver || "駕駛未記錄")}</small></th>
        ${multiDay ? matrix.dates.map(date => {
          const day = row.days.get(date);
          const edit = canEdit && day ? fleetIdleEditAttrs(row, date) : "";
          return `<td${edit} class="fleet-day-drive${day ? "" : " fleet-no-reading"}">${fleetDuration(day?.drive_mins)}</td>
            <td${edit} class="fleet-day-idle${day ? "" : " fleet-no-reading"}${day?.idle_mins > 60 ? " fleet-idle-alert" : ""}">${fleetDuration(day?.idle_mins)}</td>`;
        }).join("") : ""}
        <td${canEdit && !multiDay ? fleetIdleEditAttrs(row, matrix.start) : ""} class="fleet-drive-total">${fleetDuration(row.drive)}</td>
        <td${canEdit && !multiDay ? fleetIdleEditAttrs(row, matrix.start) : ""} class="fleet-idle-total${!multiDay && row.idle > 60 ? " fleet-idle-alert" : ""}">${fleetDuration(row.idle)}</td>
        <td${canEdit && !multiDay ? fleetIdleEditAttrs(row, matrix.start) : ""} class="fleet-mileage-total">${fleetKm(row.mileage)}</td>
      </tr>`).join("")}</tbody></table>`;
  }

  function fleetIdleEditAttrs(row, date, button = false) {
    return ` data-${button ? "fleet-idle-edit" : "fleet-idle-cell"}="${escapeHtml(row.vehicleId)}" data-fleet-idle-date="${date}"${button ? "" : ' tabindex="0" title="點兩下或按 Enter 編輯日報"'}`;
  }

  function openFleetIdleEditor(vehicleId, date) {
    if (!state.admin || !adminCan("fleetOperations") || document.querySelector("#fleetIdleEditForm")) return;
    const view = fleetOperationsState();
    const row = view.rows?.find(item => item.vehicle_id === vehicleId && item.record_date === date);
    const vehicle = state.data.vehicles.find(item => item.id === vehicleId);
    if (!row || !vehicle) return;
    const durationField = (key, label, value) => `<fieldset class="field fleet-idle-duration">
      <legend>${label}</legend>
      <label><input type="number" name="${key}_hours" min="0" max="24" step="1" value="${Math.floor(value / 60)}" required> 小時</label>
      <label><input type="number" name="${key}_minutes" min="0" max="59" step="1" value="${value % 60}" required> 分鐘</label>
    </fieldset>`;
    openFleetForm("編輯怠速日報", "fleetIdleEditForm", `
      <p class="field full fleet-muted">${escapeHtml(vehicle.plate_no)} · ${escapeHtml(date)}</p>
      ${durationField("drive", "開車時間", row.drive_mins)}
      ${durationField("idle", "怠速時間", row.idle_mins)}
      ${fleetNumericField("mileage", "里程（公里）", row.mileage, "any")}
    `, async fields => {
      const duration = key => Number(fields.get(key + "_hours")) * 60 + Number(fields.get(key + "_minutes"));
      const values = { drive_mins: duration("drive"), idle_mins: duration("idle"), mileage: Number(fields.get("mileage")) };
      if (values.drive_mins > 1440 || values.idle_mins > 1440) throw new Error("單日時間最多 24 小時 0 分鐘。");
      await apiRequest("edit_fleet_idle", { vehicle_id: vehicleId, record_date: date, values, before: row });
      await loadFleetOperations(view);
    });
  }

  function fleetNumericField(name, label, value, step, max) {
    return `<label class="field"><span>${label}</span><input type="number" name="${name}" min="0" step="${step}" ${max ? `max="${max}"` : ""} value="${escapeHtml(value)}" required></label>`;
  }

  function openFleetForm(title, id, content, save, submitLabel = "儲存") {
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `<section class="modal fleet-case-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-title"><h3>${escapeHtml(title)}</h3><button class="ghost-btn" data-close-modal aria-label="關閉">×</button></div>
      <form id="${id}" class="modal-form"><div class="modal-form-body fleet-edit-fields">${content}<p data-fleet-form-error class="field full fleet-overdue" role="alert" hidden></p></div>
      <div class="modal-actions"><button class="ghost-btn" type="button" data-close-modal>取消</button><button class="primary-btn" type="submit">${submitLabel}</button></div></form></section>`;
    const form = modal.querySelector("form");
    form.addEventListener("submit", async event => {
      event.preventDefault();
      event.stopPropagation();
      const button = form.querySelector('[type="submit"]');
      if (button.disabled) return;
      const errorBox = form.querySelector("[data-fleet-form-error]");
      errorBox.hidden = true;
      button.disabled = true;
      button.textContent = "處理中…";
      try {
        if (await save(new FormData(form), form) !== false) modal.remove();
      } catch (error) {
        errorBox.textContent = error.message;
        errorBox.hidden = false;
      } finally {
        button.disabled = false;
        button.textContent = button.dataset.submitLabel || submitLabel;
      }
    });
    document.body.appendChild(modal);
    (form.querySelector("input:not([type=hidden]), select, textarea") || modal.querySelector("[data-close-modal]")).focus();
    return form;
  }

  document.addEventListener("dblclick", event => {
    const cell = event.target.closest("[data-fleet-idle-cell]");
    if (cell) openFleetIdleEditor(cell.dataset.fleetIdleCell, cell.dataset.fleetIdleDate);
  });
  document.addEventListener("keydown", event => {
    const cell = event.target.closest?.("[data-fleet-idle-cell]");
    if (cell && event.key === "Enter") {
      event.preventDefault();
      openFleetIdleEditor(cell.dataset.fleetIdleCell, cell.dataset.fleetIdleDate);
    }
  });

  function fleetIdleCards(matrix) {
    return '<div class="fleet-idle-cards">' + matrix.vehicles.map(row =>
      '<article class="fleet-idle-card"><button class="fleet-plate-link" data-fleet-go="idle" data-plate="' + escapeHtml(row.plate) + '">' + escapeHtml(row.plate) + '</button>' +
      ('<small class="fleet-muted">' + (row.driver ? '駕駛 · ' + escapeHtml(row.driver) : "駕駛未記錄") + '</small>') +
      (state.admin && matrix.start === matrix.end ? `<button class="ghost-btn" type="button"${fleetIdleEditAttrs(row, matrix.start, true)}>編輯日報</button>` : "") +
      '<dl><div><dt>總開車</dt><dd>' + fleetDuration(row.drive) + '</dd></div><div><dt>總怠速</dt><dd class="' +
      (matrix.start === matrix.end && row.idle > 60 ? "fleet-idle-alert" : "") + '">' + fleetDuration(row.idle) +
      '</dd></div><div><dt>總里程</dt><dd>' + fleetKm(row.mileage) + '</dd></div></dl>' +
      (matrix.start !== matrix.end ? '<details><summary>逐日明細（' + row.days.size + ' 天有紀錄）</summary><div class="fleet-idle-card-days">' +
        '<span>日期</span><span>開車</span><span>怠速</span>' + matrix.dates.map(date => {
          const day = row.days.get(date);
          return (state.admin && day ? `<button class="fleet-plate-link" type="button"${fleetIdleEditAttrs(row, date, true)}>${date.slice(5).replace("-", "/")}</button>` :
            '<time datetime="' + date + '">' + date.slice(5).replace("-", "/") + '</time>') + '<span>' +
            fleetDuration(day?.drive_mins) + '</span><span class="' + (day?.idle_mins > 60 ? "fleet-idle-alert" : "") +
            '">' + fleetDuration(day?.idle_mins) + '</span>';
        }).join("") + '</div></details>' : "") + '</article>').join("") + '</div>';
  }

  function fleetScheduleIsClosed(event) {
    return /已完成|已取消|已結案/.test(event.status || "") ||
      /^(?:completed?|cancelled|canceled|closed)$/i.test(String(event.status || "").trim());
  }

  function fleetCompletedServiceDates(baselines = []) {
    const dates = new Map();
    for (const record of [...(state.data.vehicle_service_records || []), ...baselines]) {
      if (!record.vehicle_id || !record.service_date || record.service_date > today()) continue;
      for (const [kind, types] of [["maintenance", /定期保養/], ["tires", /輪胎|調胎/], ["repair", /維修|事故修復/]]) {
        if (!types.test(record.record_type || "")) continue;
        const key = record.vehicle_id + "/" + kind;
        if (!dates.has(key) || dates.get(key) < record.service_date) dates.set(key, record.service_date);
      }
    }
    return dates;
  }

  function fleetCalendarOverdue(event, completedDates) {
    if (!fleetServiceTypes.has(event.event_type) || !event.event_date || event.event_date >= today() || fleetScheduleIsClosed(event)) return false;
    const vehicleId = event.vehicle_id || fleetScopedVehicle(event.plate_no || "")?.id;
    return !vehicleId || (completedDates.get(vehicleId + "/" + event.event_type) || "") < event.event_date;
  }

  function fleetProjections(rows, telemetry = [], baselines = []) {
    const asOf = today();
    const serviceHistory = new Map();
    const completedDates = fleetCompletedServiceDates(baselines);
    const projectionHistory = [...baselines, ...(state.data.vehicle_service_records || []), ...(state.data.calendar_events || []).filter(event => event.completed_at && !event.service_record_id).map(event => ({vehicle_id:event.vehicle_id,service_schedule_id:event.id,service_date:serviceCompletionDate(event.completed_at),odometer:event.completed_odometer,record_type:event.event_type === "tires" ? "輪胎" : event.event_type === "repair" ? "維修" : "定期保養",completion_only:true}))];
    for (const record of projectionHistory) {
      if (!record.service_date || record.service_date > asOf) continue;
      if (!serviceHistory.has(record.vehicle_id)) serviceHistory.set(record.vehicle_id, []);
      serviceHistory.get(record.vehicle_id).push(record);
    }
    const vehicleByPlate = new Map((state.data.vehicles || []).map(vehicle => [window.HeycarFleetReports.plateKey(vehicle.plate_no), vehicle.id]));
    const events = new Map();
    for (const event of calendarItems(true)) {
      if (!event.event_date || fleetScheduleIsClosed(event)) continue;
      const id = event.vehicle_id || vehicleByPlate.get(window.HeycarFleetReports.plateKey(event.plate_no));
      const key = id + "/" + event.event_type;
      if (completedDates.get(key) >= event.event_date) continue;
      const prev = events.get(key);
      if (!prev || (prev.event_date >= asOf && event.event_date < prev.event_date) ||
          (prev.event_date < asOf && event.event_date > prev.event_date)) events.set(key, event);
    }
    const observed = new Map();
    for (const row of telemetry || []) {
      if (!observed.has(row.vehicle_id)) observed.set(row.vehicle_id, { days: 0, km: 0, idle: 0 });
      const totals = observed.get(row.vehicle_id);
      totals.days++;
      totals.km += Number(row.mileage || 0);
      totals.idle += Number(row.idle_mins || 0);
    }
    return rows.map(row => {
      const history = [...(serviceHistory.get(row.vehicle_id) || [])]
        .sort((a, b) => b.service_date.localeCompare(a.service_date) || Number(b.odometer || 0) - Number(a.odometer || 0));
      const readings = history.filter(item => item.odometer !== null && item.odometer !== undefined && Number.isFinite(Number(item.odometer)) && Number(item.odometer) >= 0)
        .map(item => ({ date: item.service_date, km: Number(item.odometer) }));
      const fuel = row.last_fill_date && row.last_fill_mileage > 0 ? { date: row.last_fill_date, km: Number(row.last_fill_mileage) } : null;
      const trusted = window.HeycarFleetReports.trustedOdometerReadings(fuel ? [...readings, fuel] : readings);
      const isTrusted = (date, km) => trusted.has(Date.parse(date) + "/" + Number(km));
      const fuelIssue = fuel && (!isTrusted(fuel.date, fuel.km)||fuel.date>asOf);
      const staleFuel = fuel && fuel.date < fleetShiftDate(asOf, -30);
      const odometer = readings.find(item => isTrusted(item.date, item.km));
      const newerOdometer = !fuelIssue && !staleFuel && odometer && fuel && odometer.date >= fuel.date && odometer.km >= fuel.km;
      const estimateStats = newerOdometer ? { ...row, last_fill_date: odometer.date, last_fill_mileage: odometer.km } : row;
      return { ...row, fuelIssue, staleFuel, observed: observed.get(row.vehicle_id),
        services: [["maintenance", /定期保養/, 10000], ["tires", /輪胎|調胎/, 20000]].map(([kind, types, interval]) => {
          const last = history.find(record => types.test(record.record_type || ""));
          const suspect = last && ((last.odometer != null && !isTrusted(last.service_date, last.odometer)) ||
            (last.odometer != null && last.next_service_odometer != null && Number(last.next_service_odometer) <= Number(last.odometer)));
          const issues=[];const pointLabel=p=>(p.source||'里程紀錄')+' '+p.date+' '+fleetKm(p.km);
          const allPoints=[...readings.map(p=>({...p,source:'保養／調胎'})),...(fuel?[{...fuel,source:'加油'}]:[])];
          for(const point of [suspect&&last?.odometer!=null?{date:last.service_date,km:Number(last.odometer),source:calendarTypeName(kind)}:null,fuelIssue&&!isTrusted(fuel.date,fuel.km)?{...fuel,source:'加油'}:null].filter(Boolean)){
            const reference=allPoints.filter(p=>isTrusted(p.date,p.km)&&(p.date!==point.date||p.km!==point.km)).sort((a,b)=>Math.abs(Date.parse(a.date)-Date.parse(point.date))-Math.abs(Date.parse(b.date)-Date.parse(point.date)))[0];
            if(reference){const early=point.date<reference.date?point:reference,late=early===point?reference:point,delta=late.km-early.km;issues.push(pointLabel(point)+'；對照 '+pointLabel(reference)+'，'+(delta<0?'較晚紀錄反而少 '+fleetKm(-delta):'增加 '+fleetKm(delta)+'，超出合理日行里程範圍')+'，請核對原始紀錄。');}else issues.push(pointLabel(point)+' 無法與其他紀錄形成一致里程，請核對。');
          }
          if(last?.next_service_odometer!=null&&Number(last.next_service_odometer)<=Number(last.odometer))issues.push('下次 '+fleetKm(last.next_service_odometer)+' 不應小於或等於上次 '+fleetKm(last.odometer));
          if(fuel?.date>asOf)issues.push('加油日期 '+fuel.date+' 晚於今天 '+asOf+'，請核對日期。');
          if(staleFuel)issues.push('最近加油日期 '+row.last_fill_date+'，超過30天未更新。');
          const target=last?.odometer!=null?(Number(last.next_service_odometer)>0?Number(last.next_service_odometer):Number(last.odometer)+interval):null;
          const known=Number(estimateStats.last_fill_mileage),remaining=target==null?null:target-known;
          const observedForecast=target!=null&&known>0&&Number.isFinite(known)&&estimateStats.last_fill_date&&estimateStats.last_fill_date<=asOf?{target,estimate:known,remaining,date:'',observedOnly:true,observedDate:estimateStats.last_fill_date,status:remaining<=0?'已達建議里程':remaining<=500?'即將到期':'未到期'}:null;
          return { kind, last, issues:[...new Set(issues)], suspect: Boolean(suspect || fuelIssue), baselineSuspect: Boolean(suspect),
            scheduled: events.get(row.vehicle_id + "/" + kind),
            forecast: suspect || fuelIssue || staleFuel ? null :
              (window.HeycarFleetReports.projectService(estimateStats, last?.odometer, last?.next_service_odometer, interval, asOf)||observedForecast) };
        })
      };
    });
  }

  function fleetServiceScheduleExpired(service) {
    return Boolean(service.scheduled?.event_date && service.scheduled.event_date < today());
  }

  function fleetServiceScheduleNote(service) {
    if (fleetServiceScheduleExpired(service)) return '<small class="fleet-overdue">排程已過期，請改排</small>';
    const { scheduled, forecast } = service;
    if (scheduled) return `<small>排程 ${escapeHtml(scheduled.event_date)}${scheduled.vendor ? " · " + escapeHtml(scheduled.vendor) : ""}</small>`;
    return `<small>系統建議 ${escapeHtml(forecast?.date || "—")}</small>`;
  }

  function fleetServiceExplanation(service){
    const serviceLabel=calendarTypeName(service.kind||"maintenance");
    const decision=fleetServiceScheduleExpired(service)?'排程逾期，請改排':service.scheduled?'已安排 '+service.scheduled.event_date:service.suspect?'資料待核對，暫時無法判斷':service.forecast?.status==='已達建議里程'?'已達'+serviceLabel+'里程，需安排':service.forecast?.status==='即將到期'?'接近'+serviceLabel+'里程，請預先安排':service.forecast?.status==='未到期'?'尚未到'+serviceLabel+'里程':service.last?.completion_only?'前次已完成，待補工單':!service.last?'缺上次登記，無法判斷':'缺近期加油資料，無法預測';
    return '<div class="fleet-service-explanation"><b>'+escapeHtml(decision)+'</b>'+(service.forecast?.observedOnly?'<small>依 '+escapeHtml(service.forecast.observedDate)+' 實測里程判斷；尚無平均日里程，不推估日期。</small>':'')+(service.last?.completion_only?'<small>前次保養已完成，尚待補工單。</small>':'')+(service.issues||[]).map(reason=>'<small>'+escapeHtml(reason)+'</small>').join('')+'</div>';
  }
  function fleetRequiresSchedule(service){return fleetServiceScheduleExpired(service)||(!service.scheduled&&!service.suspect&&['已達建議里程','即將到期'].includes(service.forecast?.status));}
  function fleetRequiresReview(service){return service.suspect||(!service.last?.completion_only&&(!service.last||!service.forecast&&!service.scheduled));}
  function fleetServiceStatus(service) {
    if (service.last?.completion_only&&!fleetRequiresSchedule(service)&&!service.suspect) return ["已完成・待工單", "green"];
    if (fleetServiceScheduleExpired(service)) return ["逾期未完成", "rose"];
    if (service.suspect) return ["資料待核對", "amber"];
    if (service.scheduled) return ["已排程", "slate"];
    const status = service.forecast?.status;
    if (status === "已達建議里程") return ["已達里程", "rose"];
    if (status === "即將到期") return ["即將到期", "amber"];
    if (status === "未到期") return ["正常", "green"];
    return [service.last?.odometer == null ? "待登記里程" : "待補加油資料", "blue"];
  }

  function fleetNeedsAttention(service) {
    return fleetRequiresSchedule(service)||fleetRequiresReview(service);
  }

  function fleetServiceActions(row, service) {
    const { kind, scheduled, forecast } = service;
    const label = calendarTypeName(kind);
    const attrs = `data-vehicle="${escapeHtml(row.vehicle_id)}" data-kind="${kind}"`;
    return `<div class="fleet-service-actions">
      ${adminCan("calendar") ? (scheduled
        ? `<button class="ghost-btn" data-modal="calendarEvent" data-id="${escapeHtml(scheduled.id)}">${fleetServiceScheduleExpired(service) ? "改排" : "查看排程"}</button>`
        : `<button class="ghost-btn" data-fleet-schedule="${escapeHtml(row.vehicle_id)}" data-kind="${kind}" data-date="${forecast?.date || today()}">安排${label}</button>`) : ""}
      ${adminCan("serviceRecords") ? service.baselineSuspect && service.last?.id
        ? `<button class="fleet-register-btn" data-modal="serviceRecord" data-id="${escapeHtml(service.last.id)}">核對里程</button>`
        : service.last?.completion_only ? `<button class="fleet-register-btn" data-workorder-schedule="${escapeHtml(service.last.service_schedule_id)}">登打工單</button>` : "" : ""}
    </div>`;
  }

  function fleetServiceDistance(service) {
    const remaining = service.forecast?.remaining;
    if (remaining == null) return "—";
    return (remaining < 0 ? "超過 " : "剩 ") + fleetKm(Math.abs(remaining));
  }

  function fleetServiceBaseline(service) {
    return service.last ? escapeHtml(service.last.service_date) + " · " + fleetKm(service.last.odometer) : "尚未登記";
  }

  function fleetServiceBadge(service) {
    const [label, tone] = fleetServiceStatus(service);
    return `<span class="fleet-status" data-tone="${tone}">${label}</span>
      `;
  }

  function fleetFuelRow(row) {
    const estimate = row.services.find(service => service.forecast)?.forecast.estimate;
    return `<article class="fleet-forecast-card">
      <header><div><button class="fleet-plate-link" data-fleet-go="fuel" data-plate="${escapeHtml(row.plate)}">${escapeHtml(row.plate)}</button>
        <small>${escapeHtml([row.driver, row.model].filter(Boolean).join(" · ") || "車輛管理資料")}</small></div>
        <div class="fleet-average"><small>平均日里程</small><strong>${fleetKm(row.avg_daily_km)}</strong></div></header>
      <div class="fleet-forecast-services">${row.services.map(service => {
        const { kind, last, forecast } = service;
        const interval = forecast?.target - Number(last?.odometer);
        const progress = interval > 0 && forecast?.remaining != null ? Math.round(100 * (1 - forecast.remaining / interval)) : null;
        return `<section data-kind="${kind}">
          <div class="fleet-forecast-kind"><strong>${calendarTypeName(kind)}</strong>${fleetServiceBadge(service)}</div>${fleetServiceExplanation(service)}
          ${progress == null ? "" : `<progress max="100" value="${Math.min(100, Math.max(0, progress))}" aria-label="${calendarTypeName(kind)}里程進度"></progress>`}
          <div class="fleet-distance"><span>下次 <strong>${fleetKm(forecast?.target)}</strong></span>
          <strong class="${forecast?.remaining < 0 ? "fleet-overdue" : ""}">${fleetServiceDistance(service)}</strong></div>
          <small>上次 ${fleetServiceBaseline(service)}</small>
          ${fleetServiceScheduleNote(service)}
          ${fleetServiceActions(row, service)}
        </section>`;
      }).join("")}</div>
      <footer>
        <span>加油 ${fleetKm(row.last_fill_mileage)}${row.last_fill_date ? " · " + escapeHtml(row.last_fill_date) : ""}${row.fuelIssue ? " · 加油里程待核對，暫停預測" : row.staleFuel ? " · 加油資料超過 30 天，暫停預測" : ""}</span>
        ${estimate == null ? "" : `<span>估計目前 ${fleetKm(estimate)}</span>`}
        ${row.observed ? `<span>近 7 日實際 ${fleetKm(row.observed.km)} · ${row.observed.days} 天有日報</span>` : ""}
        <button data-fleet-go="idle" data-recent data-plate="${escapeHtml(row.plate)}">看近七日怠速 →</button>
      </footer></article>`;
  }

  function fleetStatusButton(row){
    const attention=row.services.some(fleetNeedsAttention),due=row.services.some(fleetRequiresSchedule),tone=due?'rose':attention?'amber':'green';
    return '<button type="button" class="fleet-status-trigger" data-tone="'+tone+'" data-fleet-status="'+escapeHtml(row.vehicle_id)+'" aria-label="查看 '+escapeHtml(row.plate)+' 保養與調胎狀態" title="查看保養／調胎狀態">'+(attention?'!':'✓')+'</button>';
  }
  function openFleetStatus(vehicleId){
    const view=fleetOperationsState(),row=fleetProjections(fleetReportRows(view),view.telemetry,view.serviceBaselines).find(r=>r.vehicle_id===vehicleId);
    if(!row)return;
    const dialog=document.createElement('dialog');dialog.className='fleet-status-dialog';
    dialog.innerHTML='<header><h3>'+escapeHtml(row.plate)+' · 保養狀態</h3><button type="button" class="ghost-btn" data-status-close aria-label="關閉">×</button></header>'+row.services.map(service=>'<section><div><strong>'+escapeHtml(calendarTypeName(service.kind))+'</strong>'+fleetServiceBadge(service)+'</div>'+fleetServiceExplanation(service)+'</section>').join('');
    document.body.append(dialog);dialog.showModal();dialog.querySelector('[data-status-close]').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
  }
  function fleetForecastTable(rows){
    const number=value=>value==null?'—':Number(value).toLocaleString('zh-TW',{maximumFractionDigits:1});
    const service=(row,kind)=>row.services.find(s=>s.kind===kind)||{kind};
    const dateCell=s=>{const date=s.scheduled?.event_date||s.forecast?.date;return `<span class="forecast-date ${fleetServiceScheduleExpired(s)?'is-overdue':''}">${escapeHtml(date||'尚未登記')}${s.scheduled?' ▣':''}</span>`;};
    const remaining=s=>`<strong class="${s.forecast?.remaining<0?'is-overdue':''}">${number(s.forecast?.remaining)}</strong>`;
    const recordActions=s=>!adminCan('serviceRecords')?'':s.baselineSuspect&&s.last?.id?'<button class="ghost-btn" data-modal="serviceRecord" data-id="'+escapeHtml(s.last.id)+'">核對里程</button>':s.last?.completion_only?'<button class="ghost-btn" data-workorder-schedule="'+escapeHtml(s.last.service_schedule_id)+'">登打工單</button>':'';
    return `<div class="fleet-table-scroll fleet-forecast-scroll" tabindex="0" role="region" aria-label="保養總覽完整表格"><table class="fleet-data-table fleet-forecast-table forecast-ledger"><thead><tr>${['狀態','車牌','司機','平均日里程','平均週里程','平均月里程','最近加油里程','最近保養里程','上次保養','下次保養','保養剩餘里程','預計保養時間','上次調胎','下次調胎','調胎剩餘里程','預計調胎時間','操作'].map((label,i)=>`<th scope="col" ${i>=7&&i<=11?'data-kind="maintenance"':i>=12&&i<=15?'data-kind="tires"':''}>${label}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>{const m=service(row,'maintenance'),t=service(row,'tires');return `<tr><td class="forecast-status">${fleetStatusButton(row)}</td><th scope="row"><button class="fleet-plate-link" data-fleet-go="fuel" data-plate="${escapeHtml(row.plate)}">${escapeHtml(row.plate)}</button></th><td class="forecast-driver">${escapeHtml(row.driver||'—')}</td><td class="km-daily">${number(row.avg_daily_km)}</td><td class="km-weekly">${number(row.avg_daily_km==null?null:row.avg_daily_km*7)}</td><td class="km-monthly">${number(row.avg_daily_km==null?null:row.avg_daily_km*30)}</td><td><strong>${number(row.last_fill_mileage)}</strong><small>${escapeHtml(row.last_fill_date||'尚無紀錄')}</small></td><td data-kind="maintenance"><strong>${number(m.last?.odometer)}</strong></td><td data-kind="maintenance">${escapeHtml(m.last?.service_date||'—')}</td><td data-kind="maintenance"><strong>${number(m.forecast?.target)}</strong></td><td data-kind="maintenance">${remaining(m)}</td><td data-kind="maintenance">${dateCell(m)}</td><td data-kind="tires"><strong>${number(t.last?.odometer)}</strong><small>${escapeHtml(t.last?.service_date||'—')}</small></td><td data-kind="tires"><strong>${number(t.forecast?.target)}</strong></td><td data-kind="tires">${remaining(t)}</td><td data-kind="tires">${dateCell(t)}</td><td class="forecast-table-actions"><div class="forecast-action-grid">${[m,t].map(s=>`<div>${adminCan("calendar")?`<button class="ghost-btn" ${s.scheduled?`data-modal="calendarEvent" data-id="${escapeHtml(s.scheduled.id)}"`:`data-fleet-schedule="${escapeHtml(row.vehicle_id)}" data-kind="${s.kind}"`}>${s.kind==='maintenance'?'保養排程':'調胎排程'}</button>`:""}${recordActions(s)}</div>`).join('')}</div></td></tr>`;}).join('')}</tbody></table></div>`;
  }

  function fleetForecastMetrics(rows) {
    const services = rows.flatMap(row => row.services);
    const count = (kind, tone) => services.filter(service => service.kind === kind && fleetServiceStatus(service)[1] === tone).length;
    const booked = services.filter(service => service.scheduled && service.scheduled.event_date >= today()).length;
    return fleetKpis([
      ["追蹤車輛", rows.length + " 輛", "slate", "car"],
      ["保養 · 已達／待登記", count("maintenance", "rose") + " 輛", "rose", "clock"],
      ["調胎 · 已達／待登記", count("tires", "rose") + " 輛", "amber", "clock"],
      ["即將到期", services.filter(service => fleetServiceStatus(service)[1] === "amber").length + " 項", "amber", "route"],
      ["已排程", booked + " 項", "blue", "document"],
      ["待補資料", services.filter(service => fleetServiceStatus(service)[1] === "blue").length + " 項", "violet", "idle"]
    ]);
  }

  function fleetCalendarMatches(item, view) {
    const vehicle = item.vehicle_id ? state.data.vehicles.find(row => row.id === item.vehicle_id)
      : item.plate_no ? fleetScopedVehicle(item.plate_no) : null;
    if (vehicle?.show_maintenance_report === false) return false;
    const key = window.HeycarFleetReports.plateKey(view.search);
    return (view.calendarKind === "all" || view.calendarKind === (item.event_type || "other")) &&
      (!view.calendarVendor || item.vendor === view.calendarVendor ||
        (item.vendor_partner_id && state.data.insurance_partners.some(shop => shop.id === item.vendor_partner_id && shop.name === view.calendarVendor))) &&
      (!view.search || (key && window.HeycarFleetReports.plateKey(item.plate_no).includes(key)));
  }

  function fleetCalendarSuggestions(view, projections = fleetProjections(fleetReportRows(view), view.telemetry, view.serviceBaselines)) {
    const suggestions = new Map();
    if (!adminCan("fleetOperations") || !view.showSuggestions || view.calendarVendor) return suggestions;
    for (const row of projections) {
      for (const service of row.services) {
        const date = service.forecast?.date;
        if (service.scheduled || !date || date.slice(0, 7) !== state.calendarMonth.slice(0, 7) ||
            (view.calendarKind !== "all" && view.calendarKind !== service.kind)) continue;
        if (!suggestions.has(date)) suggestions.set(date, []);
        suggestions.get(date).push({ plate: row.plate, id: row.vehicle_id, kind: service.kind });
      }
    }
    return suggestions;
  }

  function fleetCalendarControls(view, projections) {
    const vendors = repairShopNames();
    if (view.calendarVendor && !vendors.includes(view.calendarVendor)) vendors.push(view.calendarVendor);
    const due = !adminCan("fleetOperations") || view.calendarVendor ? [] : projections.flatMap(row => row.services
      .filter(service => !service.scheduled && service.forecast?.remaining != null && fleetNeedsAttention(service) &&
        (view.calendarKind === "all" || view.calendarKind === service.kind))
      .map(service => ({ row, service }))).sort((a, b) => a.service.forecast.remaining - b.service.forecast.remaining);
    return `<section class="fleet-surface fleet-calendar-controls">
      <div class="fleet-list-toolbar"><form id="fleetOpsSearch" class="fleet-ops-search">
        <input type="search" name="q" aria-label="搜尋月曆車牌" placeholder="搜尋車牌" value="${escapeHtml(view.search)}">
        <button class="ghost-btn" type="submit">搜尋</button></form>
        <div class="fleet-case-tabs" aria-label="月曆顯示方式">${[["month", "月曆"], ["list", "清單"]].map(([key, label]) =>
          `<button class="ghost-btn" data-fleet-calendar-layout="${key}" aria-pressed="${view.calendarLayout === key}">${label}</button>`).join("")}
          <button class="ghost-btn" data-fleet-calendar-today>今天</button>
        </div></div>
      <div class="fleet-calendar-filters">
        <div class="fleet-case-tabs" aria-label="排程類型">${[["all", "全部"], ["maintenance", "保養"], ["tires", "調胎"], ["repair", "維修"], ["other", "其他"]].map(([key, label]) =>
          `<button class="ghost-btn" data-fleet-calendar-kind="${key}" aria-pressed="${view.calendarKind === key}">${label}</button>`).join("")}</div>
        <select data-fleet-calendar-vendor aria-label="保養廠"><option value="">全部保養廠</option>${vendors.map(vendor =>
          `<option value="${escapeHtml(vendor)}" ${view.calendarVendor === vendor ? "selected" : ""}>${escapeHtml(vendor)}</option>`).join("")}</select>
        ${adminCan("fleetOperations") ? `<label class="fleet-check"><input type="checkbox" data-fleet-show-suggestions ${view.showSuggestions ? "checked" : ""}>顯示系統建議</label>` : ""}
      </div>
    </section>
    ${due.length ? `<section class="fleet-surface fleet-calendar-queue">
      <h3>待安排 <small>${due.length} 項</small></h3>
      <div>${due.map(({row, service}) => `<button data-fleet-schedule="${escapeHtml(row.vehicle_id)}" data-kind="${service.kind}" data-date="${service.forecast.date || today()}" data-tone="${fleetServiceStatus(service)[1]}">
        <strong>${escapeHtml(row.plate)} <small>${escapeHtml(row.model)}</small></strong><span>${calendarTypeName(service.kind)} · ${fleetServiceDistance(service)}</span></button>`).join("")}</div>
    </section>` : ""}`;
  }

  function renderFleetImport(view, preview) {
    const idle = view.section === "importIdle";
    const [kind, title, note, label] = idle
      ? ["idle", "每日多工彙總表", "可一次匯入多天的開車、停不熄火和里程報表。", "匯入怠速 Excel"]
      : ["fuel", "加油站交易明細", "以車牌彙整加油里程，供保養及調胎預測。", "匯入加油 Excel"];
    return `<section class="fleet-surface fleet-import-card">
      <h3>${title}</h3><p>${note}</p>
      <label class="fleet-dropzone">${iconSvg("M7 17H6a4 4 0 1 1 1-8 5 5 0 0 1 10 1h1a3.5 3.5 0 1 1 0 7h-1M12 20V11m-3 3 3-3 3 3")}
        <strong>${label}</strong><small>可選多份 .xls 或 .xlsx</small>
        <input type="file" aria-label="${label}" data-fleet-import="${kind}" accept=".xls,.xlsx" multiple ${view.draft?.saving ? "disabled" : ""}>
      </label>
    </section>
    ${preview}
    ${idle ? `<section class="fleet-surface fleet-import-dates"><h3>近 31 天已匯入的怠速日期</h3>
      ${view.error ? `<p role="alert">${escapeHtml(view.error)} <button class="ghost-btn" data-fleet-ops-refresh>重試</button></p>` : view.loading ? '<p role="status">正在載入…</p>' : view.importedDates.length
        ? `<div>${view.importedDates.map(date => `<button data-fleet-go="idle" data-date="${date}">${date}</button>`).join("")}</div>`
        : "<p>這段期間沒有怠速日報。</p>"}
    </section>` : ""}`;
  }

  function renderFleetReportSettings(view, navigation) {
    const query = normalizedText(view.settingsSearch || "");
    const vehicles = state.data.vehicles.filter(vehicle=>!view.settingsDealer||vehicle.dealer_partner_id===view.settingsDealer).map(vehicle => ({ vehicle, driver: vehicleAssignedDriverLabel(vehicle) }))
      .filter(({ vehicle, driver }) => !query || normalizedText([vehicle.plate_no, vehicle.model, driver].join(" ")).includes(query))
      .sort((a, b) => String(a.vehicle.plate_no).localeCompare(String(b.vehicle.plate_no)));
    const page = fleetListPage(vehicles, view.settingsPage, 25, "data-fleet-settings-page");
    const toggle = (vehicle, key, label) => `<label class="fleet-report-toggle"><input type="checkbox" data-report-visibility="${key}"
      data-report-vehicle="${escapeHtml(vehicle.id)}" aria-label="${escapeHtml(vehicle.plate_no + " " + label)}"
      ${vehicle[key] !== false ? "checked" : ""}><span>${label}</span></label>`;
    return `<section class="fleet-case-page fleet-workspace">${navigation}
      <section class="fleet-surface fleet-report-settings">
        <form id="fleetReportSettingsSearch" class="fleet-list-toolbar"><label>車商<select name="dealer"><option value="">全部車商</option>${(state.data.insurance_partners||[]).filter(row=>row.partner_type==="dealer").map(row=>`<option value="${row.id}" ${view.settingsDealer===row.id?"selected":""}>${escapeHtml(row.name)}</option>`).join("")}</select></label><label>搜尋車輛或使用人
          <input type="search" name="q" value="${escapeHtml(view.settingsSearch || "")}"></label><button class="ghost-btn">查詢</button></form>
        <p class="fleet-muted">使用人取自車輛管理。勾選後會立即更新報表顯示設定。</p>
        <div class="fleet-report-settings-list">${page.rows.map(({ vehicle, driver }) => `<article>
          <div><strong>${escapeHtml(vehicle.plate_no || "—")}</strong><small>使用人 ${escapeHtml(driver || "未登記")}</small></div>
          ${toggle(vehicle, "show_maintenance_report", "顯示保養")}${toggle(vehicle, "show_idle_report", "顯示怠速")}
        </article>`).join("") || '<p class="empty">沒有符合的車輛</p>'}</div>${page.controls}
      </section>
    </section>`;
  }

  function serviceExceptionOptions() {
    return {
      api: apiRequest,
      identity: state.apiSession,
      canReview: adminCan("maintenanceNotifications") && adminCan("maintenanceExceptionReview"),
      onReview(result) {
        for (const [table, row] of [["maintenance_notifications",result.notification],["calendar_events",result.event]]) {
          if (row?.id) Object.assign(state.data[table]?.find(item=>item.id===row.id)||{},row);
        }
        window.HeycarDriverReporting?.invalidate();
        render();
      },
    };
  }

  function renderFleetOperations() {
    const view = fleetOperationsState();
    const navigation = fleetWorkspaceNav(view.section);
    if (["maintenanceSettings", "idleSettings"].includes(view.section)) return renderFleetReportSettings(view, navigation);
    if (view.section === "notifications") {
      return `<section class="fleet-case-page fleet-workspace">${navigation}${renderFleetNotifications(view)}</section>`;
    }
    if (!view.rows && !view.loading && !view.error) void loadFleetOperations(view);
    const context = fleetVehicleContext(view.search, view.section);
    if (view.section === "calendar") {
      const projections = fleetProjections(fleetReportRows(view), view.telemetry, view.serviceBaselines);
      const suggestions = fleetCalendarSuggestions(view, projections);
      return `<section class="fleet-case-page fleet-workspace" data-calendar-layout="${view.calendarLayout}">${navigation}${context}
        ${fleetCalendarControls(view, projections)}
        ${view.loading ? '<p role="status">正在讀取保養預測…</p>' :
          view.error ? '<p role="alert">保養預測載入失敗：' + escapeHtml(view.error) + ' <button class="ghost-btn" data-fleet-ops-refresh>重試</button></p>' : ""}
        ${renderCalendar(true, suggestions)}</section>`;
    }
    const importing = view.section === "importIdle" || view.section === "importFuel";
    const allRows = importing ? [] : fleetReportRows(view);
    const projections = view.section === "fuel" ? fleetProjections(allRows, view.telemetry, view.serviceBaselines).sort((a, b) =>
      Number(b.services.some(fleetNeedsAttention)) - Number(a.services.some(fleetNeedsAttention)) || a.plate.localeCompare(b.plate)) : [];
    const rows = view.section === "fuel" ? (view.attention ? projections.filter(row => row.services.some(fleetRequiresSchedule)) : view.reviewOnly ? projections.filter(row=>row.services.some(fleetRequiresReview)) : projections)
      : view.section === "policy" && view.policyFilter && view.policyFilter !== "all"
        ? allRows.filter(row => row.policies.some(item => fleetPolicyExpiryMatches(item, view.policyFilter))) : allRows;
    const idle = view.section === "idle";
    const policy = view.section === "policy";
    const migrationReviews = state.admin && view.section === "fuel" && view.migrationReviews?.length
      ? `<details class="fleet-surface" style="margin:12px 0;padding:14px"><summary>移轉資料待核對 · ${view.migrationReviews.length} 筆（保留正式履歷，未覆蓋）</summary><div class="table-wrap"><table><thead><tr><th>車牌</th><th>日期</th><th>舊系統里程</th><th>正式紀錄里程</th><th>差異說明</th><th>核對</th></tr></thead><tbody>${view.migrationReviews.map(row => `<tr><td>${escapeHtml(row.plate_no)}</td><td>${escapeHtml(row.source_data.service_date)}</td><td>${fleetKm(row.source_data.mileage)}</td><td>${fleetKm(row.existing_data.odometer)}</td><td>${escapeHtml(row.reason)}</td><td><button class="ghost-btn" data-fleet-migration-review="${escapeHtml(row.id)}">標示已核對</button></td></tr>`).join("")}</tbody></table></div></details>` : "";
    const { rows: visible, controls: pager } = policy
      ? fleetListPage(rows, view.page, 12, "data-fleet-ops-page")
      : { rows, controls: "" };
    const matrix = idle ? fleetIdleMatrix(view, rows) : null;
    const importer = state.admin && (idle || view.section === "fuel")
      ? '<label class="ghost-btn fleet-ops-upload">匯入' + (idle ? "怠速" : "加油") + ' Excel<input type="file" data-fleet-import="' + (idle ? "idle" : "fuel") + '" accept=".xlsx,.xls" multiple></label>' : "";
    const draft = view.draft;
    const idleDraft = draft?.kind === "idle";
    const preview = draft ? '<section class="fleet-ops-preview"><h3>' + (idleDraft ? "怠速報表" : "加油紀錄") + ' · 匯入預覽</h3><p>可匯入 ' + draft.rows.length +
      ' 筆 · 無效 ' + draft.invalid + ' 筆 · 無法對應車牌 ' + draft.unmatched + ' 筆 · 檔案重複 ' + draft.duplicates +
      ' 筆</p>' + (draft.conflicts ? '<p role="alert">同車同日有 ' + draft.conflicts + ' 筆數值衝突，請修正報表再匯入。</p>' : "") +
      (idleDraft ? '<p>已存在的同車同日紀錄會以這次確認的數值更新。</p>' : "") +
      '<ul>' + draft.rows.slice(0, 8).map(row => '<li>' + escapeHtml(row.plate) + ' · ' +
        escapeHtml(row.record_date || row.last_fill_date) + ' · ' +
        (idleDraft ? "怠速 " + fleetDuration(row.idle_mins) : "里程 " + Number(row.last_fill_mileage).toLocaleString() + " km") + '</li>').join("") + '</ul>' +
      (idleDraft ? '<label><input type="checkbox" data-fleet-share-idle> 已核對當時歸屬，依現有車商開放本批報表</label>' : "") +
      '<div class="actions"><button class="primary-btn" data-fleet-import-save ' +
      (!draft.rows.length || draft.rows.length > 2000 || draft.conflicts || draft.saving ? "disabled" : "") + '>確認匯入</button>' +
      '<button class="ghost-btn" data-fleet-import-cancel ' + (draft.saving ? "disabled" : "") + '>取消</button></div></section>' : "";
    if (importing) {
      return `<section class="fleet-case-page fleet-workspace">${navigation}${renderFleetImport(view, preview)}</section>`;
    }
    const idleRange = idle && view.mode === "range" && view.start !== view.end ? '<div class="fleet-case-pager">' +
      '<button class="ghost-btn" data-fleet-range-step="-1" ' + (view.weekIndex === 0 ? "disabled" : "") + '>上一段</button>' +
      '<span>顯示 ' + fleetIdleTitle(matrix) + '</span><button class="ghost-btn" data-fleet-range-step="1" ' +
      (matrix.end >= view.end ? "disabled" : "") + '>下一段</button></div>' : "";
    const body = view.error ? '<div class="empty" role="alert">' + escapeHtml(view.error) + ' <button class="ghost-btn" data-fleet-ops-refresh>重試</button></div>'
      : view.loading ? '<div class="empty" role="status">正在載入車務資料…</div>'
      : idle ? idleRange + (matrix.vehicles.length ? fleetIdleMetrics(matrix) +
        '<div class="fleet-idle-report">' +
        '<div class="fleet-idle-scroll" tabindex="0" role="region" aria-label="怠速報表明細">' + fleetIdleTable(matrix) + '</div>' +
        fleetIdleCards(matrix) + '</div>' : '<div class="empty">這段期間沒有符合條件的怠速紀錄</div>')
      : visible.length ? (policy ? '<div class="fleet-case-list">' + visible.map(vehicle => fleetPolicyCard(vehicle)).join("") + '</div>'
        : view.forecastLayout === "table" ? fleetForecastTable(visible)
        : '<div class="fleet-forecast-grid">' + visible.map(fleetFuelRow).join("") + '</div>') + pager
      : '<div class="empty">' + (policy ? "目前沒有符合條件的資料" : "沒有符合條件的車輛。可調整篩選或先匯入加油報表。") + '</div>';
    const policyTools = policy ? `<div class="fleet-case-tabs" aria-label="保單到期篩選">${[["all", "全部保單"], ["thisMonth", "本月到期"], ["nextMonth", "下月到期"], ["expired", "已到期"]]
      .map(([key, label]) => `<button class="ghost-btn" data-policy-expiry-filter="${key}" aria-pressed="${(view.policyFilter || "all") === key}">${label}</button>`).join("")}</div>` : "";
    const idleTools = idle ? '<div class="fleet-idle-modes" aria-label="怠速報表期間">' +
      [["day", "單日"], ["week", "整週"], ["range", "自訂期間"]].map(([key, name]) =>
        '<button class="ghost-btn" type="button" data-fleet-idle-period="' + key + '" aria-pressed="' + (view.mode === key) + '">' +
        name + '</button>').join("") + '</div>' + (view.mode === "range"
        ? '<label>起日<input type="date" name="start" required value="' + view.start + '"></label><label>迄日<input type="date" name="end" required value="' + view.end + '"></label>'
        : '<div class="fleet-idle-date-controls"><button class="ghost-btn" type="button" data-fleet-idle-step="-1" aria-label="' +
          (view.mode === "day" ? "前一天" : "上一週") + '">‹</button><label>' + (view.mode === "day" ? "日期" : "週內日期") +
          '<input type="date" name="anchor" required value="' + view.anchor + '"></label><button class="ghost-btn" type="button" data-fleet-idle-step="1" aria-label="' +
          (view.mode === "day" ? "後一天" : "下一週") + '">›</button></div>') : "";
    const forecastTools = view.section === "fuel" ? `<div class="fleet-case-tabs" aria-label="保養顯示方式">
      <button class="ghost-btn" data-fleet-attention aria-pressed="${view.attention}">只看需安排（${projections.filter(row=>row.services.some(fleetRequiresSchedule)).length}）</button><button class="ghost-btn" data-fleet-review-only aria-pressed="${!!view.reviewOnly}">資料待核對（${projections.filter(row=>row.services.some(fleetRequiresReview)).length}）</button><span class="fleet-result-count">顯示 ${rows.length} / ${projections.length} 台</span>
      <button class="ghost-btn" data-fleet-forecast-layout="cards" aria-pressed="${view.forecastLayout === "cards"}">卡片</button>
      <button class="ghost-btn" data-fleet-forecast-layout="table" aria-pressed="${view.forecastLayout === "table"}">完整表格</button>
    </div>` : "";
    return '<section class="fleet-case-page fleet-workspace">' + navigation + context +
      migrationReviews +
      (projections.length && !view.loading && !view.error ? fleetForecastMetrics(projections) : "") +
      '<div class="fleet-case-tools fleet-surface fleet-report-controls"><form id="fleetOpsSearch" class="fleet-ops-search">' + idleTools +
      '<input type="search" name="q" aria-label="搜尋車輛" placeholder="' + (state.admin && !policy ? '車牌、目前駕駛或車款' : '搜尋車牌') + '" value="' + escapeHtml(view.search) +
      '"><button class="ghost-btn" type="submit">查詢</button></form>' + forecastTools + '<div class="actions">' + importer +
      (idle && rows.length ? '<button class="ghost-btn" data-fleet-export="idleExcel">匯出 Excel</button>' : "") +
      (matrix?.vehicles.length ? '<button class="ghost-btn" data-fleet-export="idlePng">下載報表 PNG</button>' : "") +
      '</div></div>' + (!idle && !policy ? '<p class="fleet-forecast-note">預測依加油趨勢與最新可用儀表里程計算。近七日實際里程取自已匯入的怠速報表。' +
        (view.rows && view.telemetry === null ? ' 怠速資料暫時讀取失敗。' : '') + '</p>' : "") +
      policyTools + preview + body + '</section>';
  }

  async function previewFleetImport(files, kind) {
    const view = fleetOperationsState();
    const section = view.section;
    if (!state.admin || !["idle", "fuel"].includes(kind) || view.draft?.saving) return;
    const input = [...files];
    if (!input.length) return;
    const request = ++view.importRequest;
    if (input.some(file => file.size > 10 * 1024 * 1024)) throw new Error("每份 Excel 需在 10 MB 以內");
    const XLSX = await ensureOptionalLibrary("excel");
    const sheets = [];
    for (const file of input) {
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      sheets.push(...wb.SheetNames.map(name => XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: "", raw: true })));
    }
    const reports = window.HeycarFleetReports;
    const parsed = kind === "idle" ? sheets.map(rows => reports.parseIdle(rows, XLSX.SSF.parse_date_code)).filter(Boolean)
      : [reports.parseFuel(sheets, XLSX.SSF.parse_date_code)].filter(Boolean);
    if (!parsed.length) throw new Error("找不到可辨識的報表欄位");
    const known = new Map();
    for (const vehicle of state.data.vehicles || []) {
      const plate = reports.plateKey(vehicle.plate_no);
      if (plate) known.set(plate, known.has(plate) ? null : vehicle.plate_no);
    }
    const unique = new Map();
    let duplicates = 0;
    let conflicts = 0;
    let unmatched = 0;
    for (const row of parsed.flatMap(item => item.data)) {
      const key = reports.plateKey(row.plate);
      const plate = known.get(key);
      if (!plate) { unmatched++; continue; }
      const id = key + "/" + (row.record_date || "");
      if (unique.has(id)) {
        duplicates++;
        const previous = unique.get(id);
        if (kind === "idle") {
          if (["drive_mins", "idle_mins", "mileage"].some(field => previous[field] !== row[field]) ||
              (previous.driver_name && row.driver_name && previous.driver_name !== row.driver_name)) conflicts++;
          else if (!previous.driver_name && row.driver_name) previous.driver_name = row.driver_name;
        }
        continue;
      }
      unique.set(id, { ...row, plate });
    }
    if (view.token !== state.apiSession || view !== fleetOperationsState() || view.section !== section ||
        request !== view.importRequest || view.draft?.saving) return;
    view.draft = { kind, rows: [...unique.values()], invalid: parsed.reduce((n, row) => n + row.invalid, 0), unmatched, duplicates, conflicts };
    render();
  }

  async function confirmFleetImport(button) {
    const view = fleetOperationsState();
    const draft = view.draft;
    if (!draft?.rows.length || draft.conflicts || draft.saving) return;
    const share = Boolean(document.querySelector("[data-fleet-share-idle]")?.checked);
    draft.saving = true;
    button.disabled = true;
    try {
      const { count } = await apiRequest("save_fleet_operations", { section: draft.kind, rows: draft.rows, share });
      if (view.token !== state.apiSession) return;
      view.draft = null;
      if (draft.kind === "idle" && view.section === "idle") {
        const latest = draft.rows.map(row => row.record_date).sort().at(-1);
        view.latestWeek = false;
        fleetIdlePeriod(view, "week", latest);
      }
      await loadFleetOperations(view);
      await showAlert("已匯入 " + count + " 筆資料", "匯入完成");
    } finally {
      draft.saving = false;
      button.disabled = false;
    }
  }

  async function exportFleetReport(kind) {
    const view = fleetOperationsState();
    if (kind.endsWith("Png")) {
      const calendar = kind === "calendarPng";
      const month = state.calendarMonth.slice(0, 7);
      const matrix = calendar ? null : fleetIdleMatrix(view, fleetReportRows(view));
      if (!calendar && !matrix.vehicles.length) throw new Error("目前沒有可下載的資料");
      const suggestions = calendar && state.adminView === "maintenanceManagement" && view.section === "calendar"
        ? fleetCalendarSuggestions(view) : null;
      const node = document.createElement("div");
      node.className = "fleet-report-export";
      node.setAttribute("aria-hidden", "true");
      node.innerHTML = '<header><div class="fleet-case-kicker">HEYCAR · 車輛事業</div><h2>' +
        (calendar ? (suggestions ? "保養月曆" : "共同行事曆") : matrix.dates.length > 1 ? "車輛怠速週報" : "車輛怠速日報") + '</h2>' +
        (calendar ? '</header>' + renderCalendar(true, suggestions, true) :
          '<p>' + fleetIdleTitle(matrix) + ' · 單日怠速超過 60 分鐘以紅字標記，— 代表無紀錄。</p></header>' +
          fleetIdleMetrics(matrix) + fleetIdleTable(matrix, true));
      const html2canvas = await ensureOptionalLibrary("screenshot");
      document.body.appendChild(node);
      let canvas;
      try {
        if (!calendar && node.scrollWidth > node.clientWidth) node.style.width = (node.scrollWidth + 22) + "px";
        const width = node.scrollWidth;
        const scale = Math.min(2, 12000 / Math.max(node.scrollHeight, width));
        canvas = await html2canvas(node, { scale, backgroundColor: "#ffffff", windowWidth: Math.max(1440, width), scrollX: 0, scrollY: 0,
          onclone: (_doc, clone) => { clone.style.visibility = "visible"; } });
      } finally {
        node.remove();
      }
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob?.size) throw new Error("無法產生圖檔");
      const link = document.createElement("a");
      link.download = (calendar ? "保養月曆_" + month : "怠速報表_" + matrix.start + (matrix.start === matrix.end ? "" : "_" + matrix.end)) + ".png";
      const url = URL.createObjectURL(blob);
      link.href = url;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    const XLSX = await ensureOptionalLibrary("excel");
    const wb = XLSX.utils.book_new();
    const append = (name, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name);
    if (kind === "calendarExcel") {
      const workspace = state.adminView === "maintenanceManagement" && view.section === "calendar";
      const items = calendarMonthItems(true).filter(item => workspace ? fleetCalendarMatches(item, view) : fleetServiceTypes.has(item.event_type));
      if (!items.length) throw new Error("本月沒有保養排程");
      append("保養排程", items.map(item => ({
        日期: item.event_date, 時間: item.event_time || "", 車牌: item.plate_no, 服務類型: calendarTypeName(item.event_type),
        保養廠: item.vendor || "", 狀態: item.status || "", 備註: item.content || "",
      })));
      XLSX.writeFile(wb, "保養排程_" + state.calendarMonth.slice(0, 7) + ".xlsx");
      return;
    }
    const rows = fleetReportRows(view);
    if (!rows.length) throw new Error("目前沒有可匯出的怠速資料");
    const totals = new Map();
    for (const row of rows) {
      const summary = totals.get(row.plate) || { 車牌: row.plate, 駕駛: new Set(), 行駛分鐘: 0, 怠速分鐘: 0, 里程: 0 };
      for (const name of String(row.driver || "").split(/[／/、]/)) if (name.trim()) summary.駕駛.add(name.trim());
      summary.行駛分鐘 += Number(row.drive_mins);
      summary.怠速分鐘 += Number(row.idle_mins);
      summary.里程 += Number(row.mileage);
      totals.set(row.plate, summary);
    }
    append("逐日明細", rows.map(row => ({ 車牌: row.plate, 駕駛: row.driver, 日期: row.record_date, 行駛分鐘: row.drive_mins, 怠速分鐘: row.idle_mins, 里程: row.mileage })));
    append("期間彙總", [...totals.values()].map(row => ({ ...row, 駕駛: [...row.駕駛].join("／") })));
    XLSX.writeFile(wb, "怠速報表_" + view.start + "_" + view.end + ".xlsx");
  }


  function partnerLayout(content) {
    const nav = [
      ["insurance", "保險進度", "🛡️"],
      ["garage", "車庫管理", "🚐"],
      ["fleetCases", "我的罰單", "🧾"],
      ["idleManagement", "怠速管理", "📋"],
      ["dispatchCenter", "派趟中心", "🧭"]
    ];
    layout(`
      <div class="partner-portal-layout ${state.partnerCollapsed ? "" : "is-menu-open"}">
        ${state.partnerCollapsed ? "" : `<button class="admin-menu-backdrop" data-action="toggle-partner-sidebar" aria-label="關閉選單"></button>`}
        <aside class="partner-sidebar">
          <div class="partner-sidebar-head">
            <strong>功能選單</strong>
            <button class="ghost-btn icon-btn" data-action="toggle-partner-sidebar" title="關閉選單">×</button>
          </div>
          <div class="partner-sidebar-title">${escapeHtml(state.partner?.name || "合作單位")}</div>
          <nav class="side-nav">
            ${nav.map(([key, label, icon]) => `<button class="nav-btn ${state.partnerView === key ? "active" : ""}" data-partner-view="${key}" title="${escapeHtml(label)}"><span class="nav-icon">${icon}</span><span class="nav-label">${label}</span></button>`).join("")}
          </nav>
          <div class="admin-sidebar-footer">
            <button class="nav-btn logout-nav-btn" data-action="logout" title="登出"><span class="nav-icon">↩</span><span class="nav-label">登出</span></button>
          </div>
        </aside>
        <section class="partner-workspace">${content}</section>
      </div>
    `);
  }

  function renderDealerPortal() {
    const requests = dealerInsuranceRequests();
    const views = { insurance: () => dealerInsuranceView(requests), garage: () => dealerGarageView(requests), dispatchCenter: adminDispatchCenter, fleetCases: renderFleetFines, idleManagement: renderFleetOperations, fleetPolicies: renderFleetOperations };
    if (!Object.hasOwn(views, state.partnerView)) state.partnerView = "insurance";
    partnerLayout(views[state.partnerView]());
  }

  function dealerInsuranceRequests() {
    return [...(state.data.insurance_requests || [])]
      .filter((item) => item.dealer_partner_id === state.partner.id)
      .sort((a, b) => String(b.updated_at || b.created_at).localeCompare(String(a.updated_at || a.created_at)));
  }

  function dealerVehicles() {
    return (state.data.vehicles || []).filter((vehicle) => vehicle.dealer_partner_id === state.partner.id);
  }

  function vehicleInsuranceRequests(vehicle, requests) {
    return requests.filter(request => request.vehicle_id ? request.vehicle_id === vehicle.id : request.plate_no === vehicle.plate_no);
  }

  function renewalOptions(vehicle, requests) {
    const related = vehicleInsuranceRequests(vehicle, requests);
    const cutoff = new Date(Date.parse(today()) + 60 * 86400000).toISOString().slice(0, 10);
    return [["強制險", "compulsory"], ["任意險", "voluntary"]].flatMap(([name, key]) => {
      const expiry = vehicle[key + "_insurance_expiry"];
      const pending = related.some(item => item.request_type === "quote" && !insuranceFinishedStatuses().includes(item.status) &&
        insuranceTypeDisplay(item).includes(name));
      return expiry && expiry <= cutoff && !pending ? [{ name, expiry }] : [];
    });
  }

  function insuranceRenewalButtons(vehicle, requests) {
    return renewalOptions(vehicle, requests).map(({ name, expiry }) => `<button class="soft-btn insurance-renewal" data-insurance-renew-vehicle="${escapeHtml(vehicle.id)}" data-renew-type="${name}">
      發起續保 · ${name}<small>${escapeHtml(expiry)} ${expiry < today() ? "已到期" : "到期"}</small></button>`).join("");
  }

  function insuranceRenewalList(requests) {
    const vehicles = insuranceVehiclesForForm().filter(vehicle => renewalOptions(vehicle, requests).length);
    if (!vehicles.length) return "";
    return `<details class="insurance-renewal-list"><summary>60 天內到期或已到期 · ${vehicles.length} 輛待續保</summary>
      <div>${vehicles.map(vehicle => `<article><strong>${escapeHtml(vehicle.plate_no)}</strong>${insuranceRenewalButtons(vehicle, requests)}</article>`).join("")}</div></details>`;
  }

  const insuranceCoverageFields = ["coverage_spec", "passenger_limit", "vehicle_body_limit", "deductible", "requested_driver", "lienholder", "assigned_insurance_company"];

  function insuranceCoverageDefaults(vehicle, coverage) {
    if (!vehicle) return {};
    const requests = vehicleInsuranceRequests(vehicle, state.data.insurance_requests || []);
    const current = requests.filter(item => item.request_type === "quote" && item.status === "completed" &&
      (!coverage || insuranceTypeDisplay(item).includes(coverage)))
      .sort((a, b) => String(b.policy_end_on || b.created_at).localeCompare(String(a.policy_end_on || a.created_at)))[0];
    const company = coverage === "強制險" ? vehicle.compulsory_insurance_company : vehicle.voluntary_insurance_company;
    return {
      ...Object.fromEntries(insuranceCoverageFields.map(key => [key, current?.[key] ?? ""])),
      assigned_insurance_company: canonicalInsurer(current?.issued_insurance_company || current?.assigned_insurance_company || company || "")
    };
  }

  function canonicalInsurer(value) {
    const name = String(value || "").trim();
    return name === "富邦" || name === "富邦產物保險" || name === "富邦產物" ? "富邦產險" : name;
  }

  function dealerInsuranceView(requests) {
    const dealerActions = `<button class="soft-btn" data-modal="insuranceAmendmentRequest">發起批改</button><button class="soft-btn" data-modal="insuranceAdditionRequest">發起批加</button><button class="primary-btn" data-modal="insuranceRequest">發起報價</button>`;
    return `
      <div class="section-head"><div><h2>保險進度</h2><small>${escapeHtml(state.partner.name)} · 車商案件</small></div><div class="actions"><button class="ghost-btn" data-action="refresh-insurance">重新整理</button>${dealerActions}</div></div>
      ${insuranceRenewalList(requests)}
      ${insuranceControlCenter(requests, false)}
    `;
  }

  function dealerGarageView(requests = dealerInsuranceRequests()) {
    const vehicles = dealerVehicles();
    return `
      <div class="section-head"><div><h2>車庫管理</h2><small>查看所屬車輛、狀態與可檢視保單</small></div><button class="ghost-btn" data-action="refresh-insurance">重新整理</button></div>
      ${dealerGarageCards(vehicles, requests)}
    `;
  }

  function dealerGarageCards(vehicles, requests) {
    if (!vehicles.length) return `<div class="empty">尚未指定所屬車輛</div>`;
    return `<div class="vehicle-visual-grid dealer-garage-grid">${vehicles.map((vehicle) => {
      const drivers = vehicleDrivers(vehicle);
      const relatedRequests = vehicleInsuranceRequests(vehicle, requests);
      const active = relatedRequests.find(request => !insuranceFinishedStatuses().includes(request.status));
      const driver = vehicleAssignedDriverLabel(vehicle, false);
      const files = relatedRequests.map((request) => [
        insuranceFileLink(request, "policy", "保單"),
        insuranceFileLink(request, "receipt", "收據"),
        insuranceFileLink(request, "document_policy", "補發保單"),
        insuranceFileLink(request, "document_receipt", "補發收據")
      ].filter(Boolean).join("")).filter(Boolean).join("");
      return `<article class="vehicle-visual-card dealer-garage-card">
        <div class="vehicle-visual-top">
          <span class="vehicle-plate-art">${escapeHtml(vehicle.plate_no || "-")}</span>
          ${vehicleStatusBadge(vehicle.status)}
        </div>
        ${vehicleVisualArt(vehicle, drivers)}
        <div class="vehicle-visual-info">
          <strong>${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" ") || "-")}</strong>
          <small>目前使用人：${escapeHtml(driver && driver !== partnerName(vehicle.dealer_partner_id) ? driver : "未指定")}</small>
          <small>油品：${escapeHtml(vehicle.fuel_type || "-")}</small>
          <small>道路救援：${escapeHtml(vehicle.roadside_assistance_phone || "-")}</small>
          <small>保險進度：${active ? dealerInsuranceLabels[dealerInsuranceBucket(active.status)] : "無進行中案件"}</small>
        </div>
        <div class="fleet-policy-grid">
          <div><small>強制險</small><strong>${escapeHtml(canonicalInsurer(vehicle.compulsory_insurance_company) || "未填保險公司")}</strong>${expiryDateBadge(vehicle.compulsory_insurance_expiry, 60)}</div>
          <div><small>任意險</small><strong>${escapeHtml(canonicalInsurer(vehicle.voluntary_insurance_company) || "未填保險公司")}</strong>${expiryDateBadge(vehicle.voluntary_insurance_expiry, 60)}</div>
        </div>
        <div class="insurance-renewal-actions">${insuranceRenewalButtons(vehicle, requests)}</div>
        ${files ? `<div class="insurance-files dealer-garage-files">${files}</div>` : `<small class="dealer-garage-empty">尚無可檢視保單</small>`}
        <button class="ghost-btn" data-fleet-plate="${escapeHtml(vehicle.plate_no)}">查詢這台車的罰單</button>
        <button class="ghost-btn" data-fleet-policy-plate="${escapeHtml(vehicle.plate_no)}">查看保單資料</button>
      </article>`;
    }).join("")}</div>`;
  }

  function renderInsurancePortal() {
    const baseRequests = state.partner?.partner_type === "dealer"
      ? (state.data.insurance_requests || []).filter((item) => item.dealer_partner_id === state.partner.id)
      : (state.data.insurance_requests || []);
    const requests = [...baseRequests].sort((a, b) => String(b.updated_at || b.created_at).localeCompare(String(a.updated_at || a.created_at)));
    const dealerActions = state.partner?.partner_type === "dealer"
      ? `<button class="soft-btn" data-modal="insuranceAmendmentRequest">發起批改</button><button class="soft-btn" data-modal="insuranceAdditionRequest">發起批加</button><button class="primary-btn" data-modal="insuranceRequest">發起報價</button>`
      : "";
    const dealerVehicles = state.partner?.partner_type === "dealer" ? dealerVehicleOverview(requests) : "";
    layout(`
      <section class="partner-workspace">
      <div class="section-head"><div><h2>保險進度</h2><small>${escapeHtml(state.partner.name)} · ${state.partner.partner_type === "broker" ? "保經作業" : "車商案件"}</small></div><div class="actions"><button class="ghost-btn" data-action="refresh-insurance">重新整理</button>${dealerActions}</div></div>
      ${dealerVehicles}
      ${insuranceControlCenter(requests, false)}
      </section>
    `);
  }

  function dealerVehicleOverview(requests) {
    const vehicles = state.data.vehicles || [];
    return `
      <section class="dealer-vehicle-overview">
        <h3>所屬車輛與保單</h3>
        <div class="dealer-vehicle-grid">
          ${vehicles.length ? vehicles.map((vehicle) => {
            const latest = requests.find((request) => request.vehicle_id === vehicle.id || request.plate_no === vehicle.plate_no);
            const finalFiles = requests
              .filter((request) => request.vehicle_id === vehicle.id || request.plate_no === vehicle.plate_no)
              .map((request) => [
                insuranceFileLink(request, "policy", "保單"),
                insuranceFileLink(request, "receipt", "收據"),
                insuranceFileLink(request, "document_policy", "補發保單"),
                insuranceFileLink(request, "document_receipt", "補發收據")
              ].filter(Boolean).join(""))
              .filter(Boolean)
              .join("");
            return `<article class="dealer-vehicle-card">
              <div><strong>${escapeHtml(vehicle.plate_no)}</strong><span>${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" ") || "未填車型")}</span></div>
              ${latest ? insuranceStatusBadge(latest.status) : `<span class="insurance-status">尚未發起</span>`}
              ${finalFiles ? `<div class="insurance-files">${finalFiles}</div>` : `<small>尚無可檢視保單</small>`}
            </article>`;
          }).join("") : `<div class="empty">尚未指定所屬車輛</div>`}
        </div>
      </section>
    `;
  }

  function adminInsuranceCenter() {
    const requests = [...(state.data.insurance_requests || [])].sort((a, b) => String(b.updated_at || b.created_at).localeCompare(String(a.updated_at || a.created_at)));
    return `
      <div class="section-head"><div><h2>保險中心</h2><small>管理報價、批改、批加、保單與收據補發流程</small></div><div class="actions"><button class="ghost-btn" data-action="refresh-insurance">重新整理</button><button class="ghost-btn" data-export="insurance">匯出 Excel</button><button class="soft-btn" data-modal="insuranceAmendmentRequest">發起批改</button><button class="soft-btn" data-modal="insuranceAdditionRequest">發起批加</button><button class="soft-btn" data-modal="insuranceDocumentRequest">保單/收據補發</button><button class="primary-btn" data-modal="insuranceRequest">發起報價</button></div></div>
      ${insuranceRenewalList(requests)}
      ${insuranceControlCenter(requests, true)}
    `;
  }


  function adminInsurancePartners() {
    const all = state.data.insurance_partners || [];
    const categories = [["all", "全部"], ["dealer", "車商"], ["repair_shop", "保養廠"], ["insurance_company", "保險公司"], ["broker", "保經"]];
    const category = state.partnerDirectoryCategory || "all";
    const inCategory = (item, key) => key === "all" || (key === "insurance_company" ? isInsuranceCompanyPartner(item) : item.partner_type === key);
    const partners = all.filter(item => inCategory(item, category));
    return `<section class="partner-directory">
      <div class="section-head"><div><h2>廠商管理</h2><small>車商、保養廠、保險公司及保經資料</small></div><button class="primary-btn" data-modal="insurancePartner">新增合作單位</button></div>
      <div class="fleet-case-tabs partner-directory-tabs" aria-label="廠商類別">${categories.map(([key, label]) =>
        `<button class="ghost-btn" data-partner-category="${key}" aria-pressed="${category === key}">${label} <small>${all.filter(item => inCategory(item, key)).length}</small></button>`).join("")}</div>
      <div class="partner-card-grid">
        ${partners.length ? partners.map((item) => {
          const initial = String(item.name || "?").trim().slice(0, 1);
          const status = isInsuranceCompanyPartner(item) ? "可選用" : item.active === false ? "停用" : "啟用";
          return `<article class="partner-card">
            <div class="partner-logo-tile">${item.logo_url ? `<img src="${escapeHtml(item.logo_url)}" alt="${escapeHtml(item.name || "logo")}" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden>${escapeHtml(initial)}</span>` : `<span>${escapeHtml(initial)}</span>`}</div>
            <div class="partner-card-body">
              <div class="partner-card-head">
                <strong title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</strong><small class="partner-type-label">${partnerTypeName(item.partner_type)}</small>
                <span class="status ${item.active === false ? "returned" : "done"}">${status}</span>
              </div>
              <div class="partner-card-meta">

                <span class="partner-contact" title="${escapeHtml(item.contact_name||'')}"><small>聯絡人</small><b>${escapeHtml(item.contact_name || "—")}</b></span>
                <span class="partner-phone" title="${escapeHtml(item.phone||'')}"><small>聯絡電話</small><b>${escapeHtml(item.phone || "—")}</b></span>
              </div>
              <p class="partner-notes" title="${escapeHtml(item.notes||'')}">${escapeHtml(item.notes||" ")}</p>
              ${rowActions("insurancePartner", "insurance_partners", item.id)}
            </div>
          </article>`;
        }).join("") : `<div class="empty">尚未建立合作單位</div>`}
      </div></section>
    `;
  }

  function formatBytes(value) {
    const bytes = Number(value || 0);
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
    return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  }

  async function loadStorageUsage() {
    state.storageLoading = true;
    render();
    try {
      const result = await storageRequest("list");
      const operationFiles=await apiRequest("operation_storage");
      const managedFiles=(operationFiles.files||[]).map(row=>({...row,name:row.name,path:row.path,folder:row.source,managed:true}));const managedPaths=new Set(managedFiles.map(row=>row.path.startsWith('r2://')?'photos/'+row.path.slice(5):row.path));result.files=[...(result.files||[]).filter(row=>!managedPaths.has(row.path)),...managedFiles];
      state.operationStorageBytes=(operationFiles.files||[]).reduce((sum,row)=>sum+Number(row.size||0),0);
      state.storageFiles = result.files || [];
      state.storageUsedBytes = Number(result.used_bytes || 0);
      state.storageQuotaBytes = Number(result.quota_bytes || 1024 * 1024 * 1024);
    } catch (error) {
      await showAlert(error.message || error, "讀取失敗");
    } finally {
      state.storageLoading = false;
      render();
    }
  }

  async function loadSatelliteSnapshot(options = {}) {
    const carUnicode = options.carUnicode || "";
    if (state.eupLoading) return;
    if (state.eupSnapshot && Date.now() - Date.parse(state.eupSnapshot.updated_at || "") < FLIGHT_CACHE_MS) {
      if (carUnicode) { state.eupSelectedVehicle = carUnicode; render(); }
      return;
    }
    state.eupLoading = true;
    state.eupError = "";
    if (carUnicode) state.eupSelectedVehicle = carUnicode;
    render();
    try {
      const result = await apiRequest("eup_vehicle_snapshot", {});
      state.eupSnapshot = result;
    } catch (error) {
      state.eupError = error.message || String(error);
    } finally {
      state.eupLoading = false;
      render();
    }
  }

  function satelliteVehicleCoords(vehicle) {
    const lat = Number(vehicle?.lat);
    const lng = Number(vehicle?.lng);
    return vehicle?.lat != null && vehicle?.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0) ? [lat, lng] : null;
  }

  function loadSatelliteMapAssets() {
    if (window.L) return Promise.resolve(window.L);
    if (satelliteLeafletPromise) return satelliteLeafletPromise;
    satelliteLeafletPromise = new Promise((resolve, reject) => {
      if (!document.querySelector("link[data-leaflet]")) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.dataset.leaflet = "true";
        document.head.appendChild(link);
      }
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.onload = () => resolve(window.L);
      script.onerror = () => reject(new Error("MAP_ASSET_LOAD_FAILED"));
      document.head.appendChild(script);
    });
    return satelliteLeafletPromise;
  }

  async function renderSatelliteMap() {
    const mapEl = document.getElementById("satelliteMap");
    if (!mapEl) return;
    const vehicles = Array.isArray(state.eupSnapshot?.vehicles) ? state.eupSnapshot.vehicles : [];
    const locatedVehicles = vehicles
      .map((vehicle) => ({ vehicle, coords: satelliteVehicleCoords(vehicle) }))
      .filter((item) => item.coords);
    if (!locatedVehicles.length) {
      if (satelliteMap) {
        satelliteMap.remove();
        satelliteMap = null;
        satelliteMarkerLayer = null;
      }
      mapEl.innerHTML = `<div class="satellite-map-empty">目前沒有可顯示的位置資料<br><small>請先更新車輛，或點選車輛更新位置。</small></div>`;
      return;
    }
    try {
      const L = await loadSatelliteMapAssets();
      if (!document.getElementById("satelliteMap")) return;
      if (satelliteMap && satelliteMap.getContainer && satelliteMap.getContainer() !== mapEl) {
        satelliteMap.remove();
        satelliteMap = null;
        satelliteMarkerLayer = null;
      }
      if (!satelliteMap) {
        satelliteMap = L.map("satelliteMap", { zoomControl: true, attributionControl: false });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap"
        }).addTo(satelliteMap);
        satelliteMarkerLayer = L.layerGroup().addTo(satelliteMap);
      }
      satelliteMarkerLayer.clearLayers();
      const bounds = [];
      locatedVehicles.forEach(({ vehicle, coords }) => {
        bounds.push(coords);
        L.marker(coords,{icon:L.divIcon({className:"satellite-car-marker",html:"🚙",iconSize:[42,42],iconAnchor:[21,21]})})
          .bindPopup(`<strong>${escapeHtml(vehicle.plate_no || "-")}</strong><br>${escapeHtml(vehicle.driver || "-")}<br>${escapeHtml(vehicle.address || vehicle.gps_time || "-")}`)
          .addTo(satelliteMarkerLayer);
      });
      if (bounds.length === 1) satelliteMap.setView(bounds[0], 15);
      else satelliteMap.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
      setTimeout(() => satelliteMap.invalidateSize(), 80);
    } catch {
      mapEl.innerHTML = `<div class="satellite-map-empty">地圖載入失敗<br><small>車輛清單仍可正常查看。</small></div>`;
    }
  }

  function adminStorage() {
    const percent = Math.min(100, Math.round(state.storageUsedBytes / Math.max(1, state.storageQuotaBytes) * 100));
    const warning = percent >= 90 ? "danger" : percent >= 75 ? "warning" : "normal";
    const folders = storageFolders();
    const files = filteredStorageFiles();
    return `
      <div class="section-head"><div><h2>儲存空間</h2><small>一般附件與作業照片分來源顯示；照片 ${formatBytes(state.operationStorageBytes || 0)}</small></div><div class="actions"><button class="danger-btn" data-action="delete-storage-files">刪除選取</button><button class="primary-btn" data-action="refresh-storage">${state.storageLoading ? "讀取中..." : "重新整理"}</button></div></div>
      <section class="storage-usage ${warning}">
        <div><strong>${formatBytes(state.storageUsedBytes)}</strong><span>R2 已使用，共 ${formatBytes(state.storageQuotaBytes)}</span><b>${percent}%</b></div>
        <div class="storage-meter"><span style="width:${percent}%"></span></div>
        ${percent >= 75 ? `<p>${percent >= 90 ? "儲存空間即將用完，請立即清理不需要的附件。" : "儲存空間已超過 75%，建議開始整理附件。"}</p>` : ""}
      </section>
      <form id="storageFilterForm" class="storage-filter-bar">
        <input name="search" value="${escapeHtml(state.storageSearch || "")}" placeholder="搜尋車牌、車商、檔名或路徑">
        <select name="folder">
          <option value="">全部資料夾</option>
          ${folders.map((folder) => `<option value="${escapeHtml(folder)}" ${state.storageFolderFilter === folder ? "selected" : ""}>${escapeHtml(folder)}</option>`).join("")}
        </select>
        <button class="primary-btn">篩選</button>
        <button class="ghost-btn" type="button" data-action="clear-storage-filter">清除</button>
      </form>
      <div class="storage-folder-list">
        ${folders.length ? folders.map((folder) => `<button class="${state.storageFolderFilter === folder ? "active" : ""}" data-storage-folder="${escapeHtml(folder)}"><b>${escapeHtml(folder)}</b><span>${storageFolderCount(folder)} 個檔案</span></button>`).join("") : ""}
      </div>
      <div class="storage-file-list">
        ${files.length ? files.map((file) => `
          <div class="storage-file-row">
            <label class="storage-file-check" title="選取檔案"><input type="checkbox" data-storage-file value="${escapeHtml(file.path)}" ${file.managed?'disabled title="作業照片請從檢查批次或原功能管理，避免破壞紀錄"':""}></label>
            <span><strong>${escapeHtml(file.name)}</strong><small>${escapeHtml(file.path)}</small></span>
            <b>${formatBytes(file.size)}</b>
            <time>${fmtDate(file.created_at)}</time>
            ${file.url ? `<div class="actions"><button class="ghost-btn" data-preview-file="${escapeHtml(file.url)}" data-preview-name="${escapeHtml(file.name)}" data-preview-type="${escapeHtml(file.content_type || "")}">查看</button><button class="ghost-btn" type="button" data-download-file="${escapeHtml(file.url)}" data-download-name="${escapeHtml(file.name)}">下載</button></div>` : ""}
          </div>
        `).join("") : `<div class="empty">${state.storageLoading ? "正在讀取儲存空間..." : "目前沒有符合條件的附件資料。"}</div>`}
      </div>
    `;
  }

  function adminTrafficMonitor() {
    const tableLabels = {
      drivers: "駕駛",
      vehicles: "車輛",
      insurance_requests: "保險案件",
      vehicle_loans: "車輛租借",
      calendar_events: "日曆行程",
      dispatch_orders: "派趟訂單",
      driver_helper_articles: "司機幫手文章",
      login_audit_logs: "登入紀錄"
    };
    const allTables = Object.entries(state.data || {})
      .filter(([, value]) => Array.isArray(value))
      .map(([key, value]) => ({ key, label: tableLabels[key] || key, count: value.length }))
      .sort((a, b) => b.count - a.count);
    const logins = state.data.login_audit_logs || [];
    const todayText = today();
    const monthText = todayText.slice(0, 7);
    const todayLogins = logins.filter((item) => String(item.created_at || "").slice(0, 10) === todayText).length;
    const monthLogins = logins.filter((item) => String(item.created_at || "").slice(0, 7) === monthText).length;
    const totalRows = allTables.reduce((sum, item) => sum + item.count, 0);
    const percent = Math.min(100, Math.round(state.storageUsedBytes / Math.max(1, state.storageQuotaBytes) * 100));
    return `
      <div class="section-head admin-compact-head">
        <h2>流量監測</h2>
        <div class="actions">
          <button class="primary-btn" data-action="refresh-traffic-monitor">${state.storageLoading ? "更新中..." : "重新整理"}</button>
        </div>
      </div>
      <section class="traffic-metric-grid">
        <article class="traffic-metric-card">
          <span>今日登入</span>
          <strong>${todayLogins}</strong>
          <small>全部角色登入次數</small>
        </article>
        <article class="traffic-metric-card">
          <span>本月登入</span>
          <strong>${monthLogins}</strong>
          <small>${escapeHtml(monthText)} 累計</small>
        </article>
        <article class="traffic-metric-card">
          <span>系統資料量</span>
          <strong>${totalRows}</strong>
          <small>目前已同步資料列</small>
        </article>
        <article class="traffic-metric-card">
          <span>附件容量</span>
          <strong>${formatBytes(state.storageUsedBytes)}</strong>
          <small>${percent}% / ${formatBytes(state.storageQuotaBytes)}</small>
        </article>
      </section>
      <section class="traffic-panel-grid traffic-panel-grid-single">
        <article class="panel traffic-panel">
          <div class="subsection-head"><h3>資料表使用量</h3><small>${allTables.length} 個資料表</small></div>
          <div class="traffic-table-list">
            ${allTables.slice(0, 18).map((item) => `<div><span>${escapeHtml(item.label)}</span><b>${item.count}</b></div>`).join("") || `<p class="muted-text">尚未取得資料。</p>`}
          </div>
        </article>
      </section>
    `;
  }

  function adminSatelliteMonitor() {
    const eupUrl = "https://www.eup.tw/section_spy.html?v1.3.1.0&index";
    const snapshot = state.eupSnapshot || {};
    const vehicles = Array.isArray(snapshot.vehicles) ? snapshot.vehicles : [];
    setTimeout(renderSatelliteMap, 0);
    return `
      <div class="section-head admin-compact-head">
        <h2>衛星犬監測</h2>
        <div class="actions">
          <button class="primary-btn" data-action="refresh-satellite-monitor">${state.eupLoading ? "同步中..." : "同步自有車隊"}</button>
          <a class="ghost-btn" href="${eupUrl}" target="_blank" rel="noopener noreferrer">開啟衛星犬</a>
        </div>
      </div>
      ${state.eupError ? `<div class="empty">衛星犬同步失敗：${escapeHtml(state.eupError)}</div>` : ""}
      ${snapshot.configured === false ? `<div class="empty">衛星犬登入資料尚未設定完成。</div>` : ""}
      <section class="traffic-metric-grid">
        <article class="traffic-metric-card"><span>同步狀態</span><strong>${snapshot.configured ? "已連線" : "待設定"}</strong><small>${snapshot.updated_at ? fmtDateTime(snapshot.updated_at) : "尚未同步"}</small></article>
        <article class="traffic-metric-card"><span>車輛數量</span><strong>${vehicles.length || snapshot.total || 0}</strong><small>顯示此帳號授權車輛</small></article>
        <article class="traffic-metric-card"><span>帳號單位</span><strong>${escapeHtml(snapshot.account_name || "-")}</strong><small>登入後回傳名稱</small></article>
        <article class="traffic-metric-card"><span>更新方式</span><strong>省流量</strong><small>10 分鐘快取，手動更新</small></article>
      </section>
      <section class="satellite-monitor-layout">
        <div class="panel satellite-monitor-panel">
          <div class="subsection-head"><h3>車輛狀態</h3><small>${vehicles.length} 筆</small></div>
          <div class="satellite-vehicle-list">
            ${state.eupLoading ? `<p>正在同步衛星犬車輛資料...</p>` : vehicles.length ? vehicles.slice(0, 120).map((vehicle) => `
              <button type="button" class="${state.eupSelectedVehicle === String(vehicle.car_unicode || "") ? "active" : ""}" data-satellite-refresh-car="${escapeHtml(vehicle.car_unicode || "")}">
                <strong>${escapeHtml(vehicle.plate_no || "-")}</strong>
                <span>${escapeHtml(vehicle.driver || "-")}</span>
                <small>${escapeHtml(vehicle.status || "-")} · ${escapeHtml(vehicle.speed??0)} km/h</small>
                <em>${escapeHtml(vehicle.address || vehicle.gps_time || "-")}</em>
              </button>
            `).join("") : `<p>尚未取得衛星犬車輛資料。</p>`}
          </div>
        </div>
        <div class="satellite-map-card">
          <div id="satelliteMap" class="satellite-map"><div class="satellite-map-empty">同步後會顯示車輛地圖</div></div>
        </div>
      </section>
    `;
  }

  function mailPrintOptions() {
    return {api:apiRequest,shipments:state.data.mail_shipments||[],isRoot:!!state.adminProfile?.is_super_admin,confirm:showConfirm,prompt:showPrompt,alert:showAlert};
  }
  function adminMailManagement() {
    const recipients = [...(state.data.mail_recipients || [])].sort((a, b) =>
      String(a.company_name || "").localeCompare(String(b.company_name || ""), "zh-Hant")
    );
    const shipments = [...(state.data.mail_shipments || [])].sort((a, b) =>
      String(b.created_at || "").localeCompare(String(a.created_at || ""))
    );
    const recipientRows = recipients.map((item) => [
      `<strong>${escapeHtml(mailRecipientName(item))}</strong>${item.active === false ? `<br><span class="status returned">停用</span>` : ""}`,
      escapeHtml(item.phone || "-"),
      escapeHtml(item.postal_code || "-"),
      `<span class="mail-address-cell">${escapeHtml(item.address || "-")}</span>`,
      escapeHtml(item.notes || "-"),
      rowActions("mailRecipient", "mail_recipients", item.id)
    ]);
    const shipmentRows = shipments.map((item) => [
      fmtDateTime(item.created_at),
      `<strong>${escapeHtml(mailRecipientName(item))}</strong><br><small>${escapeHtml(item.phone || "-")}</small>`,
      `<span class="mail-address-cell">${escapeHtml(mailFullAddress(item))}</span>`,
      escapeHtml(item.item_title || "-"),
      `<span data-mail-print-status="${item.id}">${item.printed_at ? fmtDateTime(item.printed_at) : `<span class="status pending">尚未列印</span>`}</span>`,
      `<div class="actions">
        <button class="soft-btn" data-print-mail-label="${item.id}">A5 地址標籤</button>
        <button class="soft-btn" data-print-mail-sticker="${item.id}">本機貼紙（橫式）</button><button class="soft-btn" data-remote-mail="${item.id}">Xprint 遠端貼紙</button>
        <button class="soft-btn" data-modal="mailShipment" data-id="${item.id}">編輯</button>
        <button class="danger-btn" data-delete="mail_shipments:${item.id}">刪除</button>
      </div>`
    ]);
    return `
      <div class="section-head admin-compact-head">
        <div>
          <h2>寄信管理</h2>
          <p>管理常用收件地址，列印 A5 地址標籤並保留寄件紀錄。</p>
        </div>
        <div class="actions">
          <button class="ghost-btn" data-modal="mailRecipient">新增地址</button>
          <button class="primary-btn" data-modal="mailShipment">新增寄件</button>
        </div>
      </div>
      <section id="mailPrintRoot"></section><section class="mail-dashboard">
        <article class="mail-stat-card">
          <span>地址簿</span>
          <strong>${recipients.filter((item) => item.active !== false).length}</strong>
          <small>啟用中的收件人</small>
        </article>
        <article class="mail-stat-card">
          <span>寄件紀錄</span>
          <strong>${shipments.length}</strong>
          <small>全部歷史寄件</small>
        </article>
        <article class="mail-stat-card">
          <span>待列印</span>
          <strong>${shipments.filter((item) => !item.printed_at).length}</strong>
          <small>尚未列印標籤</small>
        </article>
      </section>
      <div class="message-tabs mail-tabs">
        <button class="ghost-btn ${state.mailTab !== "history" ? "active" : ""}" data-mail-tab="addresses">地址管理 <span>${recipients.length}</span></button>
        <button class="ghost-btn ${state.mailTab === "history" ? "active" : ""}" data-mail-tab="history">寄件歷史 <span>${shipments.length}</span></button>
      </div>
      ${state.mailTab !== "history" ? `<section class="panel">
        <div class="section-head"><h3>地址管理</h3><button class="primary-btn" data-modal="mailRecipient">新增地址</button></div>
        ${table(["收件人", "電話", "郵遞區號", "地址", "備註", "操作"], recipientRows, "mail-table")}
      </section>` : `<section class="panel">
        <div class="section-head"><h3>寄件歷史</h3><button class="primary-btn" data-modal="mailShipment">新增寄件</button></div>
        ${table(["建立時間", "收件人", "地址", "寄件內容", "列印時間", "操作"], shipmentRows, "mail-table")}
      </section>`}
    `;
  }

  function storageFolders() {
    return [...new Set((state.storageFiles || []).map((file) => String(file.folder || file.path || "").split("/")[0]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh-Hant"));
  }

  function storageFolderCount(folder) {
    return (state.storageFiles || []).filter((file) => String(file.folder || file.path || "").split("/")[0] === folder).length;
  }

  function filteredStorageFiles() {
    const keyword = String(state.storageSearch || "").trim().toLowerCase();
    return (state.storageFiles || []).filter((file) => {
      const folder = String(file.folder || file.path || "").split("/")[0];
      const text = [file.name, file.path, file.folder, file.dealer_name, file.plate_no].filter(Boolean).join(" ").toLowerCase();
      return (!state.storageFolderFilter || folder === state.storageFolderFilter) && (!keyword || text.includes(keyword));
    });
  }

  function adminBom() {
    const parts = filteredBomParts();
    const packages = filteredBomPackages();
    const suppliers = bomSuppliers();
    return `
      <div class="section-head">
        <div><h2>BOM表</h2><small>依保修廠管理零件庫與套餐庫，供車輛履歷自動帶入</small></div>
        <div class="actions"><button class="soft-btn" data-modal="bomPackage">新增套餐</button><button class="primary-btn" data-modal="bomPart">新增零件</button></div>
      </div>
      <form id="bomSearchForm" class="compact-filter-bar bom-filter-bar">
        <input name="search" value="${escapeHtml(state.bomSearch)}" placeholder="搜尋料號、名稱、套餐、供應商">
        <select name="supplier">
          <option value="">全部供應商</option>
          ${suppliers.map((supplier) => `<option value="${escapeHtml(supplier)}" ${state.bomSupplierFilter === supplier ? "selected" : ""}>${escapeHtml(supplier)}</option>`).join("")}
        </select>
        <select name="status">
          <option value="">全部狀態</option>
          <option value="active" ${state.bomStatusFilter === "active" ? "selected" : ""}>啟用</option>
          <option value="inactive" ${state.bomStatusFilter === "inactive" ? "selected" : ""}>停用</option>
        </select>
        <button class="primary-btn" type="submit">篩選</button>
        <button class="ghost-btn" type="button" data-action="clear-bom-search">清除</button>
      </form>
      <section class="bom-section panel">
        <div class="subsection-head"><h3>零件庫</h3><small>${parts.length} / ${(state.data.bom_parts || []).length} 筆</small></div>
        <div class="bom-list">
          ${parts.length ? parts.map((item) => bomPartListRow(item)).join("") : `<div class="empty">沒有符合條件的零件</div>`}
        </div>
      </section>
      <section class="bom-section panel">
        <div class="subsection-head"><h3>套餐庫</h3><small>${packages.length} / ${(state.data.bom_packages || []).length} 筆</small></div>
        <div class="bom-list">
          ${packages.length ? packages.map((item) => bomPackageListRow(item)).join("") : `<div class="empty">沒有符合條件的套餐</div>`}
        </div>
      </section>
    `;
  }

  function bomSuppliers() {
    return Array.from(new Set([
      ...(state.data.bom_parts || []).map((item) => item.supplier),
      ...(state.data.bom_packages || []).map((item) => item.supplier)
    ].filter(Boolean))).sort((a, b) => String(a).localeCompare(String(b), "zh-Hant"));
  }

  function bomMatchesFilter(item, fields) {
    const keyword = normalizedText(state.bomSearch);
    const supplier = state.bomSupplierFilter;
    const status = state.bomStatusFilter;
    if (supplier && item.supplier !== supplier) return false;
    if (status === "active" && item.active === false) return false;
    if (status === "inactive" && item.active !== false) return false;
    if (!keyword) return true;
    return fields.some((field) => normalizedText(item[field]).includes(keyword));
  }

  function filteredBomParts() {
    return [...(state.data.bom_parts || [])]
      .filter((item) => bomMatchesFilter(item, ["supplier", "part_no", "name", "notes"]))
      .sort((a, b) => String(a.supplier || "").localeCompare(String(b.supplier || ""), "zh-Hant") || String(a.part_no || "").localeCompare(String(b.part_no || ""), "zh-Hant"));
  }

  function filteredBomPackages() {
    return [...(state.data.bom_packages || [])]
      .filter((item) => bomMatchesFilter(item, ["supplier", "package_code", "content", "notes"]))
      .sort((a, b) => String(a.supplier || "").localeCompare(String(b.supplier || ""), "zh-Hant") || String(a.package_code || "").localeCompare(String(b.package_code || ""), "zh-Hant"));
  }

  function bomPartListRow(item) {
    return `<article class="bom-row ${item.active === false ? "is-muted" : ""}">
      <div class="bom-code">${escapeHtml(item.part_no || "-")}</div>
      <div class="bom-main"><strong>${escapeHtml(item.name || "-")}</strong><small>${escapeHtml(item.supplier || "未指定供應商")}</small></div>
      <div class="bom-price">$${Number(item.unit_price || 0).toLocaleString()}</div>
      <span class="bom-status ${item.active === false ? "off" : "on"}">${item.active === false ? "停用" : "啟用"}</span>
      ${rowActions("bomPart", "bom_parts", item.id)}
    </article>`;
  }

  function bomPackageListRow(item) {
    return `<article class="bom-row package ${item.active === false ? "is-muted" : ""}">
      <div class="bom-code">${escapeHtml(item.package_code || "-")}</div>
      <div class="bom-main"><strong>${escapeHtml(item.content || "-")}</strong><small>${escapeHtml(item.supplier || "未指定供應商")}</small></div>
      <div class="bom-price">$${Number(item.price || 0).toLocaleString()}</div>
      <span class="bom-status ${item.active === false ? "off" : "on"}">${item.active === false ? "停用" : "啟用"}</span>
      ${rowActions("bomPackage", "bom_packages", item.id)}
    </article>`;
  }


  function openFilePreview(url, name, type) {
    const modal = document.createElement("div");
    modal.className = "modal-backdrop file-preview-backdrop";
    const encodedUrl = escapeHtml(url);
    let downloadUrl = url;
    if (/^https?:\/\//i.test(String(url || "")) || String(url || "").startsWith("/")) {
      const downloadTarget = new URL(url, location.href);
      downloadTarget.searchParams.set("download", "1");
      downloadUrl = downloadTarget.toString();
    }
    const encodedDownloadUrl = escapeHtml(downloadUrl);
    const hint = `${type || ""} ${name || ""} ${decodeURIComponent(String(url || ""))}`.toLowerCase();
    const inferredType = hint.includes("image/") || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(hint)
      ? "image/unknown"
      : hint.includes("pdf") || /\.pdf(\?|$)/i.test(hint)
      ? "application/pdf"
      : String(type || "");
    const previewTitle = inferredType.startsWith("image/") ? "照片預覽" : inferredType.includes("pdf") ? "PDF 預覽" : "檔案預覽";
    const media = inferredType.startsWith("image/")
      ? `<img class="file-preview-media" src="${encodedUrl}" alt="${escapeHtml(name)}">`
      : inferredType.includes("pdf")
      ? `<iframe class="file-preview-frame" src="${encodedUrl}#toolbar=1&navpanes=0" title="${escapeHtml(name || "PDF 預覽")}"></iframe>`
      : `<div class="empty">此檔案無法直接預覽，請使用下載按鈕。</div>`;
    modal.innerHTML = `<div class="modal file-preview-modal"><div class="section-head file-preview-head"><div><h3>${previewTitle}</h3><small>${escapeHtml(name || "附件")}</small></div><div class="actions"><button class="primary-btn" type="button" data-download-file="${encodedDownloadUrl}" data-download-name="${escapeHtml(name || "attachment")}">下載</button><button class="ghost-btn" type="button" data-open-file="${encodedUrl}" data-open-name="${escapeHtml(name || "attachment")}" data-open-type="${escapeHtml(inferredType)}">另開</button><button class="ghost-btn" data-close-modal>關閉</button></div></div>${media}</div>`;
    document.body.appendChild(modal);
  }

  function fileTransferUrl(url, forceDownload = false) {
    let targetUrl = url;
    if (/^https?:\/\//i.test(String(url || "")) || String(url || "").startsWith("/")) {
      const downloadTarget = new URL(url, location.href);
      if (forceDownload) downloadTarget.searchParams.set("download", "1");
      targetUrl = downloadTarget.toString();
    }
    return targetUrl;
  }

  async function fetchFileBlob(url, name = "attachment", forceDownload = false) {
    const targetUrl = fileTransferUrl(url, forceDownload);
    const response = await fetch(targetUrl, { cache: "no-store" });
    if (!response.ok) throw new Error(`檔案讀取失敗 (${response.status})`);
    const contentType = response.headers.get("Content-Type") || "";
    const blob = await response.blob();
    if (!blob.size) throw new Error("檔案內容為空，請重新上傳。");
    if (contentType.includes("text/html") || contentType.includes("application/json")) {
      const text = await blob.text();
      throw new Error(text.slice(0, 120) || "讀取內容不是檔案。");
    }
    if (!blob.type && inferAttachmentType(name, "")) return new Blob([blob], { type: inferAttachmentType(name, "") });
    return blob;
  }

  async function downloadFile(url, name = "attachment") {
    const blob = await fetchFileBlob(url, name, true);
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = name || "attachment";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
  }

  async function openFileInNewTab(url, name = "attachment", type = "") {
    const popup = window.open("about:blank", "_blank");
    if (!popup) throw new Error("瀏覽器阻擋新視窗，請允許彈出視窗後再試。");
    popup.document.write("<!doctype html><title>檔案載入中</title><body style=\"font-family:system-ui;padding:24px;\">檔案載入中...</body>");
    try {
      const blob = await fetchFileBlob(url, name, false);
      const fileType = blob.type || inferAttachmentType(name, type);
      const objectUrl = URL.createObjectURL(fileType && blob.type !== fileType ? new Blob([blob], { type: fileType }) : blob);
      const safeTitle = escapeHtml(name || "附件");
      if (fileType.includes("pdf")) {
        popup.document.open();
        popup.document.write(`<!doctype html><html><head><title>${safeTitle}</title><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;background:#111;}</style></head><body><iframe src="${objectUrl}#toolbar=1&navpanes=0"></iframe></body></html>`);
        popup.document.close();
      } else {
        popup.location.href = objectUrl;
      }
    } catch (error) {
      popup.close();
      throw error;
    }
  }
  function adminCan(permission) {
    if (state.adminProfile?.is_super_admin) return true;
    if (permission === "super") return false;
    return adminPermissionEnabled(state.adminProfile?.permissions,permission);
  }

  const adminNavLabels = {
    mealOrdering:"訂購便當",navigationManagement:"排序管理",
    boardManagement: "看板管理",
    heyPoints: "點數管理",
    equipmentManagement: "安椅管理",
    vehicleInspections: "車輛檢查",
    driverReporting: "司機報班",driverRoster:"司機班表",
    home: "首頁", officeSpace: "空間",
    internalAnnouncements: "內部公告發布",
    internalCalendar: "員工行事曆編輯",
    adminUsers: "員工管理",
    drivers: "駕駛管理",
    vehicles: "車輛管理",
    fleetCases: "罰單管理",
    fleetOperations: "保養預測與怠速報表",
    maintenanceManagement: "保養管理",
    idleManagement: "怠速管理",
    fleetPolicies: "保單資料",
    vehicleLoans: "車輛租借",
    driverOnboarding: "上線管理",driverOffboarding:"下線管理",
    dispatchCenter: "派趟中心",
    serviceRecords: "車輛履歷",
    accidentManagement: "事故管理",
    insuranceCenter: "保險中心",
    insurancePartners: "廠商管理",
    storage: "儲存空間",
    trafficMonitor: "流量監測",
    satelliteMonitor: "衛星犬監測",
    calendar: "車輛日曆",
    maintenanceNotifications: "保養通知",
    announcements: "公告管理",
    personalMessages: "個人訊息",
    payments: "費用管理",
    feedbacks: "意見反饋",
    marquee: "跑馬燈號",
    emergencyEvents: "緊急事件",
    driverHelperArticles: "\u53f8\u6a5f\u5e6b\u624b",
    loginSlogans: "\u6a19\u8a9e\u7ba1\u7406",

    loginHistory: "登入紀錄",
    bom: "BOM表",
    vehicleTypes: "車種管理",
    mailManagement: "寄信管理",
    hiringManagement: "招募管理"
  };

  const adminNavDepartments = [
    ["員工辦公室", ["home","mealOrdering"]],
    ["車商管理", ["insurancePartners"]],
    ["禮賓司機", ["heyPoints", "equipmentManagement", "drivers", "driverOnboarding", "driverOffboarding", "hiringManagement", "driverHelperArticles", "feedbacks"]],
    ["行控中心", ["boardManagement", "dispatchCenter", "driverReporting", "driverRoster", "vehicleLoans", "announcements", "personalMessages", "payments", "marquee"]],
    ["車輛事業", ["vehicleTypes", "vehicles", "vehicleInspections", "maintenanceManagement", "idleManagement", "fleetCases", "serviceRecords", "insuranceCenter", "accidentManagement", "emergencyEvents"]],
    ["系統管理", ["navigationManagement","adminUsers", "loginHistory", "mailManagement", "bom", "storage", "trafficMonitor", "satelliteMonitor"]]
  ];

  adminNavDepartments.find(([, keys]) => keys.includes("marquee"))?.[1].push("loginSlogans");

  const rootOnlyMenus=new Set(["navigationManagement","adminUsers","loginHistory","trafficMonitor"]);
  const sharedMenuPermissions={driverRoster:"driverReporting"};
  const employeeMenus=new Set(["officeSpace","home","mealOrdering","vehicleLoans"]);

  function adminPermissionCatalog() {
    return [
      ["maintenanceExceptionReview","審核保養異況","車輛事業"],
      ["vehicleLoanHistoryAll","查看全部車輛租借紀錄","行控中心"],
      ["vehicleLoans","車輛租借通知與管理","行控中心"],
      ["driverOffboardingApprove","退隊車輛部核准／結案","下線管理"],
      ["internalAnnouncements","內部公告發布","員工首頁"],
      ["internalCalendar","員工行事曆編輯","員工首頁"],
      ...adminNavDepartments.flatMap(([group,keys])=>keys
        .filter(key=>!rootOnlyMenus.has(key)&&!employeeMenus.has(key)&&!sharedMenuPermissions[key])
        .map(key=>[key,adminNavLabels[key],group])),
      ...["fleetOperations","calendar","maintenanceNotifications"].map(key=>[key,adminNavLabels[key],"車輛事業"]),
    ];
  }

  function permissionDirectory() {
    const departments=(state.data.staff_departments||[]).filter(row=>!row.deleted_at);
    const renderRow=([key,label,group],kind)=>`<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(group)}</td><td>${escapeHtml(kind)}</td>${departments.map(department=>`<td>${
      kind==="最高管理員"?"—":kind==="全體員工"?"開啟":adminPermissionEnabled(department.permissions,sharedMenuPermissions[key]||key,department.name)?"開啟":"關閉"
    }</td>`).join("")}</tr>`;
    const navRows=[renderRow(["officeSpace","空間","員工辦公室"],"全體員工"),...adminNavDepartments.flatMap(([group,keys])=>keys.map(key=>{
      const kind=rootOnlyMenus.has(key)?"最高管理員":employeeMenus.has(key)?"全體員工":sharedMenuPermissions[key]?"共用司機報班":"可設定";
      return renderRow([key,adminNavLabels[key],group],kind);
    }))];
    const sidebarKeys=new Set(adminNavDepartments.flatMap(([,keys])=>keys));
    const detailRows=adminPermissionCatalog().filter(([key])=>(!sidebarKeys.has(key)||employeeMenus.has(key))).map(item=>renderRow(item,"操作權限"));
    return `<div class="staff-permission-reference">
      <h3>下線管理分工</h3>
      <ul><li>禮賓事業部：案件明細、離職日期</li><li>行政部：借貸、應付薪資、二代健保</li><li>車輛事業部：停車、罰單、維修、洗車；另需核准／結案權限</li><li>最高管理員：全部操作</li></ul>
    </div><div class="staff-permission-table" tabindex="0" aria-label="選單及部門權限清單"><table>
      <thead><tr><th>選單／操作</th><th>側欄分類</th><th>開放方式</th>${departments.map(row=>`<th>${escapeHtml(row.name)}</th>`).join("")}</tr></thead>
      <tbody>${navRows.join("")}${detailRows.join("")}</tbody>
    </table></div>`;
  }

  function groupedAdminNav(nav) {
    const byKey = Object.fromEntries(nav.map((item) => [item[0], item]));
    const configured=state.navigation?.config?.groups,groups=Array.isArray(configured)?configured.map(g=>[g.title,[...g.keys]]):adminNavDepartments;
    if (!groups.some(([, keys]) => keys.includes('driverOffboarding'))) {
      const group = groups.find(([, keys]) => keys.includes('driverOnboarding'));
      if (group) group[1].splice(group[1].indexOf('driverOnboarding') + 1, 0, 'driverOffboarding');
    }
    if(!groups.some(([,keys])=>keys.includes('accidentManagement'))){const g=groups.find(([,keys])=>keys.includes('insuranceCenter'));if(g)g[1].splice(g[1].indexOf('insuranceCenter')+1,0,'accidentManagement');}
    const seen=new Set(groups.flatMap(g=>g[1]));const missing=nav.map(x=>x[0]).filter(k=>!seen.has(k));
    return [...groups,...(missing.length?[['其他功能',missing]]:[])].map(([department, keys]) => {
      const items = keys.map((key) => byKey[key]).filter(Boolean);
      if (!items.length) return "";
      return `<section class="nav-group">
        <div class="nav-group-title"><span>${escapeHtml(department)}</span></div>
        <div class="nav-group-items">${items.map(([key, text, icon]) => `${key==='home'?`<button class="nav-btn ${state.adminView==='officeSpace'?'active':''}" type="button" data-office-design data-admin-view="officeSpace" title="空間"><span class="nav-icon" aria-hidden="true">◈</span><span class="nav-label">空間</span></button>`:""}<button class="nav-btn ${state.adminView === key ? "active" : ""}" data-admin-view="${key}" title="${escapeHtml(state.navigation?.config?.labels?.[key]||adminNavLabels[key]||text)}"><span class="nav-icon">${icon}</span><span class="nav-label">${escapeHtml(state.navigation?.config?.labels?.[key]||adminNavLabels[key]||text)}</span>${adminNavPending(key)?`<b class="nav-unread-badge">${adminNavPending(key)}</b>`:""}</button>`).join("")}</div>
      </section>`;
    }).join("");
  }

  function currentAdminChatId() {
    return state.adminProfile?.is_super_admin?"super-admin":state.adminProfile?.id || "super-admin";
  }

  function currentAdminChatName() {
    return state.adminProfile?.name || "最高管理員";
  }

  function adminChatSummary() {
    const me = currentAdminChatId();
    const summary = new Map();
    for (const item of state.data.admin_chat_messages || []) {
      const sender = String(item.sender_id || ""), receiver = String(item.receiver_id || "");
      const id = sender === me ? receiver : receiver === me ? sender : "";
      if (!id || id === me) continue;
      const row = summary.get(id) || { last: null, timestamp: 0, unread: 0 };
      const timestamp = Date.parse(item.created_at) || 0;
      if (!row.last || timestamp >= row.timestamp) { row.last = item; row.timestamp = timestamp; }
      if (receiver === me && !item.read_at) row.unread++;
      summary.set(id, row);
    }
    for (const group of state.data.admin_chat_groups || []) {
      summary.set(`group:${group.id}`, {last:group.last_message || null, timestamp:Date.parse(group.last_message?.created_at || group.created_at) || 0, unread:Number(group.unread_count || 0)});
    }
    return summary;
  }

  function adminChatContacts(summary = adminChatSummary()) {
    const me = currentAdminChatId();
    const users = (state.data.admin_users || []).filter(user => user.active !== false && user.id && user.id !== me);
    if (me !== "super-admin") users.push({ id: "super-admin", name: "最高管理員", active: true });
    users.push(...(state.data.admin_chat_groups || []).map(group=>({id:`group:${group.id}`,name:group.name,is_group:true})));
    return users.sort((a,b) => (summary.get(b.id)?.timestamp || 0) - (summary.get(a.id)?.timestamp || 0)
      || String(a.name || "").localeCompare(String(b.name || ""), "zh-Hant") || String(a.id).localeCompare(String(b.id)));
  }

  function adminChatAvatar(id) {
    if (String(id).startsWith("group:")) return `<span class="admin-chat-avatar admin-chat-group-avatar" aria-hidden="true">${iconSvg("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0")}</span>`;
    const user = id === "super-admin" ? { id, name: "最高管理員" } : (state.data.admin_users || []).find(user => user.id === id) || { name: adminChatContactName(id) };
    return `<span class="admin-chat-avatar">${staffAvatar(user)}</span>`;
  }

  function adminChatCurrentMarkup() {
    const id = state.adminChatContactId;
    const group = (state.data.admin_chat_groups || []).find(group=>`group:${group.id}`===id);
    return `${id ? adminChatAvatar(id) : ""}<strong data-admin-chat-current-name>${escapeHtml(id ? adminChatContactName(id) : "請選擇聯絡人")}</strong>${group ? `<button type="button" class="admin-chat-members-btn" data-action="admin-chat-group-members">成員 ${(Array.isArray(group.member_ids)?group.member_ids:[]).length}</button>` : ""}`;
  }

  function adminChatMessages(contactId = state.adminChatContactId) {
    const me = currentAdminChatId();
    if (String(contactId).startsWith("group:")) return (state.data.admin_chat_group_messages || []).filter(item=>`group:${item.group_id}`===contactId).sort((a,b)=>Number(a.seq)-Number(b.seq));
    return (state.data.admin_chat_messages || [])
      .filter((item) => {
        const sender = String(item.sender_id || "");
        const receiver = String(item.receiver_id || "");
        return (sender === me && receiver === contactId) || (sender === contactId && receiver === me);
      })
      .sort((a, b) => String(a.created_at || "").localeCompare(String(b.created_at || "")));
  }

  function chatGivenName(id){const name=adminChatContactName(id);if(name==='未命名')return '夥伴';if(id==='super-admin')return '管理員';if(/^[\u3400-\u9fff]{2,6}$/.test(name))return name.slice(['歐陽','司馬','上官','諸葛','司徒','司空'].some(prefix=>name.startsWith(prefix))?2:1);return name;}
  function chatReadReceipt(item,groupId){if(String(item.sender_id)!==currentAdminChatId())return '';if(!groupId)return item.read_at?'<span class="chat-read-receipt">已讀</span>':'';const names=(state.chatGroupReaders?.[groupId]||[]).filter(row=>row.user_id!==item.sender_id&&Number(row.last_read_seq)>=Number(item.seq)).map(row=>chatGivenName(row.user_id));return names.length?'<span class="chat-read-receipt">已讀 · '+names.map(escapeHtml).join('、')+'</span>':'';}
  function paintChatMentions(input){let popup=document.querySelector('[data-chat-mentions]');popup?.remove();if(!state.adminChatContactId.startsWith('group:'))return;const match=input.value.slice(0,input.selectionStart).match(/@([^@\s]{0,20})$/);if(!match)return;const group=(state.data.admin_chat_groups||[]).find(row=>'group:'+row.id===state.adminChatContactId);const ids=(Array.isArray(group?.member_ids)?group.member_ids:[]).filter(id=>id!==currentAdminChatId()&&adminChatContactName(id).includes(match[1]));if(!ids.length)return;popup=document.createElement('div');popup.dataset.chatMentions='';popup.className='chat-mention-menu';popup.setAttribute('role','listbox');popup.innerHTML=ids.map(id=>'<button type="button" data-chat-mention="'+escapeHtml(id)+'">'+escapeHtml(adminChatContactName(id))+'</button>').join('');input.closest('form').append(popup);popup.onclick=event=>{const b=event.target.closest('[data-chat-mention]');if(!b)return;const id=b.dataset.chatMention,end=input.selectionStart,start=end-match[0].length,text='@'+chatGivenName(id)+' ';input.setRangeText(text,start,end,'end');state.adminChatDraft=input.value;state.chatMentions=[...new Set([...(state.chatMentions||[]),id])];popup.remove();input.focus();};}

  function adminChatMessagesMarkup(contactId = state.adminChatContactId) {
    const messages = contactId ? adminChatMessages(contactId) : [];
    const errorMarkup=state.adminChatError?`<div class="admin-chat-load-error" role="status">${escapeHtml(state.adminChatError)}</div>`:"";
    if (!contactId) return `<div class="admin-chat-empty">請先選擇聯絡人</div>`;
    if (!messages.length) return errorMarkup+`<div class="admin-chat-empty">尚無訊息</div>`;
    const groupId = String(contactId).startsWith("group:") ? contactId.slice(6) : "";
    return errorMarkup+`${groupId && state.adminChatGroupMore?.[groupId] ? '<button type="button" class="admin-chat-history" data-action="admin-chat-group-history">載入更早的訊息</button>' : ''}` + messages.map((item) => {
      const mine = String(item.sender_id || "") === currentAdminChatId();
      return `<article class="admin-chat-bubble ${mine ? "is-mine" : "is-other"}">
        ${adminChatAvatar(String(item.sender_id || ""))}<div class="admin-chat-bubble-copy"><small>${escapeHtml(mine ? "我" : adminChatContactName(item.sender_id))} · ${escapeHtml(formatDateTime(item.created_at))}</small>
        <p class="${(item.mention_ids||[]).includes(currentAdminChatId())?"mentions-me":""}">${escapeHtml(item.message || "")}</p>${chatReadReceipt(item,groupId)}</div>
      </article>`;
    }).join("");
  }

  function adminChatContactMessages(contactId) {
    return adminChatMessages(contactId);
  }

  function adminChatContactUnread(contactId, summary = adminChatSummary()) {
    return summary.get(contactId)?.unread || 0;
  }

  function adminChatContactPreview(contactId, summary = adminChatSummary()) {
    const last = summary.get(contactId)?.last;
    if (!last) return { text: "尚無訊息", time: "" };
    return { text: `${String(last.sender_id || "") === currentAdminChatId() ? "你：" : ""}${last.message || ""}`, time: Number.isFinite(Date.parse(last.created_at))?new Date(last.created_at).toLocaleTimeString("zh-TW",{timeZone:"Asia/Taipei",hour:"2-digit",minute:"2-digit",hour12:false}):"" };
  }

  function adminChatContactsMarkup(contacts = adminChatContacts(), selectedId = state.adminChatContactId) {
    if (!contacts.length) return `<div class="admin-chat-contacts-empty">尚無聯絡人</div>`;
    const summary = adminChatSummary();
    return contacts.map(user => {
      const preview = adminChatContactPreview(user.id, summary);
      const unread = adminChatContactUnread(user.id, summary);
      return `<button type="button" class="admin-chat-contact ${user.id === selectedId ? "is-active" : ""}" data-admin-chat-contact-button="${escapeHtml(user.id)}" aria-pressed="${user.id === selectedId}">
        ${adminChatAvatar(user.id)}
        <span class="admin-chat-contact-copy"><strong>${escapeHtml(user.name || "未命名")}</strong><small>${escapeHtml(preview.text)}</small></span>
        <span class="admin-chat-contact-meta"><time>${escapeHtml(preview.time)}</time>${unread ? `<b aria-label="${unread} 則未讀">${unread > 99 ? "99+" : unread}</b>` : ""}</span>
      </button>`;
    }).join("");
  }

  function syncAdminChatViewport() {
    if (!state.adminChatOpen || !window.matchMedia("(max-width: 700px)").matches) return;
    document.documentElement.style.setProperty("--chat-viewport-height", `${window.visualViewport?.height || window.innerHeight}px`);
    document.documentElement.style.setProperty("--chat-viewport-top", `${window.visualViewport?.offsetTop || 0}px`);
  }

  function updateAdminChatDom() {
    syncAdminChatViewport();
    const unread = adminUnreadChatCount();
    const badge = document.querySelector(".admin-chat-fab b");
    const fab = document.querySelector(".admin-chat-fab");
    if (fab) {
      if (unread && !badge) fab.insertAdjacentHTML("beforeend", `<b>${unread > 99 ? "99+" : unread}</b>`);
      else if (unread && badge) badge.textContent = unread > 99 ? "99+" : String(unread);
      else badge?.remove();
    }
    const box = document.querySelector("[data-admin-chat-messages]");
    if (box) {
      const nearBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 30;
      const markup = adminChatMessagesMarkup();
      if (box.chatMarkup !== markup) { box.innerHTML = markup; box.chatMarkup = markup; }
      if (nearBottom) box.scrollTop = box.scrollHeight;
    }
    const contactsBox = document.querySelector("[data-admin-chat-contacts]");
    if (contactsBox) {
      const markup = adminChatContactsMarkup();
      if (contactsBox.chatMarkup !== markup) { contactsBox.innerHTML = markup; contactsBox.chatMarkup = markup; }
    }
    const contactTitle = document.querySelector("[data-admin-chat-current]");
    if (contactTitle) {
      const markup = adminChatCurrentMarkup();
      if (contactTitle.chatMarkup !== markup) { contactTitle.innerHTML = markup; contactTitle.chatMarkup = markup; }
    }
    const form=document.querySelector('#adminChatForm');if(form){const enabled=!!state.adminChatContactId;form.querySelector('input').disabled=!enabled;form.querySelector('[type=submit]').disabled=!enabled||form.dataset.sending==='true';}
    document.querySelector(".admin-chat-widget")?.classList.toggle("is-conversation", Boolean(state.adminChatMobileConversation));
  }

  function loadAdminChat() {
    if(adminChatLoadSession!==state.apiSession){adminChatLoadSession=state.apiSession;adminChatLoadPromise=null;state.adminChatContactId="";state.adminChatDraft="";state.chatNotificationInitialized=false;state.chatSince="";state.chatDirectoryAt=0;state.chatMentions=[];state.chatGroupCursors={};state.chatGroupReaders={};state.feedbackPending=0;state.loanPending=undefined;state.data.admin_chat_messages=[];state.data.admin_chat_groups=[];state.data.admin_chat_group_messages=[];}
    if (!adminChatLoadPromise) {const pending=fetchAdminChat().finally(() => {if(adminChatLoadPromise===pending)adminChatLoadPromise = null;});adminChatLoadPromise=pending;}
    return adminChatLoadPromise;
  }

  async function fetchAdminChat() {
    if (!state.admin || !state.apiSession) return;
    const loanCountVersion=state.loanCountVersion||0;
    const session = state.apiSession;
    const contactId = state.adminChatContactId || "";
    const oldMessages=new Set((state.data.admin_chat_messages||[]).map(item=>item.id));
    const oldGroupMessages=new Set((state.data.admin_chat_groups||[]).map(group=>group.last_message?.id));
    let result;const payload={group_after:contactId.startsWith("group:")?state.chatGroupCursors?.[contactId.slice(6)]||0:0,group_id:contactId.startsWith("group:")?contactId.slice(6):"",since:state.chatSince||"",directory:!state.chatDirectoryAt||Date.now()-state.chatDirectoryAt>300000};
    try{result=await apiRequest("load_admin_chat",payload);}catch(error){if(payload.group_id&&/群組.*成員|群組.*不存在/.test(error.message||"")){state.adminChatContactId="";result=await apiRequest("load_admin_chat",{...payload,group_id:""});}else throw error;}
    if (state.apiSession !== session) return;
    if (result.admin_users) {
      state.chatDirectoryAt=Date.now();
      const existing = new Map((state.data.admin_users || []).map(user => [user.id, user]));
      const directory = result.admin_users.map(user => ({ ...existing.get(user.id), ...user }));
      if (adminCan("super")) {
        const ids = new Set(directory.map(user => user.id));
        directory.push(...[...existing.values()].filter(user => !ids.has(user.id)));
      }
      state.data.admin_users = directory;
    }
    if(state.chatNotificationInitialized){
      const incoming=(result.admin_chat_messages||[]).filter(item=>!oldMessages.has(item.id)&&item.receiver_id===currentAdminChatId()&&!item.read_at);
      for(const group of result.admin_chat_groups||[])if(group.last_message&&group.last_message.sender_id!==currentAdminChatId()&&!oldGroupMessages.has(group.last_message.id)&&group.unread_count>0)incoming.push({...group.last_message,sender_name:group.name});
      for(const item of incoming.slice(-3))if("Notification"in window&&Notification.permission==="granted"&&(!document.hasFocus()||!state.adminChatOpen)){const alert=new Notification(item.sender_name||"HEYCAR 新訊息",{body:String(item.message||item.content||"您有新的對話").slice(0,120),tag:"heycar-chat-"+item.id,icon:"/assets/heycar-favicon.png"});alert.onclick=()=>{window.focus();state.adminChatOpen=true;render();alert.close();};}
    }
    state.feedbackPending=Number(result.feedback_count||0);
    const feedbackButton=document.querySelector('[data-admin-view="feedbacks"]');if(feedbackButton){feedbackButton.querySelector('.nav-unread-badge')?.remove();if(state.feedbackPending)feedbackButton.insertAdjacentHTML('beforeend','<b class="nav-unread-badge">'+state.feedbackPending+'</b>');}
    if(result.vehicle_loan_count!=null&&loanCountVersion===(state.loanCountVersion||0))state.loanPending=Number(result.vehicle_loan_count||0);
    const loanButton=document.querySelector('[data-admin-view="vehicleLoans"]');if(loanButton){loanButton.querySelector('.nav-unread-badge')?.remove();if(adminNavPending('vehicleLoans'))loanButton.insertAdjacentHTML('beforeend','<b class="nav-unread-badge">'+adminNavPending('vehicleLoans')+'</b>');}
    state.chatNotificationInitialized=true;
    state.data.admin_chat_messages = result.incremental?[...new Map([...(state.data.admin_chat_messages||[]),...(result.admin_chat_messages||[])].map(row=>[row.id,row])).values()]:result.admin_chat_messages||[];
    if(result.snapshot_at)state.chatSince=result.snapshot_at;
    if(Array.isArray(result.admin_chat_groups))state.data.admin_chat_groups = result.admin_chat_groups;
    if (result.group_id) {
      state.chatGroupReaders={...state.chatGroupReaders,[result.group_id]:result.group_readers||[]};
      state.chatGroupCursors={...state.chatGroupCursors,[result.group_id]:Math.max(state.chatGroupCursors?.[result.group_id]||0,...(result.group_messages||[]).map(row=>Number(row.seq)))};
      const existing = state.data.admin_chat_group_messages || [];
      const hadOlder = existing.some(item=>item.group_id===result.group_id && Number(item.seq)<Number(result.group_messages?.[0]?.seq || 0));
      state.data.admin_chat_group_messages = [...new Map([...existing,...(result.group_messages || [])].map(item=>[item.id,item])).values()];
      if (!hadOlder&&!result.group_incremental) state.adminChatGroupMore = {...state.adminChatGroupMore,[result.group_id]:result.group_has_more};
    }
    if (!state.adminChatContactId) state.adminChatContactId = adminChatContacts()[0]?.id || "";
    state.adminChatError = "";
    document.title=adminUnreadChatCount()?"("+adminUnreadChatCount()+") HEYCAR 新訊息":"heycar 亞菲得";
  }

  function adminUnreadChatCount() {
    const me = currentAdminChatId();
    return (state.data.admin_chat_messages || []).filter((item) =>
      String(item.receiver_id || "") === me && !item.read_at
    ).length + (state.data.admin_chat_groups || []).reduce((count,group)=>count + Number(group.unread_count || 0),0);
  }

  async function markAdminChatRead(contactId = state.adminChatContactId) {
    if (!contactId || !hasApi || !state.apiSession) return;
    if (String(contactId).startsWith("group:")) {
      const group = (state.data.admin_chat_groups || []).find(group=>`group:${group.id}`===contactId);
      const through = Math.max(0,...adminChatMessages(contactId).map(item=>Number(item.seq)));
      if (!through || !group?.unread_count) return;
      await apiRequest("mark_admin_group_read",{group_id:contactId.slice(6),through_seq:through});
      // A newer refresh may have arrived while the read request was in flight.
      const current = (state.data.admin_chat_groups || []).find(item=>item.id===group.id);
      if (current && Number(current.last_message?.seq || 0)<=through) current.unread_count=0;
      return;
    }
    await apiRequest("mark_admin_chat_read", { contact_id: contactId });
    (state.data.admin_chat_messages || []).forEach((item) => {
      if (String(item.sender_id || "") === contactId && String(item.receiver_id || "") === currentAdminChatId()) item.read_at = item.read_at || now();
    });
  }

  function adminChatContactName(id) {
    if (String(id).startsWith("group:")) return (state.data.admin_chat_groups || []).find(group=>`group:${group.id}`===id)?.name || "群組";
    if (id === "super-admin") return "最高管理員";
    return (state.data.admin_users || []).find((user) => user.id === id)?.name || "未命名";
  }

  async function loadAdminGroupConversation(contactId, older = false) {
    const session = state.apiSession, groupId = contactId.slice(6);
    const existing = adminChatMessages(contactId);
    const before = older && existing.length ? Number(existing[0].seq) : 0;
    const result = await apiRequest("load_admin_group_messages",{group_id:groupId,before_seq:before,after_seq:older?0:state.chatGroupCursors?.[groupId]||0});
    if(state.apiSession===session){state.chatGroupReaders={...state.chatGroupReaders,[groupId]:result.readers||[]};if(!older)state.chatGroupCursors={...state.chatGroupCursors,[groupId]:Math.max(state.chatGroupCursors?.[groupId]||0,...(result.messages||[]).map(row=>Number(row.seq)))};}
    if (state.apiSession !== session) return;
    const rows = [...(state.data.admin_chat_group_messages || []).filter(item=>older || result.incremental || item.group_id!==groupId),...(result.messages || [])];
    state.data.admin_chat_group_messages = [...new Map(rows.map(item=>[item.id,item])).values()];
    if(!result.incremental)state.adminChatGroupMore = {...state.adminChatGroupMore,[groupId]:result.has_more};
  }

  function openAdminChatGroupEditor() {
    const users = adminChatContacts().filter(user=>!user.is_group);
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `<section class="modal admin-chat-group-editor" role="dialog" aria-modal="true" aria-labelledby="chatGroupTitle"><div class="modal-title"><div><small>邀請同事一起討論</small><h3 id="chatGroupTitle">建立群組</h3></div><button type="button" class="ghost-btn" data-close-modal aria-label="關閉建立群組">×</button></div><form id="adminChatGroupForm"><div class="modal-form-body"><label class="chat-group-name">群組名稱<input name="name" required maxlength="60" placeholder="例如：機場接送調度"></label><p>你會自動加入，請再選擇 1 至 29 位同事。</p><label class="chat-group-search">搜尋同事<input type="search" data-chat-group-search placeholder="輸入姓名或分機"></label><fieldset class="chat-group-choices"><legend>選擇成員</legend>${users.map(user=>`<label data-group-person="${escapeHtml(`${user.name || ''} ${user.extension || ''}`)}"><input type="checkbox" name="member_ids" value="${escapeHtml(user.id)}">${adminChatAvatar(user.id)}<span>${escapeHtml(user.name)}<small>分機 ${escapeHtml(user.extension || '—')}</small></span></label>`).join('')}</fieldset><p class="error" data-group-error role="alert" hidden></p></div><div class="modal-actions"><button class="ghost-btn" type="button" data-close-modal>取消</button><button class="primary-btn" type="submit">建立群組</button></div></form></section>`;
    document.body.appendChild(modal);
    modal.querySelector('[name="name"]')?.focus();
  }

  async function submitAdminChatGroup(form) {
    if (form.dataset.saving || !form.reportValidity()) return;
    const fields = new FormData(form), ids = fields.getAll("member_ids"), errorBox = form.querySelector("[data-group-error]");
    errorBox.hidden=true;
    if (!ids.length || ids.length>29) { errorBox.textContent="請選擇 1 至 29 位同事"; errorBox.hidden=false; return; }
    const button = form.querySelector('[type="submit"]');
    form.dataset.saving="true"; button.disabled=true; button.textContent="正在建立…";
    try {
      const result = form.dataset.groupId ? {group_id:form.dataset.groupId} : await apiRequest("create_admin_chat_group",{name:String(fields.get("name") || '').trim(),member_ids:ids});
      form.dataset.groupId=result.group_id;
      state.adminChatContactId=`group:${result.group_id}`;
      state.adminChatOpen=true; state.adminChatMobileConversation=true; state.adminChatDraft="";
      await loadAdminChat(); await loadAdminGroupConversation(state.adminChatContactId);
      if (!(state.data.admin_chat_groups || []).some(group=>group.id===result.group_id)) await fetchAdminChat();
      form.closest(".modal-backdrop").remove();
      render();
    } catch(error) { errorBox.textContent=String(error.message || error); errorBox.hidden=false; }
    finally { delete form.dataset.saving; button.disabled=false; button.textContent="建立群組"; }
  }

  document.addEventListener("click",async event=>{if(!event.target.closest("[data-enable-browser-notifications]"))return;if(!("Notification"in window)){await showAlert("此瀏覽器不支援通知，仍會顯示頁籤未讀數。","瀏覽器通知");return;}const result=await Notification.requestPermission();await showAlert(result==="granted"?"已開啟。保持網站開啟，新訊息會透過瀏覽器通知顯示。":"未取得通知權限，請在瀏覽器網站設定中允許通知。","瀏覽器通知");});
  function adminChatWidget() {
    if (!state.admin) return "";
    const unread = adminUnreadChatCount();
    const fab = `<button class="admin-chat-fab" type="button" data-action="toggle-admin-chat" aria-label="開啟即時對話"><span>💬</span>${unread ? `<b>${unread > 99 ? "99+" : unread}</b>` : ""}</button>`;
    if (!state.adminChatOpen) return `<section class="admin-chat-widget" aria-label="即時對話">${fab}</section>`;
    syncAdminChatViewport();
    const contacts = adminChatContacts();
    const selectedId = state.adminChatContactId || contacts[0]?.id || "";
    if (!state.adminChatContactId && selectedId) state.adminChatContactId = selectedId;
    const emojis = ["😀", "😄", "👍", "🙏", "✅", "❤️", "🚗", "✈️", "🔥"];
    return `<section class="admin-chat-widget ${state.adminChatMobileConversation ? "is-conversation" : ""} ${state.adminChatOpen ? "is-open" : ""}" aria-label="即時對話">
      ${fab}
      <div class="admin-chat-panel">
        <header class="admin-chat-head">
          <button class="ghost-btn" type="button" data-enable-browser-notifications title="啟用瀏覽器新訊息通知">🔔 通知</button><div class="admin-chat-identity">${adminChatAvatar(currentAdminChatId())}<div><strong>即時對話</strong><small>${escapeHtml(currentAdminChatName())}</small></div></div>
          <button class="ghost-btn icon-btn" type="button" data-action="toggle-admin-chat" aria-label="關閉對話">×</button>
        </header>
        <div class="admin-chat-layout">
          <aside class="admin-chat-contacts" aria-label="聯絡人">
            <div class="admin-chat-contacts-title"><strong>聯絡人與群組</strong><button type="button" class="admin-chat-new-group" data-action="create-admin-chat-group">＋ 建立群組</button></div>
            <div class="admin-chat-contact-list" data-admin-chat-contacts>${adminChatContactsMarkup(contacts, selectedId)}</div>
          </aside>
          <section class="admin-chat-conversation">
            <div class="admin-chat-conversation-head"><button class="admin-chat-back" type="button" data-action="admin-chat-contacts" aria-label="返回聯絡人">‹</button><div class="admin-chat-current" data-admin-chat-current>${adminChatCurrentMarkup()}</div><span class="admin-chat-live">即時</span></div>
            <div class="admin-chat-messages" data-admin-chat-messages>
              ${adminChatMessagesMarkup(selectedId)}
            </div>
            <form id="adminChatForm" class="admin-chat-compose">
              <input name="message" maxlength="2000" aria-label="聊天訊息" value="${escapeHtml(state.adminChatDraft || "")}" placeholder="輸入訊息..." autocomplete="off" ${selectedId ? "" : "disabled"}>
              <button class="ghost-btn admin-chat-emoji-btn" type="button" data-action="toggle-admin-chat-emoji">😊</button>
              <button class="primary-btn" type="submit" ${selectedId ? "" : "disabled"}>送出</button>
              ${state.adminChatEmojiOpen ? `<div class="admin-chat-emoji-pop">${emojis.map((emoji) => `<button type="button" data-admin-chat-emoji="${emoji}">${emoji}</button>`).join("")}</div>` : ""}
            </form>
          </section>
        </div>
      </div>
    </section>`;
  }

  function mountOfficeTodos(){
    const root=document.getElementById('officeTodosRoot'),identity=state.apiSession;if(!root)return;
    root.innerHTML='<button class="office-todo-count" type="button" disabled aria-label="正在取得待辦數量"><span>待我處理</span><strong>…</strong></button>';
    ensureOptionalLibrary('office').then(()=>{if(root.isConnected&&state.apiSession===identity)window.HeycarOfficeTodos.mount(root,{api:apiRequest,identity,escapeHtml});}).catch(error=>{
      if(!root.isConnected)return;root.innerHTML='<button class="office-todo-count" type="button" aria-label="待辦載入失敗，點選重試" title="'+escapeHtml(error.message)+'"><span>待我處理</span><strong>—</strong></button>';root.querySelector('button').onclick=mountOfficeTodos;
    });
  }
  // Staff office space: lazy loaded, local seating preferences, existing feature permissions.
  async function openAdminStaffConversation(id){
    if(!state.admin||!id)return;
      state.adminChatContactId = id;
      state.adminChatOpen = true;
      state.adminChatMobileConversation = true;
      state.adminChatError = "";
      render();
      try { await loadAdminChat(); await markAdminChatRead(); } catch(error) { state.adminChatError = `即時通訊載入失敗：${error.message || error}`; }
      updateAdminChatDom();
      if (!window.matchMedia("(max-width: 700px)").matches) document.querySelector('#adminChatForm input')?.focus();
  }
  async function openOfficeMail(onStatus,pendingOnly=false){
    if(!state.admin||!adminCan('mailManagement'))return;
    const existing=document.querySelector('[data-office-mail-dialog]');if(existing){if(!existing.open)existing.showModal();return;}
    const owner=document.querySelector('#officeSpacePage .office3d-shell');if(!owner)return;
    const dialog=document.createElement('dialog');dialog.className='o-feature-dialog office-mail-dialog';dialog.dataset.officeMailDialog='';dialog.setAttribute('aria-label',pendingOnly?'送件托盤':'寄信管理');
    dialog.innerHTML='<header><h2>'+(pendingOnly?'送件托盤':'寄信管理')+'</h2><button type="button" data-office-mail-close aria-label="關閉寄信管理">×</button></header><div class="office-print-health"><p role="status" data-office-print-health>正在查詢列印站…</p><button type="button" data-office-print-refresh aria-label="更新列印站狀態">↻</button></div><div class="office-mail-toolbar"><div class="actions"><button type="button" data-office-mail-tab="pending">待列印</button><button type="button" data-office-mail-tab="shipments">寄件紀錄</button><button type="button" data-office-mail-tab="recipients">地址簿</button></div><div class="office-mail-search"><input type="search" data-office-mail-search placeholder="搜尋收件人、地址或寄件內容" aria-label="搜尋寄件資料"><button type="button" data-office-mail-refresh aria-label="重新整理寄件資料">↻</button></div></div><div class="o-feature-body" data-office-mail-rows>正在取得寄件資料…</div><footer><span data-office-mail-count></span><button type="button" data-office-mail-page="-1">上一頁</button><button type="button" data-office-mail-page="1">下一頁</button></footer>';
    owner.append(dialog);dialog.showModal();let tab=pendingOnly?'pending':'shipments',query='',page=1,busy=false;
    const done=()=>{dialog.close();dialog.remove();};dialog.addEventListener('cancel',e=>{e.preventDefault();done();});
    async function readPrinterStatus(){
      const label=dialog.querySelector('[data-office-print-health]');
      const refresh=dialog.querySelector('[data-office-print-refresh]');
      refresh.disabled=true;
      try{
        const result=await apiRequest('mail_print_list');
        if(!dialog.isConnected)return;
        const stations=(result.stations||[]).filter(station=>station.active);
        const online=stations.filter(station=>Date.now()-Date.parse(station.last_seen_at)<120000);
        const pending=(result.jobs||[]).filter(job=>job.status==='queued'||job.status==='claimed').length;
        label.textContent=stations.length?'列印站 '+online.length+'／'+stations.length+' 在線 · 最近 50 筆中待出單 '+pending+' 筆':'尚未配對列印站';
        onStatus?.(online.length?'online':stations.length?'offline':'unavailable');
      }catch{
        if(dialog.isConnected){label.textContent='無法取得列印站狀態，目前可使用本機列印';onStatus?.('unavailable');}
      }finally{refresh.disabled=false;}
    }
    void readPrinterStatus();
    function draw(){
      if(!dialog.isConnected)return;const key=tab==='recipients'?'mail_recipients':'mail_shipments';
      const rows=[...(state.data[key]||[])].filter(r=>tab!=='pending'||!r.printed_at).filter(r=>!query||[mailRecipientName(r),mailFullAddress(r),r.item_title,r.phone].some(v=>String(v||'').toLowerCase().includes(query))).sort((a,b)=>tab!=='recipients'?String(b.created_at||'').localeCompare(String(a.created_at||'')):mailRecipientName(a).localeCompare(mailRecipientName(b),'zh-Hant'));
      const pages=Math.max(1,Math.ceil(rows.length/20));page=Math.max(1,Math.min(page,pages));
      dialog.querySelector('[data-office-mail-rows]').innerHTML=rows.slice((page-1)*20,page*20).map(r=>'<article class="office-mail-row"><div><strong>'+escapeHtml(mailRecipientName(r))+'</strong><p>'+escapeHtml(r.item_title||'')+'</p><p>'+escapeHtml(mailFullAddress(r))+'</p><small>'+escapeHtml(tab==='shipments'?fmtDateTime(r.created_at):r.phone||'')+'</small></div><div class="actions"><button type="button" data-office-mail-print="label" data-id="'+escapeHtml(r.id)+'">A5 地址標籤</button><button type="button" data-office-mail-print="sticker" data-id="'+escapeHtml(r.id)+'">本機貼紙（橫式）</button>'+(tab!=='recipients'?'<button type="button" data-office-remote-mail="'+escapeHtml(r.id)+'">Xprint 遠端貼紙</button>':'')+'</div></article>').join('')||'<p class="o-feature-empty">沒有符合的寄件資料</p>';
      dialog.querySelector('[data-office-mail-count]').textContent=rows.length+' 筆 · '+page+' / '+pages;
      dialog.querySelectorAll('[data-office-mail-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.officeMailTab===tab)));
      dialog.querySelector('[data-office-mail-page="-1"]').disabled=page<=1;dialog.querySelector('[data-office-mail-page="1"]').disabled=page>=pages;
    }
    async function refresh(){const button=dialog.querySelector('[data-office-mail-refresh]');button.disabled=true;try{workspaceReady.delete('mailManagement');await ensureAdminWorkspaceData('mailManagement');draw();}catch(error){if(dialog.isConnected)dialog.querySelector('[data-office-mail-rows]').textContent=error.message||'寄件資料載入失敗';}finally{button.disabled=false;}}
    dialog.addEventListener('input',e=>{if(!e.target.matches('[data-office-mail-search]'))return;query=e.target.value.trim().toLowerCase();page=1;draw();});
    dialog.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();
      if(b.hasAttribute('data-office-mail-close'))return done();
      if(b.dataset.officeMailTab){tab=b.dataset.officeMailTab;page=1;draw();return;}
      if(b.dataset.officeMailPage){page+=Number(b.dataset.officeMailPage);draw();return;}
      if(b.hasAttribute('data-office-mail-refresh'))return refresh();
      if(b.hasAttribute('data-office-print-refresh'))return readPrinterStatus();
      if(b.dataset.officeRemoteMail){
        b.disabled=true;
        try{
          const printing=await ensureOptionalLibrary('mailPrint');
          if(dialog.isConnected)await printing.openShipment(b.dataset.officeRemoteMail,dialog,mailPrintOptions());
        }catch(error){if(dialog.isConnected)dialog.querySelector('[data-office-print-health]').textContent=error.message;}
        finally{b.disabled=false;}
        return;
      }
      if(!b.dataset.officeMailPrint||busy)return;const item=(state.data[tab==='recipients'?'mail_recipients':'mail_shipments']||[]).find(r=>r.id===b.dataset.id);if(!item)return;
      busy=true;b.disabled=true;dialog.close();
      try{const opened=b.dataset.officeMailPrint==='sticker'?printMailSticker(item):printMailLabel(item);if(!opened){dialog.remove();return;}if(dialog.isConnected)dialog.showModal();if(tab!=='recipients'&&!item.printed_at)await update('mail_shipments',item.id,{printed_at:now()});draw();}
      catch(error){dialog.close();await showAlert(error.message||'列印資料無法更新');if(dialog.isConnected)dialog.showModal();}
      finally{busy=false;b.disabled=false;}
    });
    try{await ensureAdminWorkspaceData('mailManagement');draw();}catch(error){if(dialog.isConnected)dialog.querySelector('[data-office-mail-rows]').textContent=error.message||'寄件資料載入失敗';}
  }
  let officeRoadCache;
  async function loadOfficeRoad() {
    const token=state.apiSession;
    if(officeRoadCache?.token===token&&Date.now()<officeRoadCache.until)return officeRoadCache.promise;
    const promise=apiRequest('office_moving_vehicles');
    officeRoadCache={token,until:Date.now()+5*60_000,promise};
    return promise;
  }
  let officeSpaceController=null,officeSpaceHost=null,officeSpaceMountId=0;
  function fitOfficeSpacePage(){const root=document.getElementById('officeSpacePage');if(root&&state.adminView==='officeSpace')root.style.height=Math.max(260,window.innerHeight-Math.max(0,root.getBoundingClientRect().top))+'px';}
  window.addEventListener('resize',fitOfficeSpacePage);
  function disposeOfficeSpace(){for(const d of document.querySelectorAll('[data-office-mail-dialog]')){d.close();d.remove();}officeSpaceMountId++;officeSpaceController?.dispose();officeSpaceController=null;officeSpaceHost=null;}
  async function mountOfficeSpacePage(){
    const root=document.getElementById('officeSpacePage');if(!state.admin||state.adminView!=='officeSpace'||!root||officeSpaceHost===root)return;
    disposeOfficeSpace();officeSpaceHost=root;const mountId=officeSpaceMountId,current=()=>officeSpaceHost===root&&root.isConnected&&state.admin&&state.adminView==='officeSpace'&&officeSpaceMountId===mountId;let controller;fitOfficeSpacePage();
    try{if(!document.getElementById('office3dStyle')){const link=document.createElement('link');link.id='office3dStyle';link.rel='stylesheet';link.href='./assets/office-3d.css?v=20261213-dayuan9';document.head.append(link);}
      const module=import('./assets/office-3d.mjs?v=20261213-cartrial1').then(office=>{
        if(current())void office.prepareScene().catch(()=>{});
        return office;
      });
      const [{mount},shared]=await Promise.all([module,apiRequest('office_space_load'),ensureAdminWorkspaceData('home')]);
      if(!current())return;
      const people=(state.data.admin_users||[]).filter(p=>p.active!==false).map(p=>({id:p.id,name:p.name,avatar_url:avatarProfiles.find(a=>a.actor_id===p.id&&a.actor_type==='admin')?.avatar_url||p.avatar_url||''})),me=currentAdminChatId();if(!people.some(p=>p.id===me))people.unshift({id:me,name:currentAdminChatName(),avatar_url:avatarProfiles.find(a=>a.actor_id===me&&a.actor_type==='admin')?.avatar_url||state.adminProfile?.avatar_url||(me==='super-admin'?'./assets/heycar-afide-logo.png':'')});
      const sharedPeople=(shared.people||[]).map(p=>({...p,active:true,avatar_url:people.find(x=>x.id===p.id)?.avatar_url||''}));for(const p of people)if(!sharedPeople.some(x=>x.id===p.id))sharedPeople.push(p);
      controller=await mount(root,{people:sharedPeople,me,sharedLayout:shared.layout,sharedRevision:shared.revision,sharedDecorations:shared.decorations,decorationsAvailable:shared.decorations_available,onSaveDecoration:payload=>apiRequest('office_desk_decor',payload),onSaveShared:payload=>apiRequest('office_space_save',payload),onLoadShared:()=>apiRequest('office_space_load'),announcements:state.data.staff_announcements||[],calendar:state.data.staff_calendar_events||[],shortcuts:Object.entries(adminNavLabels).filter(([key])=>['home','vehicleLoans'].includes(key)||adminCan(key)),onNavigate:key=>document.querySelector('[data-admin-view="'+CSS.escape(key)+'"]')?.click(),onLoadParking:()=>apiRequest('quick_loan_parking'),onLoadRoad:adminCan("satelliteMonitor")?loadOfficeRoad:null,onParkingOpen:async(vehicle,refresh)=>{await ensureOptionalLibrary('officeFeatures');if(!current())return;const ownId=state.adminProfile?.is_super_admin?'super-admin':state.adminProfile?.id,loan=(vehicle.loans||[]).find(l=>l.status==='approved'&&!l.actual_return_at&&new Date(l.borrow_at)<=new Date()&&(state.adminProfile?.is_super_admin||l.borrower===ownId));return window.HeycarOfficeFeatures.openQuick({api:apiRequest,isRoot:!!state.adminProfile?.is_super_admin,ownId,initialPlate:vehicle.plate_no,vehicleId:vehicle.id,initialMode:loan?'return':'borrow',onLoan:l=>{const old=(state.data.vehicle_loans||[]).find(x=>x.id===l.id);if(old)Object.assign(old,l);else (state.data.vehicle_loans ||= []).unshift(l);void refresh();},onClose:refresh});},onPrinter:adminCan('mailManagement')?openOfficeMail:null,onStatus:availability=>apiRequest('office_space_status',{availability}),onBoard:adminCan('boardManagement')?()=>document.querySelector('[data-admin-view=boardManagement]')?.click():null,onCalendar:()=>{document.querySelector('[data-admin-view=home]')?.click();document.querySelector('.staff-calendar')?.scrollIntoView({block:'start',behavior:'smooth'});},onAnnouncements:()=>{document.querySelector('[data-admin-view=home]')?.click();document.querySelector('.staff-notice-board')?.scrollIntoView({block:'start',behavior:'smooth'});},identity:'admin:'+me,canEdit:shared.can_edit===true,onChat:id=>{void openAdminStaffConversation(id);}});if(!current())controller?.dispose();else{officeSpaceController=controller;fitOfficeSpacePage();}
    }catch(error){if(!current())return;root.innerHTML='<p class="office-loading">辦公室載入失敗，請點選空間重試。</p>';officeSpaceHost=null;}
  }
  function adminHome() {
    const announcements = [...(state.data.staff_announcements || [])].sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.created_at).localeCompare(String(a.created_at)));
    const people = (state.data.admin_users || []).filter(user => user.active !== false);
    const me = currentAdminChatId();
    if (!people.some(user => user.id === me)) people.unshift({ ...state.adminProfile, id: me, name: me === "super-admin" ? "系統管理員" : currentAdminChatName() });
    if (!people.some(user => user.id === "super-admin")) people.push({ id: "super-admin", name: "系統管理員" });
    people.sort((a,b) => Number(b.id === me) - Number(a.id === me));
    const dateLabel = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", month: "long", day: "numeric", weekday: "long" }).format(new Date());
    return `<div class="staff-home">
      <header class="staff-welcome"><div><div class="staff-section-head"><h1>HEYCAR · 員工辦公室</h1></div><p>公司消息、團隊行程與同事聯繫，都在這裡。</p></div><div class="staff-welcome-widgets"><div class="office-favorites" id="officeFavoritesRoot" aria-label="我的最愛"></div><aside class="staff-office-weather"><div class="staff-weather-heading"><strong>台中市北區</strong><span>${escapeHtml(dateLabel)}</span></div><div data-office-weather>${officeWeatherMarkup()}</div></aside></div></header>
      <section class="staff-card staff-people"><div class="staff-section-head"><div><h2>我們的夥伴 <span class="staff-count">${people.length}</span></h2><p>點自己留小紙條，點同事開啟對話</p></div></div>
        <div class="staff-people-list">${people.map(staffPersonMarkup).join("")}</div>
      </section>
      <div class="staff-dashboard"><section class="staff-card staff-notice-board"><div class="staff-section-head"><div><h2>內部公告 <span class="staff-count">${announcements.length}</span></h2></div>${adminCan("internalAnnouncements") ? `<button class="staff-create" data-modal="staffAnnouncement">＋ 發布公告</button>` : `<span class="staff-read-label">員工閱覽</span>`}</div>
        <div class="staff-notices">${announcements.length ? announcements.map(staffNoticeRow).join("") : `<div class="staff-empty"><span class="staff-empty-icon">▤</span><strong>新的消息，從這裡開始</strong><p>內部公告會顯示在這裡。</p></div>`}</div>
      </section>${staffCalendar()}</div>
    </div>`;
  }

  let avatarSession = "", avatarProfiles = [];
  function ownProfileKey() {
    return state.admin ? (state.adminProfile?.is_super_admin ? "super-admin" : state.adminProfile?.id) : state.user?.id || state.partner?.id;
  }
  function ownAvatarButton() {
    const id=ownProfileKey(),type=state.admin?"admin":state.partner?"partner":"driver";
    const account=state.admin?{...(state.data.admin_users||[]).find(row=>row.id===id),...state.adminProfile}:state.user||state.partner||{};
    const profile=avatarProfiles.find(row=>row.actor_id===id&&row.actor_type===type);
    return '<button type="button" class="own-avatar-button" data-own-avatar aria-label="個人資料" title="個人資料">'+staffAvatar({id,name:account.name,avatar_type:type,systemAvatar:type==="driver",avatar_url:(type==="driver"?account.photo_url:profile?.avatar_url)||account.avatar_url||(state.admin?(state.data.admin_users||[]).find(row=>row.id===id)?.avatar_url:"")},true)+'</button>';
  }
  let avatarLoading=false;
  async function ensureOwnAvatar() {
    if(!state.apiSession||avatarSession===state.apiSession||avatarLoading||!hasApi)return;
    const token=state.apiSession;avatarLoading=true;
    if(avatarSession!==token)avatarProfiles=[];
    try {const result=await apiRequest("load_avatar_profiles");if(state.apiSession!==token)return;avatarProfiles=result.profiles||[];avatarSession=token;
      // Update the header only: do not erase an open calendar or unsaved selections.
      document.querySelectorAll('.topbar [data-own-avatar]').forEach(button=>{const template=document.createElement('template');template.innerHTML=ownAvatarButton();button.replaceWith(template.content.firstElementChild);});
    }catch(error){console.warn("Avatar loading deferred:",error.message);}finally{avatarLoading=false;if(state.apiSession&&state.apiSession!==token)void ensureOwnAvatar();}
  }

  function openOwnAvatar() {
    if(state.user&&!state.admin&&!state.partner){state.view="heyPoints";render();return;}
    const modal = document.createElement("div"); modal.className="modal-backdrop";
    modal.innerHTML='<section class="modal own-avatar-editor"><div class="modal-title"><h3>我的頭像</h3></div><div class="own-avatar-body">'+ownAvatarButton()+'<label>選擇照片<input data-own-avatar-file type="file" accept="image/png,image/jpeg,image/webp"></label><p>照片會自動裁成正方形並壓縮，顯示為圓形頭像。</p><p role="status" data-own-avatar-status></p></div><div class="modal-actions"><button class="ghost-btn" data-close-modal>關閉</button><button class="primary-btn" data-own-avatar-save disabled>儲存頭像</button></div></section>';
    document.body.appendChild(modal);
    let image = "";
    const status = modal.querySelector('[data-own-avatar-status]'), save=modal.querySelector('[data-own-avatar-save]'), file=modal.querySelector('[data-own-avatar-file]');
    file.addEventListener("change",async()=>{
      save.disabled=true; file.disabled=true;
      try {
        const selected=file.files?.[0];
        if (!selected || !["image/png","image/jpeg","image/webp"].includes(selected.type) || selected.size>10*1024*1024) throw new Error("請選擇 10 MB 內的 JPG、PNG、WebP 照片");
        status.textContent="正在壓縮照片…";image=await compressStaffAvatar(selected);
        modal.querySelector('.own-avatar-button').innerHTML=staffAvatar({name:"我",avatar_url:image});
        status.textContent="預覽已就緒，按儲存後生效";save.disabled=false;
      } catch(error) {status.textContent=error.message;} finally {file.disabled=false;}
    });
    save.addEventListener("click",async()=>{
      if(save.disabled)return;save.disabled=true;file.disabled=true;status.textContent="正在儲存…";
      try {const result=await apiRequest("save_own_avatar",{avatar_url:image});avatarProfiles=result.profiles||[];modal.remove();render();}
      catch(error){status.textContent=error.message;save.disabled=false;file.disabled=false;}
    });
  }

  function staffAvatar(user = {}, eager = false) {
    const isSuper = user.id === "super-admin";
    const profile = user.systemAvatar?null:avatarProfiles.find(row=>row.actor_id === user.id&&row.actor_type===(user.avatar_type||"admin"));
    const url = String(profile?.avatar_url || user.avatar_url || (isSuper ? "./assets/heycar-afide-logo.png" : ""));
    const safeUrl = isSuper || (url.startsWith("/")&&!url.startsWith("//")) || url.startsWith("./assets/") || /^https?:\/\//i.test(url) || /^data:image\/(png|jpeg|webp);base64,/i.test(url);
    const placeholder = '<svg class="avatar-placeholder" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="11" r="5"/><path d="M6 28v-2a10 10 0 0 1 20 0v2z"/></svg>';
    return `<span class="staff-avatar">${placeholder}${safeUrl ? `<img ${isSuper ? 'class="staff-super-avatar"' : ""} src="${escapeHtml(url)}" alt="${escapeHtml(user.name || "夥伴")}的頭像" loading="${eager ? "eager" : "lazy"}" onerror="this.remove()">` : ""}</span>`;
  }

  function staffNoticeAuthor(item) {
    const user = (state.data.admin_users || []).find(user => user.id === item.author_id);
    return user || { id: item.author_id, name: item.author_name || "管理員" };
  }

  function staffNoticeRow(item) {
    return `<article class="staff-notice staff-notice-compact ${item.pinned ? "is-pinned" : ""}"><div class="staff-notice-line"><span class="staff-category">公司消息</span><button class="staff-notice-title" data-staff-detail="staff_announcements:${escapeHtml(item.id)}" title="${escapeHtml(item.title)}">${item.pinned ? '<span class="staff-pin" aria-label="置頂">●</span>' : ""}${escapeHtml(item.title)}</button><span class="staff-notice-author" title="${escapeHtml(item.author_name || "管理員")}">${staffAvatar(staffNoticeAuthor(item))}</span></div><div class="staff-notice-bottom"><time>${escapeHtml(fmtDate(item.created_at))}</time>${adminCan("internalAnnouncements") ? rowActions("staffAnnouncement", "staff_announcements", item.id) : ""}</div></article>`;
  }

  function staffPersonMarkup(user) {
    const self = user.id === currentAdminChatId();
    const note = (state.data.staff_notes || []).find(item => item.owner_id === user.id)?.content || "";
    const extensionLabel = user.id === "super-admin" ? "系統帳號" : user.extension ? `分機 ${user.extension}` : "分機待同步";
    const actionLabel = self ? "設定我的小紙條" : `與${user.name}聊天`;
    return `<button class="staff-person ${self ? "is-self" : ""}" type="button" data-open-staff-chat="${escapeHtml(user.id)}" aria-label="${escapeHtml(actionLabel)}${note ? `，小紙條：${escapeHtml(note)}` : ""}"><span class="staff-avatar-wrap">${staffAvatar(user)}${note ? `<span class="staff-note" title="${escapeHtml(note)}"><span class="staff-note-viewport"><span class="staff-note-track"><span>${escapeHtml(note)}</span><span aria-hidden="true">${escapeHtml(note)}</span></span></span></span>` : self ? `<span class="staff-note is-placeholder">留個小紙條…</span>` : ""}</span><strong>${escapeHtml(user.name)}</strong><small>${self ? "你 · " : ""}${escapeHtml(extensionLabel)}</small></button>`;
  }

  function openStaffNoteEditor() {
    if (!state.admin) return;
    const ownerId = currentAdminChatId();
    const existing = (state.data.staff_notes || []).find(item => item.owner_id === ownerId)?.content || "";
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `<section class="modal staff-editor staff-note-editor" role="dialog" aria-modal="true" aria-labelledby="staffNoteTitle"><div class="modal-title"><div><small>與夥伴分享此刻的你</small><h3 id="staffNoteTitle">我的小紙條</h3></div><button type="button" class="staff-text-btn" data-close-modal aria-label="關閉小紙條">×</button></div><form id="staffNoteForm"><div class="staff-note-editor-body">${staffAvatar({ ...state.adminProfile, id: ownerId, name: currentAdminChatName() })}<label for="staffNoteContent">現在想說些什麼？</label><textarea id="staffNoteContent" name="content" maxlength="60" rows="3" placeholder="例如：下午在外開會，有事請留言">${escapeHtml(existing)}</textarea><div class="staff-note-help"><span>夥伴會在你的頭像旁看到這段話</span><span data-staff-note-count>${[...existing].length} / 60</span></div><p class="error" data-staff-note-error hidden></p></div><div class="modal-actions"><button class="ghost-btn" type="button" data-staff-note-clear>清除內容</button><button class="primary-btn" type="submit">分享小紙條</button></div></form></section>`;
    document.body.appendChild(modal);
    const form = modal.querySelector("form");
    const textarea = form.querySelector("textarea");
    textarea.addEventListener("input", () => { form.querySelector("[data-staff-note-count]").textContent = `${[...textarea.value].length} / 60`; });
    form.querySelector("[data-staff-note-clear]").addEventListener("click", () => { textarea.value = ""; textarea.dispatchEvent(new Event("input")); textarea.focus(); });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (form.dataset.saving === "true") return;
      const content = textarea.value.trim().replace(/\s+/g, " ");
      if ([...content].length > 60) return;
      form.dataset.saving = "true";
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      button.innerHTML = '<span class="save-spinner" aria-hidden="true"></span>儲存中…';
      try {
        const { data } = await apiRequest("set_staff_note", { content });
        state.data.staff_notes = [...(state.data.staff_notes || []).filter(item => item.owner_id !== ownerId), data];
        modal.remove();
        render();
      } catch(error) {
        const message = form.querySelector("[data-staff-note-error]");
        message.hidden = false;
        message.textContent = error.message || "儲存失敗，請再試一次";
      } finally { form.dataset.saving = "false"; button.disabled = false; button.textContent = "分享小紙條"; }
    });
    textarea.focus();
  }

  async function compressStaffAvatar(file) {
    const source = await createImageBitmap(file);
    const side = Math.min(source.width, source.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 160;
    canvas.getContext("2d").drawImage(source, (source.width-side)/2, (source.height-side)/2, side, side, 0, 0, 160, 160);
    source.close?.();
    return canvas.toDataURL("image/jpeg", 0.8);
  }

  function staffCalendar() {
    const month = state.staffMonth || today().slice(0, 7);
    const [year, monthNo] = month.split("-").map(Number);
    const firstDay = new Date(year, monthNo - 1, 1).getDay();
    const days = new Date(year, monthNo, 0).getDate();
    const events = [...(state.data.staff_calendar_events || [])].sort((a,b) => String(a.event_date).localeCompare(String(b.event_date)) || String(a.start_time || "").localeCompare(String(b.start_time || "")));
    const selected = state.staffDate?.startsWith(month) ? state.staffDate : today().startsWith(month) ? today() : `${month}-01`;
    const selectedEvents = events.filter(event => event.event_date === selected);
    const canEdit = adminCan("internalCalendar");
    const cells = Array.from({ length: firstDay }, () => `<div class="staff-day is-blank" aria-hidden="true"></div>`);
    for (let day = 1; day <= days; day++) {
      const date = `${month}-${String(day).padStart(2,"0")}`;
      const dayEvents = events.filter(event => event.event_date === date);
      cells.push(`<button type="button" class="staff-day ${date === selected ? "is-selected" : ""} ${date === today() ? "is-today" : ""}" data-staff-date="${date}" aria-label="${date}，${dayEvents.length}個行程" aria-pressed="${date === selected}"><span>${day}</span><span class="staff-day-dots">${dayEvents.slice(0,3).map(event=>`<i class="staff-dot-${escapeHtml(event.category || "meeting")}"></i>`).join("")}</span></button>`);
    }
    return `<section class="staff-card staff-calendar"><div class="staff-section-head"><div><h2>亞菲得行事曆</h2></div>${canEdit ? `<button class="staff-create" data-staff-new-event="${selected}">＋ 新增行程</button>` : `<span class="staff-read-label">員工閱覽</span>`}</div>
      <div class="staff-calendar-toolbar"><strong>${year} 年 ${monthNo} 月</strong><div><button type="button" class="staff-today-btn" data-staff-month="today">今天</button><button type="button" data-staff-month="-1" aria-label="上個月">‹</button><button type="button" data-staff-month="1" aria-label="下個月">›</button></div></div>
      <div class="staff-calendar-grid"><div class="staff-weekdays">${["日","一","二","三","四","五","六"].map(day=>`<span>${day}</span>`).join("")}</div><div class="staff-days">${cells.join("")}</div></div>
      <div class="staff-agenda"><div class="staff-agenda-head"><strong>${escapeHtml(selected.slice(5).replace("-", " / "))} 的行程</strong><small>${selectedEvents.length} 個行程</small></div>${selectedEvents.length ? selectedEvents.map(event=>`<article class="staff-event"><div class="staff-event-time">${event.start_time ? escapeHtml(event.start_time.slice(0,5)) : "全天"}<small>${event.end_time ? escapeHtml(event.end_time.slice(0,5)) : ""}</small></div><div class="staff-event-body"><button data-staff-detail="staff_calendar_events:${escapeHtml(event.id)}">${escapeHtml(event.title)}</button>${event.location ? `<p>${escapeHtml(event.location)}</p>` : ""}<small>${escapeHtml(({ meeting:"會議",event:"活動",reminder:"提醒" })[event.category] || "行程")}</small></div>${canEdit ? `<button class="staff-text-btn" data-modal="staffCalendarEvent" data-id="${escapeHtml(event.id)}">編輯</button>` : ""}</article>`).join("") : `<div class="staff-empty staff-empty-compact">當天沒有安排，留一點空間給新的計畫。</div>`}</div>
    </section>`;
  }

  function staffAnnouncementForm(item = {}) {
    return input("title", "公告標題", item.title, "text", true) + text("content", "公告內容", item.content) + checkbox("pinned", "置頂這則公告", item.pinned === true);
  }

  function staffCalendarEventForm(item = {}) {
    return input("title", "行程名稱", item.title, "text", true) + input("event_date", "日期", item.event_date || state.staffDate || today(), "date", true) + input("start_time", "開始時間（留空為全天）", item.start_time?.slice(0,5), "time") + input("end_time", "結束時間", item.end_time?.slice(0,5), "time") + select("category", "行程類型", item.category || "meeting", [["meeting","會議"],["event","活動"],["reminder","提醒"]]) + input("location", "地點", item.location) + text("content", "說明", item.content);
  }

  function openStaffDetail(tableName, id) {
    if (!state.admin || !["staff_announcements", "staff_calendar_events"].includes(tableName)) return;
    const item = (state.data[tableName] || []).find(row=>row.id === id);
    if (!item) return;
    const isNotice = tableName === "staff_announcements";
    const canEdit = adminCan(isNotice ? "internalAnnouncements" : "internalCalendar");
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `<div class="modal staff-editor"><div class="modal-title"><div><small>${isNotice ? "內部公告" : "亞菲得行事曆"}</small><h3>${escapeHtml(item.title)}</h3></div></div><div class="staff-detail-body">${!isNotice ? `<p class="staff-detail-date">${escapeHtml(item.event_date)} ${escapeHtml(item.start_time?.slice(0,5) || "全天")} ${escapeHtml(item.end_time ? `– ${item.end_time.slice(0,5)}` : "")}</p><p>${escapeHtml(item.location || "")}</p>` : ""}<p class="staff-detail-content">${escapeHtml(item.content)}</p><div class="staff-detail-author" title="${escapeHtml(item.author_name || "管理員")}">${staffAvatar(staffNoticeAuthor(item))}<time>${escapeHtml(fmtDate(item.created_at))}</time></div></div><div class="modal-actions"><button class="ghost-btn" data-close-modal>關閉</button>${canEdit ? rowActions(isNotice ? "staffAnnouncement" : "staffCalendarEvent", tableName, id) : ""}</div></div>`;
    document.body.appendChild(modal);
  }

  function renderAdmin() {
    const sidebarScroll = document.querySelector(".side-nav")?.scrollTop || 0;
    const sidebarOuterScroll = document.querySelector(".admin-sidebar")?.scrollTop || 0;
    const vehicleToolbarScroll = document.querySelector(".vehicle-toolbar-compact")?.scrollLeft || 0;
    const nav = [
      ["home", "首頁", "🏠", ""],
      ["adminUsers", "員工管理", "👥", "super"],
      ["loginHistory", "登入紀錄", "🕘", "super"],
      ["drivers", "駕駛管理", "👤", "drivers"],
      ["driverOnboarding", "上線管理", "🛫", "driverOnboarding"],
      ["driverOffboarding", "下線管理", "🛬", "driverOffboarding"],

      ["hiringManagement", "招募管理", "🧲", "hiringManagement"],
      ["vehicleTypes", "車種管理", "🚘", "vehicleTypes"],
      ["dispatchCenter", "派趟中心", "🧭", "dispatchCenter"],
      ["driverReporting", "司機報班", "🗓️", "driverReporting"],["driverRoster","司機班表","▦","driverReporting"],
      ["boardManagement","看板管理","📺","boardManagement"],
      ["heyPoints","點數管理","⭐","heyPoints"],
      ["equipmentManagement","安椅管理","💺","equipmentManagement"],
      ["vehicles", "車輛管理", "🚐", "vehicles"],
      ["vehicleInspections", "車輛檢查", "📷", "vehicleInspections"],
      ["fleetCases", "罰單管理", "🧾", "fleetCases"],
      ["maintenanceManagement", "保養管理", "🛠️", "maintenanceManagement"],
      ["idleManagement", "怠速管理", "⏱️", "idleManagement"],
      ["vehicleLoans", "車輛租借", "🔑", "vehicleLoans"],
      ["serviceRecords", "車輛履歷", "🚗", "serviceRecords"],
      ["accidentManagement", "事故管理", "🚧", "accidentManagement"],
      ["insuranceCenter", "保險中心", "🛡️", "insuranceCenter"],
      ["insurancePartners", "廠商管理", "🏢", "insurancePartners"],
      ["mealOrdering","訂購便當","🍱",""],["navigationManagement","排序管理","↕","super"],
      ["storage", "儲存空間", "💾", "storage"],
      ["trafficMonitor", "流量監測", "📈", "super"],
      ["satelliteMonitor", "衛星犬監測", "📍", "satelliteMonitor"],
      ["mailManagement", "寄信管理", "📮", "mailManagement"],
      ["bom", "BOM表", "🧩", "bom"],
      ["announcements", "公告管理", "📢", "announcements"],
      ["personalMessages", "個人訊息", "✉️", "personalMessages"],
      ["payments", "費用管理", "💳", "payments"],
      ["driverHelperArticles", "司機幫手", "📘", "driverHelperArticles"],
      ["feedbacks", "意見反饋", "💬", "feedbacks"],
      ["marquee", "跑馬燈號", "🚨", "marquee"],
      ["emergencyEvents", "緊急事件", "🆘", "emergencyEvents"]
    ].filter(([key, , , permission]) => desktopMode
      ? (key === "vehicleLoans" || key === "mailManagement")
      : (key === "maintenanceManagement" ? adminCan("maintenanceManagement")
        : key === "vehicleLoans" || !permission || adminCan(permission)));
    if (adminCan("loginSlogans") && !nav.some(([key]) => key === "loginSlogans")) {
      const marqueeIndex = nav.findIndex(([key]) => key === "marquee");
      nav.splice(marqueeIndex >= 0 ? marqueeIndex + 1 : nav.length, 0, ["loginSlogans", "\u6a19\u8a9e\u7ba1\u7406", "\u270d", "loginSlogans"]);
    }
    const canOpenPolicies = !desktopMode && state.adminView === "fleetPolicies" && adminCan("fleetOperations");
    if (!canOpenPolicies && state.adminView!=='officeSpace' && !nav.some(([key]) => key === state.adminView)) state.adminView = nav[0]?.[0] || "home";
    const body = {
      mealOrdering:()=>'<section id="officeOrdersRoot"></section>',navigationManagement:()=>'<section id="officeOrdersRoot"></section>',
      officeSpace:()=>'<section id="officeSpacePage" class="office-space-page"><p class="office-loading">正在建立辦公室…</p></section>',
      home: adminHome,
      adminUsers,
      loginHistory: adminLoginHistory,
      drivers: adminDrivers,
      driverOnboarding: adminDriverOnboarding,
      accidentManagement:()=>'<div id="accidentManagementRoot"></div>',
      driverOffboarding:()=>'<div id="driverOffboardingRoot"></div>',
      hiringManagement: adminHiringManagement,
      vehicleTypes: adminVehicleTypes,
      dispatchCenter: adminDispatchCenter,
      vehicleInspections: inspectionPlaceholder,
      driverReporting: reportingPlaceholder,driverRoster:reportingPlaceholder,
      vehicles: adminVehicles,
      fleetCases: renderFleetFines,
      maintenanceManagement: renderFleetOperations,
      idleManagement: renderFleetOperations,
      fleetPolicies: renderFleetOperations,
      boardManagement: () => `<section id="boardManagementRoot"></section>`,
      heyPoints: benefitsPlaceholder,
      equipmentManagement: benefitsPlaceholder,
      vehicleLoans: adminVehicleLoans,
      serviceRecords: adminServiceRecords,
      insuranceCenter: adminInsuranceCenter,
      insurancePartners: adminInsurancePartners,
      storage: adminStorage,
      trafficMonitor: adminTrafficMonitor,
      satelliteMonitor: adminSatelliteMonitor,
      announcements: adminAnnouncements,
      personalMessages: () => adminTaskManager("personal_messages", "個人訊息"),
      payments: () => adminTaskManager("payment_notices", "費用管理"),
      driverHelperArticles: adminDriverHelperArticles,
      feedbacks: adminFeedbacks,
      marquee: adminMarquee,
      loginSlogans: adminLoginSlogans,
      emergencyEvents: adminEmergencyEvents,

      mailManagement: adminMailManagement,
      bom: adminBom
    }[state.adminView]();

    layout(`
      <div class="admin-layout ${state.adminCollapsed ? "" : "is-menu-open"}">
        ${state.adminCollapsed ? "" : `<button class="admin-menu-backdrop" data-action="toggle-admin-sidebar" aria-label="關閉選單"></button>`}
        <aside class="admin-sidebar" id="adminSidebar">
          <div class="admin-sidebar-head">
            <strong>功能選單</strong>
            <button class="ghost-btn icon-btn" data-action="toggle-admin-sidebar" title="關閉選單">×</button>
          </div>
          <nav class="side-nav">
            ${groupedAdminNav(nav)}
          </nav>
          <div class="admin-sidebar-footer">
            <button class="nav-btn logout-nav-btn" data-action="logout" title="登出"><span class="nav-icon">↩</span><span class="nav-label">登出</span></button>
          </div>
        </aside>
        <section class="admin-workspace ${state.adminView==='officeSpace'?'is-office-space-workspace':''} ${state.adminView==="driverRoster"?"is-roster-workspace":""}">${body}</section>
      </div>
    `);
    if(state.adminView==='officeSpace'){if(officeSpaceHost)document.getElementById('officeSpacePage')?.replaceWith(officeSpaceHost);fitOfficeSpacePage();void mountOfficeSpacePage();}
    const sidebar = document.querySelector(".side-nav"), sidebarOuter = document.querySelector(".admin-sidebar");
    if (sidebar) sidebar.scrollTop = sidebarScroll;
    if (sidebarOuter) sidebarOuter.scrollTop = sidebarOuterScroll;
    const vehicleToolbar = document.querySelector(".vehicle-toolbar-compact");
    if (vehicleToolbar) vehicleToolbar.scrollLeft = vehicleToolbarScroll;
    const todayRoot=document.getElementById('serviceTodayRoot');if(todayRoot)ensureOptionalLibrary('serviceManagement').then(()=>{if(todayRoot.isConnected)window.HeycarServiceManagement.mountToday(todayRoot,serviceExceptionOptions());}).catch(()=>{if(todayRoot.isConnected)todayRoot.innerHTML='';});
    const noticeRoot=document.getElementById('staffNotificationRoot');if(noticeRoot)ensureOptionalLibrary('notifications').then(()=>{if(noticeRoot.isConnected)window.HeycarStaffNotifications.mountBell(noticeRoot,{api:apiRequest,identity:state.apiSession,navigate:(view,id)=>{if(view==='driverOffboarding'&&id)state.offboardingCaseId=id;document.querySelector('[data-admin-view="'+view+'"]')?.click();}});}).catch(()=>{if(noticeRoot.isConnected){noticeRoot.innerHTML='<button class="ghost-btn" type="button" aria-label="通知載入失敗，點選重試">通知重試</button>';noticeRoot.querySelector('button').onclick=render;}});
    if(state.adminView==='adminUsers')window.HeycarStaffManagement.mount(document.getElementById('staffDepartmentsRoot'),{data:state.data,api:apiRequest,catalog:adminPermissionCatalog(),enabled:adminPermissionEnabled,confirm:showConfirm,alert:showAlert,mountNotifications:root=>ensureOptionalLibrary('notifications').then(()=>window.HeycarStaffNotifications.mountManagement(root,{api:apiRequest,users:state.data.admin_users||[],confirm:showConfirm,enabled:adminPermissionEnabled,catalog:{departments:state.data.staff_departments||[]}})),onReload:async()=>{workspaceReady.delete('adminUsers');await ensureAdminWorkspaceData('adminUsers');render();}});
    if(state.adminView==='mailManagement')window.HeycarMailPrinting.mount(document.getElementById('mailPrintRoot'),mailPrintOptions());
    if(state.adminView==='accidentManagement')window.HeycarAccidents.mount(document.getElementById('accidentManagementRoot'),{api:apiRequest});
    if(state.adminView==='driverOffboarding')window.HeycarOffboarding.mount(document.getElementById('driverOffboardingRoot'),{api:apiRequest,canApprove:adminCan('driverOffboardingApprove'),alert:showAlert,initialCaseId:state.offboardingCaseId,onChanged:()=>window.HeycarStaffNotifications?.invalidate()});
    if(state.adminView==='driverOffboarding')delete state.offboardingCaseId;
    if(state.adminView==='home')window.HeycarOfficeFeatures.mountFavorites(document.getElementById('officeFavoritesRoot'),{api:apiRequest,identity:state.apiSession,options:Object.entries(adminNavLabels).filter(([k])=>['home','vehicleLoans'].includes(k)||adminCan(k)),navigate:key=>document.querySelector('[data-admin-view="'+key+'"]')?.click()});
    if(state.adminView==='payments')window.HeycarPayments.mount(document.getElementById('paymentsRoot'),{api:apiRequest,identity:state.apiSession,escapeHtml,fmtDate,table,statusBadge,rowActions,attachmentLink,today,alert:showAlert,onRows:rows=>{state.data.payment_notices=rows;},confirm:showConfirm,prompt:showPrompt,onPayment:p=>{Object.assign(state.data.payment_notices.find(x=>x.id===p.id)||{},p);window.HeycarPayments.invalidate();render();}});
    if(state.adminView==="dispatchCenter")void refreshDispatchDay();
    if(state.adminView==="boardManagement")window.HeycarBoardManagement.mount(document.getElementById("boardManagementRoot"),{token:state.apiSession,confirm:showConfirm});
    if(["heyPoints","equipmentManagement"].includes(state.adminView))mountBenefits(true,state.adminView==="heyPoints"?"points":"equipment");
    if (state.adminView === "vehicleInspections") mountVehicleInspections(false);
    if (['mealOrdering','navigationManagement'].includes(state.adminView))window.HeycarOfficeOrders.mount(document.getElementById('officeOrdersRoot'),{api:apiRequest,mode:state.adminView==='navigationManagement'?'navigation':'meals',actor:{id:state.adminProfile?.is_super_admin?'super-admin':state.adminProfile?.id,name:currentAdminChatName(),super:!!state.adminProfile?.is_super_admin},defaults:adminNavDepartments.map(([title,keys],i)=>({id:'group-'+i,title,keys:[...keys]})),labels:adminNavLabels,onNavigation:value=>{state.navigation=value;render();},confirm:showConfirm});
    if (["driverReporting","driverRoster"].includes(state.adminView)) mountDriverReporting(false);

  }

  function adminDrivers() {
    const filters = ["全部", "跑趟中", "停派中", "待上線", "已離職", "留停中", "其他"];
    const drivers = (state.data.drivers || []).filter(driver => onboardingMatchesDealer(driver, state.driverDealerFilter));
    const counts = drivers.reduce((result, driver) => {
      result[driver.driver_status || "待上線"] = (result[driver.driver_status || "待上線"] || 0) + 1;
      return result;
    }, {});
    return `

      <form id="driverSearchForm" class="driver-search-bar driver-management-toolbar admin-toolbar">
        <h2>駕駛管理</h2>
        <input name="search" type="search" aria-label="搜尋駕駛" value="${escapeHtml(state.driverSearch || "")}" placeholder="姓名、手機、車牌或區域">
        <select aria-label="所屬車商篩選" data-driver-dealer-filter>${dealerPartnerOptions(state.driverDealerFilter, "全部車商").map(([value,label])=>`<option value="${escapeHtml(value)}" ${value === state.driverDealerFilter ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}</select>
        <div class="actions">${state.driverSearch ? `<button class="ghost-btn" type="button" data-action="clear-driver-search" aria-label="清除搜尋">×</button>` : ""}<button class="primary-btn" type="button" data-modal="driver">新增駕駛</button><button class="ghost-btn" type="button" data-export="drivers">匯出 Excel</button></div>
      </form>
      <div class="driver-filter-bar" aria-label="駕駛狀態篩選">
        <span>狀態篩選</span>
        ${filters.map((status) => `<button class="filter-btn ${state.driverStatusFilter === status ? "active" : ""}" data-driver-filter="${status}">${status}<b>${status === "全部" ? drivers.length : (counts[status] || 0)}</b></button>`).join("")}
      </div>
      ${driverManagementRows()}
    `;
  }

  const onboardingStepDefs = [
    ["new_driver", "新司機"],
    ["files_confirmed_at", "檔案齊全確認"],
    ["training_at", "教育訓練"],
    ["online_confirmed_at", "確認上線時間"],
    ["vehicle_confirmed_at", "配車確認"],
    ["delivery_at", "交車日期"],
    ["completed_at", "結案"]
  ];

  function onboardingProgress(driver = {}) {
    if (driver.onboarding_progress && typeof driver.onboarding_progress === "object" && !Array.isArray(driver.onboarding_progress)) {
      return driver.onboarding_progress;
    }
    if (typeof driver.onboarding_progress === "string") {
      try { return JSON.parse(driver.onboarding_progress || "{}") || {}; } catch {}
    }
    return {};
  }

  function adminUserOptions(selected = "") {
    const users = [...(state.data.admin_users || [])]
      .filter((user) => user.active !== false)
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "zh-Hant"));
    const current = selected && !users.some((user) => user.id === selected)
      ? (state.data.admin_users || []).find((user) => user.id === selected)
      : null;
    return [
      ["", "未指定"],
      ...(current ? [[current.id, `${current.name || "舊資料"}（舊資料）`]] : []),
      ...users.map((user) => [user.id, user.name || "未命名"])
    ];
  }

  function adminUserName(id) {
    if (!id) return "";
    return (state.data.admin_users || []).find((user) => user.id === id)?.name || "";
  }

  function onboardingDone(progress, key) {
    return key === "new_driver" || Boolean(progress?.[key]);
  }

  function isSatelliteDogDealer(driver = {}) {
    const dealer = String(driverDealerName(driver) || "");
    return dealer.includes("亞緻旅行社") || dealer.includes("雅緻旅行社") || dealer.includes("亞緻旅行社有限公");
  }

  function satelliteDogBadge(driver, progress = onboardingProgress(driver)) {
    if (!isSatelliteDogDealer(driver)) return "";
    const notifiedDate = formDate(progress.satellite_dog_notified_at);
    return `<span class="satellite-dog-badge ${notifiedDate ? "is-done" : ""}" title="衛星犬通知安裝">
      <span class="satellite-dog-icon" aria-hidden="true">🐶</span>
      <span>衛星犬</span>
      <small>${notifiedDate ? escapeHtml(notifiedDate) : "未通知"}</small>
    </span>`;
  }

  function onboardingIsCompleted(driver) {
    const progress = onboardingProgress(driver);
    return Boolean(progress.completed_at || driver.onboarding_completed_at);
  }

  function chooseOnboardingStatus(driver) {
    return new Promise(resolve => {
      const modal=document.createElement("div");modal.className="modal-backdrop";
      modal.innerHTML=`<section class="modal onboarding-close-dialog" role="dialog" aria-modal="true" aria-labelledby="onboardingCloseTitle"><div class="modal-title"><h3 id="onboardingCloseTitle">上線結案</h3></div><form data-onboarding-close-form><div class="modal-form-body"><p><strong>${escapeHtml(driver.name)}</strong> · 目前狀態：${escapeHtml(driver.driver_status || "待上線")}</p><label class="field">結案後司機狀態<select name="driver_status" required><option value="">請選擇結案後狀態</option>${["跑趟中","停派中","待上線","已離職","留停中","其他"].map(status=>`<option value="${status}">${status}</option>`).join("")}</select></label><p class="onboarding-close-help">確認後會同時完成上線結案並更新司機狀態；其他駕駛資料不變。</p></div><div class="modal-actions"><button class="ghost-btn" type="button" data-onboarding-close-cancel>取消</button><button class="primary-btn" type="submit">確認結案</button></div></form></section>`;
      const close=value=>{modal.remove();resolve(value);};
      modal.addEventListener("click",event=>{if(event.target===modal||event.target.closest("[data-onboarding-close-cancel]"))close(null);});
      modal.addEventListener("keydown",event=>{if(event.key==="Escape"){event.stopPropagation();close(null);}});
      modal.querySelector("form").addEventListener("submit",event=>{event.preventDefault();close(new FormData(event.currentTarget).get("driver_status"));});
      document.body.appendChild(modal);modal.querySelector("select").focus();
    });
  }

  function applyOnboardingDriver(driver) {
    const current=(state.data.drivers || []).find(row=>row.id===driver.id);
    if(current)Object.assign(current,driver);
  }

  function adminDriverOnboarding() {
    const dealerFilter = state.onboardingDealerFilter || "";
    const dealers = dealerPartners();
    if (dealerFilter && !dealers.some((dealer) => dealer.id === dealerFilter)) state.onboardingDealerFilter = "";
    const baseDrivers = (state.data.drivers || []).filter((driver) => onboardingMatchesDealer(driver, state.onboardingDealerFilter));
    const activeDrivers = baseDrivers.filter((driver) => (driver.driver_status || "待上線") === "待上線" && !onboardingIsCompleted(driver));
    const completedDrivers = baseDrivers.filter(onboardingIsCompleted);
    const showCompleted = state.onboardingFilter === "completed";
    const rows = showCompleted ? completedDrivers : activeDrivers;
    return `
      <div class="section-head">
        <div>
          <h2>上線管理</h2>
          <small>追蹤新司機從建檔到交車上線的每一步。</small>
        </div>
      </div>
      <div class="compact-filter-bar onboarding-filter-bar">
        <button class="filter-btn ${!showCompleted ? "active" : ""}" data-onboarding-filter="active">進行中 <b>${activeDrivers.length}</b></button>
        <button class="filter-btn ${showCompleted ? "active" : ""}" data-onboarding-filter="completed">已結案 <b>${completedDrivers.length}</b></button>
        <select class="onboarding-dealer-filter" data-onboarding-dealer-filter aria-label="篩選所屬車商">
          <option value="">全部車商</option>
          ${dealers.map((dealer) => `<option value="${escapeHtml(dealer.id)}" ${state.onboardingDealerFilter === dealer.id ? "selected" : ""}>${escapeHtml(dealer.name)}</option>`).join("")}
        </select>
      </div>
      <div class="onboarding-list">
        ${rows.length ? rows.map(onboardingRow).join("") : `<div class="empty">${showCompleted ? "目前沒有已結案的上線紀錄" : "目前沒有待上線司機"}</div>`}
      </div>
    `;
  }

  function onboardingMatchesDealer(driver = {}, dealerId = "") {
    if (!dealerId) return true;
    if (driver.dealer_partner_id) return String(driver.dealer_partner_id) === String(dealerId);
    const dealer = partnerById(dealerId);
    return Boolean(dealer?.name && String(driver.fleet_name || "") === String(dealer.name));
  }

  function onboardingRow(driver) {
    const progress = onboardingProgress(driver);
    const doneCount = onboardingStepDefs.filter(([key]) => onboardingDone(progress, key)).length;
    const percent = Math.round((doneCount / onboardingStepDefs.length) * 100);
    const currentStep = [...onboardingStepDefs].reverse().find(([key]) => onboardingDone(progress, key))?.[1] || "新司機";
    const responsibleName = progress.responsible_name || adminUserName(progress.responsible_user_id);
    return `
      <article class="onboarding-row ${onboardingIsCompleted(driver) ? "is-completed" : ""}">
        <div class="onboarding-driver">
          ${driverPhoto(driver)}
          <div>
            <strong>${escapeHtml(driver.name || "未命名司機")}</strong>
            <span>${escapeHtml(driver.phone || "-")}</span>
            <span>所屬車商：${escapeHtml(driverDealerName(driver))}</span>
            <span>司機狀態：${escapeHtml(driver.driver_status || "待上線")}</span>
            <span>負責人員：${escapeHtml(responsibleName || "未指定")}</span>
            ${satelliteDogBadge(driver, progress)}
          </div>
        </div>
        <div class="onboarding-progress">
          <div class="onboarding-progress-head">
            <span>${escapeHtml(currentStep)}</span>
            <b>${percent}%</b>
          </div>
          <div class="onboarding-bar"><span style="width:${percent}%"></span></div>
          <div class="onboarding-steps">
            ${onboardingStepDefs.map(([key, label]) => `<span class="${onboardingDone(progress, key) ? "done" : ""}"><i></i>${escapeHtml(label)}${progress?.[key] ? `<small>${escapeHtml(formDate(progress[key]) || progress[key])}${key === "vehicle_confirmed_at" && progress.vehicle_plate ? `｜${escapeHtml(progress.vehicle_plate)}` : ""}</small>` : ""}</span>`).join("")}
          </div>
          ${progress.notes ? `<p class="onboarding-note">${escapeHtml(progress.notes)}</p>` : ""}
        </div>
        <div class="actions">
          <button class="primary-btn" data-modal="driverOnboarding" data-id="${driver.id}">更新進度</button>
          ${!onboardingIsCompleted(driver) ? `<button class="soft-btn" type="button" data-onboarding-close="${escapeHtml(driver.id)}">結案</button>` : ""}
          <button class="soft-btn" data-action="edit-onboarding-driver" data-id="${driver.id}">編輯司機</button>
        </div>
      </article>
    `;
  }

  function adminUsers() {
    if (!adminCan("super")) return `<div class="empty">僅最高管理員可管理內部帳號。</div>`;
    const users = state.data.admin_users || [];
    const catalog = adminPermissionCatalog();
    return `
      <div class="section-head"><div><h2>員工管理</h2><small>管理員工、部門、職稱與功能權限</small></div><button class="primary-btn" data-modal="adminUser">新增員工</button></div>
      <div class="staff-management-tabs"><button class="ghost-btn" data-staff-tab="employees" aria-pressed="true">員工管理</button><button class="ghost-btn" data-staff-tab="departments" aria-pressed="false">部門管理</button><button class="ghost-btn" data-staff-tab="notifications" aria-pressed="false">通知管理</button><button class="ghost-btn" data-staff-tab="permissions" aria-pressed="false">權限清單</button></div><section id="staffPermissionsRoot" hidden>${permissionDirectory()}</section><section id="staffDepartmentsRoot" hidden></section><section id="staffNotificationsRoot" hidden></section><section data-staff-employees>
      <div class="access-card-grid">
        ${users.length ? users.map((item) => {
          const department=(state.data.staff_departments||[]).find(row=>row.id===item.department_id),title=(state.data.staff_job_titles||[]).find(row=>row.id===item.job_title_id);
          const permissions = item.permission_mode==='department'?(department?.permissions||{}):item.permissions || {};
          const enabled = catalog.filter(([key]) => adminPermissionEnabled(permissions, key, department?.name));
          return `<article class="access-card">
            ${staffAvatar(item)}
            <div class="access-card-body">
              <div class="access-card-head">
                <strong>${escapeHtml(item.name)}</strong>
                <span class="status ${item.active === false ? "returned" : "done"}">${item.active === false ? "停用" : "啟用"}</span>
              </div>
              <small>${item.active === false ? "禁止登入" : "允許登入"} · 分機 ${escapeHtml(item.extension || "未設定")}</small>
              <p class="staff-membership">${escapeHtml(department?.name||"未分部門")}${title?" · "+escapeHtml(title.name):""}<span>${item.permission_mode==="department"?"沿用部門權限":"個人權限"}</span></p><p class="access-summary">${enabled.length ? `已開啟 ${enabled.length} 個功能：${enabled.slice(0, 4).map(([, label]) => label).join("、")}${enabled.length > 4 ? "..." : ""}` : "尚未開啟功能權限"}</p>
              ${rowActions("adminUser", "admin_users", item.id)}
            </div>
          </article>`;
        }).join("") : `<div class="empty">尚未建立一般內部帳號</div>`}
      </div></section>
    `;
  }

  function permissionName(key) {
    return ({ drivers: "駕駛", vehicles: "車輛", loans: "租借", service_records: "履歷", messages: "訊息", finance: "費用", insurance: "保險" })[key] || key;
  }

  function adminLoginHistory() {
    const rows = state.data.login_audit_logs || [], page=state.loginHistoryPage || 1, total=state.loginHistoryTotal || 0;
    const roles=[['','全部'],['員工','員工'],['司機','司機'],['車商','車商'],['保經','保經'],['保修廠','保修廠'],['保險公司','保險公司'],['廠商','未驗證廠商']];
    return `<section class="login-audit-page"><div class="section-head"><div><h2>登入紀錄</h2><small>每次登入分別記錄，依時間由新至舊；不顯示登入密碼或代碼。</small></div><button class="ghost-btn" data-action="refresh-login-history" ${state.loginHistoryLoading?'disabled':''}>${state.loginHistoryLoading?'載入中…':'重新整理'}</button></div>
      <div class="compact-filter-bar">${roles.map(([value,label])=>`<button class="filter-btn ${state.loginHistoryFilter===value?'active':''}" data-login-history-filter="${value}">${label}</button>`).join('')}</div>
      <div class="compact-filter-bar">${[['','全部結果'],['success','登入成功'],['failure','登入失敗']].map(([value,label])=>`<button class="filter-btn ${state.loginHistoryOutcome===value?'active':''}" data-login-history-outcome="${value}">${label}</button>`).join('')}</div>
      ${state.loginHistoryError?`<p class="error" role="alert">${escapeHtml(state.loginHistoryError)}</p>`:''}
      <p class="login-audit-summary" role="status">${state.loginHistoryLoading?'正在讀取登入紀錄…':`共 ${total.toLocaleString()} 筆 · 第 ${page}／${Math.max(1,Math.ceil(total/50))} 頁`}</p>
      <div class="login-history-list">${rows.map(item=>`<article class="login-history-row"><div class="login-history-type">${escapeHtml(item.actor_role || loginActorRole(item))}<span class="login-audit-result ${item.outcome==='failure'?'is-failure':'is-success'}">${item.outcome==='failure'?'失敗':'成功'}</span></div><div class="login-history-main"><strong>${escapeHtml(item.actor_name || '未驗證使用者')}</strong><small>${escapeHtml(item.outcome==='failure'?(item.failure_reason || '驗證失敗'):loginActorSubtitle(item))}</small></div><div><small>登入時間</small><b>${fmtDateTime(item.login_at || item.created_at)}</b></div><div><small>來源 IP</small><b>${escapeHtml(item.ip_address || '未取得')}</b></div><div><small>裝置</small><b>${escapeHtml(shortUserAgent(item.user_agent))}</b></div></article>`).join('')}${!rows.length&&!state.loginHistoryLoading&&!state.loginHistoryError?'<div class="empty">此篩選條件沒有登入紀錄</div>':''}</div>
      <div class="login-audit-pagination"><button class="ghost-btn" data-login-history-page="${page-1}" ${page<=1||state.loginHistoryLoading?'disabled':''}>上一頁</button><span>每頁 50 筆</span><button class="ghost-btn" data-login-history-page="${page+1}" ${page*50>=total||state.loginHistoryLoading?'disabled':''}>下一頁</button></div></section>`;
  }

  async function loadLoginHistory(page = 1) {
    if (!state.admin || !adminCan('super') || !state.apiSession) return;
    const request=++loginHistoryRequest, session=state.apiSession;
    state.loginHistoryLoading=true; state.loginHistoryError=''; state.data.login_audit_logs=[];
    render();
    try {
      const result=await apiRequest('load_login_history',{page,role:state.loginHistoryFilter || '',outcome:state.loginHistoryOutcome || ''});
      if (request!==loginHistoryRequest || state.apiSession!==session) return;
      state.data.login_audit_logs=result.data || [];
      state.loginHistoryPage=result.page || page; state.loginHistoryTotal=Number(result.total || 0);
    } catch(error) {
      if (request===loginHistoryRequest && state.apiSession===session) state.loginHistoryError=`登入紀錄載入失敗：${error.message || error}`;
    } finally {
      if (request===loginHistoryRequest && state.apiSession===session) { state.loginHistoryLoading=false; render(); }
    }
  }

  function loginActorRole(item) {
    if (item.actor_type === "driver") return "司機";
    if (item.actor_type === "admin") return "員工";
    if (item.actor_role) return item.actor_role;
    return "其他";
  }

  function loginActorSubtitle(item) {
    if (item.actor_type === "admin") return item.login_identifier || "管理後台";
    if (item.actor_type === "driver") return item.login_identifier ? `手機 ${item.login_identifier}` : "司機前台";
    return item.login_identifier || "廠商前台";
  }

  function shortUserAgent(value) {
    const text = String(value || "");
    if (!text) return "-";
    if (/iPhone|iPad/i.test(text)) return "iPhone / iPad";
    if (/Android/i.test(text)) return "Android";
    if (/Windows/i.test(text)) return "Windows";
    if (/Macintosh|Mac OS/i.test(text)) return "Mac";
    return text.slice(0, 32);
  }

  function adminPermissionEnabled(permissions, permission, departmentName) {
    permissions ||= {};
    if(permission==="vehicleLoanHistoryAll"&&!Object.hasOwn(permissions,permission))return departmentName==="車輛事業部";
    if(permission==="fleetOperations"&&(permissions.maintenanceManagement||permissions.idleManagement))return true;
    if(Object.hasOwn(permissions,permission))return permissions[permission]===true;
    const aliases = {
      maintenanceManagement:["fleetOperations","calendar","maintenanceNotifications"],
      idleManagement:["fleetOperations"],
      vehicleLoans: ["loans"],
      vehicleTypes: ["vehicles"],
      serviceRecords: ["service_records"],
      maintenanceNotifications: ["service_records"],
      bom: ["service_records"],
      insuranceCenter: ["insurance"],
      insurancePartners: ["insurance"],
      announcements: ["messages"],
      personalMessages: ["messages"],
      feedbacks: ["messages"],
      marquee: ["messages"],
      emergencyEvents: ["messages"],
      driverHelperArticles: ["messages"],
      loginSlogans: ["messages"],

      payments: ["finance"],
      mailManagement: ["messages"],
      hiringManagement: ["drivers"],
      dispatchCenter: ["drivers"]
    };
    return Boolean((aliases[permission] || []).some((key) => permissions[key]));
  }

  function activeKeyAccessCode() {
    return [...(state.data.key_access_codes || [])]
      .filter((item) => item.active !== false)
      .sort((a, b) => String(b.updated_at || b.created_at || "").localeCompare(String(a.updated_at || a.created_at || "")))[0] || null;
  }

  function keyAccessCodePanel() {
    const activeCode = activeKeyAccessCode();
    if (!state.adminProfile?.is_super_admin) return "";
    return `<section class="key-code-panel">
      <div>
        <small>取鑰密碼</small>
        <strong>${activeCode ? escapeHtml(activeCode.code) : "尚未設定"}</strong>
        <span>同仁借車或還車送出後會跳出此四位數字。</span>
      </div>
      <div class="actions">
        ${activeCode ? `<button class="soft-btn" data-modal="keyAccessCode" data-id="${activeCode.id}">編輯密碼</button>` : ""}
        <button class="primary-btn" data-modal="keyAccessCode">新增密碼</button>
      </div>
    </section>`;
  }

  function keyAccessCodeMessage(actionType) {
    const code = activeKeyAccessCode()?.code;
    if (!code) return "目前尚未設定取鑰密碼，請聯繫最高管理員。";
    return `${actionType === "vehicleReturn" ? "還車" : "取鑰"}密碼：${code}\n\n請使用這組四位數字完成鑰匙交接。`;
  }

  function adminVehicleLoans() {
    const search = String(state.loanSearch || "").trim().toUpperCase();
    const date = String(state.loanDateFilter || "");
    const canReadAll = adminCan("vehicleLoanHistoryAll");
    const showAll = canReadAll && state.loanHistoryScope !== "own";
    const items = (state.data.vehicle_loans || [])
      .filter((item) => showAll || (state.adminProfile?.is_super_admin ? !item.requested_by_admin_id : item.requested_by_admin_id === state.adminProfile?.id))
      .filter((item) => state.loanStatusFilter === "all" || (state.loanStatusFilter ? item.status === state.loanStatusFilter : item.status !== "completed"))
      .filter((item) => !search || [
        item.plate_no,
        item.requested_by_name,
        item.purpose,
        item.notes,
        loanStatusText(item.status)
      ].join(" ").toUpperCase().includes(search))
      .filter((item) => !date || loanTouchesDate(item, date))
      .sort((a, b) => String(b.borrow_at || "").localeCompare(String(a.borrow_at || "")));
    const activeLoans = vehicleLoanOccupancy()
      .filter((item) => item.status !== "completed")
      .sort((a, b) => String(a.borrow_at || "").localeCompare(String(b.borrow_at || "")));
    const usingLoans = activeLoans.filter((item) => loanUsagePhase(item) === "using");
    const usingCount = usingLoans.length;
    const upcomingCount = activeLoans.filter((item) => loanUsagePhase(item) === "upcoming").length;
    const keyCodeButton = state.adminProfile?.is_super_admin
      ? `<button class="ghost-btn" data-modal="keyAccessCode" ${activeKeyAccessCode() ? `data-id="${activeKeyAccessCode().id}"` : ""}>密碼管理</button>`
      : "";
    return `
      <div class="section-head"><div><h2>車輛租借</h2></div><div class="actions">${keyCodeButton}<button class="ghost-btn" type="button" data-quick-loan>快速借用</button><button class="primary-btn" data-modal="vehicleLoan">登記使用</button></div></div>
      <details class="loan-compact-summary"><summary>使用中 ${usingCount} · 預借 ${upcomingCount} · 未結案 ${activeLoans.length}<span>查看車輛使用狀況</span></summary>
      <section class="loan-in-use-section" aria-label="目前使用中的車輛">
        <div class="loan-in-use-head"><div><small>即時使用狀態</small><h3>目前誰正在使用車輛</h3></div><span>${usingCount} 輛使用中</span></div>
        <div class="loan-in-use-grid">
          ${usingLoans.length ? usingLoans.map((item) => `<article class="loan-vehicle-card">
            <div class="loan-vehicle-icon" aria-hidden="true"><svg viewBox="0 0 64 64" role="img"><path d="M13 34l5-13c1.2-3 3.5-5 7-5h14c3.5 0 5.8 2 7 5l5 13 4 3v11h-5v4h-7v-4H21v4h-7v-4h-5V37l4-3Z"/><path d="M19 33h26l-4-10H23l-4 10Z"/><circle cx="20" cy="40" r="3"/><circle cx="44" cy="40" r="3"/></svg></div>
            <div class="loan-vehicle-card-main"><div class="loan-vehicle-card-top"><strong>${escapeHtml(item.plate_no || "未填車牌")}</strong><span>使用中</span></div><div class="loan-current-user"><small>目前使用者</small><b>${escapeHtml(item.requested_by_name || "未填寫")}</b></div><div class="loan-current-time"><small>借用時間</small><strong>${fmtDateTime(item.borrow_at)} <i>→</i> ${fmtDateTime(item.return_at)}</strong></div></div>
          </article>`).join("") : `<div class="loan-in-use-empty"><span aria-hidden="true">🚘</span><div><strong>目前沒有車輛借出</strong><small>核准並開始使用的車輛會顯示在這裡</small></div></div>`}
        </div>
      </section></details>
      <div class="compact-filter-bar" aria-label="紀錄範圍">
        <button type="button" class="filter-btn ${!showAll ? "active" : ""}" data-loan-scope="own" aria-pressed="${!showAll}">我的紀錄</button>
        ${canReadAll ? `<button type="button" class="filter-btn ${showAll ? "active" : ""}" data-loan-scope="all" aria-pressed="${showAll}">全部紀錄</button>` : ""}
        <button type="button" class="ghost-btn" data-action="refresh-loans">重新整理</button>
      </div>
      <form id="loanSearchForm" class="loan-filter-panel">
        <div class="compact-filter-bar">${[...loanStatuses,["all","全部狀態"]].map(([value, label]) => `<button type="button" class="filter-btn ${state.loanStatusFilter === value ? "active" : ""}" data-loan-filter="${value}" aria-pressed="${state.loanStatusFilter === value}">${label}</button>`).join("")}</div>
        <div class="loan-search-row">
          <input name="search" value="${escapeHtml(state.loanSearch)}" placeholder="搜尋車牌、申請人、用途或備註">
          <input name="date" type="date" value="${escapeHtml(state.loanDateFilter)}" title="查看指定日期被誰使用">
          <button class="primary-btn">篩選</button>
          <button class="ghost-btn" type="button" data-action="clear-loan-search">清除</button>
        </div>
      </form>
      <div class="loan-list">
        ${items.length ? items.map((item) => `<article class="loan-row ${item.status === "completed" ? "is-muted" : ""}">
          <div class="loan-row-plate"><span class="plate-chip">${escapeHtml(item.plate_no || "-")}</span><span class="status ${loanStatusClass(item.status)}">${escapeHtml(loanStatusText(item.status))}</span></div>
          <div class="loan-row-main">
            <div class="loan-row-facts">
              <div><small>使用者</small><strong>${escapeHtml(item.requested_by_name || "-")}</strong></div>
              <div><small>用途</small><strong>${escapeHtml(item.purpose || "-")}</strong></div>
              <div><small>預借時間</small><strong>${fmtDateTime(item.borrow_at)}</strong></div>
              <div><small>預計還車</small><strong>${fmtDateTime(item.return_at)}</strong></div>
              <div><small>實際還車</small><strong>${fmtDateTime(item.actual_return_at)}</strong></div>
            </div>
            <p class="loan-row-note"><b>備註</b>${escapeHtml(item.notes || "無備註")}</p>
          </div>
          <div class="actions">
            <button class="soft-btn" data-loan-detail="${item.id}">查看</button>
            ${state.adminProfile?.is_super_admin ? `<button class="soft-btn" data-modal="vehicleLoan" data-id="${item.id}">編輯</button>` : ""}
            ${state.adminProfile?.is_super_admin && item.status === "pending_approval" ? `<button class="primary-btn" data-loan-action="${item.id}:approve">同意借車</button>` : ""}
            ${item.status === "approved" && (state.adminProfile?.is_super_admin || item.requested_by_admin_id === state.adminProfile?.id) ? `<button class="primary-btn" data-modal="vehicleReturn" data-id="${item.id}">登記還車</button>` : ""}
            ${state.adminProfile?.is_super_admin && item.status === "return_pending" ? `<button class="primary-btn" data-loan-action="${item.id}:close">確認結案</button>` : ""}
            ${state.adminProfile?.is_super_admin ? `<button class="danger-btn" data-delete="vehicle_loans:${item.id}">刪除</button>` : ""}
          </div>
        </article>`).join("") : `<div class="empty">目前沒有符合條件的租借紀錄</div>`}
      </div>
    `;
  }

  function loanStatusText(status) {
    return loanStatuses.find(([value]) => value === status)?.[1] || status || "-";
  }

  function loanStatusClass(status) {
    return status === "completed" ? "done" : status === "return_pending" ? "returned" : "pending";
  }

  function loanTouchesDate(item, date) {
    const target = new Date(`${date}T12:00:00`);
    if (Number.isNaN(target.getTime())) return true;
    const dayStart = new Date(`${date}T00:00:00`).getTime();
    const dayEnd = new Date(`${date}T23:59:59`).getTime();
    const borrow = new Date(item.borrow_at || item.created_at || "").getTime();
    const plannedReturn = new Date(item.return_at || item.actual_return_at || item.borrow_at || "").getTime();
    if (Number.isNaN(borrow)) return String(item.borrow_at || item.return_at || item.actual_return_at || "").includes(date);
    const end = Number.isNaN(plannedReturn) ? borrow : plannedReturn;
    return borrow <= dayEnd && end >= dayStart;
  }

  function loanUsagePhase(item = {}) {
    const borrowAt = new Date(item.borrow_at || "").getTime();
    if (Number.isFinite(borrowAt) && borrowAt > Date.now()) return "upcoming";
    if (item.status === "approved" || item.status === "return_pending") return "using";
    return "pending";
  }

  function vehicleLoanOccupancy() {
    const loans = new Map((state.data.vehicle_loan_occupancy || []).map(item => [item.id,item]));
    for (const item of state.data.vehicle_loans || []) loans.set(item.id,item);
    return [...loans.values()];
  }

  function loanConflictFor(record, editingId = "") {
    const vehicleId = record.vehicle_id || "";
    const plateNo = normalizedText(record.plate_no);
    const start = new Date(record.borrow_at || "").getTime();
    const end = new Date(record.return_at || record.borrow_at || "").getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || (!vehicleId && !plateNo)) return null;
    const normalizedStart = Math.min(start, end);
    const normalizedEnd = Math.max(start, end);
    return vehicleLoanOccupancy().find((loan) => {
      if (loan.id === editingId) return false;
      if (loan.status === "completed") return false;
      const sameVehicle = vehicleId ? loan.vehicle_id === vehicleId : normalizedText(loan.plate_no) === plateNo;
      if (!sameVehicle) return false;
      if(loan.is_quick&&loan.status==='approved'&&!loan.actual_return_at)return true;
      const loanStart = new Date(loan.borrow_at || "").getTime();
      const loanEnd = new Date(loan.return_at || loan.actual_return_at || loan.borrow_at || "").getTime();
      if (Number.isNaN(loanStart) || Number.isNaN(loanEnd)) return false;
      const a = Math.min(loanStart, loanEnd);
      const b = Math.max(loanStart, loanEnd);
      return normalizedStart < b && normalizedEnd > a;
    }) || null;
  }

  function loanConflictMessage(conflict) {
    return `這台車在所選時段已由「${conflict.requested_by_name || "其他同仁"}」登記使用。\n\n車牌：${conflict.plate_no || "-"}\n借車：${fmtDateTime(conflict.borrow_at)}\n預計還車：${fmtDateTime(conflict.return_at)}\n用途：${conflict.purpose || "-"}`;
  }

  function openLoanDetail(id) {
    const item = (state.data.vehicle_loans || []).find((row) => row.id === id);
    if (!item) return;
    const statusText = loanStatusText(item.status);
    const statusClass = loanStatusClass(item.status);
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `
      <div class="modal loan-detail-modal">
        <div class="loan-detail-hero">
          <div>
            <small>車輛租借單</small>
            <div class="loan-detail-title">
              <span class="plate-chip">${escapeHtml(item.plate_no || "-")}</span>
              <span class="status ${statusClass}">${escapeHtml(statusText)}</span>
            </div>
          </div>
          <button class="icon-close-btn" data-close-modal aria-label="關閉">${iconSvg("M6 6l12 12M18 6 6 18")}</button>
        </div>
        <div class="loan-detail-body">
          <section class="loan-detail-summary">
            <div><small>申請人</small><strong>${escapeHtml(item.requested_by_name || "-")}</strong></div>
            <div><small>用途</small><strong>${escapeHtml(item.purpose || "-")}</strong></div>
          </section>
          <section class="loan-timeline">
            <div class="loan-time-point active"><span></span><small>借車時間</small><strong>${fmtDateTime(item.borrow_at)}</strong></div>
            <div class="loan-time-point"><span></span><small>預計還車</small><strong>${fmtDateTime(item.return_at)}</strong></div>
            <div class="loan-time-point ${item.actual_return_at ? "done" : ""}"><span></span><small>實際還車</small><strong>${fmtDateTime(item.actual_return_at)}</strong></div>
          </section>
          <section class="loan-note-panel">
            <small>備註</small>
            <p>${escapeHtml(item.notes || "無備註")}</p>
          </section>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function serviceCompletionDate(value) { return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Taipei"}).format(new Date(value)); }

  function serviceWorkOrderReminders() {
    const pending = (state.data.calendar_events || []).filter(event => event.completed_at && !event.service_record_id && !["cancelled","canceled"].includes(event.status));
    return pending.length ? '<section class="service-workorder-reminders"><strong>已完成・待登打工單 '+pending.length+' 台次</strong><div>'+pending.map(event => '<button class="ghost-btn" data-workorder-schedule="'+escapeHtml(event.id)+'"><b>'+escapeHtml(event.plate_no)+'</b> '+escapeHtml(calendarTypeName(event.event_type))+' '+(event.completed_odometer?Number(event.completed_odometer).toLocaleString()+' km':'')+' · 登打工單</button>').join('')+'</div></section>' : '';
  }

  function adminServiceRecords() {
    const items = filteredServiceRecords();
    const totalCost = items.reduce((sum, item) => sum + Number(item.total_cost || 0), 0);
    const repairCount = items.filter((item) => item.record_type === "維修").length;
    const maintenanceCount = items.filter((item) => item.record_type === "定期保養").length;
    const vehicleCount = new Set(items.map((item) => item.plate_no || item.vehicle_id).filter(Boolean)).size;
    return `
      <div class="section-head"><div><h2>車輛履歷</h2><small>維修、保養、檢驗與零組件更換的完整歷史</small></div><div class="actions"><button class="ghost-btn" data-export="serviceRecords">匯出 Excel</button><button class="primary-btn" data-modal="serviceRecord">新增履歷</button></div></div>
      <form id="serviceSearchForm" class="service-filter-bar">
        <input name="search" value="${escapeHtml(state.serviceSearch)}" placeholder="搜尋車牌、廠商、處置或零組件">
        <select name="vehicle"><option value="">全部車輛</option>${(state.data.vehicles || []).map((vehicle) => `<option value="${vehicle.id}" ${state.serviceVehicleFilter === vehicle.id ? "selected" : ""}>${escapeHtml(vehicleName(vehicle.id))}</option>`).join("")}</select>
        <input name="month" type="month" value="${escapeHtml(state.serviceMonthFilter)}" title="依月份查詢">
        <select name="type"><option value="">全部類型</option>${["定期保養", "維修", "檢驗", "輪胎", "事故修復", "召回", "其他"].map((value) => `<option ${state.serviceTypeFilter === value ? "selected" : ""}>${value}</option>`).join("")}</select>
        <button class="primary-btn">搜尋</button>
      </form>
      <div class="service-kpi-grid">
        <article><small>查詢總費用</small><strong>$${totalCost.toLocaleString()}</strong></article>
        <article><small>涵蓋車輛</small><strong>${vehicleCount}</strong></article>
        <article><small>定期保養</small><strong>${maintenanceCount}</strong></article>
        <article><small>維修案件</small><strong>${repairCount}</strong></article>
      </div>
      ${serviceWorkOrderReminders()}
      <div class="service-record-list">
        ${items.length ? items.map((item) => `<article class="service-record-row">
          <div class="service-record-head"><span class="plate-chip">${escapeHtml(item.plate_no)}</span><span class="record-type">${escapeHtml(item.record_type)}</span><strong>${fmtDate(item.service_date)}</strong>${item.odometer ? `<small>${Number(item.odometer).toLocaleString()} km</small>` : ""}</div>
          <div class="service-record-main"><div><small>送修原因</small><p>${escapeHtml(item.complaint || "-")}</p></div><div><small>實際維修</small><p>${escapeHtml(item.actual_work_performed || item.work_performed || "-")}</p></div><div><small>更換零組件</small>${servicePartsSummary(item)}</div></div>
          <div class="service-record-meta"><span>廠商：${escapeHtml(item.vendor || "-")}</span><span>含稅總計：$${serviceTaxBreakdown(item).gross.toLocaleString()}</span><span>未稅金額：$${serviceTaxBreakdown(item).net.toLocaleString()}</span><span>稅額：$${serviceTaxBreakdown(item).tax.toLocaleString()}</span><span>下次日期：${fmtDate(item.next_service_date)}</span><span>下次里程：${item.next_service_odometer ? `${Number(item.next_service_odometer).toLocaleString()} km` : "-"}</span></div>
          <div class="service-record-actions">${attachmentLink(item)}${rowActions("serviceRecord", "vehicle_service_records", item.id)}</div>
        </article>`).join("") : `<div class="empty">找不到符合條件的車輛履歷</div>`}
      </div>
    `;
  }

  function filteredServiceRecords() {
    const search = state.serviceSearch.trim().toUpperCase();
    const month = state.serviceMonthFilter;
    const vehicleId = state.serviceVehicleFilter;
    return [...(state.data.vehicle_service_records || [])]
      .filter((item) => (!search || [item.plate_no, item.vendor, item.work_performed, item.actual_work_performed, item.parts_replaced, servicePartsToText(parseServiceParts(item))].join(" ").toUpperCase().includes(search))
        && (!state.serviceTypeFilter || item.record_type === state.serviceTypeFilter)
        && (!month || String(item.service_date || "").slice(0, 7) === month)
        && (!vehicleId || item.vehicle_id === vehicleId))
      .sort((a, b) => String(b.service_date || "").localeCompare(String(a.service_date || "")));
  }

  function serviceRecordDisplayType(item = {}) {
    const type = String(item.record_type || "");
    const types = type.split(/[+,、／/]/).map((value) => value.trim()).filter(Boolean);
    if (types.length > 1) return types.map((value) => value.replace("定期保養", "保養")).join("＋");
    if (type.includes("保養")) return "保養";
    if (type.includes("維修") || type.includes("修復")) return "維修";
    return type || "其他";
  }

  function serviceTaxBreakdown(item = {}) {
    const entered = Number(item.labor_cost || 0) + Number(item.parts_cost || 0) + Number(item.other_cost || 0);
    const gross = item.tax_mode === "未稅" ? entered + Math.round(entered * 0.05) : entered;
    const net = item.tax_mode === "未稅" ? entered : Math.round(gross / 1.05);
    return { net, tax: gross - net, gross };
  }

  function serviceRecordsForVehicle(vehicle = {}) {
    return [...(state.data.vehicle_service_records || [])]
      .filter((item) => (vehicle.id && item.vehicle_id === vehicle.id) || (vehicle.plate_no && item.plate_no === vehicle.plate_no))
      .sort((a, b) => String(b.service_date || "").localeCompare(String(a.service_date || "")));
  }

  function vehicleServiceHistoryPanel(vehicle = {}) {
    const records = serviceRecordsForVehicle(vehicle).slice(0, 12);
    return `<section class="vehicle-service-history field full">
      <div class="vehicle-service-history-head">
        <div>
          <strong>車輛履歷</strong>
          <small>顯示此車最近 12 筆保養／維修紀錄</small>
        </div>
        <button class="soft-btn" type="button" data-modal="serviceRecord">新增履歷</button>
      </div>
      ${records.length ? `<div class="vehicle-service-history-list">
        ${records.map((item) => `<article class="vehicle-service-history-row">
          <span>${escapeHtml(fmtDate(item.service_date))}</span>
          <b class="${serviceRecordDisplayType(item) === "維修" ? "repair" : "maintenance"}">${escapeHtml(serviceRecordDisplayType(item))}</b>
          <span>${escapeHtml(item.vendor || "-")}</span>
          <span>${item.odometer ? `${Number(item.odometer).toLocaleString()} km` : "-"}</span>
          <strong>$${Number(item.total_cost || 0).toLocaleString()}</strong>
          <button class="soft-btn" type="button" data-service-record-detail="${escapeHtml(item.id)}">檢視</button>
        </article>`).join("")}
      </div>` : `<div class="empty compact-empty">目前沒有此車的履歷紀錄</div>`}
    </section>`;
  }

  function openServiceRecordDetail(id) {
    const item = (state.data.vehicle_service_records || []).find((row) => String(row.id) === String(id));
    if (!item) {
      showAlert("找不到這筆車輛履歷，請重新整理後再試一次。", "履歷不存在");
      return;
    }
    const modal = document.createElement("div");
    modal.className = "modal-backdrop service-detail-backdrop";
    modal.innerHTML = `<div class="modal service-detail-modal">
      <div class="loan-detail-hero service-detail-hero">
        <div>
          <small>${escapeHtml(item.plate_no || vehiclePlate(item.vehicle_id) || "車輛履歷")}</small>
          <h3>${escapeHtml(serviceRecordDisplayType(item))}｜${escapeHtml(fmtDate(item.service_date))}</h3>
          <p>${escapeHtml(item.vendor || "未指定保修廠")}</p>
        </div>
        <button class="icon-close-btn" data-close-modal aria-label="關閉"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="service-detail-grid">
        <div><small>車牌</small><strong>${escapeHtml(item.plate_no || vehiclePlate(item.vehicle_id))}</strong></div>
        <div><small>類型</small><strong>${escapeHtml(item.record_type || "-")}</strong></div>
        <div><small>里程</small><strong>${item.odometer ? `${Number(item.odometer).toLocaleString()} km` : "-"}</strong></div>
        <div><small>${escapeHtml(item.tax_mode || "含稅")}總金額</small><strong>$${Number(item.total_cost || 0).toLocaleString()}</strong></div>
        <div><small>稅金</small><strong>$${Number(item.tax_amount || 0).toLocaleString()}</strong></div>
        <div><small>工資</small><strong>$${Number(item.labor_cost || 0).toLocaleString()}</strong></div>
        <div><small>零件費</small><strong>$${Number(item.parts_cost || 0).toLocaleString()}</strong></div>
        <div><small>其他費用</small><strong>$${Number(item.other_cost || 0).toLocaleString()}</strong></div>
        <div><small>停駛時數</small><strong>${item.downtime_hours || "-"}</strong></div>
      </div>
      <div class="service-detail-section"><small>送修原因</small><p>${escapeHtml(item.complaint || "-")}</p></div>
      <div class="service-detail-section"><small>實際維修</small><p>${escapeHtml(item.actual_work_performed || item.work_performed || "-")}</p></div>
      <div class="service-detail-section"><small>更換零組件</small>${servicePartsSummary(item)}</div>
      <div class="service-detail-section"><small>保固資訊／備註</small><p>${escapeHtml([item.warranty_info, item.notes].filter(Boolean).join("\n") || "-")}</p></div>
      <div class="modal-actions"><button class="ghost-btn" data-close-modal>關閉</button><button class="primary-btn" data-modal="serviceRecord" data-id="${escapeHtml(item.id)}">編輯履歷</button></div>
    </div>`;
    document.body.appendChild(modal);
  }

  function adminFeedbacks() {
    const items = [...(state.data.feedbacks || [])].sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
    return `
      <div class="section-head"><div><h2>意見反饋</h2><small>查看、回覆並結案司機提出的問題</small></div></div>
      <div class="feedback-list feedback-workspace">
        ${items.length ? items.map((item) => `<article class="feedback-row feedback-card">
          <div><span class="message-kind personal">${escapeHtml(item.category)}</span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.driver_name)} · ${fmtDate(item.created_at)}</small><p>${escapeHtml(item.content)}</p></div>
          <div class="feedback-reply">${item.admin_reply ? `<small>目前回覆</small><p>${escapeHtml(item.admin_reply)}</p>` : `<small>尚未回覆</small>`}</div>
          ${statusBadge(item.status === "待回覆" ? "pending" : "completed")}
          <div class="feedback-card-actions">${rowActions("feedbackReply", "feedbacks", item.id)}</div>
        </article>`).join("") : `<div class="empty">目前沒有意見反饋</div>`}
      </div>
    `;
  }

  const mobileVehicleLayout=window.matchMedia("(max-width: 720px)");
  mobileVehicleLayout.addEventListener("change", () => {
    const results=document.getElementById("vehicleManagementResults");
    if(results) results.innerHTML=vehicleManagementResults();
  });

  function vehicleManagementResults() {
    const search = state.vehicleSearch.trim().toUpperCase();
    const vehicles = [...state.data.vehicles]
      .filter((vehicle) => {
        const searchable = [vehicle.plate_no, vehicle.brand, vehicle.model, vehicle.assigned_driver_names, vehicle.status, vehicle.lease_status].join(" ").toUpperCase();
        return (!search || searchable.includes(search))
          && (!state.vehicleStatusFilter || vehicle.status === state.vehicleStatusFilter)
          && (!state.vehicleRegionFilter || vehicle.vehicle_region === state.vehicleRegionFilter)
          && (!state.vehicleFuelFilter || vehicle.fuel_type === state.vehicleFuelFilter)
          && (!state.vehicleDealerFilter || vehicle.dealer_partner_id === state.vehicleDealerFilter);
      })
      .sort((a, b) => String(a.plate_no || "").localeCompare(String(b.plate_no || "")));
    const page = fleetListPage(vehicles, state.vehiclePage, 24, "data-vehicle-page");
    const content=mobileVehicleLayout.matches?vehicleMobileRows(page.rows):state.vehicleViewMode==="visual"?vehicleManagementCards(page.rows):vehicleManagementRows(page.rows);
    return content+page.controls;
  }

  function vehicleMobileRows(rows) {
    if (!rows.length) return '<div class="vehicles-mobile-results empty">找不到符合的車輛</div>';
    return `<div class="vehicles-mobile-results">${rows.map(vehicle => {
      const model = [vehicle.brand, vehicle.model].filter(Boolean).join(" ");
      return `<article class="vehicle-mobile-card">
        <div class="vehicle-mobile-summary ${state.vehicleViewMode==="visual"?"has-thumb":""}">
          <div class="vehicle-mobile-identity">
            <div class="vehicle-mobile-heading"><strong>${escapeHtml(vehicle.plate_no || "—")}</strong>${vehicleStatusBadge(vehicle.status)}</div>
            <span class="vehicle-mobile-model">${escapeHtml(model || "未設定車款")}</span>
            <span class="vehicle-mobile-driver"><small>目前使用人</small> ${escapeHtml(vehicleAssignedDriverLabel(vehicle) || "未指派")}</span>
            ${vehicleLastUseMarkup(vehicle)}
          </div>
          ${state.vehicleViewMode==="visual"?vehicleVisualArt(vehicle,vehicleDrivers(vehicle)):""}
        </div>
        <dl class="vehicle-mobile-facts">
          <div><dt>油品</dt><dd>${escapeHtml(vehicle.fuel_type || "—")}</dd></div>
          <div><dt>租賃狀態</dt><dd>${leaseStatusBadge(vehicle.lease_status)}</dd></div>
          ${vehicleInsuranceDates(vehicle)}
          <div><dt>下次定檢</dt><dd>${expiryDateBadge(vehicle.next_inspection_date,30)}</dd></div>
          <div><dt>保險公司</dt><dd>${escapeHtml(vehicle.insurance_company || "—")}</dd></div>
          <div><dt>道路救援</dt><dd>${escapeHtml(vehicle.roadside_assistance_phone || "—")}</dd></div>
        </dl>
        <div class="vehicle-card-actions">${vehicleCompactActions(vehicle)}</div>
      </article>`;
    }).join("")}</div>`;
  }

  function adminVehicles() {
    const statuses = [...new Set(state.data.vehicles.map((item) => item.status).filter(Boolean))].sort();
    const regions = [...new Set(state.data.vehicles.map((item) => item.vehicle_region).filter(Boolean))].sort();
    const fuels = [...new Set(state.data.vehicles.map((item) => item.fuel_type).filter(Boolean))].sort();
    const dealers = dealerPartners();
    return `
      <div class="vehicle-toolbar vehicle-toolbar-compact">
        <form id="vehicleSearchForm" class="vehicle-search-bar vehicle-management-toolbar" aria-label="車輛管理篩選與操作">
          <input aria-label="搜尋車輛" name="plate" value="${escapeHtml(state.vehicleSearch)}" placeholder="車牌／車款／司機" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text">
          <select aria-label="車輛狀態篩選" name="status"><option value="">狀態</option>${statuses.map((value) => `<option ${state.vehicleStatusFilter === value ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}</select>
          <select aria-label="所屬車商篩選" name="dealer"><option value="">全部車商</option>${dealers.map((dealer) => `<option value="${dealer.id}" ${state.vehicleDealerFilter === dealer.id ? "selected" : ""}>${escapeHtml(dealer.name)}</option>`).join("")}</select>
          <select aria-label="車輛區域篩選" name="region"><option value="">區域</option>${regions.map((value) => `<option ${state.vehicleRegionFilter === value ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}</select>
          <select aria-label="油品篩選" name="fuel"><option value="">油品</option>${fuels.map((value) => `<option ${state.vehicleFuelFilter === value ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}</select>
          <button class="primary-btn" type="submit">套用篩選</button>
          <button class="ghost-btn" type="button" data-action="clear-vehicle-search">重設</button>
          <div class="actions"><button type="button" class="ghost-btn ${state.vehicleViewMode === "list" ? "active" : ""}" data-vehicle-view="list">列表</button><button type="button" class="ghost-btn ${state.vehicleViewMode === "visual" ? "active" : ""}" data-vehicle-view="visual">圖像</button><button type="button" class="ghost-btn" data-export="vehicles">匯出 Excel</button><button type="button" class="ghost-btn" data-vehicle-changes>換車安排</button><button type="button" class="primary-btn" data-modal="vehicle">新增車輛</button></div>
        </form>
      </div>
      <div id="vehicleManagementResults">${vehicleManagementResults()}</div>
    `;
  }

  function resetDispatchFilters() {
    state.dispatchAdminDateFilter = today();
    state.dispatchSearch = "";
    state.dispatchDriverFilter = "";
    state.dispatchTimeFilter = "";
    state.dispatchFiltersOpen = false;
  }

  function adminDispatchCenter() {
    const dealer = state.partner?.partner_type === "dealer";
    const selectedDate = state.dispatchAdminDateFilter || today();
    const keyword = normalizedText(state.dispatchSearch || "");
    const driverKeyword = normalizedText(state.dispatchDriverFilter || "");
    const timeKeyword = String(state.dispatchTimeFilter || "").trim();
    const all = state.data.dispatch_orders || [];
    const items = all
      .filter((item) => !selectedDate || String(item.reservation_date || "").slice(0, 10) === selectedDate)
      .filter((item) => {
        const haystack = normalizedText([
          item.source_platform, item.booking_no, item.trip_type, item.city, item.district,
          item.member_name, item.phone, item.flight_no, item.stop_address, item.assigned_vendor, item.vendor_name
        ].filter(Boolean).join(" "));
        const driverText = normalizedText([item.driver_name, item.driver_phone].filter(Boolean).join(" "));
        const itemTime = String(item.reservation_time || "");
        return (!keyword || haystack.includes(keyword))
          && (!driverKeyword || driverText.includes(driverKeyword))
          && (!timeKeyword || itemTime.includes(timeKeyword));
      })
      .sort(dispatchOrderSort);
    scheduleDispatchFlightMiniStatuses(items);
    const pending = items.filter((item) => item.status !== "completed").length;
    const platformCounts = ["肯驛", "和運", "格上"].map((platform) => [platform, items.filter((item) => String(item.source_platform || "").includes(platform)).length]);
    return `<div class="dispatch-admin-shell">
    <details class="dispatch-toolbar" ${state.dispatchFiltersOpen || window.innerWidth > 900 ? "open" : ""}><summary>日期、篩選與統計 <span>${escapeHtml(selectedDate)} · ${items.length} 筆</span></summary><div class="dispatch-toolbar-body">
    <div class="section-head">
      <div><h2>派趟中心</h2></div>
      ${dealer ? "" : `<div class="actions">
        <button class="ghost-btn" data-action="pick-dispatch-excel">匯入 Excel</button>
        <input type="file" accept=".xlsx,.xls" data-dispatch-excel-import hidden>
        <button class="primary-btn" data-modal="dispatchOrder">新增派趟</button>
      </div>`}
    </div>
    <form id="dispatchSearchForm" class="loan-filter-panel dispatch-filter-panel">
      <div class="dispatch-search-row">
        <div class="dispatch-admin-date"><button class="ghost-btn" type="button" data-admin-dispatch-date-shift="-1" aria-label="前一天">‹</button><input name="date" type="date" aria-label="派趟日期" data-admin-dispatch-date-input value="${escapeHtml(selectedDate)}"><button class="ghost-btn" type="button" data-admin-dispatch-date-shift="1" aria-label="後一天">›</button></div>
        <input name="search" value="${escapeHtml(state.dispatchSearch || "")}" placeholder="搜尋訂單、平台、車商、地區、航班">
        <input name="driver" value="${escapeHtml(state.dispatchDriverFilter || "")}" placeholder="搜尋司機">
        <input name="time" value="${escapeHtml(state.dispatchTimeFilter || "")}" placeholder="時間">
        <button class="primary-btn">篩選</button>
        <button class="ghost-btn" type="button" data-action="dispatch-today">今天</button>
        <button class="ghost-btn" type="button" data-action="clear-dispatch-search">清除</button>
      </div>
    </form>
    ${state.dispatchImportSummary ? `<div class="dispatch-import-summary">${escapeHtml(state.dispatchImportSummary)}</div>` : ""}
    <div class="dispatch-kpi-grid">
      <article><small>當日派趟</small><strong>${items.length}</strong></article>
      <article><small>未完成</small><strong>${pending}</strong></article>
      ${platformCounts.map(([platform, count]) => `<article class="${platformClass(platform)}"><small>${platform}</small><strong>${count}</strong></article>`).join("")}
    </div>
    </div></details>
    <div class="dispatch-admin-list">
      ${items.length ? items.map((item) => `<div class="dispatch-admin-row">
        ${dispatchOrderCard(item, true)}
        ${dealer ? (!item.driver_id && !String(item.driver_name || "").trim() && item.status === "pending" ? `<form class="dispatch-assign-form" data-order-id="${escapeHtml(item.id)}"><label>指派司機<select name="driver_id" required><option value="">請選擇司機</option>${selectableDrivers().map(driver => `<option value="${escapeHtml(driver.id)}">${escapeHtml(driver.name)} · ${escapeHtml(driver.phone || "")}</option>`).join("")}</select></label><button class="primary-btn" type="submit">指派</button></form>` : `<span class="dispatch-assigned-label">${item.status === "pending" ? "已指派" : "已結束"}</span>`) : `<div class="actions"><button class="soft-btn dispatch-edit-btn" data-modal="dispatchOrder" data-id="${escapeHtml(item.id)}" aria-label="編輯派趟" title="編輯派趟"><span aria-hidden="true">✎</span><span class="dispatch-edit-label">編輯</span></button><button class="danger-btn dispatch-delete-btn" data-delete="dispatch_orders:${escapeHtml(item.id)}">刪除</button></div>`}
      </div>`).join("") : `<div class="empty">此日期沒有派趟資料</div>`}
    </div></div>`;
  }

  function excelCellDate(value) {
    if (!value) return "";
    if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
    const textValue = String(value).trim();
    const dateMatch = textValue.match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
    if (dateMatch) return `${dateMatch[1]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[3].padStart(2, "0")}`;
    if (typeof value === "number" && window.XLSX?.SSF) {
      const parsed = window.XLSX.SSF.parse_date_code(value);
      if (parsed) return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
    return textValue.slice(0, 10).replaceAll("/", "-");
  }

  function excelCellTime(value) {
    if (!value) return "";
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
    }
    const textValue = String(value).trim();
    const match = textValue.match(/(\d{1,2}):(\d{2})/);
    return match ? `${match[1].padStart(2, "0")}:${match[2]}` : textValue;
  }

  function findDriverForDispatch(name = "", phone = "") {
    const normalizedName = normalizedText(name);
    const normalizedPhone = String(phone || "").replace(/\D/g, "");
    const matches = selectableDrivers().filter((driver) =>
      (!normalizedName || normalizedText(driver.name) === normalizedName) &&
      (!normalizedPhone || phoneMatches(driver.phone, normalizedPhone))
    );
    return (normalizedName || normalizedPhone) && matches.length === 1 ? matches[0] : null;
  }

  function dispatchRecordFromExcelRow(row, sourceSheet = "") {
    const get = (key) => row[key] ?? "";
    // Resolve imported names against the database in data-api.
    const driver = null;
    const platform = String(get("來源平台") || get("__YFD_SOURCE") || "").trim();
    const booking = String(get("預約編號") || get("__YFD_BOOKING") || "").trim();
    return {
      source_platform: platform,
      booking_no: booking,
      assigned_vendor: String(get("指定車商") || "").trim(),
      vendor_name: String(get("車商") || "").trim(),
      driver_id: driver?.id || null,
      driver_name: driver?.name || String(get("司機姓名") || "").trim(),
      driver_phone: driver?.phone || String(get("司機電話") || "").trim(),
      status: "pending",
      trip_type: String(get("類型") || "").trim(),
      reservation_date: excelCellDate(get("預約日期")),
      reservation_time: excelCellTime(get("預約時間")),
      vehicle_type: String(get("車型") || "").trim(),
      terminal: String(get("航站") || "").trim(),
      city: String(get("縣市") || "").trim(),
      district: String(get("區域") || "").trim(),
      customer_type: String(get("客戶別") || "").trim(),
      member_name: String(get("會員姓名") || "").trim(),
      phone: String(get("電話") || "").trim(),
      adult_count: String(get("成人數") || "").trim(),
      child_count: String(get("兒童數") || "").trim(),
      luggage: String(get("行李") || "").trim(),
      flight_no: String(get("航班編號") || "").replace(/\s+/g, "").toUpperCase(),
      stop_address: String(get("停站地址") || "").trim(),
      child_seat: String(get("請準備安全座椅") || "").trim(),
      project_type: String(get("專案別") || "").trim(),
      vendor_notes: String(get("車商備註") || "").trim(),
      car_no: String(get("車號") || "").trim(),
      car_model: String(get("車款") || "").trim(),
      flight_time: String(get("起飛/抵達時間") || "").trim(),
      other_notes: String(get("其它註記") || "").trim(),
      graphic_notes: String(get("圖形備註") || "").trim(),
      source_sheet: sourceSheet,
      raw_json: row
    };
  }

  async function importDispatchExcelFile(file) {
    await ensureOptionalLibrary("excel");
    const buffer = await file.arrayBuffer();
    const workbook = window.XLSX.read(buffer, { type: "array", cellDates: true });
    const sheetName = workbook.SheetNames.find((name) => name.includes("混合派趟")) || workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows = window.XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });
    const records = rows
      .map((row) => dispatchRecordFromExcelRow(row, sheetName))
      .filter((record) => record.source_platform && record.booking_no);
    if (!records.length) throw new Error("Excel 內找不到可匯入的派趟資料。");
    const replace_dates = [...new Set(records.map((record) => record.reservation_date).filter(Boolean))].sort();
    const result = await apiRequest("bulk_upsert_dispatch_orders", { records, replace_dates });
    resetDispatchFilters();
    state.dispatchAdminDateFilter = replace_dates[0] || today();
    state.dispatchImportSummary = `已匯入/更新 ${result.count ?? records.length} 筆派趟資料；日期：${replace_dates.join("、") || "未提供"}；目前顯示：${state.dispatchAdminDateFilter}（來源工作表：${sheetName}）`;
    await loadAll();
    render();
  }

  function adminVehicleTypes() {
    const keyword = String(state.vehicleTypeSearch || "").trim().toUpperCase();
    const items = [...(state.data.vehicle_types || [])]
      .filter((item) => !keyword || [item.brand, item.model, item.fuel_type, item.purchase_dealer, item.sales_person].join(" ").toUpperCase().includes(keyword))
      .sort((a, b) => [a.brand, a.model].filter(Boolean).join(" ").localeCompare([b.brand, b.model].filter(Boolean).join(" "), "zh-Hant"));
    return `
      <div class="vehicle-toolbar vehicle-type-toolbar">
        <div><h2>車種管理</h2><small>建立車款資料後，車輛圖像模式會自動套用照片</small></div>
        <form id="vehicleTypeSearchForm" class="vehicle-type-search">
          <input name="search" value="${escapeHtml(state.vehicleTypeSearch || "")}" placeholder="搜尋廠牌、車款、油品或經銷商">
          <button class="primary-btn" type="submit">搜尋</button>
          ${state.vehicleTypeSearch ? `<button class="ghost-btn" type="button" data-action="clear-vehicle-type-search">清除</button>` : ""}
        </form>
        <div class="actions"><button class="primary-btn" data-modal="vehicleType">新增車種</button></div>
      </div>
      <div class="vehicle-type-grid">
        ${items.length ? items.map(vehicleTypeCard).join("") : `<div class="empty">目前沒有車種資料</div>`}
      </div>
    `;
  }

  function vehicleTypeCard(item) {
    return `<article class="vehicle-type-card">
      <div class="vehicle-type-photo-box">
        ${item.photo_url ? `<img src="${escapeHtml(item.photo_url)}" alt="${escapeHtml([item.brand, item.model].filter(Boolean).join(" "))}">` : carIconSvg()}
      </div>
      <div class="vehicle-type-body">
        <strong>${escapeHtml([item.brand, item.model].filter(Boolean).join(" ") || "未命名車種")}</strong>
        <div class="vehicle-type-meta">
          <span>排氣量 <b>${escapeHtml(item.displacement || "-")}</b></span>
          <span>油品 <b>${escapeHtml(item.fuel_type || "-")}</b></span>
          <span>經銷商 <b>${escapeHtml(item.purchase_dealer || "-")}</b></span>
          <span>購入價格 <b>${Number(item.purchase_price || 0) ? `$${Number(item.purchase_price || 0).toLocaleString()}` : "-"}</b></span>
        </div>
        ${item.notes ? `<p>${escapeHtml(item.notes)}</p>` : ""}
      </div>
      <div class="vehicle-type-actions">${rowActions("vehicleType", "vehicle_types", item.id)}</div>
    </article>`;
  }

  function canShowTaskDetail(table, item) {
    return !(table === "payment_notices" && item.fee_type === "薪資") || state.unlockedSalaryPayments.has(item.id);
  }

  function driverTaskBody(table, item, isMaint) {
    if (table === "payment_notices" && item.fee_type === "薪資" && !state.unlockedSalaryPayments.has(item.id)) {
      return `<div class="salary-locked-card">
        <strong>薪資單已加密</strong>
        <span>請先輸入身分證字號，驗證通過後才能查看內容與附件。</span>
        <button class="primary-btn" data-unlock-salary="${item.id}">驗證查看</button>
      </div>`;
    }
    return `<div class="lux-item-body">
      ${isMaint ? maintenanceSchedule(item) : ""}
      ${escapeHtml(item.content || item.description || item.memo || "無詳細內容")}
    </div>`;
  }

  function vehicleHistoryButtons(vehicle) {
    return `<button type="button" class="soft-btn" data-vehicle-policy="${escapeHtml(vehicle.id)}">保單</button>
      ${adminCan("fleetCases") ? `<button type="button" class="soft-btn" data-vehicle-fines="${escapeHtml(vehicle.id)}">罰單</button>` : ""}`;
  }

  function vehicleInsuranceDates(vehicle) {
    return ["compulsory", "voluntary"].map(type => `<div><dt>${type === "compulsory" ? "強制險到期" : "任意險到期"}</dt>
      <dd>${expiryDateBadge(vehicle[type + "_insurance_expiry"], 30)}</dd></div>`).join("");
  }

  function vehicleCompactActions(vehicle) {
    return '<button class="soft-btn" data-modal="vehicleFolder" data-id="'+vehicle.id+'">資料</button>'+vehicleHistoryButtons(vehicle)+'<button class="soft-btn" data-modal="vehicle" data-id="'+vehicle.id+'">編輯</button>';
  }

  function vehicleManagementRows(vehicles) {
    if (!vehicles.length) return `<div class="empty">找不到符合的車輛</div>`;
    return `<div class="vehicle-management-list">${vehicles.map((vehicle) => `
      <article class="vehicle-management-row">
        <div class="vehicle-primary">
          <strong>${escapeHtml(vehicle.plate_no || "-")}</strong>
          <div class="vehicle-make-model">
            <span><small>品牌</small>${escapeHtml(vehicle.brand || "-")}</span>
            <span><small>車款</small>${escapeHtml(vehicle.model || "-")}</span>
          </div>
        </div>
        <dl class="vehicle-row-facts">
          <div><dt>目前使用人</dt><dd>${escapeHtml(vehicleAssignedDriverLabel(vehicle))}${vehicleLastUseMarkup(vehicle)}</dd></div>
          <div><dt>油品</dt><dd>${escapeHtml(vehicle.fuel_type || "-")}</dd></div>
          <div class="vehicle-status-fact"><dt>目前狀態</dt><dd>${vehicleStatusBadge(vehicle.status)}</dd></div>
          <div class="vehicle-status-fact"><dt>租賃狀態</dt><dd>${leaseStatusBadge(vehicle.lease_status)}</dd></div>
          ${vehicleInsuranceDates(vehicle)}
          <div><dt>下次定檢</dt><dd>${expiryDateBadge(vehicle.next_inspection_date, 30)}</dd></div>
          <div><dt>保險公司</dt><dd>${escapeHtml(vehicle.insurance_company || "-")}</dd></div>
          <div><dt>道路救援</dt><dd>${escapeHtml(vehicle.roadside_assistance_phone || "-")}</dd></div>
        </dl>
        <div class="vehicle-row-actions">${vehicleCompactActions(vehicle)}</div>
      </article>
    `).join("")}</div>`;
  }

  function adminMarquee() {
    return `
      <div class="section-head"><h2>跑馬燈號</h2><div class="inline-actions"><button class="primary-btn" data-modal="marqueeMessage">新增跑馬燈號</button></div></div>
      ${table(["通知內容", "狀態", "建立日期", "操作"], (state.data.marquee_messages || []).map((item) => [
        item.message || "",
        item.active === false ? `<span class="status returned">停用</span>` : `<span class="status done">啟用</span>`,
        fmtDate(item.created_at),
        rowActions("marqueeMessage", "marquee_messages", item.id)
      ]))}
    `;
  }

  function vehicleLastUseMarkup(vehicle) {
    const returned = parseVehicleDriverHistory(vehicle).filter(row => row.returned_at && row.end_at).sort((a,b) => String(b.returned_at).localeCompare(String(a.returned_at)))[0];
    return returned ? '<small class="vehicle-last-use">最後使用日：' + escapeHtml(formDate(returned.end_at)) + ' · ' + escapeHtml(returned.driver_name || driverName(returned.driver_id)) + '</small>' : '';
  }

  function vehicleManagementCards(vehicles) {
    if (!vehicles.length) return `<div class="empty">找不到符合的車輛</div>`;
    return `<div class="vehicle-visual-grid">${vehicles.map((vehicle) => {
      const drivers = vehicleDrivers(vehicle);
      return `<article class="vehicle-visual-card">
        <div class="vehicle-visual-top">
          <span class="vehicle-plate-art">${escapeHtml(vehicle.plate_no || "-")}</span>
          <span class="vehicle-status-pair">${vehicleStatusBadge(vehicle.status)}${leaseStatusBadge(vehicle.lease_status)}</span>
        </div>
        ${vehicleVisualArt(vehicle, drivers)}
        <div class="vehicle-visual-info">
          <strong>${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" ") || "-")}</strong>
          <small>目前使用人：${escapeHtml(vehicleAssignedDriverLabel(vehicle) || "-")}</small>${vehicleLastUseMarkup(vehicle)}
          <small>油品：${escapeHtml(vehicle.fuel_type || "-")} ｜ 租賃：${escapeHtml(vehicle.lease_status || "-")} ｜ 保險：${escapeHtml(vehicle.insurance_company || "-")}</small>
          <small>道路救援：${escapeHtml(vehicle.roadside_assistance_phone || "-")}</small>
          <dl class="vehicle-visual-expiries">${vehicleInsuranceDates(vehicle)}</dl>
        </div>
        <div class="vehicle-card-actions">${vehicleCompactActions(vehicle)}</div>
      </article>`;
    }).join("")}</div>`;
  }

  function vehicleDrivers(vehicle) {
    const activeDrivers = vehicleActiveDriverRecords(vehicle);
    if (vehicleHasDriverHistory(vehicle)) {
      const ids = activeDrivers.map((item) => String(item.driver_id || "")).filter(Boolean);
      const names = activeDrivers.map((item) => String(item.driver_name || "")).filter(Boolean);
      return (state.data.drivers || []).filter((driver) => activeDrivers.some(item=>item.driver_id?String(item.driver_id)===String(driver.id):String(item.driver_name||'').trim()===driver.name));
    }
    const names = String(vehicle.assigned_driver_names || "").split("/").map((name) => name.trim()).filter(Boolean);
    return (state.data.drivers || []).filter((driver) => vehicle.current_driver_id === driver.id || names.includes(driver.name));
  }

  function vehicleAssignedDriverLabel(vehicle, fallbackToDealer = true) {
    const activeNames = vehicleActiveDriverRecords(vehicle).map((item) => item.driver_id ? ((state.data.drivers||[]).find(d=>d.id===item.driver_id)?.name||item.driver_name||driverName(item.driver_id)) : item.driver_name).filter(Boolean);
    const driverLabel = vehicleHasDriverHistory(vehicle)?activeNames.join("/"):(vehicle.assigned_driver_names || (vehicle.current_driver_id ? driverName(vehicle.current_driver_id) : ""));
    return driverLabel || (fallbackToDealer ? partnerName(vehicle.dealer_partner_id) : "") || "";
  }

  function parseVehicleDriverHistory(vehicle = {}) {
    const raw = vehicle.driver_history;
    if (Array.isArray(raw)) return raw;
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw || "[]");
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  }

  function vehicleActiveDriverRecords(vehicle = {}, currentDate = today()) {
    return parseVehicleDriverHistory(vehicle)
      .filter((item) => String(item.driver_name || item.driver_id || "").trim())
      .filter((item) => {
        if (currentDate === today() && item.returned_at && Number.isFinite(Date.parse(item.returned_at)) && Date.parse(item.returned_at) <= Date.now()) return false;
        const startDate = formDate(item.start_at);
        const endDate = formDate(item.end_at);
        const valid=raw=>!raw||(/^\d{4}-\d{2}-\d{2}$/.test(String(raw).slice(0,10))&&Number.isFinite(Date.parse(String(raw).slice(0,10)))&&new Date(String(raw).slice(0,10)).toISOString().slice(0,10)===String(raw).slice(0,10));return valid(item.start_at)&&valid(item.end_at)&&(!startDate||startDate<=currentDate)&&(!endDate||endDate>=currentDate);
      });
  }

  function vehicleInitialDriverHistory(vehicle = {}) {
    const history = parseVehicleDriverHistory(vehicle);
    if (history.length) return history;
    const names = String(vehicle.assigned_driver_names || "")
      .split("/")
      .map((name) => name.trim())
      .filter(Boolean);
    const rows = [];
    if (vehicle.current_driver_id) {
      rows.push({ id: uid(), start_at: "", end_at: "", driver_id: vehicle.current_driver_id, driver_name: driverName(vehicle.current_driver_id), notes: "" });
    }
    names.forEach((name) => {
      if (!rows.some((row) => row.driver_name === name)) {
        const driver = (state.data.drivers || []).find((item) => item.name === name);
        rows.push({ id: uid(), start_at: "", end_at: "", driver_id: driver?.id || "", driver_name: name, notes: "" });
      }
    });
    return rows;
  }

  function collectVehicleDriverHistory(form) {
    const rows = Array.from(form.querySelectorAll("[data-vehicle-driver-row]"));
    return rows.map((row) => {
      const nameInput = row.querySelector("[data-driver-history-search]");
      const idInput = row.querySelector("[data-driver-history-id]");
      let original = {}; try { original = JSON.parse(row.dataset.historyRecord || '{}'); } catch {}
      return {
        ...original,
        id: row.dataset.historyId || uid(),
        start_at: row.querySelector('[name="driver_history_start_at"]')?.value || "",
        end_at: row.querySelector('[name="driver_history_end_at"]')?.value || "",
        driver_id: idInput?.value || "",
        driver_name: String(nameInput?.value || "").trim(),
        notes: row.querySelector('[name="driver_history_notes"]')?.value || ""
      };
    }).filter((item) => item.start_at || item.end_at || item.driver_id || item.driver_name || item.notes);
  }

  function vehicleFallbackPartnerAvatar(vehicle) {
    const partner = partnerById(vehicle.dealer_partner_id);
    if (!partner) return `<span class="driver-avatar-bubble empty-avatar" title="未指定">未</span>`;
    const title = escapeHtml(partner.name || "所屬車商");
    const initial = escapeHtml(String(partner.name || "?").slice(0, 1));
    const logo = partner.logo_url
      ? `<img src="${escapeHtml(partner.logo_url)}" alt="${title}" onerror="this.remove();this.closest('.driver-avatar-bubble').textContent='${initial}'">`
      : initial;
    return `<span class="driver-avatar-bubble partner-avatar-bubble" title="${title}">${logo}</span>`;
  }

  function vehicleTypeForVehicle(vehicle = {}) {
    const brand = normalizedText(vehicle.brand);
    const model = normalizedText(vehicle.model);
    if (!brand && !model) return null;
    const types = state.data.vehicle_types || [];
    return types.find((item) => normalizedText(item.brand) === brand && normalizedText(item.model) === model)
      || types.find((item) => model && normalizedText(item.model) === model)
      || types.find((item) => brand && normalizedText(item.brand) === brand);
  }

  function vehicleVisualArt(vehicle, drivers = []) {
    const type = vehicleTypeForVehicle(vehicle);
    const photo = type?.photo_url
      ? `<img class="vehicle-type-photo" src="${escapeHtml(type.photo_url)}" alt="${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" ") || "車種照片")}">`
      : carIconSvg();
    return `<div class="vehicle-art ${type?.photo_url ? "has-photo" : ""}">
      ${photo}
      <div class="vehicle-driver-avatars">${drivers.length ? drivers.slice(0, 4).map(driverAvatarBubble).join("") : vehicleFallbackPartnerAvatar(vehicle)}</div>
    </div>`;
  }

  function parseVehicleFiles(vehicle = {}) {
    if (Array.isArray(vehicle.vehicle_files)) return vehicle.vehicle_files;
    try { return JSON.parse(vehicle.vehicle_files || "[]"); } catch { return []; }
  }

  function vehicleInsuranceFiles(vehicle = {}) {
    return (state.data.insurance_requests || [])
      .filter((item) => item.vehicle_id === vehicle.id || (!item.vehicle_id && vehicle.plate_no && item.plate_no === vehicle.plate_no))
      .flatMap((item) => [
        ...(Array.isArray(item.quote_files) && item.quote_files.length
          ? item.quote_files.map((file, index) => ({ url: file.url, name: file.name || `${vehicle.plate_no} 報價單${index + 1}`, type: file.type || "", group: "保險報價" }))
          : [item.quote_url ? { url: item.quote_url, name: item.quote_name || `${vehicle.plate_no} 報價單`, type: "", group: "保險報價" } : null]),
        item.policy_url ? { url: item.policy_url, name: item.policy_name || `${vehicle.plate_no} 保單`, type: "", group: "保單" } : null,
        item.receipt_url ? { url: item.receipt_url, name: item.receipt_name || `${vehicle.plate_no} 收據`, type: "", group: "收據" } : null,
        item.document_policy_url ? { url: item.document_policy_url, name: item.document_policy_name || `${vehicle.plate_no} 補發保單`, type: "", group: "補發保單" } : null,
        item.document_receipt_url ? { url: item.document_receipt_url, name: item.document_receipt_name || `${vehicle.plate_no} 補發收據`, type: "", group: "補發收據" } : null
      ].filter(Boolean));
  }

  async function openVehicleHistory(id, kind) {
    const vehicle = state.data.vehicles.find(row => row.id === id);
    if (!state.admin || !adminCan("vehicles") || !vehicle || (kind === "fines" && !adminCan("fleetCases"))) return;
    const title = kind === "fines" ? "歷史罰單" : "保單資料";
    const token = state.apiSession;
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `<section class="modal fleet-case-modal vehicle-history-modal" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="modal-title"><div><small>${escapeHtml(vehicle.plate_no)}</small><h3>${title}</h3></div>
        <button type="button" class="ghost-btn" data-close-modal aria-label="關閉">×</button></div>
      <div class="modal-form-body" data-vehicle-history-body></div>
    </section>`;
    document.body.appendChild(modal);
    modal.querySelector("[data-close-modal]").focus();
    const body = modal.querySelector("[data-vehicle-history-body]");
    async function load() {
      body.innerHTML = '<p role="status">正在載入車輛資料…</p>';
      try {
        const result = kind === "fines" ? await apiRequest("load_fleet_fines", { vehicle_id: id })
          : await apiRequest("load_fleet_operations", { section: "policy", vehicle_id: id });
        if (!modal.isConnected || token !== state.apiSession) return;
        if (kind === "fines") {
          const fines = (result.fines || []).sort((a, b) => String(b.fine_date || "").localeCompare(String(a.fine_date || "")) || a.id.localeCompare(b.id));
          const showPage = page => {
            const visible = fleetListPage(fines, page, 10, "data-history-page", "筆");
            body.innerHTML = `<div class="vehicle-history-rows">${visible.rows.map(row => `<article>
              <div><strong>${escapeHtml(row.ticket_number || row.fine_type || "罰單")}</strong>
                <small>${escapeHtml(fmtDate(row.fine_date))} · ${escapeHtml(row.archived_at ? "已封存" : row.status || "待處理")}</small>
                ${row.violation ? `<small>${escapeHtml(row.violation)}</small>` : ""}</div>
              <strong>${fleetFineMoney(row.amount)}</strong>
              <button class="ghost-btn" data-fleet-fine="${escapeHtml(row.id)}">明細</button>
            </article>`).join("") || '<p class="empty">此車目前沒有歷史罰單。</p>'}</div>${visible.controls}`;
          };
          body.onclick = event => {
            const page = event.target.closest("[data-history-page]")?.dataset.historyPage;
            if (page) showPage(Number(page));
          };
          showPage(1);
        } else {
          const folderPolicies = parseVehicleFiles(vehicle)
            .filter(file => file?.url && (vehicleFileCategory(file) !== "other" || /保單|投保證明|(?:^|\W)policy(?:\W|$)/i.test([file.name, file.group].filter(Boolean).join(" "))))
            .map(file => ({ ...file, group: "車輛資料夾" }));
          const files = [...vehicleInsuranceFiles(vehicle), ...folderPolicies];
          const uniqueFiles = [...new Map(files.map(file => [file.url, file])).values()];
          const policy = fleetPolicyVehicle(vehicle, result.rows, partnerById(vehicle.dealer_partner_id)?.name);
          body.innerHTML = fleetPolicyCard(policy, true) + (uniqueFiles.length ? `<section class="vehicle-folder-section">
            <h4>已上傳的保險文件</h4><div class="vehicle-file-list">${uniqueFiles.map(file => vehicleFileChip(file)).join("")}</div></section>` : "");
        }
      } catch (error) {
        if (!modal.isConnected || token !== state.apiSession) return;
        body.innerHTML = `<p role="alert">${escapeHtml(error.message)}</p><button type="button" class="ghost-btn" data-retry-vehicle-history>重試</button>`;
        body.querySelector("[data-retry-vehicle-history]").onclick = load;
      }
    }
    await load();
  }

  const vehicleDocumentLabels = {
    registration: "車輛行照", voluntary: "車輛任意險保單", compulsory: "車輛強制險保單", other: "其他文件"
  };

  function vehicleFileCategory(file) {
    if (["voluntary", "compulsory", "other"].includes(file.category)) return file.category;
    const label = [file.group, file.name].filter(Boolean).join(" ");
    if (/任意險|任意保險/.test(label)) return "voluntary";
    if (/強制險|強制保險|強制汽車責任/.test(label)) return "compulsory";
    return "other";
  }

  function vehicleFolderList(files, category, extra = []) {
    const uploaded = files.flatMap((file, index) => vehicleFileCategory(file) === category
      ? [vehicleFileChip(file, index, true)] : []);
    const links = [...uploaded, ...extra.map(file => vehicleFileChip(file))];
    return links.join("") || '<span class="muted-chip">尚未新增文件</span>';
  }

  function refreshVehicleFolderLists(form, files) {
    for (const list of form.querySelectorAll("[data-vehicle-file-list]")) {
      const category = list.dataset.vehicleFileList;
      list.innerHTML = vehicleFolderList(files, category, form.vehicleInsuranceExtras?.filter(file => vehicleFileCategory(file) === category));
    }
  }

  function vehicleRegistrationLink(url, name) {
    return url ? vehicleFileChip({ url, name: name || vehicleDocumentLabels.registration }) : '<span class="muted-chip">尚未上傳行照</span>';
  }

  function vehicleFolderForm(vehicle = {}) {
    const files = parseVehicleFiles(vehicle);
    const extras = vehicleInsuranceFiles(vehicle);
    const section = ([category, label]) => {
      const registration = category === "registration";
      const links = registration
        ? `<div class="vehicle-file-list" data-folder-registration>${vehicleRegistrationLink(vehicle.registration_doc_url, vehicle.registration_doc_name)}</div>`
        : `<div class="vehicle-file-list" data-vehicle-file-list="${category}">${vehicleFolderList(files, category, extras.filter(file => vehicleFileCategory(file) === category))}</div>`;
      return `<article class="vehicle-folder-section">
        <h4>${label}</h4>${links}
        ${category === "voluntary" || category === "compulsory" ? `<div class="vehicle-file-list" data-imported-vehicle-policy="${category}"></div>` : ""}
        <div class="attachment-upload-row">
          <label class="vehicle-document-pick"><span>${category === "other" ? "選擇檔案並命名" : "選擇檔案"}</span>
            <input type="file" data-vehicle-document-upload="${category}" aria-label="上傳${label}"
              ${category !== "other" ? 'accept="image/*,application/pdf"' : ""}></label>
          <span data-attachment-status role="status"></span>
        </div>
      </article>`;
    };
    return `<input type="hidden" name="plate_no" value="${escapeHtml(vehicle.plate_no || "")}">
      <input type="hidden" name="vehicle_files" value="${escapeHtml(JSON.stringify(files))}" data-vehicle-files-json>
      <input type="hidden" name="registration_doc_url" value="${escapeHtml(vehicle.registration_doc_url || "")}" disabled>
      <input type="hidden" name="registration_doc_name" value="${escapeHtml(vehicle.registration_doc_name || "")}" disabled>
      <section class="vehicle-folder-panel field full">
        <div class="vehicle-folder-head">
          <span class="vehicle-plate-art">${escapeHtml(vehicle.plate_no || "-")}</span>
          <strong>${escapeHtml([vehicle.brand, vehicle.model].filter(Boolean).join(" ") || "車輛文件")}</strong>
        </div>
        <div class="vehicle-document-grid">${Object.entries(vehicleDocumentLabels).map(section).join("")}</div>
      </section>`;
  }

  async function loadVehicleFolderPolicies(form, vehicle) {
    try {
      const { rows } = await apiRequest("load_fleet_operations", { section: "policy", vehicle_id: vehicle.id });
      if (!form.isConnected) return;
      for (const row of rows || []) {
        const container = [...form.querySelectorAll("[data-imported-vehicle-policy]")]
          .find(item => item.dataset.importedVehiclePolicy === row.policy_type);
        if (!container) continue;
        container.innerHTML = row.has_file
          ? fleetPolicyButtons(row, vehicle.id, "soft-btn")
          : row.legacy_reference ? fleetDocumentLinks(row) : "";
      }
    } catch {
      if (!form.isConnected) return;
      for (const container of form.querySelectorAll("[data-imported-vehicle-policy]")) {
        container.textContent = "暫時無法讀取已匯入的保單。";
      }
    }
  }

  function vehicleFileChip(file, index = -1, removable = false) {
    return `<span class="vehicle-file-chip">
      <button type="button" data-preview-file="${escapeHtml(file.url || "")}" data-preview-name="${escapeHtml(file.name || "車輛文件")}" data-preview-type="${escapeHtml(file.type || "")}">${escapeHtml(file.group ? `${file.group}｜${file.name || "檔案"}` : file.name || "檔案")}</button>
      ${removable ? `<button type="button" data-vehicle-file-remove="${index}">刪除</button>` : ""}
    </span>`;
  }

  function vehicleRegistrationField(v = {}) {
    return `<div class="field full attachment-field">
      <label>車輛行照</label>
      <input type="hidden" name="registration_doc_url" value="${escapeHtml(v.registration_doc_url || "")}" data-attachment-url data-registration-doc-url>
      <input type="hidden" name="registration_doc_name" value="${escapeHtml(v.registration_doc_name || "")}" data-attachment-name data-registration-doc-name>
      <div class="attachment-upload-row">
        <input type="file" accept="image/*,application/pdf" data-attachment-upload data-vehicle-registration-upload data-document-label="行照">
        <span data-attachment-status>${v.registration_doc_url ? `已上傳：${escapeHtml(v.registration_doc_name || "行照")}` : "支援圖片或 PDF，會存放於 Supabase 車輛文件"}</span>
        ${v.registration_doc_url ? `<button class="soft-btn" type="button" data-preview-file="${escapeHtml(v.registration_doc_url)}" data-preview-name="${escapeHtml(v.registration_doc_name || `${v.plate_no || "車輛"} 行照`)}" data-preview-type="">查看</button>` : ""}
      </div>
    </div>`;
  }

  function driverAvatarBubble(driver) {
    const image = driver.photo_url ? `<img src="${escapeHtml(driver.photo_url)}" alt="${escapeHtml(driver.name || "駕駛")}">` : "";
    return `<span class="driver-avatar-bubble" title="${escapeHtml(driver.name || "")}">${image || escapeHtml(String(driver.name || "?").slice(0, 1))}</span>`;
  }

  function carIconSvg() {
    return `<svg viewBox="0 0 280 130" aria-hidden="true"><path d="M55 80h170l-18-40c-5-11-15-18-27-18H103c-12 0-22 7-27 18L55 80Z" fill="#f8fafc" stroke="#c9d2df" stroke-width="6"/><path d="M86 76 101 44h76l16 32H86Z" fill="#dceaf7"/><path d="M35 75h210c13 0 24 11 24 24v9H12v-9c0-13 10-24 23-24Z" fill="#253142"/><circle cx="73" cy="108" r="18" fill="#111827"/><circle cx="207" cy="108" r="18" fill="#111827"/><circle cx="73" cy="108" r="7" fill="#e5edf6"/><circle cx="207" cy="108" r="7" fill="#e5edf6"/></svg>`;
  }

  function adminLoginSlogans() {
    return `
      <div class="section-head"><h2>\u6a19\u8a9e\u7ba1\u7406</h2><button class="primary-btn" data-modal="loginSlogan">\u65b0\u589e\u6a19\u8a9e</button></div>
      ${table(["\u6a19\u8a9e", "\u6392\u5e8f", "\u72c0\u614b", "\u5efa\u7acb\u65e5\u671f", "\u64cd\u4f5c"], (state.data.login_slogans || []).map((item) => [
        escapeHtml(item.message || ""),
        Number(item.sort_order || 0),
        item.active === false ? `<span class="status returned">\u505c\u7528</span>` : `<span class="status done">\u555f\u7528</span>`,
        fmtDate(item.created_at),
        rowActions("loginSlogan", "login_slogans", item.id)
      ]))}
    `;
  }

  function adminAnnouncements() {
    return `
      <div class="section-head"><h2>公告管理</h2><button class="primary-btn" data-modal="announcement">新增公告</button></div>
      ${table(["標題", "通知車商", "內容", "建立日期", "已讀數", "操作"], state.data.announcements.map((a) => [
        a.title, a.target_fleet || "全部車商", `${escapeHtml(a.content || "")}${attachmentLink(a)}`, fmtDate(a.created_at), state.data.announcement_reads.filter((r) => r.announcement_id === a.id).length, rowActions("announcement", "announcements", a.id)
      ]))}
    `;
  }

  function adminPayments(){return '<section id="paymentsRoot"></section>';}
  function adminTaskManager(tableName, title) {
    if(tableName==="payment_notices")return adminPayments();
    const modal = tableName === "maintenance_notifications" ? "maintenanceNotification" : tableName === "personal_messages" ? "personalMessage" : "paymentNotice";
    return `
      <div class="section-head"><h2>${title}</h2><div class="actions">${tableName === "maintenance_notifications" ? `<button class="ghost-btn" data-action="refresh-maintenance-batches">重新整理狀態</button><button class="ghost-btn" data-action="bulk-maintenance-notification">群發通知</button>` : ""}<button class="primary-btn" data-modal="${modal}">新增${title}</button></div></div>
      ${tableName === "maintenance_notifications" ? maintenanceBatchOverview() : ""}
      ${table(taskHeaders(tableName), state.data[tableName].filter(x=>tableName !== "maintenance_notifications" || !x.batch_id).map((x) => taskRow(tableName, x)))}
    `;
  }

  function renderFleetNotifications(view) {
    const notifications = state.data.maintenance_notifications || [];
    const q = normalizedText(view.noticeQuery || "");
    const matches = notifications.filter(row => !row.batch_id &&
      (!view.noticeStatus || row.status === view.noticeStatus) &&
      (!q || normalizedText([driverName(row.driver_id), vehicleName(row.vehicle_id), row.vendor, row.content].join(" ")).includes(q)))
      .sort((a, b) => String(b.service_date || "").localeCompare(String(a.service_date || "")));
    const page = fleetListPage(matches, view.noticePage, 20, "data-notice-page", "筆");
    const batches = state.data.maintenance_notification_batches || [];
    const batchPage = fleetListPage([...batches].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))), view.batchPage, 10, "data-batch-page", "批");
    return `<section class="fleet-surface fleet-notification-panel">
      <div class="fleet-list-toolbar">
        <form id="fleetNoticeSearch" class="fleet-ops-search">
          <input type="search" name="q" aria-label="搜尋保養通知" placeholder="車牌、駕駛、保養廠或內容" value="${escapeHtml(view.noticeQuery || "")}">
          <select name="status" aria-label="保養通知狀態">
            ${[["", "全部狀態"], ["pending", "待處理"], ["completed", "已完成"], ["returned", "已退回（舊紀錄）"],["cancelled","取消"]]
              .map(([key, label]) => `<option value="${key}"${view.noticeStatus === key ? " selected" : ""}>${label}</option>`).join("")}
          </select><button type="submit" class="ghost-btn">搜尋</button>
        </form>
        <div class="actions"><button class="ghost-btn" data-action="refresh-maintenance-batches">重新整理</button>
          <button class="ghost-btn" data-action="bulk-maintenance-notification">群發通知</button>
          <button class="primary-btn" data-modal="maintenanceNotification">新增保養通知</button></div>
      </div>
      ${page.rows.length ? table(taskHeaders("maintenance_notifications"), page.rows.map(row => {const cells=taskRow("maintenance_notifications",row);cells[cells.length-1]+='<button class="ghost-btn" data-service-photos="'+row.id+'">照片</button>';return cells;}), "fleet-notification-table")
        : '<p class="empty">沒有符合條件的個別保養通知。</p>'}
      ${page.controls}
    </section>
    <section class="fleet-surface fleet-notification-panel"><h3>群發紀錄 <small>${batches.length} 批</small></h3>
      ${batches.length ? maintenanceBatchOverview(batchPage.rows) : '<p class="empty">尚無群發紀錄。</p>'}${batchPage.controls}</section>`;
  }

  async function sendBulkMaintenanceNotification() {
    if (!state.admin || !adminCan("maintenanceNotifications")) return;
    await ensureAdminWorkspaceData();
    const dealers = (state.data.insurance_partners || []).filter(item=>item.partner_type === "dealer" && item.active !== false).sort((a,b)=>String(a.name).localeCompare(String(b.name),"zh-Hant"));
    const fleets = [...new Set((state.data.vehicles || []).map(vehicle=>vehicle.fleet_name).filter(Boolean))].sort();
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `<section class="modal staff-editor maintenance-broadcast-editor"><div class="modal-title"><div><small>依車隊指派給目前駕駛</small><h3>群發通知</h3></div><button type="button" class="staff-text-btn" data-close-modal aria-label="關閉群發通知">×</button></div><form id="maintenanceBroadcastForm"><div class="modal-form-body"><label class="broadcast-label" for="broadcastFleet">選擇車隊／車商</label><select id="broadcastFleet" name="fleet" required><option value="">請選擇車隊／車商</option><option value="all">全部車隊</option><optgroup label="所屬車商">${dealers.map(item=>`<option value="dealer:${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join("")}</optgroup><optgroup label="車隊編組">${fleets.map(name=>`<option value="fleet:${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("")}</optgroup></select><fieldset class="broadcast-kinds" disabled><legend>通知項目（可複選）</legend>${Object.entries(maintenanceNoticeLabels()).map(([key,label])=>`<label><input type="checkbox" name="kinds" value="${key}"><span>${label}</span></label>`).join("")}<textarea name="other" maxlength="1000" placeholder="輸入其他通知內容" hidden></textarea></fieldset><p class="broadcast-hint">柴油精添加僅通知柴油車；其他項目通知所選車隊的目前駕駛。已出售、報廢車與無綁定司機帳號的車輛會略過。</p><div data-broadcast-preview></div><p class="error" data-broadcast-error hidden></p></div><div class="modal-actions"><button class="ghost-btn" type="button" data-close-modal>取消</button><button class="primary-btn" type="submit">預覽通知</button></div></form></section>`;
    document.body.appendChild(modal);
    const form = modal.querySelector("form");
    const fleetSelect = form.elements.fleet;
    const fieldset = form.querySelector("fieldset");
    const button = form.querySelector('[type="submit"]');
    let plan = null;
    let batchId = uid();
    let revision = 0;
    let busy = false;
    const collect = () => ({ fleet:fleetSelect.value, kinds:Array.from(form.querySelectorAll('[name="kinds"]:checked'),input=>input.value), other:form.elements.other.value.trim() });
    form.addEventListener("input", () => {
      revision++;
      plan = null;
      batchId = uid();
      fieldset.disabled = !fleetSelect.value;
      form.elements.other.hidden = !form.querySelector('[name="kinds"][value="other"]').checked;
      form.elements.other.required = !form.elements.other.hidden;
      form.querySelector('[data-broadcast-preview]').innerHTML = "";
      button.textContent = "預覽通知";
    });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (busy) return;
      const payload = collect();
      const errorBox = form.querySelector('[data-broadcast-error]');
      errorBox.hidden = true;
      if (!payload.kinds.length) { errorBox.hidden=false; errorBox.textContent="請至少勾選一個通知項目"; return; }
      busy = true;
      button.disabled = true;
      button.innerHTML = '<span class="save-spinner" aria-hidden="true"></span>處理中…';
      const version = revision;
      const sending = Boolean(plan);
      try {
        if (!sending) {
          const result = await apiRequest("preview_maintenance_broadcast",payload);
          if (version !== revision) return;
          plan = result;
          const preview = form.querySelector('[data-broadcast-preview]');
          preview.innerHTML = `<div class="broadcast-preview-summary"><strong>${result.records.length} 則通知</strong><span>${new Set(result.records.map(item=>item.vehicle_id)).size} 台車 · ${new Set(result.records.map(item=>item.driver_id)).size} 位駕駛</span></div>${result.skipped?.length ? `<p class="broadcast-warning">未綁定目前駕駛，略過 ${result.skipped.length} 台：${result.skipped.slice(0,20).map(escapeHtml).join("、")}</p>` : ""}${result.records.length ? table(["車牌","駕駛","通知項目"],result.records.slice(0,100).map(item=>[escapeHtml(item.plate_no),escapeHtml(item.driver_name),escapeHtml(maintenanceNoticeLabels()[item.kind])])) : '<p class="broadcast-warning">沒有符合條件且可通知的駕駛，請調整車隊或通知項目。</p>'}${result.records.length>100?'<small>預覽顯示前 100 則，發送時會建立全部通知。</small>':""}`;
          if (!result.records.length) plan = null;
        } else {
          fleetSelect.disabled = true; fieldset.disabled = true;
          const result = await apiRequest("create_maintenance_broadcast",{...payload,batch_id:batchId});
          const rows = result.notifications || [];
          const ids = new Set(rows.map(item=>item.id));
          state.data.maintenance_notifications = [...rows,...(state.data.maintenance_notifications || []).filter(item=>!ids.has(item.id))];
          state.data.maintenance_notification_batches = [result.batch,...(state.data.maintenance_notification_batches || []).filter(item=>item.id!==result.batch.id)];
          modal.remove(); render();
          await showAlert(`已建立 ${rows.length} 則通知，司機可在「保養維修」回報完成。`,"群發完成");
        }
      } catch(error) { errorBox.hidden=false; errorBox.textContent=error.message || "通知發送失敗，可再次點擊重試"; }
      finally {
        busy=false; button.disabled=false; fleetSelect.disabled=false; fieldset.disabled=!fleetSelect.value;
        button.textContent = plan ? `發送 ${plan.records.length} 則通知` : "預覽通知";
      }
    });
  }

  function maintenanceNoticeLabels() { return { diesel:"柴油精添加", charter:"包車單繳回", receipt:"憑證繳回", other:"其他（自行輸入）" }; }

  function maintenanceBatchOverview(batches = [...(state.data.maintenance_notification_batches || [])].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))) {
    return `<div class="maintenance-batches">${batches.map(batch=>{
      const records = (state.data.maintenance_notifications || []).filter(item=>item.batch_id===batch.id);
      const completed = records.filter(item=>item.status==="completed").length;
      return `<details class="maintenance-batch"><summary><div><strong>${escapeHtml(batch.fleet_label)}</strong><small>${(batch.request_spec?.kinds || []).map(key=>escapeHtml(maintenanceNoticeLabels()[key] || key)).join(" · ")} · ${escapeHtml(fmtDate(batch.created_at))}</small></div><span>已完成 ${completed} / ${records.length}<small>未完成 ${records.length-completed}</small></span></summary><div class="maintenance-batch-rows">${table(["車輛","駕駛","通知項目","內容","狀態"],records.map(item=>[escapeHtml(vehicleName(item.vehicle_id)),escapeHtml(driverName(item.driver_id)),escapeHtml(maintenanceNoticeLabels()[item.notification_kind] || "其他"),escapeHtml(item.content),statusBadge(item.status)]))}</div></details>`;
    }).join("")}</div>`;
  }

  function taskHeaders(tableName) {
    if (tableName === "maintenance_notifications") return ["駕駛", "車輛", "保養日期", "時間", "內容", "維修廠", "狀態", "操作"];
    if (tableName === "payment_notices") return ["駕駛", "費用類型", "金額", "期限", "內容", "狀態", "操作"];
    return ["駕駛", "標題", "內容", "狀態", "建立日期", "操作"];
  }

  function taskRow(tableName, x) {
    if (tableName === "maintenance_notifications") {
      return [escapeHtml(driverName(x.driver_id)), escapeHtml(vehicleName(x.vehicle_id)), escapeHtml(fmtDate(x.service_date)),
        escapeHtml(x.service_time || "-"), escapeHtml(x.content || ""), escapeHtml(x.vendor || ""),
        x.status==="pending"&&x.cancellation_request?.state==="pending" ? '<span class="status pending">取消待審核</span>' : statusBadge(x.status), rowActions("maintenanceNotification", tableName, x.id)];
    }
    if (tableName === "payment_notices") {
      return [driverName(x.driver_id), x.fee_type || "", Number(x.amount || 0).toLocaleString(), fmtDate(x.due_date), `${escapeHtml(x.content || "")}${attachmentLink(x)}`, statusBadge(x.status), rowActions("paymentNotice", tableName, x.id)];
    }
    return [driverName(x.driver_id), x.title || "", x.content || "", statusBadge(x.status), fmtDate(x.created_at), rowActions("personalMessage", tableName, x.id)];
  }

  function table(headers, rows, className = "") {
    if (!rows.length) return `<div class="empty">目前沒有資料</div>`;
    return `
      <div class="panel table-wrap">
        <table class="rwd-smart-table ${className}">
          <thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
          <tbody>${rows.map((row) => `<tr>${row.map((cell, index) => `<td data-label="${escapeHtml(headers[index])}">${cell ?? ""}</td>`).join("")}</tr>`).join("")}</tbody>
        </table>
      </div>
    `;
  }

  function rowActions(modal, tableName, id) {
    return `<div class="actions"><button class="soft-btn" data-modal="${modal}" data-id="${id}">編輯</button><button class="danger-btn" data-delete="${tableName}:${id}">刪除</button></div>`;
  }

  async function openModal(type, id, preset = {}) {
    if(hasApi&&state.admin&&id&&['driver','vehicle','vehicleFolder'].includes(type)){
      const table=type==='driver'?'drivers':'vehicles',identity=state.apiSession;
      try{const result=await apiRequest('workspace_record',{table,id});if(state.apiSession!==identity)return;const index=state.data[table].findIndex(row=>row.id===id);if(index<0)state.data[table].push(result.data);else state.data[table][index]=result.data;}
      catch(error){await showAlert(error.message,'無法讀取完整資料');return;}
    }
    if (["staffAnnouncement", "staffCalendarEvent"].includes(type) && (!state.admin || !adminCan(type === "staffAnnouncement" ? "internalAnnouncements" : "internalCalendar"))) {
      showAlert("你有閱覽權限；發布或編輯請聯繫管理員開啟權限。", "需要編輯權限");
      return;
    }
    const map = {
      staffAnnouncement: ["內部公告", "staff_announcements", staffAnnouncementForm],
      staffCalendarEvent: ["員工行程", "staff_calendar_events", staffCalendarEventForm],
      adminUser: ["員工資料", "admin_users", adminUserForm],
      driver: ["駕駛", "drivers", driverForm],
      driverOnboarding: ["上線進度", "drivers", driverOnboardingForm],
      vehicleType: ["車種", "vehicle_types", vehicleTypeForm],
      vehicle: ["車輛", "vehicles", vehicleForm],
      vehicleFolder: ["車輛資料夾", "vehicles", vehicleFolderForm],
      vehicleLoan: ["借車登記", "vehicle_loans", vehicleLoanForm],
      dispatchOrder: ["派趟訂單", "dispatch_orders", dispatchOrderForm],
      vehicleReturn: ["登記還車", "vehicle_loans", vehicleReturnForm],
      keyAccessCode: ["取鑰密碼", "key_access_codes", keyAccessCodeForm],
      serviceRecord: ["車輛履歷", "vehicle_service_records", serviceRecordForm],
      feedback: ["意見反饋", "feedbacks", feedbackForm],
      feedbackReply: ["反饋回覆", "feedbacks", feedbackReplyForm],
      announcement: ["公告", "announcements", announcementForm],
      maintenanceNotification: ["保養通知", "maintenance_notifications", maintenanceNotificationForm],
      personalMessage: ["個人訊息", "personal_messages", personalMessageForm],
      paymentNotice: ["繳費通知", "payment_notices", paymentNoticeForm],
      calendarEvent: ["行程", "calendar_events", calendarEventForm],
      bomPart: ["BOM零件", "bom_parts", bomPartForm],
      bomPackage: ["BOM套餐", "bom_packages", bomPackageForm],
      marqueeMessage: ["跑馬燈號", "marquee_messages", marqueeMessageForm],
      emergencyEvent: ["緊急事件", "emergency_events", emergencyEventForm],

      mailRecipient: ["地址", "mail_recipients", mailRecipientForm],
      mailShipment: ["寄件紀錄", "mail_shipments", mailShipmentForm],
      hiringPage: ["招募頁", "hiring_pages", hiringPageForm],
      driverHelperArticle: ["\u53f8\u6a5f\u5e6b\u624b", "driver_helper_articles", driverHelperArticleForm],
      loginSlogan: ["\u6a19\u8a9e", "login_slogans", loginSloganForm],
      insurancePartner: ["合作單位", "insurance_partners", insurancePartnerForm],
      insuranceRequest: ["保險需求", "insurance_requests", insuranceRequestForm],
      insuranceAmendmentRequest: ["批改需求", "insurance_requests", insuranceAmendmentRequestForm],
      insuranceAdditionRequest: ["批加需求", "insurance_requests", insuranceAdditionRequestForm],
      insuranceAmendment: ["批改檔案", "insurance_requests", insuranceAmendmentForm],
      insuranceQuote: ["保險報價", "insurance_requests", insuranceQuoteForm],
      insuranceAdditionQuote: ["批加報價", "insurance_requests", insuranceAdditionQuoteForm],
      insuranceApplication: ["要保書", "insurance_requests", insuranceApplicationForm],
      insuranceStamp: ["用印檔", "insurance_requests", insuranceStampForm],
      insuranceAdditionStamp: ["批加用印", "insurance_requests", insuranceAdditionStampForm],
      insurancePolicy: ["保單", "insurance_requests", insurancePolicyForm],
      insuranceAdditionPolicy: ["批加保單", "insurance_requests", insuranceAdditionPolicyForm],
      insuranceFinalDocs: ["保單與收據", "insurance_requests", insuranceFinalDocsForm],
      insuranceReceipt: ["收據", "insurance_requests", insuranceReceiptForm],
      insurancePayment: ["\u4ed8\u6b3e\u5b8c\u6210", "insurance_requests", insurancePaymentForm],
      insuranceAmendmentStamp: ["\u6279\u6539\u7528\u5370", "insurance_requests", insuranceAmendmentStampForm],
      insuranceDocumentRequest: ["\u4fdd\u55ae\u6536\u64da\u8acb\u6c42", "insurance_requests", insuranceDocumentRequestForm],
      insuranceDocumentReply: ["\u4e0a\u50b3\u4fdd\u55ae\u6536\u64da", "insurance_requests", insuranceDocumentReplyForm],
      insuranceStatusOverride: ["調整保險狀態", "insurance_requests", insuranceStatusOverrideForm]
    };
    const modalConfig = map[type];
    if (!modalConfig) {
      console.warn("Unknown modal type:", type);
      showAlert("\u627e\u4e0d\u5230\u9019\u500b\u8868\u55ae\uff0c\u8acb\u91cd\u65b0\u6574\u7406\u5f8c\u518d\u8a66\u3002", "表單錯誤");
      return;
    }
    const [title, tableName, formFn] = modalConfig;
    state.data[tableName] = state.data[tableName] || [];
    const item = id ? state.data[tableName].find((row) => row.id === id) : preset;
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    let formHtml = "";
    try {
      formHtml = formFn(item || {});
    } catch (error) {
      console.error("Modal render failed:", type, error);
      showAlert("\u8868\u55ae\u8f09\u5165\u5931\u6557\uff0c\u8acb\u91cd\u65b0\u6574\u7406\u5f8c\u518d\u8a66\u3002", "表單錯誤");
      return;
    }
    const modalClass = [
      type === "driver" ? "driver-editor-modal" : "",
      type === "vehicle" ? "vehicle-editor-modal" : "",
      type === "serviceRecord" ? "service-editor-modal" : "",
      type === "vehicleFolder" ? "vehicle-folder-modal" : "",
      ["staffAnnouncement", "staffCalendarEvent", "adminUser"].includes(type) ? "staff-editor" : ""
    ].filter(Boolean).join(" ");
    modal.innerHTML = `
      <div class="modal ${modalClass}">
        <div class="modal-title"><h3>${id ? "編輯" : "新增"}${title}</h3></div>
        <form id="modalForm" class="modal-form">
          <div class="modal-form-body form-grid">${formHtml}</div>
          <div class="modal-actions">
            ${type === "calendarEvent" && id && ["maintenance","repair","tires"].includes(item.event_type) && !item.completed_at && !["cancelled","canceled"].includes(item.status) ? `<button class="danger-btn" type="button" data-cancel-service>取消排程</button>` : ""}
            ${type === "vehicle" && id ? `<button class="danger-btn vehicle-edit-delete" type="button" data-delete="vehicles:${id}">刪除此車輛</button>` : ""}
            <p class="error modal-save-error" role="alert" hidden></p>
            <button class="ghost-btn" type="button" data-close-modal>關閉</button>
            <button class="primary-btn" type="submit">儲存</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
    const modalForm = modal.querySelector("#modalForm");
    if(type==='paymentNotice')window.HeycarPayments.bindForm(modalForm);
    if(type==='maintenanceNotification')window.HeycarServiceManagement.bindAdminCompletion(modalForm,item,{api:apiRequest});
    if(type==='calendarEvent'&&item?.id&&['maintenance','repair','tires'].includes(item.event_type)){
      if(item.completed_at||['cancelled','canceled'].includes(item.status)){
        modalForm.querySelectorAll('.modal-form-body input,.modal-form-body select,.modal-form-body textarea,button[type=submit]').forEach(el=>el.disabled=true);
        modal.querySelector('h3').textContent=item.completed_at?'已完成保養／調胎':'已取消排程';
      }
      const cancel=modal.querySelector('[data-cancel-service]');
      if(cancel)cancel.onclick=async()=>{
        if(modalForm.dataset.saving==='true')return;
        const reason=await showPrompt('請填寫取消排程的原因','','取消保養／調胎');if(reason==null)return;
        if(!String(reason).trim()||String(reason).length>500){await showAlert('請填寫取消原因（500字以內）');return;}
        if(!await showConfirm('取消後，班表與司機通知會同步取消。是否確定？','取消排程'))return;
        modalForm.dataset.saving='true';cancel.disabled=true;modalForm.querySelector('button[type=submit]').disabled=true;
        try{const result=await apiRequest('cancel_service_schedule',{id:item.id,expected_updated_at:item.updated_at,reason});Object.assign(item,result.event);const notice=state.data.maintenance_notifications?.find(n=>n.id===result.notification?.id);if(notice)Object.assign(notice,result.notification);modal.remove();render();}
        catch(error){const alert=modal.querySelector('.modal-save-error');alert.hidden=false;alert.textContent=error.message;}
        finally{modalForm.dataset.saving='false';cancel.disabled=false;modalForm.querySelector('button[type=submit]').disabled=false;}
      };
    }
    if (type === "insuranceRequest" && !id) modalForm.dataset.insuranceNewQuote = "true";
    if (type === "vehicleFolder" && item?.id) {
      modalForm.vehicleInsuranceExtras = vehicleInsuranceFiles(item);
      void loadVehicleFolderPolicies(modalForm, item);
    }
    const initialVehicleFields = type === "vehicle" && id
      ? normalizeRecord("vehicles", Object.fromEntries(new FormData(modalForm))) : null;
    const initialDriverHistory = initialVehicleFields
      ? JSON.stringify(collectVehicleDriverHistory(modalForm)) : null;
    modalForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      if (form.dataset.saving === "true") return;
      if(form.dataset.bomCreating==='1'){form.querySelector('.service-bom-quick [role=status]').textContent='請先建立或取消快速建料';return;}
      if (["vehicleFolder", "vehicle"].includes(type) &&
          form.querySelector("[data-vehicle-document-upload]:disabled, [data-vehicle-registration-upload]:disabled")) {
        await showAlert("請等車輛文件上傳完成後再儲存。", "文件上傳中");
        return;
      }
      form.dataset.saving = "true";
      const saveButton = form.querySelector('button[type="submit"]');
      const originalSaveText = saveButton?.textContent || "儲存";
      if (saveButton) { saveButton.disabled = true; saveButton.innerHTML = '<span class="save-spinner" aria-hidden="true"></span>儲存中…'; }
      syncRichEditors(e.currentTarget);
      collectServiceParts(e.currentTarget);
      const formData = new FormData(e.currentTarget);
      const record = Object.fromEntries(formData.entries());
      if (type === "vehicle") {
        const driverHistory = collectVehicleDriverHistory(form);
        if (JSON.stringify(driverHistory) !== initialDriverHistory) {
          const activeHistory = vehicleActiveDriverRecords({ driver_history: driverHistory });
          record.driver_history = driverHistory;
          record.current_driver_id = activeHistory.find((item) => item.driver_id)?.driver_id || null;
          record.assigned_driver_names = activeHistory
            .map((item) => item.driver_name || driverName(item.driver_id))
            .filter(Boolean)
            .join("/");
        }
        delete record.assigned_driver_ids;
        delete record.driver_history_start_at;
        delete record.driver_history_end_at;
        delete record.driver_history_notes;
        if ("attachment_url" in record || "registration_doc_url" in record) {
          record.registration_doc_url = record.attachment_url || record.registration_doc_url || "";
          record.registration_doc_name = record.attachment_name || record.registration_doc_name || "";
        }
        delete record.attachment_url;
        delete record.attachment_name;
      }
      if (type === "vehicleFolder") delete record.plate_no;
      if (type === "vehicleReturn") record.status = "return_pending";
      if (tableName === "vehicle_service_records") {
        record.record_type = formData.getAll("record_types").filter(Boolean).join("+") || record.record_type || "定期保養";
        delete record.record_types;
        const duplicate = !id && (state.data.vehicle_service_records || []).find((item) => String(item.vehicle_id) === String(record.vehicle_id) && String(item.service_date || "") === String(record.service_date || "") && String(item.record_type || "") === String(record.record_type || ""));
        if (duplicate) {
          form.dataset.saving = "false";
          if (saveButton) { saveButton.disabled = false; saveButton.textContent = originalSaveText; }
          await showAlert("同一輛車同一天已有相同履歷類型，請改用編輯或調整日期。", "避免重複履歷");
          return;
        }
      }
      if (tableName === "vehicle_service_records" && !record.service_schedule_id) delete record.service_schedule_id;
    if (tableName === "driver_links") {
        record.target_fleets = formData.getAll("target_fleets").filter(Boolean);
      }
      if (tableName === "insurance_partners") {
        record.frontend_permissions = { ...(item.frontend_permissions||{}),...Object.fromEntries(driverFrontendFeatures.map(([key]) => [key, formData.getAll(`frontend_${key}`).includes("true")]))};
        driverFrontendFeatures.forEach(([key]) => delete record[`frontend_${key}`]);
      }
      try {
      if (type === "vehicleLoan") {
        const normalizedLoan = normalizeRecord(tableName, { ...record });
        const conflict = loanConflictFor(normalizedLoan, id || "");
        if (conflict) {
          await showAlert(loanConflictMessage(conflict), "車輛已被登記");
          return;
        }
      }
        const normalizedRecord = type === "driverOnboarding"
          ? normalizeDriverOnboardingRecord(record)
          : normalizeRecord(tableName, record);
        if(tableName==="admin_users"){
          normalizedRecord.permissions=normalizedRecord.permission_mode==='department'?(item.permissions||{}):{...(item.permissions||{}),...normalizedRecord.permissions};
          normalizedRecord.department_id=normalizedRecord.department_id||null;normalizedRecord.job_title_id=normalizedRecord.job_title_id||null;
        }
        let updateOptions;
        if(tableName==="admin_users")updateOptions={staff_expected_updated_at:item.updated_at};
        if (tableName === "vehicle_loans") updateOptions = {loan_expected_updated_at:item?.updated_at ?? null};
        if (type === "vehicleFolder") updateOptions = { vehicle_files_expected_updated_at: item?.updated_at ?? null };
        if (initialVehicleFields) {
          for (const key of Object.keys(normalizedRecord)) {
            if (Object.is(normalizedRecord[key], initialVehicleFields[key])) delete normalizedRecord[key];
          }
          if (!Object.keys(normalizedRecord).length) {
            modal.remove();
            return;
          }
          updateOptions = { vehicle_expected_updated_at: item.updated_at ?? null };
        }
        if (tableName === "insurance_requests") {
          const message = insuranceFormValidation(type, item, normalizedRecord, form);
          if (message) throw new Error(message);
          if (id && normalizedRecord.status && normalizedRecord.status !== item.status) {
            if (!(await showConfirm(`${item.plate_no} · 確定送出並更新為「${insuranceStatusLabel(normalizedRecord.status)}」？`, "確認更新保險案件"))) return;
          }
          updateOptions = { insurance_expected_updated_at: item?.updated_at ?? null, insurance_override: type === "insuranceStatusOverride" };
        }
        let saved;
        if(type==='maintenanceNotification'&&id&&normalizedRecord.status==='completed'&&item.status!=='completed'){
          const raw=form.querySelector('[data-admin-odometer]')?.value,attach=form.querySelector('[data-admin-attach]')?.checked,photos=attach?form.serviceCompletionPhotos||[]:[];if(raw==null||raw==='')throw new Error('請輸入完成里程');if(attach&&!photos.length)throw new Error('請先上傳照片，或取消勾選上傳照片');form.serviceCompleteRequest ||=crypto.randomUUID();const result=await apiRequest('admin_complete_maintenance',{id,request_id:form.serviceCompleteRequest,expected_updated_at:item.updated_at??null,record:normalizedRecord,odometer:Number(raw),photos,confirmed:true});saved=result.notification;Object.assign(state.data.maintenance_notifications.find(n=>n.id===id)||{},saved);if(result.event?.id)Object.assign(state.data.calendar_events.find(e=>e.id===result.event.id)||{},result.event);window.HeycarServiceManagement.invalidate();window.HeycarDriverReporting?.invalidate();
        }else if(type==='paymentNotice'){
          normalizedRecord.report_required=form.querySelector('[name=report_required]')?.disabled?false:(form.querySelector('[name=report_required]')?.checked??false);form.paymentSaveRequest ||=crypto.randomUUID();const result=await apiRequest('payment_notice_save',{id:id||null,request_id:form.paymentSaveRequest,expected_updated_at:item.updated_at??null,record:normalizedRecord});saved=result.payment;state.lastLinePushResult=result.line_push||null;const existing=state.data.payment_notices.find(p=>p.id===saved.id);if(existing)Object.assign(existing,saved);else state.data.payment_notices.unshift(saved);window.HeycarPayments.invalidate();
        }else if (type === "vehicleReturn") {
          const result = await apiRequest("vehicle_loan_action", {id, operation:"return", actual_return_at:normalizedRecord.actual_return_at, expected_updated_at:item.updated_at ?? null});
          saved=result.data;state.data.vehicle_loans=state.data.vehicle_loans.map(row=>row.id===id?saved:row);
        } else if (type === "driverOnboarding") {
          const complete=Boolean(normalizedRecord.onboarding_completed_at && !onboardingIsCompleted(item));
          let status;
          if(complete) {
            modal.style.display="none";
            try {status=await chooseOnboardingStatus(item);} finally {modal.style.display="";}
            if(status===null)return;
          }
          const result=await apiRequest(complete?"complete_driver_onboarding":"save_driver_onboarding",{id,progress:normalizedRecord.onboarding_progress,status,completed_on:normalizedRecord.onboarding_progress.completed_at,expected_updated_at:item.updated_at??null});
          saved=result.data;applyOnboardingDriver(saved);
          if(complete)state.onboardingFilter="completed";
        } else if (tableName === "calendar_events" && ["maintenance","repair","tires"].includes(normalizedRecord.event_type)) {
          if (!normalizedRecord.driver_id) throw new Error("請選擇本次保養／調胎的通知司機。");
          const result = await apiRequest("save_service_schedule", {id:id || null,record:normalizedRecord,expected_updated_at:item?.updated_at ?? null});
          saved=result.event;state.lastLinePushResult=result.line_push||null;
          const index=state.data.calendar_events.findIndex(row=>row.id===saved.id);
          if(index<0)state.data.calendar_events.push(saved);else state.data.calendar_events[index]=saved;
          const notices=state.data.maintenance_notifications ||= [], noticeIndex=notices.findIndex(row=>row.id===result.notification.id);
          if(noticeIndex<0)notices.push(result.notification);else notices[noticeIndex]=result.notification;
        } else saved = id ? await update(tableName, id, normalizedRecord, updateOptions) : await insert(tableName, normalizedRecord);
        if (tableName === "insurance_requests" && saved?.status === "completed" && saved.request_type === "quote") applyInsuranceExpiry(saved);
        // Service schedules and notifications were committed together by save_service_schedule.
        if (tableName === "vehicle_service_records" && saved?.service_schedule_id) {
          const event = state.data.calendar_events.find(row => row.id === saved.service_schedule_id);
          if (event) event.service_record_id = saved.id;
        }
        const pushMessage = !id && ["announcements", "personal_messages", "maintenance_notifications", "payment_notices"].includes(tableName)
          ? linePushSummary(state.lastLinePushResult)
          : "";
        const keyCodeMessage = tableName === "vehicle_loans" && !state.adminProfile?.is_super_admin
          ? keyAccessCodeMessage(type)
          : "";
        const shouldPrintMailLabel = tableName === "mail_shipments" && !id;
        modal.remove();
        if (shouldPrintMailLabel && saved) {
          state.mailTab = "history";
          const opened = printMailLabel(saved);
          if (opened && !saved.printed_at) await update("mail_shipments", saved.id, { printed_at: now() });
        }
        render();
        if (keyCodeMessage) await showAlert(keyCodeMessage, "取鑰密碼");
        if (pushMessage) await showAlert(pushMessage, "LINE 推播結果");
        if(tableName==='calendar_events'&&saved?.maintenance_notification_id&&state.lastLinePushResult)await showAlert(linePushSummary(state.lastLinePushResult),"LINE 推播結果");
        if (type === "driver" && saved) {
          const missing = driverMissingDocuments(saved);
          if (missing.length) await showAlert("資料已儲存。尚未上傳：" + missing.join("、") + "。請依實際適用項目補齊；缺文件不影響本次建檔。", "缺少文件提醒");
        }
      } catch (err) {
        const message = err.message || err;
        const inlineError = form.querySelector(".modal-save-error");
        if (inlineError) { inlineError.hidden = false; inlineError.textContent = message; }
        await showAlert(message, tableName === "vehicle_service_records" && /里程/.test(message) ? "人工審核 · 里程異常" : "儲存失敗");
      } finally {
        if (document.body.contains(modal)) {
          form.dataset.saving = "false";
          if (saveButton) { saveButton.disabled = false; saveButton.textContent = originalSaveText; }
        }
      }
    });
  }

  function normalizeRecord(tableName, record) {
    if (["maintenance_notifications", "personal_messages", "payment_notices"].includes(tableName)) {
      record.status = record.status || "pending";
    }
    if (tableName === "drivers") {
      blankToNull(record, [
        "dealer_partner_id",
        "national_id",
        "license_expiry",
        "license_review_date",
        "license_valid_until",
        "license_ocr_checked_at",
        "onboard_date",
        "resigned_date",
        "birthday",
        "training_completed_date",
        "planned_vehicle_change_date",
        "onboarding_completed_at"
      ]);
      const hasOnboardingFields = Object.keys(record).some((key) => key.startsWith("onboarding_"));
      if (hasOnboardingFields) {
        const progress = {
          files_confirmed_at: record.onboarding_files_confirmed_at || "",
          training_at: record.onboarding_training_at || "",
          online_confirmed_at: record.onboarding_online_confirmed_at || "",
          satellite_dog_notified_at: record.onboarding_satellite_dog_notified_at || "",
          vehicle_confirmed_at: record.onboarding_vehicle_confirmed_at || "",
          vehicle_plate: record.onboarding_vehicle_plate || "",
          delivery_at: record.onboarding_delivery_at || "",
          completed_at: record.onboarding_completed_at || "",
          responsible_user_id: record.onboarding_responsible_user_id || "",
          responsible_name: adminUserName(record.onboarding_responsible_user_id) || record.onboarding_responsible_name || "",
          notes: record.onboarding_notes || ""
        };
        record.onboarding_progress = progress;
        record.onboarding_completed_at = progress.completed_at ? new Date(`${progress.completed_at}T00:00:00+08:00`).toISOString() : null;
        [
          "onboarding_files_confirmed_at",
          "onboarding_training_at",
          "onboarding_online_confirmed_at",
          "onboarding_satellite_dog_notified_at",
          "onboarding_vehicle_confirmed_at",
          "onboarding_vehicle_plate",
          "onboarding_delivery_at",
          "onboarding_responsible_user_id",
          "onboarding_responsible_name",
          "onboarding_notes"
        ].forEach((key) => delete record[key]);
      }
      record.private_trip_count = Number(record.private_trip_count || 0);
      record.child_seat_count = Number(record.child_seat_count || 0);
      record.booster_seat_count = Number(record.booster_seat_count || 0);
      record.license_ocr_confidence = record.license_ocr_confidence === "" || record.license_ocr_confidence == null
        ? null
        : Number(record.license_ocr_confidence) || null;
      record.driver_status = record.driver_status || "待上線";
      record.login_enabled = record.login_enabled === "true";
      ["id_card_files"].forEach((key) => {
        if (typeof record[key] === "string") {
          try { record[key] = JSON.parse(record[key] || "[]"); } catch { record[key] = []; }
        }
      });
    }
    if (tableName === "vehicles") {
      if ("current_driver_id" in record) record.current_driver_id = record.current_driver_id || null;
      if ("dealer_partner_id" in record) record.dealer_partner_id = record.dealer_partner_id || null;
      if (typeof record.vehicle_files === "string") {
        try { record.vehicle_files = JSON.parse(record.vehicle_files || "[]"); } catch { record.vehicle_files = []; }
      }
      blankToNull(record, ["compulsory_insurance_expiry", "voluntary_insurance_expiry", "next_inspection_date"]);
      if ("compulsory_insurance_company" in record || "voluntary_insurance_company" in record || "insurance_company" in record) {
        record.insurance_company = record.compulsory_insurance_company || record.voluntary_insurance_company || record.insurance_company || "";
      }
      if ("voluntary_insurance_company" in record || "roadside_assistance_phone" in record) {
        record.roadside_assistance_phone = insuranceCompanyPhone(record.voluntary_insurance_company) || record.roadside_assistance_phone || "";
      }
    }
    if (tableName === "vehicle_types") {
      record.brand = String(record.brand || "").trim();
      record.model = String(record.model || "").trim();
      record.fuel_type = record.fuel_type || "";
      record.displacement = record.displacement === "" || record.displacement == null ? null : Number(record.displacement) || null;
      record.purchase_price = record.purchase_price === "" || record.purchase_price == null ? null : Number(record.purchase_price) || null;
    }
    if (tableName === "insurance_partners") record.active = record.active === "true";
    if (tableName === "driver_helper_articles") {
      record.active = record.active === "true";
      record.sort_order = Number(record.sort_order || 0);
    }
    if (tableName === "hiring_pages") {
      normalizeHiringPlanDetails(record);
      record.slug = String(record.slug || "main").trim() || "main";
      record.active = record.active === "true";
      record.sort_order = Number(record.sort_order || 0);
      record.title = String(record.title || "禮賓司機招募").trim();
      record.subtitle = String(record.subtitle || "Hey!car 亞菲得租車").trim();
      record.hero_title = String(record.hero_title || "成為專業禮賓司機").trim();
      record.apply_button_text = String(record.apply_button_text || "立即應徵").trim();
      ["about_title", "salary_title", "rental_title", "lease_title", "stories_title", "apply_title"].forEach((key) => {
        record[key] = String(record[key] || defaultHiringPage()[key] || "").trim();
      });
      record.apply_summary = String(record.apply_summary || defaultHiringPage().apply_summary).trim();
    }
    if (tableName === "hiring_applications") {
      record.notification_status = record.notification_status || "unnotified";
      record.notified_at = record.notification_status === "notified" ? (record.notified_at || now()) : null;
    }
    if (tableName === "admin_users") {
      record.active = record.active === "true";
      const permissionKeys = adminPermissionCatalog().map(([key]) => key);
      record.permissions = Object.fromEntries(permissionKeys.map((key) => [key, record[`permission_${key}`] === "true"]));
      Object.keys(record).filter((key) => key.startsWith("permission_")&&key!=="permission_mode").forEach((key) => delete record[key]);
    }
    if (tableName === "staff_announcements") {
      record.pinned = record.pinned === "true" || record.pinned === true;
      if (!String(record.content || "").trim()) throw new Error("請填寫公告內容");
    }
    if (tableName === "staff_calendar_events") {
      record.start_time = record.start_time || null;
      record.end_time = record.end_time || null;
      if (record.end_time && (!record.start_time || record.end_time < record.start_time)) throw new Error("結束時間不可早於開始時間");
    }
    if (tableName === "vehicle_loans") {
      if ("vehicle_id" in record) record.vehicle_id = record.vehicle_id || null;
      delete record.requested_by_type;
      if ("borrow_at" in record) record.borrow_at = taipeiLocalDateTimeToIso(record.borrow_at);
      if ("return_at" in record) record.return_at = record.return_at ? taipeiLocalDateTimeToIso(record.return_at) : null;
      if ("actual_return_at" in record) record.actual_return_at = record.actual_return_at ? taipeiLocalDateTimeToIso(record.actual_return_at) : null;
      if ("status" in record) record.status = record.status || "pending_approval";
    }
    if (tableName === "dispatch_orders") {
      const selectedDriver = (state.data.drivers || []).find((driver) => String(driver.id) === String(record.driver_id || ""));
      const driver = selectedDriver || findDriverForDispatch(record.driver_name, record.driver_phone);
      record.driver_id = record.driver_id || driver?.id || null;
      record.driver_name = record.driver_name || driver?.name || "";
      record.driver_phone = record.driver_phone || driver?.phone || "";
      record.status = record.status || "pending";
      blankToNull(record, ["driver_id", "reservation_date", "completed_at"]);
      if (typeof record.raw_json === "string") {
        try { record.raw_json = JSON.parse(record.raw_json || "{}"); } catch { record.raw_json = {}; }
      }
    }
    if (tableName === "key_access_codes") {
      record.code = String(record.code || "").replace(/\D/g, "").slice(0, 4);
      record.active = record.active !== "false" && record.active !== false;
    }
    if (tableName === "mail_recipients") {
      record.company_name = String(record.company_name || "").trim();
      record.contact_name = String(record.contact_name || "").trim();
      record.honorific = String(record.honorific || "敬收").trim() || "敬收";
      record.phone = String(record.phone || "").trim();
      record.address = String(record.address || "").trim();
      record.postal_code = String(record.postal_code || taiwanPostalCode(record.address) || "").trim();
      record.active = record.active !== "false" && record.active !== false;
    }
    if (tableName === "mail_shipments") {
      const recipient = (state.data.mail_recipients || []).find((item) => item.id === record.recipient_id);
      record.recipient_id = record.recipient_id || null;
      record.company_name = String(record.company_name || recipient?.company_name || "").trim();
      record.contact_name = String(record.contact_name || recipient?.contact_name || "").trim();
      record.honorific = String(record.honorific || recipient?.honorific || "敬收").trim() || "敬收";
      record.phone = String(record.phone || recipient?.phone || "").trim();
      record.address = String(record.address || recipient?.address || "").trim();
      record.postal_code = String(record.postal_code || recipient?.postal_code || taiwanPostalCode(record.address) || "").trim();
      record.created_by_name = record.created_by_name || state.adminProfile?.name || "管理員";
      blankToNull(record, ["recipient_id", "printed_at"]);
    }
    if (tableName === "vehicle_service_records") {
      record.vehicle_id = record.vehicle_id || null;
      blankToNull(record, ["next_service_date"]);
      if (typeof record.parts_json === "string") {
        try { record.parts_json = JSON.parse(record.parts_json || "[]"); } catch { record.parts_json = []; }
      }
      if (!Array.isArray(record.parts_json)) record.parts_json = [];
      record.parts_json = record.parts_json.map((part) => ({
        part_no: String(part.part_no || "").trim(),
        record_type: String(part.record_type || "").trim(),
        name: String(part.name || "").trim(),
        quantity: Number(part.quantity || 0),
        unit_price: Number(part.unit_price || 0),
        amount: Number(part.amount || 0) || (Number(part.quantity || 0) * Number(part.unit_price || 0)),
        supplier: record.vendor || part.supplier || "",
        price_snapshot_at: part.price_snapshot_at || now()
      })).filter((part) => part.part_no || part.name || part.quantity || part.amount);
      record.parts_replaced = record.parts_replaced || servicePartsToText(record.parts_json);
      ["odometer", "next_service_odometer"].forEach(key => {
        record[key] = record[key] === "" || record[key] == null ? null : Number(record[key]);
      });
      record.downtime_hours = Number(record.downtime_hours || 0) || null;
      ["labor_cost", "parts_cost", "other_cost", "total_cost", "tax_amount"].forEach((key) => record[key] = Number(record[key] || 0));
      if (record.parts_json.length) record.parts_cost = record.parts_json.reduce((sum, part) => sum + Number(part.amount || 0), 0);
      const subtotal = Number(record.labor_cost || 0) + Number(record.parts_cost || 0) + Number(record.other_cost || 0);
      record.tax_mode = record.tax_mode === "未稅" ? "未稅" : "含稅";
      record.tax_amount = record.tax_mode === "未稅" ? Math.round(subtotal * 0.05) : subtotal - Math.round(subtotal / 1.05);
      record.total_cost = record.tax_mode === "未稅" ? subtotal + record.tax_amount : subtotal;
    }
    if (tableName === "bom_parts") {
      record.supplier = record.supplier || "";
      record.unit_price = Number(record.unit_price || 0);
    }
    if (tableName === "bom_packages") {
      record.supplier = record.supplier || "";
      record.price = Number(record.price || 0);
    }
    if (tableName === "feedbacks") {
      if (state.user) {
        record.driver_id = state.user.id;
        record.driver_name = state.user.name;
        record.status = "待回覆";
      } else if (record.admin_reply) {
        record.replied_at = now();
      }
    }
    if (tableName === "insurance_requests") {
      if ("vehicle_id" in record) record.vehicle_id = record.vehicle_id || null;
      if ("dealer_partner_id" in record) record.dealer_partner_id = record.dealer_partner_id || null;
      if ("created_by_partner_type" in record) record.created_by_partner_type = record.created_by_partner_type || (state.partner?.partner_type || (state.admin ? "admin" : ""));
      if ("request_type" in record || "insurance_type" in record) {
        const quoteStatuses = ["broker_quoting", "vehicle_dept_review", "dealer_review", "quote_confirmed_issue_application", "stamping", "awaiting_policy", "payment_pending", "receipt_pending", "completed"];
        if (!record.request_type && quoteStatuses.includes(record.status)) record.request_type = "quote";
        if (!record.request_type && String(record.status || "").startsWith("addition_")) record.request_type = "addition";
        if (!record.request_type && String(record.status || "").startsWith("amendment_")) record.request_type = "amendment";
        if (!record.request_type && String(record.status || "").startsWith("document_")) record.request_type = "document";
        if (!record.request_type && "vehicle_id" in record && !record.vehicle_id) delete record.vehicle_id;
        if (!record.request_type && "dealer_partner_id" in record && !record.dealer_partner_id) delete record.dealer_partner_id;
        if (record.request_type === "quote" && record.insurance_type === "批改") record.insurance_type = "";
        if (!record.insurance_type) {
          if (record.request_type === "amendment") record.insurance_type = "批改";
          else if (record.request_type === "addition") record.insurance_type = "批加申請";
          else if (record.request_type === "document") record.insurance_type = "文件請求";
          else if (record.request_type === "quote") record.insurance_type = "強制險";
          else delete record.insurance_type;
        }
      }
      if ("quote_amount" in record) record.quote_amount = Number(record.quote_amount || 0) || null;
      blankToNull(record, ["policy_start_on", "policy_end_on"]);
      ["license_files", "amendment_files", "quote_request_files", "quote_files"].forEach((key) => {
        if (typeof record[key] === "string") {
          try { record[key] = JSON.parse(record[key] || "[]"); } catch { record[key] = []; }
        }
      });
      if (Array.isArray(record.quote_files) && record.quote_files.length && !record.quote_url) {
        const firstQuoteFile = record.quote_files.find((file) => file?.url) || record.quote_files[0];
        record.quote_url = firstQuoteFile?.url || "";
        record.quote_name = firstQuoteFile?.name || "報價單";
      }
    }
    if (tableName === "driver_links") {
      record.active = record.active === "true";
      record.target_fleets = Array.isArray(record.target_fleets) && record.target_fleets.length ? record.target_fleets : ["全部車商"];
    }
    if (tableName === "maintenance_notifications") {
      record.driver_id = record.driver_id || null;
      record.vehicle_id = record.vehicle_id || null;
      record.service_time = record.service_time || null;
    }
    if (tableName === "calendar_events") {
      record.vehicle_id = record.vehicle_id || null;
      record.driver_id = record.driver_id || null;
      record.event_time = record.event_time || null;
    }
    if (["marquee_messages", "emergency_events", "driver_links"].includes(tableName)) record.active = record.active === "true";
    if (tableName === "login_slogans") {
      record.active = record.active === "true";
      record.sort_order = Number(record.sort_order || 0);
    }
    if (tableName === "payment_notices") { record.amount = Number(record.amount || 0); blankToNull(record,["due_date","driver_id"]); }
    if (tableName === "maintenance_records") {
      record.cost = Number(record.cost || 0);
      record.mileage = Number(record.mileage || 0);
    }
    return record;
  }

  function normalizeDriverOnboardingRecord(record) {
    const progress = {
      files_confirmed_at: record.onboarding_files_confirmed_at || "",
      training_at: record.onboarding_training_at || "",
      online_confirmed_at: record.onboarding_online_confirmed_at || "",
      satellite_dog_notified_at: record.onboarding_satellite_dog_notified_at || "",
      vehicle_confirmed_at: record.onboarding_vehicle_confirmed_at || "",
      vehicle_plate: record.onboarding_vehicle_plate || "",
      delivery_at: record.onboarding_delivery_at || "",
      completed_at: record.onboarding_completed_at || "",
      responsible_user_id: record.onboarding_responsible_user_id || "",
      responsible_name: adminUserName(record.onboarding_responsible_user_id) || record.onboarding_responsible_name || "",
      notes: record.onboarding_notes || ""
    };
    return {
      onboarding_progress: progress,
      onboarding_completed_at: progress.completed_at ? new Date(`${progress.completed_at}T00:00:00+08:00`).toISOString() : null,
      updated_at: now()
    };
  }

  function blankToNull(record, keys) {
    for (const key of keys) {
      if (record[key] === "") record[key] = null;
    }
  }

  function input(name, label, value = "", type = "text", required = false) {
    return `<div class="field"><label>${label}</label><input name="${name}" type="${type}" value="${escapeHtml(value)}" ${required ? "required" : ""}></div>`;
  }

  function text(name, label, value = "") {
    return `<div class="field full"><label>${label}</label><textarea name="${name}">${escapeHtml(value)}</textarea></div>`;
  }

  function select(name, label, value, options, required = false) {
    return `<div class="field"><label>${label}</label><select name="${name}" ${required ? "required" : ""}>${options.map(([v, t]) => `<option value="${escapeHtml(v)}" ${value === v ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}</select></div>`;
  }

  function checkbox(name, label, checked = true) {
    return `<div class="field"><label class="check-field"><input type="hidden" name="${name}" value="false"><input name="${name}" type="checkbox" value="true" ${checked ? "checked" : ""}>${label}</label></div>`;
  }

  function mailRecipientForm(item = {}) {
    const postal = item.postal_code || taiwanPostalCode(item.address);
    return `
      ${input("company_name", "公司／單位", item.company_name, "text", true)}
      ${input("contact_name", "收件人", item.contact_name, "text", true)}
      ${input("honorific", "稱謂", item.honorific || "敬收")}
      ${input("phone", "電話", item.phone, "tel")}
      <div class="field"><label>郵遞區號</label><input name="postal_code" value="${escapeHtml(postal || "")}" data-postal-code placeholder="依地址自動判定"></div>
      <div class="field full"><label>地址</label><input name="address" value="${escapeHtml(item.address || "")}" data-postal-address required placeholder="例：台中市北區華信街8號"></div>
      ${text("notes", "備註", item.notes)}
      ${checkbox("active", "啟用此地址", item.active !== false)}
    `;
  }

  function mailShipmentForm(item = {}) {
    const recipients = (state.data.mail_recipients || []).filter((recipient) => recipient.active !== false || recipient.id === item.recipient_id);
    const selected = recipients.find((recipient) => recipient.id === item.recipient_id) || {};
    const source = { ...selected, ...item };
    const postal = source.postal_code || taiwanPostalCode(source.address);
    return `
      <div class="field full">
        <label>選擇收件人</label>
        <select name="recipient_id" data-mail-recipient-select>
          <option value="">請選擇地址簿收件人</option>
          ${recipients.map((recipient) => `<option value="${escapeHtml(recipient.id)}" ${item.recipient_id === recipient.id ? "selected" : ""}>${escapeHtml(mailRecipientName(recipient))}</option>`).join("")}
        </select>
      </div>
      ${input("item_title", "寄件內容", item.item_title || "保險文件")}
      ${input("company_name", "公司／單位", source.company_name)}
      ${input("contact_name", "收件人", source.contact_name)}
      ${input("honorific", "稱謂", source.honorific || "敬收")}
      ${input("phone", "電話", source.phone, "tel")}
      <div class="field"><label>郵遞區號</label><input name="postal_code" value="${escapeHtml(postal || "")}" data-postal-code placeholder="依地址自動判定"></div>
      <div class="field full"><label>地址</label><input name="address" value="${escapeHtml(source.address || "")}" data-postal-address required placeholder="例：台中市北區華信街8號"></div>
      ${text("notes", "寄件備註", item.notes)}
      <input type="hidden" name="created_by_name" value="${escapeHtml(item.created_by_name || state.adminProfile?.name || "管理員")}">
      <input type="hidden" name="printed_at" value="${escapeHtml(item.printed_at || "")}">
      <div class="field full mail-label-preview">
        <label>標籤預覽</label>
        <div data-mail-label-preview>${mailLabelPreviewHtml(source)}</div>
      </div>
    `;
  }

  function mailRecipientName(item = {}) {
    return [item.company_name, item.contact_name, item.honorific || "敬收"].filter(Boolean).join(" ");
  }

  function mailFullAddress(item = {}) {
    return `${item.postal_code || ""}${item.address || ""}`.trim();
  }

  function mailLabelPreviewHtml(item = {}) {
    return `
      <span class="mail-preview-zip">${escapeHtml(item.postal_code || "郵遞區號")}</span>
      <strong>${escapeHtml(item.address || "地址")}</strong>
      <b>${escapeHtml(mailRecipientName(item) || "公司 收件人 敬收")}</b>
      <em>${escapeHtml(item.phone || "電話")}</em>
    `;
  }

  function updateMailLabelPreview(root) {
    const preview = root?.querySelector("[data-mail-label-preview]");
    if (!preview) return;
    const data = Object.fromEntries(new FormData(root.closest("form") || root).entries());
    if (!data.postal_code && data.address) data.postal_code = taiwanPostalCode(data.address);
    preview.innerHTML = mailLabelPreviewHtml(data);
  }

  function taiwanPostalCode(address) {
    const normalized = String(address || "").replace(/\s/g, "").replace(/臺/g, "台");
    if (!normalized) return "";
    const zipMap = {
      "台北市中正區": "100", "台北市大同區": "103", "台北市中山區": "104", "台北市松山區": "105", "台北市大安區": "106", "台北市萬華區": "108", "台北市信義區": "110", "台北市士林區": "111", "台北市北投區": "112", "台北市內湖區": "114", "台北市南港區": "115", "台北市文山區": "116",
      "新北市板橋區": "220", "新北市汐止區": "221", "新北市深坑區": "222", "新北市石碇區": "223", "新北市瑞芳區": "224", "新北市新店區": "231", "新北市永和區": "234", "新北市中和區": "235", "新北市土城區": "236", "新北市三峽區": "237", "新北市樹林區": "238", "新北市鶯歌區": "239", "新北市三重區": "241", "新北市新莊區": "242", "新北市泰山區": "243", "新北市林口區": "244", "新北市蘆洲區": "247", "新北市五股區": "248", "新北市八里區": "249", "新北市淡水區": "251", "新北市三芝區": "252", "新北市石門區": "253",
      "桃園市中壢區": "320", "桃園市平鎮區": "324", "桃園市桃園區": "330", "桃園市龜山區": "333", "桃園市八德區": "334", "桃園市大溪區": "335", "桃園市復興區": "336", "桃園市大園區": "337", "桃園市蘆竹區": "338", "桃園市龍潭區": "325", "桃園市楊梅區": "326", "桃園市新屋區": "327", "桃園市觀音區": "328",
      "台中市中區": "400", "台中市東區": "401", "台中市南區": "402", "台中市西區": "403", "台中市北區": "404", "台中市北屯區": "406", "台中市西屯區": "407", "台中市南屯區": "408", "台中市太平區": "411", "台中市大里區": "412", "台中市霧峰區": "413", "台中市烏日區": "414", "台中市豐原區": "420", "台中市后里區": "421", "台中市石岡區": "422", "台中市東勢區": "423", "台中市和平區": "424", "台中市新社區": "426", "台中市潭子區": "427", "台中市大雅區": "428", "台中市神岡區": "429", "台中市大肚區": "432", "台中市沙鹿區": "433", "台中市龍井區": "434", "台中市梧棲區": "435", "台中市清水區": "436", "台中市大甲區": "437", "台中市外埔區": "438", "台中市大安區": "439",
      "台南市中西區": "700", "台南市東區": "701", "台南市南區": "702", "台南市北區": "704", "台南市安平區": "708", "台南市安南區": "709",
      "高雄市新興區": "800", "高雄市前金區": "801", "高雄市苓雅區": "802", "高雄市鹽埕區": "803", "高雄市鼓山區": "804", "高雄市旗津區": "805", "高雄市前鎮區": "806", "高雄市三民區": "807", "高雄市楠梓區": "811", "高雄市小港區": "812", "高雄市左營區": "813",
      "彰化縣彰化市": "500", "南投縣南投市": "540", "雲林縣斗六市": "640", "嘉義市東區": "600", "嘉義市西區": "600", "屏東縣屏東市": "900", "宜蘭縣宜蘭市": "260", "花蓮縣花蓮市": "970", "台東縣台東市": "950", "基隆市仁愛區": "200", "新竹市東區": "300", "新竹市北區": "300", "新竹市香山區": "300", "苗栗縣苗栗市": "360"
    };
    const matched = Object.keys(zipMap).sort((a, b) => b.length - a.length).find((key) => normalized.includes(key));
    return matched ? zipMap[matched] : "";
  }

  function printMailLabel(item) {
    const win = window.open("", "_blank", "width=760,height=900");
    if (!win) {
      showAlert("瀏覽器阻擋了列印視窗，請允許彈出視窗後再試一次。", "無法列印");
      return false;
    }
    const html = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>${escapeHtml(mailRecipientName(item))} 地址標籤</title>
      <style>
        @page { size: A5 portrait; margin: 7mm 9mm; }
        * { box-sizing: border-box; }
        body { margin: 0; color: #111827; font-family: "Noto Sans TC", "Microsoft JhengHei", Arial, sans-serif; background: #eef2f7; }
        .print-actions { position: fixed; top: 12px; right: 12px; display: flex; gap: 8px; }
        button { border: 1px solid #d8dee8; border-radius: 10px; padding: 10px 14px; background: white; font-weight: 800; cursor: pointer; }
        button.primary { border-color: #ef3f35; background: #ef3f35; color: white; }
        main { width: 148mm; min-height: 210mm; margin: 12px auto; padding: 4mm 8mm 0; background: white; box-shadow: 0 20px 50px rgba(15, 23, 42, .12); }
        .label { display: grid; gap: 4mm; align-content: start; padding-top: 0; }
        .zip { width: fit-content; min-width: 28mm; padding: 2.6mm 4mm; border: 1.8pt solid #111827; border-radius: 2mm; font-size: 18pt; font-weight: 950; letter-spacing: .16em; text-align: center; line-height: 1; }
        .address { font-size: 16pt; font-weight: 850; line-height: 1.38; letter-spacing: .02em; }
        .recipient { padding-left: 18mm; font-size: 17pt; font-weight: 950; line-height: 1.35; }
        .phone { font-size: 14pt; font-weight: 800; line-height: 1.25; }
        .memo { margin-top: 3mm; color: #64748b; font-size: 10pt; white-space: pre-wrap; }
        @media print {
          body { background: white; }
          main { margin: 0; box-shadow: none; }
          .print-actions { display: none; }
        }
      </style></head><body>
      <div class="print-actions"><button onclick="window.close()">關閉</button><button class="primary" onclick="window.print()">列印</button></div>
      <main>
        <div class="label">
        <div class="zip">${escapeHtml(item.postal_code || "")}</div>
        <div class="address">${escapeHtml(item.address || "")}</div>
        <div class="recipient">${escapeHtml(mailRecipientName(item))}</div>
        <div class="phone">${escapeHtml(item.phone || "")}</div>
        ${item.notes ? `<div class="memo">${escapeHtml(item.notes)}</div>` : ""}
        </div>
      </main>
      <script>setTimeout(() => window.print(), 300);<\/script>
    </body></html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
    return true;
  }

  function printMailSticker(item) {
    const win = window.open("", "_blank", "width=900,height=620");
    if (!win) {
      showAlert("瀏覽器阻擋了列印視窗，請允許彈出視窗後再試一次。", "無法列印");
      return false;
    }
    win.document.open();
    win.document.write(window.HeycarMailSticker.render(item,{interactive:true}));
    win.document.close();
    return true;
  }

  function linePushCheckbox() {
    return `<div class="field full line-push-field">
      <label class="check-field"><input type="hidden" name="line_push_enabled" value="false"><input name="line_push_enabled" type="checkbox" value="true" checked>同步 LINE 推播給已綁定司機</label>
      <small>未綁定 LINE 的司機仍會在系統內看到通知；薪資單只推播提醒，不會推送薪資內容。</small>
    </div>`;
  }

  function exportExcel(kind) {
    const serviceRows = filteredServiceRecords();
    const configs = {
      drivers: ["駕駛管理", state.data.drivers || [], [["姓名", "name"], ["電話", "phone"], ["狀態", "driver_status"], ["服務區域", "service_area"], ["服務時段", "service_shift"], ["到職日期", "onboard_date"], ["駕照到期日", "license_expiry"], ["備註", "notes"]]],
      vehicles: ["車輛管理", state.data.vehicles || [], [["車牌", "plate_no"], ["品牌", "brand"], ["車款", "model"], ["目前使用人", "assigned_driver_names"], ["油品", "fuel_type"], ["狀態", "status"], ["租賃狀態", "lease_status"], ["強制險", "compulsory_insurance_expiry"], ["任意險", "voluntary_insurance_expiry"], ["保險公司", "insurance_company"]]],
      insurance: ["保險管理", state.data.insurance_requests || [], [["車牌", "plate_no"], ["保險種類", "insurance_type"], ["規格", "coverage_spec"], ["旅客險額度", "passenger_limit"], ["自付額", "deductible"], ["抵押權人", "lienholder"], ["指定保險公司", "assigned_insurance_company"], ["狀態", "status"], ["保險備註", "insurance_notes"], ["保經備註", "broker_notes"]]],
      serviceRecords: ["車輛履歷", serviceRows, [["車牌", "plate_no"], ["履歷類型", "record_type"], ["作業日期", "service_date"], ["里程", "odometer"], ["保修廠", "vendor"], ["處置／保養內容", "work_performed"], ["實際維修／保養內容", "actual_work_performed"], ["零組件明細", "__parts"], ["工資", "labor_cost"], ["零件費", "parts_cost"], ["其他費用", "other_cost"], ["總成本", "total_cost"], ["下次建議日期", "next_service_date"], ["下次建議里程", "next_service_odometer"], ["備註", "notes"]]]
    };
    const [name, rows, columns] = configs[kind] || [];
    if (!rows) return;
    const escapeCell = (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const cellValue = (row, key) => {
      if (key === "status" && kind === "insurance") return insuranceStatusLabel(row[key]);
      if (key === "__parts") return servicePartsToText(parseServiceParts(row));
      return row[key];
    };
    const html = `<html><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${columns.map(([label]) => `<th>${escapeCell(label)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${columns.map(([, key]) => `<td>${escapeCell(cellValue(row, key))}</td>`).join("")}</tr>`).join("")}</tbody></table></body></html>`;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\ufeff", html], { type: "application/vnd.ms-excel;charset=utf-8" }));
    link.download = `${name}-${today()}.xls`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function attachmentField(item, label = "附件") {
    return `<div class="field full attachment-field">
      <label>夾帶檔案</label>
      <input type="hidden" name="attachment_url" value="${escapeHtml(item.attachment_url || "")}" data-attachment-url>
      <input type="hidden" name="attachment_name" value="${escapeHtml(item.attachment_name || "")}" data-attachment-name>
      <div class="attachment-upload-row">
        <input type="file" data-attachment-upload data-document-label="${escapeHtml(label)}">
        <span data-attachment-status>${item.attachment_url ? `已附加：${escapeHtml(item.attachment_name || "查看檔案")}` : "尚未選擇檔案"}</span>
      </div>
    </div>`;
  }

  function insuranceDocumentField(item, prefix, label, required = false) {
    const fileLabel = ({ quote: "保險報價單", application: "保險要保書", stamped_application: "保險用印檔", policy: "保險保單", receipt: "保險收據" })[prefix] || `保險${label}`;
    return `<div class="field full attachment-field">
      <label>${label}${required ? "（必須上傳）" : ""}</label>
      <input type="hidden" name="${prefix}_url" value="${escapeHtml(item?.[`${prefix}_url`] || "")}" data-attachment-url>
      <input type="hidden" name="${prefix}_name" value="${escapeHtml(item?.[`${prefix}_name`] || "")}" data-attachment-name>
      <div class="attachment-upload-row">
        <input type="file" data-attachment-upload data-document-label="${escapeHtml(fileLabel)}" ${required && !item?.[`${prefix}_url`] ? "required" : ""}>
        <span data-attachment-status>${item?.[`${prefix}_url`] ? `已附加：${escapeHtml(item?.[`${prefix}_name`] || label)}` : "尚未選擇檔案"}</span>
      </div>
    </div>`;
  }

  function attachmentLink(item) {
    if (!item?.attachment_url) return "";
    return `<div class="attachment-link"><button data-preview-file="${escapeHtml(item.attachment_url)}" data-preview-name="${escapeHtml(item.attachment_name || "附件")}" data-preview-type="">📎 ${escapeHtml(item.attachment_name || "查看附件")}</button></div>`;
  }
  function adminDriverHelperArticles() {
    const rows = (state.data.driver_helper_articles || []).map((item) => [
      escapeHtml(item.category || "\u4e00\u822c\u6559\u5b78"),
      escapeHtml(item.title || "-"),
      escapeHtml(item.summary || "-"),
      Number(item.sort_order || 0),
      item.active === false ? `<span class="status returned">\u505c\u7528</span>` : `<span class="status done">\u555f\u7528</span>`,
      rowActions("driverHelperArticle", "driver_helper_articles", item.id)
    ]);
    return `<div class="section-head"><div><h2>\u53f8\u6a5f\u5e6b\u624b</h2><small>\u5efa\u7acb\u6559\u5b78\u5206\u985e\u8207\u6587\u7ae0\uff0c\u53f8\u6a5f\u524d\u53f0\u53ef\u76f4\u63a5\u67e5\u770b\u3002</small></div><button class="primary-btn" data-modal="driverHelperArticle">\u65b0\u589e\u6587\u7ae0</button></div>
      ${table(["\u5206\u985e", "\u6a19\u984c", "\u6458\u8981", "\u6392\u5e8f", "\u72c0\u614b", "\u64cd\u4f5c"], rows)}`;
  }

  function adminHiringManagement() {
    const pages = state.data.hiring_pages || [];
    const page = pages[0];
    const status = state.hiringApplicationFilter || "unnotified";
    const applications = (state.data.hiring_applications || [])
      .filter((item) => (item.notification_status || "unnotified") === status)
      .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
    const counts = {
      unnotified: (state.data.hiring_applications || []).filter((item) => (item.notification_status || "unnotified") !== "notified").length,
      notified: (state.data.hiring_applications || []).filter((item) => item.notification_status === "notified").length
    };
    const rows = applications.map((item) => [
      `<strong>${escapeHtml(item.name || "-")}</strong><small class="muted-line">${escapeHtml(item.phone || "-")}</small>`,
      escapeHtml(item.city || "-"),
      `<strong>${escapeHtml(hiringPlans(page).find(plan=>plan.key===item.interested_plan)?.title || (item.interested_plan==="undecided"?"想先了解":"未填寫"))}</strong><small class="muted-line">${escapeHtml(hiringWorkTypes()[item.work_type] || "未填寫")}</small>`,
      escapeHtml(item.has_professional_license || "-"),
      escapeHtml(item.available_call_time || "-"),
      escapeHtml(item.airport_transfer_experience || "-"),
      fmtDateTime(item.created_at),
      `<div class="actions">
        <button class="${status === "notified" ? "soft-btn" : "primary-btn"}" data-hiring-application-status="${item.id}:${status === "notified" ? "unnotified" : "notified"}">${status === "notified" ? "改未通知" : "標記已通知"}</button>
        <button class="danger-btn" data-delete="hiring_applications:${item.id}">刪除</button>
      </div>`
    ]);
    return `<div class="section-head"><div><h2>招募管理</h2><small>管理 /hiring 招募頁內容與應徵問卷。</small></div><div class="actions"><a class="ghost-btn" href="/hiring" target="_blank" rel="noopener noreferrer">開啟招募頁</a><button class="primary-btn" data-modal="hiringPage" data-id="${escapeHtml(page?.id || "")}">${page ? "編輯招募頁" : "新增招募頁"}</button></div></div>
      <div class="hiring-admin-summary">
        <div><span>招募頁狀態</span><strong>${page?.active === false ? "停用" : "啟用中"}</strong><small>${escapeHtml(page?.hero_title || "尚未建立內容")}</small></div>
        <div><span>未通知問卷</span><strong>${counts.unnotified}</strong><small>需要聯繫的應徵者</small></div>
        <div><span>已通知問卷</span><strong>${counts.notified}</strong><small>已完成聯繫或通知</small></div>
      </div>
      <div class="toolbar hiring-tabs">
        <button class="filter-btn ${status === "unnotified" ? "active" : ""}" data-hiring-filter="unnotified">未通知 <span>${counts.unnotified}</span></button>
        <button class="filter-btn ${status === "notified" ? "active" : ""}" data-hiring-filter="notified">已通知 <span>${counts.notified}</span></button>
      </div>
      ${table(["姓名/電話", "居住縣市", "方案／工作型態", "職業駕照", "可接聽時間", "機場接送經驗", "送出時間", "操作"], rows, "hiring-application-table")}`;
  }


  function multiAttachmentField(item, name, label) {
    const files = Array.isArray(item?.[name]) ? item[name] : [];
    return `<div class="field full attachment-field">
      <label>${label}</label>
      <input type="hidden" name="${name}" value="${escapeHtml(JSON.stringify(files))}" data-multi-attachment-json>
      <div class="attachment-upload-row"><input type="file" multiple data-multi-attachment-upload data-document-label="${escapeHtml(label)}"><span data-attachment-status>${files.length ? `已附加 ${files.length} 個檔案` : "尚未選擇檔案"}</span></div>
      <div class="attachment-link">${jsonFileLinks(files, label)}</div>
    </div>`;
  }

  function driverDocumentField(item, prefix, label) {
    const uploaded = Boolean(item?.[`${prefix}_url`]);
    const fileName = item?.[`${prefix}_name`] || label;
    return `<div class="driver-file-box attachment-field">
      <div class="driver-file-box-head">
        <label>${label}</label>
        <span data-attachment-status>${uploaded ? "已上傳" : "未上傳"}</span>
      </div>
      <input type="hidden" name="${prefix}_url" value="${escapeHtml(item?.[`${prefix}_url`] || "")}" data-attachment-url>
      <input type="hidden" name="${prefix}_name" value="${escapeHtml(item?.[`${prefix}_name`] || "")}" data-attachment-name>
      <label class="driver-file-drop">
        <input type="file" data-attachment-upload data-driver-document="${prefix}" data-document-label="${escapeHtml(label)}">
        <span class="driver-file-drop-icon">+</span>
        <strong>${uploaded ? "重新上傳" : "點選上傳"}</strong>
        <small>${uploaded ? escapeHtml(fileName) : "支援圖片與 PDF"}</small>
      </label>
      <div class="driver-file-actions">
        ${item?.[`${prefix}_url`] ? `<button class="soft-btn" type="button" data-preview-file="${escapeHtml(item[`${prefix}_url`])}" data-preview-name="${escapeHtml(item[`${prefix}_name`] || label)}" data-preview-type="">查看</button><button class="danger-btn" type="button" data-driver-file-clear>刪除檔案</button>` : ""}
      </div>
    </div>`;
  }

  function driverPhotoUploadField(driver) {
    const initial = String(driver?.name || "?").trim().slice(0, 1) || "?";
    return `<div class="field full driver-photo-upload-field">
      <label>司機照片</label>
      <input type="hidden" name="photo_url" value="${escapeHtml(driver.photo_url || "")}" data-driver-photo-url>
      <div class="driver-photo-upload-box">
        <button class="driver-photo-stack large-photo ${driver.photo_url ? "" : "no-photo"}" type="button" data-photo-preview data-photo-name="${escapeHtml(driver.name || "司機")}">
          ${driver.photo_url ? `<img src="${escapeHtml(driver.photo_url)}" alt="${escapeHtml(driver.name || "司機照片")}" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';">` : ""}
          <span class="driver-avatar avatar-fallback" style="display:${driver.photo_url ? "none" : "grid"}">${escapeHtml(initial)}</span>
        </button>
        <div class="driver-photo-upload-actions">
          <label class="soft-btn">上傳照片<input type="file" accept="image/*" data-driver-photo-upload hidden></label>
          <button class="danger-btn" type="button" data-driver-photo-clear ${driver.photo_url ? "" : "style=\"display:none\""}>刪除照片</button>
          <span data-driver-photo-status>${driver.photo_url ? "已上傳照片" : "尚未上傳照片"}</span>
        </div>
      </div>
    </div>`;
  }

  function driverPhotoUploadField(driver) {
    const initial = String(driver?.name || "?").trim().slice(0, 1) || "?";
    return `<div class="field full driver-photo-upload-field driver-photo-inline">
      <input type="hidden" name="photo_url" value="${escapeHtml(driver.photo_url || "")}" data-driver-photo-url>
      <button class="driver-photo-stack mini-photo ${driver.photo_url ? "" : "no-photo"}" type="button" data-photo-preview data-photo-name="${escapeHtml(driver.name || "\u53f8\u6a5f")}">
        ${driver.photo_url ? `<img src="${escapeHtml(driver.photo_url)}" alt="${escapeHtml(driver.name || "\u53f8\u6a5f\u7167\u7247")}" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';">` : ""}
        <span class="driver-avatar avatar-fallback" style="display:${driver.photo_url ? "none" : "grid"}">${escapeHtml(initial)}</span>
      </button>
      <div class="driver-photo-upload-actions">
        <strong>\u53f8\u6a5f\u7167\u7247</strong>
        <span data-driver-photo-status>${driver.photo_url ? "\u5df2\u4e0a\u50b3" : "\u5c1a\u672a\u4e0a\u50b3"}</span>
        <label class="photo-mini-btn">\u4e0a\u50b3<input type="file" accept="image/*" data-driver-photo-upload hidden></label>
        <button class="photo-mini-btn danger" type="button" data-driver-photo-clear ${driver.photo_url ? "" : "style=\"display:none\""}>\u522a\u9664</button>
      </div>
    </div>`;
  }

  function driverOnboardingForm(driver = {}) {
    const progress = onboardingProgress(driver);
    const satelliteDogField = isSatelliteDogDealer(driver)
      ? `<div class="field onboarding-field satellite-dog-form-field"><label>衛星犬</label><input name="onboarding_satellite_dog_notified_at" type="date" value="${escapeHtml(formDate(progress.satellite_dog_notified_at))}"></div>`
      : "";
    return `<div class="field full onboarding-form-driver">
        ${driverPhoto(driver)}
        <div>
          <strong>${escapeHtml(driver.name || "未命名司機")}</strong>
          <span>${escapeHtml(driver.phone || "-")}</span>
        </div>
      </div>
      <div class="field onboarding-field"><label>檔案齊全確認</label><input name="onboarding_files_confirmed_at" type="date" value="${escapeHtml(formDate(progress.files_confirmed_at))}"></div>
      <div class="field onboarding-field"><label>教育訓練</label><input name="onboarding_training_at" type="date" value="${escapeHtml(formDate(progress.training_at))}"></div>
      <div class="field onboarding-field"><label>確認上線時間</label><input name="onboarding_online_confirmed_at" type="date" value="${escapeHtml(formDate(progress.online_confirmed_at))}"></div>
      ${satelliteDogField}
      <div class="field onboarding-field"><label>配車確認日期</label><input name="onboarding_vehicle_confirmed_at" type="date" value="${escapeHtml(formDate(progress.vehicle_confirmed_at))}"></div>
      <div class="field onboarding-field"><label>配車車號</label><input name="onboarding_vehicle_plate" value="${escapeHtml(progress.vehicle_plate || "")}" placeholder="例如 RFB-9253"></div>
      <div class="field onboarding-field"><label>交車日期</label><input name="onboarding_delivery_at" type="date" value="${escapeHtml(formDate(progress.delivery_at))}"></div>
      ${select("onboarding_responsible_user_id", "負責人員", progress.responsible_user_id || "", adminUserOptions(progress.responsible_user_id || ""))}
      <input type="hidden" name="onboarding_responsible_name" value="${escapeHtml(progress.responsible_name || "")}">
      <div class="field onboarding-field"><label>結案日期</label><input name="onboarding_completed_at" type="date" value="${escapeHtml(formDate(progress.completed_at || driver.onboarding_completed_at))}"></div>
      <div class="field full"><label>備註</label><textarea name="onboarding_notes">${escapeHtml(progress.notes || "")}</textarea></div>`;
  }

  function driverMultiDocumentField(item, name, label) {
    const files = Array.isArray(item?.[name]) ? item[name] : [];
    return `<div class="driver-file-box attachment-field driver-file-box-wide">
      <div class="driver-file-box-head">
        <label>${label}</label>
        <span data-attachment-status>${files.length ? `已上傳 ${files.length} 個` : "未上傳"}</span>
      </div>
      <input type="hidden" name="${name}" value="${escapeHtml(JSON.stringify(files))}" data-multi-attachment-json>
      <label class="driver-file-drop">
        <input type="file" multiple data-driver-multi-document data-document-label="${escapeHtml(label)}">
        <span class="driver-file-drop-icon">+</span>
        <strong>上傳身分證檔案</strong>
        <small>可一次選擇正面與反面</small>
      </label>
      <div class="driver-file-list" data-driver-multi-list>${driverJsonFileLinks(files, label)}</div>
    </div>`;
  }


  function multiSelect(name, label, selectedValues, options) {
    const selected = new Set(selectedValues || []);
    return `<div class="field full driver-picker">
      <label>${label}</label>
      <div class="driver-picker-toolbar">
        <input type="search" data-driver-picker-search placeholder="搜尋駕駛姓名">
        <span data-driver-picker-count>已選擇 ${selected.size} 位</span>
      </div>
      <div class="driver-picker-list">
        ${options.map(([value, text]) => `<label class="driver-picker-option" data-driver-picker-option data-search-text="${escapeHtml(String(text).toLowerCase())}">
          <input type="checkbox" name="${name}" value="${escapeHtml(value)}" ${selected.has(value) ? "checked" : ""}>
          <span>${escapeHtml(text)}</span>
        </label>`).join("")}
      </div>
    </div>`;
  }

  function selectableDrivers(){return (state.data.drivers||[]).filter(driver=>!['已離職','離職'].includes(String(driver.driver_status||'').trim()));}
  function driverOptions(value) {
    const current=state.data.drivers.find(d=>d.id===value),retired=current&&['已離職','離職'].includes(String(current.driver_status||'').trim());const html=select("driver_id", "指定駕駛", value || "", [["", "請選擇"],...selectableDrivers().map(d=>[d.id,d.name]),...(retired?[[value,current.name+'（已離職／歷史紀錄）']]:[])]);return retired?html.replace('value="'+value+'"','hidden value="'+value+'"'):html;
  }

  function searchableDriverOptions(value) {
    const selected=state.data.drivers.find(row=>row.id===value),preferred=(state.data.insurance_partners||[]).find(row=>row.partner_type==='dealer'&&/亞菲得/.test(row.name));
    const dealer=selected?.dealer_partner_id||preferred?.id||'';
    return '<div class="field full driver-picker single-driver-picker service-driver-picker"><label>本次通知司機</label><div class="driver-picker-toolbar"><select data-service-driver-dealer aria-label="篩選車商"><option value="">全部車商</option>'+(state.data.insurance_partners||[]).filter(row=>row.partner_type==='dealer').map(row=>'<option value="'+row.id+'" '+(row.id===dealer?'selected':'')+'>'+escapeHtml(row.name)+'</option>').join('')+'</select><input type="search" data-service-driver-search placeholder="輸入姓名或手機尋找司機" value="'+escapeHtml(selected?.name||'')+'"></div><small data-service-driver-selected>'+escapeHtml(selected?'已選：'+selected.name:'尚未選擇司機')+'</small><div class="driver-picker-list">'+(selected&&['已離職','離職'].includes(selected.driver_status)?'<input type="radio" name="driver_id" value="'+escapeHtml(value)+'" checked hidden>':'')+'<label class="driver-picker-option" data-service-driver-option data-dealer="" data-search=""><input type="radio" name="driver_id" value="" '+(!value?'checked':'')+'><span>未指定</span></label>'+selectableDrivers().filter(row=>row.driver_status==='跑趟中'||row.id===value).map(row=>'<label class="driver-picker-option" data-service-driver-option data-dealer="'+escapeHtml(row.dealer_partner_id||'')+'" data-search="'+escapeHtml((row.name+' '+(row.phone||'')).toLowerCase())+'" '+(row.id!==value&&dealer&&row.dealer_partner_id!==dealer?'hidden':'')+'><input type="radio" name="driver_id" value="'+row.id+'" '+(row.id===value?'checked':'')+'><span>'+escapeHtml(row.name)+'<small>'+escapeHtml(row.phone||'')+'</small></span></label>').join('')+'</div></div>';
  }
  function filterServiceDrivers(target){const picker=target.closest('.service-driver-picker');if(!picker)return;const q=picker.querySelector('[data-service-driver-search]').value.trim().toLowerCase(),dealer=picker.querySelector('[data-service-driver-dealer]').value;picker.querySelectorAll('[data-service-driver-option]').forEach(row=>row.hidden=!!((dealer&&row.dataset.dealer&&row.dataset.dealer!==dealer)||(q&&!row.dataset.search.includes(q))));}
  document.addEventListener('input',event=>{if(event.target.matches('[data-service-driver-search]'))filterServiceDrivers(event.target);});
  document.addEventListener('change',event=>{if(event.target.matches('[data-service-driver-dealer]')){event.target.closest('.service-driver-picker').querySelector('[data-service-driver-search]').value='';filterServiceDrivers(event.target);}if(event.target.matches('.service-driver-picker [name=driver_id]')){const picker=event.target.closest('.service-driver-picker');picker.querySelector('[data-service-driver-selected]').textContent='已選：'+(state.data.drivers.find(row=>row.id===event.target.value)?.name||'未指定');}});

  function vehicleOptions(value) {
    return select("vehicle_id", "指定車輛", value || "", [["", "請選擇"], ...state.data.vehicles.map((v) => [v.id, vehicleName(v.id)])]);
  }

  function repairShopNames() {
    return [...new Set((state.data.insurance_partners || [])
      .filter(item => item.partner_type === "repair_shop" && item.active !== false && item.name)
      .map(item => item.name))].sort((a, b) => a.localeCompare(b, "zh-TW"));
  }

  function repairShopOptions(value, label = "維修／保養廠商") {
    return repairShopNameOptions(value, "vendor", label);
  }

  function insuranceCompanyOptions(value, label, name = "insurance_company") {
    const companies = (state.data.insurance_partners || [])
      .filter((item) => isInsuranceCompanyPartner(item))
      .map((item) => ({ name: item.name, phone: item.phone || item.contact_phone || "" }));
    const hasCurrent = value && !companies.some((company) => company.name === value);
    return `<div class="field"><label>${escapeHtml(label)}</label><select name="${escapeHtml(name)}" data-insurance-company-select><option value="">${companies.length ? "不指定" : "不指定 / 尚未建立保險公司"}</option>${hasCurrent ? `<option value="${escapeHtml(value)}" selected>${escapeHtml(value)}（舊資料）</option>` : ""}${companies.map((company) => `<option value="${escapeHtml(company.name)}" data-phone="${escapeHtml(company.phone)}" ${value === company.name ? "selected" : ""}>${escapeHtml(company.name)}</option>`).join("")}</select></div>`;
  }

  function insuranceCompanyAdminField(value, label, name = "assigned_insurance_company") {
    if (state.partner?.partner_type === "dealer") return `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value || "")}">`;
    return insuranceCompanyOptions(value, label, name);
  }

  function insuranceCompanyPhone(name) {
    if (!name) return "";
    return (state.data.insurance_partners || []).find((item) => isInsuranceCompanyPartner(item) && item.name === name)?.phone || "";
  }

  function isInsuranceCompanyPartner(item) {
    const type = String(item?.partner_type || "").trim();
    return ["insurance_company", "insurer", "insurance", "insurance-company", "保險公司"].includes(type);
  }

  function fleetNames(includeAll = false) {
    const dealerNames = dealerPartners()
      .map((item) => String(item.name || "").trim())
      .filter(Boolean);
    const names = [...new Set(dealerNames.length ? dealerNames : fleets)];
    return includeAll ? ["全部車商", ...names] : names;
  }

  function fleetOptions(name, label, value, includeAll = false) {
    const options = fleetNames(includeAll);
    return select(name, label, value || options[0], options.map((fleet) => [fleet, fleet]));
  }

  function fleetMultiOptions(name, label, selectedValues) {
    const selected = new Set(Array.isArray(selectedValues) && selectedValues.length ? selectedValues : ["全部車商"]);
    return `<div class="field full fleet-picker">
      <label>${label}</label>
      <div class="fleet-picker-list">
        ${fleetNames(true).map((fleet) => `<label class="check-field"><input type="checkbox" name="${name}" value="${escapeHtml(fleet)}" ${selected.has(fleet) ? "checked" : ""}>${escapeHtml(fleet)}</label>`).join("")}
      </div>
    </div>`;
  }

  function driverSearchSelect(value, label = "指定駕駛") {
    return `<div class="field full driver-select-picker">
      <label>${label}</label>
      <input type="search" data-driver-select-search placeholder="輸入姓名或手機快速篩選">
      <select name="driver_id" data-driver-select>
        <option value="">請選擇駕駛</option>${value&&!selectableDrivers().some(d=>d.id===value)?`<option value="${escapeHtml(value)}" selected hidden>${escapeHtml(driverName(value))}（歷史紀錄）</option>`:""}
        ${selectableDrivers().map((driver) => {
          const text = `${driver.name || "未命名"} ${driver.phone ? `(${driver.phone})` : ""}`;
          return `<option value="${driver.id}" ${value === driver.id ? "selected" : ""}>${escapeHtml(text)}</option>`;
        }).join("")}
      </select>
    </div>`;
  }
  function syncRichEditors(scope = document) {
    scope.querySelectorAll("[data-rich-editor]").forEach((editor) => {
      const input = editor.closest(".rich-editor-field")?.querySelector("[data-rich-editor-input]");
      if (input) input.value = editor.innerHTML;
    });
  }

  async function insertRichEditorUploadedImage(fileInput) {
    const field = fileInput.closest(".rich-editor-field");
    const editor = field?.querySelector("[data-rich-editor]");
    const file = fileInput.files?.[0];
    if (!field || !editor || !file) return;
    const form = field.closest("form");
    const articleTitle = form?.querySelector('[name="title"]')?.value || form?.querySelector('[name="hero_title"]')?.value || "司機幫手";
    const uploadLabel = fileInput.dataset.richImageLabel || "司機幫手";
    try {
      fileInput.disabled = true;
      field.classList.add("is-uploading");
      const uploaded = await uploadAttachment(file, articleTitle, uploadLabel);
      const url = typeof uploaded === "string" ? uploaded : uploaded.url;
      const name = typeof uploaded === "string" ? file.name : uploaded.name || file.name;
      if (!url) throw new Error("圖片上傳後沒有取得檔案網址");
      editor.focus();
      const imageHtml = `<p><img src="${escapeHtml(url)}" alt="${escapeHtml(name)}"></p>`;
      if (!document.execCommand("insertHTML", false, imageHtml)) editor.insertAdjacentHTML("beforeend", imageHtml);
      syncRichEditors(form || document);
    } catch (error) {
      await showAlert(error.message || error, "圖片上傳失敗");
    } finally {
      field.classList.remove("is-uploading");
      fileInput.disabled = false;
      fileInput.value = "";
    }
  }

  function helperRichEditor(item, label = "\u6587\u7ae0\u5167\u5bb9", imageLabel = "\u53f8\u6a5f\u5e6b\u624b", fieldName = "content_html") {
    const value = item[fieldName] || "";
    return `<div class="field full rich-editor-field">
      <label>${escapeHtml(label)}</label>
      <input type="hidden" name="${escapeHtml(fieldName)}" value="${escapeHtml(value)}" data-rich-editor-input>
      <div class="rich-toolbar">
        <button type="button" data-rich-command="bold">B</button>
        <button type="button" data-rich-command="italic">I</button>
        <button type="button" data-rich-command="underline">U</button>
        <select data-rich-size aria-label="\u5b57\u9ad4\u5927\u5c0f"><option value="3">\u4e00\u822c</option><option value="4">\u4e2d\u6a19</option><option value="5">\u5927\u6a19</option></select>
        <input type="color" value="#182033" data-rich-color aria-label="\u6587\u5b57\u984f\u8272">
        <button type="button" data-rich-link>\u9023\u7d50</button>
        <button type="button" data-rich-image-pick>\u4e0a\u50b3\u5716\u7247</button>
        <input type="file" accept="image/*" data-rich-image-upload data-rich-image-label="${escapeHtml(imageLabel)}" hidden>
      </div>
      <div class="rich-editor" contenteditable="true" data-rich-editor>${sanitizeRichHtml(value)}</div>
    </div>`;
  }

  function coverImageField(item) {
    return `<div class="field full attachment-field">
      <label>\u5c01\u9762\u5716\u7247</label>
      <input type="hidden" name="cover_url" value="${escapeHtml(item.cover_url || "")}" data-attachment-url>
      <input type="hidden" name="cover_name" value="${escapeHtml(item.cover_name || "")}" data-attachment-name>
      <div class="attachment-upload-row">
        <input type="file" accept="image/*" data-attachment-upload data-document-label="\u53f8\u6a5f\u5e6b\u624b">
        <span data-attachment-status>${item.cover_url ? `\u5df2\u4e0a\u50b3\uff1a${escapeHtml(item.cover_name || "\u5c01\u9762\u5716\u7247")}` : "\u53ef\u9078\u64c7\u5716\u7247\u4e0a\u50b3"}</span>
      </div>
      ${item.cover_url ? `<div class="attachment-link"><button type="button" data-preview-file="${escapeHtml(item.cover_url)}" data-preview-name="${escapeHtml(item.cover_name || "\u5c01\u9762\u5716\u7247")}" data-preview-type="">\u67e5\u770b\u5c01\u9762</button></div>` : ""}
    </div>`;
  }


  function driverHelperArticleForm(item) {
    return input("category", "\u5206\u985e", item.category || "\u4e00\u822c\u6559\u5b78", "text", true)
      + input("title", "\u6a19\u984c", item.title, "text", true)
      + input("summary", "\u6458\u8981", item.summary)
      + input("sort_order", "\u6392\u5e8f", item.sort_order || 0, "number")
      + checkbox("active", "\u555f\u7528\u6587\u7ae0", item.active !== false)
      + coverImageField(item)
      + helperRichEditor(item);
  }

  function hiringPageForm(item = {}) {
    const page = { ...defaultHiringPage(), ...item };
    return input("slug", "網址代號", page.slug || "main", "text", true)
      + input("title", "頁面標題", page.title, "text", true)
      + input("subtitle", "Logo 下方文字", page.subtitle)
      + input("hero_title", "主標題", page.hero_title, "text", true)
      + text("hero_summary", "主視覺文字", page.hero_summary)
      + input("apply_button_text", "應徵按鈕文字", page.apply_button_text || "立即應徵")
      + input("sort_order", "排序", page.sort_order || 0, "number")
      + checkbox("active", "啟用招募頁", page.active !== false)
      + hiringPlanDetailsForm(page)
      + `<div class="form-section-title field full">流水頁段落</div>`
      + input("about_title", "關於我們標題", page.about_title)
      + helperRichEditor(page, "關於我們內容", "招募頁", "about_html")
      + input("salary_title", "薪資方案標題", page.salary_title)
      + helperRichEditor(page, "薪資方案內容", "招募頁", "salary_html")
      + input("rental_title", "車輛承租標題", page.rental_title)
      + helperRichEditor(page, "車輛承租內容", "招募頁", "rental_html")
      + input("lease_title", "車輛租購標題", page.lease_title)
      + helperRichEditor(page, "車輛租購內容", "招募頁", "lease_html")
      + input("stories_title", "司機分享標題", page.stories_title)
      + helperRichEditor(page, "司機分享內容", "招募頁", "stories_html")
      + input("apply_title", "應徵區標題", page.apply_title)
      + text("apply_summary", "應徵區說明", page.apply_summary);
  }

  function dispatchOrderForm(item = {}) {
    const driver = item.driver_id
      ? (state.data.drivers || []).find((row) => String(row.id) === String(item.driver_id))
      : findDriverForDispatch(item.driver_name, item.driver_phone);
    return `
      <div class="form-section-title field full">平台與司機</div>
      ${select("source_platform", "來源平台", item.source_platform || "", [["", "請選擇"], ["肯驛", "肯驛"], ["和運", "和運"], ["格上", "格上"], [item.source_platform || "其他", item.source_platform || "其他"]])}
      ${input("booking_no", "預約編號", item.booking_no, "text", true)}
      <div class="field full driver-history-picker">
        <label>指定司機</label>
        <input type="hidden" name="driver_id" value="${escapeHtml(driver?.id || item.driver_id || "")}" data-driver-history-id>
        <input data-driver-history-search value="${escapeHtml(driver?.name || item.driver_name || "")}" data-selected-name="${escapeHtml(driver?.name || item.driver_name || "")}" placeholder="輸入司機姓名或電話快速搜尋">
        <div class="vehicle-picker-suggestions driver-history-suggestions" data-driver-history-suggestions hidden></div>
      </div>
      ${input("driver_name", "司機姓名（可手動）", item.driver_name || driver?.name || "")}
      ${input("driver_phone", "司機電話", item.driver_phone || driver?.phone || "", "tel")}
      ${select("status", "狀態", item.status || "pending", [["pending", "未完成"], ["completed", "已完成"], ["cancelled", "取消"]])}

      <div class="form-section-title field full">預約資料</div>
      ${input("trip_type", "類型", item.trip_type)}
      ${input("reservation_date", "預約日期", formDate(item.reservation_date), "date", true)}
      ${input("reservation_time", "預約時間", item.reservation_time, "text")}
      ${input("vehicle_type", "車型", item.vehicle_type)}
      ${input("terminal", "航站", item.terminal)}
      ${input("city", "縣市", item.city)}
      ${input("district", "區域", item.district)}

      <div class="form-section-title field full">乘客與航班</div>
      ${input("member_name", "會員姓名", item.member_name)}
      ${input("phone", "電話", item.phone, "tel")}
      ${input("adult_count", "成人數", item.adult_count)}
      ${input("child_count", "兒童數", item.child_count)}
      ${input("luggage", "行李", item.luggage)}
      ${input("flight_no", "航班編號", item.flight_no)}
      ${input("flight_time", "起飛/抵達時間", item.flight_time)}
      ${input("child_seat", "請準備安全座椅", item.child_seat)}
      ${text("stop_address", "停站地址", item.stop_address)}

      <div class="form-section-title field full">車商與備註</div>
      ${input("assigned_vendor", "指定車商", item.assigned_vendor)}
      ${input("vendor_name", "車商", item.vendor_name)}
      ${input("customer_type", "客戶別", item.customer_type)}
      ${input("project_type", "專案別", item.project_type)}
      ${input("car_no", "車號", item.car_no)}
      ${input("car_model", "車款", item.car_model)}
      ${text("vendor_notes", "車商備註", item.vendor_notes)}
      ${text("other_notes", "其它註記", item.other_notes)}
      ${text("graphic_notes", "圖形備註", item.graphic_notes)}
      <input type="hidden" name="source_sheet" value="${escapeHtml(item.source_sheet || "")}">
      <input type="hidden" name="raw_json" value="${escapeHtml(JSON.stringify(item.raw_json || {}))}">
    `;
  }

  function driverMissingDocuments(driver = {}) {
    let ids = driver.id_card_files; if (typeof ids === "string") { try { ids = JSON.parse(ids); } catch { ids = []; } }
    const missing = Array.isArray(ids) && ids.some(file => file.url) ? [] : ["身分證正面／反面"];
    for (const [key, label] of [["license_file", "駕照"], ["police_clearance", "良民證"], ["accident_free", "無肇事證明"], ["custody_contract", "保管合約"], ["contracting_contract", "承攬合約"], ["lease_purchase_contract", "租購合約"]]) {
      if (!String(driver[key + "_url"] || "").trim()) missing.push(label);
    }
    return missing;
  }

  function driverForm(d) {
    const assignedVehicles = d.id ? (state.data.vehicles || []).filter((v) => vehicleMatchesDriver(v, d)) : [];
    return `
      <div class="driver-login-permission field full">
        ${checkbox("login_enabled", "允許手機登入", d.login_enabled !== false)}
      </div>
      ${driverPhotoUploadField(d)}
      <div class="form-section-title field full">識別與狀態</div>
      ${input("driver_code", "編號", d.driver_code)}
      ${input("name", "姓名", d.name, "text", true)}
      ${input("phone", "登入手機號碼", d.phone, "tel", true)}
      ${input("national_id", "駕照號碼／身分證", d.national_id)}
      ${input("onboard_date", "入隊時間", formDate(d.onboard_date), "date")}
      ${input("resigned_date", "退出時間", formDate(d.resigned_date), "date")}
      <div class="field"><label>服務時長</label><input value="${escapeHtml(yearsFrom(d.onboard_date))}" disabled></div>
      ${input("license_review_date", "審驗日期", formDate(d.license_review_date || d.license_expiry), "date")}
      ${input("license_valid_until", "有效日期", formDate(d.license_valid_until), "date")}
      <input type="hidden" name="license_expiry" value="${escapeHtml(formDate(d.license_review_date || d.license_expiry))}">
      <div class="field"><label>審驗狀態</label><div class="readonly-badge">${expiryDateBadge(d.license_review_date || d.license_expiry, 30)}</div></div>
      <div class="form-section-title field full">檔案上傳區</div>
      <div class="driver-file-grid field full">
        ${driverMultiDocumentField(d, "id_card_files", "身分證正面／反面")}
        ${driverDocumentField(d, "license_file", "駕照")}
        ${driverDocumentField(d, "police_clearance", "良民證")}
        ${driverDocumentField(d, "accident_free", "無肇事證明")}
        ${driverDocumentField(d, "custody_contract", "保管合約")}
        ${driverDocumentField(d, "contracting_contract", "承攬合約")}
        ${driverDocumentField(d, "lease_purchase_contract", "租購合約")}
      </div>
      <input type="hidden" name="license_ocr_text" value="${escapeHtml(d.license_ocr_text || "")}">
      <input type="hidden" name="license_ocr_checked_at" value="${escapeHtml(d.license_ocr_checked_at || "")}">
      <input type="hidden" name="license_ocr_confidence" value="${escapeHtml(d.license_ocr_confidence || "")}">
      <div class="form-section-title field full">聯絡與個人資料</div>
      ${input("residential_address", "戶籍地址", d.residential_address)}
      ${input("mailing_address", "通訊地址", d.mailing_address || d.contact_address || "")}
      ${input("birthday", "生日", formDate(d.birthday), "date")}
      ${input("email", "電子信箱", d.email, "email")}
      ${select("guide_license", "導遊證", d.guide_license || "", [["", "未設定"], ["有", "有"], ["無", "無"]])}
      <div class="form-section-title field full">車隊與服務</div>
      ${select("dealer_partner_id", "所屬車隊／車商", d.dealer_partner_id || "", dealerPartnerOptions(d.dealer_partner_id || "", "請選擇所屬車隊／車商"), true)}
      <div class="field"><label>區域</label><select name="region"><option value="">未設定</option>${d.region && !["北部","中部","南部","花東","其他"].includes(d.region) ? `<option selected value="${escapeHtml(d.region)}">${escapeHtml(d.region)}（原資料）</option>` : ""}${["北部","中部","南部","花東","其他"].map(region=>`<option ${d.region===region?"selected":""}>${region}</option>`).join("")}</select></div>
      ${input("group_name", "編組", d.group_name)}
      ${select("driver_status", "狀態", d.driver_status || "待上線", [["跑趟中", "跑趟中"], ["停派中", "停派中"], ["待上線", "待上線"], ["已離職", "已離職"], ["留停中", "留停中"], ["其他", "其他"]])}
      ${input("service_shift", "服務時段", d.service_shift)}
      ${input("private_trip_count", "私趟數量", d.private_trip_count, "number")}
      ${text("private_trip_notes", "私趟備註", d.private_trip_notes)}
      <div class="form-section-title field full">推薦、緊急聯絡與用車偏好</div>
      ${input("referrer", "加入推薦人", d.referrer)}
      ${input("emergency_contact_name", "緊急聯絡人", d.emergency_contact_name)}
      ${input("emergency_contact_phone", "緊急聯絡人電話", d.emergency_contact_phone, "tel")}
      ${input("emergency_contact_relationship", "關係", d.emergency_contact_relationship)}
      ${input("planned_vehicle_change_date", "預計換車時間", formDate(d.planned_vehicle_change_date), "date")}
      ${input("ideal_vehicle_model", "理想車款", d.ideal_vehicle_model)}
      ${input("child_seat_count", "安全座椅", d.child_seat_count, "number")}
      ${input("booster_seat_count", "增高墊", d.booster_seat_count, "number")}
      ${text("notes", "備註", d.notes)}
      <div class="form-section-title field full">目前指派車輛（由車輛管理自動帶入）</div>
      <div class="field full assigned-vehicle-summary">
        ${assignedVehicles.length ? assignedVehicles.map((v) => `<span class="plate-chip">${escapeHtml(v.plate_no)}</span><b>${escapeHtml(v.brand || "-")} ${escapeHtml(v.model || "")}</b>`).join("") : `<span class="muted-text">目前沒有指派車輛</span>`}
      </div>
    `;
  }


  function adminEmergencyEvents() {
    return `
      <div class="section-head"><h2>緊急事件處理流程</h2><button class="primary-btn" data-modal="emergencyEvent">新增事件</button></div>
      <div class="admin-qa-list">
        ${(state.data.emergency_events || []).length ? state.data.emergency_events.map((item) => `
          <article class="admin-qa-item">
            <div><small>${escapeHtml(item.category || "緊急處理")}</small><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.summary || item.content || "")}</p></div>
            <span class="status ${item.active === false ? "returned" : "done"}">${item.active === false ? "停用" : "啟用"}</span>
            ${rowActions("emergencyEvent", "emergency_events", item.id)}
          </article>
        `).join("") : `<div class="empty">目前沒有緊急事件處理流程</div>`}
      </div>
    `;
  }

  function vehicleTypeForm(item = {}) {
    return `
      <div class="form-section-title field full">車種基本資料</div>
      ${input("brand", "廠牌", item.brand, "text", true)}
      ${input("model", "車款", item.model, "text", true)}
      ${input("displacement", "排氣量", item.displacement, "number")}
      ${select("fuel_type", "油品", item.fuel_type || "", [["", "未設定"], ["92", "92"], ["95", "95"], ["98", "98"], ["柴油", "柴油"], ["電能", "電能"], ["電車", "電車"]])}
      ${vehicleTypePhotoField(item)}
      <div class="form-section-title field full">採購與經銷資訊</div>
      ${input("purchase_dealer", "購入經銷商", item.purchase_dealer)}
      ${input("dealer_phone", "經銷商電話", item.dealer_phone, "tel")}
      ${input("sales_person", "銷售人員", item.sales_person)}
      ${input("purchase_price", "購入價格", item.purchase_price, "number")}
      ${text("notes", "備註", item.notes)}
    `;
  }

  function vehicleTypePhotoField(item = {}) {
    return `<div class="field full attachment-field vehicle-type-photo-field">
      <label>車種照片</label>
      <input type="hidden" name="photo_url" value="${escapeHtml(item.photo_url || "")}" data-attachment-url>
      <input type="hidden" name="photo_name" value="${escapeHtml(item.photo_name || "")}" data-attachment-name>
      <div class="attachment-upload-row vehicle-type-photo-upload">
        ${item.photo_url ? `<img class="vehicle-type-form-preview" src="${escapeHtml(item.photo_url)}" alt="車種照片" onerror="this.remove()">` : `<span class="vehicle-type-form-empty">${carIconSvg()}</span>`}
        <input type="file" accept="image/*" data-attachment-upload data-document-label="車種照片">
        <span data-attachment-status>${item.photo_url ? `已上傳：${escapeHtml(item.photo_name || "車種照片")}` : "建議使用車身側面或官方車型照片"}</span>
      </div>
    </div>`;
  }

  function vehicleDriverHistoryRow(item = {}, index = 0) {
    const driver = item.driver_id ? (state.data.drivers || []).find((row) => String(row.id) === String(item.driver_id)) : null;
    const driverNameValue = item.driver_name || driver?.name || "";
    return `<div class="vehicle-driver-history-row" data-vehicle-driver-row data-history-record="${escapeHtml(JSON.stringify(item))}" data-history-id="${escapeHtml(item.id || uid())}">
      <div class="field">
        <label>開始日期</label>
        <input name="driver_history_start_at" type="date" value="${escapeHtml(formDate(item.start_at))}">
      </div>
      <div class="field">
        <label>結束日期</label>
        <input name="driver_history_end_at" type="date" value="${escapeHtml(formDate(item.end_at))}">
      </div>
      <div class="field vehicle-driver-history-driver">
        <label>駕駛</label>
        <div class="driver-history-picker">
          <input type="hidden" data-driver-history-id value="${escapeHtml(item.driver_id || "")}">
          <input data-driver-history-search autocomplete="off" placeholder="輸入姓名搜尋，也可手動輸入" value="${escapeHtml(driverNameValue)}">
          <div class="driver-picker-suggestions" data-driver-history-suggestions hidden></div>
        </div>
      </div>
      <div class="field">
        <label>備註</label>
        <input name="driver_history_notes" value="${escapeHtml(item.notes || "")}">
      </div>
      <button class="soft-btn vehicle-driver-history-remove" type="button" data-vehicle-driver-remove aria-label="刪除駕駛紀錄">刪除</button>
    </div>`;
  }

  function vehicleDriverHistoryField(vehicle = {}) {
    const rows = vehicleInitialDriverHistory(vehicle);
    const currentLabel = vehicleAssignedDriverLabel(vehicle) || "未指定，會顯示所屬車商";
    return `<details class="field full vehicle-driver-history-panel" open>
      <summary>
        <span>駕駛紀錄</span>
        <small>目前使用人：${escapeHtml(currentLabel)}</small>
      </summary>
      <div class="vehicle-driver-history-list" data-vehicle-driver-history-list>
        ${rows.length ? rows.map(vehicleDriverHistoryRow).join("") : vehicleDriverHistoryRow({}, 0)}
      </div>
      <div class="vehicle-driver-history-actions">
        <button class="ghost-btn" type="button" data-vehicle-driver-add>新增駕駛紀錄</button>
        <span class="muted-text">沒有填結束時間的紀錄會被視為目前使用人；若全部空白，車輛列表會顯示所屬車商。</span>
      </div>
    </details>`;
  }

  function vehicleForm(v) {
    return `
      <div class="form-section-title field full">車輛基本資料</div>
      ${input("plate_no", "車號", v.plate_no, "text", true)}
      ${input("brand", "車輛品牌", v.brand)}
      ${input("model", "車輛款式", v.model)}
      ${select("fuel_type", "油品", v.fuel_type || "", [["", "未設定"], ["92", "92"], ["95", "95"], ["98", "98"], ["柴油", "柴油"], ["電能", "電能"], ["電車", "電車"]])}
      ${select("status", "目前狀態", v.status || "正常", vehicleStatuses.map((s) => [s, s]))}
      ${select("lease_status", "租賃狀態", v.lease_status || "自有", vehicleLeaseStatuses.map((s) => [s, s]))}
      ${input("vehicle_region", "區域", v.vehicle_region)}
      ${select("dealer_partner_id", "所屬車商", v.dealer_partner_id || "", dealerPartnerOptions(v.dealer_partner_id || ""))}
      ${input("original_plate_owner", "原鐵牌所屬", v.original_plate_owner)}
      <div class="form-section-title field full">識別與狀態</div>
      ${vehicleDriverHistoryField(v)}
      <div class="form-section-title field full">保險資料</div>
      ${insuranceCompanyOptions(v.compulsory_insurance_company || v.insurance_company || "", "強制險保險公司", "compulsory_insurance_company")}
      ${insuranceCompanyOptions(v.voluntary_insurance_company || v.insurance_company || "", "任意險保險公司", "voluntary_insurance_company")}
      ${input("compulsory_insurance_expiry", "強制險到期日", formDate(v.compulsory_insurance_expiry), "date")}
      ${input("voluntary_insurance_expiry", "任意險到期日", formDate(v.voluntary_insurance_expiry), "date")}
      ${input("next_inspection_date", "下次定檢日", formDate(v.next_inspection_date), "date")}
      ${input("roadside_assistance_phone", "道路救援電話", insuranceCompanyPhone(v.voluntary_insurance_company || v.insurance_company) || v.roadside_assistance_phone, "tel")}
      <div class="form-section-title field full">車輛文件</div>
      ${vehicleRegistrationField(v)}
      ${vehicleServiceHistoryPanel(v)}
      ${text("notes", "備註", v.notes)}
    `;
  }


  function adminUserForm(item) {
    const permissions = item.permissions || Object.fromEntries(adminPermissionCatalog().filter(([key])=>!["vehicleLoanHistoryAll","driverOffboardingApprove"].includes(key)).map(([key])=>[key,true]));
    const departmentName = (state.data.staff_departments || []).find(row => row.id === item.department_id)?.name;
    const permissionSections = [...new Set(adminPermissionCatalog().map(([, , group]) => group).filter(group => group !== "員工首頁"))].map((department) => {
      const items = adminPermissionCatalog().filter(([, , group]) => group === department).map(([key,label]) => [key,label]);
      if (!items.length) return "";
      return `<div class="permission-section field full">
        <h4>${escapeHtml(department)}</h4>
        <div class="permission-form-grid">
          ${items.map(([key, label]) => checkbox(`permission_${key}`, label, adminPermissionEnabled(permissions, key, departmentName))).join("")}
        </div>
      </div>`;
    }).join("");
    return input("name", "姓名", item.name, "text", true)
      + input("login_code", item.id ? "更新登入代碼（不修改可留白）" : "登入代碼", "", "password", !item.id)
      + `<div class="field"><label>分機</label><small>自動使用登入代碼，修改登入代碼後會同步更新。</small></div>`
      + `<div class="field full staff-avatar-upload"><label>夥伴頭像</label><div class="staff-avatar-upload-row"><span data-staff-avatar-preview>${staffAvatar(item)}</span><div><input type="file" accept="image/png,image/jpeg,image/webp" data-staff-avatar-upload><small data-staff-avatar-status>上傳照片，首頁會以圓形頭像顯示</small><button type="button" class="staff-text-btn" data-staff-avatar-clear>移除照片</button></div></div><input type="hidden" name="avatar_url" value="${escapeHtml(item.avatar_url || "")}"><input type="hidden" name="avatar_name" value="${escapeHtml(item.avatar_name || "")}"></div>`
      + checkbox("active", "允許登入", item.active !== false)
      + select("department_id","部門",item.department_id||"",[["","未分部門"],...(state.data.staff_departments||[]).filter(row=>!row.deleted_at).map(row=>[row.id,row.name])])
      + select("job_title_id","職稱",item.job_title_id||"",[["","未設職稱"],...(state.data.staff_job_titles||[]).filter(row=>!row.deleted_at&&row.department_id===item.department_id).map(row=>[row.id,row.name])])
      + select("permission_mode","權限來源",item.permission_mode||"personal",[["personal","個人設定"],["department","沿用部門權限"]])
      + `<div class="field"><small>沿用部門後，使用該部門的功能權限；原個人設定會保留。</small></div><div data-staff-personal-permissions ${!Object.hasOwn(permissions,"vehicleLoanHistoryAll") ? "data-loan-history-default" : ""} class="field full" ${item.permission_mode==='department'?'hidden':''}><div class="form-section-title">功能權限</div>`
      + `<div class="permission-section field full"><h4>員工首頁</h4><small>所有內部員工皆可閱讀，以下權限控制發布與編輯。</small><div class="permission-form-grid">${checkbox("permission_internalAnnouncements", "內部公告發布", Boolean(permissions.internalAnnouncements))}${checkbox("permission_internalCalendar", "員工行事曆編輯", Boolean(permissions.internalCalendar))}</div></div>`
      + permissionSections + "</div>";
  }

  function vehiclePlatePicker(item, label = "選擇車輛") {
    return `<div class="field full vehicle-plate-picker"><label>${label}</label><div class="vehicle-picker-combo"><input type="search" data-vehicle-picker-search placeholder="輸入車牌快速篩選" autocomplete="off"><div class="vehicle-picker-suggestions" data-vehicle-picker-suggestions hidden></div></div><select name="vehicle_id" data-vehicle-plate-select required><option value="">請選擇車輛</option>${(state.data.vehicles || []).map((vehicle) => `<option value="${vehicle.id}" data-plate="${escapeHtml(vehicle.plate_no || "")}" ${item.vehicle_id === vehicle.id ? "selected" : ""}>${escapeHtml(vehicleName(vehicle.id))}</option>`).join("")}</select><input type="hidden" name="plate_no" value="${escapeHtml(item.plate_no || "")}"></div>`;
  }

  function repairShopNameOptions(value, name = "supplier", label = "供應商／保修廠") {
    const shops = repairShopNames();
    const options = [["", shops.length ? "請選擇保養廠" : "尚未建立保養廠"], ...shops.map(shop => [shop, shop])];
    if (value && !shops.includes(value)) options.push([value, value + "（舊資料）"]);
    return select(name, label, value || "", options);
  }

  function servicePartsEditor(item = {}) {
    const parts = parseServiceParts(item);
    const rows = parts.length ? parts : [{ part_no: "", name: "", quantity: "", unit_price: "", amount: "" }];
    return `<div class="field full service-parts-editor">
      <label>更換零組件</label>
      <input type="hidden" name="parts_json" value="${escapeHtml(JSON.stringify(parts))}" data-service-parts-json>
      <input type="hidden" name="parts_replaced" value="${escapeHtml(item.parts_replaced || "")}" data-service-parts-text>
      <div class="service-parts-head"><span>履歷類型</span><span>料號／套餐號</span><span>名稱／內容</span><span>數量</span><span>單價</span><span>金額</span><span></span></div>
      <div class="service-parts-rows" data-service-parts-rows>
        ${rows.map(servicePartRow).join("")}
      </div>
      <button class="soft-btn" type="button" data-service-part-add>新增零件</button>
    </div>`;
  }

  function servicePartRow(part = {}) {
    return `<div class="service-part-row" data-service-part-row>
      <select data-service-part-field="record_type" aria-label="零組件履歷類型"><option value="">類型</option>${["定期保養", "維修", "檢驗", "輪胎", "事故修復", "召回", "其他"].map((value) => `<option value="${value}" ${part.record_type === value ? "selected" : ""}>${value}</option>`).join("")}</select>
      <input data-service-part-field="part_no" value="${escapeHtml(part.part_no || "")}" placeholder="料號或套餐號" title="按 Enter 搜尋 BOM，找不到可快速新增">
      <input data-service-part-field="name" value="${escapeHtml(part.name || "")}" placeholder="零件名稱或套餐內容" title="按 Enter 搜尋 BOM，找不到可快速新增">
      <input data-service-part-field="quantity" type="number" min="0" step="1" value="${escapeHtml(part.quantity ?? "")}" placeholder="數量">
      <input data-service-part-field="unit_price" type="number" min="0" step="1" value="${escapeHtml(part.unit_price ?? "")}" placeholder="單價">
      <input data-service-part-field="amount" type="number" min="0" step="1" value="${escapeHtml(part.amount ?? "")}" placeholder="金額">
      <button class="danger-btn" type="button" data-service-part-remove>刪除</button>
    </div>`;
  }

  function parseServiceParts(item = {}) {
    if (Array.isArray(item.parts_json)) return item.parts_json.filter((part) => part && (part.part_no || part.name || part.quantity || part.amount));
    if (typeof item.parts_json === "string" && item.parts_json.trim()) {
      try {
        const parsed = JSON.parse(item.parts_json);
        if (Array.isArray(parsed)) return parsed.filter((part) => part && (part.part_no || part.name || part.quantity || part.amount));
      } catch {}
    }
    return [];
  }

  function collectServiceParts(scope) {
    const editor = scope?.querySelector?.(".service-parts-editor");
    if (!editor) return [];
    const supplier = String(scope?.querySelector?.('[name="vendor"]')?.value || "").trim();
    const parts = Array.from(editor.querySelectorAll("[data-service-part-row]")).map((row) => {
      const get = (name) => row.querySelector(`[data-service-part-field="${name}"]`)?.value || "";
      return {
        record_type: get("record_type").trim(),
        part_no: get("part_no").trim(),
        record_type: get("record_type").trim(),
        name: get("name").trim(),
        quantity: Number(get("quantity") || 0),
        unit_price: Number(get("unit_price") || 0),
        amount: Number(get("amount") || 0),
        supplier,
        price_snapshot_at: now()
      };
    }).filter((part) => part.part_no || part.name || part.quantity || part.amount);
    const jsonInput = editor.querySelector("[data-service-parts-json]");
    const textInput = editor.querySelector("[data-service-parts-text]");
    if (jsonInput) jsonInput.value = JSON.stringify(parts);
    if (textInput) textInput.value = servicePartsToText(parts);
    return parts;
  }

  function updateServicePartRow(row, form, options = {}) {
    if (!row) return;
    const field = (name) => row.querySelector(`[data-service-part-field="${name}"]`);
    const partNo = String(field("part_no")?.value || "").trim();
    const supplier = String(form?.querySelector('[name="vendor"]')?.value || "").trim();
    const match = options.applyBom ? findBomEntry(partNo, supplier) : null;
    if (match) {
      if (field("name")) field("name").value = match.name;
      if (field("quantity") && !Number(field("quantity").value || 0)) field("quantity").value = match.quantity || 1;
      if (field("unit_price")) field("unit_price").value = match.unit_price || 0;
    }
    const quantity = Number(field("quantity")?.value || 0);
    const unitPrice = Number(field("unit_price")?.value || 0);
    const amount = field("amount");
    if (amount && quantity && unitPrice) amount.value = String(quantity * unitPrice);
  }

  function searchBomParts(query, supplier) {
    const normalize=value=>normalizedText(String(value??'').normalize('NFKC'));
    const keyword=normalize(query);if(!keyword)return [];
    const normalizedSupplier=normalize(supplier);
    return (state.data.bom_parts||[]).filter(item=>item.active!==false)
      .filter(item=>normalize(item.part_no).includes(keyword)||normalize(item.name).includes(keyword))
      .sort((a,b)=>{
        const rank=item=>[normalizedSupplier&&normalize(item.supplier)!==normalizedSupplier?1:0,normalize(item.part_no)===keyword||normalize(item.name)===keyword?0:1];
        const x=rank(a),y=rank(b);return x[0]-y[0]||x[1]-y[1]||String(a.part_no||'').localeCompare(String(b.part_no||''),'zh-Hant');
      }).slice(0,30);
  }

  function applyBomPartToServiceRow(row, part) {
    const set = (name, value) => {
      const inputEl = row?.querySelector(`[data-service-part-field="${name}"]`);
      if (inputEl) inputEl.value = value ?? "";
    };
    set("part_no", part.part_no || "");
    set("name", part.name || "");
    if (!Number(row?.querySelector('[data-service-part-field="quantity"]')?.value || 0)) set("quantity", 1);
    set("unit_price", Number(part.unit_price || 0));
    set("amount",Number(row?.querySelector('[data-service-part-field="quantity"]')?.value||1)*Number(part.unit_price||0));
    updateServicePartRow(row, row?.closest("form"));
    collectServiceParts(row?.closest("form"));
  }

  async function showServicePartMatchDialog(row, form, query) {
    const supplier = String(form?.querySelector('[name="vendor"]')?.value || "").trim();
    const matches = searchBomParts(query, supplier);
    if (!matches.length) {
      window.HeycarServiceManagement.quickBom({row,form,api:apiRequest,supplierOptions:repairShopNameOptions(supplier),onPart:part=>{const index=state.data.bom_parts.findIndex(p=>p.id===part.id);if(index<0)state.data.bom_parts.push(part);else state.data.bom_parts[index]={...state.data.bom_parts[index],...part};applyBomPartToServiceRow(row,part);}});
      return;
    }
    const modal = document.createElement("div");
    modal.className = "modal-backdrop part-match-backdrop";
    modal.innerHTML = `<div class="modal part-match-modal">
      <div class="loan-detail-hero part-match-hero">
        <div>
          <small>BOM 零件搜尋</small>
          <h3>${escapeHtml(query)}</h3>
          <p>${supplier ? `優先顯示 ${escapeHtml(supplier)}，並列出其他供應商符合的零件` : "從全部供應商零件庫搜尋"}</p>
        </div>
        <button class="icon-close-btn" data-close-modal aria-label="關閉"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="part-match-list">
        ${matches.map((part, index) => `<button type="button" class="part-match-row" data-part-match="${index}">
          <span class="bom-code">${escapeHtml(part.part_no || "-")}</span>
          <strong>${escapeHtml(part.name || "-")}</strong>
          <small>${escapeHtml(part.supplier || "未指定供應商")}</small>
          <b>$${Number(part.unit_price || 0).toLocaleString()}</b>
        </button>`).join("")}
      </div><div class="modal-actions"><button class="ghost-btn" type="button" data-quick-bom-create>新增需要的品項</button></div>
    </div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", (event) => {
      if(event.target.closest('[data-quick-bom-create]')){modal.remove();window.HeycarServiceManagement.quickBom({row,form,api:apiRequest,supplierOptions:repairShopNameOptions(supplier),onPart:part=>{const i=state.data.bom_parts.findIndex(p=>p.id===part.id);if(i<0)state.data.bom_parts.push(part);else state.data.bom_parts[i]=part;applyBomPartToServiceRow(row,part);}});return;}
      const matchButton = event.target.closest("[data-part-match]");
      if (matchButton) {
        applyBomPartToServiceRow(row, matches[Number(matchButton.dataset.partMatch)]);
        modal.remove();
      }
      if (event.target === modal || event.target.closest("[data-close-modal]")) modal.remove();
    });
  }

  function findBomEntry(code, supplier) {
    const normalizedCode = normalizedText(code);
    if (!normalizedCode) return null;
    const normalizedSupplier = normalizedText(supplier);
    const supplierMatches = (item) => !normalizedSupplier || normalizedText(item.supplier) === normalizedSupplier;
    const part = (state.data.bom_parts || []).find((item) => supplierMatches(item) && normalizedText(item.part_no) === normalizedCode);
    if (part) return { name: part.name || "", quantity: 1, unit_price: Number(part.unit_price || 0) };
    const pkg = (state.data.bom_packages || []).find((item) => supplierMatches(item) && normalizedText(item.package_code) === normalizedCode);
    if (pkg) return { name: pkg.content || "", quantity: 1, unit_price: Number(pkg.price || 0) };
    return null;
  }

  function servicePartTypeClass(type = "") {
    const value = String(type || "");
    if (value.includes("保養")) return "service-type-maintenance";
    if (value.includes("維修") || value.includes("修復")) return "service-type-repair";
    if (value.includes("檢驗")) return "service-type-inspection";
    if (value.includes("輪胎")) return "service-type-tire";
    return "service-type-other";
  }

  function servicePartsToText(parts) {
    return (parts || []).map((part) => `${part.part_no || "-"} ${part.name || "-"} x${Number(part.quantity || 0)} 單價 $${Number(part.unit_price || 0).toLocaleString()} 金額 $${Number(part.amount || 0).toLocaleString()}`).join("\n");
  }

  function servicePartsSummary(item = {}) {
    const parts = parseServiceParts(item);
    if (!parts.length) return `<p>${escapeHtml(item.parts_replaced || "-")}</p>`;
    return `<div class="service-parts-summary">${parts.map((part) => `<span><b class="${servicePartTypeClass(part.record_type)}">${escapeHtml(part.record_type || "未分類")}</b><strong>${escapeHtml(part.part_no || "-")}</strong><em class="service-part-name">${escapeHtml(part.name || "-")}</em><small>x${Number(part.quantity || 0)} ｜ 單價 $${Number(part.unit_price || 0).toLocaleString()} ｜ 金額 $${Number(part.amount || 0).toLocaleString()}</small></span>`).join("")}</div>`;
  }

  function vehicleLoanForm(item) {
    return `<input type="hidden" name="status" value="${escapeHtml(item.status || "pending_approval")}">
      <input type="hidden" name="requested_by_name" value="${escapeHtml(item.requested_by_name || state.adminProfile?.name || "管理者")}">`
      + vehiclePlatePicker(item)
      + input("borrow_at", "借車時間", item.borrow_at ? taipeiDateTimeInput(item.borrow_at) : taipeiDateTimeInput(), "datetime-local", true)
      + input("return_at", "預計還車時間", item.return_at ? taipeiDateTimeInput(item.return_at) : "", "datetime-local", true)
      + select("purpose", "用途", item.purpose || "公務使用", [["個人借用", "個人借用"], ["公務使用", "公務使用"], ["車輛維修", "車輛維修"], ["外部單位", "外部單位"]])
      + text("notes", "備註", item.notes);
  }

  function vehicleReturnForm(item) {
    return `<div class="field full"><strong>${escapeHtml(item.plate_no || "")}</strong><small>請確認實際還車時間後送出。</small></div>`
      + input("actual_return_at", "實際還車時間", taipeiDateTimeInput(), "datetime-local", true);
  }

  function keyAccessCodeForm(item = {}) {
    return `<div class="field full">
        <label>四位數字密碼</label>
        <input name="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" value="${escapeHtml(item.code || "")}" placeholder="例如 2580" required>
        <small>啟用後，同仁借車與還車時會看到這組取鑰密碼。</small>
      </div>`
      + select("active", "狀態", item.active === false ? "false" : "true", [["true", "啟用"], ["false", "停用"]]);
  }

  function serviceRecordForm(item) {
    return vehiclePlatePicker(item)
      + `<div class="field full service-type-dropdown"><label>履歷類型（可複選）</label><div class="service-type-menu">${["定期保養", "維修", "檢驗", "輪胎", "事故修復", "召回", "其他"].map((value) => `<label><input type="checkbox" name="record_types" value="${value}" ${(String(item.record_type || "定期保養").split(/[+,、／/]/).includes(value)) ? "checked" : ""}> ${value}</label>`).join("")}</div></div>`
      + input("service_date", "作業日期", formDate(item.service_date) || today(), "date", true)
      + input("odometer", "當下里程（km）", item.odometer, "number")
      + repairShopOptions(item.vendor)
      + `<input type="hidden" name="service_schedule_id" value="${escapeHtml(item.service_schedule_id || "")}">`
      + text("complaint", "送修原因", item.complaint)
      + text("actual_work_performed", "實際維修", item.actual_work_performed || item.work_performed)
      + servicePartsEditor(item)
      + input("labor_cost", "工資", item.labor_cost, "number")
      + input("parts_cost", "零件費", item.parts_cost, "number")
      + input("other_cost", "其他費用", item.other_cost, "number")
      + `<div class="field full"><label>價格計算</label><div class="checkbox-grid"><label><input type="radio" name="tax_mode" value="含稅" ${(item.tax_mode || "含稅") === "含稅" ? "checked" : ""}> 含稅</label><label><input type="radio" name="tax_mode" value="未稅" ${item.tax_mode === "未稅" ? "checked" : ""}> 未稅</label></div><small data-service-tax-preview>稅金 $${Number(item.tax_amount || 0).toLocaleString()}｜含稅總額 $${Number(item.total_cost || 0).toLocaleString()}</small></div>`
      + input("downtime_hours", "停駛時數", item.downtime_hours, "number")
      + input("next_service_date", "下次建議日期", formDate(item.next_service_date), "date")
      + input("next_service_odometer", "下次建議里程", item.next_service_odometer, "number")
      + text("warranty_info", "保固資訊", item.warranty_info)
      + attachmentField(item, "工單／發票附件")
      + text("notes", "備註", item.notes);
  }

  function bomPartForm(item = {}) {
    return repairShopNameOptions(item.supplier)
      + input("part_no", "料號", item.part_no, "text", true)
      + input("name", "名稱", item.name, "text", true)
      + input("unit_price", "單價", item.unit_price, "number")
      + text("notes", "備註", item.notes);
  }

  function bomPackageForm(item = {}) {
    return repairShopNameOptions(item.supplier)
      + input("package_code", "套餐號", item.package_code, "text", true)
      + text("content", "套餐內容", item.content)
      + input("price", "價格", item.price, "number")
      + text("notes", "備註", item.notes);
  }

  function feedbackForm(item) {
    return select("category", "問題分類", item.category || "其他", [["系統操作", "系統操作"], ["車輛問題", "車輛問題"], ["派遣問題", "派遣問題"], ["費用問題", "費用問題"], ["其他", "其他"]])
      + input("title", "標題", item.title, "text", true)
      + text("content", "問題或建議內容", item.content);
  }

  function feedbackReplyForm(item) {
    return `<div class="field full feedback-source"><strong>${escapeHtml(item.driver_name)}：${escapeHtml(item.title)}</strong><p>${escapeHtml(item.content)}</p></div>`
      + text("admin_reply", "管理中心回覆", item.admin_reply)
      + select("status", "處理狀態", item.status || "已回覆", [["待回覆", "待回覆"], ["已回覆", "已回覆"], ["已結案", "已結案"]]);
  }

  function announcementForm(a) {
    return input("title", "標題", a.title, "text", true) + fleetOptions("target_fleet", "通知車商", a.target_fleet, true) + text("content", "公告內容", a.content) + attachmentField(a) + (!a.id ? linePushCheckbox() : "");
  }

  function maintenanceNotificationForm(n) {
    return driverOptions(n.driver_id) + vehicleOptions(n.vehicle_id) + input("service_date", "保養日期", formDate(n.service_date) || today(), "date", true) +
      input("service_time", "保養時間", n.service_time, "time") + repairShopOptions(n.vendor, "維修／保養廠商") +
      select("status", "狀態", n.status || "pending", [["pending", "待處理"], ["completed", "已完成"], ["returned", "已退回（舊紀錄）"],["cancelled","取消"]]) +
      (n.cancelled_reason?`<div class="field full">取消原因：${escapeHtml(n.cancelled_reason)}</div>`:"")+text("content", "保養維修內容", n.content) + (!n.id ? linePushCheckbox() : "");
  }

  function personalMessageForm(m) {
    return driverSearchSelect(m.driver_id, "指定駕駛") + input("title", "標題", m.title, "text", true) +
      select("status", "狀態", m.status || "pending", [["pending", "待處理"], ["completed", "已完成"], ["returned", "已退回"]]) +
      text("content", "訊息內容", m.content) + (!m.id ? linePushCheckbox() : "");
  }


  function paymentNoticeForm(p) {
    return window.HeycarPayments.form(p,{escapeHtml,select,input,text,attachmentField,linePushCheckbox,formDate});
  }

  function currentMaintenanceDriver(vehicle = {}) {
    const drivers = selectableDrivers();
    const active = vehicleActiveDriverRecords(vehicle);
    const match = record => {
      if (record.driver_id) return drivers.find(driver => driver.id === record.driver_id) || null;
      const named = drivers.filter(driver => driver.name === String(record.driver_name || "").trim());
      return named.length === 1 ? named[0] : null;
    };
    if (active.length) {
      const matched = active.map(match).filter(Boolean);
      return matched.find(driver => driver.id === vehicle.current_driver_id) || matched[0] || null;
    }
    if(vehicleHasDriverHistory(vehicle))return null;
    return drivers.find(driver=>driver.id===vehicle.current_driver_id)||vehicleDrivers(vehicle).find(driver=>!['已離職','離職'].includes(driver.driver_status))||null;
  }

  function syncMaintenanceDriverPicker(form, vehicle) {
    if (!form?.querySelector("[data-maintenance-driver-help]")) return;
    const driver = currentMaintenanceDriver(vehicle);
    const servicePicker=form.querySelector('.service-driver-picker');
    if(servicePicker){servicePicker.outerHTML=searchableDriverOptions(driver?.id||'');}
    form.querySelectorAll('input[name="driver_id"]').forEach(input => { input.checked = input.value === (driver?.id || ""); });
    const count = form.querySelector("[data-driver-picker-count]");
    if (count) count.textContent = driver ? "已選擇 1 位" : "尚未選擇";
    const search = form.querySelector("[data-driver-picker-search]");
    if (search) { search.value = ""; search.dispatchEvent(new Event("input", { bubbles: true })); }
    form.querySelector("[data-maintenance-driver-help]").textContent = driver
      ? `已帶入目前駕駛：${driver.name}。需要改派時，可直接選擇其他司機。`
      : "此車尚無可對應的目前駕駛，請選擇本次通知司機。";
  }

  function appointmentTimeField(item) {
    const format = minutes => String(Math.floor(minutes / 60) % 24).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
    const options = [["", "未指定"]];
    for (let minutes = 0; minutes < 1440; minutes += 30) {
      options.push([format(minutes), format(minutes) + "–" + format(minutes + 30)]);
    }
    const original = item.event_time || "";
    const scheduled = fleetServiceTypes.has(item.event_type);
    const start = /:00(?:\.0+)?$/.test(original) && original.length > 5 ? original.slice(0, 5) : original;
    if (start && item.id && !options.some(([value]) => value === start)) {
      options.push([start, start.slice(0, 5) + "（原預約）"]);
    }
    return `<div class="field">
      <label for="calendarEventTime">時間</label>
      <input ${scheduled ? "hidden disabled" : 'id="calendarEventTime"'} data-calendar-clock name="event_time" type="time" step="any" value="${escapeHtml(original)}">
      <select ${scheduled ? 'id="calendarEventTime"' : "hidden disabled"} data-calendar-slot name="event_time">
        ${options.map(([value, label]) => `<option value="${escapeHtml(value)}" ${value === start ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}
      </select>
    </div>`;
  }

  function calendarEventForm(item) {
    const vehicle = state.data.vehicles.find(row => row.id === item.vehicle_id);
    const driverId = item.id ? item.driver_id : item.driver_id || currentMaintenanceDriver(vehicle)?.id || "";
    const driver = state.data.drivers.find(row => row.id === driverId);
    return input("event_date", "日期", formDate(item.event_date) || today(), "date", true) +
      appointmentTimeField(item) +
      select("event_type", "類型", item.event_type || "other", [["maintenance", "保養"], ["repair", "維修"], ["tires", "調胎"], ...((item.id&&["maintenance","repair","tires"].includes(item.event_type))?[]:[["other", "其他"]])]) +
      fleetOptions("fleet_name", "通知車商", item.fleet_name) +
      vehiclePlatePicker(item, "車牌") +
      searchableDriverOptions(driverId) +
      `<small class="field full" data-maintenance-driver-help>${driver ? escapeHtml(`${item.id ? "本次通知司機" : "已帶入目前駕駛"}：${driver.name}。需要改派時，可直接選擇其他司機。`) : "此車尚無可對應的目前駕駛，請選擇本次通知司機。"}</small>` +
      repairShopOptions(item.vendor, "維修／保養廠商") +
      text("content", "內容", item.content);
  }

  function marqueeMessageForm(item) {
    return text("message", "紅色跑馬燈號內容", item.message) + checkbox("active", "啟用跑馬燈號", item.active !== false);
  }

  function loginSloganForm(item) {
    return text("message", "\u767b\u5165\u9801\u6a19\u8a9e", item.message)
      + input("sort_order", "\u6392\u5e8f", item.sort_order || 0, "number")
      + checkbox("active", "\u555f\u7528\u6a19\u8a9e", item.active !== false);
  }

  function emergencyEventForm(item) {
    return input("title", "事件標題", item.title, "text", true)
      + input("category", "分類", item.category || "緊急處理")
      + text("summary", "簡短說明", item.summary)
      + text("content", "完整處理流程", item.content)
      + checkbox("active", "啟用此事件", item.active !== false);
  }

  function frontendPermissionFields(item = {}) {
    const permissions = item.frontend_permissions && typeof item.frontend_permissions === "object" ? item.frontend_permissions : {};
    return `<div class="field full fleet-picker">
      <label>司機前台可見功能</label>
      <div class="fleet-picker-list">
        ${driverFrontendFeatures.map(([key, label]) => `<label class="check-field"><input type="checkbox" name="frontend_${key}" value="true" ${(key === "driverReporting" ? reportingEnabledForDealer(item) : permissions[key] !== false) ? "checked" : ""}>${escapeHtml(label)}</label>`).join("")}
      </div>
    </div>`;
  }

  function insurancePartnerForm(item) {
    return input("name", "單位名稱", item.name, "text", true)
      + select("partner_type", "單位類型", item.partner_type || "dealer", [["dealer", "車商"], ["broker", "保經"], ["repair_shop", "保養廠"], ["insurance_company", "保險公司"]])
      + input("contact_name", "聯絡人", item.contact_name)
      + input("phone", "電話", item.phone, "tel")
      + input("address", "地址（保養廠導航使用）", item.address)
      + input("email", "電子信箱", item.email, "email")
      + partnerLogoField(item)
      + input("login_code", item.id ? "登入代碼（留空則不變更）" : "登入代碼", "", "password", !item.id)
      + checkbox("active", "允許此單位登入", item.active !== false)
      + frontendPermissionFields(item)
      + text("notes", "備註", item.notes);
  }

  function partnerLogoField(item = {}) {
    return `<div class="field full attachment-field partner-logo-field">
      <label>廠商 Logo</label>
      <input type="hidden" name="logo_url" value="${escapeHtml(item.logo_url || "")}" data-attachment-url>
      <input type="hidden" name="logo_name" value="${escapeHtml(item.logo_name || "")}" data-attachment-name>
      <div class="attachment-upload-row">
        ${item.logo_url ? `<img class="partner-logo-preview" src="${escapeHtml(item.logo_url)}" alt="partner logo" onerror="this.remove()">` : ""}
        <input type="file" accept="image/*" data-attachment-upload data-partner-logo-upload data-document-label="廠商 Logo">
        <span data-attachment-status>${item.logo_url ? `已上傳：${escapeHtml(item.logo_name || "Logo")}` : "尚未上傳 Logo"}</span>
      </div>
    </div>`;
  }

  function insuranceVehiclesForForm() {
    const vehicles = state.data.vehicles || [];
    if (state.partner?.partner_type === "dealer") return vehicles.filter((vehicle) => vehicle.dealer_partner_id === state.partner.id);
    return vehicles;
  }

  function insuranceVehiclePicker(item = {}) {
    const vehicles = insuranceVehiclesForForm();
    return `<div class="field full insurance-vehicle-picker"><label>車輛</label><div class="vehicle-picker-combo"><input type="search" data-insurance-vehicle-search placeholder="輸入車牌快速篩選" autocomplete="off"><div class="vehicle-picker-suggestions" data-vehicle-picker-suggestions hidden></div></div><select name="vehicle_id" data-insurance-vehicle required><option value="">請選擇車輛</option>${vehicles.map((vehicle) => `<option value="${vehicle.id}" data-plate="${escapeHtml(vehicle.plate_no || "")}" data-dealer="${escapeHtml(vehicle.dealer_partner_id || "")}" ${item.vehicle_id === vehicle.id ? "selected" : ""}>${escapeHtml(vehicleName(vehicle.id))}</option>`).join("")}</select></div>
      <input type="hidden" name="plate_no" value="${escapeHtml(item.plate_no || "")}">`;
  }

  function insuranceDealerField(item = {}) {
    if (state.partner?.partner_type === "dealer") return `<input type="hidden" name="dealer_partner_id" value="${escapeHtml(state.partner.id)}">`;
    const options = dealerPartnerOptions(item.dealer_partner_id || "", "自動帶入")
      .filter(([id, name]) => id === item.dealer_partner_id || name.trim() !== "鐘仁");
    return select("dealer_partner_id", "所屬車商", item.dealer_partner_id || "", options);
  }

  function insuranceRequestNotes(item) {
    if (state.partner?.partner_type === "dealer") return text("dealer_notes", "車商備註", item.dealer_notes);
    return text("vehicle_dept_notes", "車輛部備註", item.vehicle_dept_notes || item.insurance_notes)
      + (item.dealer_notes ? `<p class="field full insurance-note">車商備註：${escapeHtml(item.dealer_notes)}</p>` : "");
  }

  function insuranceRequestForm(item) {
    return `<input type="hidden" name="request_type" value="quote"><input type="hidden" name="status" value="${escapeHtml(item.status || "broker_quoting")}"><input type="hidden" name="created_by_partner_type" value="${escapeHtml(item.created_by_partner_type || state.partner?.partner_type || "admin")}">`
      + insuranceVehiclePicker(item)
      + insuranceDealerField(item)
      + select("insurance_type", "\u4fdd\u96aa\u7a2e\u985e", item.insurance_type || "\u5f37\u5236\u96aa+\u4efb\u610f\u96aa", [["\u5f37\u5236\u96aa", "\u5f37\u5236\u96aa"], ["\u4efb\u610f\u96aa", "\u4efb\u610f\u96aa"], ["\u5f37\u5236\u96aa+\u4efb\u610f\u96aa", "\u5f37\u5236\u96aa+\u4efb\u610f\u96aa"], ["\u65c5\u5ba2\u96aa", "\u65c5\u5ba2\u96aa"], ["\u5176\u4ed6", "\u5176\u4ed6"]])
      + input("passenger_limit", "\u65c5\u5ba2\u96aa\u984d\u5ea6(\u842c)", item.passenger_limit, "number")
      + select("coverage_spec", "\u898f\u683c", item.coverage_spec || "", [["", "\u9810\u7559\u7a7a\u767d"], ["\u4e59\u5f0f", "\u4e59\u5f0f"], ["\u4e19\u5f0f", "\u4e19\u5f0f"]])
      + input("vehicle_body_limit", "\u8eca\u9ad4\u96aa\u984d\u5ea6(\u842c)", item.vehicle_body_limit, "number")
      + input("deductible", "\u81ea\u4ed8\u984d(\u842c)", item.deductible, "number")
      + input("requested_driver", "\u99d5\u99db(\u9078\u586b)", item.requested_driver)
      + select("lienholder", "\u62b5\u62bc\u6b0a\u4eba", item.lienholder || "", [["", "\u7121"], ["\u5bcc\u90a6", "\u5bcc\u90a6"], ["\u4e2d\u4fe1", "\u4e2d\u4fe1"], ["\u6c38\u8c50", "\u6c38\u8c50"], ["\u83ef\u5357", "\u83ef\u5357"]])
      + insuranceCompanyAdminField(item.assigned_insurance_company || "", "\u6307\u5b9a\u4fdd\u96aa\u516c\u53f8", "assigned_insurance_company")
      + multiAttachmentField(item, "quote_request_files", "報價需求附件")
      + insuranceRequestNotes(item);
  }

  function insuranceAmendmentRequestForm(item) {
    return `<input type="hidden" name="request_type" value="amendment"><input type="hidden" name="insurance_type" value="\u6279\u6539"><input type="hidden" name="status" value="${escapeHtml(item.status || "amendment_requested")}">
      <input type="hidden" name="created_by_partner_type" value="${escapeHtml(item.created_by_partner_type || state.partner?.partner_type || "admin")}">
      ${insuranceVehiclePicker(item)}
      ${insuranceDealerField(item)}
      ${select("driver_change_action", "\u6279\u6539\u9805\u76ee", item.driver_change_action || "\u65b0\u589e\u99d5\u99db\u4eba", [["\u65b0\u589e\u99d5\u99db\u4eba", "\u65b0\u589e\u99d5\u99db\u4eba"], ["\u79fb\u9664\u99d5\u99db\u4eba", "\u79fb\u9664\u99d5\u99db\u4eba"]])}
      ${input("driver_change_names", "\u99d5\u99db\u59d3\u540d", item.driver_change_names, "text", true)}
      ${multiAttachmentField(item, "license_files", "\u99d5\u7167\u6b63\u53cd\u9762")}
      ${insuranceRequestNotes(item)}`;
  }

  function insuranceAdditionRequestForm(item) {
    return `<input type="hidden" name="request_type" value="addition"><input type="hidden" name="insurance_type" value="批加申請"><input type="hidden" name="status" value="${escapeHtml(item.status || "addition_quoting")}">
      <input type="hidden" name="created_by_partner_type" value="${escapeHtml(item.created_by_partner_type || state.partner?.partner_type || "admin")}">
      ${insuranceVehiclePicker(item)}
      ${insuranceDealerField(item)}
      ${input("vehicle_body_limit", "增加車體險額度(萬)", item.vehicle_body_limit, "number")}
      ${select("coverage_spec", "批加規格", item.coverage_spec || "", [["", "預留空白"], ["乙式", "乙式"], ["丙式", "丙式"]])}
      ${input("deductible", "自付額(萬)", item.deductible, "number")}
      ${insuranceCompanyAdminField(item.assigned_insurance_company || "", "指定保險公司", "assigned_insurance_company")}
      ${insuranceRequestNotes(item)}`;
  }

  function insuranceDocumentRequestForm(item) {
    return `<input type="hidden" name="request_type" value="document"><input type="hidden" name="insurance_type" value="\u6587\u4ef6\u8acb\u6c42"><input type="hidden" name="status" value="${escapeHtml(item.status || "document_requested")}">
      <input type="hidden" name="created_by_partner_type" value="${escapeHtml(item.created_by_partner_type || "admin")}">
      ${insuranceVehiclePicker(item)}
      ${insuranceDealerField(item)}
      ${select("document_request_type", "\u8acb\u6c42\u6587\u4ef6", item.document_request_type || "\u4fdd\u55ae", [["\u4fdd\u55ae", "\u4fdd\u55ae"], ["\u6536\u64da", "\u6536\u64da"], ["\u4fdd\u55ae+\u6536\u64da", "\u4fdd\u55ae+\u6536\u64da"]])}
      ${text("vehicle_dept_notes", "\u8eca\u8f1b\u90e8\u5099\u8a3b", item.vehicle_dept_notes || item.insurance_notes)}`;
  }

  function insuranceAmendmentForm(item) {
    return insuranceRequestSummary(item) + multiAttachmentField(item, "amendment_files", "\u6279\u6539\u7533\u8acb\u66f8") + text("broker_reply", "\u4fdd\u7d93\u56de\u8986", item.broker_reply) + `<input type="hidden" name="status" value="amendment_stamping">`;
  }

  function insuranceAmendmentStampForm(item) {
    return insuranceRequestSummary(item) + insuranceDocumentField(item, "amendment_stamped", "\u6279\u6539\u7528\u5370\u5b8c\u6210", true) + `<input type="hidden" name="status" value="amendment_stamped">`;
  }

  function insuranceQuoteForm(item) {
    return insuranceRequestSummary(item) + insurancePremiumField(item) + text("broker_reply", "保經回覆／補件備註", item.broker_reply) + multiAttachmentField(item, "quote_files", "報價單") + insuranceDocumentField(item, "application", "要保書", false) + select("status", "處理結果", item.status === "broker_returned" ? "broker_returned" : "vehicle_dept_review", [["vehicle_dept_review", "送車輛部確認"], ["broker_returned", "退回補件"]]);
  }

  function insuranceAdditionQuoteForm(item) {
    return insuranceRequestSummary(item) + insurancePremiumField(item) + text("broker_reply", "保經回覆", item.broker_reply) + multiAttachmentField(item, "quote_files", "批加報價單") + insuranceDocumentField(item, "application", "批加要保書", true) + `<input type="hidden" name="status" value="addition_review">`;
  }


  function insurancePremiumField(item) {
    return `<div class="field"><label>保費（新台幣）<input name="quote_amount" type="number" min="0.01" step="0.01" value="${escapeHtml(item.quote_amount ?? "")}" inputmode="decimal"></label></div>`;
  }

  function insurancePolicyPeriod(item) {
    return input("issued_insurance_company", "出單保險公司", item.issued_insurance_company || item.assigned_insurance_company, "text", true)
      + input("policy_start_on", "保險起日", item.policy_start_on, "date", true)
      + input("policy_end_on", "保險迄日", item.policy_end_on, "date", true);
  }

  function insuranceFormValidation(type, item, record, form) {
    if (form.querySelector('[data-attachment-status="uploading"], [data-attachment-upload]:disabled, [data-multi-attachment-upload]:disabled')) return "請等待附件上傳完成。";
    if (type === "insuranceAmendmentRequest" && record.driver_change_action === "新增駕駛人" && !(Array.isArray(record.license_files) && record.license_files.some(file => file.url))) return "新增駕駛人時請先上傳駕照。";
    if (["insuranceQuote", "insuranceAdditionQuote"].includes(type)) {
      if (record.status === "broker_returned") return record.broker_reply?.trim() ? "" : "請填寫退回補件原因。";
      if (!insurancePremium(record.quote_amount)) return "請填寫有效的保費金額。";
      if (!record.application_url) return "請先上傳要保書。";
    }
    if (["insuranceFinalDocs", "insuranceReceipt", "insuranceAdditionPolicy"].includes(type)) {
      if (!(record.policy_url || item?.policy_url) || !record.receipt_url) return "請先上傳保單及收據。";
      if (type !== "insuranceAdditionPolicy" && (!record.policy_start_on || !record.policy_end_on || record.policy_start_on >= record.policy_end_on)) return "保險迄日須晚於起日。";
    }
    return "";
  }

  function applyInsuranceExpiry(item) {
    const vehicle = state.data.vehicles.find(row => row.id === item.vehicle_id);
    if (!vehicle || vehicle.dealer_partner_id !== item.dealer_partner_id || !item.policy_end_on) return;
    for (const [name, prefix] of [["強制險", "compulsory"], ["任意險", "voluntary"]]) {
      if (String(item.insurance_type).includes(name) && (vehicle[prefix + "_insurance_expiry"] || "") <= item.policy_end_on) {
        vehicle[prefix + "_insurance_expiry"] = item.policy_end_on;
        vehicle[prefix + "_insurance_company"] = item.issued_insurance_company;
      }
    }
  }

  function insuranceRequestSummary(item) {
    const title = insuranceRequestTypeLabel(item);
    const details = [
      item.coverage_spec,
      item.passenger_limit ? `旅客險 ${item.passenger_limit} 萬` : "",
      item.vehicle_body_limit ? `車體險 ${item.vehicle_body_limit} 萬` : "",
      item.deductible ? `自付額 ${item.deductible} 萬` : "",
      item.assigned_insurance_company ? `保險公司 ${item.assigned_insurance_company}` : ""
    ].filter(Boolean).join("｜");
    return `<input type="hidden" name="plate_no" value="${escapeHtml(item.plate_no || "")}"><div class="field full insurance-request-summary"><strong>${escapeHtml(item.plate_no || "未選車牌")}｜${escapeHtml(title)}</strong>${details ? `<span>${escapeHtml(details)}</span>` : ""}${(item.vehicle_dept_notes || item.insurance_notes) ? `<p>${escapeHtml(item.vehicle_dept_notes || item.insurance_notes)}</p>` : ""}</div>`;
  }

  function insuranceStatusOverrideForm(item) {
    return insuranceRequestSummary(item)
      + select("status", "直接調整流程狀態", item.status || "broker_quoting",
        insuranceStatuses.filter(([status]) => status === item.status || !legacyInsuranceStatuses.includes(status)))
      + text("vehicle_dept_notes", "車輛部備註", item.vehicle_dept_notes || item.insurance_notes);
  }


  function insuranceStampForm(item) { return insuranceRequestSummary(item) + insuranceDocumentField(item, "stamped_application", "\u8981\u4fdd\u66f8(\u5df2\u7528\u5370)", true) + `<input type="hidden" name="status" value="awaiting_policy">`; }
  function insuranceApplicationForm(item) { return insuranceRequestSummary(item) + insuranceDocumentField(item, "application", "\u8981\u4fdd\u66f8", true) + text("broker_reply", "\u4fdd\u7d93\u56de\u8986", item.broker_reply) + `<input type="hidden" name="status" value="stamping">`; }
  function insuranceAdditionStampForm(item) { return insuranceRequestSummary(item) + insuranceDocumentField(item, "stamped_application", "批加要保書(已用印)", true) + `<input type="hidden" name="status" value="addition_policy_pending">`; }
  function insurancePolicyForm(item) { return insuranceRequestSummary(item) + insuranceDocumentField(item, "policy", "\u4fdd\u55ae", true) + text("broker_reply", "\u4fdd\u7d93\u56de\u8986", item.broker_reply) + `<input type="hidden" name="status" value="payment_pending">`; }
  function insuranceFinalDocsForm(item) { return insuranceRequestSummary(item) + insuranceDocumentField(item, "policy", "保單", true) + insuranceDocumentField(item, "receipt", "收據", true) + insurancePolicyPeriod(item) + text("broker_reply", "保經回覆", item.broker_reply) + `<input type="hidden" name="status" value="completed">`; }
  function insuranceAdditionPolicyForm(item) { return insuranceRequestSummary(item) + insuranceDocumentField(item, "policy", "批加保單", true) + insuranceDocumentField(item, "receipt", "收據", true) + text("broker_reply", "保經回覆", item.broker_reply) + `<input type="hidden" name="status" value="addition_completed">`; }
  function insurancePaymentForm(item) { return insuranceRequestSummary(item) + insuranceDocumentField(item, "payment_slip", "\u5237\u5361\u55ae", false) + `<input type="hidden" name="status" value="receipt_pending">`; }
  function insuranceReceiptForm(item) { return insuranceRequestSummary(item) + insuranceDocumentField(item, "policy", "\u4fdd\u55ae", true) + insuranceDocumentField(item, "receipt", "\u6536\u64da", true) + insurancePolicyPeriod(item) + text("broker_reply", "\u4fdd\u7d93\u56de\u8986", item.broker_reply) + `<input type="hidden" name="status" value="completed">`; }
  function insuranceDocumentReplyForm(item) {
    const needPolicy = String(item.document_request_type || "").includes("\u4fdd\u55ae");
    const needReceipt = String(item.document_request_type || "").includes("\u6536\u64da");
    return insuranceRequestSummary(item) + (needPolicy ? insuranceDocumentField(item, "document_policy", "\u88dc\u767c\u4fdd\u55ae", true) : "") + (needReceipt ? insuranceDocumentField(item, "document_receipt", "\u88dc\u767c\u6536\u64da", true) : "") + text("broker_reply", "\u4fdd\u7d93\u56de\u8986", item.broker_reply) + `<input type="hidden" name="status" value="document_received">`;
  }

  function normalizePlateKey(value) {
    return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function findVehicleByPlate(value) {
    const key = normalizePlateKey(value);
    if (!key) return null;
    return (state.data.vehicles || []).find((vehicle) => normalizePlateKey(vehicle.plate_no) === key) || null;
  }

  function findDriverForMaintenanceImport(vehicle, row = {}) {
    const activeDriver = vehicleDrivers(vehicle).find(driver=>!['已離職','離職'].includes(driver.driver_status));
    if (activeDriver) return activeDriver;
    const rowDriver = String(row.driver_name || "").trim();
    if (rowDriver) {
      return selectableDrivers().find((driver) => driver.name === rowDriver || String(driver.name || "").includes(rowDriver) || rowDriver.includes(driver.name)) || null;
    }
    if (vehicle?.current_driver_id) return selectableDrivers().find((driver) => driver.id === vehicle.current_driver_id) || null;
    return null;
  }

  function normalizeMaintenanceVendorKey(value) {
    return String(value || "")
      .normalize("NFKC")
      .replace(/\s+/g, "")
      .replace(/[　、，,。．.（）()【】\[\]{}「」『』"'`~\-_/\\|]/g, "")
      .toLowerCase();
  }

  function repairShopPartners() {
    return (state.data.insurance_partners || [])
      .filter((item) => item.partner_type === "repair_shop" && item.active !== false && item.name);
  }

  function matchRepairShopName(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const key = normalizeMaintenanceVendorKey(raw);
    if (!key) return raw;
    const shops = repairShopPartners();
    const exact = shops.find((shop) => normalizeMaintenanceVendorKey(shop.name) === key);
    if (exact) return exact.name;
    const contains = shops
      .map((shop) => ({ shop, shopKey: normalizeMaintenanceVendorKey(shop.name) }))
      .filter((item) => item.shopKey && (item.shopKey.includes(key) || key.includes(item.shopKey)))
      .sort((a, b) => b.shopKey.length - a.shopKey.length)[0];
    if (contains) return contains.shop.name;
    const prefix = shops
      .map((shop) => ({ shop, shopKey: normalizeMaintenanceVendorKey(shop.name) }))
      .filter((item) => item.shopKey && (item.shopKey.startsWith(key.slice(0, 2)) || key.startsWith(item.shopKey.slice(0, 2))))
      .sort((a, b) => b.shopKey.length - a.shopKey.length)[0];
    return prefix?.shop?.name || raw;
  }

  function maintenanceImportHeaderKey(value) {
    const text = String(value || "").replace(/\s+/g, "").trim();
    const aliases = {
      plate_no: ["車牌", "車號", "牌照", "車牌號碼"],
      driver_name: ["司機", "駕駛", "使用人", "指定駕駛"],
      service_type: ["服務類型", "類型", "分類", "項目"],
      service_level: ["保養等級", "保養級別", "等級", "維修項目"],
      event_date: ["日期", "保養日期", "維修日期", "排程日期", "預約日期"],
      vendor: ["保養廠", "維修廠", "保修廠", "廠商"],
      mileage_text: ["k數", "公里數", "里程", "目前里程", "保養里程", "萬數"],
      status_text: ["狀態", "安排狀態", "備註"]
    };
    for (const [key, names] of Object.entries(aliases)) {
      if (names.some((name) => text === name || text.includes(name))) return key;
    }
    return text || "";
  }

  function parseTaiwanLikeDate(value) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) return localDateValue(value);
    const raw = String(value || "").trim();
    if (!raw) return "";
    const match = raw.match(/(\d{2,4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (!match) return "";
    let year = Number(match[1]);
    if (year > 0 && year < 1911) year += 1911;
    const month = String(Number(match[2])).padStart(2, "0");
    const day = String(Number(match[3])).padStart(2, "0");
    if (!year || month === "00" || day === "00") return "";
    return `${year}-${month}-${day}`;
  }

  function calendarEventImportSignature(item = {}) {
    return [
      formDate(item.event_date),
      normalizePlateKey(item.plate_no),
      item.event_type || "maintenance",
      normalizedText(item.vendor),
      normalizedText(item.content)
    ].join("|");
  }

  function parseMaintenanceWorkbook(arrayBuffer) {
    if (!window.XLSX) throw new Error("Excel 解析套件尚未載入，請重新整理後再試一次。");
    const workbook = window.XLSX.read(arrayBuffer, { type: "array", cellDates: true });
    const parsed = [];
    for (const sheetName of workbook.SheetNames || []) {
      const sheet = workbook.Sheets[sheetName];
      const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: "" });
      const headerIndex = rows.findIndex((row) => {
        const keys = row.map(maintenanceImportHeaderKey);
        return keys.includes("plate_no") && keys.includes("event_date");
      });
      if (headerIndex < 0) continue;
      const headers = rows[headerIndex].map(maintenanceImportHeaderKey);
      rows.slice(headerIndex + 1).forEach((row, index) => {
        const item = { sheet_name: sheetName, row_number: headerIndex + index + 2 };
        headers.forEach((key, columnIndex) => {
          if (key) item[key] = row[columnIndex];
        });
        item.plate_no = String(item.plate_no || "").trim();
        item.event_date = parseTaiwanLikeDate(item.event_date);
        item.service_type = String(item.service_type || "保養").trim();
        item.service_level = String(item.service_level || "").trim();
        item.vendor = String(item.vendor || "").trim();
        item.mileage_text = String(item.mileage_text || "").trim();
        item.status_text = String(item.status_text || "").trim();
        item.driver_name = String(item.driver_name || "").trim();
        if (item.plate_no && item.event_date) parsed.push(item);
      });
    }
    return parsed;
  }

  function maintenanceImportEventType(row) {
    const textValue = `${row.service_type || ""} ${row.service_level || ""}`;
    if (/調胎|輪胎/.test(textValue)) return "tires";
    if (/維修|修繕|故障/.test(textValue)) return "repair";
    return "maintenance";
  }

  function maintenanceImportContent(row, vehicle) {
    return [
      `來源：Excel 保養排程`,
      row.service_level ? `保養等級：${row.service_level}` : "",
      row.mileage_text ? `k數／里程：${row.mileage_text}` : "",
      row.status_text ? `排程狀態：${row.status_text}` : "",
      vehicle?.model ? `車款：${vehicle.model}` : ""
    ].filter(Boolean).join("\n");
  }

  async function importMaintenanceScheduleFile(file) {
    if (!file) return;
    await ensureOptionalLibrary("excel");
    const result = {
      total: 0,
      created: 0,
      skipped: 0,
      unknownPlates: [],
      missingDrivers: [],
      invalidRows: [],
      vendorMappings: []
    };
    await withAppLoading("正在匯入保養排程", async () => {
      const rows = parseMaintenanceWorkbook(await file.arrayBuffer());
      result.total = rows.length;
      if (!rows.length) throw new Error("Excel 中找不到可匯入的保養排程，請確認表頭包含車牌與日期。");
      const existingSignatures = new Set((state.data.calendar_events || []).map(calendarEventImportSignature));
      for (const row of rows) {
        const vehicle = findVehicleByPlate(row.plate_no);
        if (!vehicle) {
          result.unknownPlates.push(row.plate_no);
          continue;
        }
        const driver = findDriverForMaintenanceImport(vehicle, row);
        if (!driver) result.missingDrivers.push(vehicle.plate_no);
        const eventType = maintenanceImportEventType(row);
        const content = maintenanceImportContent(row, vehicle);
        const matchedVendor = matchRepairShopName(row.vendor);
        if (row.vendor && matchedVendor && matchedVendor !== row.vendor) result.vendorMappings.push(`${row.vendor}→${matchedVendor}`);
        const record = {
          event_date: row.event_date,
          event_time: null,
          event_type: eventType,
          fleet_name: partnerName(vehicle.dealer_partner_id) || vehicle.fleet_name || "全部車商",
          plate_no: vehicle.plate_no,
          vehicle_id: vehicle.id,
          driver_id: driver?.id || null,
          vendor: matchedVendor || "",
          content
        };
        const signature = calendarEventImportSignature(record);
        if (existingSignatures.has(signature)) {
          result.skipped += 1;
          continue;
        }
        const saved = await insert("calendar_events", normalizeRecord("calendar_events", record));
        existingSignatures.add(signature);
        if (saved.event_date >= today()) await syncCalendarNotification(saved);
        result.created += 1;
      }
      await loadAll();
    });
    const lines = [
      `解析 ${result.total} 筆，新增 ${result.created} 筆，略過重複 ${result.skipped} 筆。`,
      result.unknownPlates.length ? `找不到車輛：${[...new Set(result.unknownPlates)].join("、")}` : "",
      result.missingDrivers.length ? `未對應到目前駕駛：${[...new Set(result.missingDrivers)].join("、")}（仍已建立日曆行程）` : "",
      result.vendorMappings.length ? `保養廠已自動對應：${[...new Set(result.vendorMappings)].slice(0, 8).join("、")}${new Set(result.vendorMappings).size > 8 ? "..." : ""}` : ""
    ].filter(Boolean);
    await showAlert(lines.join("\n"), "保養排程匯入完成");
    render();
  }

  async function syncCalendarNotification(item) {
    if (!["maintenance", "repair", "tires"].includes(item.event_type)) return;
    const result = await apiRequest("sync_service_schedule", { id: item.id });
    if (result.event) Object.assign(item, result.event);
    if (result.notification) {
      const rows = state.data.maintenance_notifications ||= [];
      const index = rows.findIndex(row => row.id === result.notification.id);
      if (index < 0) rows.push(result.notification); else rows[index] = result.notification;
    }
  }

  async function handleLogin(value) {
    state.error = "";
    state.loginLoading = true;
    const loginValue = String(value || "").trim();
    renderLogin();
    try {
      clearSession();
      state.apiSession = "";
      if (hasApi) {
        const driverAttempt = ["driver", "login_driver", { phone: loginValue }];
        const adminAttempt = ["admin", "login_admin", { code: loginValue }];
        const partnerAttempt = ["partner", "login_partner", { code: loginValue }];
        const attempts = loginValue === "0000" ? [adminAttempt] : /^09[0-9]{8}$/.test(loginValue)
          ? [driverAttempt, adminAttempt, partnerAttempt]
          : [adminAttempt, partnerAttempt, driverAttempt];
        let result = null;
        let loginType = "";
        let lastError = null;
        for (const [type, action, payload] of attempts) {
          try {
            result = await apiRequest(action, payload);
            loginType = type;
            break;
          } catch (attemptError) {
            lastError = attemptError;
          }
        }
        if (!result) throw new Error("LOGIN_FAILED");
        state.apiSession = result.token;
        state.mode = loginType;
        state.admin = loginType === "admin";
        state.adminProfile = result.admin_profile || null;
        state.user = result.user || null;
        state.partner = result.partner || null;
        if (loginType === "driver") await bindLineProfileIfAvailable();
        saveSession(loginType, state.partner || state.user, result.token, state.adminProfile);
        await loadAll({ homeOnly: !initialAdminView });
        state.view = "home";
        if (state.admin) state.adminView = initialAdminView || "officeSpace";
        applyRequestedDriverView();
        state.loginLoading = false;
        render();
        return;
      }
      const driver = state.data.drivers.find((item) => phoneMatches(item.phone, loginValue));
      if (!driver) throw new Error("DRIVER_LOGIN_FAILED");
      if (driver.login_enabled === false) throw new Error("DRIVER_DISABLED");
      state.user = driver;
      state.admin = false;
      state.adminProfile = null;
      saveSession("driver", driver, "");
      applyRequestedDriverView();
      state.loginLoading = false;
      render();
    } catch (error) {
      const messages = {
        DRIVER_LOGIN_FAILED: "找不到此手機號碼，請確認後台駕駛資料。",
        DRIVER_DISABLED: "此帳號目前未開放登入，請聯繫管理員。",
        ADMIN_LOGIN_FAILED: "管理員登入代碼不正確。",
        PARTNER_LOGIN_FAILED: "廠商登入代碼不正確或帳號已停用。",
        SESSION_EXPIRED: "登入已逾時，請重新登入。"
      };
      state.error = error.message === "LOGIN_FAILED"
        ? "\u627e\u4e0d\u5230\u9019\u500b\u767b\u5165\u4ee3\u78bc\uff0c\u8acb\u78ba\u8a8d\u5f8c\u518d\u8a66\u3002"
        : messages[error.message] || error.message || String(error);
      state.loginLoading = false;
      renderLogin();
    }
  }


  function officeWeatherMarkup() {
    const days = officeWeatherData?.days;
    if (!days?.length || days[0].date !== today()) return `<span class="staff-weather-unavailable">${officeWeatherFailedAt ? "天氣暫無資料，稍後重試" : "正在載入今明天氣…"}</span>`;
    return `<div class="staff-weather-days">${days.map((day,index) => `<div class="staff-weather-day"><span>${index ? "明天" : "今天"}</span><strong>${Math.round(day.min)}–${Math.round(day.max)}°C</strong><small>${escapeHtml(weatherDescription(day.code))} · 降雨 ${Math.round(day.rain)}%</small></div>`).join("")}</div><a class="staff-weather-source" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>`;
  }

  async function loadOfficeWeather() {
    if (!document.querySelector("[data-office-weather]")) return;
    const updateDom = () => { document.querySelectorAll("[data-office-weather]").forEach(box => { box.innerHTML = officeWeatherMarkup(); }); };
    if (officeWeatherData?.days?.[0]?.date === today() && Date.now() - officeWeatherData.fetchedAt < 1800000) { updateDom(); return; }
    if (Date.now() - officeWeatherFailedAt < 60000) { updateDom(); return; }
    if (officeWeatherPromise) return officeWeatherPromise;
    officeWeatherPromise = (async () => {
      try {
        let cached = null;
        try { cached = JSON.parse(localStorage.getItem("afide-office-weather-v1") || "null"); } catch {}
        if (cached?.days?.[0]?.date === today() && Date.now() - cached.fetchedAt < 1800000) officeWeatherData = cached;
        else {
          const response = await fetch("/api/office-weather", { signal: AbortSignal.timeout(10000) });
          if (!response.ok) throw new Error("Weather unavailable");
          const data = await response.json();
          if (data.days?.length !== 2 || data.days[0].date !== today() || data.days.some(day => ![day.min,day.max,day.rain,day.code].every(Number.isFinite))) throw new Error("Invalid forecast");
          officeWeatherData = { ...data, fetchedAt: Date.now() };
          try { localStorage.setItem("afide-office-weather-v1", JSON.stringify(officeWeatherData)); } catch {}
        }
        officeWeatherFailedAt = 0;
      } catch { officeWeatherFailedAt = Date.now(); }
      finally { officeWeatherPromise = null; updateDom(); }
    })();
    return officeWeatherPromise;
  }

  async function loadAirportWeather() {
    if (!document.getElementById("airportWeather")) return;
    startWeatherTicker();
    if (Object.keys(state.weatherByAirport || {}).length && Date.now() - state.weatherFetchedAt < 10 * 60_000) {
      updateAirportWeather();
      return;
    }
    if (state.weatherLoading) return;
    state.weatherLoading = true;
    try {
      const results = (await Promise.allSettled(weatherAirports.map(async (airport) => {
        const response = await fetch(airport.url, { cache: "default" });
        if (!response.ok) throw new Error("weather request failed");
        const payload = await response.json();
        if (!payload.current) throw new Error("weather payload missing current");
        return [airport.key, payload.current];
      }))).flatMap(result => result.status === "fulfilled" ? [result.value] : []);
      if (!results.length) throw new Error("weather unavailable");
      state.weatherByAirport = {...state.weatherByAirport, ...Object.fromEntries(results)};
      state.weather = state.weatherByAirport.TPE || results[0]?.[1] || null;
      state.weatherFetchedAt = Date.now();
      updateAirportWeather();
    } catch {
      updateAirportWeather(`<span class="weather-label">${escapeHtml(weatherAirports[state.weatherAirportIndex]?.label || "機場天氣")}</span><strong>天氣暫無資料</strong>`);
    } finally {
      state.weatherLoading = false;
    }
  }

  function updateAirportWeather(markup = weatherMarkup()) {
    const box = document.getElementById("airportWeather");
    if (box) box.innerHTML = markup;
  }

  function weatherMarkup() {
    const active = weatherAirports[state.weatherAirportIndex % weatherAirports.length];
    const airport = state.weatherByAirport?.[active?.key] ? active : weatherAirports.find(item => state.weatherByAirport?.[item.key]) || active || weatherAirports[0];
    const weather = state.weatherByAirport?.[airport.key] || (airport.key === "TPE" ? state.weather : null);
    if (!weather) return `<span class="weather-label">${escapeHtml(airport.label)}</span><strong>${state.weatherLoading ? "天氣載入中" : "天氣暫無資料"}</strong>`;
    const description = weatherDescription(weather.weather_code);
    return `<span class="weather-label">${escapeHtml(airport.label)}</span><strong>${Math.round(weather.temperature_2m)}°C ${description}</strong><small>風速 ${Math.round(weather.wind_speed_10m)} km/h</small>`;
  }

  function weatherDescription(code) {
    if (code === 0) return "晴";
    if (code <= 3) return "多雲";
    if (code <= 48) return "有霧";
    if (code <= 67) return "降雨";
    if (code <= 77) return "降雪";
    return "雷雨";
  }

  async function fetchFlights(query = "", direction = "arrival", date = today(), airport = "TPE", source = "tdx") {
    if (!cfg.FLIGHT_INFO_URL) return [];
    const endpoint = new URL(cfg.FLIGHT_INFO_URL, location.origin);
    endpoint.searchParams.set("q", normalizeFlightSearchQuery(query));
    endpoint.searchParams.set("direction", direction);
    endpoint.searchParams.set("date", date || today());
    endpoint.searchParams.set("airport", airport || "TPE");
    endpoint.searchParams.set("source", airport === "KHH" ? "kaohsiung" : source);
    const key = endpoint.toString();
    const cached = flightRequestCache.get(key);
    if (cached && (cached.pending || Date.now() - cached.fetchedAt < FLIGHT_CACHE_MS)) return cached.promise;
    for (const [cacheKey, entry] of flightRequestCache) {
      if (!entry.pending && Date.now() - entry.fetchedAt >= FLIGHT_CACHE_MS) flightRequestCache.delete(cacheKey);
    }
    const entry = { pending: true, fetchedAt: Date.now(), promise: null };
    entry.promise = (async () => {
      try {
        const response = await fetch(endpoint, { cache: "no-store" });
        const payload = await response.json();
        if (response.status === 404) throw new Error("航班服務尚未部署到 Supabase");
        if (!response.ok) throw new Error(payload.error || "航班服務暫時無法使用");
        return Array.isArray(payload) ? payload : payload.data || payload.flights || [];
      } finally { entry.pending = false; entry.fetchedAt = Date.now(); }
    })();
    flightRequestCache.set(key, entry);
    return entry.promise;
  }

  async function fetchFlightStatus(query = "", direction = "arrival", date = today(), airport = "KHH", source = "kaohsiung", allowTodayFallback = false) {
    const flights = await fetchFlights(query, direction, date, airport, source);
    if (flights.length) return flights[0];
    if (allowTodayFallback && date !== today()) {
      const fallbackFlights = await fetchFlights(query, direction, today(), airport, source);
      return fallbackFlights[0] || null;
    }
    return null;
  }

  function normalizeFlightNumber(value = "") {
    const code = String(value || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    return code.replace(/^([A-Z]{2,3}|[A-Z][0-9]|[0-9][A-Z])0+(\d+)$/, "$1$2");
  }

  function normalizeFlightSearchQuery(value = "") {
    const raw = String(value || "").trim();
    const normalized = normalizeFlightNumber(raw);
    return /[A-Za-z0-9]/.test(raw) && normalized ? normalized : raw;
  }

  function validFlightNumberQuery(value = "") {
    return /^(?:[A-Z]{2,3}|[A-Z][0-9]|[0-9][A-Z])\d{1,4}[A-Z]?$/.test(normalizeFlightNumber(value));
  }

  function resolveFlightSource(sourceChoice = "taoyuan") {
    if (sourceChoice === "kaohsiung") return { source: "kaohsiung", airport: "KHH", label: "高雄機場" };
    if (sourceChoice === "taoyuan") return { source: "taoyuan", airport: "TPE", label: "桃園機場" };
    return { source: "tdx", airport: "TPE", label: "TDX" };
  }

  async function loadFlights(query = "", date = today(), sourceChoice = "taoyuan") {
    const box = document.getElementById("flightList");
    if (!box) return;
    const { source, airport, label: sourceName } = resolveFlightSource(sourceChoice);
    const normalizedQuery = normalizeFlightNumber(query);
    state.flightSearch = { query: normalizedQuery, date, source: sourceChoice };
    if (!validFlightNumberQuery(normalizedQuery)) {
      box.setAttribute("aria-busy", "false");
      box.innerHTML = `<div class="empty">請輸入完整航班號碼，例如 JX12、BR108 或 5J310。</div>`;
      document.querySelector('#flightSearchForm input[name="flight"]')?.focus();
      return;
    }
    if (!cfg.FLIGHT_INFO_URL) {
      box.innerHTML = `
        <div class="flight-fallback">
          <strong>${escapeHtml(sourceName)}即時航班查詢</strong>
          <p>設定 TDX 航班資料轉接網址後，此處即可直接列出桃園機場抵達與出發航班。</p>
          <a class="primary-btn" href="${airportFlightsUrl}" target="_blank" rel="noreferrer">開啟桃園機場官網</a>
        </div>
      `;
      return;
    }
    const revision = ++flightQueryRevision;
    const submit = document.querySelector('#flightSearchForm button[type="submit"]');
    if (submit) { submit.disabled = true; submit.textContent = "查詢中"; }
    box.setAttribute("aria-busy", "true");
    box.innerHTML = `<div class="empty">查詢航班資訊中...</div>`;
    try {
      const [arrivals, departures] = await Promise.all([
        fetchFlights(normalizedQuery, "arrival", date || today(), airport, source).then((items) => items.map((flight) => ({ ...flight, direction: "arrival" }))),
        fetchFlights(normalizedQuery, "departure", date || today(), airport, source).then((items) => items.map((flight) => ({ ...flight, direction: "departure" })))
      ]);
      if (revision !== flightQueryRevision || !box.isConnected) return;
      const flights = [...arrivals, ...departures]
        .sort((a, b) => String(a.scheduledTime || "").localeCompare(String(b.scheduledTime || "")));
      box.innerHTML = flights.length ? `<div class="flight-results-summary">${escapeHtml(sourceName)} · ${escapeHtml(date)} · ${flights.length} 筆航班</div>` + flights.map((flight) => `
        <article class="modern-luxury-item flight-card">
          <div class="flight-card-head">
            <div class="flight-airline">
              <img src="${escapeHtml(flight.airlineLogo || airlineLogoUrl(flight.airlineCode || flight.flightNo))}" alt="${escapeHtml(flight.airline || flight.airlineCode || "airline")} logo" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';">
              <span class="airline-fallback">${escapeHtml(flight.airlineCode || String(flight.flightNo || "").slice(0, 2) || "-")}</span>
              <div>
                <strong>${escapeHtml(flightDisplayName(flight))}</strong>
                <small>${flight.direction === "departure" ? "出發" : "抵達"} · ${escapeHtml(flightRouteText(flight, flight.direction || "arrival"))}</small>
              </div>
            </div>
            <span class="flight-status ${flightStatusClass(flightStatusText(flight, flight.direction || "arrival"))}">${escapeHtml(flightStatusText(flight, flight.direction || "arrival"))}</span>
          </div>
          <div class="flight-time-grid">
            <span>
              <label>表定</label>
              <strong>${flightTimeMarkup(flight.scheduledTime || flight.ScheduledTime)}</strong>
            </span>
            <span>
              <label>預計</label>
              <strong>${flightTimeMarkup(flight.estimatedTime || flight.EstimatedTime)}</strong>
            </span>
            <span>
              <label>實際</label>
              <strong>${flightTimeMarkup(flight.actualTime || flight.ActualTime)}</strong>
            </span>
          </div>
          <div class="flight-detail-grid ${flight.sourceType === "taoyuan" ? "taoyuan-detail-grid" : ""}">
            ${flightDetailItems(flight, flight.direction || "arrival")}
          </div>
          <div class="flight-update">資料來源：${escapeHtml(flight.source || "TDX")} ｜ 更新：${escapeHtml(formatFlightTime(flight.updateTime))}</div>
          ${state.user && !state.admin && !state.partner && flight.direction === "arrival" && flight.sourceType === "taoyuan" ? `<div class="flight-follow-actions"><button class="primary-btn" data-flight-follow="${escapeHtml(flight.flightNo)}" data-flight-date="${escapeHtml(date)}" data-announce-driver="true" title="播報航班與司機姓名">有聲追蹤</button><button class="ghost-btn" data-flight-follow="${escapeHtml(flight.flightNo)}" data-flight-date="${escapeHtml(date)}" data-announce-driver="false" title="僅播報航班，不念司機姓名">無聲追蹤</button></div>` : ""}
        </article>
      `).join("") : `<div class="empty">${escapeHtml(sourceName)}查無符合的航班。請確認日期、機場與班號是否正確。</div>`;
    } catch (error) {
      box.innerHTML = `<div class="empty">${escapeHtml(error.message || "航班資料讀取失敗")}<br>請使用桃園機場官方查詢。</div>`;
    } finally {
      box.setAttribute("aria-busy", "false");
      if (submit?.isConnected !== false) {
        submit.disabled = false;
        submit.textContent = "查詢";
      }
    }
  }

  function formatFlightTime(value) {
    if (!value) return "-";
    return String(value).replace("T", " ").slice(0, 16);
  }

  function flightTimeMarkup(value) {
    if (!value) return `<b>-</b>`;
    const normalized = String(value).replace("T", " ");
    const date = normalized.slice(0, 10);
    const time = normalized.slice(11, 16) || "-";
    const shortDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date.slice(5, 7)}/${date.slice(8, 10)}` : "";
    return `${shortDate ? `<small>${escapeHtml(shortDate)}</small>` : ""}<b>${escapeHtml(time)}</b>`;
  }

  function flightDetailItems(flight, direction) {
    const items = [
      ["航廈", flight.terminal || flight.Terminal],
      ["登機門", flight.gate],
      [direction === "departure" ? "報到櫃台" : "行李轉盤", direction === "departure" ? flight.checkInCounter : flight.baggage]
    ];
    if (flight.sourceType === "taoyuan" || flight.sourceType === "kaohsiung") {
      items.push(
        ["行李轉盤", flight.baggage],
        ["報到櫃台", flight.checkInCounter],
        ["航班動態", localizedFlightStatus(flight.statusEn)],
        ["備註", flight.remark],
        ["機型", flight.aircraftType],
        ["其他航點", flight.otherStops || flight.otherStopsEn]
      );
    }
    const seen = new Set();
    return items
      .filter(([, value]) => String(value || "").trim() && String(value).trim() !== "-")
      .filter(([label]) => {
        const key = `${label}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map(([label, value]) => `<span><label>${escapeHtml(label)}</label>${escapeHtml(value || "-")}</span>`)
      .join("");
  }

  function flightDisplayName(flight) {
    const airline = flight.airline || flight.airlineName || flight.airlineCode || "航空公司";
    const flightNo = flight.flightNo || flight.flight_number || flight.FlightNo || "";
    return `${airline}${flightNo ? ` ${flightNo}` : ""}`;
  }

  function flightRouteText(flight, direction) {
    const city = flight.city || flight.destination || flight.origin || flight.City || "-";
    const code = flight.airportCode ? ` (${flight.airportCode})` : "";
    const base = flight.baseAirport || (flight.sourceType === "kaohsiung" ? "高雄" : "桃園");
    return direction === "departure" ? `${base} → ${city}${code}` : `${city}${code} → ${base}`;
  }

  function flightStatusClass(status) {
    const text = String(status || "").toLowerCase();
    if (/取消|cancel/.test(text)) return "cancelled";
    if (/延誤|延後|delay/.test(text)) return "delayed";
    if (/登機|滑行|boarding|taxiing/.test(text)) return "boarding";
    if (/抵達|已到|抵達機坪|arriv|landed|to gate/.test(text)) return "landed";
    if (/出發|depart/.test(text)) return "departed";
    return "scheduled";
  }

  function flightStatusText(flight, direction) {
    const rawStatus = localizedFlightStatus(flight.status || flight.Status || flight.statusEn || "航班資訊");
    const actual = flight.actualTime || flight.ActualTime;
    const estimated = flight.estimatedTime || flight.EstimatedTime;
    const scheduled = flight.scheduledTime || flight.ScheduledTime;
    if (direction === "arrival" && actual) return "已抵達";
    if (direction === "arrival" && estimated && Date.parse(estimated) + 5 * 60_000 <= Date.now()) return "預計已抵達";
    const delay = flightDelayMinutes(scheduled, estimated || actual);
    if (/準時|on time/i.test(rawStatus) && delay >= 5) return `預計延後 ${delay} 分`;
    return rawStatus;
  }

  function localizedFlightStatus(status) {
    const raw = String(status || "").trim();
    const text = raw.toLowerCase();
    if (!raw) return "";
    if (/taxiing/.test(text)) return "滑行中";
    if (/to gate/.test(text)) return "抵達機坪";
    if (/arrived|landed/.test(text)) return "已抵達";
    if (/flew|airborne|take.?off/.test(text)) return "已起飛";
    if (/departed/.test(text)) return "已出發";
    if (/boarding/.test(text)) return "登機中";
    if (/final call/.test(text)) return "最後登機";
    if (/gate closed/.test(text)) return "登機門已關閉";
    if (/go to gate/.test(text)) return "請前往登機門";
    if (/check-in|check in/.test(text)) return "報到中";
    if (/delayed|delay/.test(text)) return "延誤";
    if (/cancel/.test(text)) return "取消";
    if (/diverted/.test(text)) return "轉降";
    if (/returned|returning/.test(text)) return "返航";
    if (/scheduled/.test(text)) return "表定";
    if (/estimated/.test(text)) return "預計";
    if (/on time/.test(text)) return raw.includes("準時") ? raw.replace(/ON TIME/i, "").trim() : "準時";
    return /[\u3400-\u9fff]/.test(raw) ? raw : "狀態更新中";
  }

  function flightDelayMinutes(scheduled, compared) {
    const scheduledTime = Date.parse(scheduled || "");
    const comparedTime = Date.parse(compared || "");
    if (!Number.isFinite(scheduledTime) || !Number.isFinite(comparedTime)) return 0;
    return Math.max(0, Math.round((comparedTime - scheduledTime) / 60000));
  }

  function airlineLogoUrl(value) {
    const code = String(value || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase();
    return code ? `https://images.kiwi.com/airlines/64/${code}.png` : "";
  }

  document.addEventListener("click", async (e) => {
    const target = e.target.closest("button, a");
    if(target?.matches('[data-driver-vehicle-location]')){await showDriverVehicleLocation(target);return;}
    if(target?.dataset.remoteMail){
      try{
        const printing=await ensureOptionalLibrary('mailPrint');
        if(target.isConnected)await printing.openShipment(target.dataset.remoteMail);
      }catch(error){await showAlert(error.message,'遠端列印');}
      return;
    }
        const quickLoan=e.target.closest('[data-quick-loan]');if(quickLoan){window.HeycarOfficeFeatures.openQuick({api:apiRequest,isRoot:!!state.adminProfile?.is_super_admin,ownId:state.adminProfile?.is_super_admin?'super-admin':state.adminProfile?.id,onLoan:l=>{const old=state.data.vehicle_loans.find(x=>x.id===l.id);if(old)Object.assign(old,l);else state.data.vehicle_loans.unshift(l);render();}});return;}
    const paymentButton=e.target.closest('[data-driver-payment]');if(paymentButton){const p=state.data.payment_notices.find(p=>p.id===paymentButton.dataset.id);if(!p)return;const ctx={api:apiRequest,confirm:showConfirm,prompt:showPrompt,onPayment:n=>{Object.assign(p,n);render();}};try{if(paymentButton.dataset.driverPayment==='report')window.HeycarOfficeFeatures.reportPayment(p,ctx);else{paymentButton.disabled=true;await window.HeycarOfficeFeatures.paymentAction(p,paymentButton.dataset.driverPayment,ctx);}}catch(error){await showAlert(error.message);}finally{paymentButton.disabled=false;}return;}
    if(target?.dataset.maintenanceTab){state.driverMaintenanceTab=target.dataset.maintenanceTab;render();return;}
    if (target?.dataset.flightFollow || target?.dataset.flightUnfollow) {
      const followButtons=[...(target.closest('.flight-follow-actions')||target.parentElement).querySelectorAll('[data-flight-follow],[data-flight-unfollow]')];followButtons.forEach(b=>b.disabled=true);
      try {
        const response = await fetch('/api/flight-board', { method:'POST', headers:{'Content-Type':'application/json','x-afide-session':state.apiSession}, body:JSON.stringify({action:target.dataset.flightFollow?'follow':'unfollow',flight_no:target.dataset.flightFollow||target.dataset.flightUnfollow,date:target.dataset.flightDate,...(target.dataset.flightFollow?{announce_driver:target.dataset.announceDriver!=='false'}:{})}), signal:AbortSignal.timeout(25000) });
        const result = await response.json(); if (!response.ok) throw new Error(result.error || '追蹤失敗');
        if(target.dataset.flightFollow){followButtons.forEach(b=>{b.textContent=b.dataset.announceDriver==='false'?'無聲追蹤':'有聲追蹤';b.setAttribute('aria-pressed',String(b===target));});target.textContent=target.dataset.announceDriver==='false'?'已無聲追蹤':'已有聲追蹤';if(window.BroadcastChannel){const channel=new BroadcastChannel("heycar-flight-watches");channel.postMessage("changed");channel.close();}}
        await showAlert(target.dataset.flightFollow?(target.dataset.announceDriver==='false'?'已追蹤，抵達時僅播報航班，不念司機姓名。':'已追蹤，抵達時播報航班與司機姓名。'):'已取消此航班追蹤。','航班追蹤');
      } catch(error) { await showAlert(error.message,'航班追蹤'); } finally { followButtons.forEach(b=>b.disabled=false); }
      return;
    }
    if (target?.dataset.vehiclePolicy || target?.dataset.vehicleFines) {
      await openVehicleHistory(target.dataset.vehiclePolicy || target.dataset.vehicleFines, target.dataset.vehiclePolicy ? "policy" : "fines");
      return;
    }
    if (target?.dataset.fleetSettingsPage) {
      fleetOperationsState().settingsPage = Number(target.dataset.fleetSettingsPage);
      render();
      return;
    }
    if (target?.dataset.vehiclePage) {
      state.vehiclePage = Number(target.dataset.vehiclePage);
      render();
      return;
    }
    if (target?.dataset.noticePage || target?.dataset.batchPage) {
      const view = fleetOperationsState();
      if (target.dataset.noticePage) view.noticePage = Number(target.dataset.noticePage);
      else view.batchPage = Number(target.dataset.batchPage);
      render();
      return;
    }
    if (target?.dataset.partnerCategory) {
      state.partnerDirectoryCategory = target.dataset.partnerCategory;
      render();
      return;
    }
    if (target?.dataset.policyExpiryFilter) {
      Object.assign(fleetOperationsState(), { policyFilter: target.dataset.policyExpiryFilter, page: 1 });
      render();
      return;
    }
    if (target?.dataset.fleetIdleEdit) {
      openFleetIdleEditor(target.dataset.fleetIdleEdit, target.dataset.fleetIdleDate);
      return;
    }
    if (target?.dataset.fleetIdlePeriod || target?.dataset.fleetIdleStep) {
      const view = fleetOperationsState();
      const form = target.closest("form");
      const anchor = form.elements.anchor?.value || view.anchor;
      view.search = form.elements.q.value.trim();
      view.latestWeek = false;
      view.page = 1;
      if (target.dataset.fleetIdlePeriod === "range") {
        view.mode = "range";
        view.weekIndex = 0;
        render();
        return;
      }
      const next = target.dataset.fleetIdleStep
        ? fleetShiftDate(anchor, Number(target.dataset.fleetIdleStep) * (view.mode === "week" ? 7 : 1))
        : anchor;
      fleetIdlePeriod(view, target.dataset.fleetIdlePeriod || view.mode, next);
      void loadFleetOperations();
      render();
      return;
    }
    if (target?.dataset.fleetRangeStep) {
      const view = fleetOperationsState();
      view.weekIndex += Number(target.dataset.fleetRangeStep);
      render();
      return;
    }
    if (target?.hasAttribute("data-own-avatar")) { if (!target.closest(".own-avatar-editor")) openOwnAvatar(); return; }
    if (target?.dataset.onboardingClose) {
      const driver=state.data.drivers.find(row=>row.id===target.dataset.onboardingClose);
      if(!driver || target.disabled)return;
      target.disabled=true;
      try {
        const status=await chooseOnboardingStatus(driver);if(status===null)return;
        const result=await apiRequest("complete_driver_onboarding",{id:driver.id,status,completed_on:today(),expected_updated_at:driver.updated_at??null});
        applyOnboardingDriver(result.data);state.onboardingFilter="completed";render();
      } catch(error) {await showAlert(error.message || error,"上線結案失敗");}
      finally {if(target.isConnected)target.disabled=false;}
      return;
    }
    if (target?.dataset.workorderSchedule) {
      const job = state.data.calendar_events.find(row => row.id === target.dataset.workorderSchedule);
      if (job) openModal("serviceRecord", null, {vehicle_id:job.vehicle_id,plate_no:job.plate_no,service_date:serviceCompletionDate(job.completed_at),odometer:job.completed_odometer,vendor:job.vendor,record_type:job.event_type === "tires" ? "輪胎" : job.event_type === "repair" ? "維修" : "定期保養",actual_work_performed:job.content,service_schedule_id:job.id});
      return;
    }
    if (target?.dataset.fleetSchedule || target?.hasAttribute("data-fleet-maintenance-new")) {
      if (!state.admin || !adminCan("calendar")) return;
      const vehicle = (state.data.vehicles || []).find(item => item.id === target.dataset.fleetSchedule) ||
        (!target.dataset.fleetSchedule ? fleetScopedVehicle(fleetOperationsState().search) : null);
      openModal("calendarEvent", null, { event_type: target.dataset.kind || "maintenance",
        event_date: target.dataset.date || (state.calendarMonth.slice(0, 7) === today().slice(0, 7) ? today() : state.calendarMonth.slice(0, 7) + "-01"),
        vehicle_id: vehicle?.id, plate_no: vehicle?.plate_no });
      return;
    }
    if (target?.hasAttribute("data-fleet-register")) {
      if (!state.admin || !adminCan("serviceRecords")) return;
      const vehicle = (state.data.vehicles || []).find(item => item.id === target.dataset.vehicle);
      if (!vehicle) return;
      openModal("serviceRecord", null, { vehicle_id: vehicle.id, plate_no: vehicle.plate_no,
        record_type: target.dataset.kind === "tires" ? "輪胎" : "定期保養" });
      return;
    }
    if (target?.dataset.fleetGo || target?.dataset.fleetPolicyPlate) {
      const destination = target.dataset.fleetGo || "policy";
      if (!fleetWorkspaceTabs().some(([key]) => key === destination)) return;
      const group = fleetSectionViews[destination];
      const current = state.admin ? state.adminView : state.partnerView;
      const source = fleetOpsViews.get(current);
      if (source?.draft?.saving) return;
      if (current === group && source?.section === destination && target.dataset.plate === undefined &&
          target.dataset.fleetPolicyPlate === undefined && !target.dataset.date && !target.hasAttribute("data-recent")) return;
      const focus = target.dataset.plate ?? target.dataset.fleetPolicyPlate ??
        (current === group ? (group === "fleetCases" ? fleetFineState().search : source?.search) : "") ?? "";
      if (state.admin) state.adminView = group;
      else state.partnerView = group;
      if (group === "fleetCases") {
        Object.assign(fleetFineState(), { search: focus, tab: "all", todayOnly: false, page: 1 });
      } else {
        const view = fleetOperationsState(group);
        const previous = view.section;
        if (group === "fleetPolicies") view.policyFilter = target.dataset.policyExpiry || "all";
        const sectionChanged = previous !== destination;
        view.importRequest++;
        Object.assign(view, { section: destination, search: focus, page: 1, draft: null });
        if (destination === "calendar" && target.dataset.plate) {
          Object.assign(view, { calendarKind: "all", calendarVendor: "", showSuggestions: true });
        }
        if (destination === "idle" && target.dataset.date) {
          fleetIdlePeriod(view, "day", target.dataset.date);
          view.latestWeek = false;
        }
        const recent = destination === "idle" && target.hasAttribute("data-recent");
        if (recent) {
          const end = today();
          Object.assign(view, { mode: "range", start: fleetShiftDate(end, -6), end, anchor: end, weekIndex: 0, latestWeek: false });
        }
        const sameData = [previous, destination].every(key => ["fuel", "calendar"].includes(key));
        if ((sectionChanged && !sameData) || target.dataset.date || recent) {
          view.request++;
          view.rows = null;
          view.error = "";
          view.loading = false;
        }
      }
      if (current !== group || target.dataset.plate !== undefined) target.closest(".modal-backdrop")?.remove();
      render();
      return;
    }
    if(target?.dataset.fleetStatus){openFleetStatus(target.dataset.fleetStatus);return;}
    if (target?.hasAttribute("data-fleet-ops-refresh")) {
      void loadFleetOperations();
      render();
      return;
    }
    if (target?.dataset.fleetForecastLayout || target?.hasAttribute("data-fleet-attention") || target?.hasAttribute("data-fleet-review-only") ||
        target?.dataset.fleetCalendarLayout || target?.dataset.fleetCalendarKind || target?.hasAttribute("data-fleet-calendar-today")) {
      const view = fleetOperationsState();
      if(target.hasAttribute("data-fleet-review-only")){view.reviewOnly=!view.reviewOnly;view.attention=false;view.page=1;}
      if (target.dataset.fleetForecastLayout) view.forecastLayout = target.dataset.fleetForecastLayout;
      if (target.hasAttribute("data-fleet-attention")) { view.attention = !view.attention; view.reviewOnly=false; view.page = 1; }
      if (target.dataset.fleetCalendarLayout) view.calendarLayout = target.dataset.fleetCalendarLayout;
      if (target.dataset.fleetCalendarKind) view.calendarKind = target.dataset.fleetCalendarKind;
      if (target.hasAttribute("data-fleet-calendar-today")) state.calendarMonth = today().slice(0, 7) + "-01";
      render();
      return;
    }
    if (target?.dataset.fleetOpsPage) {
      fleetOperationsState().page = Math.max(1, Number(target.dataset.fleetOpsPage) || 1);
      render();
      return;
    }
    if (target?.hasAttribute("data-fleet-import-cancel")) {
      const view = fleetOperationsState();
      view.importRequest++;
      view.draft = null;
      render();
      return;
    }
    if (target?.hasAttribute("data-fleet-import-save")) {
      try { await confirmFleetImport(target); }
      catch (error) { await showAlert(error.message, "匯入失敗"); }
      return;
    }
    if (target?.dataset.fleetExport) {
      target.disabled = true;
      try { await exportFleetReport(target.dataset.fleetExport); }
      catch (error) { await showAlert(error.message, "下載失敗"); }
      finally { target.disabled = false; }
      return;
    }
    if (target?.dataset.fleetPolicyOpen) {
      try {
        const { url, name, type } = await apiRequest("open_fleet_policy", { id: target.dataset.fleetPolicyOpen, vehicle_id: target.dataset.policyVehicle, file_index: Number(target.dataset.policyFileIndex || 0) });
        openFilePreview(url, name || "保單", type);
      } catch (error) { await showAlert(error.message, "無法開啟保單"); }
      return;
    }
    if (target?.dataset.fleetMigrationReview) {
      const note = await showPrompt("請填寫核對結果。此操作只標示已核對，不會修改正式車輛履歷。", "", "移轉資料核對");
      if (!note?.trim()) return;
      if (!await showConfirm("確定保留現有正式履歷，並將此筆移轉差異標示已核對？", "確認核對")) return;
      target.disabled = true;
      try { await apiRequest("review_fleet_migration", { id: target.dataset.fleetMigrationReview, note, confirmed: true }); await loadFleetOperations(); }
      catch (error) { await showAlert(error.message, "核對失敗"); }
      finally { if (target.isConnected) target.disabled = false; }
      return;
    }
    if (target?.hasAttribute("data-fleet-refresh")) {
      const loading = loadFleetFines(true);
      render();
      await loading;
      return;
    }
    if (target?.dataset.fleetFineCommand) {
      const command = target.dataset.fleetFineCommand;
      if (command === "reset") {
        Object.assign(fleetFineState(), { search: "", dealer: "", status: "", kind: "", deadline: "", selfDeadline: "", todayOnly: false, page: 1, tab: "all" });
        render();
      } else if (command === "read-today" && state.partner?.id) {
        const view = fleetFineState();
        const ids = (view.rows || []).filter(fleetFineCreatedToday).map(row => row.id);
        try { localStorage.setItem("afide-fleet-fines-seen:" + state.partner.id, JSON.stringify({ date: today(), ids })); } catch {}
        Object.assign(view, { newFineCount: 0, todayOnly: true, search: "", tab: "all", page: 1 });
        render();
      } else if (state.admin && adminCan("fleetCases")) {
        if (command === "overview") openFleetFineOverview();
        if (command === "new" || command === "ocr") openFleetFineEditor({}, command === "ocr");
        if (command === "daily") openFleetFineDaily();
        if (command === "batch") openFleetFineBatch();
      }
      return;
    }
    if (target?.dataset.fleetFineProgress) {
      const row = fleetFineState().rows?.find(item => item.id === target.dataset.fleetFineProgress);
      if (row && fleetFineCanReport(row)) openFleetFineProgress(row);
      return;
    }
    if (target?.dataset.fleetFineEdit) {
      const row = fleetFineState().rows?.find(item => item.id === target.dataset.fleetFineEdit);
      if (row) openFleetFineEditor(row);
      return;
    }
    if (target?.dataset.fleetFine) {
      target.closest(".modal-backdrop")?.remove();
      await openFleetFine(target.dataset.fleetFine);
      return;
    }
    if (target?.dataset.fleetTab) {
      Object.assign(fleetFineState(), { tab: target.dataset.fleetTab, todayOnly: false, page: 1 });
      render();
      return;
    }
    if (target?.dataset.fleetPage) {
      fleetFineState().page = Math.max(1, Number(target.dataset.fleetPage) || 1);
      render();
      return;
    }
    if (target?.dataset.fleetPlate && state.partner?.partner_type === "dealer") {
      Object.assign(fleetFineState(), { search: target.dataset.fleetPlate, tab: "all", page: 1 });
      state.partnerView = "fleetCases";
      render();
      return;
    }
    if (target?.hasAttribute("data-hiring-menu")) {
      const nav = document.getElementById("hiringNav");
      const open = nav.classList.toggle("is-open");
      target.setAttribute("aria-expanded", String(open));
      target.setAttribute("aria-label", open ? "收合招募導覽" : "展開招募導覽");
      return;
    }
    if (target?.dataset.hiringPlan) { selectHiringPlan(target.dataset.hiringPlan); return; }
    if (target?.dataset.hiringPlanLink) { selectHiringPlan(target.dataset.hiringPlanLink); return; }
    if (target?.dataset.hiringApplyPlan) {
      const field = document.querySelector('#hiringApplicationForm [name="interested_plan"]');
      if (field) field.value = target.dataset.hiringApplyPlan;
      return;
    }
    if (target?.hasAttribute("data-hiring-nav")) {
      document.getElementById("hiringNav")?.classList.remove("is-open");
      const button = document.querySelector("[data-hiring-menu]");
      button?.setAttribute("aria-expanded", "false"); button?.setAttribute("aria-label", "展開招募導覽");
      return;
    }
    if (target?.dataset.staffDate) {
      state.staffDate = target.dataset.staffDate;
      render();
      return;
    }
    if (target?.dataset.staffMonth) {
      if (target.dataset.staffMonth === "today") {
        state.staffMonth = today().slice(0, 7);
        state.staffDate = today();
      } else {
        const [y,m] = (state.staffMonth || today().slice(0,7)).split("-").map(Number);
        const next = new Date(y, m - 1 + Number(target.dataset.staffMonth), 1);
        state.staffMonth = `${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,"0")}`;
        state.staffDate = `${state.staffMonth}-01`;
      }
      render();
      return;
    }
    if (target?.dataset.staffNewEvent) {
      state.staffDate = target.dataset.staffNewEvent;
      openModal("staffCalendarEvent", null, { event_date: state.staffDate });
      return;
    }
    if (target?.dataset.staffDetail) {
      const [tableName, id] = target.dataset.staffDetail.split(":");
      openStaffDetail(tableName, id);
      return;
    }
    if (target?.dataset.staffAvatarClear !== undefined) {
      const form = target.closest("form");
      form.querySelector('[name="avatar_url"]').value = "";
      form.querySelector('[name="avatar_name"]').value = "";
      form.querySelector('[data-staff-avatar-preview]').innerHTML = staffAvatar({ name: form.querySelector('[name="name"]').value });
      form.querySelector('[data-staff-avatar-upload]').value = "";
      return;
    }
    if (target?.dataset.openStaffChat) {
      if (!state.admin) return;
      if (target.dataset.openStaffChat === currentAdminChatId()) { openStaffNoteEditor(); return; }
      await openAdminStaffConversation(target.dataset.openStaffChat);
      return;
    }
    if (target?.dataset.action === "service-exceptions") {
      const service = await ensureOptionalLibrary("serviceManagement");
      service.openExceptions(serviceExceptionOptions());
      return;
    }
    if (target?.dataset.action === "bulk-maintenance-notification") {
      await sendBulkMaintenanceNotification();
      return;
    }
    if (target?.dataset.action === "refresh-maintenance-batches") {
      target.disabled = true;
      target.textContent = "更新中…";
      try {
        const result = await apiRequest("load_maintenance_notifications");
        state.data = {...state.data,...result.data};
        render();
      } catch(error) { await showAlert(error.message || error,"更新失敗"); }
      finally { target.disabled=false; target.textContent="重新整理狀態"; }
      return;
    }
    const cellDate = e.target.closest("[data-calendar-cell-date]")?.dataset.calendarCellDate;
    const helperDetail = e.target.closest("[data-helper-detail]");
    if (!target && !cellDate && !helperDetail) return;
    if (target?.dataset.vehiclePickerOption !== undefined) {
      applyVehiclePickerSelection(vehiclePickerRoot(target), target.dataset.vehicleId);
      return;
    }
    if (target?.dataset.richCommand) {
      document.execCommand(target.dataset.richCommand, false, null);
      syncRichEditors(target.closest("form") || document);
      return;
    }
    if (target?.dataset.richLink !== undefined) {
      const url = await showPrompt("請輸入連結網址");
      if (url) document.execCommand("createLink", false, url);
      syncRichEditors(target.closest("form") || document);
      return;
    }
    if (target?.dataset.richImagePick !== undefined) {
      target.closest(".rich-editor-field")?.querySelector("[data-rich-image-upload]")?.click();
      return;
    }
    if (helperDetail && target?.tagName !== "BUTTON") {
      markHelperArticleRead(helperDetail.dataset.helperDetail);
      helperDetail.classList.remove("is-unread");
      helperDetail.classList.add("is-read");
      if (!target) return;
    }
    if (target?.dataset.helperCategory !== undefined) {
      state.driverHelperCategory = target.dataset.helperCategory;
      render();
      return;
    }
    if (target?.dataset.mailTab) {
      state.mailTab = target.dataset.mailTab;
      render();
      return;
    }
    if (target?.dataset.hiringFilter) {
      state.hiringApplicationFilter = target.dataset.hiringFilter;
      render();
      return;
    }
    if (target?.dataset.hiringApplicationStatus) {
      const [id, status] = target.dataset.hiringApplicationStatus.split(":");
      await update("hiring_applications", id, {
        notification_status: status,
        notified_at: status === "notified" ? now() : null
      });
      render();
      return;
    }
    if (target?.dataset.action === "edit-onboarding-driver") {
      openModal("driver", target.dataset.id);
      return;
    }
    if (target?.dataset.serviceRecordDetail) {
      e.preventDefault();
      openServiceRecordDetail(target.dataset.serviceRecordDetail);
      return;
    }
    if (target?.dataset.printMailLabel) {
      const item = (state.data.mail_shipments || []).find((row) => row.id === target.dataset.printMailLabel);
      if (!item) {
        await showAlert("找不到這筆寄件紀錄。", "列印失敗");
        return;
      }
      const opened = printMailLabel(item);
      if (opened && !item.printed_at) {
        await update("mail_shipments", item.id, { printed_at: now() });
        render();
      }
      return;
    }
    if (target?.dataset.printMailSticker) {
      const item = (state.data.mail_shipments || []).find((row) => row.id === target.dataset.printMailSticker);
      if (!item) {
        await showAlert("找不到這筆寄件紀錄。", "列印失敗");
        return;
      }
      const opened = printMailSticker(item);
      if (opened && !item.printed_at) {
        await update("mail_shipments", item.id, { printed_at: now() });
        render();
      }
      return;
    }
    if (target?.dataset.action === "pick-maintenance-excel") {
      document.querySelector("[data-maintenance-excel-import]")?.click();
      return;
    }
    if (target?.dataset.action === "pick-dispatch-excel") {
      document.querySelector("[data-dispatch-excel-import]")?.click();
      return;
    }
    if (target?.dataset.action === "toggle-dispatch-filters") {
      state.dispatchFiltersOpen = !state.dispatchFiltersOpen;
      render();
      return;
    }
    if (target?.dataset.action === "dispatch-today") {
      state.dispatchAdminDateFilter = today();
      render();
      return;
    }
    if (target?.dataset.dispatchDateShift !== undefined) {
      state.dispatchDateFilter = shiftDate(state.dispatchDateFilter || today(), Number(target.dataset.dispatchDateShift));
      render();
      return;
    }
    if (target?.dataset.adminDispatchDateShift !== undefined) {
      const form = target.closest("form");
      applyAdminDispatchDate(shiftDate(form.elements.date.value || state.dispatchAdminDateFilter || today(), Number(target.dataset.adminDispatchDateShift)), form);
      return;
    }
    if (target?.dataset.dispatchDetail) {
      e.preventDefault();
      openDispatchDetail(target.dataset.dispatchDetail);
      return;
    }
    if (target?.dataset.openPlatform !== undefined) {
      e.preventDefault();
      openPlatformApp(target.dataset.openPlatform || "");
      return;
    }
    if (target?.dataset.dispatchComplete) {
      e.preventDefault();
      await update("dispatch_orders", target.dataset.dispatchComplete, { status: "completed", completed_at: now() });
      target.closest(".modal-backdrop")?.remove();
      render();
      return;
    }
    if (target?.dataset.insuranceRenewVehicle) {
      const vehicle = insuranceVehiclesForForm().find(row => row.id === target.dataset.insuranceRenewVehicle);
      if (!vehicle) return;
      const insuranceType = target.dataset.renewType;
      openModal("insuranceRequest", null, {
        ...insuranceCoverageDefaults(vehicle, insuranceType),
        vehicle_id: vehicle.id, plate_no: vehicle.plate_no, dealer_partner_id: vehicle.dealer_partner_id,
        insurance_type: insuranceType
      });
      return;
    }
    if (target?.dataset.modal) {
      e.preventDefault();
      if (["staffAnnouncement", "staffCalendarEvent"].includes(target.dataset.modal)) target.closest(".modal-backdrop")?.remove();
      openModal(target.dataset.modal, target.dataset.id);
      return;
    }
    if (target?.dataset.delete) {
      const [tableName, id] = target.dataset.delete.split(":");
      try {
        await remove(tableName, id);
        if (["staff_announcements", "staff_calendar_events", "vehicles"].includes(tableName) && !(state.data[tableName] || []).some(row => row.id === id)) target.closest(".modal-backdrop")?.remove();
      } catch(error) { await showAlert(error.message || error, "刪除失敗"); }
      return;
    }
    if (target?.dataset.closeModal !== undefined) {
      target.closest(".modal-backdrop").remove();
      return;
    }
    if (target?.dataset.calendarOpenDate) {
      openCalendarDay(target.dataset.calendarOpenDate);
      return;
    }
    if (!target && cellDate) {
      if (state.admin) openModal("calendarEvent", null, { event_date: cellDate, ...(e.target.closest(".fleet-maintenance-calendar") ? { event_type: "maintenance" } : {}) });
      else openCalendarDay(cellDate);
      return;
    }
    if (target.dataset.mode) {
      if (state.loginLoading) return;
      state.mode = target.dataset.mode;
      state.error = "";
      renderLogin();
    }
    if (target.dataset.previewFile) {
      openFilePreview(target.dataset.previewFile, target.dataset.previewName, target.dataset.previewType);
      return;
    }
    if (target.dataset.downloadFile) {
      try {
        target.disabled = true;
        await downloadFile(target.dataset.downloadFile, target.dataset.downloadName || "attachment");
      } catch (error) {
        await showAlert(error.message || error, "下載失敗");
      } finally {
        target.disabled = false;
      }
      return;
    }
    if (target.dataset.openFile) {
      try {
        target.disabled = true;
        await openFileInNewTab(target.dataset.openFile, target.dataset.openName || "attachment", target.dataset.openType || "");
      } catch (error) {
        await showAlert(error.message || error, "另開失敗");
      } finally {
        target.disabled = false;
      }
      return;
    }
    if (target.dataset.driverFileClear !== undefined) {
      const field = target.closest(".attachment-field");
      const status = field?.querySelector("[data-attachment-status]");
      const urlInput = field?.querySelector("[data-attachment-url]");
      const nameInput = field?.querySelector("[data-attachment-name]");
      if (urlInput) urlInput.value = "";
      if (nameInput) nameInput.value = "";
      if (status) status.textContent = "點選上傳";
      field?.querySelector(".driver-file-actions")?.replaceChildren();
      return;
    }
    if (target.dataset.driverPhotoClear !== undefined) {
      const field = target.closest(".driver-photo-upload-field");
      const hidden = field?.querySelector("[data-driver-photo-url]");
      const img = field?.querySelector(".driver-photo-stack img");
      const avatar = field?.querySelector(".avatar-fallback");
      const status = field?.querySelector("[data-driver-photo-status]");
      if (hidden) hidden.value = "";
      if (img) img.remove();
      if (avatar) avatar.style.display = "grid";
      if (status) status.textContent = "尚未上傳照片";
      target.style.display = "none";
      return;
    }
    if (target.dataset.driverMultiRemove !== undefined) {
      const field = target.closest(".attachment-field");
      const hidden = field?.querySelector("[data-multi-attachment-json]");
      const status = field?.querySelector("[data-attachment-status]");
      const list = field?.querySelector("[data-driver-multi-list]");
      const label = field?.querySelector("label")?.textContent || "檔案";
      let files = [];
      try { files = JSON.parse(hidden?.value || "[]"); } catch {}
      files.splice(Number(target.dataset.driverMultiRemove), 1);
      if (hidden) hidden.value = JSON.stringify(files);
      if (status) status.textContent = files.length ? `已上傳 ${files.length} 個檔案` : "可多選上傳";
      if (list) list.innerHTML = driverJsonFileLinks(files, label);
      return;
    }
    if (target.dataset.photoPreview !== undefined) {
      const img = target.querySelector("img");
      if (img?.src && img.style.display !== "none") {
        openFilePreview(img.src, `${target.dataset.photoName || "司機"}大頭貼`, "image/unknown");
      }
      return;
    }
    if (target.dataset.unlockSalary) {
      const input = await showPrompt("請輸入您的身分證字號，驗證通過後即可查看薪資單。", "", "薪資單驗證");
      const normalizedInput = String(input || "").trim().toUpperCase();
      const normalizedId = String(state.user?.national_id || "").trim().toUpperCase();
      if (!normalizedInput) return;
      if (normalizedInput === normalizedId) {
        state.unlockedSalaryPayments.add(target.dataset.unlockSalary);
        render();
      } else {
        await showAlert("身分證字號不正確，請確認後再試一次。", "驗證失敗");
      }
      return;
    }
    if (target.dataset.action === "logout") {
      state.user = null;
      state.partner = null;
      state.admin = false;
      state.adminProfile = null;
      state.apiSession = "";
      state.loginLoading = false;
      state.adminChatOpen = false;
      state.adminChatContactId = "";
      state.adminChatDraft = "";state.chatMentions=[];
      state.adminChatEmojiOpen = false;
      if (adminChatRefreshTimer) {
        clearInterval(adminChatRefreshTimer);
        adminChatRefreshTimer = null;
      }
      state.data = emptyData();
      state.view = "home";
      clearSession();
      render();
    }
    if (target.dataset.action === "toggle-admin-sidebar") {
      state.adminCollapsed = !state.adminCollapsed;
      localStorage.setItem("afide-admin-collapsed", String(state.adminCollapsed));
      render();
    }
    if (target.dataset.action === "toggle-admin-chat") {
      state.adminChatOpen = !state.adminChatOpen;
      state.adminChatEmojiOpen = false;
      state.adminChatMobileConversation = false;
      if (state.adminChatOpen) {
        if (!state.adminChatContactId) state.adminChatContactId = adminChatContacts()[0]?.id || "";
      }
      render();
      requestAnimationFrame(() => {
        const box = document.querySelector("[data-admin-chat-messages]");
        if (box) box.scrollTop = box.scrollHeight;
        if (!window.matchMedia("(max-width: 700px)").matches) document.querySelector("#adminChatForm input")?.focus();
      });
      if (state.adminChatOpen) {
        try {
          await loadAdminChat();
          if (!window.matchMedia("(max-width: 700px)").matches) await markAdminChatRead();
        } catch (error) {
          state.adminChatError = `即時通訊載入失敗：${error.message || error}`;
        }
        updateAdminChatDom();
      }
      return;
    }
    if (target.dataset.adminChatContactButton !== undefined) {
      state.adminChatContactId = target.dataset.adminChatContactButton || "";
      const selected=state.adminChatContactId;state.adminChatError="";
      state.adminChatMobileConversation = true;
      state.adminChatEmojiOpen = false;
      updateAdminChatDom();
      try {
        if (selected.startsWith("group:")) await loadAdminGroupConversation(selected);
        if(state.adminChatContactId!==selected)return;
        await markAdminChatRead(state.adminChatContactId);
      } catch (error) {
        if(state.adminChatContactId!==selected)return;
        state.adminChatError = `即時通訊載入失敗：${error.message || error}`;
      }
      updateAdminChatDom();
      requestAnimationFrame(() => {
        const box = document.querySelector("[data-admin-chat-messages]");
        if (box) box.scrollTop = box.scrollHeight;
        if (!window.matchMedia("(max-width: 700px)").matches) document.querySelector("#adminChatForm input")?.focus();
      });
      return;
    }
    if (target.dataset.action === "admin-chat-contacts") {
      state.adminChatMobileConversation = false;
      updateAdminChatDom();
      return;
    }
    if (target.dataset.action === "create-admin-chat-group") { openAdminChatGroupEditor(); return; }
    if (target.dataset.action === "admin-chat-group-members") {
      const group=(state.data.admin_chat_groups || []).find(group=>`group:${group.id}`===state.adminChatContactId);
      if (group) await showAlert((Array.isArray(group.member_ids)?group.member_ids:[]).map(id=>id===currentAdminChatId()?`${currentAdminChatName()}（我）`:adminChatContactName(id)).join("\n"),`${group.name} · ${(Array.isArray(group.member_ids)?group.member_ids:[]).length} 位成員`);
      return;
    }
    if (target.dataset.action === "admin-chat-group-history") {
      if (target.disabled) return;
      target.disabled=true;
      const box=document.querySelector('[data-admin-chat-messages]'), oldHeight=box?.scrollHeight || 0, oldTop=box?.scrollTop || 0;
      try { await loadAdminGroupConversation(state.adminChatContactId,true); updateAdminChatDom(); if(box)box.scrollTop=oldTop+box.scrollHeight-oldHeight; }
      catch(error) { await showAlert(String(error.message || error),"載入失敗"); }
      finally { target.disabled=false; }
      return;
    }
    if (target.dataset.action === "refresh-admin-chat") {
      try {
        await loadAdminChat();
        await markAdminChatRead();
      } catch (error) {
        state.adminChatError = `即時通訊更新失敗：${error.message || error}`;
      }
      updateAdminChatDom();
      return;
    }
    if (target.dataset.action === "toggle-admin-chat-emoji") {
      state.adminChatEmojiOpen = !state.adminChatEmojiOpen;
      render();
      return;
    }
    if (target.dataset.adminChatEmoji !== undefined) {
      state.adminChatDraft = `${state.adminChatDraft || ""}${target.dataset.adminChatEmoji}`;
      state.adminChatEmojiOpen = false;
      render();
      requestAnimationFrame(() => {
        const input = document.querySelector("#adminChatForm input");
        input?.focus();
        if (input) input.selectionStart = input.selectionEnd = input.value.length;
      });
      return;
    }
    if (target.dataset.vehicleView) {
      state.vehiclePage = 1;
      state.vehicleViewMode = target.dataset.vehicleView;
      localStorage.setItem("afide-vehicle-view-mode", state.vehicleViewMode);
      render();
      return;
    }
    if (target.dataset.servicePartAdd !== undefined) {
      const rows = target.closest(".service-parts-editor")?.querySelector("[data-service-parts-rows]");
      rows?.insertAdjacentHTML("beforeend", servicePartRow());
      collectServiceParts(target.closest("form"));
      return;
    }
    if (target.dataset.servicePartRemove !== undefined) {
      const editor = target.closest(".service-parts-editor");
      const row = target.closest("[data-service-part-row]");
      if (editor?.querySelectorAll("[data-service-part-row]").length > 1) row?.remove();
      else row?.querySelectorAll("input").forEach((input) => input.value = "");
      collectServiceParts(target.closest("form"));
      return;
    }
    if(target.dataset.action==='driver-flight-filters'){
      const panel=document.getElementById('driverFlightFilters');if(panel){panel.hidden=!panel.hidden;target.setAttribute('aria-expanded',String(!panel.hidden));}return;
    }
    if(target.dataset.action==='driver-refresh'&&state.user&&!state.admin&&!state.partner){
      if(state.view==='flights'){document.getElementById('flightSearchForm')?.requestSubmit();return;}
      target.disabled=true;target.setAttribute('aria-busy','true');
      try{if(state.view==='dispatchCenter')await refreshDispatchDay(true);else{await loadAll();render();}}catch(error){await showAlert(error.message,'重新整理失敗');}finally{target.disabled=false;target.removeAttribute('aria-busy');}return;
    }
    if (target.dataset.view) {
      if(target.dataset.view==="dispatchCenter")state.dispatchDateFilter=today();
      state.view = target.dataset.view;
      state.page = 1;
      render();
    }
    if (target.dataset.adminView) {
      if(state.adminView==='officeSpace'&&officeSpaceController?.hasUnsavedChanges()){if(!await officeSpaceController.close())return;disposeOfficeSpace();}
      const navigation=++adminNavigation;
      if (target.dataset.adminView === "vehicleLoans") workspaceReady.delete("vehicleLoans");
      if (!["home", "driverReporting", "driverRoster", "vehicleInspections", "heyPoints", "equipmentManagement", "boardManagement"].includes(target.dataset.adminView)) {
        try { await withAppLoading("正在載入功能資料", ()=>ensureAdminWorkspaceData(target.dataset.adminView)); }
        catch(error) { await showAlert(error.message || error, "載入失敗，請再試一次"); return; }
      }
      if(navigation!==adminNavigation)return;
      state.adminView = target.dataset.adminView;
      if(state.adminView==='officeSpace')window.scrollTo(0,0);
      if (state.adminView === "dispatchCenter") resetDispatchFilters();
      if (state.adminView!=="officeSpace" && window.matchMedia("(max-width: 1199px)").matches) {
        state.adminCollapsed = true;
        localStorage.setItem("afide-admin-collapsed", "true");
      }
      render();
      if (state.adminView === "storage" && !state.storageFiles.length) await loadStorageUsage();
      if (state.adminView === "loginHistory") await loadLoginHistory(1);
      if (state.adminView === "trafficMonitor" && !state.storageFiles.length) await loadStorageUsage();
      if (state.adminView === "satelliteMonitor" && !state.eupSnapshot && !state.eupLoading) await loadSatelliteSnapshot();
    }
    if (target.dataset.partnerView) {
      state.partnerView = target.dataset.partnerView;
      if (state.partnerView === "dispatchCenter") resetDispatchFilters();
      state.partnerCollapsed = true;
      render();
    }
    if (target.dataset.action === "toggle-partner-sidebar") {
      state.partnerCollapsed = !state.partnerCollapsed;
      render();
    }
    if (target.dataset.action === "clear-vehicle-search") {
      state.vehiclePage = 1;
      state.vehicleSearch = "";
      state.vehicleStatusFilter = "";
      state.vehicleRegionFilter = "";
      state.vehicleFuelFilter = "";
      state.vehicleDealerFilter = "";
      render();
    }
    if (target.dataset.action === "clear-vehicle-type-search") {
      state.vehicleTypeSearch = "";
      render();
    }
    if (target.dataset.action === "clear-bom-search") {
      state.bomSearch = "";
      state.bomSupplierFilter = "";
      state.bomStatusFilter = "";
      render();
    }
    if (target.dataset.action === "clear-driver-search") {
      state.driverSearch = "";
      render();
    }
    if (target.dataset.action === "clear-dispatch-search") {
      state.dispatchSearch = "";
      state.dispatchDriverFilter = "";
      state.dispatchTimeFilter = "";
      render();
      return;
    }
    if (target.dataset.action === "refresh-insurance") {
      e.preventDefault();
      try {
        await withAppLoading("正在重新整理保險資料", async () => {
          await loadAll();
        });
      } catch (error) {
        await showAlert(error.message || error, "重新整理失敗");
      }
      return;
    }
    if (target.dataset.action === "refresh-storage") {
      await withAppLoading("正在讀取儲存空間", async () => {
        await loadStorageUsage();
      });
      return;
    }
    if (target.dataset.action === "refresh-traffic-monitor") {
      await withAppLoading("正在更新流量監測", async () => {
        await loadAll();
        await loadStorageUsage();
      });
      return;
    }
    if (target.dataset.action === "refresh-satellite-monitor") {
      await loadSatelliteSnapshot();
      return;
    }
    const satelliteVehicleButton = target.closest("[data-satellite-refresh-car]");
    if (satelliteVehicleButton) {
      const carUnicode = satelliteVehicleButton.dataset.satelliteRefreshCar || "";
      if (!carUnicode) return;
      await loadSatelliteSnapshot({ carUnicode });
      return;
    }
    if (target.dataset.action === "clear-storage-filter") {
      state.storageSearch = "";
      state.storageFolderFilter = "";
      render();
    }
    if (target.dataset.storageFolder !== undefined) {
      state.storageFolderFilter = target.dataset.storageFolder;
      render();
    }
    if (target.dataset.action === "delete-storage-files") {
      const paths = Array.from(document.querySelectorAll("[data-storage-file]:checked")).map((input) => input.value);
      if (!paths.length) {
        await showAlert("請先選擇要刪除的檔案");
      } else if (await showConfirm(`確定要刪除選取的 ${paths.length} 個檔案嗎？刪除後無法復原。`)) {
        await storageRequest("delete", { paths });
        await loadStorageUsage();
      }
    }
    if (target.dataset.action === "clear-loan-search") {
      state.loanSearch = "";
      state.loanDateFilter = "";
      state.loanStatusFilter = "all";
      render();
    }
    if (target.dataset.driverFilter) {
      state.driverStatusFilter = target.dataset.driverFilter;
      render();
    }
    if (target.dataset.onboardingFilter) {
      state.onboardingFilter = target.dataset.onboardingFilter;
      render();
    }
    if (target.dataset.loginHistoryFilter !== undefined) {
      state.loginHistoryFilter = target.dataset.loginHistoryFilter;
      await loadLoginHistory(1);
    }
    if (target.dataset.loginHistoryOutcome !== undefined) { state.loginHistoryOutcome=target.dataset.loginHistoryOutcome; await loadLoginHistory(1); }
    if (target.dataset.loginHistoryPage) await loadLoginHistory(Number(target.dataset.loginHistoryPage));
    if (target.dataset.action === "refresh-login-history") {
      await loadLoginHistory(state.loginHistoryPage || 1);
    }
    if (target.dataset.action === "refresh-loans") {
      target.disabled = true;
      try {
        workspaceReady.delete("vehicleLoans");
        await ensureAdminWorkspaceData("vehicleLoans");
        render();
      } catch (error) {
        await showAlert(error.message, "重新整理失敗");
      } finally {
        target.disabled = false;
      }
      return;
    }
    if (target.dataset.loanScope) {
      state.loanHistoryScope = target.dataset.loanScope;
      render();
      return;
    }
    if (target.dataset.loanFilter !== undefined) {
      state.loanStatusFilter = target.dataset.loanFilter;
      render();
    }
    if (target.dataset.insuranceFilter !== undefined) {
      e.preventDefault();
      state.insuranceStatusFilter = target.dataset.insuranceFilter;
      render();
    }
    if (target.dataset.export) {
      exportExcel(target.dataset.export);
    }
    if (target.dataset.driverLogin) {
      await update("drivers", target.dataset.driverLogin, { login_enabled: target.checked });
      render();
    }
    if (target.dataset.lineTest) {
      try {
        const result = await apiRequest("push_line_message", {
          driver_id: target.dataset.lineTest,
          message: "Heycar 亞菲得 LINE 推播測試成功。"
        });
        await showAlert(linePushSummary(result), "LINE 測試推播");
      } catch (error) {
        await showAlert(error.message === "DRIVER_LINE_NOT_BOUND" ? "此司機尚未綁定 LINE。" : error.message || error, "LINE 測試失敗");
      }
      return;
    }
    if (target.dataset.vehicleFileRemove !== undefined) {
      const form = target.closest("form");
      const hidden = form?.querySelector("[data-vehicle-files-json]");
      if (!hidden || form.querySelector("[data-vehicle-document-upload]:disabled")) return;
      const files = JSON.parse(hidden.value);
      const index = Number(target.dataset.vehicleFileRemove);
      if (!Number.isInteger(index) || !files[index]) return;
      files.splice(index, 1);
      hidden.value = JSON.stringify(files);
      refreshVehicleFolderLists(form, files);
      return;
    }
    if (target.dataset.vehiclePickerOption !== undefined) {
      e.preventDefault();
      applyVehiclePickerSelection(vehiclePickerRoot(target), target.dataset.vehicleId);
      return;
    }
    if (target.dataset.driverHistoryOption !== undefined) {
      e.preventDefault();
      applyDriverHistorySelection(target.closest(".driver-history-picker"), target.dataset.driverId);
      return;
    }
    if (target.dataset.vehicleDriverAdd !== undefined) {
      const list = target.closest(".vehicle-driver-history-panel")?.querySelector("[data-vehicle-driver-history-list]");
      if (list) list.insertAdjacentHTML("beforeend", vehicleDriverHistoryRow({}, list.querySelectorAll("[data-vehicle-driver-row]").length));
      return;
    }
    if (target.dataset.vehicleDriverRemove !== undefined) {
      const list = target.closest("[data-vehicle-driver-history-list]");
      target.closest("[data-vehicle-driver-row]")?.remove();
      if (list && !list.querySelector("[data-vehicle-driver-row]")) list.insertAdjacentHTML("beforeend", vehicleDriverHistoryRow({}, 0));
      return;
    }
    if (target.dataset.page) {
      state.page = Number(target.dataset.page);
      render();
    }
    if (target.dataset.calendarMonth) {
      shiftCalendarMonth(Number(target.dataset.calendarMonth));
      render();
      return;
    }
    if (target.dataset.calendarDate) {
      if (state.admin) openModal("calendarEvent", null, { event_date: target.dataset.calendarDate, ...(target.hasAttribute("data-fleet-maintenance-day") ? { event_type: "maintenance" } : {}) });
      else openCalendarDay(target.dataset.calendarDate);
      return;
    }
    if (cellDate) {
      if (state.admin) openModal("calendarEvent", null, { event_date: cellDate, ...(e.target.closest(".fleet-maintenance-calendar") ? { event_type: "maintenance" } : {}) });
      else openCalendarDay(cellDate);
      return;
    }
    if (target.dataset.readAnn) {
      if (!isAnnouncementRead(target.dataset.readAnn)) {
        await insert("announcement_reads", { announcement_id: target.dataset.readAnn, driver_id: state.user.id });
      }
      if (state.view === "messagesCenter") state.messageReadFilter = "read";
      render();
    }
    if (target.dataset.taskStatus) {
      const [tableName, id, status] = target.dataset.taskStatus.split(":");
      if(tableName==='maintenance_notifications'&&status==='returned'){
        if (target.disabled) return;
        target.disabled = true;
        try {
          const reason = await showPrompt("請填寫取消原因，審核前原安排仍有效。","","申請取消保養");
          if (reason == null) return;
          if (!reason.trim()) { await showAlert("請填寫取消原因"); return; }
          if (!target.serviceCancelRequest || target.serviceCancelReason !== reason.trim()) {
            target.serviceCancelRequest = crypto.randomUUID();
            target.serviceCancelReason = reason.trim();
          }
          const item = state.data.maintenance_notifications.find(n=>n.id===id);
          const result = await apiRequest("driver_cancel_maintenance",{id,request_id:target.serviceCancelRequest,expected_updated_at:item?.updated_at??null,reason});
          Object.assign(item||{},result.notification);
          render();
          await showAlert("取消申請已送出，審核前原安排仍有效。","等待審核");
        } finally { target.disabled=false; }
        return;
      }
      if (tableName === "maintenance_notifications" && status === "completed" && !state.data.maintenance_notifications.find(row => row.id === id)?.batch_id) {
        window.HeycarBenefits.capture({api:apiRequest,purpose:"service",referenceId:id,title:"完成保養／維修回報",slots:window.HeycarBenefits.photoSlots,onSave:async(photos,odometer,work_order_missing)=>{const result=await apiRequest("complete_service_schedule",{id,odometer,photos,work_order_missing});Object.assign(state.data.maintenance_notifications.find(row=>row.id===id)||{},result.notification);window.HeycarServiceManagement?.invalidate();if(result.event?.id)Object.assign(state.data.calendar_events.find(row=>row.id===result.event.id)||{},result.event);render();}});return;
      }
      await update(tableName,id,{status});
      if (state.view === "messagesCenter" && tableName === "personal_messages" && status === "completed") state.messageReadFilter = "read";
      render();
    }
    if (target.dataset.insuranceStatus) {
      e.preventDefault();
      const [id, status] = target.dataset.insuranceStatus.split(":");
      const item = state.data.insurance_requests.find(row => row.id === id);
      if (!item || target.disabled) return;
      const dealer = state.partner?.partner_type === "dealer";
      const change = dealer && ["vehicle_dept_review", "addition_review"].includes(status);
      const patch = { status };
      const title = target.textContent.trim();
      target.disabled = true;
      try {
        if (change) {
          const reason = await showAppDialog({
            title: "更改需求", message: "想改什麼？請填寫變更內容，送出後會退回車輛部。",
            kind: "prompt", input: true, inputRequired: true, confirmText: "送出變更", showCancel: true
          });
          if (reason == null) return;
          patch.dealer_reply = reason.trim();
          if (!patch.dealer_reply || patch.dealer_reply.length > 1000) throw new Error("請填寫想改的內容（1 到 1,000 字）。");
        } else {
          const approving = dealer && ["stamping", "addition_stamping"].includes(status);
          const premium = insurancePremium(item.quote_amount);
          if (approving && !premium) throw new Error("此案件缺少保費，請先請車輛部退回保經補報價。");
          const message = approving ? `${item.plate_no} · 保費 ${premium}。確定同意此報價並送出？` : `${item.plate_no} · 確定執行「${title}」？`;
          if (!(await showConfirm(message, title))) return;
        }
        await update("insurance_requests", id, patch, { insurance_expected_updated_at: item.updated_at ?? null });
        render();
      } catch (error) {
        await showAlert(error.message || error, "無法更新案件");
      } finally {
        target.disabled = false;
      }
      return;
    }
    if (target.dataset.insuranceFileDelete) {
      e.preventDefault();
      const [id, key, index] = target.dataset.insuranceFileDelete.split(":");
      await deleteInsuranceFile(id, key, index);
      return;
    }
    if (target.dataset.messageFilter) {
      state.messageReadFilter = target.dataset.messageFilter;
      render();
    }
    if (target.dataset.loanDetail) {
      openLoanDetail(target.dataset.loanDetail);
      return;
    }
    if (target.dataset.loanAction) {
      const [id, action] = target.dataset.loanAction.split(":");
      if(target.disabled)return;
      const item=state.data.vehicle_loans.find(row=>row.id===id);if(!item)return;
      target.disabled=true;
      try {
        if(!await showConfirm(item.plate_no+" · "+(action==="approve"?"確認核准這次借車？":"確認車輛與鑰匙已歸還並結案？"),"確認租借操作"))return;
        const result=await apiRequest("vehicle_loan_action",{id,operation:action,expected_updated_at:item.updated_at??null});
        state.data.vehicle_loans=state.data.vehicle_loans.map(row=>row.id===id?result.data:row);render();
      }catch(error){await showAlert(error.message||error,"無法更新租借");}finally{target.disabled=false;}
      return;
    }
  });

  document.addEventListener("submit", async (e) => {
    if (e.target.id === "fleetReportSettingsSearch") {
      e.preventDefault();
      const query = new FormData(e.target).get("q");
      Object.assign(fleetOperationsState(), { settingsSearch: String(query || "").trim(), settingsDealer:String(new FormData(e.target).get("dealer")||""), settingsPage: 1 });
      render();
      return;
    }
    if (e.target.id === "fleetNoticeSearch") {
      e.preventDefault();
      const form = new FormData(e.target);
      Object.assign(fleetOperationsState(), { noticeQuery: String(form.get("q") || "").trim(), noticeStatus: form.get("status"), noticePage: 1 });
      render();
      return;
    }
    if (e.target.id === "fleetOpsSearch") {
      e.preventDefault();
      const form = new FormData(e.target);
      const view = fleetOperationsState();
      const previousStart = view.start;
      const previousEnd = view.end;
      Object.assign(view, { search: String(form.get("q") || "").trim(), page: 1, weekIndex: 0 });
      if (view.section === "idle") {
        view.latestWeek = false;
        if (view.mode === "range") {
          const start = String(form.get("start"));
          const end = String(form.get("end"));
          if (end < start || Date.parse(end) - Date.parse(start) >= 31 * 86400000) {
            await showAlert("請選擇最多 31 天的有效期間", "日期範圍");
            return;
          }
          Object.assign(view, { start, end, anchor: end });
        } else fleetIdlePeriod(view, view.mode, String(form.get("anchor") || view.anchor));
        if (view.start !== previousStart || view.end !== previousEnd || view.error) void loadFleetOperations();
      }
      render();
      return;
    }
    if (e.target.matches("[data-fleet-file-form]")) {
      e.preventDefault();
      const form = e.target;
      const data = new FormData(form);
      const file = data.get("file");
      if (!file?.size || file.size > 5242880) { await showAlert("請選擇 5 MB 以內的 PDF 或照片"); return; }
      const button = form.querySelector("button[type=submit]");
      if (button.disabled) return;
      button.disabled = true;
      try {
        const attachment = await readFleetAttachment(file);
        await apiRequest("save_fleet_file", { kind: form.dataset.kind, id: form.dataset.id,
          file_id: form.dataset.fileId, ...attachment, share: data.has("share") });
        if (form.dataset.kind === "fine") {
          form.closest(".modal-backdrop")?.remove();
          await openFleetFine(form.dataset.id);
        } else await loadFleetOperations();
      } catch (error) { await showAlert(error.message, "文件上傳失敗"); }
      finally { button.disabled = false; }
      return;
    }
    if (e.target.id === "fleetFineSearch") {
      e.preventDefault();
      const fields = new FormData(e.target);
      Object.assign(fleetFineState(), Object.fromEntries(["sort", "dealer", "status", "kind", "deadline", "selfDeadline"].map(key => [key, fields.get(key) || ""])),
        { search: String(fields.get("q") || "").trim(), page: 1 });
      render();
      return;
    }
    if (e.target.id === "adminChatGroupForm") { e.preventDefault(); await submitAdminChatGroup(e.target); return; }
    if (e.target.id === "hiringApplicationForm") {
      e.preventDefault(); await submitHiringApplication(e.target); return;
    }
    if (e.target.id === "loginForm") {
      e.preventDefault();
      if (state.loginLoading) return;
      await handleLogin(new FormData(e.target).get("login"));
    }
    if (e.target.id === "adminChatForm") {
      e.preventDefault();
      const form = e.target;
      if (form.dataset.sending) return;
      const message = String(new FormData(form).get("message") || "").trim();
      const receiverId = state.adminChatContactId || "";
      if (!message || !receiverId) return;
      form.dataset.sending="true";
      const sendButton=form.querySelector('[type="submit"]');
      sendButton.disabled=true;
      try {
        const isGroup=receiverId.startsWith("group:");
        const result = await apiRequest(isGroup ? "send_admin_group_message" : "send_admin_chat_message", {
          group_id:isGroup?receiverId.slice(6):undefined,
          mention_ids:isGroup?(state.chatMentions||[]).filter(id=>message.includes("@"+chatGivenName(id))):undefined,
          receiver_id: receiverId,
          receiver_name: adminChatContactName(receiverId),
          message
        });
        const key=isGroup?"admin_chat_group_messages":"admin_chat_messages";
        state.data[key] = [...new Map([...(state.data[key] || []),result.data].filter(Boolean).map(item=>[item.id,item])).values()];
        if (isGroup) { const group=(state.data.admin_chat_groups || []).find(group=>`group:${group.id}`===receiverId); if(group)group.last_message=result.data; }
        if (state.adminChatContactId===receiverId){state.adminChatDraft = "";state.chatMentions=[];state.chatMentions=[];document.querySelector("[data-chat-mentions]")?.remove();}
        state.adminChatEmojiOpen = false;
        state.adminChatError = "";
        if (state.adminChatContactId===receiverId) form.reset();
        updateAdminChatDom();
        requestAnimationFrame(() => {
          const box = document.querySelector("[data-admin-chat-messages]");
          if (box) box.scrollTop = box.scrollHeight;
          if (state.adminChatContactId===receiverId) document.querySelector("#adminChatForm input")?.focus();
        });
      } catch (error) {
        state.adminChatError = `訊息送出失敗：${error.message || error}`;
        updateAdminChatDom();
      } finally { delete form.dataset.sending; sendButton.disabled=false; }
      return;
    }
    if (e.target.id === "flightSearchForm") {
      const filters=e.target.querySelector('#driverFlightFilters');if(filters)filters.hidden=true;e.target.querySelector('[data-action="driver-flight-filters"]')?.setAttribute('aria-expanded','false');
      e.preventDefault();
      const data = new FormData(e.target);
      const query = String(data.get("flight") || "").trim();
      await loadFlights(
        query,
        String(data.get("date") || today()),
        String(data.get("flight_source") || "taoyuan")
      );
    }
    if (e.target.id === "driverSearchForm") {
      e.preventDefault();
      const data = new FormData(e.target);
      state.driverSearch = String(data.get("search") || "").trim();
      render();
    }
    if (e.target.id === "vehicleSearchForm") {
      e.preventDefault();
      clearTimeout(managementSearchTimer);
      applyManagementSearch(e.target);
    }
    if (e.target.matches(".dispatch-assign-form")) {
      e.preventDefault();
      const form = e.target;
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        await apiRequest("assign_dispatch_driver", { id: form.dataset.orderId, driver_id: new FormData(form).get("driver_id") });
        await loadAll();
        render();
      } catch (error) {
        await showAlert(error.message || "指派失敗，請重新整理後再試", "指派失敗");
      } finally { button.disabled = false; }
      return;
    }
    if (e.target.id === "dispatchSearchForm") {
      e.preventDefault();
      const data = new FormData(e.target);
      state.dispatchAdminDateFilter = String(data.get("date") || today());
      state.dispatchSearch = String(data.get("search") || "").trim();
      state.dispatchDriverFilter = String(data.get("driver") || "").trim();
      state.dispatchTimeFilter = String(data.get("time") || "").trim();
      render();
    }
    if (e.target.id === "vehicleTypeSearchForm") {
      e.preventDefault();
      const data = new FormData(e.target);
      state.vehicleTypeSearch = String(data.get("search") || "").trim();
      render();
    }
    if (e.target.id === "storageFilterForm") {
      e.preventDefault();
      const data = new FormData(e.target);
      state.storageSearch = String(data.get("search") || "").trim();
      state.storageFolderFilter = String(data.get("folder") || "");
      render();
    }
    if (e.target.id === "serviceSearchForm") {
      e.preventDefault();
      const data = new FormData(e.target);
      state.serviceSearch = String(data.get("search") || "");
      state.serviceTypeFilter = String(data.get("type") || "");
      state.serviceMonthFilter = String(data.get("month") || "");
      state.serviceVehicleFilter = String(data.get("vehicle") || "");
      render();
    }
    if (e.target.id === "bomSearchForm") {
      e.preventDefault();
      const data = new FormData(e.target);
      state.bomSearch = String(data.get("search") || "").trim();
      state.bomSupplierFilter = String(data.get("supplier") || "");
      state.bomStatusFilter = String(data.get("status") || "");
      render();
    }
    if (e.target.id === "loanSearchForm") {
      e.preventDefault();
      const data = new FormData(e.target);
      state.loanSearch = String(data.get("search") || "").trim();
      state.loanDateFilter = String(data.get("date") || "");
      render();
    }
  });

  document.addEventListener("input", (event) => {
    if (!event.target.matches("[data-chat-group-search]")) return;
    const query=event.target.value.trim().toLocaleLowerCase();
    event.target.closest("form").querySelectorAll("[data-group-person]").forEach(label=>{label.hidden=!label.dataset.groupPerson.toLocaleLowerCase().includes(query);});
  });

  document.addEventListener("keydown", async (e) => {
    const hiringTab = e.target.closest("[data-hiring-plan]");
    if (hiringTab && ["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) {
      e.preventDefault();
      const keys = ["salary","rental","lease"], index = keys.indexOf(hiringTab.dataset.hiringPlan);
      const next = e.key === "Home" ? 0 : e.key === "End" ? 2 : (index + (e.key === "ArrowRight" ? 1 : -1) + keys.length) % keys.length;
      selectHiringPlan(keys[next], true); return;
    }
    if (e.key === "Escape" && document.getElementById("hiringNav")?.classList.contains("is-open")) {
      document.querySelector("[data-hiring-menu]")?.click(); return;
    }
    const driverHistorySearch = e.target.closest("[data-driver-history-search]");
    if (driverHistorySearch && e.key === "Enter") {
      const firstOption = driverHistorySearch.closest(".driver-history-picker")?.querySelector("[data-driver-history-option]");
      if (firstOption) {
        e.preventDefault();
        applyDriverHistorySelection(driverHistorySearch.closest(".driver-history-picker"), firstOption.dataset.driverId);
      }
      return;
    }
    const vehicleSearch = e.target.closest("[data-vehicle-picker-search], [data-insurance-vehicle-search]");
    if (vehicleSearch && e.key === "Enter") {
      const root = vehiclePickerRoot(vehicleSearch);
      const firstOption = root?.querySelector("[data-vehicle-picker-option]");
      if (firstOption) {
        e.preventDefault();
        applyVehiclePickerSelection(root, firstOption.dataset.vehicleId);
      }
      return;
    }
    const serviceField = e.target.closest("[data-service-part-field]");
    if (!serviceField) return;
    const fieldName = serviceField.dataset.servicePartField;
    if (e.key !== "Enter" || !["part_no", "name"].includes(fieldName)) return;
    e.preventDefault();
    await showServicePartMatchDialog(serviceField.closest("[data-service-part-row]"), serviceField.closest("form"), serviceField.value);
  });

  function vehiclePickerRoot(element) {
    return element?.closest(".vehicle-plate-picker, .insurance-vehicle-picker");
  }

  function vehiclePickerSelect(root) {
    return root?.querySelector("[data-vehicle-plate-select], [data-insurance-vehicle]");
  }

  function vehiclePickerSearch(root) {
    return root?.querySelector("[data-vehicle-picker-search], [data-insurance-vehicle-search]");
  }

  function vehiclePickerSuggestions(root) {
    return root?.querySelector("[data-vehicle-picker-suggestions]");
  }

  function vehicleFromOption(option) {
    return (state.data.vehicles || []).find((vehicle) => String(vehicle.id) === String(option?.value)) || {};
  }

  function renderVehiclePickerSuggestions(input) {
    const root = vehiclePickerRoot(input);
    const selectBox = vehiclePickerSelect(root);
    const suggestions = vehiclePickerSuggestions(root);
    if (!root || !selectBox || !suggestions) return;
    const query = String(input.value || "").trim().toUpperCase();
    const options = Array.from(selectBox.options || []).slice(1);
    options.forEach((option) => {
      option.hidden = Boolean(query && !String(option.textContent || "").toUpperCase().includes(query));
    });
    if (!query) {
      suggestions.hidden = true;
      suggestions.innerHTML = "";
      return;
    }
    const matches = options
      .filter((option) => !option.hidden)
      .slice(0, 8);
    suggestions.hidden = !matches.length;
    suggestions.innerHTML = matches.length ? matches.map((option) => {
      const vehicle = vehicleFromOption(option);
      return `<button type="button" class="vehicle-picker-option" data-vehicle-picker-option data-vehicle-id="${escapeHtml(option.value)}">
        <strong>${escapeHtml(option.dataset.plate || vehicle.plate_no || option.textContent || "")}</strong>
        <small>${escapeHtml([vehicle.brand, vehicle.model, vehicleAssignedDriverLabel(vehicle)].filter(Boolean).join(" · ") || option.textContent || "")}</small>
      </button>`;
    }).join("") : "";
  }

  function applyVehiclePickerSelection(root, vehicleId) {
    const selectBox = vehiclePickerSelect(root);
    if (!selectBox || !vehicleId) return;
    selectBox.value = vehicleId;
    selectBox.dispatchEvent(new Event("change", { bubbles: true }));
    const option = selectBox.selectedOptions[0];
    const input = vehiclePickerSearch(root);
    if (input) input.value = option?.dataset.plate || "";
    const suggestions = vehiclePickerSuggestions(root);
    if (suggestions) {
      suggestions.hidden = true;
      suggestions.innerHTML = "";
    }
  }

  const originalDriverOptions=new WeakMap();
  function renderDriverHistorySuggestions(input) {
    const picker = input?.closest(".driver-history-picker");
    const suggestions = picker?.querySelector("[data-driver-history-suggestions]");
    const hidden = picker?.querySelector("[data-driver-history-id]");
    if (!picker || !suggestions) return;
    const query = String(input.value || "").trim().toLowerCase();
    if (hidden && input.dataset.selectedName && input.value !== input.dataset.selectedName) hidden.value = "";
    if (!query) {
      suggestions.hidden = true;
      suggestions.innerHTML = "";
      return;
    }
    const matches = selectableDrivers()
      .filter((driver) => [driver.name, driver.phone, driver.driver_code].some((value) => String(value || "").toLowerCase().includes(query)))
      .slice(0, 8);
    suggestions.hidden = !matches.length;
    suggestions.innerHTML = matches.map((driver) => `<button type="button" class="driver-picker-option" data-driver-history-option data-driver-id="${escapeHtml(driver.id)}">
      <strong>${escapeHtml(driver.name || "-")}</strong>
      <small>${escapeHtml([driver.phone, driver.region, partnerName(driver.dealer_partner_id)].filter(Boolean).join(" · "))}</small>
    </button>`).join("");
  }

  function applyDriverHistorySelection(picker, driverId) {
    const driver = (state.data.drivers || []).find((item) => String(item.id) === String(driverId));
    if (!picker || !driver) return;
    const hidden = picker.querySelector("[data-driver-history-id]");
    const input = picker.querySelector("[data-driver-history-search]");
    if (hidden) hidden.value = driver.id;
    if (input) {
      input.value = driver.name || "";
      input.dataset.selectedName = driver.name || "";
    }
    const suggestions = picker.querySelector("[data-driver-history-suggestions]");
    if (suggestions) {
      suggestions.hidden = true;
      suggestions.innerHTML = "";
    }
  }

  let managementSearchTimer;
  function applyManagementSearch(form,keepFocus=false){
    if(!form?.isConnected||!state.admin)return;
    const field=form.querySelector(form.id==='driverSearchForm'?'[name=search]':'[name=plate]'),value=field.value,start=field.selectionStart,end=field.selectionEnd,id=form.id;
    if(id==='driverSearchForm')state.driverSearch=value;else{const values=new FormData(form);state.vehiclePage=1;state.vehicleSearch=value;state.vehicleStatusFilter=String(values.get('status')||'');state.vehicleRegionFilter=String(values.get('region')||'');state.vehicleFuelFilter=String(values.get('fuel')||'');state.vehicleDealerFilter=String(values.get('dealer')||'');
      const results = document.getElementById('vehicleManagementResults');
      if (results) results.innerHTML = vehicleManagementResults();
      return;
    }
    render();if(keepFocus){const next=document.querySelector('#'+id+' [name='+field.name+']');if(next){next.focus({preventScroll:true});try{next.setSelectionRange(start,end);}catch{}}}
  }
  function queueManagementSearch(event){
    const field=event.target.closest('#driverSearchForm [name=search],#vehicleSearchForm [name=plate]');
    if(!field)return;
    clearTimeout(managementSearchTimer);
    if(event.isComposing)return;
    const form=field.form;
    if(form.id==='vehicleSearchForm'){
      applyManagementSearch(form);
      return;
    }
    managementSearchTimer=setTimeout(()=>applyManagementSearch(form,document.activeElement===field),180);
  }
  document.addEventListener('input',queueManagementSearch);
  document.addEventListener('compositionstart',event=>{if(event.target.closest('#driverSearchForm,#vehicleSearchForm'))clearTimeout(managementSearchTimer);});
  document.addEventListener('compositionend',queueManagementSearch);
  document.addEventListener('change',event=>{if(event.target.matches('#vehicleSearchForm select')){clearTimeout(managementSearchTimer);applyManagementSearch(event.target.form);}});

  document.addEventListener("input", (e) => {
    if (e.target.closest("[name='labor_cost'],[name='parts_cost'],[name='other_cost'],[name='tax_mode']")) {
      const form = e.target.closest("form");
      if (form) {
        const total = ["labor_cost", "parts_cost", "other_cost"].reduce((sum, key) => sum + Number(form.querySelector(`[name='${key}']`)?.value || 0), 0);
        const mode = form.querySelector("[name='tax_mode']:checked")?.value || "含稅";
        const gross = mode === "未稅" ? total + Math.round(total * .05) : total;
        const net = mode === "未稅" ? total : Math.round(gross / 1.05);
        const tax = gross - net;
        const hint = form.querySelector("[data-service-tax-preview]");
        if (hint) hint.textContent = `未稅 $${net.toLocaleString()}　稅額 $${tax.toLocaleString()}　含稅 $${gross.toLocaleString()}`;
      }
    }
    if (e.target.closest("#adminChatForm input[name='message']")) {
      state.adminChatDraft = e.target.value;paintChatMentions(e.target);
      return;
    }
    if (e.target.closest("[data-rich-editor]")) {
      syncRichEditors(e.target.closest("form") || document);
      return;
    }
    if (e.target.closest("[data-service-part-field]")) {
      const fieldName = e.target.closest("[data-service-part-field]").dataset.servicePartField;
      updateServicePartRow(e.target.closest("[data-service-part-row]"), e.target.closest("form"), { applyBom: fieldName === "part_no" });
      collectServiceParts(e.target.closest("form"));
      return;
    }
    const vehiclePickerSearch = e.target.closest("[data-vehicle-picker-search]");
    if (vehiclePickerSearch) {
      renderVehiclePickerSuggestions(vehiclePickerSearch);
      return;
    }
    const driverHistorySearch = e.target.closest("[data-driver-history-search]");
    if (driverHistorySearch) {
      renderDriverHistorySuggestions(driverHistorySearch);
      return;
    }
    const driverSelectSearch = e.target.closest("[data-driver-select-search]");
    if (driverSelectSearch) {
      const selectBox = driverSelectSearch.closest(".driver-select-picker")?.querySelector("[data-driver-select]");
      if (!selectBox || e.isComposing) return;
      if (!originalDriverOptions.has(selectBox)) originalDriverOptions.set(selectBox, [...selectBox.options]);
      const normalize = value => String(value || "").normalize("NFKC").trim().toLowerCase();
      const query = normalize(driverSelectSearch.value), selected = selectBox.value;
      selectBox.replaceChildren(...originalDriverOptions.get(selectBox).filter(option =>
        !option.value || option.value === selected || normalize(option.textContent).includes(query)));
      selectBox.value = selected;
      return;
    }
    const postalAddress = e.target.closest("[data-postal-address]");
    if (postalAddress) {
      const root = postalAddress.closest("form") || document;
      const postalInput = root.querySelector("[data-postal-code]");
      const zip = taiwanPostalCode(postalAddress.value);
      if (postalInput && zip && !postalInput.value) postalInput.value = zip;
      updateMailLabelPreview(root);
      return;
    }
    if (e.target.closest("[data-postal-code]")) {
      updateMailLabelPreview(e.target.closest("form") || document);
      return;
    }
    const search = e.target.closest("[data-insurance-vehicle-search]");
    if (!search) return;
    renderVehiclePickerSuggestions(search);
  });

  document.addEventListener("change", async event => {
    const control = event.target.closest("[data-report-visibility]");
    if (!control || !state.admin || !adminCan("vehicles") || !adminCan("fleetOperations")) return;
    const key = control.dataset.reportVisibility;
    if (!["show_idle_report", "show_maintenance_report"].includes(key)) return;
    const vehicle = state.data.vehicles.find(row => row.id === control.dataset.reportVehicle);
    if (!vehicle) return;
    const desired = control.checked;
    control.disabled = true;
    try {
      const { data } = await apiRequest("update", { table: "vehicles", id: vehicle.id, record: { [key]: desired, updated_at: now() } });
      const current = state.data.vehicles.find(row => row.id === vehicle.id);
      if (current) {
        current[key] = data[key];
        if (String(data.updated_at || "") > String(current.updated_at || "")) current.updated_at = data.updated_at;
      }
    } catch (error) {
      control.checked = vehicle[key] !== false;
      await showAlert(error.message, "更新報表設定失敗");
    } finally {
      control.disabled = false;
    }
  });

  document.addEventListener("change", event => {
    if (event.target.matches(".fleet-fine-filters select, #fleetFineSearch select[name=sort]")) {
      event.target.form?.requestSubmit();
    }
  });

  document.addEventListener("change", async (e) => {
    if (e.target.matches('select[name="event_type"]')) {
      const clock = e.target.form?.querySelector("[data-calendar-clock]");
      const slot = e.target.form?.querySelector("[data-calendar-slot]");
      if (clock && slot) {
        const scheduled = fleetServiceTypes.has(e.target.value);
        if (scheduled) {
          const value = clock.value.replace(/^(\d{2}:\d{2}):00(?:\.0+)?$/, "$1");
          slot.value = Array.from(slot.options).some(option => option.value === value) ? value : "";
        } else {
          clock.value = slot.value;
        }
        clock.disabled = clock.hidden = scheduled;
        slot.disabled = slot.hidden = !scheduled;
        (scheduled ? clock : slot).removeAttribute("id");
        (scheduled ? slot : clock).id = "calendarEventTime";
      }
    }
    if (e.target.matches("[data-fleet-calendar-month]")) {
      if (/^\d{4}-\d{2}$/.test(e.target.value)) {
        state.calendarMonth = e.target.value + "-01";
        render();
      }
      return;
    }
    if (e.target.matches("[data-fleet-calendar-vendor], [data-fleet-show-suggestions]")) {
      const view = fleetOperationsState();
      if (e.target.matches("[data-fleet-calendar-vendor]")) view.calendarVendor = e.target.value;
      else view.showSuggestions = e.target.checked;
      render();
      return;
    }
    if (e.target.matches("[data-fleet-import]")) {
      try { await previewFleetImport(e.target.files, e.target.dataset.fleetImport); }
      catch (error) { await showAlert(error.message, "無法讀取報表"); }
      finally { e.target.value = ""; }
      return;
    }
    if (e.target.matches('[data-staff-avatar-upload]') && e.target.files?.[0]) {
      const file = e.target.files[0];
      const form = e.target.closest("form");
      const status = form.querySelector('[data-staff-avatar-status]');
      const submit = form.querySelector('[type="submit"]');
      try {
        e.target.disabled = true;
        if (submit) submit.disabled = true;
        status.textContent = "正在處理照片…";
        if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size > 10*1024*1024) throw new Error("請選擇 10 MB 以內的 JPG、PNG 或 WebP 照片");
        const url = await compressStaffAvatar(file);
        form.querySelector('[name="avatar_url"]').value = url;
        form.querySelector('[name="avatar_name"]').value = file.name;
        form.querySelector('[data-staff-avatar-preview]').innerHTML = staffAvatar({ name: form.querySelector('[name="name"]').value, avatar_url: url });
        status.textContent = "照片已壓縮，儲存帳號後生效";
      } catch(error) { status.textContent = error.message || "照片處理失敗"; }
      finally { e.target.disabled = false; if (submit) submit.disabled = false; }
      return;
    }
    const adminChatContact = e.target.closest("[data-admin-chat-contact]");
    if (adminChatContact) {
      state.adminChatContactId = adminChatContact.value || "";
      state.adminChatEmojiOpen = false;
      try {
        await loadAdminChat();
        await markAdminChatRead(state.adminChatContactId);
      } catch (error) {
        state.adminChatError = `即時通訊載入失敗：${error.message || error}`;
      }
      updateAdminChatDom();
      requestAnimationFrame(() => {
        const box = document.querySelector("[data-admin-chat-messages]");
        if (box) box.scrollTop = box.scrollHeight;
      });
      return;
    }
    const richImageInput = e.target.closest("[data-rich-image-upload]");
    if (richImageInput?.files?.[0]) {
      await insertRichEditorUploadedImage(richImageInput);
      return;
    }
    const maintenanceExcelInput = e.target.closest("[data-maintenance-excel-import]");
    if (maintenanceExcelInput?.files?.[0]) {
      try {
        await importMaintenanceScheduleFile(maintenanceExcelInput.files[0]);
      } catch (error) {
        await showAlert(error.message || error, "匯入失敗");
      } finally {
        maintenanceExcelInput.value = "";
      }
      return;
    }
    const dispatchExcelInput = e.target.closest("[data-dispatch-excel-import]");
    if (dispatchExcelInput?.files?.[0]) {
      try {
        await withAppLoading("正在匯入派趟 Excel", async () => {
          await importDispatchExcelFile(dispatchExcelInput.files[0]);
        });
      } catch (error) {
        await showAlert(error.message || error, "匯入失敗");
      } finally {
        dispatchExcelInput.value = "";
      }
      return;
    }
    const dispatchDateInput = e.target.closest("[data-dispatch-date-input]");
    if (dispatchDateInput) {
      state.dispatchDateFilter = dispatchDateInput.value || today();
      render();
      return;
    }
    const adminDispatchDateInput = e.target.closest("[data-admin-dispatch-date-input]");
    if (adminDispatchDateInput) {
      applyAdminDispatchDate(adminDispatchDateInput.value || today(), adminDispatchDateInput.closest("form"));
      return;
    }
    const driverDealerFilter = e.target.closest("[data-driver-dealer-filter]");
    if (driverDealerFilter) {
      state.driverDealerFilter = driverDealerFilter.value || "";
      const search = document.querySelector('#driverSearchForm [name="search"]');
      if (search) state.driverSearch = search.value.trim();
      render();
      return;
    }
    const onboardingDealerFilter = e.target.closest("[data-onboarding-dealer-filter]");
    if (onboardingDealerFilter) {
      state.onboardingDealerFilter = onboardingDealerFilter.value || "";
      saveViewState();
      render();
      return;
    }
    const richSize = e.target.closest("[data-rich-size]");
    if (richSize) {
      document.execCommand("fontSize", false, richSize.value || "3");
      syncRichEditors(richSize.closest("form") || document);
      return;
    }
    const richColor = e.target.closest("[data-rich-color]");
    if (richColor) {
      document.execCommand("foreColor", false, richColor.value || "#182033");
      syncRichEditors(richColor.closest("form") || document);
      return;
    }
    const vehiclePlateSelect = e.target.closest("[data-vehicle-plate-select]");
    if (vehiclePlateSelect) {
      const form = vehiclePlateSelect.closest("form");
      const root = vehiclePickerRoot(vehiclePlateSelect);
      const option = vehiclePlateSelect.selectedOptions[0];
      const plateInput = form?.querySelector('[name="plate_no"]');
      if (plateInput) plateInput.value = option?.dataset.plate || "";
      const searchInput = vehiclePickerSearch(root);
      if (searchInput && option?.dataset.plate) searchInput.value = option.dataset.plate;
      syncMaintenanceDriverPicker(form, vehicleFromOption(option));
      return;
    }
    const mailRecipientSelect = e.target.closest("[data-mail-recipient-select]");
    if (mailRecipientSelect) {
      const form = mailRecipientSelect.closest("form");
      const recipient = (state.data.mail_recipients || []).find((item) => item.id === mailRecipientSelect.value);
      if (form && recipient) {
        ["company_name", "contact_name", "honorific", "phone", "postal_code", "address"].forEach((key) => {
          const inputEl = form.querySelector(`[name="${key}"]`);
          if (inputEl) inputEl.value = recipient[key] || "";
        });
        updateMailLabelPreview(form);
      }
      return;
    }
    const serviceVendorSelect = e.target.closest('select[name="vendor"]');
    if (serviceVendorSelect) {
      const form = serviceVendorSelect.closest("form");
      form?.querySelectorAll("[data-service-part-row]").forEach((row) => updateServicePartRow(row, form));
      collectServiceParts(form);
      return;
    }
    const insuranceVehicle = e.target.closest("[data-insurance-vehicle]");
    if (insuranceVehicle) {
      const option = insuranceVehicle.selectedOptions[0];
      const form = insuranceVehicle.closest("form");
      const root = vehiclePickerRoot(insuranceVehicle);
      form.querySelector('[name="plate_no"]').value = option?.dataset.plate || "";
      if (state.partner?.partner_type !== "dealer") form.querySelector('[name="dealer_partner_id"]').value = option?.dataset.dealer || "";
      if (form.dataset.insuranceNewQuote === "true") {
        const vehicle = insuranceVehiclesForForm().find(row => row.id === insuranceVehicle.value);
        const selectedCoverage = form.elements.insurance_type.value;
        const defaults = insuranceCoverageDefaults(vehicle, selectedCoverage.includes("+") ? "" : selectedCoverage);
        for (const name of insuranceCoverageFields) {
          const field = form.elements[name];
          const value = defaults[name] || "";
          if (value && field.tagName === "SELECT" && ![...field.options].some(option => option.value === value)) {
            field.add(new Option(value, value));
          }
          field.value = value;
        }
      }
      const searchInput = vehiclePickerSearch(root);
      if (searchInput && option?.dataset.plate) searchInput.value = option.dataset.plate;
      return;
    }
    const loginToggle = e.target.closest("[data-driver-login]");
    if (loginToggle) {
      await update("drivers", loginToggle.dataset.driverLogin, { login_enabled: loginToggle.checked });
      render();
      return;
    }
    const driverPickerCheckbox = e.target.closest(".driver-picker-option input");
    if (driverPickerCheckbox) {
      const picker = driverPickerCheckbox.closest(".driver-picker");
      const count = picker?.querySelectorAll('.driver-picker-option input:checked').length || 0;
      const countLabel = picker?.querySelector("[data-driver-picker-count]");
      if (countLabel) countLabel.textContent = count ? `已選擇 ${count} 位` : "尚未選擇";
      return;
    }
    const attachmentInput = e.target.closest("[data-attachment-upload]");
    const photoInput = e.target.closest("[data-driver-photo-upload]");
    if (photoInput?.files?.[0]) {
      const field = photoInput.closest(".driver-photo-upload-field");
      const hidden = field?.querySelector("[data-driver-photo-url]");
      const stack = field?.querySelector(".driver-photo-stack");
      const avatar = field?.querySelector(".avatar-fallback");
      const clearButton = field?.querySelector("[data-driver-photo-clear]");
      const status = field?.querySelector("[data-driver-photo-status]");
      try {
        photoInput.disabled = true;
        if (status) status.textContent = "照片壓縮中...";
        const dataUrl = await compressPhoto(photoInput.files[0]);
        if (hidden) hidden.value = dataUrl;
        let img = stack?.querySelector("img");
        if (!img && stack) {
          img = document.createElement("img");
          img.alt = "司機照片";
          stack.prepend(img);
        }
        if (img) img.src = dataUrl;
        if (avatar) avatar.style.display = "none";
        if (clearButton) clearButton.style.display = "";
        if (status) status.textContent = "已上傳照片，儲存後生效";
      } catch (error) {
        if (status) status.textContent = "照片處理失敗";
        await showAlert(error.message || error, "上傳失敗");
      } finally {
        photoInput.disabled = false;
      }
      return;
    }
    const insuranceCompanySelect = e.target.closest("[data-insurance-company-select]");
    if (insuranceCompanySelect) {
      const phone = insuranceCompanySelect.selectedOptions[0]?.dataset.phone || "";
      const form = insuranceCompanySelect.closest("form");
      if (insuranceCompanySelect.name === "voluntary_insurance_company" && phone) {
        const roadPhoneInput = form?.querySelector('[name="roadside_assistance_phone"]');
        if (roadPhoneInput) roadPhoneInput.value = phone;
      }
      return;
    }
    const vehicleDocumentInput = e.target.closest("[data-vehicle-document-upload]");
    if (vehicleDocumentInput?.files?.[0]) {
      const file = vehicleDocumentInput.files[0];
      const form = vehicleDocumentInput.closest("form");
      const category = vehicleDocumentInput.dataset.vehicleDocumentUpload;
      const label = vehicleDocumentLabels[category];
      const hidden = form?.querySelector("[data-vehicle-files-json]");
      if (!hidden || !label || form.dataset.saving === "true" || form.querySelector("[data-vehicle-document-upload]:disabled")) {
        vehicleDocumentInput.value = "";
        return;
      }
      const inputs = [...form.querySelectorAll("[data-vehicle-document-upload]")];
      const status = vehicleDocumentInput.closest(".vehicle-folder-section").querySelector("[data-attachment-status]");
      inputs.forEach(input => { input.disabled = true; });
      try {
        const customName = category === "other"
          ? String(await showPrompt("請輸入要顯示的文件名稱", file.name.replace(/\.[^.]+$/, ""), "命名其他文件") || "").trim().slice(0, 120)
          : "";
        if ((category === "other" && !customName) || !form.isConnected) return;
        status.textContent = "正在上傳…";
        const plate = form.elements.plate_no.value;
        const uploaded = await uploadVehicleDocument(file, plate, customName || label);
        if (!uploaded?.url) throw new Error("上傳服務未回傳檔案網址。");
        if (!form.isConnected) return;
        const name = customName || uploaded.name || file.name;
        if (category === "registration") {
          form.elements.registration_doc_url.disabled = false;
          form.elements.registration_doc_name.disabled = false;
          form.elements.registration_doc_url.value = uploaded.url;
          form.elements.registration_doc_name.value = name;
          form.querySelector("[data-folder-registration]").innerHTML = vehicleRegistrationLink(uploaded.url, name);
        } else {
          const files = JSON.parse(hidden.value);
          files.push({ url: uploaded.url, name, type: file.type, category });
          hidden.value = JSON.stringify(files);
          refreshVehicleFolderLists(form, files);
        }
        status.textContent = "已上傳，請按儲存套用。";
      } catch (error) {
        status.textContent = "上傳失敗";
        await showAlert(error.message || error, "上傳失敗");
      } finally {
        inputs.forEach(input => { input.disabled = false; });
        vehicleDocumentInput.value = "";
      }
      return;
    }
    if (attachmentInput?.files?.[0]) {
      const file = attachmentInput.files[0];
      const field = attachmentInput.closest(".attachment-field");
      const status = field?.querySelector("[data-attachment-status]");
      try {
        attachmentInput.disabled = true;
        if (status) status.textContent = "檔案上傳中...";
        const form = field?.closest("form");
        const ownerLabel = form?.querySelector('[name="plate_no"]')?.value
          || form?.querySelector('[name="name"]')?.value
          || [form?.querySelector('[name="brand"]')?.value, form?.querySelector('[name="model"]')?.value].filter(Boolean).join(" ")
          || "";
        const driverFolderKey = form?.querySelector('[name="phone"]')?.value || form?.querySelector('[name="id"]')?.value || ownerLabel;
        const isDriverDocument = Boolean(attachmentInput.dataset.driverDocument);
        const isPartnerLogo = attachmentInput.dataset.partnerLogoUpload !== undefined;
        const isVehicleRegistration = attachmentInput.dataset.vehicleRegistrationUpload !== undefined;
        const uploaded = isPartnerLogo
          ? await uploadPartnerLogo(file, ownerLabel)
          : isDriverDocument
          ? await uploadDriverDocument(file, ownerLabel, attachmentInput.dataset.documentLabel || "", driverFolderKey)
          : isVehicleRegistration
          ? await uploadVehicleDocument(file, ownerLabel, "行照")
          : await uploadAttachment(file, ownerLabel, attachmentInput.dataset.documentLabel || "");
        const url = typeof uploaded === "string" ? uploaded : uploaded.url;
        const name = typeof uploaded === "string" ? file.name : uploaded.name;
        field.querySelector("[data-attachment-url]").value = url;
        field.querySelector("[data-attachment-name]").value = name;
        if (status) status.textContent = `已附加：${name}`;
        const actions = field.querySelector(".driver-file-actions");
        if (actions && isDriverDocument) {
          actions.innerHTML = `<button class="soft-btn" type="button" data-preview-file="${escapeHtml(url)}" data-preview-name="${escapeHtml(name)}" data-preview-type="">查看</button><button class="danger-btn" type="button" data-driver-file-clear>刪除檔案</button>`;
        }
        if (attachmentInput.dataset.driverDocument === "license_file") await runDriverLicenseOcr(file, field);
      } catch (error) {
        if (status) status.textContent = "上傳失敗";
        await showAlert(error.message || error, "上傳失敗");
      } finally {
        attachmentInput.disabled = false;
      }
      return;
    }
    const driverMultiInput = e.target.closest("[data-driver-multi-document]");
    if (driverMultiInput?.files?.length) {
      const field = driverMultiInput.closest(".attachment-field");
      const hidden = field?.querySelector("[data-multi-attachment-json]");
      const status = field?.querySelector("[data-attachment-status]");
      let files = [];
      try { files = JSON.parse(hidden?.value || "[]"); } catch {}
      try {
        driverMultiInput.disabled = true;
        if (status) status.textContent = "檔案上傳中...";
        const form = field?.closest("form");
        const ownerLabel = form?.querySelector('[name="name"]')?.value || "";
        const driverFolderKey = form?.querySelector('[name="phone"]')?.value || ownerLabel;
        for (const file of Array.from(driverMultiInput.files)) {
          const uploaded = await uploadDriverDocument(file, ownerLabel, driverMultiInput.dataset.documentLabel || "", driverFolderKey);
          files.push({ url: uploaded.url || uploaded, name: uploaded.name || file.name, type: file.type });
        }
        hidden.value = JSON.stringify(files);
        if (status) status.textContent = `已上傳 ${files.length} 個檔案`;
        const list = field?.querySelector("[data-driver-multi-list]");
        const label = field?.querySelector("label")?.textContent || driverMultiInput.dataset.documentLabel || "檔案";
        if (list) list.innerHTML = driverJsonFileLinks(files, label);
      } catch (error) {
        if (status) status.textContent = "上傳失敗";
        await showAlert(error.message || error, "上傳失敗");
      } finally {
        driverMultiInput.disabled = false;
      }
      return;
    }
    const multiInput = e.target.closest("[data-multi-attachment-upload]");
    if (multiInput?.files?.length) {
      const field = multiInput.closest(".attachment-field");
      const hidden = field?.querySelector("[data-multi-attachment-json]");
      const status = field?.querySelector("[data-attachment-status]");
      let files = [];
      try { files = JSON.parse(hidden?.value || "[]"); } catch {}
      try {
        multiInput.disabled = true;
        if (status) status.textContent = "檔案上傳中...";
        const form = field?.closest("form");
        const plateNo = form?.querySelector('[name="plate_no"]')?.value || form?.querySelector('[name="name"]')?.value || "";
        for (const file of Array.from(multiInput.files)) {
          const uploaded = await uploadAttachment(file, plateNo, multiInput.dataset.documentLabel || "");
          files.push({ url: uploaded.url || uploaded, name: uploaded.name || file.name, type: file.type });
        }
        hidden.value = JSON.stringify(files);
        if (status) status.textContent = `已附加 ${files.length} 個檔案`;
        const list = field?.querySelector(".attachment-link");
        const label = field?.querySelector("label")?.textContent || multiInput.dataset.documentLabel || "檔案";
        if (list) list.innerHTML = jsonFileLinks(files, label);
      } catch (error) {
        if (status) status.textContent = "上傳失敗";
        await showAlert(error.message || error, "上傳失敗");
      } finally {
        multiInput.disabled = false;
      }
      return;
    }
  });

  document.addEventListener("input", (e) => {
    const search = e.target.closest("[data-driver-picker-search]");
    if (!search) return;
    const keyword = String(search.value || "").trim().toLowerCase();
    search.closest(".driver-picker")?.querySelectorAll("[data-driver-picker-option]").forEach((option) => {
      option.hidden = keyword && !String(option.dataset.searchText || "").includes(keyword);
    });
  });

  restoreSession();
  applyRequestedDriverView();
  if (isHiringPath()) {
    state.appLoading = true;
    renderHiringPage();
  } else if (state.apiSession || state.user || state.admin || state.partner) {
    state.appLoading = true;
    state.loadingText = "正在載入系統資料";
    renderBootLoading(state.loadingText);
  } else {
    renderLogin();
  }
  (async function boot() {
    try {
      if (isHiringPath()) {
        await loadPublicHiringPage();
      } else {
        await loadAll({ homeOnly: state.admin && !initialAdminView });
      }
      state.appLoading = false;
      state.loadingText = "";
      render();
      if (!isHiringPath() && !state.apiSession) await initLiffAutoLogin();
    } catch (err) {
      state.appLoading = false;
      state.loadingText = "";
      state.error = String(err.message || err).includes("登入已逾時") || String(err.message || err).includes("SESSION_EXPIRED") ? "" : (err.message || String(err));
      state.user = null;
      state.partner = null;
      state.admin = false;
      state.apiSession = "";
      state.data = hasApi ? emptyData() : localLoad();
      clearSession();
      render();
      if (!isHiringPath()) await initLiffAutoLogin();
    }
  })();
})();
