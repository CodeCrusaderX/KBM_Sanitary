/* KBM_Sanitary - ES5 Compatible Frontend Logic (XP/7/10/11) */
(function () {
  'use strict';

  var allItems = [];
  var allParties = [];
  var stickyEstimateDate = getTodayStr();
  var confirmCallback = null;
  var toastTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function getTodayStr() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  function toNum(val, def) {
    var n = parseFloat(val);
    return isNaN(n) ? (def || 0) : n;
  }

  function fmt2(val) {
    return toNum(val, 0).toFixed(2);
  }

  function fmt3(val) {
    return toNum(val, 0).toFixed(3);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) {
      return '';
    }
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function apiRequest(method, url, payload, callback) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        var data = {};
        try {
          data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        } catch (e) {
          data = { error: 'Invalid server response.' };
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          callback(null, data);
        } else {
          callback(data.error || ('Request failed (' + xhr.status + ')'), data);
        }
      }
    };
    xhr.send(payload ? JSON.stringify(payload) : null);
  }

  function showToast(msg, type) {
    var el = $('toast');
    el.textContent = msg;
    el.className = 'toast ' + (type || 'info');
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    toastTimer = setTimeout(function () {
      el.className = 'toast hidden';
    }, 3000);
  }

  function showConfirm(msg, onYes) {
    $('confirm-message').textContent = msg;
    confirmCallback = onYes;
    $('confirm-modal').className = 'modal-overlay';
  }

  function hideConfirm() {
    $('confirm-modal').className = 'modal-overlay hidden';
    confirmCallback = null;
  }

  /* ==================== NAVIGATION ==================== */
  function switchPage(pageName) {
    var pages = ['estimate', 'categories', 'items', 'parties'];
    var i;
    for (i = 0; i < pages.length; i++) {
      var p = pages[i];
      var sec = $('page-' + p);
      var nav = $('nav-' + p);
      if (p === pageName) {
        sec.className = sec.className.replace(' hidden', '');
        if (nav.className.indexOf('active') === -1) {
          nav.className += ' active';
        }
      } else {
        if (sec.className.indexOf('hidden') === -1) {
          sec.className += ' hidden';
        }
        nav.className = nav.className.replace(' active', '');
      }
    }
    if (pageName === 'items') {
      loadItems();
    } else if (pageName === 'parties') {
      loadParties();
    } else if (pageName === 'estimate') {
      loadItems(true);
      loadParties(true);
    }
  }

  /* ==================== ITEM MASTER ==================== */
  function setItemMode(isEdit) {
    $('item-btn-save').disabled = isEdit;
    $('item-btn-update').disabled = !isEdit;
    $('item-btn-delete').disabled = !isEdit;
  }

  function clearItemForm() {
    $('item-id').value = '';
    if ($('item-category')) $('item-category').value = '';
    $('item-name').value = '';
    $('item-mrp').value = '0.00';
    $('item-discount').value = '0.00';
    $('item-base-rate').value = '0.00';
    $('item-opening-stock').value = '0.000';
    $('item-remark').value = '';
    setItemMode(false);
    $('item-name').focus();
  }

  function loadItems(silent, query) {
    var url = '/api/items';
    if (query) {
      url += '?q=' + encodeURIComponent(query);
    }
    apiRequest('GET', url, null, function (err, data) {
      if (err) {
        if (!silent) { showToast(err, 'error'); }
        return;
      }
      if (!query) {
        allItems = data.items || [];
      }
      if (!silent) {
        renderItemsTable(data.items || []);
      }
    });
  }

  function renderItemsTable(items) {
    var tbody = $('items-tbody');
    var html = '';
    var i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      html += '<tr data-id="' + it.id + '">' +
        '<td>' + escapeHtml(it.item_name) + '</td>' +
        '<td class="num">' + fmt2(it.mrp) + '</td>' +
        '<td class="num">' + fmt2(it.discount) + '</td>' +
        '<td class="num">' + fmt2(it.base_rate) + '</td>' +
        '<td class="num">' + fmt3(it.opening_stock) + '</td>' +
        '<td>' + escapeHtml(it.remark) + '</td>' +
        '</tr>';
    }
    tbody.innerHTML = html || '<tr><td colspan="6" style="text-align:center;">No items found.</td></tr>';
    var rows = tbody.getElementsByTagName('tr');
    for (i = 0; i < rows.length; i++) {
      (function (row, itemObj) {
        if (!itemObj) { return; }
        row.onclick = function () {
          $('item-id').value = itemObj.id;
          if ($('item-category')) $('item-category').value = itemObj.category_id || '';
          $('item-name').value = itemObj.item_name;
          $('item-mrp').value = fmt2(itemObj.mrp);
          $('item-discount').value = fmt2(itemObj.discount);
          $('item-base-rate').value = fmt2(itemObj.base_rate);
          $('item-opening-stock').value = fmt3(itemObj.opening_stock);
          $('item-remark').value = itemObj.remark || '';
          setItemMode(true);
        };
      })(rows[i], items[i]);
    }
  }

  function getItemPayload() {
    return {
      item_name: $('item-name').value,
      category_id: $('item-category') ? ($('item-category').value || null) : null,
      mrp: toNum($('item-mrp').value, 0),
      discount: toNum($('item-discount').value, 0),
      base_rate: toNum($('item-base-rate').value, 0),
      opening_stock: toNum($('item-opening-stock').value, 0),
      remark: $('item-remark').value
    };
  }

  function saveItem() {
    apiRequest('POST', '/api/items', getItemPayload(), function (err, data) {
      if (err) { showToast(err, 'error'); return; }
      showToast(data.message || 'Item saved.', 'success');
      clearItemForm();
      loadItems();
    });
  }

  function updateItem() {
    var id = $('item-id').value;
    if (!id) { return; }
    apiRequest('PUT', '/api/items/' + id, getItemPayload(), function (err, data) {
      if (err) { showToast(err, 'error'); return; }
      showToast(data.message || 'Item updated.', 'success');
      clearItemForm();
      loadItems();
    });
  }

  function deleteItem() {
    var id = $('item-id').value;
    if (!id) { return; }
    showConfirm('Delete item "' + $('item-name').value + '"?', function () {
      apiRequest('DELETE', '/api/items/' + id, null, function (err, data) {
        if (err) { showToast(err, 'error'); return; }
        showToast(data.message || 'Item deleted.', 'success');
        clearItemForm();
        loadItems();
      });
    });
  }

  /* ==================== PARTY MASTER ==================== */
  function setPartyMode(isEdit) {
    $('party-btn-save').disabled = isEdit;
    $('party-btn-update').disabled = !isEdit;
    $('party-btn-delete').disabled = !isEdit;
  }

  function clearPartyForm() {
    $('party-id').value = '';
    $('party-name').value = '';
    $('party-addr1').value = '';
    $('party-addr2').value = '';
    $('party-city').value = '';
    $('party-mobile').value = '';
    $('party-remark').value = '';
    setPartyMode(false);
    $('party-name').focus();
  }

  function loadParties(silent, query) {
    var url = '/api/parties';
    if (query) {
      url += '?q=' + encodeURIComponent(query);
    }
    apiRequest('GET', url, null, function (err, data) {
      if (err) {
        if (!silent) { showToast(err, 'error'); }
        return;
      }
      if (!query) {
        allParties = data.parties || [];
      }
      if (!silent) {
        renderPartiesTable(data.parties || []);
      }
    });
  }

  function renderPartiesTable(parties) {
    var tbody = $('parties-tbody');
    var html = '';
    var i;
    for (i = 0; i < parties.length; i++) {
      var p = parties[i];
      html += '<tr data-id="' + p.id + '">' +
        '<td>' + escapeHtml(p.party_name) + '</td>' +
        '<td>' + escapeHtml(p.address1) + '</td>' +
        '<td>' + escapeHtml(p.address2) + '</td>' +
        '<td>' + escapeHtml(p.city) + '</td>' +
        '<td>' + escapeHtml(p.mobile_no) + '</td>' +
        '<td>' + escapeHtml(p.remark) + '</td>' +
        '</tr>';
    }
    tbody.innerHTML = html || '<tr><td colspan="6" style="text-align:center;">No parties found.</td></tr>';
    var rows = tbody.getElementsByTagName('tr');
    for (i = 0; i < rows.length; i++) {
      (function (row, partyObj) {
        if (!partyObj) { return; }
        row.onclick = function () {
          $('party-id').value = partyObj.id;
          $('party-name').value = partyObj.party_name;
          $('party-addr1').value = partyObj.address1 || '';
          $('party-addr2').value = partyObj.address2 || '';
          $('party-city').value = partyObj.city || '';
          $('party-mobile').value = partyObj.mobile_no || '';
          $('party-remark').value = partyObj.remark || '';
          setPartyMode(true);
        };
      })(rows[i], parties[i]);
    }
  }

  function getPartyPayload() {
    return {
      party_name: $('party-name').value,
      address1: $('party-addr1').value,
      address2: $('party-addr2').value,
      city: $('party-city').value,
      mobile_no: $('party-mobile').value,
      remark: $('party-remark').value
    };
  }

  function saveParty() {
    apiRequest('POST', '/api/parties', getPartyPayload(), function (err, data) {
      if (err) { showToast(err, 'error'); return; }
      showToast(data.message || 'Party saved.', 'success');
      clearPartyForm();
      loadParties();
    });
  }

  function updateParty() {
    var id = $('party-id').value;
    if (!id) { return; }
    apiRequest('PUT', '/api/parties/' + id, getPartyPayload(), function (err, data) {
      if (err) { showToast(err, 'error'); return; }
      showToast(data.message || 'Party updated.', 'success');
      clearPartyForm();
      loadParties();
    });
  }

  function deleteParty() {
    var id = $('party-id').value;
    if (!id) { return; }
    showConfirm('Delete party "' + $('party-name').value + '"?', function () {
      apiRequest('DELETE', '/api/parties/' + id, null, function (err, data) {
        if (err) { showToast(err, 'error'); return; }
        showToast(data.message || 'Party deleted.', 'success');
        clearPartyForm();
        loadParties();
      });
    });
  }

  /* ==================== ESTIMATE PAGE ==================== */
  function setEstimateMode(isEdit) {
    $('est-btn-save').disabled = isEdit;
    $('est-btn-update').disabled = !isEdit;
    $('est-btn-delete').disabled = !isEdit;
  }

  function fetchNextEstimateNo() {
    apiRequest('GET', '/api/estimates/next-no', null, function (err, data) {
      if (!err && data.e_no) {
        $('est-no').value = data.e_no;
      }
    });
  }

  function newEstimate() {
    $('est-id').value = '';
    $('est-party-id').value = '';
    $('est-party-name').value = '';
    $('est-addr1').value = '';
    $('est-addr2').value = '';
    $('est-city').value = '';
    $('est-mobile').value = '';
    $('est-remark').value = '';
    $('est-adj').value = '0.00';
    $('est-date').value = stickyEstimateDate;
    $('est-items-tbody').innerHTML = '';
    addEstimateRow();
    recalcEstimateTotals();
    setEstimateMode(false);
    fetchNextEstimateNo();
    $('est-party-name').focus();
  }

  function renumberEstimateRows() {
    var rows = $('est-items-tbody').getElementsByTagName('tr');
    var i;
    for (i = 0; i < rows.length; i++) {
      rows[i].getElementsByTagName('td')[0].textContent = i + 1;
    }
  }

  function recalcEstimateTotals() {
    var rows = $('est-items-tbody').getElementsByTagName('tr');
    var total = 0;
    var i;
    for (i = 0; i < rows.length; i++) {
      var amtInput = rows[i].querySelector('.est-row-amt');
      total += toNum(amtInput.value, 0);
    }
    $('est-total').value = fmt2(total);
    var adj = toNum($('est-adj').value, 0);
    $('est-net').value = fmt2(total + adj);
  }

  function addEstimateRow(lineData) {
    var tbody = $('est-items-tbody');
    var tr = document.createElement('tr');
    var sNo = tbody.getElementsByTagName('tr').length + 1;
    var d = lineData || {};

    tr.innerHTML =
      '<td style="text-align:center;">' + sNo + '</td>' +
      '<td class="autocomplete-wrap">' +
        '<input type="hidden" class="est-row-item-id" value="' + (d.item_id || '') + '">' +
        '<input type="text" class="form-control est-row-item-name" autocomplete="off" placeholder="Type item name..." value="' + escapeHtml(d.item_name || '') + '">' +
        '<div class="autocomplete-list hidden"></div>' +
      '</td>' +
      '<td><input type="text" class="form-control num select-on-focus est-row-qty" value="' + (d.qty !== undefined ? fmt3(d.qty) : '1.000') + '"></td>' +
      '<td><input type="text" class="form-control num select-on-focus est-row-mrp" value="' + (d.mrp !== undefined ? fmt2(d.mrp) : '0.00') + '"></td>' +
      '<td><input type="text" class="form-control num select-on-focus est-row-disc" value="' + (d.disc !== undefined ? fmt2(d.disc) : '0.00') + '"></td>' +
      '<td><input type="text" class="form-control num select-on-focus est-row-rate" value="' + (d.base_rate !== undefined ? fmt2(d.base_rate) : '0.00') + '"></td>' +
      '<td><input type="text" class="form-control num est-row-amt" value="' + (d.amount !== undefined ? fmt2(d.amount) : '0.00') + '" readonly tabindex="-1"></td>' +
      '<td style="text-align:center;"><button type="button" class="btn btn-delete btn-sm est-row-del">X</button></td>';

    tbody.appendChild(tr);

    var itemInput = tr.querySelector('.est-row-item-name');
    var itemIdInput = tr.querySelector('.est-row-item-id');
    var dropdown = tr.querySelector('.autocomplete-list');
    var qtyInput = tr.querySelector('.est-row-qty');
    var mrpInput = tr.querySelector('.est-row-mrp');
    var discInput = tr.querySelector('.est-row-disc');
    var rateInput = tr.querySelector('.est-row-rate');
    var amtInput = tr.querySelector('.est-row-amt');
    var delBtn = tr.querySelector('.est-row-del');

    function updateRowAmount() {
      var amt = toNum(qtyInput.value, 0) * toNum(rateInput.value, 0);
      amtInput.value = fmt2(amt);
      recalcEstimateTotals();
    }

    function updateRowBaseRate() {
      var mrp = toNum(mrpInput.value, 0);
      var disc = toNum(discInput.value, 0);
      var base = mrp * (1 - disc / 100);
      rateInput.value = fmt2(base);
      updateRowAmount();
    }

    qtyInput.oninput = updateRowAmount;
    mrpInput.oninput = updateRowBaseRate;
    discInput.oninput = updateRowBaseRate;
    rateInput.oninput = updateRowAmount;

    delBtn.onclick = function () {
      tbody.removeChild(tr);
      renumberEstimateRows();
      recalcEstimateTotals();
    };

    setupAutocomplete(itemInput, dropdown, function () { return allItems; }, function (it) {
      return it.item_name;
    }, function (it) {
      itemIdInput.value = it.id;
      itemInput.value = it.item_name;
      mrpInput.value = fmt2(it.mrp);
      discInput.value = fmt2(it.discount);
      rateInput.value = fmt2(it.base_rate);
      updateRowAmount();
      qtyInput.focus();
    });
  }

  function setupAutocomplete(inputEl, dropdownEl, getListFn, labelFn, onSelect) {
    function renderList(term) {
      var list = getListFn();
      var q = (term || '').toLowerCase();
      var matches = [];
      var i;
      for (i = 0; i < list.length; i++) {
        var lbl = labelFn(list[i]);
        if (!q || lbl.toLowerCase().indexOf(q) !== -1) {
          matches.push(list[i]);
          if (matches.length >= 15) { break; }
        }
      }
      if (matches.length === 0) {
        dropdownEl.className = 'autocomplete-list hidden';
        return;
      }
      var html = '';
      for (i = 0; i < matches.length; i++) {
        html += '<div class="autocomplete-item" data-idx="' + i + '">' + escapeHtml(labelFn(matches[i])) + '</div>';
      }
      dropdownEl.innerHTML = html;
      dropdownEl.className = 'autocomplete-list';
      var divs = dropdownEl.getElementsByTagName('div');
      for (i = 0; i < divs.length; i++) {
        (function (div, obj) {
          div.onmousedown = function (e) {
            e.preventDefault();
            dropdownEl.className = 'autocomplete-list hidden';
            onSelect(obj);
          };
        })(divs[i], matches[i]);
      }
    }

    inputEl.oninput = function () {
      renderList(inputEl.value);
    };
    inputEl.onfocus = function () {
      renderList(inputEl.value);
    };
    inputEl.onblur = function () {
      setTimeout(function () {
        dropdownEl.className = 'autocomplete-list hidden';
      }, 150);
    };
  }

  function getEstimatePayload() {
    var rows = $('est-items-tbody').getElementsByTagName('tr');
    var items = [];
    var i;
    for (i = 0; i < rows.length; i++) {
      var r = rows[i];
      var itemId = toNum(r.querySelector('.est-row-item-id').value, 0);
      if (itemId > 0) {
        items.push({
          item_id: itemId,
          qty: toNum(r.querySelector('.est-row-qty').value, 0),
          mrp: toNum(r.querySelector('.est-row-mrp').value, 0),
          disc: toNum(r.querySelector('.est-row-disc').value, 0),
          base_rate: toNum(r.querySelector('.est-row-rate').value, 0)
        });
      }
    }
    return {
      e_no: $('est-no').value,
      e_date: $('est-date').value,
      party_id: toNum($('est-party-id').value, 0),
      address1: $('est-addr1').value,
      address2: $('est-addr2').value,
      city: $('est-city').value,
      mobile_no: $('est-mobile').value,
      adj_amount: toNum($('est-adj').value, 0),
      remark: $('est-remark').value,
      items: items
    };
  }

  function saveEstimate() {
    stickyEstimateDate = $('est-date').value || stickyEstimateDate;
    apiRequest('POST', '/api/estimates', getEstimatePayload(), function (err, data) {
      if (err) { showToast(err, 'error'); return; }
      showToast(data.message || 'Estimate saved.', 'success');
      newEstimate();
    });
  }

  function updateEstimate() {
    var id = $('est-id').value;
    if (!id) { return; }
    stickyEstimateDate = $('est-date').value || stickyEstimateDate;
    apiRequest('PUT', '/api/estimates/' + id, getEstimatePayload(), function (err, data) {
      if (err) { showToast(err, 'error'); return; }
      showToast(data.message || 'Estimate updated.', 'success');
      newEstimate();
    });
  }

  function deleteEstimate() {
    var id = $('est-id').value;
    if (!id) { return; }
    showConfirm('Delete estimate "' + $('est-no').value + '"?', function () {
      apiRequest('DELETE', '/api/estimates/' + id, null, function (err, data) {
        if (err) { showToast(err, 'error'); return; }
        showToast(data.message || 'Estimate deleted.', 'success');
        newEstimate();
      });
    });
  }

  function openEstimateSearch() {
    $('estimate-search-modal').className = 'modal-overlay';
    $('est-search-input').value = '';
    searchEstimates('');
    $('est-search-input').focus();
  }

  function searchEstimates(q) {
    var url = '/api/estimates' + (q ? '?q=' + encodeURIComponent(q) : '');
    apiRequest('GET', url, null, function (err, data) {
      if (err) { showToast(err, 'error'); return; }
      var list = data.estimates || [];
      var tbody = $('est-search-tbody');
      var html = '';
      var i;
      for (i = 0; i < list.length; i++) {
        var e = list[i];
        html += '<tr>' +
          '<td>' + escapeHtml(e.e_no) + '</td>' +
          '<td>' + escapeHtml(e.e_date) + '</td>' +
          '<td>' + escapeHtml(e.party_name) + '</td>' +
          '<td>' + escapeHtml(e.city) + '</td>' +
          '<td class="num">' + fmt2(e.net_amount) + '</td>' +
          '<td><button type="button" class="btn btn-search btn-sm est-load-btn" data-id="' + e.id + '">Load</button></td>' +
          '</tr>';
      }
      tbody.innerHTML = html || '<tr><td colspan="6" style="text-align:center;">No estimates found.</td></tr>';
      var btns = tbody.querySelectorAll('.est-load-btn');
      for (i = 0; i < btns.length; i++) {
        (function (btn) {
          btn.onclick = function () {
            loadEstimateById(btn.getAttribute('data-id'));
          };
        })(btns[i]);
      }
    });
  }

  window.loadEstimateById = loadEstimateById;
  function loadEstimateById(id) {
    apiRequest('GET', '/api/estimates/' + id, null, function (err, data) {
      if (err) { showToast(err, 'error'); return; }
      var est = data.estimate;
      $('estimate-search-modal').className = 'modal-overlay hidden';
      $('est-id').value = est.id;
      $('est-no').value = est.e_no;
      $('est-date').value = est.e_date;
      $('est-party-id').value = est.party_id;
      $('est-party-name').value = est.party_name;
      $('est-addr1').value = est.address1 || '';
      $('est-addr2').value = est.address2 || '';
      $('est-city').value = est.city || '';
      $('est-mobile').value = est.mobile_no || '';
      $('est-adj').value = fmt2(est.adj_amount);
      $('est-remark').value = est.remark || '';

      $('est-items-tbody').innerHTML = '';
      var items = est.items || [];
      var i;
      for (i = 0; i < items.length; i++) {
        addEstimateRow(items[i]);
      }
      recalcEstimateTotals();
      setEstimateMode(true);
    });
  }

  /* ==================== GLOBAL UX HELPERS ==================== */
  function bindUXHelpers() {
    document.addEventListener('focusin', function (e) {
      var t = e.target || e.srcElement;
      if (t && t.className && t.className.indexOf('select-on-focus') !== -1) {
        setTimeout(function () { t.select(); }, 10);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.keyCode === 13) {
        var t = e.target || e.srcElement;
        if (t && t.className && t.className.indexOf('enter-nav') !== -1) {
          var nextId = t.getAttribute('data-next');
          if (nextId && $(nextId)) {
            e.preventDefault();
            $(nextId).focus();
          }
        }
      }
    });
  }

  /* ==================== INIT ==================== */
  function init() {
    bindUXHelpers();

    // Navigation
    $('nav-estimate').onclick = function () { switchPage('estimate'); };
    $('nav-categories').onclick = function () { switchPage('categories'); };
    $('nav-items').onclick = function () { switchPage('items'); };
    $('nav-parties').onclick = function () { switchPage('parties'); };

    // Confirm Modal
    $('confirm-yes').onclick = function () {
      var cb = confirmCallback;
      hideConfirm();
      if (cb) { cb(); }
    };
    $('confirm-no').onclick = hideConfirm;

    // Item Master
    $('item-mrp').oninput = function () {
      var mrp = toNum($('item-mrp').value, 0);
      var disc = toNum($('item-discount').value, 0);
      $('item-base-rate').value = fmt2(mrp * (1 - disc / 100));
    };
    $('item-discount').oninput = $('item-mrp').oninput;

    $('item-btn-save').onclick = saveItem;
    $('item-btn-new').onclick = clearItemForm;
    $('item-btn-clear').onclick = clearItemForm;
    $('item-btn-update').onclick = updateItem;
    $('item-btn-delete').onclick = deleteItem;
    $('item-btn-search').onclick = function () { $('item-search-input').focus(); };
    $('item-search-go').onclick = function () { loadItems(false, $('item-search-input').value); };

    // Party Master
    $('party-btn-save').onclick = saveParty;
    $('party-btn-new').onclick = clearPartyForm;
    $('party-btn-clear').onclick = clearPartyForm;
    $('party-btn-update').onclick = updateParty;
    $('party-btn-delete').onclick = deleteParty;
    $('party-btn-search').onclick = function () { $('party-search-input').focus(); };
    $('party-search-go').onclick = function () { loadParties(false, $('party-search-input').value); };

    // Estimate
    $('est-btn-save').onclick = saveEstimate;
    $('est-btn-new').onclick = newEstimate;
    $('est-btn-clear').onclick = newEstimate;
    $('est-btn-update').onclick = updateEstimate;
    $('est-btn-delete').onclick = deleteEstimate;
    $('est-btn-search').onclick = openEstimateSearch;
    $('est-search-close').onclick = function () { $('estimate-search-modal').className = 'modal-overlay hidden'; };
    $('est-search-go').onclick = function () { searchEstimates($('est-search-input').value); };
    $('est-add-row').onclick = function () { addEstimateRow(); };
    $('est-adj').oninput = recalcEstimateTotals;

    setupAutocomplete($('est-party-name'), $('est-party-dropdown'), function () { return allParties; }, function (p) {
      return p.party_name + (p.city ? ' (' + p.city + ')' : '');
    }, function (p) {
      $('est-party-id').value = p.id;
      $('est-party-name').value = p.party_name;
      $('est-addr1').value = p.address1 || '';
      $('est-addr2').value = p.address2 || '';
      $('est-city').value = p.city || '';
      $('est-mobile').value = p.mobile_no || '';
    });

    // Initial load (Estimate is default landing view)
    loadItems(true);
    loadParties(true);
    newEstimate();
  }

  window.onload = init;
})();

