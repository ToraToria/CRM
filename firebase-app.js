import { initializeApp } from "https://gstatic.com";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp
} from "https://gstatic.com";

const firebaseConfig = {
  apiKey: "AIzaSyCf-_U1sZaB5kOzZpvG1gNaFnl7ybACdEY",
  authDomain: "://firebaseapp.com",
  projectId: "my-project-ebec0",
  storageBucket: "my-project-ebec0.firebasestorage.app",
  messagingSenderId: "823629972865",
  appId: "1:823629972865:web:37c973852937b85c3b1480"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const leadsRef = collection(db, "optiflow_leads");

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("lead-form");
  const statusEl = document.getElementById("form-status");
  const leadsListEl = document.getElementById("live-leads-list");

  // Отправка заявки в Cloud Firestore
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
        const docRef = await addDoc(leadsRef, {
          name,
          contact,
          industry,
          tariff,
          sourcePage,
          createdAt: serverTimestamp()
        });

        form.reset();
        if (statusEl) {
          statusEl.textContent = `Заявка сохранена в Firebase (ID: ${docRef.id.slice(0, 8)}...). Мы свяжемся с вами!`;
          statusEl.classList.add("success");
        }
      } catch (err) {
        console.error("Ошибка записи в Firestore:", err);
        if (statusEl) {
          statusEl.textContent = "Ошибка сохранения. Проверьте правила доступа (Rules) в консоли Firebase.";
          statusEl.classList.add("error");
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Получить бесплатный доступ";
      }
    });
  }

  // Чтение последних 5 заявок в реальном времени
  if (leadsListEl) {
    const q = query(leadsRef, orderBy("createdAt", "desc"), limit(5));
    onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          leadsListEl.innerHTML = '<li class="lead-empty">Пока нет заявок в базе. Оставьте первую через форму выше!</li>';
          return;
        }
        leadsListEl.innerHTML = "";
        snapshot.forEach((doc) => {
          const data = doc.data();
          const li = document.createElement("li");
          li.className = "lead-item";

          const dateStr = data.createdAt?.toDate
            ? data.createdAt.toDate().toLocaleString("ru-RU", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit"
              })
            : "только что";

          li.innerHTML = `
            <div>
              <strong>${escapeHtml(data.name)}</strong>
              <span class="badge-mini">${escapeHtml(data.industry)}</span>
              <span class="badge-mini tariff">${escapeHtml(data.tariff)}</span>
            </div>
            <div class="lead-meta">Страница: ${escapeHtml(data.sourcePage)} • ${dateStr}</div>
          `;
          leadsListEl.appendChild(li);
        });
      },
      (error) => {
        console.error("Ошибка чтения Firestore:", error);
        leadsListEl.innerHTML =
          '<li class="lead-empty">Не удалось загрузить журнал (проверьте Firestore Rules: allow read, write: if true;).</li>';
      }
    );
  }
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
