const SUPABASE_URL = "https://gzcoewcinendfwikyegx.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_l5MsxHWMLu2Femxpr2UUYA_1eDTQO2p";
const TABLE_URL = `${SUPABASE_URL}/rest/v1/optiflow_leads`;
const USERS_URL = `${SUPABASE_URL}/rest/v1/optiflow_users`;
const API_HEADERS = {
  "Content-Type": "application/json",
  "apikey": SUPABASE_PUBLISHABLE_KEY,
  "Authorization": `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
};

// === 1. ПУБЛИЧНАЯ ФОРМА ЗАЯВКИ (главная и отраслевые страницы) ===
let landingPollTimer = null;

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("lead-form");
  const statusEl = document.getElementById("form-status");
  const leadsListEl = document.getElementById("live-leads-list");

  if (form) {
    let isSubmitting = false; // защита от двойной отправки
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSubmitting) return;
      const submitBtn = form.querySelector('button[type="submit"]');
      const name = form.querySelector('[name="name"]').value.trim();
      const contact = form.querySelector('[name="contact"]').value.trim();
      const industry = form.querySelector('[name="industry"]')?.value || "Не указана";
      const tariff = form.querySelector('[name="tariff"]')?.value || "Триал 14 дней";
      const source_page = document.body.dataset.page || window.location.pathname;

      if (!name || !contact) return;

      isSubmitting = true;
      submitBtn.disabled = true;
      submitBtn.textContent = "Отправка в Supabase...";
      if (statusEl) {
        statusEl.textContent = "";
        statusEl.className = "form-status";
      }

      try {
        const res = await fetch(TABLE_URL, {
          method: "POST",
          headers: { ...API_HEADERS, "Prefer": "return=representation" },
          body: JSON.stringify({ name, contact, industry, tariff, source_page })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);

        const rowId = Array.isArray(data) && data[0]?.id ? `#${data[0].id}` : "OK";
        form.reset();
        if (statusEl) {
          statusEl.textContent = `Заявка сохранена в базе данных (${rowId})!`;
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
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.textContent = "Получить бесплатный доступ";
      }
    });
  }

  if (leadsListEl) {
    loadLeads(leadsListEl);
    // Опрос обновлений только пока вкладка видна; таймер храним и чистим при уходе
    clearInterval(landingPollTimer);
    landingPollTimer = setInterval(() => {
      if (document.hidden) return;
      loadLeads(leadsListEl);
    }, 10000);
    window.addEventListener("pagehide", () => clearInterval(landingPollTimer));
  }
});

