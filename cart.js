let currentCart = [];
let currentDiscount = 0;

function renderPOS() {
  const search = document.getElementById('pos-search')?.value.toLowerCase() || "";
  const cat = document.getElementById('pos-cat-filter')?.value || "All";
  const grid = document.getElementById('pos-grid');
  
  let filtered = menu;
  if (cat !== "All") filtered = filtered.filter(m => m.category === cat);
  if (search) filtered = filtered.filter(m => m.name.toLowerCase().includes(search));

  if (!filtered.length) { 
    grid.innerHTML = `<div style="color:#aaa; grid-column: 1/-1; text-align:center; padding:40px;">No items found matching your filters.</div>`; 
  } else {
    grid.innerHTML = filtered.map(m => {
       const s = typeof m.stock === 'object' ? (m.stock[currentBranch]||0) : m.stock;
       const opacity = s <= 0 ? 0.5 : 1;
       const imgHtml = m.image 
        ? `<div style="height:80px; width:100%; border-radius:6px; background:url(${m.image}) center/cover"></div>` 
        : `<div style="height:80px; width:100%; background:#eee; border-radius:6px; display:flex; align-items:center; justify-content:center;font-size:24px;">☕</div>`;
       
       return `<div class="menu-card" style="opacity:${opacity}; cursor:pointer; flex-direction:column; padding:10px; display:flex;" onclick="${s>0?`addToCart(${m.id})`:''}">
         ${imgHtml}
         <div style="font-weight:bold; margin-top:8px; font-size:14px; text-align:center;">${m.name}</div>
         <div style="color:#C8960C; font-weight:bold; font-size:13px; text-align:center; margin-top:4px;">$${fmt2(m.price)}</div>
       </div>`;
    }).join('');
  }

  const cartBody = document.getElementById('pos-cart-body');
  if(!currentCart.length) {
     cartBody.innerHTML = `<div class="empty">Cart is empty. Tap items to add!</div>`;
  } else {
     cartBody.innerHTML = currentCart.map((item, i) => `
       <div style="display:flex; justify-content:space-between; margin-bottom:12px; align-items:center; background:#fff; padding:10px; border-radius:8px; box-shadow:0 1px 4px rgba(0,0,0,0.05); border:1px solid #eee;">
         <div style="flex:1">
           <strong style="color:#6F4E37">${item.name} ${item.size ? `(${item.size})` : ''}</strong><br>
           <span style="font-size:12px; color:#666">x${item.qty} @ $${fmt2(item.price)}</span>
         </div>
         <div style="font-weight:bold; color:#C8960C; font-size:15px;">$${fmt2(item.qty * item.price)}</div>
         <button class="btn btn-red btn-sm" style="margin-left:12px; padding:4px 8px;" onclick="removeFromCart(${i})">✕</button>
       </div>
     `).join('');
  }

  const subtotal = currentCart.reduce((a,c) => a + (c.price * c.qty), 0);
  const discountAmt = subtotal * (currentDiscount / 100);
  const afterDiscount = subtotal - discountAmt;
  const taxAmt = afterDiscount * taxRate;
  const total = afterDiscount + taxAmt;

  document.getElementById('pos-subtotal').textContent = `$${fmt2(subtotal)}`;
  document.getElementById('pos-discount').textContent = `-$${fmt2(discountAmt)} (${currentDiscount}%)`;
  document.getElementById('pos-tax').textContent = `+$${fmt2(taxAmt)} (${(taxRate*100).toFixed(0)}%)`;
  document.getElementById('pos-total').textContent = `$${fmt2(total)}`;
}

let pendingItemForSize = null;

function addToCart(id) {
  const m = menu.find(x => x.id === id);
  if(!m) return;
  if (m.category === "Food") {
    proceedAddToCart(m, "", 0);
  } else {
    pendingItemForSize = m;
    document.getElementById('size-modal-name').textContent = m.name;
    document.getElementById('size-modal').style.display = 'flex';
  }
}

function closeSizeModal() {
  document.getElementById('size-modal').style.display = 'none';
  pendingItemForSize = null;
}

function confirmSize(size, priceAdd) {
  if (!pendingItemForSize) return;
  proceedAddToCart(pendingItemForSize, size, priceAdd);
  closeSizeModal();
}

function proceedAddToCart(m, size, priceAdd) {
  const finalPrice = m.price + priceAdd;
  const cartItemId = m.id + (size ? "_" + size : "");
  
  const existing = currentCart.find(c => c.cartItemId === cartItemId);
  
  const currentStock = typeof m.stock === 'object' ? (m.stock[currentBranch]||0) : m.stock;
  const totalItemQtyInCart = currentCart.filter(c => c.id === m.id).reduce((sum, c) => sum + c.qty, 0);
  
  if (currentStock <= totalItemQtyInCart) {
    if(typeof showNotification === 'function') showNotification(`Not enough stock for ${m.name}`);
    else alert(`Not enough stock for ${m.name}`);
    return;
  }
  
  if (existing) {
    existing.qty++;
  } else {
    currentCart.push({
      ...m,
      cartItemId: cartItemId,
      size: size,
      price: finalPrice,
      qty: 1
    });
  }
  
  playBeep();
  renderPOS();
}