// ==================== CATEGORY MASTER ====================
(function () {
  function $(id) { return document.getElementById(id); }

  function setCategoryMode(isEdit) {
    $('cat-btn-save').disabled = isEdit;
    $('cat-btn-update').disabled = !isEdit;
    $('cat-btn-delete').disabled = !isEdit;
  }

  function clearCategoryForm() {
    $('cat-id').value = '';
    $('cat-name').value = '';
    $('cat-remark').value = '';
    setCategoryMode(false);
    $('cat-name').focus();
  }

  function renderCategoriesTable(list) {
    var tbody = $('categories-tbody');
    tbody.innerHTML = '';
    for (var i = 0; i < list.length; i++) {
      (function (cat, idx) {
        var tr = document.createElement('tr');
        tr.innerHTML = '<td>' + (idx + 1) + '</td><td>' + cat.category_name + '</td>';
        tr.onclick = function () {
          $('cat-id').value = cat.id;
          $('cat-name').value = cat.category_name;
          $('cat-remark').value = cat.remark || '';
          setCategoryMode(true);
        };
        tbody.appendChild(tr);
      })(list[i], i);
    }
  }

  function loadCategories(q) {
    var xhr = new XMLHttpRequest();
    var url = '/api/categories' + (q ? '?q=' + encodeURIComponent(q) : '');
    xhr.open('GET', url, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4 && xhr.status === 200) {
        renderCategoriesTable(JSON.parse(xhr.responseText));
      }
    };
    xhr.send();
  }

  function saveCategory() {
    var name = $('cat-name').value.replace(/^\s+|\s+$/g, '');
    if (!name) { alert('Category Name is required.'); $('cat-name').focus(); return; }
    var xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/categories', true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        var res = JSON.parse(xhr.responseText || '{}');
        if (xhr.status === 201) {
          clearCategoryForm();
          loadCategories('');
        } else {
          alert(res.error || 'Error saving category.');
        }
      }
    };
    xhr.send(JSON.stringify({ category_name: name, remark: $('cat-remark').value }));
  }

  function updateCategory() {
    var id = $('cat-id').value;
    if (!id) return;
    var name = $('cat-name').value.replace(/^\s+|\s+$/g, '');
    if (!name) { alert('Category Name is required.'); $('cat-name').focus(); return; }
    var xhr = new XMLHttpRequest();
    xhr.open('PUT', '/api/categories/' + id, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        var res = JSON.parse(xhr.responseText || '{}');
        if (xhr.status === 200) {
          clearCategoryForm();
          loadCategories('');
        } else {
          alert(res.error || 'Error updating category.');
        }
      }
    };
    xhr.send(JSON.stringify({ category_name: name, remark: $('cat-remark').value }));
  }

  function deleteCategory() {
    var id = $('cat-id').value;
    if (!id) return;
    if (!confirm('Delete this category?')) return;
    var xhr = new XMLHttpRequest();
    xhr.open('DELETE', '/api/categories/' + id, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status === 200) {
          clearCategoryForm();
          loadCategories('');
        } else {
          var res = JSON.parse(xhr.responseText || '{}');
          alert(res.error || 'Error deleting category.');
        }
      }
    };
    xhr.send();
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('cat-btn-save').onclick = saveCategory;
    $('cat-btn-new').onclick = clearCategoryForm;
    $('cat-btn-update').onclick = updateCategory;
    $('cat-btn-delete').onclick = deleteCategory;
    $('cat-btn-clear').onclick = clearCategoryForm;
    $('cat-btn-search').onclick = function () { $('cat-search-input').focus(); };
    $('cat-search-go').onclick = function () { loadCategories($('cat-search-input').value); };
    $('cat-search-input').onkeyup = function (e) {
      if (e.keyCode === 13) loadCategories($('cat-search-input').value);
    };
    $('nav-categories').addEventListener('click', function () {
      loadCategories('');
      setTimeout(function () { $('cat-name').focus(); }, 50);
    });
  });
})();