async function loadLeads(leadsListEl) {
  if (!leadsListEl) return;
  try {
    const res = await fetch(`${TABLE_URL}?select=*&order=created_at.desc&limit=5`, {
      headers: { "apikey": SUPABASE_PUBLISHABLE_KEY }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);

    if (!Array.isArray(data) || data.length === 0) {
      leadsListEl.innerHTML = '<li class="lead-empty">Пока нет заявок. Оставьте первую через форму выше!</li>';
      return;
    }

    leadsListEl.innerHTML = "";
    data.forEach((item) => {
      const dateStr = item.created_at
        ? new Date(item.created_at).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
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
}

// === 2. СОСТОЯНИЕ АВТОРИЗАЦИИ ЛИЧНОГО КАБИНЕТА ===
let currentUser = null;   // полный объект пользователя (с паролем — только в памяти!)
let cabAllLeads = [];
let cabFilteredLeads = [];
let cabPollTimer = null;

try {
  // В localStorage храним ТОЛЬКО безопасное поле user_id (без email, имени и пароля)
  const savedId = parseInt(localStorage.getItem("optiflow_user_id"), 10);
  if (savedId) currentUser = { id: savedId }; // временная заглушка до подтверждения на сервере
} catch (e) {
  currentUser = null;
}

function showCabStatus(message, type) {
  const el = document.getElementById("auth-status");
  if (!el) return;
  el.textContent = message;
  el.className = "form-status" + (type ? " " + type : "");
}

window.switchTab = function(tab) {
  const loginForm = document.getElementById("login-form");
  const regForm = document.getElementById("reg-form");
  const tabLogin = document.getElementById("tab-login");
  const tabReg = document.getElementById("tab-reg");
  if (!loginForm || !regForm) return;
  loginForm.style.display = tab === "login" ? "flex" : "none";
  regForm.style.display = tab === "reg" ? "flex" : "none";
  tabLogin?.classList.toggle("active", tab === "login");
  tabReg?.classList.toggle("active", tab === "reg");
  showCabStatus("", "");
};

window.fillDemo = function(email) {
  const emailEl = document.getElementById("login-email");
  const passEl = document.getElementById("login-pass");
  if (!emailEl || !passEl) return;
  switchTab("login");
  emailEl.value = email;
  passEl.value = "123456";
};

window.logout = function() {
  currentUser = null;
  cabAllLeads = [];
  cabFilteredLeads = [];
  clearInterval(cabPollTimer);
  localStorage.removeItem("optiflow_user_id");
  document.getElementById("cabinet-section").style.display = "none";
  document.getElementById("auth-section").style.display = "block";
  document.getElementById("login-form")?.reset();
  document.getElementById("reg-form")?.reset();
  showCabStatus("Вы вышли из аккаунта.", "success");
};

// Простое необратимое хеширование пароля (SHA-256).
// ВАЖНО: это компромисс для статического сайта без бэкенда. Полноценное
// хранение паролей требует bcrypt/argon2 на сервере или Supabase Auth.
async function hashPassword(pass) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pass));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

// === 3А. ОБРАБОТЧИКИ ФОРМ ВХОДА, РЕГИСТРАЦИИ И ЗАЯВОК В КАБИНЕТЕ ===
document.addEventListener("DOMContentLoaded", async () => {
  const loginForm = document.getElementById("login-form");
  if (!loginForm) return;

  // Привязка полей поиска/фильтров к функции фильтрации
  ["filter-search", "filter-status", "filter-industry"].forEach((id) => {
    const el = document.getElementById(id);
    if (el && !el.dataset.bound) {
      el.dataset.bound = "1";
      el.addEventListener(el.tagName === "INPUT" ? "input" : "change", () => window.applyLeadsFilter());
    }
  });

  // Восстановление сессии: по сохранённому id подтягиваем данные с сервера
  if (currentUser?.id) {
    try {
      const res = await fetch(`${USERS_URL}?id=eq.${currentUser.id}&select=id,name,email,role,password_hash`, { headers: API_HEADERS });
      const users = await res.json();
      if (res.ok && Array.isArray(users) && users.length > 0) {
        currentUser = users[0];
        renderCabinet();
      } else {
        localStorage.removeItem("optiflow_user_id");
        currentUser = null;
      }
    } catch (e) {
      currentUser = null;
    }
  }

  let isAuthBusy = false; // защита от двойной отправки форм входа/регистрации

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isAuthBusy) return;
    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const pass = document.getElementById("login-pass").value;
    if (!email || !pass) { showCabStatus("Заполните email и пароль.", "error"); return; }
    isAuthBusy = true;
    showCabStatus("Проверка данных...", "success");
    try {
      const res = await fetch(`${USERS_URL}?email=eq.${encodeURIComponent(email)}&select=*`, { headers: API_HEADERS });
      const users = await res.json();
      if (!res.ok) throw new Error(users.message || `HTTP ${res.status}`);
      const user = Array.isArray(users) ? users[0] : null;
      // Сравниваем хеши; старая строка password (открытый текст) поддержана для миграции
      const ok = user && (
        (user.password_hash && user.password_hash === await hashPassword(pass)) ||
        (!user.password_hash && user.password === pass)
      );
      if (!ok) {
        showCabStatus("Неверный email или пароль.", "error");
        return;
      }
      delete user.password; // не держим открытый пароль даже в памяти
      currentUser = user;
      localStorage.setItem("optiflow_user_id", String(user.id));
      renderCabinet();
    } catch (err) {
      showCabStatus("Ошибка входа: " + err.message, "error");
    } finally {
      isAuthBusy = false;
    }
  });

  document.getElementById("reg-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isAuthBusy) return;
    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const password = document.getElementById("reg-pass").value;
    if (password.length < 6) { showCabStatus("Пароль должен быть не короче 6 символов.", "error"); return; }
    isAuthBusy = true;
    showCabStatus("Создание аккаунта...", "success");
    try {
      const res = await fetch(USERS_URL, {
        method: "POST",
        headers: { ...API_HEADERS, "Prefer": "return=representation" },
        body: JSON.stringify({ name, email, password_hash: await hashPassword(password), role: "client" })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(typeof data === "object" && data.message ? data.message : "Email уже занят");
      currentUser = data[0];
      delete currentUser.password;
      localStorage.setItem("optiflow_user_id", String(currentUser.id));
      showCabStatus("Аккаунт создан!", "success");
      renderCabinet();
    } catch (err) {
      showCabStatus("Ошибка регистрации: " + err.message, "error");
    } finally {
      isAuthBusy = false;
    }
  });

  document.getElementById("cab-lead-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) { showCabStatus("Сначала войдите в аккаунт.", "error"); return; }
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn.disabled) return;
    const contact = document.getElementById("cab-contact").value.trim();
    if (!contact) { alert("Укажите телефон или email для связи."); return; }
    const industry = document.getElementById("cab-industry").value;
    const tariff = document.getElementById("cab-tariff").value;
    btn.disabled = true;
    btn.textContent = "Отправка...";
    try {
      const res = await fetch(TABLE_URL, {
        method: "POST",
        headers: API_HEADERS,
        body: JSON.stringify({
          name: currentUser.name,
          contact,
          owner_email: currentUser.email, // точная привязка заявки к аккаунту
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
    } finally {
      btn.disabled = false;
      btn.textContent = "Отправить заявку";
    }
  });
});

// === 3Б. ОТРИСОВКА КАБИНЕТА, ЗАГРУЗКА ЗАЯВОК И KPI ===
function renderCabinet() {
  document.getElementById("auth-section").style.display = "none";
  document.getElementById("cabinet-section").style.display = "block";
  document.getElementById("user-greeting").textContent = "Добро пожаловать, " + currentUser.name + "!";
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

  // Автообновление таблиц в кабинете только при активной вкладке; очистка при уходе
  clearInterval(cabPollTimer);
  cabPollTimer = setInterval(() => {
    if (!document.hidden) loadCabinetLeads();
  }, 15000);
  window.addEventListener("pagehide", () => clearInterval(cabPollTimer));
}

async function loadCabinetLeads() {
  try {
    const res = await fetch(`${TABLE_URL}?select=*&order=created_at.desc`, { headers: API_HEADERS });
    const data = await res.json();
    if (!res.ok) throw new Error((data && data.message) || `HTTP ${res.status}`);
    cabAllLeads = Array.isArray(data) ? data : [];
    if (currentUser.role === "client") {
      // Точная фильтрация: сначала по полю owner_email, затем по контакту/имени
      const myEmail = (currentUser.email || "").toLowerCase();
      const myName = (currentUser.name || "").toLowerCase();
      cabAllLeads = cabAllLeads.filter(l =>
        (l.owner_email || "").toLowerCase() === myEmail ||
        (l.contact || "").toLowerCase().includes(myEmail) ||
        ((l.name || "").toLowerCase() === myName && !!myName)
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
  // MRR считаем только по ОПЛАЧЕННЫМ заявкам; триал/пилот не приносит выручки
  let mrr = 0;
  leads.filter(l => l.status === "Оплачена").forEach(l => {
    const t = l.tariff || "";
    if (/2\s?900/.test(t)) mrr += 2900;
    else if (/5\s?900/.test(t)) mrr += 5900;
    // «Триал», «пилот» и неизвестные тарифы = 0 ₽
  });
  document.getElementById("st-total").textContent = total;
  document.getElementById("st-new").textContent = countNew;
  document.getElementById("st-work").textContent = countWork;
  document.getElementById("st-paid").textContent = `${countPaid} (${conv}%)`;
  document.getElementById("st-mrr").textContent = mrr.toLocaleString("ru-RU") + " ₽";
}

// === 3В. ФИЛЬТРЫ ПОИСКА, ЭКСПОРТ В EXCEL И УПРАВЛЕНИЕ РОЛЯМИ ===
window.applyLeadsFilter = function() {
  if (!currentUser) return;
  const q = (document.getElementById("filter-search")?.value || "").toLowerCase();
  const st = document.getElementById("filter-status")?.value || "";
  const ind = document.getElementById("filter-industry")?.value || "";
  cabFilteredLeads = cabAllLeads.filter(l => {
    const matchText = !q ||
      (l.name || "").toLowerCase().includes(q) ||
      (l.contact || "").toLowerCase().includes(q) ||
      (l.source_page || "").toLowerCase().includes(q);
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
  try {
    const res = await fetch(`${TABLE_URL}?id=eq.${id}`, { method: "PATCH", headers: API_HEADERS, body: JSON.stringify({ status }) });
    if (!res.ok) throw new Error("Не удалось изменить статус");
    loadCabinetLeads();
  } catch (err) {
    alert("Ошибка: " + err.message);
  }
};

window.deleteLead = async function(id) {
  if (!confirm("Удалить заявку #" + id + "?")) return;
  try {
    const res = await fetch(`${TABLE_URL}?id=eq.${id}`, { method: "DELETE", headers: API_HEADERS });
    if (!res.ok) throw new Error("Не удалось удалить заявку");
    loadCabinetLeads();
  } catch (err) {
    alert("Ошибка: " + err.message);
  }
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
  URL.revokeObjectURL(a.href);
};

async function loadCabUsers() {
  try {
    const res = await fetch(`${USERS_URL}?select=id,name,email,role,created_at&order=id.asc`, { headers: API_HEADERS });
    const users = await res.json();
    if (!res.ok) throw new Error((users && users.message) || `HTTP ${res.status}`);
    document.getElementById("users-tbody").innerHTML = (Array.isArray(users) ? users : []).map(u => `<tr><td>#${u.id}</td><td><strong>${escapeHtml(u.name)}</strong></td><td>${escapeHtml(u.email)}</td><td><select class="status-sel" onchange="changeUserRole(${u.id}, this.value)"><option value="client" ${u.role==="client"?"selected":""}>Клиент</option><option value="manager" ${u.role==="manager"?"selected":""}>Менеджер</option><option value="admin" ${u.role==="admin"?"selected":""}>Администратор</option></select></td><td>${u.created_at ? new Date(u.created_at).toLocaleDateString("ru-RU") : "—"}</td></tr>`).join("");
  } catch (err) {
    document.getElementById("users-tbody").innerHTML = `<tr><td colspan="5">Ошибка загрузки пользователей: ${escapeHtml(err.message)}</td></tr>`;
  }
}

window.changeUserRole = async function(id, role) {
  try {
    const res = await fetch(`${USERS_URL}?id=eq.${id}`, { method: "PATCH", headers: API_HEADERS, body: JSON.stringify({ role }) });
    if (!res.ok) throw new Error("Не удалось изменить роль");
  } catch (err) {
    alert("Ошибка: " + err.message);
  }
};
