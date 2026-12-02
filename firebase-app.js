const SUPABASE_URL = "https://gzcoewcinendfwikyegx.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_l5MsxHWMLu2Femxpr2UUYA_1eDTQO2p";
const TABLE_URL = `${SUPABASE_URL}/rest/v1/optiflow_leads`;

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("lead-form");
  const statusEl = document.getElementById("form-status");
  const leadsListEl = document.getElementById("live-leads-list");

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');
      const name = form.querySelector('[name="name"]').value.trim();
      const contact = form.querySelector('[name="contact"]').value.trim();
      const industry = form.querySelector('[name="industry"]')?.value || "Не указана";
      const tariff = form.querySelector('[name="tariff"]')?.value || "Триал 14 дней";
      const source_page = document.body.dataset.page || window.location.pathname;

      if (!name || !contact) return;

      submitBtn.disabled = true;
      submitBtn.textContent = "Отправка в Supabase...";
      if (statusEl) {
        statusEl.textContent = "";
        statusEl.className = "form-status";
      }

      try {
        const res = await fetch(TABLE_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": SUPABASE_PUBLISHABLE_KEY,
            "Prefer": "return=representation"
          },
          body: JSON.stringify({ name, contact, industry, tariff, source_page })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);

        const rowId = Array.isArray(data) && data[0]?.id ? `#${data[0].id}` : "OK";
        form.reset();
        if (statusEl) {
          statusEl.textContent = `Заявка сохранена в базу данных Supabase (${rowId})!`;
          statusEl.classList.add("success");
        }
        loadLeads(leadsListEl);
      } catch (err) {
        console.error("Ошибка Supabase:", err);
        if (statusEl) {
          statusEl.textContent = `Ошибка записи: ${err.message}`;
          statusEl.classList.add("error");
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Получить бесплатный доступ";
      }
    });
  }

  if (leadsListEl) {
    loadLeads(leadsListEl);
    setInterval(() => loadLeads(leadsListEl), 10000);
  }
});

async function loadLeads(leadsListEl) {
  if (!leadsListEl) return;
  try {
    const res = await fetch(`${TABLE_URL}?select=*&order=created_at.desc&limit=5`, {
      headers: {
        "apikey": SUPABASE_PUBLISHABLE_KEY
      }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);

    if (!Array.isArray(data) || data.length === 0) {
      leadsListEl.innerHTML = '<li class="lead-empty">Пока нет заявок в Supabase. Оставьте первую через форму выше!</li>';
      return;
    }

    leadsListEl.innerHTML = "";
    data.forEach((item) => {
      const dateStr = item.created_at
        ? new Date(item.created_at).toLocaleString("ru-RU", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit"
          })
        : "только что";

      const li = document.createElement("li");
      li.className = "lead-item";
      li.innerHTML = `
        <div>
          <strong>${escapeHtml(item.name)}</strong>
          <span class="badge-mini">${escapeHtml(item.industry || "—")}</span>
          <span class="badge-mini tariff">${escapeHtml(item.tariff || "—")}</span>
        </div>
        <div class="lead-meta">Страница: ${escapeHtml(item.source_page || "—")} • ${dateStr}</div>
      `;
      leadsListEl.appendChild(li);
    });
  } catch (err) {
    console.error("Ошибка чтения Supabase:", err);
    leadsListEl.innerHTML = `<li class="lead-empty">Ошибка загрузки из Supabase: ${escapeHtml(err.message)}</li>`;
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// === ЛОГИКА ЛИЧНОГО КАБИНЕТА (Часть 1) ===
const CAB_HEADERS = {
  "Content-Type": "application/json",
  "apikey": SUPABASE_PUBLISHABLE_KEY
};
const USERS_URL = `${SUPABASE_URL}/rest/v1/optiflow_users`;
let currentUser = JSON.parse(localStorage.getItem("optiflow_user") || "null");
let cabAllLeads = [];
let cabFilteredLeads = [];

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("login-form");
  if (!loginForm) return;

  if (currentUser) renderCabinet();

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const pass = document.getElementById("login-pass").value;
    showCabStatus("Проверка данных...", "success");
    try {
      const res = await fetch(`${USERS_URL}?email=eq.${encodeURIComponent(email)}&select=*`, { headers: CAB_HEADERS });
      const users = await res.json();
      if (!res.ok) throw new Error(users.message || `HTTP ${res.status}`);
      if (!Array.isArray(users) || users.length === 0 || users[0].password !== pass) {
        showCabStatus("Неверный email или пароль.", "error");
        return;
      }
      currentUser = users[0];
      localStorage.setItem("optiflow_user", JSON.stringify(currentUser));
      renderCabinet();
    } catch (err) {
      showCabStatus("Ошибка: " + err.message, "error");
    }
  });

  document.getElementById("reg-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const password = document.getElementById("reg-pass").value;
    showCabStatus("Создание аккаунта...", "success");
    try {
      const res = await fetch(USERS_URL, {
        method: "POST",
        headers: { ...CAB_HEADERS, "Prefer": "return=representation" },
        body: JSON.stringify({ name, email, password, role: "client" })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Email уже занят");
      currentUser = data[0];
      localStorage.setItem("optiflow_user", JSON.stringify(currentUser));
      renderCabinet();
    } catch (err) {
      showCabStatus("Ошибка регистрации: " + err.message, "error");
    }
  });

  document.getElementById("cab-lead-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const contact = document.getElementById("cab-contact").value.trim();
    const industry = document.getElementById("cab-industry").value;
    const tariff = document.getElementById("cab-tariff").value;
    try {
      const res = await fetch(TABLE_URL, {
        method: "POST",
        headers: CAB_HEADERS,
        body: JSON.stringify({
          name: currentUser.name,
          contact: `${contact} (${currentUser.email})`,
          industry,
          tariff,
          source_page: "Личный кабинет",
          status: "Новая"
        })
      });
      if (!res.ok) throw new Error("Не удалось создать заявку");
      document.getElementById("cab-contact").value = "";
      loadCabinetLeads();
    } catch (err) {
      alert("Ошибка: " + err.message);
    }
  });
});