// Populate Category dropdown in Item Master
(function () {
  function loadItemCategoryDropdown() {
    var sel = document.getElementById('item-category');
    if (!sel) return;
    var currentVal = sel.value;
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/api/categories', true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4 && xhr.status === 200) {
        var list = JSON.parse(xhr.responseText || '[]');
        sel.innerHTML = '<option value="">-- Select Category --</option>';
        for (var i = 0; i < list.length; i++) {
          var opt = document.createElement('option');
          opt.value = list[i].id;
          opt.textContent = list[i].category_name;
          sel.appendChild(opt);
        }
        if (currentVal) sel.value = currentVal;
      }
    };
    xhr.send();
  }

  document.addEventListener('DOMContentLoaded', function () {
    loadItemCategoryDropdown();
    var navItems = document.getElementById('nav-items');
    if (navItems) {
      navItems.addEventListener('click', loadItemCategoryDropdown);
    }
  });
})();

// Load previous estimate when pressing Enter on ENo.
(function () {
  document.addEventListener('DOMContentLoaded', function () {
    var enoInput = document.getElementById('est-no');
    if (!enoInput) return;
    enoInput.addEventListener('keydown', function (e) {
      if ((e.keyCode || e.which) !== 13) return;
      var val = enoInput.value.replace(/^\s+|\s+$/g, '');
      if (!val) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      var xhr = new XMLHttpRequest();
      xhr.open('GET', '/api/estimates/by-no/' + encodeURIComponent(val), true);
      xhr.onreadystatechange = function () {
        if (xhr.readyState === 4) {
          if (xhr.status === 200) {
            var data = JSON.parse(xhr.responseText || '{}');
            if (data.estimate && typeof window.loadEstimateById === 'function') {
              window.loadEstimateById(data.estimate.id);
            }
          } else {
            var dateEl = document.getElementById('est-date');
            if (dateEl) dateEl.focus();
          }
        }
      };
      xhr.send();
    }, true);
  });
})();

