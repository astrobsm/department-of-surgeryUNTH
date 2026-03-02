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

// ========== ADMIN SECTION ==========
var ADMIN_CODE = 'SURG2026';
var adminAuthenticated = false;
var pendingUploadData = null;

function adminAuthenticate() {
  var code = document.getElementById('adminCode').value.trim();
  var errorEl = document.getElementById('adminLoginError');
  if (code === ADMIN_CODE) {
    adminAuthenticated = true;
    document.getElementById('adminLogin').style.display = 'none';
    document.getElementById('adminPanel').style.display = 'block';
    errorEl.style.display = 'none';
    document.getElementById('adminCode').value = '';
    updateAdminInfo();
  } else {
    errorEl.style.display = 'block';
    document.getElementById('adminCode').value = '';
    document.getElementById('adminCode').focus();
  }
}

function adminLogout() {
  adminAuthenticated = false;
  document.getElementById('adminLogin').style.display = '';
  document.getElementById('adminPanel').style.display = 'none';
  cancelUpload();
}

function updateAdminInfo() {
  if (!adminAuthenticated) return;
  var data = getActiveData();
  var years = {};
  for (var i = 0; i < data.length; i++) {
    var y = data[i].date.split('/')[2];
    years[y] = (years[y] || 0) + 1;
  }
  var yearList = Object.keys(years).sort();
  document.getElementById('adminCurrentYear').textContent = yearList.join(', ') || '—';
  document.getElementById('adminCurrentCount').textContent = data.length;
  document.getElementById('adminDataSource').textContent = localStorage.getItem('unth_surgery_data') ? 'Uploaded (custom)' : 'Built-in (default)';
}

function downloadTemplate() {
  var headers = ['Day,Date,Time,Program,PresentingUnit,Coordinators'];
  var examples = [
    'Monday,12/01/2026,7:30AM,Part 1 Exclusive2,Part 1 RESIDENTS,Drs Dilibe/Mbadiwe',
    'Wednesday,14/01/2026,8:30AM,Clinical Conference,General Surgery I,Dr Ngene',
    'Thursday,15/01/2026,8:30AM,Morbidity/Mortality Meeting,Cardiothoracic Surgery I/Neurosurgery II/General Surgery I,Prof Ezomike/Dr Enemuo',
    'Tuesday,20/01/2026,8:00AM,Surgery/Radiology Meeting,Cardiothoracic Surgery I,Drs Echetabu/Ede/Nnadi',
    'Wednesday,28/01/2026,8:30AM,MMM3/VTE Audit,General Surgery I/Neurosurgery I/Urology I,Dr Ilo',
    'Monday,02/02/2026,7:30AM,Journal Club - General Surgery,All Residents,Dr Okolie'
  ];
  var csv = headers[0] + '\n' + examples.join('\n') + '\n';
  var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = 'program_template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseCSV(text) {
  var lines = text.split(/\r?\n/).filter(function(l) { return l.trim().length > 0; });
  if (lines.length < 2) return { error: 'CSV file is empty or has only headers.' };

  // Detect and skip header row
  var first = lines[0].toLowerCase();
  var startIndex = 0;
  if (first.indexOf('day') >= 0 && first.indexOf('date') >= 0) {
    startIndex = 1;
  }

  var entries = [];
  var errors = [];

  for (var i = startIndex; i < lines.length; i++) {
    var row = parseCSVLine(lines[i]);
    if (row.length < 6) {
      errors.push('Row ' + (i + 1) + ': Expected 6 columns, got ' + row.length);
      continue;
    }

    var day = row[0].trim();
    var date = row[1].trim();
    var time = row[2].trim();
    var program = row[3].trim();
    var unit = row[4].trim();
    var coordinators = row[5].trim();

    // Validate date format DD/MM/YYYY
    if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(date)) {
      errors.push('Row ' + (i + 1) + ': Invalid date format "' + date + '" (expected DD/MM/YYYY)');
      continue;
    }

    // Validate day name
    var validDays = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
    if (validDays.indexOf(day.toLowerCase()) < 0) {
      errors.push('Row ' + (i + 1) + ': Invalid day "' + day + '"');
      continue;
    }

    if (!program) {
      errors.push('Row ' + (i + 1) + ': Program name is empty');
      continue;
    }

    entries.push({
      day: day,
      date: date,
      time: time || 'TBA',
      program: program,
      presentingUnit: unit,
      coordinators: coordinators || 'N/A'
    });
  }

  return { entries: entries, errors: errors };
}

