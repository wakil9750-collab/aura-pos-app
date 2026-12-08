/* Aura POS — stage 1
   Single-page app, no build step. Data is stored on the device (localStorage). */
(function () {
  'use strict';

  var KEY = 'aura-pos-v1';
  var CUR = 'ج.م';
  var memFallback = null;

  var store = null;
  var ui = {
    screen: 'pos',
    cart: [],
    cat: 'all',
    search: '',
    sheet: null,
    pin: '',
    loginUser: null,
    loginErr: '',
    setup: { step: 1, name: '', type: 'restaurant', pin: '' },
    productDraft: null,
    expense: { label: '', amount: '' },
    lastOrder: null
  };

  /* ---------- helpers ---------- */
  function uid(p) { return p + '_' + Math.random().toString(36).slice(2, 9); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hhmm(iso) { var d = new Date(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function num(n) { n = Math.round((Number(n) || 0) * 100) / 100; return n.toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function money(n) { return num(n) + ' ' + CUR; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); }
    catch (e) { memFallback = JSON.stringify(store); }
  }
  function load() {
    try { var raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; }
    catch (e) { try { return memFallback ? JSON.parse(memFallback) : null; } catch (e2) { return null; } }
  }

  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  /* ---------- seed data (fake) ---------- */
  function seedRestaurant() {
    var cats = [
      { id: 'c_hot', name: 'مشروبات ساخنة' },
      { id: 'c_cold', name: 'مشروبات باردة' },
      { id: 'c_food', name: 'ساندوتشات وأكل' },
      { id: 'c_sweet', name: 'حلويات' }
    ];
    var p = [
      ['قهوة تركي', 'c_hot', 35, 9, 120, 'كوب'],
      ['إسبريسو دوبل', 'c_hot', 45, 12, 100, 'كوب'],
      ['كابتشينو', 'c_hot', 65, 19, 80, 'كوب'],
      ['شاي بالنعناع', 'c_hot', 20, 4, 150, 'كوب'],
      ['نسكافيه', 'c_hot', 40, 11, 90, 'كوب'],
      ['عصير مانجو', 'c_cold', 55, 21, 60, 'كوب'],
      ['ليمون بالنعناع', 'c_cold', 40, 12, 70, 'كوب'],
      ['مياه معدنية', 'c_cold', 10, 4, 200, 'زجاجة'],
      ['بيبسي', 'c_cold', 25, 13, 90, 'زجاجة'],
      ['آيس كوفي', 'c_cold', 70, 24, 45, 'كوب'],
      ['ساندوتش دجاج', 'c_food', 85, 38, 40, 'ساندوتش'],
      ['برجر لحم', 'c_food', 120, 55, 30, 'ساندوتش'],
      ['توست جبنة', 'c_food', 45, 16, 50, 'ساندوتش'],
      ['كرواسون', 'c_sweet', 45, 18, 35, 'قطعة'],
      ['تشيز كيك', 'c_sweet', 70, 28, 25, 'قطعة'],
      ['براوني', 'c_sweet', 60, 22, 20, 'قطعة']
    ];
    return { cats: cats, products: p.map(function (r) { return { id: uid('p'), name: r[0], catId: r[1], price: r[2], cost: r[3], stock: r[4], unit: r[5], active: true }; }) };
  }

  function seedRetail() {
    var cats = [
      { id: 'c_groc', name: 'بقالة' },
      { id: 'c_drinks', name: 'مشروبات' },
      { id: 'c_snack', name: 'سناكس' },
      { id: 'c_clean', name: 'منظفات' }
    ];
    var p = [
      ['أرز مصري 1 كجم', 'c_groc', 38, 31, 60, 'كيس'],
      ['سكر 1 كجم', 'c_groc', 42, 35, 55, 'كيس'],
      ['زيت عافية 1 لتر', 'c_groc', 95, 82, 40, 'زجاجة'],
      ['مكرونة 400 جم', 'c_groc', 18, 13, 80, 'كيس'],
      ['دقيق فاخر 1 كجم', 'c_groc', 26, 20, 45, 'كيس'],
      ['بيبسي 330 مل', 'c_drinks', 15, 11, 120, 'علبة'],
      ['مياه 600 مل', 'c_drinks', 6, 3.5, 200, 'زجاجة'],
      ['عصير تفاح 1 لتر', 'c_drinks', 32, 25, 40, 'كرتونة'],
      ['شاي العروسة 100 فتلة', 'c_drinks', 65, 54, 30, 'علبة'],
      ['شيبسي كبير', 'c_snack', 15, 10, 90, 'كيس'],
      ['بسكويت شوكولاتة', 'c_snack', 20, 14, 70, 'كيس'],
      ['شوكولاتة 40 جم', 'c_snack', 25, 17, 50, 'قطعة'],
      ['صابون سائل 1 لتر', 'c_clean', 48, 36, 25, 'زجاجة'],
      ['كلور 1 لتر', 'c_clean', 22, 15, 35, 'زجاجة'],
      ['مناديل ورقية', 'c_clean', 30, 21, 40, 'علبة']
    ];
    return { cats: cats, products: p.map(function (r) { return { id: uid('p'), name: r[0], catId: r[1], price: r[2], cost: r[3], stock: r[4], unit: r[5], active: true }; }) };
  }

  function seedOrders(s) {
    var orders = [];
    var no = 0;
    function add(hour, mins, picks, method, table) {
      var lines = picks.map(function (pk) {
        var prod = s.products.find(function (x) { return x.name === pk[0]; });
        if (!prod) return null;
        return { pid: prod.id, name: prod.name, price: prod.price, qty: pk[1], cost: prod.cost };
      }).filter(Boolean);
      var sub = lines.reduce(function (a, l) { return a + l.price * l.qty; }, 0);
      var d = new Date(); d.setHours(hour, mins, 0, 0);
      no++;
      orders.push({
        id: uid('o'), no: no, at: d.toISOString(), lines: lines,
        subtotal: round2(sub), discount: 0, total: round2(sub), method: method,
        table: table || null, cashierId: 'u_owner', status: 'paid'
      });
    }
    var r = s.business && s.business.type === 'restaurant';
    if (r) {
      add(9, 20, [['قهوة تركي', 2], ['كرواسون', 1]], 'cash', '3');
      add(10, 5, [['كابتشينو', 2], ['تشيز كيك', 1]], 'card', '5');
      add(11, 40, [['ساندوتش دجاج', 1], ['بيبسي', 1]], 'cash', '2');
      add(12, 15, [['عصير مانجو', 2], ['برجر لحم', 1]], 'card', '7');
      add(13, 5, [['شاي بالنعناع', 3], ['توست جبنة', 2]], 'cash', null);
      add(14, 30, [['آيس كوفي', 1], ['براوني', 1]], 'cash', '1');
    } else {
      add(9, 35, [['أرز مصري 1 كجم', 2], ['سكر 1 كجم', 1]], 'cash', null);
      add(10, 50, [['بيبسي 330 مل', 6], ['شيبسي كبير', 3]], 'cash', null);
      add(12, 10, [['زيت عافية 1 لتر', 1], ['مكرونة 400 جم', 2]], 'card', null);
      add(13, 25, [['مناديل ورقية', 2], ['صابون سائل 1 لتر', 1]], 'cash', null);
      add(15, 5, [['شاي العروسة 100 فتلة', 1], ['مياه 600 مل', 4]], 'cash', null);
    }
    s.counter = no;
    return orders;
  }

  function buildStore(name, type) {
    var s = {
      version: 1,
      business: { name: name, type: type, currency: CUR, createdAt: new Date().toISOString() },
      users: [
        { id: 'u_owner', name: 'صاحب المحل', role: 'owner', pin: '1234' },
        { id: 'u_cashier', name: 'كاشير', role: 'cashier', pin: '1111' }
      ],
      session: null,
      categories: [],
      products: [],
      orders: [],
      expenses: [
        { id: uid('e'), at: new Date().toISOString(), label: 'إيجار اليوم', amount: type === 'restaurant' ? 350 : 200 }
      ],
      closings: [],
      counter: 0,
      createdAt: new Date().toISOString()
    };
    var seed = type === 'restaurant' ? seedRestaurant() : seedRetail();
    s.categories = seed.cats;
    s.products = seed.products;
    s.orders = seedOrders(s);
    return s;
  }

  /* ---------- derived ---------- */
  function session() {
    if (!store || !store.session) return null;
    return store.users.find(function (u) { return u.id === store.session.userId; }) || null;
  }
  function isOwner() { var u = session(); return !!u && u.role === 'owner'; }
  function products() { return store.products; }
  function prodById(id) { return store.products.find(function (p) { return p.id === id; }); }
  function catName(id) { var c = store.categories.find(function (x) { return x.id === id; }); return c ? c.name : 'بدون قسم'; }
  function todayOrders() { return store.orders.filter(function (o) { return dayKey(new Date(o.at)) === dayKey(); }); }
  function paidToday() { return todayOrders().filter(function (o) { return o.status === 'paid'; }); }
  function expensesToday() { return store.expenses.filter(function (e) { return dayKey(new Date(e.at)) === dayKey(); }); }
  function dayTotals() {
    var ords = paidToday();
    var revenue = ords.reduce(function (a, o) { return a + o.total; }, 0);
    var cogs = ords.reduce(function (a, o) { return a + o.lines.reduce(function (b, l) { return b + l.cost * l.qty; }, 0); }, 0);
    var exp = expensesToday().reduce(function (a, e) { return a + Number(e.amount || 0); }, 0);
    var cash = ords.filter(function (o) { return o.method === 'cash'; }).reduce(function (a, o) { return a + o.total; }, 0);
    var card = ords.filter(function (o) { return o.method === 'card'; }).reduce(function (a, o) { return a + o.total; }, 0);
    var items = {};
    ords.forEach(function (o) {
      o.lines.forEach(function (l) {
        items[l.name] = items[l.name] || { name: l.name, qty: 0, total: 0 };
        items[l.name].qty += l.qty;
        items[l.name].total += l.price * l.qty;
      });
    });
    var top = Object.values(items).sort(function (a, b) { return b.total - a.total; }).slice(0, 5);
    return {
      revenue: round2(revenue), cogs: round2(cogs), expenses: round2(exp),
      profit: round2(revenue - cogs - exp), orders: ords.length,
      avg: ords.length ? round2(revenue / ords.length) : 0,
      cash: round2(cash), card: round2(card), top: top
    };
  }
  function cartCount() { return ui.cart.reduce(function (a, c) { return a + c.qty; }, 0); }
  function cartSubtotal() {
    return round2(ui.cart.reduce(function (a, c) { var p = prodById(c.pid); return a + (p ? p.price * c.qty : 0); }, 0));
  }
  function cartQty(pid) { var l = ui.cart.find(function (c) { return c.pid === pid; }); return l ? l.qty : 0; }

  /* ---------- icons ---------- */
  var ICON = {
    pos: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
    products: '<svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/></svg>',
    orders: '<svg viewBox="0 0 24 24"><path d="M7 3h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-3-2V5a2 2 0 0 1 2-2z"/><path d="M9 8h6M9 12h6"/></svg>',
    closing: '<svg viewBox="0 0 24 24"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 15v-4M12 15V8M16 15v-6"/></svg>'
  };

  /* ---------- render: shell ---------- */
  function render() {
    var app = document.getElementById('app');
    var s = session();
    if (!store) { app.innerHTML = viewSetup(); return; }
    if (!s) { app.innerHTML = viewLogin(); return; }
    var nav = navItems(s);
    app.innerHTML =
      '<header class="topbar">' +
        '<div class="brand"><div class="logo">A</div><div class="who"><b>' + esc(store.business.name) + '</b>' +
        '<span>' + (store.business.type === 'restaurant' ? 'مطعم / كافيه' : 'محل تجاري') + ' · ' + esc(s.name) + '</span></div></div>' +
        '<div class="spacer"></div>' +
        '<button class="icon-btn" data-act="logout" title="خروج">⎋</button>' +
      '</header>' +
      '<main class="main">' + viewScreen() + '</main>' +
      '<nav class="nav">' + nav.map(function (n) {
        return '<a href="#" data-act="nav" data-screen="' + n.id + '" class="' + (ui.screen === n.id ? 'on' : '') + '">' + ICON[n.id] + '<span>' + n.label + '</span></a>';
      }).join('') + '</nav>' +
      (ui.screen === 'pos' ? cartBar() : '') +
      (ui.sheet ? viewSheet() : '');
  }

  function navItems(u) {
    var items = [{ id: 'pos', label: 'الكاشير' }, { id: 'products', label: 'الأصناف' }, { id: 'orders', label: 'الأوردرات' }];
    if (u.role === 'owner') items.push({ id: 'closing', label: 'التقفيل' });
    return items;
  }

  function viewScreen() {
    if (ui.screen === 'products') return viewProducts();
    if (ui.screen === 'orders') return viewOrders();
    if (ui.screen === 'closing') return viewClosing();
    return viewPos();
  }

  /* ---------- login ---------- */
  function viewLogin() {
    var users = store.users;
    var active = ui.loginUser || users[0].id;
    var u = users.find(function (x) { return x.id === active; }) || users[0];
    var dots = '';
    for (var i = 0; i < 4; i++) dots += '<i class="' + (i < ui.pin.length ? 'f' : '') + '"></i>';
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    return '<div class="gate">' +
      '<div class="logo-lg">A</div>' +
      '<h1>' + esc(store.business.name) + '</h1>' +
      '<p class="sub">ادخل رقمك السري عشان تبدأ الشغل</p>' +
      '<div class="switch-user">' + users.map(function (x) {
        return '<button data-act="pick-user" data-id="' + x.id + '" class="' + (x.id === u.id ? 'on' : '') + '">' + esc(x.name) + '</button>';
      }).join('') + '</div>' +
      '<div class="pin-dots">' + dots + '</div>' +
      '<div class="err">' + esc(ui.loginErr) + '</div>' +
      '<div class="keypad">' + keys.map(function (k) { return '<button data-act="pin" data-k="' + k + '">' + k + '</button>'; }).join('') +
        '<button class="fn" data-act="pin-clear">مسح</button>' +
        '<button data-act="pin" data-k="0">0</button>' +
        '<button class="fn" data-act="pin-del">⌫</button>' +
      '</div>' +
      '<p class="hint">بيانات تجريبية: <b>1234</b> لصاحب المحل، <b>1111</b> للكاشير</p>' +
    '</div>';
  }

  function doPin(k) {
    if (ui.pin.length >= 4) return;
    ui.pin += k;
    ui.loginErr = '';
    if (ui.pin.length === 4) setTimeout(tryLogin, 90);
    render();
  }
  function tryLogin() {
    var users = store.users;
    var active = ui.loginUser || users[0].id;
    var u = users.find(function (x) { return x.id === active; });
    if (u && u.pin === ui.pin) {
      store.session = { userId: u.id, at: new Date().toISOString() };
      ui.pin = ''; ui.loginErr = ''; ui.screen = u.role === 'owner' ? 'pos' : 'pos';
      save(); render(); return;
    }
    ui.pin = ''; ui.loginErr = 'الرقم غلط، جرب تاني'; render();
  }

  /* ---------- setup ---------- */
  function viewSetup() {
    var st = ui.setup;
    if (st.step === 1) {
      return '<div class="setup">' +
        '<h1>ابدأ مع Aura POS</h1>' +
        '<p class="lede">دقيقتين وتكون جاهز: اسم المحل، نوع البيزنس، ورقم سري للدخول. هنملا لك أصناف تجريبية تقدر تعدلها أو تمسحها.</p>' +
        '<label class="field"><span>اسم المحل</span><input class="input" id="biz-name" placeholder="مثال: كافيه النخيل" value="' + esc(st.name) + '"></label>' +
        '<div class="sec-title">نوع البيزنس</div>' +
        '<div class="types">' +
          '<button class="type ' + (st.type === 'restaurant' ? 'on' : '') + '" data-act="pick-type" data-type="restaurant"><span class="ico">☕</span><b>مطعم / كافيه</b><span>ترابيزات، طلبات صالة وتيك أواي، أصناف بمقاسات</span></button>' +
          '<button class="type ' + (st.type === 'retail' ? 'on' : '') + '" data-act="pick-type" data-type="retail"><span class="ico">🛍️</span><b>محل تجاري</b><span>باركود، وحدات، مخزون بالكمية وسعر بيع</span></button>' +
        '</div>' +
        '<div style="height:18px"></div>' +
        '<button class="btn primary lg block" data-act="setup-next">التالي</button>' +
        '<p class="tiny muted" style="margin-top:14px;line-height:1.7">الوضعين بيشتركوا في نفس المخزون والأصناف، والفرق في شكل شاشة الكاشير والترابيزات.</p>' +
      '</div>';
    }
    return '<div class="setup">' +
      '<h1>رقمك السري</h1>' +
      '<p class="lede">٤ أرقام تدخل بيها انت كصاحب المحل. الكاشير بياخد رقم لوحده (1111) وتقدر تغيره بعدين.</p>' +
      '<label class="field"><span>الرقم السري</span><input class="input num" id="owner-pin" inputmode="numeric" maxlength="4" placeholder="••••" value="' + esc(st.pin) + '"></label>' +
      '<button class="btn primary lg block" data-act="setup-create">إنشاء المحل</button>' +
      '<button class="btn ghost block" style="margin-top:8px" data-act="setup-back">رجوع</button>' +
    '</div>';
  }

  /* ---------- POS ---------- */
  function viewPos() {
    var isR = store.business.type === 'restaurant';
    var cats = '<button class="chip ' + (ui.cat === 'all' ? 'on' : '') + '" data-act="cat" data-id="all">الكل</button>' +
      store.categories.map(function (c) {
        return '<button class="chip ' + (ui.cat === c.id ? 'on' : '') + '" data-act="cat" data-id="' + c.id + '">' + esc(c.name) + '</button>';
      }).join('');
    var q = ui.search.trim().toLowerCase();
    var list = products().filter(function (p) {
      if (!p.active) return false;
      if (ui.cat !== 'all' && p.catId !== ui.cat) return false;
      if (q && p.name.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var grid = list.length ? list.map(function (p) {
      var qty = cartQty(p.id);
      var out = p.stock <= 0;
      return '<button class="tile ' + (out ? 'off' : '') + '" data-act="add" data-id="' + p.id + '">' +
        (qty ? '<span class="qty">' + qty + '</span>' : '') +
        '<span class="tstock">' + (out ? 'خلص' : num(p.stock)) + '</span>' +
        '<span class="tname">' + esc(p.name) + '</span>' +
        '<span class="tprice num">' + money(p.price) + '</span>' +
      '</button>';
    }).join('') : '<div class="empty">مفيش أصناف بالفلتر ده</div>';
    return '<section class="screen flush">' +
      '<div class="pos-cats"><div class="scroller">' + cats + '</div></div>' +
      '<div class="pos-search"><input class="input" id="pos-search" placeholder="' + (isR ? 'ابحث في الأصناف' : 'ابحث بالاسم') + '" value="' + esc(ui.search) + '"></div>' +
      '<div class="pos-grid">' + grid + '</div>' +
    '</section>';
  }

  function cartBar() {
    var n = cartCount();
    var total = cartSubtotal();
    return '<div class="cartbar ' + (n ? '' : 'zero') + '">' +
      '<div class="grow"><div class="small" style="color:#a8adbd">' + n + ' صنف في السلة</div>' +
      '<div class="b num" style="font-size:17px">' + money(total) + '</div></div>' +
      '<button class="cbtn" data-act="open-cart">عرض السلة</button>' +
    '</div>';
  }

  function viewCart() {
    var isR = store.business.type === 'restaurant';
    var lines = ui.cart.map(function (c) {
      var p = prodById(c.pid);
      if (!p) return '';
      return '<div class="line">' +
        '<div class="grow"><div class="b" style="font-size:14.5px">' + esc(p.name) + '</div>' +
        '<div class="tiny muted num">' + money(p.price) + ' × ' + c.qty + ' = ' + money(p.price * c.qty) + '</div></div>' +
        '<div class="step"><button data-act="dec" data-id="' + p.id + '">−</button><span class="num">' + c.qty + '</span><button data-act="inc" data-id="' + p.id + '">+</button></div>' +
      '</div>';
    }).join('') || '<div class="empty">السلة فاضية</div>';
    var sub = cartSubtotal();
    var disc = Number(ui.discount || 0);
    var total = Math.max(0, round2(sub - disc));
    return '<div class="sheet-wrap" data-act="close-sheet-bg">' +
      '<div class="sheet" data-stop="1">' +
        '<div class="sheet-head"><b class="grow">السلة (' + cartCount() + ')</b><button class="btn ghost" data-act="close-sheet">إغلاق</button></div>' +
        '<div class="sheet-body">' +
          (isR ? '<label class="field"><span>رقم الترابيزة (اختياري)</span><input class="input num" id="table-no" inputmode="numeric" placeholder="مثال: 5" value="' + esc(ui.table) + '"></label>' : '') +
          lines +
          '<label class="field" style="margin-top:14px"><span>خصم (بالجنيه)</span><input class="input num" id="discount" inputmode="decimal" placeholder="0" value="' + (ui.discount || '') + '"></label>' +
        '</div>' +
        '<div class="sheet-foot">' +
          '<div class="totals">' +
            '<div class="t"><span class="muted">المجموع</span><span class="num">' + money(sub) + '</span></div>' +
            (disc ? '<div class="t"><span class="muted">الخصم</span><span class="num">− ' + money(disc) + '</span></div>' : '') +
            '<div class="t grand"><span>الإجمالي</span><span class="num">' + money(total) + '</span></div>' +
          '</div>' +
          '<div class="row" style="margin-top:12px;gap:8px">' +
            '<button class="btn ok lg grow" data-act="pay" data-method="cash" ' + (cartCount() ? '' : 'disabled') + '>دفع كاش</button>' +
            '<button class="btn primary lg grow" data-act="pay" data-method="card" ' + (cartCount() ? '' : 'disabled') + '>دفع كارت</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function viewReceipt(order) {
    return '<div class="sheet-wrap" data-act="close-sheet-bg">' +
      '<div class="sheet" data-stop="1">' +
        '<div class="sheet-head"><b class="grow">تم الدفع</b><button class="btn ghost" data-act="new-order">أوردر جديد</button></div>' +
        '<div class="sheet-body">' +
          '<div class="receipt">' +
            '<div class="center b" style="font-size:16px">' + esc(store.business.name) + '</div>' +
            '<div class="center tiny muted">فاتورة رقم ' + order.no + ' · ' + hhmm(order.at) + '</div>' +
            '<div class="sep"></div>' +
            order.lines.map(function (l) {
              return '<div class="r"><span>' + esc(l.name) + ' × ' + l.qty + '</span><span class="num">' + money(l.price * l.qty) + '</span></div>';
            }).join('') +
            '<div class="sep"></div>' +
            (order.discount ? '<div class="r"><span>خصم</span><span class="num">− ' + money(order.discount) + '</span></div>' : '') +
            '<div class="r b"><span>الإجمالي</span><span class="num">' + money(order.total) + '</span></div>' +
            '<div class="r tiny muted"><span>طريقة الدفع</span><span>' + (order.method === 'cash' ? 'كاش' : 'كارت') + '</span></div>' +
            (order.table ? '<div class="r tiny muted"><span>الترابيزة</span><span>' + esc(order.table) + '</span></div>' : '') +
            '<div class="sep"></div>' +
            '<div class="center tiny muted">شكرًا لزيارتكم</div>' +
          '</div>' +
          '<button class="btn primary block" style="margin-top:12px" data-act="new-order">أوردر جديد</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  /* ---------- products ---------- */
  function viewProducts() {
    var q = ui.search.trim().toLowerCase();
    var list = products().filter(function (p) { return !q || p.name.toLowerCase().indexOf(q) !== -1; });
    var rows = list.map(function (p) {
      var low = p.stock <= 5;
      return '<button class="lrow" data-act="edit-product" data-id="' + p.id + '">' +
        '<div class="avatar">' + esc(p.name.slice(0, 1)) + '</div>' +
        '<div class="meta"><b>' + esc(p.name) + '</b><span>' + esc(catName(p.catId)) + ' · ' + num(p.stock) + ' ' + esc(p.unit || '') + '</span></div>' +
        '<div class="end"><b class="num">' + money(p.price) + '</b>' +
          (p.stock <= 0 ? '<div class="badge out">خلص</div>' : (low ? '<div class="badge low">مخزون قليل</div>' : '')) +
        '</div>' +
      '</button>';
    }).join('') || '<div class="empty">مفيش أصناف. اضغط "صنف جديد".</div>';
    return '<section class="screen">' +
      '<div class="row between" style="margin:2px 4px 10px">' +
        '<div><div class="b" style="font-size:17px">الأصناف والمخزون</div><div class="tiny muted">' + products().length + ' صنف · ' + products().filter(function (p) { return p.stock <= 5; }).length + ' محتاج توريد</div></div>' +
        '<button class="btn primary" data-act="new-product">+ صنف</button>' +
      '</div>' +
      '<input class="input" id="prod-search" placeholder="ابحث في الأصناف" value="' + esc(ui.search) + '" style="margin-bottom:10px">' +
      '<div class="list">' + rows + '</div>' +
    '</section>';
  }

  function viewProductForm(p) {
    var isNew = !p;
    p = p || { id: '', name: '', catId: store.categories[0] && store.categories[0].id, price: '', cost: '', stock: 0, unit: '', active: true };
    return '<div class="sheet-wrap" data-act="close-sheet-bg">' +
      '<div class="sheet" data-stop="1">' +
        '<div class="sheet-head"><b class="grow">' + (isNew ? 'صنف جديد' : 'تعديل الصنف') + '</b><button class="btn ghost" data-act="close-sheet">إغلاق</button></div>' +
        '<div class="sheet-body">' +
          '<label class="field"><span>الاسم</span><input class="input" id="pf-name" value="' + esc(p.name) + '"></label>' +
          '<label class="field"><span>القسم</span><select class="input" id="pf-cat">' + store.categories.map(function (c) {
            return '<option value="' + c.id + '" ' + (c.id === p.catId ? 'selected' : '') + '>' + esc(c.name) + '</option>';
          }).join('') + '</select></label>' +
          '<div class="row" style="gap:10px">' +
            '<label class="field grow"><span>سعر البيع</span><input class="input num" id="pf-price" inputmode="decimal" value="' + (p.price === '' ? '' : p.price) + '"></label>' +
            '<label class="field grow"><span>التكلفة</span><input class="input num" id="pf-cost" inputmode="decimal" value="' + (p.cost === '' ? '' : p.cost) + '"></label>' +
          '</div>' +
          '<div class="row" style="gap:10px">' +
            '<label class="field grow"><span>المخزون</span><input class="input num" id="pf-stock" inputmode="decimal" value="' + p.stock + '"></label>' +
            '<label class="field grow"><span>الوحدة</span><input class="input" id="pf-unit" value="' + esc(p.unit || '') + '" placeholder="كوب / كيس"></label>' +
          '</div>' +
          '<div class="tiny muted" style="line-height:1.7">التكلفة بتتحسب في تقفيل اليوم عشان تعرف الربح الحقيقي.</div>' +
        '</div>' +
        '<div class="sheet-foot">' +
          '<button class="btn primary lg block" data-act="save-product" data-id="' + esc(p.id) + '">حفظ</button>' +
          (isNew ? '' : '<button class="btn danger block" style="margin-top:8px" data-act="delete-product" data-id="' + esc(p.id) + '">حذف الصنف</button>') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  /* ---------- orders ---------- */
  function viewOrders() {
    var list = store.orders.slice().sort(function (a, b) { return new Date(b.at) - new Date(a.at); }).slice(0, 60);
    var rows = list.map(function (o) {
      var count = o.lines.reduce(function (a, l) { return a + l.qty; }, 0);
      return '<button class="lrow" data-act="open-order" data-id="' + o.id + '">' +
        '<div class="avatar num">' + o.no + '</div>' +
        '<div class="meta"><b>' + hhmm(o.at) + ' · ' + (o.method === 'cash' ? 'كاش' : 'كارت') + (o.table ? ' · ترابيزة ' + esc(o.table) : '') + '</b>' +
        '<span>' + count + ' قطعة · ' + o.lines.map(function (l) { return l.name; }).slice(0, 2).join('، ') + (o.lines.length > 2 ? '…' : '') + '</span></div>' +
        '<div class="end"><b class="num">' + money(o.total) + '</b>' +
          (o.status === 'refunded' ? '<div class="badge out">مرتجع</div>' : '') + '</div>' +
      '</button>';
    }).join('') || '<div class="empty">مفيش أوردرات لسه</div>';
    return '<section class="screen">' +
      '<div class="row between" style="margin:2px 4px 10px"><div><div class="b" style="font-size:17px">الأوردرات</div><div class="tiny muted">آخر ' + list.length + ' أوردر</div></div></div>' +
      '<div class="list">' + rows + '</div>' +
    '</section>';
  }

  function viewOrderSheet(o) {
    return '<div class="sheet-wrap" data-act="close-sheet-bg">' +
      '<div class="sheet" data-stop="1">' +
        '<div class="sheet-head"><b class="grow">أوردر رقم ' + o.no + '</b><button class="btn ghost" data-act="close-sheet">إغلاق</button></div>' +
        '<div class="sheet-body">' +
          '<div class="receipt">' +
            '<div class="center tiny muted">' + new Date(o.at).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) + '</div>' +
            '<div class="sep"></div>' +
            o.lines.map(function (l) {
              return '<div class="r"><span>' + esc(l.name) + ' × ' + l.qty + '</span><span class="num">' + money(l.price * l.qty) + '</span></div>';
            }).join('') +
            '<div class="sep"></div>' +
            (o.discount ? '<div class="r"><span>خصم</span><span class="num">− ' + money(o.discount) + '</span></div>' : '') +
            '<div class="r b"><span>الإجمالي</span><span class="num">' + money(o.total) + '</span></div>' +
            '<div class="r tiny muted"><span>الدفع</span><span>' + (o.method === 'cash' ? 'كاش' : 'كارت') + '</span></div>' +
            (o.status === 'refunded' ? '<div class="r tiny" style="color:#d92d20"><span>الحالة</span><span>مرتجع</span></div>' : '') +
          '</div>' +
        '</div>' +
        '<div class="sheet-foot">' +
          (o.status === 'paid' && isOwner() ? '<button class="btn danger block" data-act="refund" data-id="' + o.id + '">إلغاء الأوردر ومرتجع المخزون</button>' : '') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  /* ---------- closing ---------- */
  function viewClosing() {
    var t = dayTotals();
    var margin = t.revenue ? Math.round((t.profit / t.revenue) * 100) : 0;
    var closedToday = store.closings.find(function (c) { return c.day === dayKey(); });
    var maxTop = t.top.length ? t.top[0].total : 1;
    var expRows = expensesToday().map(function (e) {
      return '<div class="lrow"><div class="avatar">−</div><div class="meta"><b>' + esc(e.label) + '</b><span>' + hhmm(e.at) + '</span></div>' +
        '<div class="end"><b class="num">' + money(e.amount) + '</b></div></div>';
    }).join('') || '<div class="empty">مفيش مصاريف مسجلة النهاردة</div>';

    return '<section class="screen">' +
      '<div class="row between" style="margin:2px 4px 12px">' +
        '<div><div class="b" style="font-size:17px">تقفيل اليوم</div><div class="tiny muted">' + new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }) + '</div></div>' +
        (closedToday ? '<span class="badge ok">اتقفل</span>' : '<span class="badge low">مفتوح</span>') +
      '</div>' +

      '<div class="kpis">' +
        '<div class="kpi hero"><div class="k">إجمالي المبيعات</div><div class="v num">' + money(t.revenue) + '</div>' +
          '<div class="s num">' + t.orders + ' أوردر · متوسط الفاتورة ' + money(t.avg) + '</div></div>' +
        '<div class="kpi"><div class="k">تكلفة البضاعة</div><div class="v num">' + money(t.cogs) + '</div><div class="s">اللي اتصرف على الأصناف</div></div>' +
        '<div class="kpi"><div class="k">المصاريف</div><div class="v num">' + money(t.expenses) + '</div><div class="s">إيجار، فواتير، يوميات</div></div>' +
        '<div class="kpi ' + (t.profit >= 0 ? 'profit' : 'loss') + '" style="grid-column:1/-1"><div class="k">صافي الربح النهاردة</div>' +
          '<div class="v num">' + money(t.profit) + '</div><div class="s">هامش ' + margin + '% من المبيعات</div></div>' +
      '</div>' +

      '<div class="sec-title">طرق الدفع</div>' +
      '<div class="card pad"><div class="bars">' +
        bar('كاش', t.cash, t.revenue) + bar('كارت', t.card, t.revenue) +
      '</div></div>' +

      '<div class="sec-title">أكتر ٥ أصناف</div>' +
      '<div class="card pad">' + (t.top.length ? '<div class="bars">' + t.top.map(function (x) {
        return '<div class="bar"><div class="bl"><span>' + esc(x.name) + ' · ' + x.qty + '</span><span class="num b">' + money(x.total) + '</span></div>' +
          '<div class="track"><div class="fill" style="width:' + Math.max(4, Math.round((x.total / maxTop) * 100)) + '%"></div></div></div>';
      }).join('') + '</div>' : '<div class="empty">مفيش مبيعات لسه</div>') + '</div>' +

      '<div class="sec-title">مصاريف اليوم</div>' +
      '<div class="list">' + expRows + '</div>' +
      '<div class="card pad" style="margin-top:10px">' +
        '<div class="row" style="gap:8px">' +
          '<input class="input grow" id="exp-label" placeholder="نوع المصروف" value="' + esc(ui.expense.label) + '">' +
          '<input class="input num" id="exp-amount" placeholder="المبلغ" inputmode="decimal" style="width:110px" value="' + esc(ui.expense.amount) + '">' +
        '</div>' +
        '<button class="btn block" style="margin-top:8px" data-act="add-expense">+ إضافة مصروف</button>' +
      '</div>' +

      '<div style="height:16px"></div>' +
      (closedToday
        ? '<div class="card pad"><div class="b" style="margin-bottom:6px">اتقفل الساعة ' + hhmm(closedToday.at) + '</div>' +
          '<div class="tiny muted" style="line-height:1.8">مبيعات ' + money(closedToday.totals.revenue) + ' · ربح ' + money(closedToday.totals.profit) + '. أي أوردر جديد بعد كده بيتحسب في يوم جديد.</div></div>'
        : '<button class="btn primary lg block" data-act="close-day">تقفيل اليوم</button>') +

      (store.closings.length ? '<div class="sec-title">تقفيلات سابقة</div><div class="list">' + store.closings.slice().reverse().slice(0, 8).map(function (c) {
        return '<div class="lrow"><div class="avatar">✓</div><div class="meta"><b>' + c.day + '</b><span>' + c.totals.orders + ' أوردر</span></div>' +
          '<div class="end"><b class="num">' + money(c.totals.profit) + '</b><div class="tiny muted">ربح</div></div></div>';
      }).join('') + '</div>' : '') +
    '</section>';
  }

  function bar(label, value, total) {
    var pct = total ? Math.round((value / total) * 100) : 0;
    return '<div class="bar"><div class="bl"><span>' + label + ' · ' + pct + '%</span><span class="num b">' + money(value) + '</span></div>' +
      '<div class="track"><div class="fill" style="width:' + Math.max(2, pct) + '%"></div></div></div>';
  }

  /* ---------- sheets ---------- */
  function viewSheet() {
    if (ui.sheet === 'cart') return viewCart();
    if (ui.sheet === 'receipt') return viewReceipt(ui.lastOrder);
    if (ui.sheet === 'product') return viewProductForm(ui.productDraft);
    if (ui.sheet === 'order') return viewOrderSheet(ui.lastOrder);
    return '';
  }

  /* ---------- actions ---------- */
  function addToCart(id) {
    var p = prodById(id);
    if (!p) return;
    var inCart = cartQty(id);
    if (p.stock <= inCart) { toast('المخزون خلص: ' + p.name); return; }
    var line = ui.cart.find(function (c) { return c.pid === id; });
    if (line) line.qty++; else ui.cart.push({ pid: id, qty: 1 });
    render();
  }
  function changeQty(id, delta) {
    var line = ui.cart.find(function (c) { return c.pid === id; });
    if (!line) return;
    var p = prodById(id);
    if (delta > 0 && p && line.qty >= p.stock) { toast('المخزون خلص: ' + p.name); return; }
    line.qty += delta;
    if (line.qty <= 0) ui.cart = ui.cart.filter(function (c) { return c.pid !== id; });
    render();
  }
  function pay(method) {
    if (!ui.cart.length) return;
    var u = session();
    var lines = ui.cart.map(function (c) {
      var p = prodById(c.pid);
      return { pid: p.id, name: p.name, price: p.price, qty: c.qty, cost: p.cost };
    });
    var sub = round2(lines.reduce(function (a, l) { return a + l.price * l.qty; }, 0));
    var disc = Math.min(Number(ui.discount || 0) || 0, sub);
    var order = {
      id: uid('o'), no: (store.counter = (store.counter || 0) + 1), at: new Date().toISOString(),
      lines: lines, subtotal: sub, discount: round2(disc), total: round2(sub - disc),
      method: method, table: store.business.type === 'restaurant' ? (ui.table || null) : null,
      cashierId: u.id, status: 'paid'
    };
    lines.forEach(function (l) { var p = prodById(l.pid); if (p) p.stock = round2(p.stock - l.qty); });
    store.orders.push(order);
    ui.cart = []; ui.discount = ''; ui.table = ''; ui.lastOrder = order; ui.sheet = 'receipt';
    save(); render();
  }
  function refund(id) {
    var o = store.orders.find(function (x) { return x.id === id; });
    if (!o || o.status !== 'paid') return;
    o.lines.forEach(function (l) { var p = prodById(l.pid); if (p) p.stock = round2(p.stock + l.qty); });
    o.status = 'refunded';
    save(); ui.sheet = null; toast('تم الإلغاء ورجع المخزون'); render();
  }
  function saveProduct(id) {
    var name = (document.getElementById('pf-name') || {}).value || '';
    name = name.trim();
    if (!name) { toast('اكتب اسم الصنف'); return; }
    var price = Number((document.getElementById('pf-price') || {}).value || 0);
    var cost = Number((document.getElementById('pf-cost') || {}).value || 0);
    var stock = Number((document.getElementById('pf-stock') || {}).value || 0);
    var catId = (document.getElementById('pf-cat') || {}).value;
    var unit = ((document.getElementById('pf-unit') || {}).value || '').trim();
    if (id) {
      var p = prodById(id);
      p.name = name; p.price = round2(price); p.cost = round2(cost); p.stock = round2(stock); p.catId = catId; p.unit = unit;
    } else {
      store.products.push({ id: uid('p'), name: name, catId: catId, price: round2(price), cost: round2(cost), stock: round2(stock), unit: unit, active: true });
    }
    save(); ui.sheet = null; toast('تم الحفظ'); render();
  }
  function deleteProduct(id) {
    store.products = store.products.filter(function (p) { return p.id !== id; });
    ui.cart = ui.cart.filter(function (c) { return c.pid !== id; });
    save(); ui.sheet = null; toast('تم الحذف'); render();
  }
  function addExpense() {
    var label = ((document.getElementById('exp-label') || {}).value || '').trim();
    var amount = Number((document.getElementById('exp-amount') || {}).value || 0);
    if (!label || !amount) { toast('اكتب المصروف والمبلغ'); return; }
    store.expenses.push({ id: uid('e'), at: new Date().toISOString(), label: label, amount: round2(amount) });
    ui.expense = { label: '', amount: '' };
    save(); toast('تم تسجيل المصروف'); render();
  }
  function closeDay() {
    var t = dayTotals();
    store.closings.push({ id: uid('c'), day: dayKey(), at: new Date().toISOString(), totals: t, by: (session() || {}).id });
    save(); toast('تم تقفيل اليوم'); render();
  }
  function createStore() {
    var name = (document.getElementById('biz-name') || {}).value;
    if (name !== undefined) ui.setup.name = name;
    var pinEl = document.getElementById('owner-pin');
    var pin = pinEl ? pinEl.value : ui.setup.pin;
    if (!ui.setup.name.trim()) { toast('اكتب اسم المحل الأول'); return; }
    if (!/^\d{4}$/.test(String(pin || '').trim())) { toast('الرقم السري لازم ٤ أرقام'); return; }
    store = buildStore(ui.setup.name.trim(), ui.setup.type);
    store.users[0].pin = String(pin).trim();
    store.session = { userId: 'u_owner', at: new Date().toISOString() };
    save(); ui.screen = 'pos'; render();
    toast('جاهز! ابدأ البيع');
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act');
    var id = t.getAttribute('data-id');

    if (act === 'close-sheet-bg') {
      if (e.target.closest('[data-stop]') && !e.target.closest('[data-act="close-sheet"]')) return;
      ui.sheet = null; render(); return;
    }
    e.preventDefault();

    switch (act) {
      case 'nav': ui.screen = t.getAttribute('data-screen'); ui.search = ''; ui.sheet = null; render(); break;
      case 'logout': store.session = null; ui.pin = ''; save(); render(); break;
      case 'pick-user': ui.loginUser = id; ui.pin = ''; ui.loginErr = ''; render(); break;
      case 'pin': doPin(t.getAttribute('data-k')); break;
      case 'pin-del': ui.pin = ui.pin.slice(0, -1); render(); break;
      case 'pin-clear': ui.pin = ''; ui.loginErr = ''; render(); break;
      case 'pick-type':
        var nmEl = document.getElementById('biz-name');
        if (nmEl) ui.setup.name = nmEl.value;
        ui.setup.type = t.getAttribute('data-type'); render(); break;
      case 'setup-next':
        var nm = document.getElementById('biz-name');
        if (nm) ui.setup.name = nm.value;
        if (!ui.setup.name.trim()) { toast('اكتب اسم المحل'); return; }
        ui.setup.step = 2; render(); break;
      case 'setup-back': ui.setup.step = 1; render(); break;
      case 'setup-create': createStore(); break;
      case 'cat': ui.cat = id; render(); break;
      case 'add': addToCart(id); break;
      case 'inc': changeQty(id, 1); break;
      case 'dec': changeQty(id, -1); break;
      case 'open-cart': ui.sheet = 'cart'; render(); break;
      case 'close-sheet': ui.sheet = null; render(); break;
      case 'pay': pay(t.getAttribute('data-method')); break;
      case 'new-order': ui.sheet = null; ui.lastOrder = null; ui.screen = 'pos'; render(); break;
      case 'new-product': ui.productDraft = null; ui.sheet = 'product'; render(); break;
      case 'edit-product': ui.productDraft = prodById(id); ui.sheet = 'product'; render(); break;
      case 'save-product': saveProduct(id); break;
      case 'delete-product': deleteProduct(id); break;
      case 'open-order': ui.lastOrder = store.orders.find(function (o) { return o.id === id; }); ui.sheet = 'order'; render(); break;
      case 'refund': refund(id); break;
      case 'add-expense': addExpense(); break;
      case 'close-day': closeDay(); break;
    }
  });

  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.id === 'pos-search' || el.id === 'prod-search') {
      ui.search = el.value;
      var active = document.activeElement === el;
      render();
      var again = document.getElementById(el.id);
      if (again && active) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
      return;
    }
    if (el.id === 'biz-name') { ui.setup.name = el.value; return; }
    if (el.id === 'owner-pin') { ui.setup.pin = el.value; return; }
    if (el.id === 'discount') { ui.discount = el.value; }
    if (el.id === 'table-no') { ui.table = el.value; }
    if (el.id === 'exp-label') { ui.expense.label = el.value; }
    if (el.id === 'exp-amount') { ui.expense.amount = el.value; }
  });

  document.addEventListener('change', function (e) {
    if (e.target.id === 'discount' || e.target.id === 'table-no') { render(); }
  });

  /* ---------- boot ---------- */
  store = load();
  if (store && store.session) {
    var u = store.users.find(function (x) { return x.id === store.session.userId; });
    if (!u) store.session = null;
  }
  render();
})();
