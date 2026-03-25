let revChartInstance = null;
let payChartInstance = null;
let hourChartInstance = null;
let dashboardRefreshInterval = null;

function renderDashboard() {
  const container = document.getElementById("summary-cards-container");
  if(!container) return;

  const isAdmin = currentUser && currentUser.role === 'admin';
  const filterEl = document.getElementById("dashboard-branch-filter");
  
  // Show/Hide branch filter for admin
  if (isAdmin && filterEl) {
    filterEl.style.display = "block";
    if (filterEl.options.length <= 1) { // Only "All" exists
       branches.forEach(b => {
         const opt = document.createElement("option");
         opt.value = b.name;
         opt.textContent = b.name;
         filterEl.appendChild(opt);
       });
    }
  }

  const selectedBranch = isAdmin ? (filterEl?.value || "All") : currentBranch;
  const ts = todayStr();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const ys = yesterday.toISOString().split("T")[0];

  // Data Filtering
  const activeSales = sales.filter(s => s.status !== 'Voided');
  const scopeSales = selectedBranch === "All" ? activeSales : activeSales.filter(s => s.branch === selectedBranch);
  
  const todaySales = scopeSales.filter(s => s.date === ts);
  const yestSales  = scopeSales.filter(s => s.date === ys);

  const todayRev = todaySales.reduce((a,b) => a + b.total, 0);
  const yestRev  = yestSales.reduce((a,b) => a + b.total, 0);
  const revGrowth = calculateGrowth(todayRev, yestRev);

  const todayOrders = todaySales.length;
  const yestOrders  = yestSales.length;
  const orderGrowth = calculateGrowth(todayOrders, yestOrders);

  // Active Orders (Simulated: Orders in the last 30 minutes)
  const now = Date.now();
  const activeCount = todaySales.filter(s => (now - s.id) < (30 * 60 * 1000)).length;

  // Best Branch (Global Context)
  let bestBranchName = "-";
  let maxBranchRev = 0;
  const branchMap = {};
  activeSales.filter(s => s.date === ts).forEach(s => {
    branchMap[s.branch] = (branchMap[s.branch] || 0) + s.total;
    if(branchMap[s.branch] > maxBranchRev) {
      maxBranchRev = branchMap[s.branch];
      bestBranchName = s.branch;
    }
  });

  // 1. Render Stat Cards
  container.innerHTML = `
    <div class="card">
       <div class="card-indicator" style="background:#6F4E37"></div>
       <div class="icon">💰</div>
       <div class="val">$${fmt2(todayRev)}</div>
       <div class="lbl">Today's Revenue</div>
       <div class="trend ${revGrowth >= 0 ? 'trend-up' : 'trend-down'}">
          ${revGrowth >= 0 ? '📈' : '📉'} ${Math.abs(revGrowth).toFixed(1)}% vs yesterday
       </div>
    </div>
    <div class="card">
       <div class="card-indicator" style="background:#C8960C"></div>
       <div class="icon">🧾</div>
       <div class="val">${todayOrders}</div>
       <div class="lbl">Total Orders</div>
       <div class="trend ${orderGrowth >= 0 ? 'trend-up' : 'trend-down'}">
          ${orderGrowth >= 0 ? '🔼' : '🔽'} ${Math.abs(orderGrowth).toFixed(0)} orders diff
       </div>
    </div>
    <div class="card">
       <div class="card-indicator" style="background:#4a7c59"></div>
       <div class="icon">⚡</div>
       <div class="val">${activeCount}</div>
       <div class="lbl">Active Orders (Last 30m)</div>
       <div class="trend" style="color:#666">Live monitoring enabled</div>
    </div>
    <div class="card">
       <div class="card-indicator" style="background:#8B5E3C"></div>
       <div class="icon">🏆</div>
       <div class="val" style="font-size:18px">${bestBranchName}</div>
       <div class="lbl">Best Branch (Today)</div>
       <div class="trend" style="color:#666">Based on daily revenue</div>
    </div>
  `;

  // Update Last Updated Time
  const timeEl = document.getElementById("last-updated-text");
  if(timeEl) timeEl.textContent = `Last updated: ${new Date().toLocaleTimeString()}`;

  // 2. Render Charts
  const days = parseInt(document.getElementById("trend-period")?.value || "7");
  renderRevenueTrend(scopeSales, days);
  renderPaymentBreakdown(scopeSales);
  renderHourlySales(todaySales);

  // 3. Render Product Performance
  renderProductInsights(scopeSales);

  // 4. Render Staff Performance
  renderStaffPerformance(scopeSales);

  // 5. Render Recent Transactions
  renderRecentTransactions(scopeSales);

  // 6. Render Alerts
  renderDashboardAlerts(scopeSales);

  // Auto Refresh Setup
  if (!dashboardRefreshInterval) {
    dashboardRefreshInterval = setInterval(() => {
      if (currentTab === 'dashboard') renderDashboard();
    }, 30000); // 30 seconds
  }
}