// Handle CSV fields that may contain commas inside quotes
function parseCSVLine(line) {
  var result = [];
  var current = '';
  var inQuotes = false;
  for (var i = 0; i < line.length; i++) {
    var ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

function handleFileSelect(event) {
  var file = event.target.files[0];
  if (!file) return;
  processFile(file);
}

function processFile(file) {
  if (!file.name.toLowerCase().endsWith('.csv')) {
    showAdminStatus('Please upload a CSV file (.csv)', 'error');
    return;
  }

  var reader = new FileReader();
  reader.onload = function(e) {
    var text = e.target.result;
    var result = parseCSV(text);

    if (result.error) {
      showAdminStatus(result.error, 'error');
      return;
    }

    if (result.entries.length === 0) {
      showAdminStatus('No valid entries found in the CSV file.' + (result.errors.length > 0 ? '<br>' + result.errors.slice(0, 5).join('<br>') : ''), 'error');
      return;
    }

    pendingUploadData = result.entries;
    showPreview(result);
  };
  reader.readAsText(file);
}

function showPreview(result) {
  var previewEl = document.getElementById('adminPreview');
  var statsEl = document.getElementById('adminPreviewStats');
  var sampleEl = document.getElementById('adminPreviewSample');
  var errorsEl = document.getElementById('adminPreviewErrors');

  // Compute stats
  var years = {};
  var types = {};
  var units = {};
  for (var i = 0; i < result.entries.length; i++) {
    var e = result.entries[i];
    var y = e.date.split('/')[2];
    years[y] = (years[y] || 0) + 1;
    types[getTypeLabel(e.program)] = true;
    if (e.presentingUnit) units[e.presentingUnit] = true;
  }
  var yearStr = Object.keys(years).join(', ');

  var html = '<div class="admin-preview-stat"><span class="admin-preview-stat-label">Entries found</span><span class="admin-preview-stat-value">' + result.entries.length + '</span></div>';
  html += '<div class="admin-preview-stat"><span class="admin-preview-stat-label">Year(s)</span><span class="admin-preview-stat-value">' + yearStr + '</span></div>';
  html += '<div class="admin-preview-stat"><span class="admin-preview-stat-label">Program types</span><span class="admin-preview-stat-value">' + Object.keys(types).length + '</span></div>';
  html += '<div class="admin-preview-stat"><span class="admin-preview-stat-label">Unique units</span><span class="admin-preview-stat-value">' + Object.keys(units).length + '</span></div>';
  statsEl.innerHTML = html;

  // Sample first 3 entries
  var sampleHtml = '<div class="admin-preview-sample"><h4>First 3 entries (preview)</h4>';
  for (var j = 0; j < Math.min(3, result.entries.length); j++) {
    var s = result.entries[j];
    sampleHtml += '<div class="admin-preview-entry">' + s.day + ' ' + s.date + ' — ' + s.program + ' — ' + s.presentingUnit + '</div>';
  }
  sampleHtml += '</div>';
  sampleEl.innerHTML = sampleHtml;

  // Errors
  if (result.errors.length > 0) {
    errorsEl.style.display = 'block';
    errorsEl.innerHTML = '⚠️ ' + result.errors.length + ' row(s) skipped:<br>' + result.errors.slice(0, 5).join('<br>') + (result.errors.length > 5 ? '<br>...and ' + (result.errors.length - 5) + ' more' : '');
  } else {
    errorsEl.style.display = 'none';
  }

  previewEl.style.display = 'block';
}

function cancelUpload() {
  pendingUploadData = null;
  document.getElementById('adminPreview').style.display = 'none';
  document.getElementById('adminStatus').style.display = 'none';
  document.getElementById('adminFileInput').value = '';
}

function confirmUpload() {
  if (!pendingUploadData || pendingUploadData.length === 0) return;

  // Save to localStorage
  var dataToSave = {
    uploadedAt: new Date().toISOString(),
    entries: pendingUploadData
  };
  try {
    localStorage.setItem('unth_surgery_data', JSON.stringify(dataToSave));
  } catch (e) {
    showAdminStatus('Failed to save data. Storage may be full.', 'error');
    return;
  }

  // Rebuild active data and refresh app
  loadActiveData();
  rebuildDerivedData();
  refreshAllViews();
  updateAdminInfo();

  var count = pendingUploadData.length;
  pendingUploadData = null;
  document.getElementById('adminPreview').style.display = 'none';
  document.getElementById('adminFileInput').value = '';

  showAdminStatus('✅ Successfully uploaded ' + count + ' program entries! Previous data has been replaced.', 'success');
}

function resetToDefault() {
  if (!confirm('Are you sure you want to reset to the built-in 2026 program data? Any uploaded custom data will be deleted.')) return;

  localStorage.removeItem('unth_surgery_data');
  loadActiveData();
  rebuildDerivedData();
  refreshAllViews();
  updateAdminInfo();
  cancelUpload();

  showAdminStatus('🔄 Data reset to the built-in 2026 program.', 'success');
}

function showAdminStatus(message, type) {
  var el = document.getElementById('adminStatus');
  el.innerHTML = '<div class="admin-status-' + type + '">' + message + '</div>';
  el.style.display = 'block';
  setTimeout(function() {
    el.style.display = 'none';
  }, 8000);
}

// Drag & drop support
function setupAdminDropZone() {
  var zone = document.getElementById('adminDropZone');
  if (!zone) return;

  zone.addEventListener('dragover', function(e) {
    e.preventDefault();
    zone.classList.add('dragover');
  });
  zone.addEventListener('dragleave', function() {
    zone.classList.remove('dragover');
  });
  zone.addEventListener('drop', function(e) {
    e.preventDefault();
    zone.classList.remove('dragover');
    var files = e.dataTransfer.files;
    if (files.length > 0) processFile(files[0]);
  });
}

// Enter key support for admin login
function setupAdminKeyboard() {
  var input = document.getElementById('adminCode');
  if (input) {
    input.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') adminAuthenticate();
    });
  }
}

