let reportRevChartIns = null;
let reportPayChartIns = null;
let reportTopChartIns = null;
let lastFilteredSales = [];

function initReportFilters() {
   const brSelect = document.getElementById('report-branch-filter');
   if(brSelect && typeof branches !== 'undefined') {
      const isRestricted = currentUser && (currentUser.role === 'manager' || currentUser.role === 'cashier');
      
      if (isRestricted) {
         brSelect.innerHTML = `<option value="${currentBranch}">${currentBranch}</option>`;
         brSelect.disabled = true;
      } else {
         brSelect.innerHTML = '<option value="All">All Branches</option>' + branches.map(b => `<option value="${b.name}">${b.name}</option>`).join('');
         brSelect.value = "All";
      }
   }
   setReportDatePreset('monthly'); 
}

function setReportDatePreset(preset) {
   const start = document.getElementById('report-start');
   const end = document.getElementById('report-end');
   
   // Handle missing elements gracefully
   if(!start || !end) return;

   const today = new Date();
   
   if(preset === 'today') {
      const dStr = today.toISOString().split("T")[0];
      start.value = dStr;
      end.value = dStr;
   } else if(preset === 'weekly') {
      const first = new Date(today.getTime());
      const day = first.getDay();
      const diff = first.getDate() - day + (day === 0 ? -6:1); // Monday
      first.setDate(diff);
      start.value = first.toISOString().split("T")[0];
      end.value = today.toISOString().split("T")[0];
   } else if(preset === 'monthly') {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      start.value = first.toISOString().split("T")[0];
      const last = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      end.value = last.toISOString().split("T")[0]; // Wait, monthly is beginning of month to end of month, or today
      // Better yet let's just make end = today
      end.value = today.toISOString().split("T")[0];
   }
   renderReports();
}

function renderReports() {
   const start = document.getElementById('report-start')?.value;
   const end = document.getElementById('report-end')?.value;
   const branchFilter = document.getElementById('report-branch-filter')?.value || "All";
   const payFilter = document.getElementById('report-payment-filter')?.value || "All";
   const catFilter = document.getElementById('report-category-filter')?.value || "All";
   
   if(document.getElementById('print-report-period')) {
       document.getElementById('print-report-period').textContent = `Period: ${start || 'All'} to ${end || 'All'} | Branch: ${branchFilter}`;
   }
   
   let filtered = sales.filter(s => s.status !== 'Voided');
   
   if(branchFilter !== "All") filtered = filtered.filter(s => s.branch === branchFilter);
   if(payFilter !== "All") filtered = filtered.filter(s => (s.method || 'Cash') === payFilter);
   if(start) filtered = filtered.filter(s => s.date >= start);
   if(end) filtered = filtered.filter(s => s.date <= end);
   
   let totalGlobalRev = 0;
   let totalGlobalQty = 0;
   
   const itemMap = {};
   const branchStats = {};
   let validFilteredSales = [];

   filtered.forEach(s => {
      let orderRev = 0;
      let orderQty = 0;
      let hasValidItem = false;
      const items = s.items || [{name: s.item, qty: s.qty, price: s.price}];
      
      items.forEach(i => {
         const m = menu.find(x => x.name === i.name);
         const cat = m ? m.category : 'Unknown';
         
         if(catFilter === "All" || cat === catFilter) {
             const gross = i.qty * i.price;
             orderRev += gross;
             orderQty += i.qty;
             hasValidItem = true;
             
             if(!itemMap[i.name]) itemMap[i.name] = { cat, qty:0, gross:0 };
             itemMap[i.name].qty += i.qty;
             itemMap[i.name].gross += gross;
         }
      });
      
      if(hasValidItem) {
          totalGlobalRev += orderRev;
          totalGlobalQty += orderQty;
          
          if(!branchStats[s.branch]) branchStats[s.branch] = { orders:0, qty:0, rev:0 };
          branchStats[s.branch].orders += 1;
          branchStats[s.branch].qty += orderQty;
          branchStats[s.branch].rev += orderRev;
          
          validFilteredSales.push(s);
      }
   });
   
   lastFilteredSales = validFilteredSales;
   
   // Calculate Best Branch
   let bestBranch = "-";
   let maxRev = 0;
   Object.entries(branchStats).forEach(([name, data]) => {
      if(data.rev > maxRev) { maxRev = data.rev; bestBranch = name; }
   });

   // Update Summary UI
   const eRev = document.getElementById('r-rev');
   const eOrd = document.getElementById('r-orders');
   const eQty = document.getElementById('r-qty');
   const eBest = document.getElementById('r-top-branch');
   
   if(eRev) eRev.textContent = "$" + fmt2(totalGlobalRev);
   if(eOrd) eOrd.textContent = validFilteredSales.length;
   if(eQty) eQty.textContent = totalGlobalQty;
   if(eBest) eBest.textContent = bestBranch;
   
   renderBranchComparison(branchStats);
   renderReportTables(itemMap, branchStats, validFilteredSales);
   renderReportCharts(validFilteredSales, itemMap);
}

