// -------------------------------------------------------------
// Security & Verification Utils
// -------------------------------------------------------------
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function displayLoginError(msg) {
  const errBox = document.getElementById('login-error');
  if(errBox) {
     errBox.textContent = msg;
     errBox.style.display = 'block';
  }
}

function clearLoginError() {
  const errBox = document.getElementById('login-error');
  if(errBox) errBox.style.display = 'none';
}

function togglePassword() {
  const pwdInput = document.getElementById('login-password');
  if (pwdInput && pwdInput.type === 'password') {
    pwdInput.type = 'text';
  } else if (pwdInput) {
    pwdInput.type = 'password';
  }
}

function showForgotPassword(show) {
  clearLoginError();
  document.getElementById('login-form-view').style.display = show ? 'none' : 'block';
  document.getElementById('forgot-view').style.display = show ? 'block' : 'none';
  document.getElementById('reset-confirm-view').style.display = 'none';
  document.getElementById('force-reset-view').style.display = 'none';
}

function logSecurityEvent(msg) {
  const logStr = `[${new Date().toLocaleString()}] ${msg}`;
  passwordLogs.unshift(logStr);
  if(passwordLogs.length > 50) passwordLogs = passwordLogs.slice(0, 50);
  saveState();
  renderUsers();
}

async function requestPassReset() {
  clearLoginError();
  const idInput = document.getElementById('reset-id').value.trim();
  if(!idInput) return displayLoginError("Please enter your username or email.");

  const user = users.find(u => u.username === idInput || u.email === idInput);
  if(!user) return displayLoginError("User not found.");

  const token = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit
  const expiry = Date.now() + 15 * 60 * 1000; // 15 mins

  resetTokens = resetTokens.filter(t => t.userId !== user.id); // clear old
  resetTokens.push({ userId: user.id, token, expiry });
  saveState();

  alert(`[SIMULATION] Recovery code sent to ${user.email}:\n\nCODE: ${token}\n\n(Expires in 15 mins)`);
  
  document.getElementById('forgot-view').style.display = 'none';
  document.getElementById('reset-confirm-view').style.display = 'block';
  document.getElementById('reset-token').value = "";
  document.getElementById('reset-new-pass').value = "";
}

async function confirmPassReset() {
  clearLoginError();
  const tokenIn = document.getElementById('reset-token').value.trim();
  const passIn = document.getElementById('reset-new-pass').value.trim();

  if(!tokenIn || !passIn) return displayLoginError("Both code and new password are required.");
  if(passIn.length < 8) return displayLoginError("Password must be at least 8 characters.");

  const rt = resetTokens.find(t => t.token === tokenIn);
  if(!rt || Date.now() > rt.expiry) return displayLoginError("Invalid or expired recovery code.");

  const user = users.find(u => u.id === rt.userId);
  if(user) {
    user.passwordHash = await hashPassword(passIn);
    user.forceReset = false;
    resetTokens = resetTokens.filter(t => t.token !== tokenIn);
    logSecurityEvent(`User '${user.username}' reset their password via recovery code.`);
    alert("Password reset successful! You can now login.");
    showForgotPassword(false);
  }
}

// -------------------------------------------------------------
// Authentication Flow
// -------------------------------------------------------------
function checkAuth() {
  const overlay = document.getElementById('auth-overlay');
  
  if (!currentUser) {
    if(overlay) overlay.style.display = 'flex';
    
    // Populate branch select in login
    const loginBranch = document.getElementById('login-branch');
    if(loginBranch) {
       loginBranch.innerHTML = typeof branches !== 'undefined' ? branches.map(b => `<option value="${b}" ${b===currentBranch?'selected':''}>${b}</option>`).join('') : '<option>Main Branch</option>';
    }
    
    // Check remembered user
    const saved = localStorage.getItem('coffee_savedUser');
    if(saved) {
       document.getElementById('login-username').value = saved;
       document.getElementById('login-remember').checked = true;
    }
  } else {
    if(overlay) overlay.style.display = 'none';
    const lu = document.getElementById('logged-in-user');
    if(lu) lu.textContent = currentUser.username;
    
    if (currentUser.forceReset) {
       if(overlay) overlay.style.display = 'flex';
       document.getElementById('login-form-view').style.display = 'none';
       document.getElementById('force-reset-view').style.display = 'block';
    } else {
       applyRolePermissions();
    }
  }
}

