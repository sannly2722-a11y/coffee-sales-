function switchTab(name) {
  ["pos","dashboard","sales","reports","menu","users","branches"].forEach(t => {
    const el = document.getElementById("tab-" + t);
    if(el) el.style.display = (t === name ? "" : "none");
  });
  document.querySelectorAll(".sidebar-btn").forEach((b) => {
    const onclickAttr = b.getAttribute("onclick");
    if (onclickAttr) {
      const match = onclickAttr.match(/'([^']+)'/);
      if (match) {
        const target = match[1];
        b.classList.toggle("active", target === name);
      }
    }
  });
  currentTab = name;
  saveState();
  renderAll();
  
  const sb = document.getElementById('sidebar');
  if(sb) sb.classList.remove('open');
}

function renderAll() {
  renderHeader();
  if(typeof renderPOS === 'function') renderPOS();
  if(typeof renderDashboard === 'function') renderDashboard();
  if(typeof renderSales === 'function') renderSales();
  if(typeof renderTotal === 'function') renderTotal();
  if(typeof renderMenuGrid === 'function') renderMenuGrid();
  if(typeof renderUsers === 'function') renderUsers();
  if(typeof renderBranches === 'function') renderBranches();
}

function renderHeader() {
  document.getElementById("today-date").textContent =
    new Date().toLocaleDateString("en-US", { weekday:"long", year:"numeric", month:"long", day:"numeric" });
  const todayRev = sales.filter(s => s.date === todayStr() && s.branch === currentBranch).reduce((a,b) => a+b.total, 0);
  document.getElementById("today-rev-val").textContent = "$" + fmt2(todayRev);
}

function confirmDelete(type, id, label) {
  deleteTarget = { type, id };
  const msg = document.getElementById("modal-msg");
  const title = document.getElementById("modal-title");
  const reasonContainer = document.getElementById("void-reason-container");
  const reasonInput = document.getElementById("void-reason");
  const confirmBtn = document.getElementById("confirm-delete-btn");

  if (type === 'sale') {
    title.textContent = "Void Transaction";
    msg.textContent = `Are you sure you want to void "${label}"? This will restore stock but keep the record as 'Voided'.`;
    reasonContainer.style.display = "block";
    reasonInput.value = "";
    confirmBtn.disabled = true;
    confirmBtn.textContent = "🗑️ Yes, Void";
  } else {
    title.textContent = "Delete Menu Item";
    msg.textContent = `Are you sure you want to delete "${label}"? This cannot be undone.`;
    reasonContainer.style.display = "none";
    confirmBtn.disabled = false;
    confirmBtn.textContent = "🗑️ Yes, Delete";
  }
  
  document.getElementById("delete-modal").classList.add("show");
}

function checkVoidReason() {
  const reason = document.getElementById("void-reason").value.trim();
  const confirmBtn = document.getElementById("confirm-delete-btn");
  if (deleteTarget && deleteTarget.type === 'sale') {
    confirmBtn.disabled = reason.length < 5;
  }
}

function closeDeleteModal() {
  deleteTarget = null;
  document.getElementById("delete-modal").classList.remove("show");
}

function executeDelete() {
  if (!deleteTarget) return;
  if (deleteTarget.type === "sale") {
    const s = sales.find(s => s.id === deleteTarget.id);
    if (!s) return;
    
    // Capture reason
    const reason = document.getElementById("void-reason").value.trim();
    s.voidReason = reason;

    if (s.items) {
       s.items.forEach(i => restoreStock(i.id, i.qty, 'Void Sale'));
    } else if (s.item) {
       const m = menu.find(x => x.name === s.item);
       if(m) restoreStock(m.id, s.qty, 'Void Sale');
    }
    s.status = 'Voided';
  }
  if (deleteTarget.type === "menu") menu  = menu.filter(m => m.id !== deleteTarget.id);
  saveState();
  closeDeleteModal();
  renderAll();
}

function setCatFilter(cat) { filterCategory = cat; renderSales(); }

// Init runtime
renderAll();

