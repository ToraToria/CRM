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
}
