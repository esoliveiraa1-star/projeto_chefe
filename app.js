(function () {
  "use strict";

  const STORAGE_KEY = "planner:v1:tasks";
  const { interpret, fmt, today, CATEGORIES } = window.PlannerParser;
  const $ = (id) => document.getElementById(id);

  const el = {
    today: $("today"), statOpen: $("statOpen"), statLate: $("statLate"), statDone: $("statDone"),
    form: $("captureForm"), text: $("captureText"), voice: $("voiceBtn"), add: $("addBtn"),
    message: $("message"), filter: $("filter"), list: $("taskList"),
    editor: $("editor"), editorForm: $("editorForm"), editorTitle: $("editorTitle"),
    fTitle: $("fTitle"), fDetails: $("fDetails"), fCategory: $("fCategory"), fPriority: $("fPriority"),
    fDue: $("fDue"), fStatus: $("fStatus"), fDelete: $("fDelete"), fCancel: $("fCancel"),
    exportBtn: $("exportBtn"), importBtn: $("importBtn"), importFile: $("importFile"), install: $("installBtn")
  };

  let tasks = load();
  let editingId = null; // null = nova demanda

  // ---------- armazenamento ----------
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
      return true;
    } catch (e) {
      showMessage("Não foi possível salvar neste aparelho. Libere espaço ou use outro navegador.");
      return false;
    }
  }

  function uid() {
    return window.crypto && crypto.randomUUID
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // ---------- mensagens ----------
  function showMessage(text) {
    el.message.textContent = text;
    el.message.hidden = !text;
  }

  // ---------- renderização ----------
  function todayStr() { return fmt(today()); }

  function isLate(t) { return t.status !== "Concluída" && t.due_date && t.due_date < todayStr(); }

  function sorted(list) {
    return list.slice().sort((a, b) => {
      const da = a.status === "Concluída", db = b.status === "Concluída";
      if (da !== db) return da ? 1 : -1;
      if (a.due_date !== b.due_date) {
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return a.due_date < b.due_date ? -1 : 1;
      }
      return (b.created_at || "").localeCompare(a.created_at || "");
    });
  }

  function node(tag, props, children) {
    const n = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else n.setAttribute(k, v);
    });
    (children || []).forEach((c) => n.appendChild(c));
    return n;
  }

  function formatDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  }

  function render() {
    const open = tasks.filter((t) => t.status !== "Concluída");
    el.statOpen.textContent = open.length;
    el.statLate.textContent = open.filter(isLate).length;
    el.statDone.textContent = tasks.length - open.length;
    el.today.textContent = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

    const shown = sorted(tasks.filter((t) => el.filter.value === "Todas" || t.status === el.filter.value));
    el.list.replaceChildren();

    if (!shown.length) {
      el.list.appendChild(node("div", { class: "empty" }, [
        node("div", { text: "✦" }),
        node("h3", { text: tasks.length ? "Nada neste filtro" : "Nenhuma demanda ainda" }),
        node("p", { class: "muted", text: tasks.length ? "Troque o filtro para ver as outras." : "Toque em “Falar demanda” ou digite a primeira acima." })
      ]));
      return;
    }

    shown.forEach((t) => {
      const meta = node("div", { class: "meta" }, [node("span", { text: t.category })]);
      if (t.priority === "Alta") meta.appendChild(node("span", { class: "high", text: "Prioridade alta" }));
      else meta.appendChild(node("span", { text: "Prioridade " + t.priority.toLowerCase() }));
      if (t.due_date) meta.appendChild(node("span", { class: isLate(t) ? "late" : "", text: (isLate(t) ? "Atrasada · " : "Prazo ") + formatDate(t.due_date) }));

      const title = node("button", { class: "task-title", type: "button", text: t.title, "aria-label": "Editar: " + t.title });
      title.addEventListener("click", () => openEditor(t.id));

      const main = node("div", { class: "task-main" }, [title]);
      if (t.details) main.appendChild(node("p", { text: t.details }));
      main.appendChild(meta);

      const select = node("select", { "aria-label": "Status de " + t.title });
      ["Pendente", "Em andamento", "Aguardando terceiros", "Concluída"].forEach((s) => {
        const o = node("option", { text: s });
        if (s === t.status) o.selected = true;
        select.appendChild(o);
      });
      select.addEventListener("change", () => updateStatus(t.id, select.value));

      el.list.appendChild(node("article", { class: "task" + (t.status === "Concluída" ? " done" : "") }, [
        main, node("div", { class: "task-controls" }, [select])
      ]));
    });
  }

  // ---------- ações ----------
  function updateStatus(id, status) {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    t.status = status;
    t.updated_at = new Date().toISOString();
    save();
    render();
  }

  function openEditor(id, draft) {
    editingId = id;
    const t = id ? tasks.find((x) => x.id === id) : draft;
    if (!t) return;
    el.editorTitle.textContent = id ? "Editar demanda" : "Revisar demanda";
    el.fTitle.value = t.title || "";
    el.fDetails.value = t.details || "";
    el.fCategory.value = t.category;
    el.fPriority.value = t.priority;
    el.fDue.value = t.due_date || "";
    el.fStatus.value = t.status;
    el.fDelete.hidden = !id;
    el.editor.showModal();
    if (!id) el.fTitle.focus();
  }

  el.editorForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const values = {
      title: el.fTitle.value.trim(),
      details: el.fDetails.value.trim() || null,
      category: el.fCategory.value,
      priority: el.fPriority.value,
      due_date: el.fDue.value || null,
      status: el.fStatus.value,
      updated_at: now
    };
    if (!values.title) return;
    if (editingId) {
      Object.assign(tasks.find((x) => x.id === editingId), values);
    } else {
      tasks.unshift({ id: uid(), created_at: now, ...values });
      el.text.value = "";
      el.add.disabled = true;
    }
    if (save()) { showMessage(""); el.editor.close(); render(); }
  });

  el.fCancel.addEventListener("click", () => el.editor.close());

  el.fDelete.addEventListener("click", () => {
    if (!editingId || !confirm("Excluir esta demanda?")) return;
    tasks = tasks.filter((x) => x.id !== editingId);
    save();
    el.editor.close();
    render();
  });

  // ---------- captura ----------
  el.text.addEventListener("input", () => { el.add.disabled = !el.text.value.trim(); });

  el.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = el.text.value.trim();
    if (!text) return;
    showMessage("");
    openEditor(null, interpret(text));
  });

  // ---------- voz ----------
  el.voice.addEventListener("click", () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      showMessage("Este navegador não reconhece voz. Use o microfone do teclado do celular ou digite.");
      return;
    }
    const rec = new SR();
    rec.lang = "pt-BR";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => { el.voice.className = "recording"; el.voice.textContent = "● Ouvindo…"; showMessage(""); };
    rec.onend = () => { el.voice.className = "secondary"; el.voice.textContent = "🎙 Falar demanda"; };
    rec.onerror = (ev) => {
      const offline = ev.error === "network";
      showMessage(offline
        ? "O reconhecimento de voz do navegador precisa de internet. Use o microfone do teclado ou digite."
        : "Não consegui captar o áudio. Tente de novo ou digite.");
    };
    rec.onresult = (ev) => {
      const said = ev.results[0][0].transcript;
      el.text.value = (el.text.value ? el.text.value + " " : "") + said;
      el.add.disabled = false;
    };
    rec.start();
  });

  el.filter.addEventListener("change", render);

  // ---------- backup ----------
  el.exportBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ app: "planner-inteligente", version: 1, exported_at: new Date().toISOString(), tasks }, null, 2)], { type: "application/json" });
    const a = node("a", { href: URL.createObjectURL(blob), download: "planner-backup-" + todayStr() + ".json" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  el.importBtn.addEventListener("click", () => el.importFile.click());

  el.importFile.addEventListener("change", async () => {
    const file = el.importFile.files[0];
    el.importFile.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const incoming = (Array.isArray(data) ? data : data.tasks || []).filter((t) => t && t.id && t.title);
      if (!incoming.length) throw new Error("vazio");
      if (!confirm("Restaurar " + incoming.length + " demanda(s)? Itens com o mesmo código serão substituídos; os demais permanecem.")) return;
      const byId = new Map(tasks.map((t) => [t.id, t]));
      incoming.forEach((t) => byId.set(t.id, {
        category: "Outros", priority: "Média", status: "Pendente", details: null, due_date: null,
        created_at: new Date().toISOString(), ...t
      }));
      tasks = Array.from(byId.values());
      if (save()) { showMessage(""); render(); }
    } catch (e) {
      showMessage("Arquivo de backup inválido.");
    }
  });

  // ---------- instalação e offline ----------
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    el.install.hidden = false;
  });
  el.install.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    el.install.hidden = true;
  });

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  // Pede ao navegador que não apague os dados sozinho quando faltar espaço.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // ---------- início ----------
  CATEGORIES.forEach((c) => el.fCategory.appendChild(node("option", { text: c })));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
  render();
})();