function removeFromCart(index) {
  currentCart.splice(index, 1);
  renderPOS();
}

function applyDiscount() {
  const pct = parseFloat(prompt("Enter discount percentage (0-100):", currentDiscount));
  if(!isNaN(pct) && pct >= 0 && pct <= 100) {
    currentDiscount = pct;
    renderPOS();
  }
}

function checkout(method) {
  if(!currentCart.length) return alert("Cart is empty!");
  
  const subtotal = currentCart.reduce((a,c) => a + (c.price * c.qty), 0);
  const discountAmt = subtotal * (currentDiscount / 100);
  const afterDiscount = subtotal - discountAmt;
  const taxAmt = afterDiscount * taxRate;
  const total = afterDiscount + taxAmt;

  if (method === 'Cash') {
     const given = prompt(`Total is $${fmt2(total)}. Enter cash given:`, total);
     if (given === null) return; // user cancelled
     const givenFloat = parseFloat(given);
     if(isNaN(givenFloat) || givenFloat < total) return alert("Insufficient cash!");
     alert(`Change to return: $${fmt2(givenFloat - total)}`);
  } else if (method === 'QR') {
     alert("Simulating QR Payment... Waiting for user to scan...\nPayment Successful!");
  } else if (method === 'Card') {
     alert("Processing Card... Approved!");
  }
  
  // Deduct actual stock
  currentCart.forEach(item => {
    deductStock(item.id, item.qty);
  });
  
  const inv = `INV-${Date.now().toString().slice(-6)}`;
  
  const tran = {
    id: Date.now(),
    invoice: inv,
    branch: currentBranch,
    date: todayStr(),
    time: nowTime(),
    items: currentCart,
    subtotal, discountAmt, taxAmt, total,
    method,
    status: 'Completed',
    cashier: currentUser ? currentUser.username : 'system'
  };
  
  sales.push(tran);
  saveState();
  
  showReceipt(tran);
  
  currentCart = [];
  currentDiscount = 0;
  renderPOS();
  renderAll(); // updates dashboard, history
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  } catch(e) {}
}

function showReceipt(tran) {
  const modal = document.getElementById('receipt-modal');
  let html = `<div style="text-align:center; font-family:monospace; color:#000; padding:10px;">
  <img src="coffee.jpg" width="50" height="50" style="border-radius:12px;" />
    <h2>DRSB Coffee System</h2>
    <p style="margin-bottom:10px">${tran.branch}</p>
    <p style="font-size:12px;">Inv: ${tran.invoice}<br>${tran.date} ${tran.time}<br>Cashier: ${tran.cashier}</p>
    <hr style="border:1px dashed #000; margin:10px 0;">
    <div style="text-align:left;">
  `;
  tran.items.forEach(i => {
     html += `<div style="display:flex;justify-content:space-between; margin-bottom:4px;">
       <span>${i.qty}x ${i.name} ${i.size ? `(${i.size})` : ''}</span>
       <span>$${fmt2(i.qty*i.price)}</span>
     </div>`;
  });
  html += `</div>
    <hr style="border:1px dashed #000; margin:10px 0;">
    <div style="text-align:left;">
     <div style="display:flex;justify-content:space-between; font-size:12px;"><span>Subtotal</span><span>$${fmt2(tran.subtotal)}</span></div>
     <div style="display:flex;justify-content:space-between; font-size:12px;"><span>Discount</span><span>-$${fmt2(tran.discountAmt)}</span></div>
     <div style="display:flex;justify-content:space-between; font-size:12px;"><span>Tax</span><span>+$${fmt2(tran.taxAmt)}</span></div>
     <div style="display:flex;justify-content:space-between;font-weight:bold;font-size:18px;margin-top:8px;"><span>TOTAL</span><span>$${fmt2(tran.total)}</span></div>
    </div>
    <div style="margin-top:20px; font-size:12px;">Paid via: ${tran.method}</div>
    <div style="margin-top:15px; font-weight:bold;">Thank you! 😊</div>
    <div class="no-print" style="margin-top:20px; display:flex; gap:10px;">
      <button class="btn btn-brown" style="flex:1" onclick="window.print()">🖨️ Print</button>
      <button class="btn btn-gray" style="flex:1" onclick="document.getElementById('receipt-modal').style.display='none'">Close</button>
    </div>
  </div>`;
  
  modal.innerHTML = `<div class="box" style="width:340px; background:#fff; padding:20px;">${html}</div>`;
  modal.style.display = 'flex';
}