// Print Estimate button
(function () {
  document.addEventListener('DOMContentLoaded', function () {
    var printBtn = document.getElementById('est-btn-print');
    if (printBtn) {
      printBtn.onclick = function () {
        var estId = document.getElementById('est-id').value;
        if (!estId) {
          alert('Please save or load an estimate first before printing.');
          return;
        }
        window.open('/api/estimates/' + estId + '/pdf', '_blank');
      };
    }
  });
})();

// Enter-key navigation for Estimate line-item cells & Adjustment
(function () {
  document.addEventListener('keydown', function (e) {
    if ((e.keyCode || e.which) !== 13) return;
    var el = e.target;
    if (!el || !el.className) return;

    if (el.id === 'est-adj') {
      e.preventDefault();
      var rem = document.getElementById('est-remark');
      if (rem) rem.focus();
      return;
    }

    var row = el.closest ? el.closest('tr') : null;
    if (!row) return;
    var order = ['.est-row-qty', '.est-row-mrp', '.est-row-disc', '.est-row-rate'];
    for (var i = 0; i < order.length; i++) {
      if (el.className.indexOf(order[i].slice(1)) !== -1) {
        e.preventDefault();
        if (i + 1 < order.length) {
          var nextCell = row.querySelector(order[i + 1]);
          if (nextCell) nextCell.focus();
        } else {
          var nextRow = row.nextElementSibling;
          if (nextRow) {
            var nextItem = nextRow.querySelector('.est-row-item-name');
            if (nextItem) nextItem.focus();
          } else {
            var addBtn = document.getElementById('est-add-row');
            if (addBtn) addBtn.focus();
          }
        }
        return;
      }
    }
  });
})();