function renderBranchComparison(branchStats) {
   const tbody = document.getElementById('report-branch-tbody');
   if(!tbody) return;

   const entries = Object.entries(branchStats).sort((a,b) => b[1].rev - a[1].rev);
   const maxRev = entries.length > 0 ? entries[0][1].rev : 1;

   tbody.innerHTML = entries.map(([name, data]) => {
      const perfPct = (data.rev / maxRev) * 100;
      let perfBadge = '<span class="badge badge-gray">Low</span>';
      if(perfPct > 80) perfBadge = '<span class="badge badge-green">High</span>';
      else if(perfPct > 40) perfBadge = '<span class="badge" style="background:#fff3e0;color:#ef6c00">Medium</span>';
      
      return `<tr>
         <td style="font-weight:bold">🏬 ${name}</td>
         <td>${data.orders} orders</td>
         <td>$${fmt2(data.rev)}</td>
         <td>
            <div style="display:flex; align-items:center; gap:8px;">
               <div style="flex:1; background:#eee; height:6px; border-radius:3px;">
                  <div style="width:${perfPct}%; background:${perfPct>80?'#2e7d32':(perfPct>40?'#ef6c00':'#c62828')}; height:100%; border-radius:3px;"></div>
               </div>
               ${perfBadge}
            </div>
         </td>
      </tr>`;
   }).join("");

   if(!entries.length) {
     tbody.innerHTML = `<tr><td colspan="4" class="empty">No branch data found for this period.</td></tr>`;
   }
}

function renderReportTables(itemMap, branchStats, validFilteredSales) {
   const itemTbody = document.getElementById('report-item-tbody');
   if(itemTbody) {
      const rows = Object.entries(itemMap).sort((a,b)=>b[1].qty - a[1].qty).slice(0, 10).map(([name, data]) => {
         return `<tr>
           <td>☕ ${name}</td>
           <td style="font-weight:bold">${data.qty}</td>
         </tr>`;
      });
      itemTbody.innerHTML = rows.length ? rows.join("") : `<tr><td colspan="2" class="empty">No products sold.</td></tr>`;
   }
   
   const historyTbody = document.getElementById('report-history-tbody');
   if(historyTbody) {
      const sorted = [...validFilteredSales].sort((a,b) => b.id - a.id).slice(0, 50);
      const rows = sorted.map(s => {
          let itemsStr = s.items ? s.items.map(i => `${i.qty}x ${i.name}`).join(', ') : `${s.qty}x ${s.item}`;
          if(itemsStr.length > 30) itemsStr = itemsStr.substring(0, 27) + '...';
          return `<tr>
            <td>${s.date} ${s.time}</td>
            <td>${s.branch}</td>
            <td title="${s.items ? s.items.map(i => `${i.qty}x ${i.name}`).join(', ') : itemsStr}">${itemsStr}</td>
            <td>${s.method || 'Cash'}</td>
            <td style="font-weight:bold;color:#C8960C">$${fmt2(s.total)}</td>
          </tr>`;
      });
      historyTbody.innerHTML = rows.length ? rows.join("") : `<tr><td colspan="5" class="empty">No sales history.</td></tr>`;
   }
}

