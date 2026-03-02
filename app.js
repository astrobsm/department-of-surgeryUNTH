// UNTH Surgery Academic Program 2026 - Application Logic
// All functions are global so HTML can reference them and they work together.

var deferredPrompt = null;
var newWorker = null;

// ========== HELPERS ==========
function parseDate(dateStr) {
  var parts = dateStr.split('/');
  return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
}

function formatDate(dateStr) {
  var d = parseDate(dateStr);
  var days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return days[d.getDay()] + ', ' + d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
}

function getMonthIndex(dateStr) {
  return parseInt(dateStr.split('/')[1], 10) - 1;
}

function isToday(dateStr) {
  var d = parseDate(dateStr);
  var now = new Date();
  return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
}

function isPast(dateStr) {
  var d = parseDate(dateStr);
  var now = new Date();
  now.setHours(0, 0, 0, 0);
  return d < now;
}

function getTypeClass(program) {
  var p = program.toLowerCase();
  if (p.indexOf('clinical conference') >= 0) return 'type-conference';
  if (p.indexOf('mmm') >= 0 || p.indexOf('vte') >= 0 || p.indexOf('morbidity') >= 0) return 'type-mmm';
  if (p.indexOf('radiology') >= 0) return 'type-radiology';
  if (p.indexOf('journal') >= 0) return 'type-journal';
  if (p.indexOf('forum') >= 0) return 'type-forum';
  if (p.indexOf('exclusive') >= 0) return 'type-exclusive';
  if (p.indexOf('holiday') >= 0 || p === 'n/a') return 'type-holiday';
  return 'type-other';
}

function getTypeLabel(program) {
  var p = program.toLowerCase();
  if (p.indexOf('clinical conference') >= 0) return 'Conference';
  if (p.indexOf('mmm') >= 0 || p.indexOf('vte') >= 0) return 'MMM/VTE';
  if (p.indexOf('morbidity') >= 0) return 'M&M';
  if (p.indexOf('radiology') >= 0) return 'Radiology';
  if (p.indexOf('journal') >= 0) return 'Journal Club';
  if (p.indexOf('forum') >= 0) return 'Forum';
  if (p.indexOf('exclusive') >= 0) return 'Part 1';
  if (p.indexOf('holiday') >= 0) return 'Holiday';
  if (p === 'n/a') return 'N/A';
  return 'Other';
}

function unitMatches(presentingUnit, unitFilter) {
  if (!unitFilter || unitFilter === 'all') return true;
  var aliases = UNIT_GROUPS[unitFilter];
  if (!aliases) return false;
  // Split compound presenting units (e.g. "General Surgery I/Neurosurgery II/Urology III")
  var parts = presentingUnit.split('/');
  for (var i = 0; i < parts.length; i++) {
    var part = parts[i].trim().toUpperCase();
    for (var j = 0; j < aliases.length; j++) {
      if (part === aliases[j].toUpperCase()) return true;
    }
  }
  return false;
}

function programTypeMatches(program, filter) {
  if (!filter || filter === 'all') return true;
  var p = program.toLowerCase();
  var f = filter.toLowerCase();
  return p.indexOf(f) >= 0;
}