// Enter on last field focuses first enabled action button; ArrowLeft/ArrowRight cycles buttons
(function () {
  var lastFieldMap = {
    'cat-remark': '#page-categories .master-actions .btn',
    'item-remark': '#page-items .master-actions .btn',
    'party-remark': '#page-parties .master-actions .btn',
    'est-remark': '#page-estimate .action-bar .btn'
  };

  function getEnabledButtons(selector) {
    var all = document.querySelectorAll(selector);
    var res = [];
    for (var i = 0; i < all.length; i++) {
      if (!all[i].disabled) res.push(all[i]);
    }
    return res;
  }

  document.addEventListener('keydown', function (e) {
    var key = e.keyCode || e.which;
    var el = e.target;
    if (!el) return;

    if (key === 13 && el.id && lastFieldMap[el.id]) {
      e.preventDefault();
      var btns = getEnabledButtons(lastFieldMap[el.id]);
      if (btns.length > 0) btns[0].focus();
      return;
    }

    if ((key === 37 || key === 39) && el.className && el.className.indexOf('btn') !== -1) {
      var bar = el.parentNode;
      if (!bar || !bar.className || bar.className.indexOf('action-bar') === -1) return;
      var btns = [];
      var children = bar.querySelectorAll('.btn');
      for (var i = 0; i < children.length; i++) {
        if (!children[i].disabled) btns.push(children[i]);
      }
      var idx = -1;
      for (var j = 0; j < btns.length; j++) {
        if (btns[j] === el) { idx = j; break; }
      }
      if (idx !== -1 && btns.length > 0) {
        e.preventDefault();
        var nextIdx = key === 39 ? (idx + 1) % btns.length : (idx - 1 + btns.length) % btns.length;
        btns[nextIdx].focus();
      }
    }
  });
})();

