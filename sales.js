function renderSales() {
  const search = document.getElementById("sales-filter-search")?.value.toLowerCase() || "";
  const start = document.getElementById("sales-filter-start")?.value || "";
  const end = document.getElementById("sales-filter-end")?.value || "";
  const status = document.getElementById("sales-filter-status")?.value || "All";
  const method = document.getElementById("sales-filter-method")?.value || "All";
  const cashier = document.getElementById("sales-filter-cashier")?.value || "All";
  const minAmt = parseFloat(document.getElementById("sales-filter-min")?.value) || 0;
  const maxAmt = parseFloat(document.getElementById("sales-filter-max")?.value) || Infinity;

  const branchFilter = document.getElementById("sales-filter-branch")?.value || "All";

  // Initial populate of cashier/branch dropdowns
  populateSalesFilters();

  const filtered = sales.filter(s => {
    // Branch Filter (Role-Based)
    if (currentUser.role !== 'admin') {
        if (s.branch !== currentBranch) return false;
    } else {
        if (branchFilter !== "All" && s.branch !== branchFilter) return false;
    }

    // Status
    if (status !== "All" && s.status !== status) return false;

    // Dates
    if (start && s.date < start) return false;
    if (end && s.date > end) return false;

    // Payment Method
    if (method !== "All" && (s.method || "Cash") !== method) return false;

    // Cashier
    if (cashier !== "All" && s.cashier !== cashier) return false;

    // Amount
    if (s.total < minAmt || s.total > maxAmt) return false;

    // Text Search
    if (search) {
      const invMatch = (s.invoice || "").toLowerCase().includes(search);
      const itemsMatch = s.items 
        ? s.items.some(i => i.name.toLowerCase().includes(search)) 
        : (s.item || "").toLowerCase().includes(search);
      if (!invMatch && !itemsMatch) return false;
    }

    return true;
  }).sort((a, b) => b.id - a.id);

  const tbody = document.getElementById("sales-tbody");
  const countLabel = document.getElementById("sales-count-label");
  const totalBranchSales = sales.filter(s => s.branch === currentBranch).length;

  if (countLabel) {
    countLabel.textContent = `Showing ${filtered.length} of ${totalBranchSales}`;
  }

  tbody.innerHTML = filtered.map(s => {
    let itemsStr = "";
    if (s.items) itemsStr = s.items.map(i => `${i.qty}x ${i.name}${i.size ? ` (${i.size})` : ''}`).join(', ');
    else if (s.item) itemsStr = `${s.qty}x ${s.item}`; 
    
    const displayItems = itemsStr.length > 50 ? itemsStr.substring(0, 47) + '...' : itemsStr;
    const statusClass = s.status === 'Voided' ? 'status-voided' : 'status-completed';
    const statusText = s.status || 'Completed';
    const totalItems = s.items ? s.items.reduce((sum, i) => sum + i.qty, 0) : (s.qty || 0);
    const isAdmin = currentUser && currentUser.role === 'admin';

    return `
    <tr>
      <td>${s.date} <small style="display:block;color:#999">${s.time}</small></td>
      <td><strong>${s.invoice || 'N/A'}</strong></td>
      <td><span class="badge badge-gray">${s.branch || 'Main'}</span></td>
      <td>${s.cashier || 'system'}</td>
      <td title="${itemsStr}"><strong>${totalItems}</strong> <small style="display:block;color:#6F4E37">${displayItems}</small></td>
      <td>${s.method || 'Cash'}</td>
      <td>
        <div style="font-weight:bold;color:#C8960C">$${fmt2(s.total)}</div>
        <span class="status-badge ${statusClass}">${statusText}</span>
      </td>
      <td style="white-space:nowrap">
        <button class="btn btn-orange btn-sm" onclick="viewReceipt(${s.id})">🧾 View</button>
        ${(isAdmin && statusText !== 'Voided') ? `<button class="btn btn-red btn-sm" onclick="confirmDelete('sale',${s.id},'${s.invoice || 'Transaction'}')" style="margin-left:4px">🗑️ Void</button>` : ''}
      </td>
    </tr>`;
  }).join("");

  const tfoot = document.getElementById("sales-tfoot");
  tfoot.style.display = "";
  // Note: footer total only includes Completed for revenue tracking usually, but history shows what's listed.
  // User asked for "TOTAL (X transactions)" and amount. Let's show total of listed.
  document.getElementById("sales-foot-label").textContent = `LISTED TOTAL (${filtered.length})`;
  document.getElementById("sales-foot-rev").textContent = "$" + fmt2(filtered.reduce((a, b) => a + (b.status === 'Voided' ? 0 : b.total), 0));

  // Store globally for export
  window.lastFilteredSalesHistory = filtered;
}

function populateSalesFilters() {
  const cashierSel = document.getElementById("sales-filter-cashier");
  const branchSel = document.getElementById("sales-filter-branch");
  
  if (branchSel && branchSel.options.length === 0) {
    if (currentUser.role === 'admin') {
       branchSel.innerHTML = '<option value="All">All Branches</option>' + branches.map(b => `<option value="${b.name}">${b.name}</option>`).join('');
    } else {
       branchSel.innerHTML = `<option value="${currentBranch}">${currentBranch}</option>`;
       branchSel.disabled = true;
    }
  }

  if (cashierSel && cashierSel.options.length <= 1) {
    const cashiers = [...new Set(sales.map(s => s.cashier))].filter(Boolean);
    cashiers.forEach(c => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c;
      cashierSel.appendChild(opt);
    });
  }
}

function setSalesDatePreset(preset) {
  const start = document.getElementById('sales-filter-start');
  const end = document.getElementById('sales-filter-end');
  if(!start || !end) return;

  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  if (preset === 'today') {
    start.value = todayStr;
    end.value = todayStr;
  } else if (preset === 'yesterday') {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = yesterday.toISOString().split("T")[0];
    start.value = yStr;
    end.value = yStr;
  } else if (preset === 'weekly') {
    const first = new Date(today);
    first.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1)); // Mon
    start.value = first.toISOString().split("T")[0];
    end.value = todayStr;
  } else if (preset === 'monthly') {
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    start.value = first.toISOString().split("T")[0];
    end.value = todayStr;
  }
  renderSales();
}

function resetSalesFilters() {
  document.getElementById("sales-filter-search").value = "";
  document.getElementById("sales-filter-start").value = "";
  document.getElementById("sales-filter-end").value = "";
  document.getElementById("sales-filter-status").value = "All";
  document.getElementById("sales-filter-method").value = "All";
  document.getElementById("sales-filter-cashier").value = "All";
  document.getElementById("sales-filter-min").value = "";
  document.getElementById("sales-filter-max").value = "";
  renderSales();
}

function exportSalesCSV() {
  const data = window.lastFilteredSalesHistory || [];
  if (!data.length) return alert("No data to export.");

  let csv = "Invoice,Date,Time,Branch,Cashier,Method,Items,Total,Status,Reason\n";
  data.forEach(s => {
    const items = s.items ? s.items.map(i => `${i.qty}x ${i.name}`).join('; ') : s.item;
    csv += `"${s.invoice}","${s.date}","${s.time}","${s.branch}","${s.cashier}","${s.method}","${items}","${s.total}","${s.status}","${s.voidReason || ''}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `transactions_${todayStr()}.csv`;
  a.click();
}

function viewReceipt(id) {
  const s = sales.find(x => x.id === id);
  if (s && typeof showReceipt === 'function') {
    showReceipt(s);
  }
}
