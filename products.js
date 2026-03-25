let productCategoryFilter = '';
let productSearch = '';

function renderMenuGrid() {
  const grid = document.getElementById("menu-grid");
  
  let filtered = menu.filter(m => {
    let matchCat = !productCategoryFilter || m.category === productCategoryFilter;
    let matchSear = !productSearch || m.name.toLowerCase().includes(productSearch.toLowerCase());
    return matchCat && matchSear;
  });

  if (!filtered.length) { grid.innerHTML = `<p style="color:#aaa">No menu items found.</p>`; return; }
  
  grid.innerHTML = filtered.map(item => {
    const stockCount = typeof item.stock === 'object' ? (item.stock[currentBranch] || 0) : item.stock;
    const profit = item.price - (item.cost || 0);
    const imgHtml = item.image 
      ? `<img src="${item.image}" style="width:100%;height:120px;object-fit:cover;border-radius:8px;margin-bottom:10px;">` 
      : `<div style="width:100%;height:120px;background:#eee;border-radius:8px;margin-bottom:10px;display:flex;align-items:center;justify-content:center;color:#ccc;font-size:32px;">☕</div>`;

    if (editingMenuId === item.id) {
      return `
      <div class="menu-card" style="display:block">
        <div class="menu-edit-form">
          <input type="text" id="em-name" value="${item.name}" placeholder="Name"/>
          <input type="number" id="em-price" value="${item.price}" step="0.01" placeholder="Selling Price"/>
          <input type="number" id="em-cost" value="${item.cost || 0}" step="0.01" placeholder="Cost Price"/>
          <select id="em-cat"><option${item.category==="Hot Drinks"?" selected":""}>Hot Drinks</option><option${item.category==="Iced Drinks"?" selected":""}>Iced Drinks</option><option${item.category==="Frappes"?" selected":""}>Frappes</option><option${item.category==="Italian Soda"?" selected":""}>Italian Soda</option><option${item.category==="Bubble Tea"?" selected":""}>Bubble Tea</option><option${item.category==="Food"?" selected":""}>Food</option></select>
          <input type="number" id="em-stock" value="${stockCount}" min="0" placeholder="Stock"/>
          <input type="file" id="em-img" accept="image/*" style="font-size:11px"/>
          <div style="display:flex;gap:8px;margin-top:4px">
            <button class="btn btn-green btn-sm" onclick="saveMenuItem(${item.id})">✓ Save</button>
            <button class="btn btn-gray btn-sm" onclick="cancelEditMenu()">Cancel</button>
          </div>
        </div>
      </div>`;
    }
    const stockColor = stockCount === 0 ? "#e53935" : stockCount <= 10 ? "#e8a020" : "#4a7c59";
    return `
    <div class="menu-card" style="flex-direction:column; align-items:flex-start;">
      ${imgHtml}
      <div style="width:100%">
        <div class="name">${item.name}</div>
        <div style="display:flex;justify-content:space-between; align-items:center;">
           <div class="price">$${fmt2(item.price)}</div>
           <div style="font-size:11px;color:#4CAF50;font-weight:bold">Profit: $${fmt2(profit)}</div>
        </div>
        <div style="margin-bottom:6px">${catBadge(item.category)}</div>
        <div style="margin-top:6px;font-size:13px;font-weight:bold;color:${stockColor}">📦 Stock: ${stockCount}</div>
      </div>
      <div class="actions" style="margin-top:12px; width:100%; flex-direction:row;">
        <button class="btn btn-orange btn-sm" style="flex:1" onclick="startEditMenu(${item.id})">✏️ Edit</button>
        <button class="btn btn-red btn-sm" style="flex:1" onclick="confirmDelete('menu',${item.id},'${item.name}')">🗑️ Delete</button>
      </div>
    </div>`;
  }).join("");
}

function showAddMenu() { document.getElementById("add-menu-modal").style.display = "flex"; }
function hideAddMenu() { document.getElementById("add-menu-modal").style.display = "none"; }

function addMenuItem() {
  const name  = document.getElementById("nm-name").value.trim();
  const price = parseFloat(document.getElementById("nm-price").value);
  const cost  = parseFloat(document.getElementById("nm-cost").value) || 0;
  const cat   = document.getElementById("nm-cat").value;
  const stock = parseInt(document.getElementById("nm-stock").value) || 0;
  const fileInput = document.getElementById("nm-img");
  
  if (!name || isNaN(price)) return alert("Fill in required fields (Name, Selling Price)!");
  
  function pushItem(imgData) {
     const stockObj = {};
     branches.forEach(b => {
        stockObj[b.name] = stock;
     });
     const newItem = { id: Date.now(), name, price, cost, category: cat, stock: stockObj, image: imgData };
     menu.push(newItem);
     saveState();
     logStock(newItem.id, stock, 'Initial Stock');
     
     document.getElementById("nm-name").value  = "";
     document.getElementById("nm-price").value = "";
     document.getElementById("nm-cost").value = "";
     document.getElementById("nm-stock").value = "50";
     if(fileInput) fileInput.value = "";
     hideAddMenu();
     renderAll();
  }

  if (fileInput && fileInput.files[0]) {
    const reader = new FileReader();
    reader.onload = e => pushItem(e.target.result);
    reader.readAsDataURL(fileInput.files[0]);
  } else {
    pushItem(null);
  }
}

function startEditMenu(id) { editingMenuId = id; renderMenuGrid(); }
function cancelEditMenu()  { editingMenuId = null; renderMenuGrid(); }

function saveMenuItem(id) {
  const name  = document.getElementById("em-name").value.trim();
  const price = parseFloat(document.getElementById("em-price").value);
  const cost  = parseFloat(document.getElementById("em-cost").value) || 0;
  const cat   = document.getElementById("em-cat").value;
  const stock = parseInt(document.getElementById("em-stock").value) || 0;
  const fileInput = document.getElementById("em-img");
  
  if (!name || isNaN(price)) return alert("Fill in required fields!");
  
  let target = menu.find(m => m.id === id);
  if(!target) return;
  
  function saveChanges(imgData) {
      if(typeof target.stock !== 'object') target.stock = { [currentBranch]: target.stock };
      const oldStock = target.stock[currentBranch] || 0;
      target.name = name; target.price = price; target.cost = cost; target.category = cat; target.stock[currentBranch] = stock;
      if (imgData !== undefined) target.image = imgData;
      
      saveState();
      if(stock !== oldStock) {
        logStock(target.id, stock - oldStock, 'Manual Edit');
      }
      editingMenuId = null;
      renderAll();
  }

  if (fileInput && fileInput.files[0]) {
    const reader = new FileReader();
    reader.onload = e => saveChanges(e.target.result);
    reader.readAsDataURL(fileInput.files[0]);
  } else {
    saveChanges(undefined);
  }
}

function filterMenuCat(cat) {
   productCategoryFilter = cat;
   renderMenuGrid();
}
function searchMenu(val) {
   productSearch = val;
   renderMenuGrid();
}