// ========== CARD RENDERING ==========
function renderCard(entry, highlightName) {
  var typeClass = getTypeClass(entry.program);
  var typeLabel = getTypeLabel(entry.program);
  var todayCls = isToday(entry.date) ? ' today' : '';
  var pastCls = isPast(entry.date) ? ' past' : '';

  var coordText = entry.coordinators || 'N/A';
  if (highlightName) {
    var re = new RegExp('(' + highlightName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
    coordText = coordText.replace(re, '<span class="highlight">$1</span>');
  }

  return '<div class="program-card' + todayCls + pastCls + '">' +
    '<div class="program-card-header">' +
      '<span class="program-date">' + entry.day + ', ' + formatDate(entry.date) + '</span>' +
      '<span class="program-time">' + (entry.time || 'TBA') + '</span>' +
    '</div>' +
    '<span class="program-type ' + typeClass + '">' + typeLabel + '</span>' +
    '<div class="program-name">' + entry.program + '</div>' +
    '<div class="program-details">' +
      (entry.presentingUnit ? '<div class="program-detail"><span class="program-detail-label">Unit</span><span class="program-detail-value">' + entry.presentingUnit + '</span></div>' : '') +
      '<div class="program-detail"><span class="program-detail-label">Coordinator</span><span class="program-detail-value">' + coordText + '</span></div>' +
    '</div></div>';
}

// ========== SCHEDULE TAB ==========
function filterSchedule() {
  var progFilter = document.getElementById('programFilter').value;
  var monthFilter = document.getElementById('monthFilter').value;

  var filtered = ACADEMIC_DATA.filter(function(e) {
    if (!programTypeMatches(e.program, progFilter)) return false;
    if (monthFilter !== 'all' && getMonthIndex(e.date) !== parseInt(monthFilter, 10)) return false;
    return true;
  });

  var container = document.getElementById('scheduleList');
  var countEl = document.getElementById('programCount');
  countEl.textContent = filtered.length + ' program' + (filtered.length !== 1 ? 's' : '');

  if (filtered.length === 0) {
    container.innerHTML = '<div class="no-results"><div class="no-results-icon">📋</div><h3>No programs found</h3><p>Try changing the filters.</p></div>';
    return;
  }
  container.innerHTML = filtered.map(function(e) { return renderCard(e); }).join('');
}

// ========== MY UNIT TAB ==========
function filterUnitPrograms() {
  var unit = document.getElementById('unitSelect').value;
  var container = document.getElementById('unitList');
  var statsEl = document.getElementById('unitStats');

  if (!unit) {
    statsEl.style.display = 'none';
    container.innerHTML = '<div class="no-results"><div class="no-results-icon">🏥</div><h3>Select Your Unit</h3><p>Choose your surgical unit to view all assigned academic programs.</p></div>';
    return;
  }

  var filtered = ACADEMIC_DATA.filter(function(e) {
    return unitMatches(e.presentingUnit, unit);
  });

  var upcoming = filtered.filter(function(e) { return !isPast(e.date); });
  var nextDate = '-';
  if (upcoming.length > 0) {
    var nd = parseDate(upcoming[0].date);
    var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    nextDate = nd.getDate() + ' ' + months[nd.getMonth()];
  }

  document.getElementById('unitTotal').textContent = filtered.length;
  document.getElementById('unitUpcoming').textContent = upcoming.length;
  document.getElementById('unitNext').textContent = nextDate;
  statsEl.style.display = '';

  if (filtered.length === 0) {
    container.innerHTML = '<div class="no-results"><div class="no-results-icon">📋</div><h3>No programs found</h3><p>No programs assigned to this unit.</p></div>';
    return;
  }
  container.innerHTML = filtered.map(function(e) { return renderCard(e); }).join('');
}

// ========== COORDINATOR TAB ==========
function searchCoordinator(name) {
  if (!name || name.length < 2) return [];
  var q = name.toLowerCase().trim();
  return ACADEMIC_DATA.filter(function(e) {
    return e.coordinators.toLowerCase().indexOf(q) >= 0;
  });
}

function renderCoordResults(name) {
  var container = document.getElementById('coordResults');
  if (!name || name.length < 2) {
    container.innerHTML = '<div class="no-results"><div class="no-results-icon">🔍</div><h3>Find Your Schedule</h3><p>Enter a name (at least 2 characters) to find assigned programs.</p></div>';
    return;
  }
  var results = searchCoordinator(name);
  if (results.length === 0) {
    container.innerHTML = '<div class="no-results"><div class="no-results-icon">😕</div><h3>No matches</h3><p>No coordinator matching "' + name + '" found. Try a different spelling.</p></div>';
    return;
  }
  var html = '<div class="result-count">' + results.length + ' assignment' + (results.length !== 1 ? 's' : '') + ' for "' + name + '"</div>';
  html += results.map(function(e) { return renderCard(e, name); }).join('');
  container.innerHTML = html;
}

var coordTimer;
function onCoordSearchInput() {
  clearTimeout(coordTimer);
  coordTimer = setTimeout(function() {
    var val = document.getElementById('coordSearch').value.trim();
    renderCoordResults(val);
  }, 300);
}

function onCoordSelectChange() {
  var val = document.getElementById('coordSelect').value;
  if (val) {
    document.getElementById('coordSearch').value = val;
    renderCoordResults(val);
  }
}

// ========== TABS ==========
function switchTab(tabName) {
  var tabs = document.querySelectorAll('.nav-tab');
  var contents = document.querySelectorAll('.tab-content');
  for (var i = 0; i < tabs.length; i++) tabs[i].classList.remove('active');
  for (var i = 0; i < contents.length; i++) contents[i].classList.remove('active');

  // Find and activate the right tab button
  for (var i = 0; i < tabs.length; i++) {
    if (tabs[i].getAttribute('data-tab') === tabName) tabs[i].classList.add('active');
  }
  var target = document.getElementById('tab-' + tabName);
  if (target) target.classList.add('active');
}

// ========== STATS ==========
function renderStats() {
  var total = ACADEMIC_DATA.length;
  var upcoming = 0;
  var types = {};
  for (var i = 0; i < ACADEMIC_DATA.length; i++) {
    if (!isPast(ACADEMIC_DATA[i].date)) upcoming++;
    types[getTypeLabel(ACADEMIC_DATA[i].program)] = true;
  }
  document.getElementById('statTotal').textContent = total;
  document.getElementById('statUpcoming').textContent = upcoming;
  document.getElementById('statTypes').textContent = Object.keys(types).length;
}

// ========== POPULATE COORDINATOR DROPDOWN & DATALIST ==========
function populateCoordinators() {
  var select = document.getElementById('coordSelect');
  var datalist = document.getElementById('coordSuggestions');
  var html = '<option value="">-- Select coordinator --</option>';
  var dlHtml = '';
  for (var i = 0; i < ALL_COORDINATORS.length; i++) {
    html += '<option value="' + ALL_COORDINATORS[i] + '">' + ALL_COORDINATORS[i] + '</option>';
    dlHtml += '<option value="' + ALL_COORDINATORS[i] + '">';
  }
  select.innerHTML = html;
  if (datalist) datalist.innerHTML = dlHtml;
}

// ========== MONTH BUTTONS ==========
function setupMonthButtons() {
  var btns = document.querySelectorAll('.month-btn');
  var monthSelect = document.getElementById('monthFilter');
  for (var i = 0; i < btns.length; i++) {
    btns[i].addEventListener('click', (function(btn) {
      return function() {
        for (var j = 0; j < btns.length; j++) btns[j].classList.remove('active');
        btn.classList.add('active');
        monthSelect.value = btn.getAttribute('data-month');
        filterSchedule();
      };
    })(btns[i]));
  }

  // Auto-select current month
  var now = new Date();
  var cm = now.getMonth();
  for (var i = 0; i < btns.length; i++) {
    if (btns[i].getAttribute('data-month') === String(cm)) {
      btns[i].classList.add('active');
      monthSelect.value = String(cm);
      setTimeout(function() {
        btns[i] && btns[i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }, 100);
      break;
    }
  }
}

// ========== SERVICE WORKER ==========
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').then(function(reg) {
    reg.addEventListener('updatefound', function() {
      var nw = reg.installing;
      nw.addEventListener('statechange', function() {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          newWorker = nw;
          document.getElementById('updateBanner').classList.add('show');
        }
      });
    });
  });
  var refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', function() {
    if (!refreshing) { refreshing = true; window.location.reload(); }
  });
}