async function executeForceReset() {
    clearLoginError();
    const p1 = document.getElementById('force-reset-pass').value.trim();
    const p2 = document.getElementById('force-reset-pass-confirm').value.trim();

    if(!p1 || !p2) return displayLoginError("Please fill in both password fields.");
    if(p1.length < 8) return displayLoginError("Password must be at least 8 characters.");
    if(p1 !== p2) return displayLoginError("Passwords do not match.");

    if(currentUser) {
        currentUser.passwordHash = await hashPassword(p1);
        currentUser.forceReset = false;
        // Update the user object in the main array too
        const u = users.find(x => x.id === currentUser.id);
        if(u) {
            u.passwordHash = currentUser.passwordHash;
            u.forceReset = false;
        }
        logSecurityEvent(`User '${currentUser.username}' updated password (Force Reset).`);
        saveState();
        alert("Password updated! Access granted.");
        checkAuth();
        renderAll();
    }
}

async function login() {
  clearLoginError();
  const btn = document.getElementById('btn-login');
  
  const userIn = document.getElementById('login-username').value.trim();
  const passIn = document.getElementById('login-password').value.trim();
  const branchIn = document.getElementById('login-branch').value;
  const remIn = document.getElementById('login-remember').checked;

  if (!userIn || !passIn) {
    return displayLoginError("Both username and password are required.");
  }
  
  // Check lockout state
  const lockoutUntil = parseInt(localStorage.getItem('coffee_lockoutUntil') || '0', 10);
  if (Date.now() < lockoutUntil) {
      const waitMins = Math.ceil((lockoutUntil - Date.now()) / 60000);
      return displayLoginError(`Account temporarily locked. Try again in ${waitMins} minute(s).`);
  }

  btn.innerHTML = '⏳ Verifying...';
  btn.disabled = true;

  try {
    const hashedPass = await hashPassword(passIn);
    const user = users.find(u => u.username === userIn);
    
    if (user && user.passwordHash === hashedPass) {
       if (user.status === 'Disabled') {
           return displayLoginError("This account has been disabled. Please contact an admin.");
       }
       // Success
       localStorage.setItem('coffee_loginAttempts', '0'); // reset attempts
       
       // Handle Remember Me
       if(remIn) localStorage.setItem('coffee_savedUser', userIn);
       else localStorage.removeItem('coffee_savedUser');
       
       // Update global state & tracking
       currentUser = user;
       
       // Auto-set branch for non-admins
       if (user.role !== 'admin') {
           const ub = branches.find(b => b.id === user.branchId);
           if (ub) currentBranch = ub.name;
       } else {
           currentBranch = branchIn;
       }
       
       loginHistory.push({
           user: user.username,
           role: user.role,
           branch: currentBranch,
           date: new Date().toISOString().split('T')[0],
           time: new Date().toLocaleTimeString()
       });
       if(loginHistory.length > 100) loginHistory = loginHistory.slice(-100);
       
       saveState();
       
       // Clean UI
       document.getElementById('login-password').value = '';
       checkAuth();
       renderAll();
       
       // Role-based routing
       if (user.role === 'admin' || user.role === 'manager') {
           switchTab('dashboard');
       } else {
           switchTab('pos');
       }
       
    } else {
       // Failed
       let attempts = parseInt(localStorage.getItem('coffee_loginAttempts') || '0', 10);
       attempts++;
       if (attempts >= 3) {
           // Lockout for 3 minutes
           localStorage.setItem('coffee_lockoutUntil', (Date.now() + 3 * 60 * 1000).toString());
           localStorage.setItem('coffee_loginAttempts', '0');
           displayLoginError("Too many failed attempts. Account locked for 3 minutes.");
       } else {
           localStorage.setItem('coffee_loginAttempts', attempts.toString());
           displayLoginError(`Invalid username or password. Remaining attempts: ${3 - attempts}`);
       }
    }
  } catch(e) {
      displayLoginError("An unexpected error occurred during login.");
      console.error(e);
  } finally {
      btn.innerHTML = 'Login';
      btn.disabled = false;
  }
}

function logout() {
  currentUser = null;
  saveState();
  checkAuth();
}

