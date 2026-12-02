const PROJECT_ID = "my-project-ebec0";
const API_KEY = "AIzaSyCf-_U1sZaB5kOzZpvG1gNaFnl7ybACdEY";
const COLLECTION = "optiflow_leads";
const BASE_URL = `https://googleapis.com{PROJECT_ID}/databases/(default)/documents/${COLLECTION}`;

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("lead-form");
  const statusEl = document.getElementById("form-status");
  const leadsListEl = document.getElementById("live-leads-list");

  // Отправка заявки напрямую в Firestore через REST API
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"]');
      const name = form.querySelector('[name="name"]').value.trim();
      const contact = form.querySelector('[name="contact"]').value.trim();
      const industry = form.querySelector('[name="industry"]')?.value || "Не указана";
      const tariff = form.querySelector('[name="tariff"]')?.value || "Триал 14 дней";
      const sourcePage = document.body.dataset.page || window.location.pathname;

      if (!name || !contact) return;

      submitBtn.disabled = true;
      submitBtn.textContent = "Отправка в базу...";
      if (statusEl) {
        statusEl.textContent = "";
        statusEl.className = "form-status";
      }

      try {
        const res = await fetch(`${BASE_URL}?key=${API_KEY}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fields: {
              name: { stringValue: name },
              contact: { stringValue: contact },
              industry: { stringValue: industry },
              tariff: { stringValue: tariff },
              sourcePage: { stringValue: sourcePage },
              createdAt: { timestampValue: new Date().toISOString() }
            }
          })
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error?.message || `HTTP ${res.status}`);
        }

        const docId = data.name ? data.name.split("/").pop().slice(0, 8) : "OK";
        form.reset();
        if (statusEl) {
          statusEl.textContent = `Заявка сохранена в Firebase (ID: ${docId}...). Мы свяжемся с вами!`;
          statusEl.classList.add("success");
        }
        loadLeads(leadsListEl);
      } catch (err) {
        console.error("Ошибка записи в Firestore:", err);
        if (statusEl) {
          statusEl.textContent = `Ошибка: ${err.message}. Проверьте Rules в консоли Firebase.`;
          statusEl.classList.add("error");
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Получить бесплатный доступ";
      }
    });
  }

  // Загрузка последних заявок из базы и автообновление каждые 10 секунд
  if (leadsListEl) {
    loadLeads(leadsListEl);
    setInterval(() => loadLeads(leadsListEl), 10000);
  }
});

async function loadLeads(leadsListEl) {
  if (!leadsListEl) return;
  try {
    const res = await fetch(`${BASE_URL}?key=${API_KEY}&pageSize=20`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error?.message || `HTTP ${res.status}`);
    }

    const docs = data.documents || [];
    if (docs.length === 0) {
      leadsListEl.innerHTML = '<li class="lead-empty">Пока нет заявок в базе. Оставьте первую через форму выше!</li>';
      return;
    }

    // Сортируем по дате создания (свежие сверху) и берём 5 последних
    docs.sort((a, b) => {
      const tA = a.fields?.createdAt?.timestampValue || "";
      const tB = b.fields?.createdAt?.timestampValue || "";
      return tB.localeCompare(tA);
    });

    leadsListEl.innerHTML = "";
    docs.slice(0, 5).forEach((doc) => {
      const f = doc.fields || {};
      const name = f.name?.stringValue || "Без имени";
      const industry = f.industry?.stringValue || "—";
      const tariff = f.tariff?.stringValue || "—";
      const sourcePage = f.sourcePage?.stringValue || "—";
      const rawDate = f.createdAt?.timestampValue;

      const dateStr = rawDate
        ? new Date(rawDate).toLocaleString("ru-RU", {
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
          <strong>${escapeHtml(name)}</strong>
          <span class="badge-mini">${escapeHtml(industry)}</span>
          <span class="badge-mini tariff">${escapeHtml(tariff)}</span>
        </div>
        <div class="lead-meta">Страница: ${escapeHtml(sourcePage)} • ${dateStr}</div>
      `;
      leadsListEl.appendChild(li);
    });
  } catch (err) {
    console.error("Ошибка чтения Firestore:", err);
    leadsListEl.innerHTML = `<li class="lead-empty">Ошибка подключения к базе: ${escapeHtml(err.message)}</li>`;
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