function applyUpdate() {
  if (newWorker) {
    newWorker.postMessage({ action: 'skipWaiting' });
  }
  document.getElementById('updateBanner').classList.remove('show');
}

function checkForUpdates() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistration().then(function(reg) {
      if (reg) reg.update();
    });
  }
}

// ========== INSTALL ==========
function setupInstall() {
  window.addEventListener('beforeinstallprompt', function(e) {
    e.preventDefault();
    deferredPrompt = e;
    setTimeout(function() {
      document.getElementById('installBanner').classList.add('show');
    }, 3000);
  });

  document.getElementById('installBtn').addEventListener('click', function() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function() {
      deferredPrompt = null;
      document.getElementById('installBanner').classList.remove('show');
    });
  });

  document.getElementById('installDismiss').addEventListener('click', function() {
    document.getElementById('installBanner').classList.remove('show');
  });

  window.addEventListener('appinstalled', function() {
    document.getElementById('installBanner').classList.remove('show');
    deferredPrompt = null;
  });
}

// ========== OFFLINE ==========
function setupOffline() {
  var badge = document.getElementById('offlineBadge');
  function update() {
    if (navigator.onLine) badge.classList.remove('show');
    else badge.classList.add('show');
  }
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
}

// ========== INIT ==========
function initApp() {
  // Tabs
  var tabs = document.querySelectorAll('.nav-tab');
  for (var i = 0; i < tabs.length; i++) {
    tabs[i].addEventListener('click', (function(tab) {
      return function() { switchTab(tab.getAttribute('data-tab')); };
    })(tabs[i]));
  }

  // Filters
  document.getElementById('programFilter').addEventListener('change', filterSchedule);
  document.getElementById('monthFilter').addEventListener('change', filterSchedule);
  document.getElementById('unitSelect').addEventListener('change', filterUnitPrograms);
  document.getElementById('coordSearch').addEventListener('input', onCoordSearchInput);
  document.getElementById('coordSelect').addEventListener('change', onCoordSelectChange);
  document.getElementById('updateBanner').addEventListener('click', applyUpdate);
  document.getElementById('checkUpdateBtn').addEventListener('click', checkForUpdates);

  // Populate
  populateCoordinators();
  setupMonthButtons();
  renderStats();
  filterSchedule();
  setupInstall();
  setupOffline();
  registerSW();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