// ========== DATA MANAGEMENT ==========
function getActiveData() {
  return ACADEMIC_DATA;
}

function loadActiveData() {
  var stored = localStorage.getItem('unth_surgery_data');
  if (stored) {
    try {
      var parsed = JSON.parse(stored);
      if (parsed.entries && parsed.entries.length > 0) {
        ACADEMIC_DATA = parsed.entries;
        return;
      }
    } catch (e) { /* ignore parse errors, use default */ }
  }
  // Fall back to default
  ACADEMIC_DATA = DEFAULT_ACADEMIC_DATA;
}

function rebuildDerivedData() {
  // Rebuild UNIT_GROUPS from current data
  var unitSet = {};
  for (var i = 0; i < ACADEMIC_DATA.length; i++) {
    var parts = ACADEMIC_DATA[i].presentingUnit.split('/');
    for (var j = 0; j < parts.length; j++) {
      var u = parts[j].trim();
      if (u) unitSet[u] = true;
    }
  }
  // Update UNIT_GROUPS
  UNIT_GROUPS = {};
  var sortedUnits = Object.keys(unitSet).sort();
  for (var k = 0; k < sortedUnits.length; k++) {
    UNIT_GROUPS[sortedUnits[k]] = [sortedUnits[k]];
  }

  // Rebuild ALL_COORDINATORS
  var coordSet = {};
  for (var i = 0; i < ACADEMIC_DATA.length; i++) {
    var c = ACADEMIC_DATA[i].coordinators;
    if (!c || c === 'N/A') continue;
    // Extract surname from patterns like "Dr Ngene", "Prof Ezomike", "Drs Dilibe/Mbadiwe"
    var cleaned = c.replace(/\b(Prof|Dr|Drs)\.?\s*/gi, '');
    var names = cleaned.split(/[\/,]/);
    for (var j = 0; j < names.length; j++) {
      var n = names[j].trim();
      if (n && n !== 'N/A') coordSet[n] = true;
    }
  }
  ALL_COORDINATORS = Object.keys(coordSet).sort();

  // Rebuild unit dropdown
  rebuildUnitDropdown();
}

function rebuildUnitDropdown() {
  var select = document.getElementById('unitSelect');
  if (!select) return;

  var categories = {
    'Part 1 / All Residents': [],
    'General Surgery': [],
    'Neurosurgery': [],
    'Cardiothoracic Surgery': [],
    'Urology': [],
    'Plastic Surgery': [],
    'Paediatric Surgery': [],
    'Other': []
  };

  var units = Object.keys(UNIT_GROUPS).sort();
  for (var i = 0; i < units.length; i++) {
    var u = units[i];
    if (u.indexOf('Part 1') >= 0 || u === 'All Residents') {
      categories['Part 1 / All Residents'].push(u);
    } else if (u.indexOf('General Surgery') >= 0) {
      categories['General Surgery'].push(u);
    } else if (u.indexOf('Neurosurgery') >= 0) {
      categories['Neurosurgery'].push(u);
    } else if (u.indexOf('Cardiothoracic') >= 0) {
      categories['Cardiothoracic Surgery'].push(u);
    } else if (u.indexOf('Urology') >= 0) {
      categories['Urology'].push(u);
    } else if (u.indexOf('Plastic') >= 0) {
      categories['Plastic Surgery'].push(u);
    } else if (u.indexOf('Paediatric') >= 0 || u.indexOf('Pediatric') >= 0) {
      categories['Paediatric Surgery'].push(u);
    } else {
      categories['Other'].push(u);
    }
  }

  var html = '<option value="">-- Choose your unit --</option>';
  var catKeys = Object.keys(categories);
  for (var c = 0; c < catKeys.length; c++) {
    var cat = catKeys[c];
    var items = categories[cat];
    if (items.length === 0) continue;
    html += '<optgroup label="' + cat + '">';
    for (var j = 0; j < items.length; j++) {
      html += '<option value="' + items[j] + '">' + items[j] + '</option>';
    }
    html += '</optgroup>';
  }
  select.innerHTML = html;
}

function refreshAllViews() {
  populateCoordinators();
  renderStats();
  filterSchedule();
  // Reset unit view
  document.getElementById('unitSelect').value = '';
  filterUnitPrograms();
  // Reset coordinator view
  document.getElementById('coordSearch').value = '';
  document.getElementById('coordSelect').value = '';
  document.getElementById('coordResults').innerHTML = '<div class="no-results"><div class="no-results-icon">🔍</div><h3>Find Your Schedule</h3><p>Enter a name (at least 2 characters) to find assigned programs.</p></div>';
}

// ========== INIT ==========
function initApp() {
  // Load data (check localStorage first)
  loadActiveData();
  rebuildDerivedData();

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

  // Admin
  setupAdminDropZone();
  setupAdminKeyboard();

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