function applyRolePermissions() {
  if (!currentUser) return;

  const btns = document.querySelectorAll('.sidebar-btn');
  btns.forEach(btn => {
    const txt = btn.textContent;
    btn.style.display = ''; // reset

    if (currentUser.role === 'cashier') {
       if (txt.includes('Dashboard') || txt.includes('Reports') || txt.includes('Menu') || txt.includes('Staff') || txt.includes('Branches')) {
         btn.style.display = 'none';
       }
    } else if (currentUser.role === 'manager') {
       if (txt.includes('Menu') || txt.includes('Staff') || txt.includes('Branches')) {
         btn.style.display = 'none';
       }
    }
  });

  // Main branch switcher restricted to Admin
  const branchSel = document.getElementById('branch-select');
  if (branchSel) {
     branchSel.innerHTML = branches.map(b => `<option value="${b.name}" ${b.name===currentBranch?'selected':''}>${b.name}</option>`).join('');
     branchSel.disabled = (currentUser.role !== 'admin');
  }

  // Branch filter in History
  const historyBranchSel = document.getElementById('sales-filter-branch');
  if (historyBranchSel) {
     if (currentUser.role === 'admin') {
        if(historyBranchSel.options.length <= 1) {
           historyBranchSel.innerHTML = '<option value="All">All Branches</option>' + branches.map(b => `<option value="${b.name}">${b.name}</option>`).join('');
        }
        historyBranchSel.disabled = false;
     } else {
        historyBranchSel.innerHTML = `<option value="${currentBranch}">${currentBranch}</option>`;
        historyBranchSel.disabled = true;
     }
  }

  // Sync Reports dropdown
  if (typeof initReportFilters === 'function') initReportFilters();
}

// -------------------------------------------------------------
// Admin User Management
// -------------------------------------------------------------
function renderUsers() {
  const tbody = document.getElementById('users-table-body');
  if(!tbody) return;

  tbody.innerHTML = users.map(u => {
    const br = branches.find(b => b.id === u.branchId);
    const branchName = u.branchId === 0 ? 'All Branches' : (br ? br.name : 'Unknown');
    const statusCol = u.status === 'Active' ? '<span style="color:#2e7d32">✅ Active</span>' : '<span style="color:#666">⚪ Disabled</span>';
    const forceResetStr = u.forceReset ? ' <span title="Force Reset Active">⚠️</span>' : '';

    return `<tr>
      <td style="font-weight:bold">${u.username}${forceResetStr}</td>
      <td><span class="badge ${u.role==='admin'?'badge-brown':(u.role==='manager'?'badge-green':'badge-gray')}">${u.role.toUpperCase()}</span></td>
      <td>${branchName}</td>
      <td>${statusCol}</td>
      <td>
        <button class="btn btn-sm btn-brown" onclick="adminChangePassword(${u.id})" title="Change Password">🔑</button>
        <button class="btn btn-sm ${u.status === 'Active' ? 'btn-orange' : 'btn-green'}" onclick="adminToggleUserStatus(${u.id})">
           ${u.status === 'Active' ? '🚫' : '✔️'}
        </button>
        <button class="btn btn-sm btn-brown" onclick="adminToggleForceReset(${u.id})" title="Toggle Force Reset">🔄</button>
        <button class="btn btn-sm btn-gray" onclick="deleteUser(${u.id})">🗑️</button>
      </td>
    </tr>`;
  }).join('');

  const logBox = document.getElementById('security-logs');
  if(logBox) logBox.innerHTML = passwordLogs.join('<br>');

  // Sync branch dropdown in Add User form
  const nuBranch = document.getElementById('nu-branch');
  if(nuBranch) {
    nuBranch.innerHTML = '<option value="0">All Branches (Admin Only)</option>' + branches.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
  }
}

function showAddStaff() { document.getElementById('add-staff-form').style.display = 'block'; }
function hideAddStaff() { document.getElementById('add-staff-form').style.display = 'none'; }

async function addStaffUser() {
  const name = document.getElementById('nu-name').value.trim();
  const email = document.getElementById('nu-email').value.trim();
  const role = document.getElementById('nu-role').value;
  const bId = parseInt(document.getElementById('nu-branch').value);
  const status = document.getElementById('nu-status').value;
  const pass = document.getElementById('nu-pass').value.trim();

  if(!name || !pass) return alert("Username and initial password are required.");
  if(users.some(u => u.username === name)) return alert("Username already exists.");

  const newUser = {
    id: Date.now(),
    username: name,
    email: email,
    role: role,
    branchId: bId,
    status: status,
    passwordHash: await hashPassword(pass),
    forceReset: true
  };

  users.push(newUser);
  logSecurityEvent(`Admin added new user '${name}' for branch ${bId}.`);
  saveState();
  hideAddStaff();
  renderUsers();
}