function calculateGrowth(current, previous) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

function renderRevenueTrend(scopeSales, days) {
  const ctx = document.getElementById('revenueChart');
  if(!ctx) return;
  
  const labels = [];
  const data = [];
  for(let i = days - 1; i >= 0; i--) {
     const d = new Date();
     d.setDate(d.getDate() - i);
     const dStr = d.toISOString().split("T")[0];
     labels.push(dStr.slice(5)); // MM-DD
     data.push(scopeSales.filter(s => s.date === dStr).reduce((a,b) => a + b.total, 0));
  }
  
  if(revChartInstance) revChartInstance.destroy();
  revChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Revenue ($)',
        data: data,
        borderColor: '#6F4E37',
        backgroundColor: 'rgba(111, 78, 55, 0.1)',
        fill: true,
        tension: 0.4,
        borderWidth: 3,
        pointBackgroundColor: '#6F4E37'
      }]
    },
    options: { 
       responsive: true, 
       maintainAspectRatio: false,
       plugins: { legend: { display: false } },
       scales: { y: { beginAtZero: true, grid: { color: '#f0f0f0' } }, x: { grid: { display: false } } }
    }
  });
}

function renderPaymentBreakdown(scopeSales) {
  const ctx = document.getElementById('paymentChart');
  if(!ctx) return;

  const methods = ['Cash', 'QR', 'Card'];
  const data = methods.map(m => scopeSales.filter(s => s.method === m).reduce((a,b) => a + b.total, 0));

  if(payChartInstance) payChartInstance.destroy();
  payChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: methods,
      datasets: [{
        data: data,
        backgroundColor: ['#6F4E37', '#8B5E3C', '#C8960C'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 } } } }
    }
  });
}

function renderHourlySales(todaySales) {
  const ctx = document.getElementById('hourlyChart');
  if(!ctx) return;

  const hours = Array.from({length: 24}, (_, i) => i);
  const data = hours.map(h => {
     const hStr = h.toString().padStart(2, '0');
     return todaySales.filter(s => s.time && s.time.startsWith(hStr)).reduce((a,b) => a + b.total, 0);
  });

  if(hourChartInstance) hourChartInstance.destroy();
  hourChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: hours.map(h => `${h}:00`),
      datasets: [{
        label: 'Sales',
        data: data,
        backgroundColor: '#4a7c59',
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { ticks: { font: { size: 9 } } }, y: { beginAtZero: true } }
    }
  });
}

function renderProductInsights(scopeSales) {
  const itemMap = {};
  scopeSales.forEach(s => {
    if(s.items) s.items.forEach(i => { itemMap[i.name] = (itemMap[i.name]||0) + i.qty; });
    else if(s.item) itemMap[s.item] = (itemMap[s.item]||0) + s.qty;
  });
  
  const sorted = Object.entries(itemMap).sort((a,b) => b[1] - a[1]);
  const top5 = sorted.slice(0, 5);
  const least5 = sorted.reverse().slice(0, 5);

  const topList = document.getElementById("top-items-list");
  if(topList) {
    topList.innerHTML = top5.map((item, i) => `
      <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid #f9f9f9; align-items:center;">
         <span style="font-size:13px;">#${i+1} ☕ ${item[0]}</span>
         <span class="badge badge-green">${item[1]} sold</span>
      </div>
    `).join("") || '<p class="empty">No data</p>';
  }

  const leastList = document.getElementById("least-items-list");
  if(leastList) {
    leastList.innerHTML = least5.map(item => `${item[0]} (${item[1]})`).join(", ") || 'None';
  }
}