// Yes/No Confirmation Modal for Save, Update, Delete & Add New Item (with ArrowLeft/ArrowRight + Enter)
(function () {
  var bypassConfirm = false;

  function showYesNo(title, msg, onYes) {
    var modal = document.getElementById('confirm-modal');
    var titleEl = modal ? modal.querySelector('.modal-title') : null;
    var msgEl = document.getElementById('confirm-message');
    var yesBtn = document.getElementById('confirm-yes');
    var noBtn = document.getElementById('confirm-no');
    if (!modal || !yesBtn || !noBtn) {
      if (confirm(msg)) onYes();
      return;
    }

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = msg;
    yesBtn.textContent = 'Yes';
    noBtn.textContent = 'No';
    modal.className = modal.className.replace(' hidden', '');
    yesBtn.focus();

    function close() {
      if (modal.className.indexOf('hidden') === -1) modal.className += ' hidden';
      document.removeEventListener('keydown', onKey, true);
    }

    function onKey(e) {
      var k = e.keyCode || e.which;
      if (k === 37 || k === 39) {
        e.preventDefault();
        e.stopPropagation();
        if (document.activeElement === yesBtn) noBtn.focus();
        else yesBtn.focus();
      } else if (k === 27) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    }

    document.addEventListener('keydown', onKey, true);
    yesBtn.onclick = function () {
      close();
      onYes();
    };
    noBtn.onclick = function () {
      close();
    };
  }

  document.addEventListener('DOMContentLoaded', function () {
    var confirmMap = {
      'cat-btn-save': ['Confirm Save', 'Do you want to save this category?'],
      'cat-btn-update': ['Confirm Update', 'Do you want to update this category?'],
      'cat-btn-delete': ['Confirm Delete', 'Do you want to delete this category?'],
      'item-btn-save': ['Confirm Save', 'Do you want to save this item?'],
      'item-btn-update': ['Confirm Update', 'Do you want to update this item?'],
      'item-btn-delete': ['Confirm Delete', 'Do you want to delete this item?'],
      'party-btn-save': ['Confirm Save', 'Do you want to save this party?'],
      'party-btn-update': ['Confirm Update', 'Do you want to update this party?'],
      'party-btn-delete': ['Confirm Delete', 'Do you want to delete this party?'],
      'est-btn-save': ['Confirm Save', 'Do you want to save this estimate?'],
      'est-btn-update': ['Confirm Update', 'Do you want to update this estimate?'],
      'est-btn-delete': ['Confirm Delete', 'Do you want to delete this estimate?']
    };

    Object.keys(confirmMap).forEach(function (btnId) {
      var btn = document.getElementById(btnId);
      if (!btn) return;
      btn.addEventListener('click', function (e) {
        if (bypassConfirm) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        var info = confirmMap[btnId];
        showYesNo(info[0], info[1], function () {
          bypassConfirm = true;
          btn.click();
          bypassConfirm = false;
        });
      }, true);
    });

    // Ask "Do you want to add a new item?" on Enter from last row's BaseRate
    document.addEventListener('keydown', function (e) {
      if ((e.keyCode || e.which) !== 13) return;
      var el = e.target;
      if (!el || !el.className || el.className.indexOf('est-row-rate') === -1) return;
      var row = el.closest ? el.closest('tr') : null;
      if (!row || row.nextElementSibling) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      showYesNo('Add New Item', 'Do you want to add a new item?', function () {
        var addBtn = document.getElementById('est-add-row');
        if (addBtn) addBtn.click();
        var tbody = document.getElementById('est-items-tbody');
        if (tbody && tbody.lastElementChild) {
          var itemInp = tbody.lastElementChild.querySelector('.est-row-item-name');
          if (itemInp) itemInp.focus();
        }
      });
    }, true);
  });
})();