window.switchTab = function(tab) {
  document.getElementById("login-form").style.display = tab === "login" ? "flex" : "none";
  document.getElementById("reg-form").style.display = tab === "reg" ? "flex" : "none";
  document.getElementById("tab-login").classList.toggle("active", tab === "login");
  document.getElementById("tab-reg").classList.toggle("active", tab === "reg");
  document.getElementById("auth-status").className = "form-status";
};

window.fillDemo = function(email) {
  window.switchTab("login");
  document.getElementById("login-email").value = email;
  document.getElementById("login-pass").value = "123456";
};

function showCabStatus(msg, type) {
  const el = document.getElementById("auth-status");
  if (!el) return;
  el.textContent = msg;
  el.className = "form-status " + type;
}

window.logout = function() {
  localStorage.removeItem("optiflow_user");
  currentUser = null;
  document.getElementById("cabinet-section").style.display = "none";
  document.getElementById("auth-section").style.display = "block";
};
// === ЛОГИКА ЛИЧНОГО КАБИНЕТА (Часть 2) ===
function renderCabinet() {
  document.getElementById("auth-section").style.display = "none";
  document.getElementById("cabinet-section").style.display = "block";
  document.getElementById("user-greeting").textContent = currentUser.name;
  document.getElementById("user-email-label").textContent = currentUser.email;

  const badge = document.getElementById("user-role-badge");
  const roleMap = {
    client: ["Клиент", "role-client"],
    manager: ["Менеджер отдела продаж", "role-manager"],
    admin: ["Администратор системы", "role-admin"]
  };
  const [label, cls] = roleMap[currentUser.role] || ["Клиент", "role-client"];
  badge.textContent = label;
  badge.className = "role-badge " + cls;

  const isStaff = currentUser.role === "manager" || currentUser.role === "admin";
  document.getElementById("stats-panel").style.display = isStaff ? "grid" : "none";
  document.getElementById("leads-toolbar").style.display = isStaff ? "flex" : "none";
  document.getElementById("btn-export-excel").style.display = isStaff ? "inline-flex" : "none";
  document.getElementById("client-new-lead").style.display = currentUser.role === "client" ? "block" : "none";
  document.getElementById("th-actions").style.display = currentUser.role === "admin" ? "table-cell" : "none";
  document.getElementById("admin-users-panel").style.display = currentUser.role === "admin" ? "block" : "none";
  document.getElementById("leads-table-title").textContent = isStaff ? "Все заявки с сайта (CRM-воронка)" : "Мои заявки и обращения";

  loadCabinetLeads();
  if (currentUser.role === "admin") loadCabUsers();
}

async function loadCabinetLeads() {
  try {
    const res = await fetch(`${TABLE_URL}?select=*&order=created_at.desc`, { headers: CAB_HEADERS });
    const data = await res.json();
    cabAllLeads = Array.isArray(data) ? data : [];
    if (currentUser.role === "client") {
      cabAllLeads = cabAllLeads.filter(l =>
        (l.contact || "").toLowerCase().includes(currentUser.email.toLowerCase()) ||
        (l.name || "").toLowerCase() === currentUser.name.toLowerCase()
      );
    } else {
      updateCabStats(cabAllLeads);
    }
    window.applyLeadsFilter();
  } catch (err) {
    document.getElementById("leads-tbody").innerHTML = `<tr><td colspan="9">Ошибка загрузки: ${escapeHtml(err.message)}</td></tr>`;
  }
}