function renderStaffPerformance(scopeSales) {
  const staffMap = {};
  scopeSales.forEach(s => {
    const name = s.cashier || 'Unknown';
    staffMap[name] = (staffMap[name] || 0) + s.total;
  });

  const sorted = Object.entries(staffMap).sort((a,b) => b[1] - a[1]);
  const container = document.getElementById("staff-performance-list");
  if(container) {
    container.innerHTML = sorted.map((s, i) => `
      <div style="display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px solid #f9f9f9;">
         <span style="font-size:13px;">${i === 0 ? '🏆' : '👤'} ${s[0]}</span>
         <span style="font-weight:bold; color:#6F4E37;">$${fmt2(s[1])}</span>
      </div>
    `).join("") || '<p class="empty">No daily data</p>';
  }
}

function renderRecentTransactions(scopeSales) {
  const tbody = document.getElementById("recent-orders-tbody");
  if(!tbody) return;
  
  const recent = scopeSales.slice(-10).reverse();
  tbody.innerHTML = recent.map(s => `
    <tr>
      <td>${s.invoice}</td>
      <td><span style="font-size:11px; color:#888">${s.branch}</span></td>
      <td style="font-weight:bold">$${fmt2(s.total)}</td>
      <td><span class="status-badge status-${s.status.toLowerCase()}">${s.status}</span></td>
    </tr>
  `).join("") || '<tr><td colspan="4" class="empty">No recent orders</td></tr>';
}

function renderDashboardAlerts(scopeSales) {
  const container = document.getElementById("dashboard-alerts");
  if(!container) return;
  
  let alertsHtml = "";
  
  // 1. Low Stock Alerts
  menu.forEach(m => {
     const stock = typeof m.stock === 'object' ? (m.stock[currentBranch]||0) : m.stock;
     if (stock < 10) {
        alertsHtml += `<div class="stock-alert"><span>⚠️ Low Stock: ${m.name}</span> <span class="badge-red">${stock} left</span></div>`;
     }
  });

  // 2. High Sales Alert
  const todayRev = scopeSales.filter(s => s.date === todayStr()).reduce((a,b) => a+b.total, 0);
  if(todayRev > 500) {
    alertsHtml += `<div class="stock-alert" style="background:#e8f5e9; color:#2e7d32; border-color:#2e7d32;"><span>🚀 High Performance: Daily Goal Met! ($${fmt2(todayRev)})</span></div>`;
  }

  // 3. AI Insights Simulation
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const ys = yesterday.toISOString().split("T")[0];
  const yestRev = scopeSales.filter(s => s.date === ys).reduce((a,b) => a+b.total,0);
  const diff = todayRev - yestRev;
  if (Math.abs(diff) > 50) {
     const mood = diff > 0 ? "📈" : "📉";
     alertsHtml += `<div class="stock-alert" style="background:#f3e5f5; color:#6a1b9a; border-color:#6a1b9a;"><span>🧠 AI Note: Your sales are ${mood} $${Math.abs(diff).toFixed(0)} vs yesterday.</span></div>`;
  }

  container.innerHTML = alertsHtml || '<p style="color:#aaa; font-size:12px; text-align:center; padding:20px;">All systems running smoothly.</p>';
}

function exportDashboardCSV() {
  const ts = todayStr();
  const todaySales = sales.filter(s => s.date === ts && (currentUser.role==='admin'||s.branch===currentBranch));
  if (!todaySales.length) return alert("No sales to export today.");

  let csv = "Invoice,Date,Time,Branch,Cashier,Total,Method,Status\n";
  todaySales.forEach(s => {
    csv += `${s.invoice},${s.date},${s.time},${s.branch},${s.cashier},${s.total},${s.method},${s.status}\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `daily_report_${ts}.csv`;
  a.click();
}

