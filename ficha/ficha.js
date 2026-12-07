(function () {
  "use strict";
  var key = "beastheim-ficha-v2", legacyKey = "beastheim-ficha-v1";
  var reviewAttributes = false;
  var attributes = [["for", "Força"], ["des", "Destreza"], ["con", "Constituição"], ["int", "Inteligência"], ["sab", "Sabedoria"], ["car", "Carisma"]];
  var attrs = document.getElementById("attributes");
  attributes.forEach(function (item) {
    var card = document.createElement("div"); card.className = "attribute-card";
    var title = document.createElement("div"); title.className = "attribute-name"; title.textContent = item[1];
    var totalLabel = document.createElement("label"); totalLabel.textContent = "Total";
    var total = document.createElement("input"); total.readOnly = true; total.dataset.output = item[0] + "_total"; total.setAttribute("aria-label", item[1] + " total"); totalLabel.appendChild(total);
    var components = document.createElement("div"); components.className = "attribute-components";
    var label = document.createElement("label"); label.textContent = "Base";
    var input = document.createElement("input");
    input.type = "number"; input.defaultValue = "0"; input.value = "0"; input.dataset.field = item[0];
    input.setAttribute("aria-label", item[1] + " base"); label.appendChild(input);
    var racialLabel = document.createElement("label"); racialLabel.textContent = "Raça";
    var racial = document.createElement("input"); racial.readOnly = true; racial.dataset.output = item[0] + "_racial"; racial.setAttribute("aria-label", "Bônus racial de " + item[1]); racialLabel.appendChild(racial);
    components.appendChild(label); components.appendChild(racialLabel);
    card.appendChild(title); card.appendChild(totalLabel); card.appendChild(components); attrs.appendChild(card);
  });
  function options(id, values) {
    var select = document.getElementById(id);
    values.forEach(function (value) {
      var option = document.createElement("option"); option.value = value; option.textContent = value; select.appendChild(option);
    });
  }
  options("raca", Object.keys(Beast.races));
  options("classe", Object.keys(Beast.classes));
  options("patrono", Object.keys(BEAST_DATA.powers));

  var skills = document.getElementById("skills");
  Beast.skills.forEach(function (skill) {
    var row = document.createElement("div"); row.className = "skill-row";
    var name = document.createElement("span"); name.textContent = skill[1] + (skill[3] ? " †" : "") + (skill[4] ? " *" : "");
    var train = document.createElement("input"); train.type = "checkbox"; train.dataset.field = skill[0] + "_treino"; train.setAttribute("aria-label", "Treino em " + skill[1]);
    var attr = document.createElement("input"); attr.readOnly = true; attr.dataset.output = skill[0] + "_atributo"; attr.setAttribute("aria-label", "Atributo de " + skill[1]);
    var other = document.createElement("input"); other.type = "number"; other.defaultValue = "0"; other.value = "0"; other.dataset.field = skill[0] + "_outros"; other.setAttribute("aria-label", "Outros bônus de " + skill[1]);
    var total = document.createElement("input"); total.readOnly = true; total.dataset.output = skill[0] + "_total"; total.setAttribute("aria-label", "Total de " + skill[1]);
    [name, train, attr, other, total].forEach(function (el) { row.appendChild(el); }); skills.appendChild(row);
  });
  var weapons = document.getElementById("weapons");
  for (var i = 1; i <= 4; i++) {
    var row = document.createElement("div"); row.className = "weapon";
    [["nome", "Arma"], ["ataque", "Ataque"], ["dano", "Dano"], ["critico", "Crítico"], ["alcance", "Alcance / notas"]].forEach(function (item) {
      var label = document.createElement("label"); label.textContent = item[1];
      var input = document.createElement("input"); input.dataset.field = "arma" + i + "_" + item[0]; label.appendChild(input); row.appendChild(label);
    });
    weapons.appendChild(row);
  }
  var inputs = Array.prototype.slice.call(document.querySelectorAll("[data-field]"));
  var printFields = Array.prototype.slice.call(document.querySelectorAll("textarea, input[type=text], input:not([type]):not([data-output])"));
  printFields.forEach(function (el) {
    var mirror = document.createElement("div"); mirror.className = "print-value"; el.insertAdjacentElement("afterend", mirror);
  });
  var status = document.getElementById("save-status");
  function values() {
    var result = {};
    inputs.forEach(function (el) { result[el.dataset.field] = el.type === "checkbox" ? el.checked : el.value; });
    return result;
  }
  function refreshPowers(selected) {
    var select = document.getElementById("poder");
    var powers = BEAST_DATA.powers[document.getElementById("patrono").value] || [];
    select.replaceChildren();
    var blank = document.createElement("option"); blank.value = ""; blank.textContent = powers.length ? "Selecione um poder" : "Selecione a deidade"; select.appendChild(blank);
    powers.forEach(function (power) { var option = document.createElement("option"); option.value = power; option.textContent = power; select.appendChild(option); });
    if (powers.indexOf(selected) !== -1) select.value = selected;
  }
  function refresh() {
    var selected = document.getElementById("poder").value;
    refreshPowers(selected);
    var result = Beast.calculate(values(), BEAST_DATA);
    document.getElementById("urso-opcao").hidden = document.getElementById("raca").value !== "Urso";
    document.getElementById("migration-notice").hidden = !reviewAttributes;
    document.querySelectorAll("[data-output]").forEach(function (el) { el.value = result[el.dataset.output]; });
    document.querySelectorAll("[data-output-text]").forEach(function (el) { el.textContent = result[el.dataset.outputText] || "Selecione raça e deidade."; });
    var racial = document.getElementById("poderes-raciais");
    racial.style.height = "auto";
    racial.style.height = (racial.scrollHeight + 2) + "px";
    printFields.forEach(function (el) { el.nextElementSibling.textContent = el.value || "\u00a0"; });
  }
  function save() {
    try { localStorage.setItem(key, JSON.stringify(record())); status.textContent = "Salvo neste navegador"; }
    catch (err) { status.textContent = "Não foi possível salvar neste navegador. Exporte o personagem."; }
  }
  function record() { return { versao: 2, valores: values(), revisarAtributos: reviewAttributes }; }
  function unpack(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Arquivo de personagem inválido.");
    if (Object.prototype.hasOwnProperty.call(data, "versao")) {
      if (data.versao !== 2 || typeof data.revisarAtributos !== "boolean") throw new Error("Versão de ficha inválida.");
      return { values: data.valores, review: data.revisarAtributos };
    }
    return { values: data, review: true };
  }
  function resetInputs() {
    inputs.forEach(function (el) {
      if (el.type === "checkbox") el.checked = false;
      else if (el.tagName === "SELECT") el.selectedIndex = 0;
      else el.value = el.defaultValue;
    });
  }
  function apply(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Arquivo de personagem inválido.");
    var lookup = {};
    inputs.forEach(function (el) { lookup[el.dataset.field] = el; });
    Object.keys(data).forEach(function (name) {
      var el = lookup[name], value = data[name];
      if (!el || (el.type === "checkbox" ? typeof value !== "boolean" : typeof value !== "string")) throw new Error("Campo inválido no arquivo: " + name);
      if (el.tagName === "SELECT" && name !== "poder" && value && !Array.prototype.some.call(el.options, function (o) { return o.value === value; })) throw new Error("Opção inválida: " + name);
      if (el.type === "number") {
        var probe = el.cloneNode(); probe.value = value;
        if ((value !== "" && probe.value !== value) || !probe.validity.valid) throw new Error("Número inválido: " + name);
      }
    });
    if (data.poder && (!BEAST_DATA.powers[data.patrono] || BEAST_DATA.powers[data.patrono].indexOf(data.poder) < 0)) throw new Error("Poder incompatível com a deidade.");
    resetInputs();
    inputs.forEach(function (el) {
      if (Object.prototype.hasOwnProperty.call(data, el.dataset.field) && el.dataset.field !== "poder") {
        if (el.type === "checkbox") el.checked = data[el.dataset.field]; else el.value = data[el.dataset.field];
      }
    });
    refreshPowers(data.poder || "");
    refresh();
  }
  function load(data) {
    var parsed = unpack(data);
    apply(parsed.values);
    reviewAttributes = parsed.review;
    refresh();
  }
  try { var saved = localStorage.getItem(key) || localStorage.getItem(legacyKey); if (saved) load(JSON.parse(saved)); else refresh(); }
  catch (err) { status.textContent = "Não foi possível carregar a ficha salva: " + err.message; refresh(); }
  function validNumbers() {
    var invalid = inputs.find(function (el) { return el.type === "number" && !el.validity.valid; });
    if (invalid) {
      var label = invalid.closest("label");
      status.textContent = "Corrija o campo numérico: " + (label ? label.textContent.trim() : invalid.getAttribute("aria-label") || invalid.dataset.field);
      return false;
    }
    return true;
  }
  document.addEventListener("input", function (event) {
    if (!event.target.dataset.field) return;
    if (!validNumbers()) return;
    refresh(); save();
  });
  document.addEventListener("change", function (event) {
    if (!event.target.dataset.field) return;
    if (event.target.dataset.field === "nivel") event.target.value = Math.max(1, Math.min(20, Math.floor(Number(event.target.value) || 1)));
    if (!validNumbers()) return;
    refresh(); save();
  });
  document.getElementById("print").addEventListener("click", function () { window.print(); });
  document.getElementById("clear").addEventListener("click", function () {
    if (!window.confirm("Criar uma ficha nova? Os dados salvos neste navegador serão substituídos.")) return;
    resetInputs(); reviewAttributes = false;
    refresh(); save();
  });
  document.getElementById("migration-confirm").addEventListener("click", function () { reviewAttributes = false; refresh(); save(); });
  document.getElementById("export").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify(record(), null, 2)], { type: "application/json" });
    var link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "beastheim-personagem.json"; link.click();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
  });
  document.getElementById("import").addEventListener("change", function (event) {
    var file = event.target.files[0]; if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { try { load(JSON.parse(reader.result)); save(); } catch (err) { status.textContent = "Importação recusada: " + err.message; } };
    reader.onerror = function () { status.textContent = "Não foi possível ler o arquivo."; };
    reader.readAsText(file); event.target.value = "";
  });
  var closedBeforePrint = [];
  window.addEventListener("beforeprint", function () {
    closedBeforePrint = Array.prototype.slice.call(document.querySelectorAll("details:not([open])"));
    closedBeforePrint.forEach(function (item) { item.open = true; });
  });
  window.addEventListener("afterprint", function () {
    closedBeforePrint.forEach(function (item) { item.open = false; });
    closedBeforePrint = [];
  });
}());
