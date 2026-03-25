function logStock(itemId, qtyChange, reason) {
  stockLogs.push({
    id: Date.now(),
    date: todayStr(),
    time: nowTime(),
    branch: currentBranch,
    itemId,
    user: currentUser ? currentUser.username : 'system',
    change: qtyChange,
    reason
  });
  saveState();
}

function deductStock(itemId, qty) {
  let m = menu.find(x => x.id === itemId);
  if(!m) return false;
  
  if(typeof m.stock !== 'object') {
     m.stock = { [currentBranch]: m.stock };
  }
  let currentStock = m.stock[currentBranch] || 0;
  
  if (currentStock < qty) return false; // not enough
  m.stock[currentBranch] = currentStock - qty;
  logStock(itemId, -qty, 'Sale');
  saveState();
  checkLowStock(m);
  return true;
}

function restoreStock(itemId, qty, reason = 'Void/Edit') {
  let m = menu.find(x => x.id === itemId);
  if(!m) return;
  if(typeof m.stock !== 'object') {
     m.stock = { [currentBranch]: m.stock };
  }
  m.stock[currentBranch] = (m.stock[currentBranch] || 0) + qty;
  logStock(itemId, qty, reason);
  saveState();
}

function checkLowStock(item) {
  let s = item.stock[currentBranch] || 0;
  if (s <= 10) {
    showNotification(`⚠️ Low Stock Alert: ${item.name} has only ${s} left!`);
  }
}

function showNotification(msg) {
   const div = document.createElement('div');
   div.innerText = msg;
   div.style.cssText = "position:fixed; bottom:20px; right:20px; background:#e53935; color:#fff; padding:12px 20px; border-radius:8px; z-index:99999; box-shadow:0 4px 12px rgba(0,0,0,0.3); font-family:Georgia,serif; font-weight:bold;";
   document.body.appendChild(div);
   setTimeout(() => div.remove(), 4000);
}
