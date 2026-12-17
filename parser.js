// Interpretador local de demandas em português do Brasil.
// Substitui a chamada à OpenAI: roda no próprio aparelho, sem internet e sem enviar dados a ninguém.
(function (root) {
  const CATEGORIES = ["Pessoal", "Projetos", "Trabalho", "Financeiro", "Estudos", "Outros"];

  const WEEKDAYS = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
  const MONTHS = {
    janeiro: 0, fevereiro: 1, marco: 2, abril: 3, maio: 4, junho: 5,
    julho: 6, agosto: 7, setembro: 8, outubro: 9, novembro: 10, dezembro: 11
  };

  const KEYWORDS = {
    Financeiro: ["boleto", "fatura", "pagar", "pagamento", "orcamento", "imposto", "reembolso", "banco", "pix", "nota fiscal", "cartao", "parcela", "financeiro", "salario", "fechamento"],
    Estudos: ["estudar", "estudo", "curso", "prova", "aula", "artigo", "faculdade", "tcc", "ler o livro", "leitura", "pos-graduacao", "mestrado", "seminario"],
    Trabalho: ["reuniao", "cliente", "relatorio", "e-mail", "email", "contrato", "fornecedor", "equipe", "cobrar", "ligar para", "ata", "proposta", "apresentacao", "chefe", "diretoria"],
    Projetos: ["projeto", "entrega", "cronograma", "implantacao", "sprint", "escopo", "planejamento", "marco do projeto", "roadmap"],
    Pessoal: ["medico", "consulta", "mercado", "familia", "academia", "aniversario", "casa", "dentista", "exame", "viagem", "presente", "filho", "filha", "mae", "pai", "carro"]
  };

  const HIGH = ["urgente", "urgencia", "com urgencia", "importante", "prioridade alta", "alta prioridade", "critico", "o quanto antes", "sem falta", "inadiavel"];
  const LOW = ["quando puder", "sem pressa", "baixa prioridade", "prioridade baixa", "quando der", "se der tempo"];

  const FILLERS = [
    /^(?:eu\s+)?(?:preciso|tenho que|tenho de|devo|quero|vou)\s+/i,
    /^(?:me\s+)?(?:lembra|lembrar|lembre)(?:\s+(?:de|-me de))?\s+/i,
    /^(?:anota|anotar|registra|registrar|adiciona|adicionar)\s+(?:ai\s+)?(?:que\s+)?/i,
    /^(?:lembrete|tarefa|demanda)\s*[:\-]\s*/i
  ];

  // ---------- utilidades ----------
  const pad = (n) => String(n).padStart(2, "0");

  // Data local no formato YYYY-MM-DD (toISOString usaria UTC e erraria o dia à noite no Brasil).
  function fmt(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function today(now) {
    const n = now || new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }
  function addDays(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  }
  function normalize(s) {
    return s.normalize("NFC").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
  }
  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // ---------- datas ----------
  // Retorna { date, start, end } onde start/end são as posições do trecho no texto original.
  function findDate(norm, ref) {
    const t = today(ref);
    let m;

    if ((m = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(norm))) {
      let y = m[3] ? +m[3] : t.getFullYear();
      if (y < 100) y += 2000;
      let d = new Date(y, +m[2] - 1, +m[1]);
      if (!m[3] && d < t) d = new Date(y + 1, +m[2] - 1, +m[1]);
      if (d.getMonth() === +m[2] - 1) return { date: d, start: m.index, end: m.index + m[0].length };
    }

    const monthNames = Object.keys(MONTHS).join("|");
    if ((m = new RegExp("\\b(?:dia\\s+)?(\\d{1,2})\\s+de\\s+(" + monthNames + ")(?:\\s+de\\s+(\\d{4}))?\\b").exec(norm))) {
      let y = m[3] ? +m[3] : t.getFullYear();
      let d = new Date(y, MONTHS[m[2]], +m[1]);
      if (!m[3] && d < t) d = new Date(y + 1, MONTHS[m[2]], +m[1]);
      return { date: d, start: m.index, end: m.index + m[0].length };
    }

    if ((m = /\bdia\s+(\d{1,2})\b/.exec(norm))) {
      let d = new Date(t.getFullYear(), t.getMonth(), +m[1]);
      if (d < t) d = new Date(t.getFullYear(), t.getMonth() + 1, +m[1]);
      return { date: d, start: m.index, end: m.index + m[0].length };
    }

    if ((m = /\bdepois de amanha\b/.exec(norm))) return { date: addDays(t, 2), start: m.index, end: m.index + m[0].length };
    if ((m = /\bamanha\b/.exec(norm))) return { date: addDays(t, 1), start: m.index, end: m.index + m[0].length };
    if ((m = /\bhoje\b/.exec(norm))) return { date: t, start: m.index, end: m.index + m[0].length };

    if ((m = /\bem\s+(\d{1,3})\s+dias?\b/.exec(norm))) return { date: addDays(t, +m[1]), start: m.index, end: m.index + m[0].length };
    if ((m = /\b(?:proxima semana|semana que vem)\b/.exec(norm))) return { date: addDays(t, 7), start: m.index, end: m.index + m[0].length };

    if ((m = /\b(?:fim|final) do mes\b/.exec(norm))) {
      return { date: new Date(t.getFullYear(), t.getMonth() + 1, 0), start: m.index, end: m.index + m[0].length };
    }

    if ((m = /\b(segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira)?(?:\s+(?:que vem|proxima))?\b/.exec(norm))) {
      let diff = (WEEKDAYS[m[1]] - t.getDay() + 7) % 7;
      if (diff === 0) diff = 7; // "sexta" dito numa sexta = a próxima
      return { date: addDays(t, diff), start: m.index, end: m.index + m[0].length };
    }
    return null;
  }

  // ---------- prioridade ----------
  function findPriority(norm) {
    for (const p of HIGH) { const i = norm.indexOf(p); if (i >= 0) return { value: "Alta", start: i, end: i + p.length }; }
    for (const p of LOW) { const i = norm.indexOf(p); if (i >= 0) return { value: "Baixa", start: i, end: i + p.length }; }
    return null;
  }

  // ---------- categoria ----------
  function findCategory(norm) {
    let best = "Outros", bestScore = 0;
    for (const cat of Object.keys(KEYWORDS)) {
      let score = 0;
      for (const kw of KEYWORDS[cat]) {
        if (new RegExp("(?:^|[^a-z])" + escapeRe(kw) + "(?:[^a-z]|$)").test(norm)) score++;
      }
      if (score > bestScore) { best = cat; bestScore = score; }
    }
    return best;
  }

  // ---------- função principal ----------
  function interpret(text, ref) {
    const original = text.normalize("NFC").replace(/\s+/g, " ").trim();
    const norm = normalize(original); // mesmo comprimento do original: índices valem para os dois

    const cuts = [];
    const dateHit = findDate(norm, ref);
    if (dateHit) cuts.push([dateHit.start, dateHit.end]);
    const prioHit = findPriority(norm);
    if (prioHit) cuts.push([prioHit.start, prioHit.end]);

    // Remove os trechos reconhecidos (de trás para frente) para montar o título.
    let title = original;
    cuts.sort((a, b) => b[0] - a[0]).forEach(([s, e]) => { title = title.slice(0, s) + " " + title.slice(e); });

    title = title.replace(/\s+/g, " ").trim();
    FILLERS.forEach((re) => { title = title.replace(re, ""); });
    // Tira conectivos e pontuação que sobram nas pontas depois dos cortes ("…até", "…, é").
    const TAIL = /(?:^|\s)(?:até|ate|para|pra|no dia|no|na|em|por|de|do|da|a|o|e|é|que|com)\s*$/i;
    let prev;
    do {
      prev = title;
      title = title.replace(/^[\s,;:.\-–]+|[\s,;:.\-–]+$/g, "").replace(TAIL, "");
    } while (title !== prev);
    title = title.replace(/\s+([,.;:])/g, "$1");
    if (!title) title = original;

    let details = null;
    if (title.length > 80) {
      const cut = title.lastIndexOf(" ", 80);
      title = title.slice(0, cut > 30 ? cut : 80).replace(/[\s,;:.\-–]+$/g, "") + "…";
      details = original;
    } else if (original.length > title.length + 25) {
      details = original;
    }
    title = title.charAt(0).toUpperCase() + title.slice(1);

    return {
      title,
      details,
      category: findCategory(norm),
      priority: prioHit ? prioHit.value : "Média",
      status: "Pendente",
      due_date: dateHit ? fmt(dateHit.date) : null
    };
  }

  const api = { interpret, fmt, today, CATEGORIES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PlannerParser = api;
})(typeof self !== "undefined" ? self : this);