function updateCabStats(leads) {
  const total = leads.length;
  const countNew = leads.filter(l => (l.status || "Новая") === "Новая").length;
  const countWork = leads.filter(l => l.status === "В работе").length;
  const countPaid = leads.filter(l => l.status === "Оплачена").length;
  const conv = total > 0 ? Math.round((countPaid / total) * 100) : 0;
  let mrr = 0;
  leads.forEach(l => {
    const t = l.tariff || "";
    if (t.includes("2 900")) mrr += 2900;
    else if (t.includes("5 900")) mrr += 5900;
    else mrr += 4400;
  });
  document.getElementById("st-total").textContent = total;
  document.getElementById("st-new").textContent = countNew;
  document.getElementById("st-work").textContent = countWork;
  document.getElementById("st-paid").textContent = `${countPaid} (${conv}%)`;
  document.getElementById("st-mrr").textContent = mrr.toLocaleString("ru-RU") + " ₽";
}

window.applyLeadsFilter = function() {
  const q = (document.getElementById("filter-search")?.value || "").toLowerCase();
  const st = document.getElementById("filter-status")?.value || "";
  const ind = document.getElementById("filter-industry")?.value || "";
  cabFilteredLeads = cabAllLeads.filter(l => {
    const matchText = !q || (l.name || "").toLowerCase().includes(q) || (l.contact || "").toLowerCase().includes(q) || (l.source_page || "").toLowerCase().includes(q);
    const matchSt = !st || (l.status || "Новая") === st;
    const matchInd = !ind || (l.industry || "").includes(ind);
    return matchText && matchSt && matchInd;
  });
  const tbody = document.getElementById("leads-tbody");
  const isStaff = currentUser.role === "manager" || currentUser.role === "admin";
  if (cabFilteredLeads.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9">Заявок не найдено.</td></tr>';
    return;
  }
  tbody.innerHTML = cabFilteredLeads.map(r => {
    const dt = r.created_at ? new Date(r.created_at).toLocaleString("ru-RU", { day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit" }) : "—";
    const curSt = r.status || "Новая";
    const statusCell = isStaff
      ? `<select class="status-sel" onchange="changeStatus(${r.id}, this.value)"><option value="Новая" ${curSt==="Новая"?"selected":""}>Новая</option><option value="В работе" ${curSt==="В работе"?"selected":""}>В работе</option><option value="Оплачена" ${curSt==="Оплачена"?"selected":""}>Оплачена</option></select>`
      : `<strong>${escapeHtml(curSt)}</strong>`;
    const delCell = currentUser.role === "admin" ? `<td><button class="btn-del" onclick="deleteLead(${r.id})">Удалить</button></td>` : "";
    return `<tr><td>#${r.id}</td><td>${dt}</td><td><strong>${escapeHtml(r.name)}</strong></td><td>${escapeHtml(r.contact)}</td><td>${escapeHtml(r.industry || "—")}</td><td>${escapeHtml(r.tariff || "—")}</td><td>${escapeHtml(r.source_page || "—")}</td><td>${statusCell}</td>${delCell}</tr>`;
  }).join("");
};

window.changeStatus = async function(id, status) {
  await fetch(`${TABLE_URL}?id=eq.${id}`, { method: "PATCH", headers: CAB_HEADERS, body: JSON.stringify({ status }) });
  loadCabinetLeads();
};

window.deleteLead = async function(id) {
  if (!confirm("Удалить заявку #" + id + "?")) return;
  await fetch(`${TABLE_URL}?id=eq.${id}`, { method: "DELETE", headers: CAB_HEADERS });
  loadCabinetLeads();
};

window.exportLeadsToExcel = function() {
  if (!cabFilteredLeads.length) return alert("Нет заявок для экспорта.");
  const header = ["ID", "Дата", "Клиент", "Контакт", "Отрасль", "Тариф", "Источник", "Статус"];
  const lines = cabFilteredLeads.map(r => [r.id, r.created_at ? new Date(r.created_at).toLocaleString("ru-RU") : "", r.name || "", r.contact || "", r.industry || "", r.tariff || "", r.source_page || "", r.status || "Новая"].map(v => `"${String(v).replace(/"/g, '""')}"`).join(";"));
  const blob = new Blob(["\uFEFF" + [header.join(";"), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `OptiFlow_Leads_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
};

async function loadCabUsers() {
  const res = await fetch(`${USERS_URL}?select=*&order=id.asc`, { headers: CAB_HEADERS });
  const users = await res.json();
  document.getElementById("users-tbody").innerHTML = (Array.isArray(users) ? users : []).map(u => `<tr><td>#${u.id}</td><td><strong>${escapeHtml(u.name)}</strong></td><td>${escapeHtml(u.email)}</td><td><select class="status-sel" onchange="changeUserRole(${u.id}, this.value)"><option value="client" ${u.role==="client"?"selected":""}>Клиент</option><option value="manager" ${u.role==="manager"?"selected":""}>Менеджер</option><option value="admin" ${u.role==="admin"?"selected":""}>Администратор</option></select></td><td>${u.created_at ? new Date(u.created_at).toLocaleDateString("ru-RU") : "—"}</td></tr>`).join("");
}

window.changeUserRole = async function(id, role) {
  await fetch(`${USERS_URL}?id=eq.${id}`, { method: "PATCH", headers: CAB_HEADERS, body: JSON.stringify({ role }) });
};

}
