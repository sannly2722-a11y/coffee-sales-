const todayStr = () => new Date().toISOString().split("T")[0];
const nowTime  = () => new Date().toTimeString().slice(0, 5);
const fmt2     = n  => Number(n).toFixed(2);

function catBadge(cat) {
  if (cat === "Hot" || cat.includes("Hot")) return `<span class="badge-hot">🔥 ${cat}</span>`;
  if (cat === "Food") return `<span class="badge-hot" style="background:#fff3e0;color:#e65100">🍔 ${cat}</span>`;
  if (cat === "Frappes") return `<span class="badge-cold" style="background:#f3e5f5;color:#6a1b9a">🥤 ${cat}</span>`;
  if (cat === "Italian Soda") return `<span class="badge-cold" style="background:#e0f7fa;color:#00838f">🍹 ${cat}</span>`;
  if (cat === "Bubble Tea") return `<span class="badge-cold" style="background:#efebe9;color:#4e342e">🧋 ${cat}</span>`;
  return `<span class="badge-cold">🧊 ${cat}</span>`;
}

function sugarBadge(v) {
  v = v ?? 100;
  let bg, col;
  if (v === 0)       { bg="#e8f5e9"; col="#2e7d32"; }
  else if (v <= 25)  { bg="#f1f8e9"; col="#558b2f"; }
  else if (v <= 50)  { bg="#fff8e1"; col="#f9a825"; }
  else if (v <= 75)  { bg="#fff3e0"; col="#e65100"; }
  else               { bg="#fce4ec"; col="#c62828"; }
  return `<span class="sugar-badge" style="background:${bg};color:${col}">🍬 ${v}%</span>`;
}