function renderReportCharts(validFilteredSales, itemMap) {
   if (typeof Chart === 'undefined') return;

   const revCtx = document.getElementById('reportRevenueChart');
   if(revCtx) {
       const dateMap = {};
       validFilteredSales.forEach(s => {
           dateMap[s.date] = (dateMap[s.date] || 0) + s.total;
       });
       const sortedDates = Object.keys(dateMap).sort();
       
       if(reportRevChartIns) reportRevChartIns.destroy();
       reportRevChartIns = new Chart(revCtx, {
         type: 'bar',
         data: {
           labels: sortedDates.map(d => d.slice(5)), // MM-DD
           datasets: [{
             label: 'Revenue ($)',
             data: sortedDates.map(d => dateMap[d]),
             backgroundColor: '#6F4E37',
             borderRadius: 4
           }]
         },
         options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
       });
   }
   
   const payCtx = document.getElementById('reportPaymentChart');
   if(payCtx) {
       const payMap = { "Cash":0, "QR":0, "Card":0 };
       validFilteredSales.forEach(s => {
           const m = s.method || "Cash";
           if(payMap[m] !== undefined) payMap[m] += s.total;
           else payMap[m] = s.total;
       });
       
       if(reportPayChartIns) reportPayChartIns.destroy();
       reportPayChartIns = new Chart(payCtx, {
         type: 'pie',
         data: {
           labels: Object.keys(payMap),
           datasets: [{
             data: Object.values(payMap),
             backgroundColor: ['#4a7c59', '#e53935', '#C8960C', '#5b8dd9']
           }]
         },
         options: { responsive: true, maintainAspectRatio: false }
       });
   }
   
   const topCtx = document.getElementById('reportTopDrinksChart');
   if(topCtx) {
       const topItems = Object.entries(itemMap).sort((a,b)=>b[1].qty - a[1].qty).slice(0,5);
       
       if(reportTopChartIns) reportTopChartIns.destroy();
       reportTopChartIns = new Chart(topCtx, {
         type: 'doughnut',
         data: {
           labels: topItems.map(i => i[0].length > 15 ? i[0].substring(0, 15) + '...' : i[0]),
           datasets: [{
             data: topItems.map(i => i[1].qty),
             backgroundColor: ['#6F4E37', '#8B5E3C', '#A67B5B', '#C19A6B', '#D2B48C']
           }]
         },
         options: { responsive: true, maintainAspectRatio: false }
       });
   }
}

function exportCSV() {
   if(!lastFilteredSales.length) return alert("No data to export for this period/filter.");
   
   let csv = "ID,Invoice,Date,Time,Branch,Cashier,Method,Subtotal,Discount,Tax,Total\n";
   lastFilteredSales.forEach(s => {
      csv += `"${s.id}","${s.invoice||''}","${s.date}","${s.time}","${s.branch}","${s.cashier}","${s.method||'Cash'}","${s.subtotal||0}","${s.discountAmt||0}","${s.taxAmt||0}","${s.total}"\n`;
   });
   
   const blob = new Blob([csv], {type: "text/csv"});
   const url = URL.createObjectURL(blob);
   const a = document.createElement("a");
   a.href = url;
   a.download = `sales_report_${typeof todayStr === 'function' ? todayStr() : new Date().toISOString().slice(0,10)}.csv`;
   a.click();
   URL.revokeObjectURL(url);
}

function renderTotal() {
   if(typeof renderDashboard === 'function') renderDashboard();
   if(typeof renderReports === 'function') renderReports();
}

// Ensure init is called on load
document.addEventListener('DOMContentLoaded', () => {
   setTimeout(initReportFilters, 500); // 500ms delay to let state.js load successfully first
});

function printReport() {
    document.body.classList.add('printing-report');
    const printOnly = document.querySelector('.print-only');
    if(printOnly) printOnly.style.display = 'block';
    
    window.print();
    
    if(printOnly) printOnly.style.display = 'none';
    document.body.classList.remove('printing-report');
}