function adminToggleUserStatus(userId) {
  const user = users.find(u => u.id === userId);
  if(!user) return;
  if(user.username === 'admin') return alert("Cannot disable the primary admin account.");
  user.status = user.status === 'Active' ? 'Disabled' : 'Active';
  logSecurityEvent(`Admin set status of '${user.username}' to ${user.status}.`);
  saveState();
  renderUsers();
}

function deleteUser(userId) {
  const user = users.find(u => u.id === userId);
  if(!user) return;
  if(user.username === 'admin') return alert("Cannot delete the primary admin account.");
  if(!confirm(`Are you sure you want to permanently delete user '${user.username}'?`)) return;
  users = users.filter(u => u.id !== userId);
  logSecurityEvent(`Admin deleted user account '${user.username}'.`);
  saveState();
  renderUsers();
}

// -------------------------------------------------------------
// Branch Management
// -------------------------------------------------------------
function renderBranches() {
  const tbody = document.getElementById('branches-table-body');
  if(!tbody) return;

  tbody.innerHTML = branches.map(b => `
    <tr>
      <td>${b.id}</td>
      <td style="font-weight:bold">${b.name}</td>
      <td>${b.location}</td>
      <td>${b.contact}</td>
      <td><span class="badge ${b.status==='Active'?'badge-green':'badge-gray'}">${b.status}</span></td>
      <td>
        <button class="btn btn-sm btn-brown" onclick="editBranch(${b.id})">✏️</button>
        <button class="btn btn-sm btn-gray" onclick="deleteBranch(${b.id})">🗑️</button>
      </td>
    </tr>
  `).join('');
}

function showAddBranch() {
  document.getElementById('branch-form-title').textContent = "Add New Branch";
  document.getElementById('eb-id').value = "";
  document.getElementById('eb-name').value = "";
  document.getElementById('eb-location').value = "";
  document.getElementById('eb-contact').value = "";
  document.getElementById('eb-status').value = "Active";
  document.getElementById('add-branch-form').style.display = 'block';
}

function hideAddBranch() { document.getElementById('add-branch-form').style.display = 'none'; }

function saveBranch() {
  const id = document.getElementById('eb-id').value;
  const name = document.getElementById('eb-name').value.trim();
  const loc = document.getElementById('eb-location').value.trim();
  const con = document.getElementById('eb-contact').value.trim();
  const stat = document.getElementById('eb-status').value;

  if(!name) return alert("Branch name is required.");

  if(id) {
    // Edit
    const b = branches.find(x => x.id === parseInt(id));
    if(b) {
      b.name = name;
      b.location = loc;
      b.contact = con;
      b.status = stat;
    }
  } else {
    // Add
    const newB = { id: Date.now(), name, location: loc, contact: con, status: stat };
    branches.push(newB);
  }

  saveState();
  hideAddBranch();
  renderBranches();
  // Update header and other dropdowns
  const bSel = document.getElementById('branch-select');
  if(bSel) bSel.innerHTML = branches.map(b => `<option value="${b.name}" ${b.name===currentBranch?'selected':''}>${b.name}</option>`).join('');
}

function editBranch(id) {
  const b = branches.find(x => x.id === id);
  if(!b) return;
  document.getElementById('branch-form-title').textContent = "Edit Branch";
  document.getElementById('eb-id').value = b.id;
  document.getElementById('eb-name').value = b.name;
  document.getElementById('eb-location').value = b.location;
  document.getElementById('eb-contact').value = b.contact;
  document.getElementById('eb-status').value = b.status;
  document.getElementById('add-branch-form').style.display = 'block';
}

function deleteBranch(id) {
  if(branches.length <= 1) return alert("You must have at least one branch.");
  const b = branches.find(x => x.id === id);
  if(!b) return;
  if(!confirm(`Delete branch "${b.name}"? This will not delete sales data, but staff assigned to this branch may lose access.`)) return;
  
  branches = branches.filter(x => x.id !== id);
  saveState();
  renderBranches();
}

function updateBranch() {
  const sel = document.getElementById('branch-select');
  if(sel) {
    currentBranch = sel.value;
    saveState();
    renderAll();
  }
}

document.addEventListener('DOMContentLoaded', () => {
   const bSel = document.getElementById('branch-select');
   if(bSel) {
     bSel.innerHTML = branches.map(b => `<option value="${b}" ${b===currentBranch?'selected':''}>${b}</option>`).join('');
   }
   checkAuth();
});
