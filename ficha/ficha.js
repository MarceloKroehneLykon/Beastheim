(function () {
  "use strict";
  var key = "beastheim-ficha-v2", legacyKey = "beastheim-ficha-v1";
  var reviewAttributes = false;
  var creation = { ativa: true, etapa: 0 };
  var creationSteps = Array.prototype.slice.call(document.querySelectorAll("[data-wizard-step]"));
  var pendingContext = null;
  var activeIncreases = {}, activePowerSkills = [], activeTormentaPenalty = 0;
  var attributes = [["for", "Força"], ["des", "Destreza"], ["con", "Constituição"], ["int", "Inteligência"], ["sab", "Sabedoria"], ["car", "Carisma"]];
  var attrs = document.getElementById("attributes");
  var attributeControls = [];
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
    var adjust = document.createElement("div"); adjust.className = "attribute-adjust no-print"; adjust.hidden = true;
    var decrease = document.createElement("button"); decrease.type = "button"; decrease.textContent = "−";
    decrease.setAttribute("aria-label", "Diminuir " + item[1]);
    var increase = document.createElement("button"); increase.type = "button"; increase.textContent = "+";
    increase.setAttribute("aria-label", "Aumentar " + item[1]);
    adjust.appendChild(decrease); adjust.appendChild(increase);
    attributeControls.push({ id: item[0], input: input, container: adjust, decrease: decrease, increase: increase });
    var racialLabel = document.createElement("label"); racialLabel.textContent = "Raça";
    var racial = document.createElement("input"); racial.readOnly = true; racial.dataset.output = item[0] + "_racial"; racial.setAttribute("aria-label", "Bônus racial de " + item[1]); racialLabel.appendChild(racial);
    components.appendChild(label); components.appendChild(racialLabel);
    card.appendChild(title); card.appendChild(totalLabel); card.appendChild(components); card.appendChild(adjust); attrs.appendChild(card);
  });
  function options(id, values) {
    var select = document.getElementById(id);
    values.forEach(function (value) {
      var option = document.createElement("option"); option.value = value; option.textContent = value; select.appendChild(option);
    });
  }
  function powerSpellChoices(power) {
    if (!power || typeof power === "string") return [];
    if (T20Rules.isSpellLearningPower(power.name)) return T20Rules.spellChoices(power.choice);
    return power.name === "Orar" ? T20Rules.knownSpells({ magias: power.choice }) : [];
  }
  options("raca", Object.keys(Beast.races));
  options("classe", Object.keys(Beast.classes));
  document.querySelector('#classe option[value="Mago"]').textContent = "Arcanista (Mago, Bruxo ou Feiticeiro)";
  options("patrono", Object.keys(BEAST_DATA.powers));
  options("origem", T20_DATA.origins.map(function (origin) { return origin.name; }));
  ["bardo_escola_1", "bardo_escola_2", "bardo_escola_3"].forEach(function (id) {
    options(id, T20Rules.spellSchools());
  });
  options("arcano-poder-rubro", T20_DATA.generalTormenta.filter(function (power) {
    return !power.requirements && !power.tormentaMin;
  }).map(function (power) { return power.name; }));
  var redPenalties = [];
  for (var penaltyIndex = 1; penaltyIndex <= Math.ceil(T20_DATA.generalTormenta.length / 2); penaltyIndex++) {
    var penaltyLabel = document.createElement("label");
    penaltyLabel.textContent = "Atributo reduzido na " + penaltyIndex + "ª perda pela Tormenta";
    var penaltySelect = document.createElement("select"); penaltySelect.dataset.field = "arcano_perda_" + penaltyIndex;
    [["car", "Carisma"], ["for", "Força"], ["des", "Destreza"], ["con", "Constituição"], ["int", "Inteligência"], ["sab", "Sabedoria"]].forEach(function (item) {
      var option = document.createElement("option"); option.value = item[0]; option.textContent = item[1]; penaltySelect.appendChild(option);
    });
    penaltyLabel.appendChild(penaltySelect); document.getElementById("red-penalties").appendChild(penaltyLabel);
    redPenalties.push(penaltyLabel);
  }

  var classSkillChoices = document.getElementById("class-skill-choices");
  var originBenefitChoices = document.getElementById("origin-benefit-choices");
  function makeRuleSelect(container, field, labelText) {
    var label = document.createElement("label"); label.textContent = labelText;
    var select = document.createElement("select"); select.dataset.field = field;
    var blank = document.createElement("option"); blank.value = ""; blank.textContent = "Selecione"; select.appendChild(blank);
    label.appendChild(select); container.appendChild(label); return select;
  }
  var classChoiceSelects = [];
  var originBenefitSelects = [];
  for (var choiceIndex = 1; choiceIndex <= 2; choiceIndex++) {
    classChoiceSelects.push(makeRuleSelect(classSkillChoices, "classe_pericia_escolha_" + choiceIndex, "Escolha de perícia da classe " + choiceIndex));
    originBenefitSelects.push(makeRuleSelect(originBenefitChoices, "origem_beneficio_" + choiceIndex, "Benefício da origem " + choiceIndex));
  }
  var classExtraLabel = document.createElement("label");
  classExtraLabel.textContent = "Treinamentos livres da classe";
  var classExtraCount = document.createElement("span"); classExtraCount.id = "class-training-count"; classExtraLabel.appendChild(classExtraCount);
  classSkillChoices.appendChild(classExtraLabel);

  var skills = document.getElementById("skills");
  Beast.skills.forEach(function (skill) {
    var row = document.createElement("div"); row.className = "skill-row";
    var attributeName = attributes.find(function (item) { return item[0] === skill[2]; })[1];
    var name = document.createElement("span"); name.textContent = skill[1] + " (" + attributeName + ")" + (skill[3] ? " †" : "") + (skill[4] ? " *" : "");
    var source = document.createElement("small"); source.className = "skill-source"; source.dataset.skillSource = skill[0]; name.appendChild(source);
    var train = document.createElement("input"); train.type = "checkbox"; train.dataset.field = skill[0] + "_treino"; train.setAttribute("aria-label", "Treino em " + skill[1]);
    var attr = document.createElement("input"); attr.readOnly = true; attr.dataset.output = skill[0] + "_atributo"; attr.setAttribute("aria-label", "Valor de " + attributeName + " para " + skill[1]);
    var other = document.createElement("input"); other.type = "number"; other.defaultValue = "0"; other.value = "0"; other.dataset.field = skill[0] + "_outros"; other.setAttribute("aria-label", "Outros bônus de " + skill[1]);
    var total = document.createElement("input"); total.readOnly = true; total.dataset.output = skill[0] + "_total"; total.setAttribute("aria-label", "Total de " + skill[1]);
    [name, attr, train, other, total].forEach(function (el) { row.appendChild(el); }); skills.appendChild(row);
  });
  var classPowerContainer = document.getElementById("class-power-choices");
  var classPowerRows = [];
  for (var powerIndex = 1; powerIndex <= 20; powerIndex++) {
    var powerRow = document.createElement("div"); powerRow.className = "class-power-row";
    var powerLabel = document.createElement("label"); powerLabel.textContent = "Poder " + powerIndex;
    var powerSelect = document.createElement("select"); powerSelect.dataset.field = "poder_classe_" + powerIndex;
    var powerBlank = document.createElement("option"); powerBlank.value = ""; powerBlank.textContent = "Selecione um poder"; powerSelect.appendChild(powerBlank);
    powerLabel.appendChild(powerSelect);
    var powerState = document.createElement("span"); powerState.className = "power-state"; powerState.setAttribute("aria-live", "polite");
    var powerInfo = document.createElement("p"); powerInfo.className = "power-info"; powerInfo.setAttribute("aria-live", "polite");
    var powerNotesLabel = document.createElement("label"); powerNotesLabel.textContent = "Resumo do efeito (opcional)";
    powerNotesLabel.hidden = true;
    var powerNotes = document.createElement("textarea"); powerNotes.rows = 2; powerNotes.dataset.field = "poder_resumo_" + powerIndex;
    powerNotesLabel.appendChild(powerNotes);
    var detailLabel = document.createElement("label"); detailLabel.hidden = true; detailLabel.textContent = "Escolha para este poder";
    var detailInput = document.createElement("input"); detailInput.type = "text"; detailInput.maxLength = 100;
    detailInput.dataset.field = "poder_detalhe_" + powerIndex; detailLabel.appendChild(detailInput);
    var spellConfirmation = document.createElement("label"); spellConfirmation.hidden = true; spellConfirmation.className = "spell-confirmation";
    spellConfirmation.textContent = "Confirmei com o mestre as magias, suas escolas e círculos no nível da escolha";
    var spellConfirmInput = document.createElement("input"); spellConfirmInput.type = "checkbox";
    spellConfirmInput.dataset.field = "magias_poder_" + powerIndex + "_confirmado"; spellConfirmation.appendChild(spellConfirmInput);
    var strikeBuilder = document.createElement("details"); strikeBuilder.className = "strike-builder"; strikeBuilder.hidden = true;
    var strikeSummary = document.createElement("summary"); strikeSummary.textContent = "Construir Golpe Pessoal"; strikeBuilder.appendChild(strikeSummary);
    var weaponLabel = document.createElement("label"); weaponLabel.textContent = "Arma específica";
    var strikeWeapon = document.createElement("input"); strikeWeapon.dataset.field = "golpe_" + powerIndex + "_arma";
    weaponLabel.appendChild(strikeWeapon); strikeBuilder.appendChild(weaponLabel);
    var strikeGrid = document.createElement("div"); strikeGrid.className = "strike-effects";
    T20Rules.strikeEffects.forEach(function (effect) {
      var label = document.createElement("label"); label.textContent = effect.label + " (" + (effect.cost > 0 ? "+" : "") + effect.cost + " PM)";
      var input = document.createElement("input"); input.type = "number"; input.min = "0";
      if (!Object.prototype.hasOwnProperty.call(effect, "max") || effect.max !== null) input.max = String(effect.max || 1);
      input.step = "1";
      input.defaultValue = "0"; input.value = "0"; input.dataset.field = "golpe_" + powerIndex + "_" + effect.id;
      label.appendChild(input); strikeGrid.appendChild(label);
    });
    strikeBuilder.appendChild(strikeGrid);
    var strikeCost = document.createElement("p"); strikeCost.className = "rule-status"; strikeBuilder.appendChild(strikeCost);
    var history = document.createElement("details"); history.className = "power-history no-print";
    var summary = document.createElement("summary"); summary.textContent = "Ajustar histórico manualmente (opcional)"; history.appendChild(summary);
    attributes.forEach(function (item) {
      var label = document.createElement("label"); label.textContent = item[1] + " total";
      var field = document.createElement("input"); field.type = "number"; field.dataset.field = "historico_" + powerIndex + "_" + item[0];
      label.appendChild(field); history.appendChild(label);
    });
    [["treinos", "Perícias treinadas (separadas por vírgula)"], ["proficiencias", "Proficiências (separadas por vírgula)"], ["magias", "Magias conhecidas (separadas por vírgula)"]].forEach(function (item) {
      var label = document.createElement("label"); label.textContent = item[1];
      var field = document.createElement("input"); field.type = "text"; field.dataset.field = "historico_" + powerIndex + "_" + item[0];
      label.appendChild(field); history.appendChild(label);
    });
    var historyLabel = document.createElement("label"); historyLabel.textContent = "Histórico conferido";
    var historyCheck = document.createElement("input"); historyCheck.type = "checkbox"; historyCheck.dataset.field = "historico_" + powerIndex + "_confirmado";
    historyLabel.appendChild(historyCheck); history.appendChild(historyLabel);
    var historyStatus = document.createElement("p"); historyStatus.className = "history-derived hint"; historyStatus.setAttribute("aria-live", "polite");
    powerRow.appendChild(powerLabel); powerRow.appendChild(powerInfo); powerRow.appendChild(powerState); powerRow.appendChild(powerNotesLabel); powerRow.appendChild(detailLabel); powerRow.appendChild(spellConfirmation); powerRow.appendChild(strikeBuilder); powerRow.appendChild(historyStatus); powerRow.appendChild(history); classPowerContainer.appendChild(powerRow);
    classPowerRows.push({ row: powerRow, select: powerSelect, state: powerState, info: powerInfo, notes: powerNotesLabel, detail: detailLabel, spellConfirmation: spellConfirmation, strikeBuilder: strikeBuilder, strikeCost: strikeCost, historyStatus: historyStatus, index: powerIndex });
  }
  var weapons = document.getElementById("weapons");
  for (var i = 1; i <= 4; i++) {
    var row = document.createElement("div"); row.className = "weapon";
    [["nome", "Arma"], ["ataque", "Ataque"], ["dano", "Dano"], ["critico", "Crítico"], ["alcance", "Alcance / notas"]].forEach(function (item) {
      var label = document.createElement("label"); label.textContent = item[1];
      var input = document.createElement("input"); input.dataset.field = "arma" + i + "_" + item[0]; label.appendChild(input); row.appendChild(label);
    });
    weapons.appendChild(row);
  }
  var inventory = document.getElementById("inventory-items");
  var inventoryRows = [];
  var visibleInventoryRows = 5;
  for (var itemIndex = 1; itemIndex <= 20; itemIndex++) {
    var item = document.createElement("div"); item.className = "inventory-row";
    item.dataset.inventoryRow = itemIndex;
    [["nome", "Nome", "text"], ["descricao", "Descrição", "text"], ["quantidade", "Qtd.", "number"], ["peso", "Peso (espaços)", "number"]].forEach(function (field) {
      var label = document.createElement("label"); label.textContent = field[1];
      var input = document.createElement("input"); input.dataset.field = "item_" + itemIndex + "_" + field[0]; input.type = field[2];
      if (field[2] === "number") {
        input.min = "0";
        input.step = field[0] === "quantidade" ? "1" : "any";
        input.value = field[0] === "quantidade" ? "1" : "";
        input.defaultValue = field[0] === "quantidade" ? "1" : "";
      } else input.maxLength = field[0] === "nome" ? 100 : 240;
      input.setAttribute("aria-label", field[1] + " do item " + itemIndex);
      label.appendChild(input); item.appendChild(label);
    });
    var subtotal = document.createElement("label"); subtotal.className = "inventory-subtotal"; subtotal.textContent = "Subtotal";
    var subtotalValue = document.createElement("input"); subtotalValue.readOnly = true; subtotalValue.dataset.output = "item_" + itemIndex + "_subtotal";
    subtotalValue.setAttribute("aria-label", "Peso total do item " + itemIndex); subtotal.appendChild(subtotalValue); item.appendChild(subtotal);
    inventoryRows.push(item); inventory.appendChild(item);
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
    result.nivel = String(Beast.levelFromExperience(result.xp));
    document.querySelector('[data-field="nivel"]').value = result.nivel;
    return result;
  }
  function experienceStatus(experience) {
    var xp = Math.max(0, Math.floor(Number(experience) || 0));
    var level = Beast.levelFromExperience(xp);
    if (level === 20) return "Nível máximo (20) alcançado; XP excedente não aumenta o nível.";
    var next = Beast.experienceForLevel(level + 1);
    return "Nível " + level + " · próximo nível em " + next.toLocaleString("pt-BR")
      + " XP (" + (next - xp).toLocaleString("pt-BR") + " XP restantes).";
  }
  function refreshPowers(selected, selectedSecond) {
    var powers = BEAST_DATA.powers[document.getElementById("patrono").value] || [];
    [document.getElementById("poder"), document.getElementById("poder2")].forEach(function (select, index) {
      var value = index === 0 ? selected : selectedSecond;
      select.replaceChildren();
      var blank = document.createElement("option"); blank.value = ""; blank.textContent = powers.length ? "Selecione um poder" : "Selecione a deidade"; select.appendChild(blank);
      powers.forEach(function (power) { var option = document.createElement("option"); option.value = power; option.textContent = power; select.appendChild(option); });
      if (powers.indexOf(value) !== -1) select.value = value;
    });
  }
  function setSelectOptions(select, entries, blankLabel, selected, getLabel) {
    select.replaceChildren();
    var blank = document.createElement("option"); blank.value = ""; blank.textContent = blankLabel; select.appendChild(blank);
    entries.forEach(function (entry) {
      var option = document.createElement("option");
      option.value = typeof entry === "string" ? entry : entry.id;
      option.textContent = getLabel ? getLabel(entry) : typeof entry === "string" ? entry : entry.label;
      select.appendChild(option);
    });
    if (selected && Array.prototype.some.call(select.options, function (option) { return option.value === selected; })) select.value = selected;
  }
  function refreshRuleSelectors() {
    var current = values(), classRule = T20_DATA.classes[current.classe];
    classSkillChoices.hidden = !classRule;
    classChoiceSelects.forEach(function (select, index) {
      var group = classRule && classRule.skillChoiceGroups[index];
      select.closest("label").hidden = !group;
      setSelectOptions(select, group || [], "Selecione", current[select.dataset.field], function (id) {
        return Beast.skills.find(function (skill) { return skill[0] === id; })[1];
      });
    });
    var origin = T20_DATA.origins.find(function (item) { return item.name === current.origem; });
    var amnesic = origin && origin.name === "Amnésico";
    originBenefitChoices.hidden = !origin;
    originBenefitSelects.forEach(function (select, index) {
      var skillOptions = origin ? (amnesic ? Beast.skills.map(function (skill) { return skill[0]; }) : origin.skillOptions) : [];
      var options = skillOptions.map(function (id) {
        var skill = Beast.skills.find(function (entry) { return entry[0] === id; });
        var crafts = { "Assistente de Laboratório": "alquimista", "Fazendeiro": "fazendeiro", "Minerador": "minerador" };
        var suffix = id === "oficio" && crafts[current.origem] ? " (" + crafts[current.origem] + ")" : "";
        return { id: "pericia:" + id, label: "Perícia: " + (skill ? skill[1] : id) + suffix };
      });
      if (origin && !amnesic) (T20_DATA.originPowers[origin.name] || []).forEach(function (power) {
        options.push({ id: "poder:" + power, label: "Poder: " + power });
      });
      var selected = current[select.dataset.field];
      if (selected && !options.some(function (option) { return option.id === selected; })) {
        options.push({ id: selected, label: selected + " — incompatível com a origem" });
      }
      select.closest("label").hidden = !origin || (amnesic && index === 1);
      setSelectOptions(select, options, "Selecione", selected);
    });
    var needsPowerName = amnesic || originBenefitSelects.some(function (select) {
      return /\(escolha\)$/.test(select.value);
    });
    document.getElementById("origin-special-label").hidden = !origin || !needsPowerName;
  }
  function syncFixedSkillCheckboxes(plan) {
    var fixed = new Set(plan.fixed);
    skills.querySelectorAll('input[type="checkbox"][data-field$="_treino"]').forEach(function (input) {
      var id = input.dataset.field.slice(0, -"_treino".length);
      if (fixed.has(id)) {
        input.checked = true;
        input.disabled = true;
        input.dataset.autoChecked = "true";
      } else {
        if (input.dataset.autoChecked === "true") input.checked = false;
        input.disabled = false;
        input.dataset.autoChecked = "false";
      }
    });
  }
  function updateClassPowerChoices(v, result, plan) {
    var level = Math.max(1, Math.min(20, Math.floor(Number(v.nivel) || 1)));
    var allowed = T20Rules.classPowerSlots(v.classe, level);
    var classOptions = (T20_DATA.classPowers[v.classe] || []).slice();
    if (T20_DATA.classes[v.classe]) classOptions.push({ name: "Aumento de Atributo", requirements: "" });
    var generalOptions = (T20_DATA.generalCombat || []).concat(T20_DATA.generalDestiny || [], T20_DATA.generalMagic || [], T20_DATA.generalTormenta || []);
    var featureData = T20_DATA.classFeatures.find(function (item) { return item.class === v.classe; });
    var automaticFeatures = new Set(featureData ? featureData.features.map(function (feature) { return feature.nome; }) : []);
    classOptions = classOptions.filter(function (power) {
      return !automaticFeatures.has(power.name) && !(v.classe === "Mago"
        && (power.name.indexOf("Caminho do Arcanista:") === 0 || power.name === "Herança Básica" || power.name.indexOf("Linhagem ") === 0));
    });
    var attributes = {};
    ["for", "des", "con", "int", "sab", "car"].forEach(function (attribute) { attributes[attribute] = Number(result[attribute + "_total"]) || 0; });
    var baseProficiencies = (T20_DATA.classes[v.classe] || {}).proficiencies || [];
    var validPowers = [], validChoices = [];
    var originPowers = plan.origin.powers.slice();
    var originTormentaChoice = [v.origem_beneficio_1, v.origem_beneficio_2].indexOf("poder:Poder da Tormenta (escolha)") !== -1;
    var originCombatChoice = [v.origem_beneficio_1, v.origem_beneficio_2].indexOf("poder:Poder de combate (escolha)") !== -1;
    if (originCombatChoice && v.origem_poder_escolhido && !(T20_DATA.generalCombat || []).some(function (power) {
      return T20Rules.normalize(power.name) === T20Rules.normalize(v.origem_poder_escolhido);
    })) {
      originPowers = originPowers.filter(function (name) { return T20Rules.normalize(name) !== T20Rules.normalize(v.origem_poder_escolhido); });
      document.getElementById("origin-status").textContent += " Escolha um poder de combate válido para a origem; esta escolha não está aplicada.";
      document.getElementById("origin-status").classList.add("invalid");
    }
    if ((originTormentaChoice || v.origem === "Amnésico") && v.origem_poder_escolhido) {
      var chosenOrigin = T20_DATA.generalTormenta.find(function (power) {
        return T20Rules.normalize(power.name) === T20Rules.normalize(v.origem_poder_escolhido);
      });
      if ((originTormentaChoice && !chosenOrigin) || (chosenOrigin && (chosenOrigin.requirements || chosenOrigin.tormentaMin))) {
        originPowers = originPowers.filter(function (name) { return T20Rules.normalize(name) !== T20Rules.normalize(v.origem_poder_escolhido); });
        document.getElementById("origin-status").textContent += " Escolha uma opção da Tormenta sem pré-requisitos para a origem; esta escolha não está aplicada.";
        document.getElementById("origin-status").classList.add("invalid");
      } else if (chosenOrigin) {
        originPowers = originPowers.map(function (name) {
          return T20Rules.normalize(name) === T20Rules.normalize(chosenOrigin.name) ? chosenOrigin.name : name;
        });
      }
    }
    var redLineage = T20Rules.arcanistPath(v) === "Feiticeiro" && v.arcano_linhagem === "Rubra";
    var redPower = redLineage && T20_DATA.generalTormenta.find(function (power) {
      return power.name === v.arcano_poder_rubro && !power.requirements && !power.tormentaMin;
    });
    var redDuplicate = redPower && originPowers.concat([v.poder, v.poder2]).some(function (name) {
      return T20Rules.normalize(name) === T20Rules.normalize(redPower.name);
    });
    var external = T20Rules.externalPowerPlan(v.poderes_outras_fontes, level, v.classe, v.patrono, BEAST_DATA, v.magias_caminho);
    var externalValid = [], externalIndex = 0;
    var racialPowers = [];
    var racialText = BEAST_DATA.racialPowers[v.raca] || "", racialMatch;
    var racialPattern = /•\s*([^:\n]+):/g;
    while ((racialMatch = racialPattern.exec(racialText))) racialPowers.push(racialMatch[1].trim());
    function acquiredPowers() {
      var initialDivine = v.poder ? [v.poder] : [];
      if ((v.classe === "Clérigo" || v.classe === "Paladino") && v.poder2 && v.poder2 !== v.poder) initialDivine.push(v.poder2);
      return racialPowers.concat(originPowers, initialDivine, redPower && !redDuplicate ? [redPower.name] : [], externalValid, validChoices);
    }
    function historyAtLevel(choiceLevel) {
      var laterTraining = new Set();
      classPowerRows.forEach(function (candidate) {
        var candidateLevel = candidate.index + 1;
        if (candidateLevel < choiceLevel || v[candidate.select.dataset.field] !== "Treinamento em Perícia") return;
        var skill = T20Rules.skillId(v["poder_detalhe_" + candidate.index]);
        if (skill) laterTraining.add(skill);
      });
      external.entries.forEach(function (candidate) {
        if (candidate.name !== "Treinamento em Perícia" || candidate.level < choiceLevel) return;
        var skill = T20Rules.skillId(candidate.choice);
        if (skill) laterTraining.add(skill);
      });
      var knownTraining = plan.selected.filter(function (skill) { return !laterTraining.has(skill); });
      return T20Rules.derivePowerHistory(v, attributes, knownTraining, acquiredPowers(), choiceLevel, baseProficiencies);
    }
    function addExternalThrough(choiceLevel) {
      while (externalIndex < external.entries.length && external.entries[externalIndex].level <= choiceLevel) {
        var entry = external.entries[externalIndex++];
        var duplicate = acquiredPowers().some(function (old) {
          var name = typeof old === "string" ? old : old.name;
          var detail = typeof old === "string" ? "" : old.choice;
          if (T20Rules.normalize(name) !== T20Rules.normalize(entry.name)) return false;
          if (entry.name === "Aumento de Atributo") {
            return typeof old === "string" || !old.level || !T20Rules.attributeId(detail)
              || (T20Rules.attributeId(detail) === T20Rules.attributeId(entry.choice) && T20Rules.levelTier(old.level) === T20Rules.levelTier(entry.level));
          }
          return !T20Rules.repeatablePowers[entry.name] || !detail || T20Rules.normalize(detail) === T20Rules.normalize(entry.choice);
        });
        var tormenta = T20_DATA.generalTormenta.find(function (power) { return power.name === entry.name; });
        var previous = acquiredPowers().map(function (item) { return typeof item === "string" ? item : item.name; });
        var priorCount = T20Rules.tormentaNames(previous).length;
        var requiredPower = tormenta && tormenta.requirements;
        if (duplicate) external.reasons.push("Linha " + entry.line + ": poder ou escolha já obtido.");
        else if (["Herança Aprimorada", "Herança Superior"].indexOf(entry.name) !== -1 && !v.arcano_linhagem) external.reasons.push("Linha " + entry.line + ": selecione a linhagem do feiticeiro.");
        else if (entry.name === "Herança Superior" && previous.indexOf("Herança Aprimorada") === -1) external.reasons.push("Linha " + entry.line + ": falta Herança Aprimorada anterior.");
        else if (T20Rules.isSpellLearningPower(entry.name) && acquiredPowers().some(function (power) {
          return powerSpellChoices(power).some(function (old) {
              return powerSpellChoices(entry).some(function (spell) { return T20Rules.normalize(old) === T20Rules.normalize(spell); });
            });
        })) external.reasons.push("Linha " + entry.line + ": uma magia já foi escolhida em outro poder.");
        else if (entry.name === "Mestre em Arma" && !acquiredPowers().some(function (power) {
          return typeof power !== "string" && T20Rules.normalize(power.name) === T20Rules.normalize("Especialização em Arma")
            && T20Rules.normalize(power.choice) === T20Rules.normalize(entry.choice);
        })) external.reasons.push("Linha " + entry.line + ": falta Especialização em Arma com a arma escolhida.");
        else if (tormenta && ((tormenta.tormentaMin || 0) > priorCount || (requiredPower && previous.indexOf(requiredPower) === -1))) {
          external.reasons.push("Linha " + entry.line + ": faltam poderes anteriores da Tormenta ou o poder exigido.");
        } else {
          var snapshot = historyAtLevel(entry.level);
          var historicalPowers = snapshot.powerNames.concat(powerSpellChoices(snapshot.powers));
          var historicalSpells = T20Rules.knownSpells(v).concat(powerSpellChoices(snapshot.powers));
          var historyContext = {
            classe: v.classe, caminho: v.magias_caminho, linhagem: v.arcano_linhagem, nivel: entry.level,
            attributes: snapshot.attributes, trained: snapshot.trained, proficiencies: snapshot.proficiencies,
            patrono: v.patrono, powers: historicalPowers, features: featureData
              ? featureData.features.filter(function (feature) { return feature.nivel <= entry.level; }).map(function (feature) { return feature.nome; })
              : [],
            bardoSchools: [v.bardo_escola_1, v.bardo_escola_2, v.bardo_escola_3].filter(Boolean),
            spells: historicalSpells, spellChoiceConfirmed: true,
            knownSpellsAtLevel: powerSpellChoices(snapshot.powers),
            tormentaCount: T20Rules.tormentaNames(snapshot.powers).length
          };
          var status = T20Rules.powerChoiceStatus(tormenta || power, historyContext, snapshot.powers, entry.choice, false);
          if (!status.valid) {
            external.reasons.push("Linha " + entry.line + ": " + status.missing.concat(status.unsupported).join("; ") + ".");
          } else {
            if (redLineage && ["Herança Aprimorada", "Herança Superior"].indexOf(entry.name) !== -1) entry.tormentaHeranca = true;
            externalValid.push(Object.assign({}, entry, { source: "external" }));
          }
        }
      }
    }
    var knownSpells = T20Rules.knownSpells(v);
    if (T20Rules.arcanistPath(v) === "Feiticeiro" && v.arcano_linhagem === "Feérica" && String(v.arcano_magia_feerica || "").trim()) {
      knownSpells.push(v.arcano_magia_feerica.trim());
    }
    var selectedCount = 0, filledSlots = 0, invalidCount = 0;
    classPowerRows.forEach(function (entry) {
      var field = entry.select.dataset.field, selected = v[field] || "";
      var inProgression = entry.index <= allowed;
      var divineOptions = (BEAST_DATA.powers[v.patrono] || []).map(function (name) {
        return { name: name, requirements: "" };
      });
      var names = new Set();
      var options = classOptions.concat(generalOptions, divineOptions).filter(function (power) {
        var key = T20Rules.normalize(power.name);
        if (names.has(key)) return false;
        names.add(key);
        return true;
      });
      entry.row.hidden = !inProgression && !selected;
      if (!entry.row.hidden) selectedCount += selected ? 1 : 0;
      if (inProgression && selected) filledSlots++;
      entry.select.disabled = false;
      entry.select.replaceChildren();
      var blank = document.createElement("option"); blank.value = ""; blank.textContent = "Selecione um poder"; entry.select.appendChild(blank);
      var choiceLevel = entry.index + 1;
      addExternalThrough(Math.min(choiceLevel, level));
      var features = featureData ? featureData.features.filter(function (feature) { return feature.nivel <= choiceLevel; }).map(function (feature) { return feature.nome; }) : [];
      var historyPrefix = "historico_" + entry.index + "_";
      var confirmed = v[historyPrefix + "confirmado"] === true;
      var historicalAttributes = {}, historyMissing = [];
      ["for", "des", "con", "int", "sab", "car"].forEach(function (attribute) {
        var value = v[historyPrefix + attribute];
        if (value === "") historyMissing.push(attribute.toUpperCase());
        else historicalAttributes[attribute] = Number(value);
      });
      function entries(name) {
        return String(v[historyPrefix + name] || "").split(/[,;\n]+/).map(function (part) { return part.trim(); }).filter(Boolean);
      }
      var historicalSkills = [];
      entries("treinos").forEach(function (name) {
        var id = T20Rules.skillId(name);
        if (id) historicalSkills.push(id);
        else historyMissing.push("perícia desconhecida: " + name);
      });
      var manualHistoryComplete = confirmed && historyMissing.length === 0;
      var manualHistoryStarted = confirmed || ["for", "des", "con", "int", "sab", "car", "treinos", "proficiencias", "magias"]
        .some(function (field) { return String(v[historyPrefix + field] || "").trim() !== ""; });
      var autoHistory = historyAtLevel(choiceLevel);
      entry.historyStatus.textContent = manualHistoryComplete
        ? "Nível " + choiceLevel + ": usando atributos, treinamentos e proficiências do histórico manual; poderes anteriores continuam conferidos automaticamente."
        : manualHistoryStarted
          ? "Histórico manual não confirmado ou incompleto" + (historyMissing.length ? " (" + historyMissing.join(", ") + ")" : "")
            + "; usando a reconstrução automática. Complete e confirme para substituir atributos, treinamentos e proficiências."
          : "Nível " + choiceLevel + ": histórico automático — atributos, perícias treinadas, proficiências e poderes anteriores; magias permanecem conforme os registros atuais.";
      var currentSpellRecords = T20Rules.spellEntries(v).filter(function (spell) {
        return spell.circle === 0 || spell.circle <= T20Rules.spellCircleAtLevel({ classe: v.classe, nivel: choiceLevel });
      }).map(function (spell) { return spell.name; });
      var powerSpellHistory = powerSpellChoices(autoHistory.powers);
      var context = {
        classe: v.classe, caminho: v.magias_caminho, linhagem: v.arcano_linhagem, nivel: choiceLevel,
        attributes: manualHistoryComplete ? historicalAttributes : autoHistory.attributes,
        bardoSchools: [v.bardo_escola_1, v.bardo_escola_2, v.bardo_escola_3].filter(Boolean),
        trained: manualHistoryComplete ? historicalSkills : autoHistory.trained,
        proficiencies: manualHistoryComplete ? entries("proficiencias") : autoHistory.proficiencies,
        patrono: v.patrono,
        powers: autoHistory.powerNames.concat(manualHistoryComplete ? entries("magias") : currentSpellRecords, powerSpellHistory),
        features: features,
        spells: (manualHistoryComplete ? entries("magias") : currentSpellRecords).concat(powerSpellHistory),
        knownSpellsAtLevel: (manualHistoryComplete ? entries("magias") : []).concat(powerSpellHistory),
        spellChoiceConfirmed: v["magias_poder_" + entry.index + "_confirmado"] === true,
        tormentaCount: T20Rules.tormentaNames(autoHistory.powers).length
      };
      context.personalStrike = { arma: v["golpe_" + entry.index + "_arma"] };
      T20Rules.strikeEffects.forEach(function (effect) {
        context.personalStrike[effect.id] = v["golpe_" + entry.index + "_" + effect.id];
      });
      var acquired = acquiredPowers();
      options.forEach(function (power) {
        var status = T20Rules.powerChoiceStatus(power, context, acquired, "", true);
        var option = document.createElement("option");
        option.value = power.name;
        option.disabled = !status.valid && power.name !== selected;
        var issues = status.missing.map(function (item) { return "falta " + item; })
          .concat(status.unsupported.map(function (item) { return "requisito não automatizado: " + item; }));
        option.textContent = power.name + (issues.length ? " — " + issues.join("; ") : "");
        entry.select.appendChild(option);
      });
      var selectedPower = options.find(function (power) { return power.name === selected; });
      var source = selected === "Aumento de Atributo" ? "progressão de classe" :
        classOptions.some(function (power) { return power.name === selected; }) ? "classe " + v.classe :
        (T20_DATA.generalCombat || []).some(function (power) { return power.name === selected; }) ? "poder geral de combate" :
        (T20_DATA.generalDestiny || []).some(function (power) { return power.name === selected; }) ? "poder geral de destino" :
        (T20_DATA.generalMagic || []).some(function (power) { return power.name === selected; }) ? "poder geral de magia" :
        (T20_DATA.generalTormenta || []).some(function (power) { return power.name === selected; }) ? "poder da Tormenta" :
        divineOptions.some(function (power) { return power.name === selected; }) ? "divindade " + v.patrono : "";
      var summaries = {
        "Aumento de Atributo": "Aumenta em 1 o atributo escolhido; a repetição depende do patamar.",
        "Treinamento em Perícia": "Concede treinamento na perícia escolhida, quando a escolha é válida.",
        "Conhecimento Mágico": "Permite registrar duas magias diferentes; confira círculos e listas com o mestre.",
        "Aumentar Repertório": "Permite registrar duas magias de qualquer lista nos círculos acessíveis e escolas escolhidas.",
        "Orar": "Aprende uma magia divina de 1º círculo."
      };
      entry.info.textContent = selectedPower
        ? "Fonte: " + source + " · " + (selectedPower.requirements ? "Pré-requisitos: " + selectedPower.requirements + "." : "Sem pré-requisitos registrados no catálogo.")
          + " " + (summaries[selected] || "O efeito não está descrito no catálogo da ficha; consulte o livro e registre um resumo abaixo.")
        : selected ? "Poder não encontrado nas opções atuais; confira a escolha." : "";
      entry.notes.hidden = !selected;
      entry.detail.hidden = !selectedPower || !T20Rules.specialtyPowers[selectedPower.name];
      entry.spellConfirmation.hidden = !T20Rules.isSpellLearningPower(selected) && selected !== "Orar";
      if (T20Rules.isSpellLearningPower(selected)) entry.detail.firstChild.textContent = "Duas magias diferentes, separadas por ponto e vírgula";
      else if (selected === "Orar") entry.detail.firstChild.textContent = "Uma magia divina de 1º círculo";
      else if (selected === "Especialista em Escola" || selected === "Mestre em Escola") entry.detail.firstChild.textContent = "Escola de magia";
      else entry.detail.firstChild.textContent = "Escolha para este poder";
      entry.strikeBuilder.hidden = selected !== "Golpe Pessoal";
      if (selected === "Golpe Pessoal") {
        var strike = T20Rules.strikeStatus(context.personalStrike);
        entry.strikeCost.textContent = (Number(context.personalStrike.conjurador) ? "Custo parcial (sem a magia): " : "Custo: ") + strike.cost + " PM" + (strike.cost > level ? " — acima do limite de PM por ação para o nível atual." : ".")
          + " Conjurador ainda exige validação da magia. Refaça a construção ao subir de nível, quando desejar.";
      }
      if (selected && !selectedPower) {
        var missingOption = document.createElement("option"); missingOption.value = selected; missingOption.textContent = selected + " — incompatível com a classe"; missingOption.disabled = true; entry.select.appendChild(missingOption);
      }
      if (selected) {
        entry.select.value = selected;
        if (!inProgression) {
          entry.state.textContent = "Inválido: a progressão atual permite " + allowed + " escolha(s).";
          entry.state.className = "power-state invalid";
          invalidCount++;
        } else if (!selectedPower) {
          entry.state.textContent = "Inválido: poder incompatível com a classe.";
          entry.state.className = "power-state invalid";
          invalidCount++;
        } else {
          var selectedDetail = v["poder_detalhe_" + entry.index];
          var selectedStatus = T20Rules.powerChoiceStatus(selectedPower, context, acquired, selectedDetail, false);
          if (!selectedStatus.valid) {
            var issues = selectedStatus.missing.map(function (item) { return "falta " + item; })
              .concat(selectedStatus.unsupported.map(function (item) { return "requisito não automatizado: " + item; }));
            entry.state.textContent = "Inválido: " + issues.join("; ");
            entry.state.className = "power-state invalid";
            invalidCount++;
          } else {
            entry.state.textContent = manualHistoryComplete ? "Requisitos conferidos no histórico manual informado." : "Requisitos verificados com a progressão automática do personagem.";
            if (["Treinamento em Perícia", "Aumento de Atributo"].indexOf(selectedPower.name) !== -1) entry.state.textContent += " Efeito aplicado automaticamente.";
            else if (T20Rules.specialtyPowers[selectedPower.name]) entry.state.textContent += " Confira os efeitos e condições de uso com o mestre.";
            if (selectedPower.name === "Foco em Arma" && ["katana", "espada bastarda"].indexOf(T20Rules.normalize(selectedDetail)) !== -1
              && context.proficiencies.map(T20Rules.normalize).indexOf("armas exoticas") === -1
              && context.proficiencies.map(T20Rules.normalize).indexOf(T20Rules.normalize(selectedDetail)) === -1) {
              entry.state.textContent += " Com proficiência marcial, use esta arma com duas mãos.";
            }
            entry.state.className = "power-state valid";
            validPowers.push(selected);
            validChoices.push({ name: selected, choice: selectedDetail, level: choiceLevel,
              tormentaHeranca: redLineage && ["Herança Aprimorada", "Herança Superior"].indexOf(selected) !== -1,
              strikeSignature: selected === "Golpe Pessoal" ? T20Rules.strikeStatus(context.personalStrike).signature : "" });
          }
        }
      } else {
        entry.state.textContent = inProgression ? "Escolha disponível" : "";
        entry.state.className = "power-state";
      }
    });
    addExternalThrough(level);
    document.getElementById("external-power-status").textContent = external.reasons.join(" ");
    document.getElementById("external-power-status").classList.toggle("invalid", external.reasons.length > 0);
    document.getElementById("class-power-count").textContent = "Progressão de classe: " + Math.max(0, allowed - filledSlots) + " escolha(s) por preencher de " + allowed
      + " · " + selectedCount + " selecionada(s), inclusive inválidas ou fora da progressão.";
    document.getElementById("class-power-status").textContent = invalidCount
      ? invalidCount + " escolha(s) precisam de correção; seleções sem pré-requisitos válidos não contam para liberar outros poderes."
      : "";
    document.getElementById("class-power-status").classList.toggle("invalid", invalidCount > 0);
    return { classPowers: validPowers, externalPowers: externalValid, allPowers: acquiredPowers(), redDuplicate: redDuplicate };
  }
  function refresh() {
    var selected = document.getElementById("poder").value;
    var selectedSecond = document.getElementById("poder2").value;
    refreshPowers(selected, selectedSecond);
    refreshRuleSelectors();
    var currentValues = values();
    document.getElementById("xp-level-status").textContent = experienceStatus(currentValues.xp);
    var pointMode = currentValues.metodo_atributos === "pontos";
    var pointStatus = T20Rules.attributePoints(currentValues);
    document.getElementById("attribute-buy-info").hidden = !pointMode;
    var pointMessage = document.getElementById("attribute-buy-status");
    pointMessage.textContent = !pointStatus.valid
      ? "Valores fora da compra por pontos. Use o modo manual para ajustá-los entre −1 e 4."
      : pointStatus.remaining < 0
        ? "Limite excedido em " + (-pointStatus.remaining) + " ponto(s). Reduza atributos para continuar."
        : "Pontos restantes: " + pointStatus.remaining + " de 10 · gastos: " + pointStatus.spent;
    pointMessage.classList.toggle("invalid", !pointStatus.valid || pointStatus.remaining < 0);
    attributeControls.forEach(function (control) {
      control.input.readOnly = pointMode;
      control.container.hidden = !pointMode;
      control.decrease.disabled = !T20Rules.canAdjustAttribute(currentValues, control.id, -1);
      control.increase.disabled = !T20Rules.canAdjustAttribute(currentValues, control.id, 1);
    });
    var lineageTraining = T20Rules.arcanistPath(currentValues) === "Feiticeiro" && currentValues.arcano_linhagem === "Feérica" ? ["enganacao"] : [];
    var training = T20Rules.trainingPlan(currentValues, activePowerSkills.concat(lineageTraining));
    syncFixedSkillCheckboxes(training);
    currentValues = values();
    var hasSecondDivine = currentValues.classe === "Clérigo" || currentValues.classe === "Paladino";
    document.getElementById("poder2-opcao").hidden = !hasSecondDivine;
    var duplicateDivine = hasSecondDivine && currentValues.poder && currentValues.poder === currentValues.poder2;
    document.getElementById("poder2-status").textContent = duplicateDivine
      ? "Escolha dois poderes concedidos diferentes; a segunda escolha duplicada não está aplicada." : "";
    var divineSlots = hasSecondDivine ? 2 : 1;
    var divineCount = currentValues.poder ? 1 : 0;
    if (hasSecondDivine && currentValues.poder2 && !duplicateDivine) divineCount++;
    document.getElementById("divine-choice-count").textContent = currentValues.patrono
      ? "Divindade " + currentValues.patrono + ": " + (divineSlots - divineCount) + " poder(es) por escolher de " + divineSlots + "."
      : "Selecione uma divindade para escolher seus poderes concedidos.";
    document.querySelectorAll("[data-curse-race]").forEach(function (control) {
      control.hidden = control.dataset.curseRace !== currentValues.raca || control.dataset.curseGod !== currentValues.patrono;
    });
    document.getElementById("curse-skill-status").textContent =
      currentValues.raca === "Leão" && currentValues.patrono === "Vexis" ? "Presença Leonina: −3 em Furtividade aplicado." :
      currentValues.raca === "Urso" && currentValues.patrono === "Vexis" ? "Infortúnio dos Fracos: −2 em Atletismo aplicado. Testes de Força não são alterados; ajuste-os na rolagem." : "";
    training = T20Rules.trainingPlan(currentValues, activePowerSkills.concat(lineageTraining));
    var originStatus = document.getElementById("origin-status");
    originStatus.textContent = training.origin.reasons.length ? training.origin.reasons.join(" ") :
      currentValues.origem === "Amnésico" ? "Lembranças Graduais é concedido além da perícia e do poder escolhidos pelo mestre." :
      currentValues.origem ? "Escolha dois benefícios: perícias, poderes ou um de cada." : "";
    if (training.origin.powers.length) originStatus.textContent += " Poderes: " + training.origin.powers.join(", ") + ". Confira pré-requisitos e efeitos não automatizados com o mestre.";
    originStatus.classList.toggle("invalid", training.origin.reasons.length > 0);
    document.getElementById("origin-choice-count").textContent = currentValues.origem
      ? "Origem " + currentValues.origem + ": " + Math.max(0, 2 - training.origin.selected) + " benefício(s) por preencher de 2; escolhas preenchidas ainda precisam ser válidas."
      : "";
    var legacyOriginChoices = [currentValues.origem_pericia_1, currentValues.origem_pericia_2, currentValues.origem_poder].filter(Boolean);
    document.getElementById("origin-legacy").hidden = !legacyOriginChoices.length;
    document.getElementById("origin-legacy-text").textContent = legacyOriginChoices.join(", ");
    var result = Beast.calculate(currentValues, BEAST_DATA);
    var level = Math.max(1, Math.min(20, Math.floor(Number(currentValues.nivel) || 1)));
    var inspirationSelect = document.querySelector('[data-field="bardo_inspiracao"]');
    var inspirationLimit = 1 + Math.floor((level - 1) / 4);
    document.getElementById("inspiracao-opcao").hidden = currentValues.classe !== "Bardo";
    Array.prototype.forEach.call(inspirationSelect.options, function (option) {
      option.disabled = Number(option.value) > inspirationLimit && option.value !== currentValues.bardo_inspiracao;
    });
    document.getElementById("inspiracao-status").textContent = currentValues.classe === "Bardo" && Number(currentValues.bardo_inspiracao) > inspirationLimit
      ? "Inspiração acima do limite para o nível atual; selecione outro valor. Nenhum bônus foi aplicado."
      : currentValues.classe === "Bardo" && Number(currentValues.bardo_inspiracao) > 0
        ? "O bônus está aplicado às perícias; ajuste os PM atuais manualmente e desative ao terminar a cena."
        : "";
    var powerPlan = updateClassPowerChoices(currentValues, result, training);
    var validPowers = powerPlan.classPowers;
    var effectPowers = validPowers.concat(powerPlan.externalPowers.map(function (power) { return power.name; }));
    var selectedPowerSkills = powerPlan.allPowers.filter(function (power) {
      return typeof power !== "string" && power.name === "Treinamento em Perícia";
    }).map(function (power) { return T20Rules.skillId(power.choice); }).filter(Boolean);
    var powerSkills = selectedPowerSkills.concat(lineageTraining);
    var increases = {};
    powerPlan.allPowers.forEach(function (power) {
      if (typeof power === "string" || power.name !== "Aumento de Atributo") return;
      var id = T20Rules.attributeId(power.choice);
      if (id) increases[id] = (increases[id] || 0) + 1;
    });
    if (T20Rules.arcanistPath(currentValues) === "Feiticeiro" && currentValues.arcano_linhagem === "Feérica"
      && effectPowers.indexOf("Herança Superior") !== -1) increases.car = (increases.car || 0) + 2;
    activeIncreases = increases;
    activePowerSkills = selectedPowerSkills;
    function withIncreases(values) {
      var adjusted = Object.assign({}, values);
      Object.keys(increases).forEach(function (id) { adjusted[id] = String((Number(values[id]) || 0) + increases[id]); });
      return adjusted;
    }
    training = T20Rules.trainingPlan(withIncreases(currentValues), powerSkills);
    syncFixedSkillCheckboxes(training);
    currentValues = values();
    training = T20Rules.trainingPlan(withIncreases(currentValues), powerSkills);
    var penalty = T20Rules.tormentaPenalty(powerPlan.allPowers);
    activeTormentaPenalty = penalty;
    var adjustedValues = withIncreases(currentValues);
    var redLineage = T20Rules.arcanistPath(currentValues) === "Feiticeiro" && currentValues.arcano_linhagem === "Rubra";
    var penaltyCounts = {};
    for (var penaltyNumber = 1; penaltyNumber <= penalty; penaltyNumber++) {
      var penaltyAttribute = redLineage ? currentValues["arcano_perda_" + penaltyNumber] : "car";
      penaltyCounts[penaltyAttribute] = (penaltyCounts[penaltyAttribute] || 0) + 1;
      adjustedValues[penaltyAttribute] = String((Number(adjustedValues[penaltyAttribute]) || 0) - 1);
    }
    training = T20Rules.trainingPlan(adjustedValues, powerSkills);
    syncFixedSkillCheckboxes(training);
    currentValues = values();
    training = T20Rules.trainingPlan(adjustedValues, powerSkills);
    Beast.skills.forEach(function (skill) {
      adjustedValues[skill[0] + "_treino"] = training.selected.indexOf(skill[0]) !== -1;
    });
    result = Beast.calculate(adjustedValues, BEAST_DATA);
    document.getElementById("attribute-powers-status").textContent = Object.keys(increases).length
      ? "Aumentos de atributo aplicados: " + Object.keys(increases).map(function (id) {
        return id.toUpperCase() + " +" + increases[id];
      }).join(", ") + ". Não os repita na base."
      : "";
    var classFeatures = T20Rules.classFeatures(currentValues.classe, level);
    if (T20Rules.arcanistPath(currentValues)) classFeatures.unshift("1º — Caminho do Arcanista: " + T20Rules.arcanistPath(currentValues));
    result.habilidades_classe_auto = classFeatures.join("\n");
    var tormentaCount = T20Rules.tormentaNames(powerPlan.allPowers).length;
    document.getElementById("tormenta-status").textContent = tormentaCount
      ? tormentaCount + " poder(es) da Tormenta · perdas: " + Object.keys(penaltyCounts).map(function (id) { return id.toUpperCase() + " −" + penaltyCounts[id]; }).join(", ") + ". Bônus permanentes aplicados; efeitos condicionais e custos de PM exigem acompanhamento manual."
        + (result.car_total < -5 ? " Carisma abaixo de −5: personagem torna-se NPC sob controle do mestre." : "")
      : "";
    document.getElementById("tormenta-effects").textContent = T20Rules.tormentaSummary(powerPlan.allPowers).join("\n");
    document.getElementById("aura-opcao").hidden = currentValues.classe !== "Paladino";
    document.getElementById("aura-status").textContent = currentValues.classe === "Paladino" && currentValues.aura_sagrada === "Sim"
      ? level < 3 ? "Aura indisponível antes do 3º nível; nenhum bônus foi aplicado."
        : "Aura ativa: Carisma somado às resistências. Ajuste os PM atuais manualmente e desative quando terminar."
      : "";
    var hasEscape = currentValues.classe === "Ladino" && effectPowers.indexOf("Fuga Formidável") !== -1;
    document.getElementById("fuga-opcao").hidden = !hasEscape;
    document.getElementById("fuga-status").textContent = hasEscape && currentValues.fuga_formidavel === "Sim"
      ? "Fuga ativa: +3 m de deslocamento e +5 em Acrobacia e Atletismo. Ajuste 1 PM manualmente e desative ao terminar ou ao deixar de fugir."
      : "";
    document.getElementById("tipo-armadura-opcao").hidden = currentValues.classe !== "Bárbaro";
    document.getElementById("tipo-armadura-status").textContent = currentValues.classe === "Bárbaro"
      && !currentValues.tipo_armadura && effectPowers.indexOf("Pele de Ferro") !== -1
      ? "Informe o tipo de armadura para aplicar Pele de Ferro ou Pele de Aço à Defesa."
      : "";
    result = T20Rules.applyClassEffects(currentValues, result, effectPowers);
    result = T20Rules.applyTormentaEffects(currentValues, result, powerPlan.allPowers);
    result = T20Rules.applyArcanistEffects(currentValues, result, powerPlan.allPowers);
    var arcanist = T20Rules.arcanistProgress(currentValues);
    var sorcerer = arcanist && arcanist.path === "Feiticeiro";
    var superiorHeritage = effectPowers.indexOf("Herança Superior") !== -1;
    document.getElementById("arcanist-options").hidden = !arcanist;
    document.getElementById("sorcerer-lineage").hidden = !sorcerer;
    document.getElementById("draconic-lineage").hidden = !sorcerer || currentValues.arcano_linhagem !== "Dracônica";
    document.getElementById("fey-spell").hidden = !sorcerer || currentValues.arcano_linhagem !== "Feérica";
    document.getElementById("red-lineage").hidden = !redLineage;
    redPenalties.forEach(function (label, index) { label.hidden = !redLineage || index >= penalty; });
    document.getElementById("arcanist-path-status").textContent = !arcanist ? "" :
      arcanist.path === "Mago" ? "Mago: usa grimório, memoriza magias e recebe magias adicionais ao alcançar novos círculos." :
      arcanist.path === "Bruxo" ? "Bruxo: usa um foco; sem ele, o lançamento exige teste de Misticismo." :
      "Feiticeiro: usa Carisma para PM e magias, recebe uma linhagem e aprende magias em níveis ímpares.";
    document.getElementById("lineage-status").textContent = !sorcerer ? "" :
      currentValues.arcano_linhagem === "Dracônica" ? "Herança dracônica: Carisma nos PV iniciais e redução de dano 5 contra " + (currentValues.arcano_elemento || "o tipo a escolher")
        + (superiorHeritage ? "; herança superior: dobro de Carisma nos PV iniciais e imunidade ao tipo." : ".")
        + " Resistências e efeitos situacionais são acompanhados manualmente." :
      currentValues.arcano_linhagem === "Feérica" ? "Herança feérica: treinamento em Enganação e uma magia adicional de 1º círculo de encantamento ou ilusão, arcana ou divina. Confira a magia com o mestre."
        + (superiorHeritage ? " Herança superior: +2 em Carisma aplicado; a condição situacional é controlada manualmente." : "") :
      currentValues.arcano_linhagem === "Rubra" ? (powerPlan.redDuplicate ? "O poder da linhagem já foi obtido por outra fonte; escolha outro." : "Herança rubra: escolha um poder da Tormenta sem pré-requisitos para aplicação automática e escolha os atributos reduzidos. Confira outras escolhas com o mestre.")
        + " Efeitos condicionais das heranças aprimorada e superior exigem acompanhamento manual." :
      "Selecione uma linhagem e suas escolhas de herança básica.";
    var spellAttribute = T20Rules.spellAttribute(currentValues);
    var spellNames = { for: "Força", des: "Destreza", con: "Constituição", int: "Inteligência", sab: "Sabedoria", car: "Carisma" };
    var hasPrayer = powerPlan.allPowers.some(function (power) {
      return typeof power !== "string" && power.name === "Orar";
    });
    var classCaster = ["Mago", "Clérigo", "Bardo"].indexOf(currentValues.classe) !== -1 || hasPrayer;
    var selectedBardSchools = [currentValues.bardo_escola_1, currentValues.bardo_escola_2, currentValues.bardo_escola_3].filter(Boolean);
    var validBardSchools = selectedBardSchools.length === 3 && new Set(selectedBardSchools).size === 3;
    document.getElementById("bard-school-choices").hidden = currentValues.classe !== "Bardo";
    document.getElementById("bard-school-status").textContent = validBardSchools
      ? "Três escolas diferentes selecionadas."
      : "Selecione três escolas diferentes para validar as magias do Bardo.";
    document.getElementById("bard-school-status").classList.toggle("invalid", currentValues.classe === "Bardo" && !validBardSchools);
    var hasSpellNotes = ["magias", "magias_circulo_1", "magias_circulo_2", "magias_circulo_3", "magias_circulo_4", "magias_circulo_5"].some(function (field) {
      return String(currentValues[field] || "").trim();
    });
    document.getElementById("other-magic-option").hidden = classCaster;
    document.getElementById("external-magic-source").hidden = classCaster || currentValues.magias_outra_fonte !== "Sim";
    document.getElementById("spell-card").hidden = !classCaster && currentValues.magias_outra_fonte !== "Sim" && !hasSpellNotes;
    document.getElementById("arcanist-spell-progress").textContent = arcanist
      ? arcanist.path + ": até " + arcanist.circle + "º círculo; " + arcanist.baseSpells + " magias de progressão básica no nível atual. Magias de poderes, linhagens ou outras fontes são adicionais e precisam de conferência."
      : currentValues.classe === "Bardo" ? "Bardo: até " + T20Rules.spellCircleAtLevel(currentValues) + "º círculo; a lista é arcana e limitada às três escolas escolhidas."
      : currentValues.classe === "Clérigo" ? "Clérigo: até " + T20Rules.spellCircleAtLevel(currentValues) + "º círculo da lista divina."
      : hasPrayer ? "Orar: magia divina de 1º círculo registrada pelo poder de Paladino."
      : "";
    document.getElementById("wizard-spell-preparation").hidden = !arcanist || arcanist.path !== "Mago";
    document.getElementById("witch-focus").hidden = !arcanist || arcanist.path !== "Bruxo";
    document.getElementById("witch-focus-status").textContent = arcanist && arcanist.path === "Bruxo"
      ? "Foco empunhado em uma mão: RD 10 e " + Math.floor(Math.max(0, result.pv_max) / 2) + " PV; a outra mão fica livre para gesticular. Sem foco, faça Misticismo CD 20 + custo da magia; falha consome os PM. Dano e recuperação do foco são controlados manualmente."
      : "";
    result.magias_cd = T20Rules.spellDC(currentValues, result);
    document.getElementById("spell-cd-status").textContent = spellAttribute
      ? "CD = 10 + metade do nível + " + spellNames[spellAttribute] + " total. Bônus e ajustes específicos devem ser aplicados manualmente."
      : "Selecione o atributo de conjuração para calcular a CD.";
    document.getElementById("power-spells").textContent = powerPlan.allPowers.reduce(function (spells, power) {
      return spells.concat(powerSpellChoices(power));
    }, []).join(" · ");
    var knownForPreparation = T20Rules.knownSpells(currentValues).concat(powerPlan.allPowers.reduce(function (spells, power) {
      return spells.concat(powerSpellChoices(power));
    }, []));
    if (sorcerer && currentValues.arcano_linhagem === "Feérica" && String(currentValues.arcano_magia_feerica || "").trim()) {
      knownForPreparation.push(currentValues.arcano_magia_feerica.trim());
    }
    var knownNames = Array.from(new Set(knownForPreparation.map(T20Rules.normalize).filter(Boolean)));
    var arcanistSpellStatus = T20Rules.arcanistSpellStatus(currentValues, knownForPreparation.slice(T20Rules.knownSpells(currentValues).length));
    var spellValidation = T20Rules.spellValidation(currentValues, powerPlan.allPowers);
    var spellSelectionIssues = spellValidation.issues.slice();
    if (sorcerer && currentValues.arcano_linhagem === "Feérica" && String(currentValues.arcano_magia_feerica || "").trim()) {
      var feySpell = currentValues.arcano_magia_feerica.trim();
      T20Rules.spellChoiceIssues([feySpell], {
        classe: currentValues.classe, caminho: currentValues.magias_caminho, nivel: currentValues.nivel
      }, "Herança Feérica").forEach(function (issue) {
        issue.field = "arcano_magia_feerica";
        spellSelectionIssues.push(issue);
      });
      if (T20Rules.knownSpells(currentValues).concat(powerPlan.allPowers.reduce(function (spells, power) {
        return spells.concat(powerSpellChoices(power));
      }, [])).some(function (spell) { return T20Rules.normalize(spell) === T20Rules.normalize(feySpell); })) {
        spellSelectionIssues.push({
          severity: "invalid", field: "arcano_magia_feerica",
          message: "A magia adicional da linhagem feérica já está registrada ou foi escolhida por outro poder."
        });
      }
    }
    document.getElementById("spell-selection-validation").textContent = spellSelectionIssues.map(function (issue) {
      return issue.message;
    }).join(" ");
    document.getElementById("spell-selection-validation").classList.toggle("invalid", spellSelectionIssues.some(function (issue) {
      return issue.severity === "invalid";
    }));
    var spellProblems = [];
    if (arcanistSpellStatus && arcanistSpellStatus.baseKnownCount < arcanistSpellStatus.progress.baseSpells) {
      spellProblems.push("Registre ao menos " + arcanistSpellStatus.progress.baseSpells + " magias de progressão básica; há " + arcanistSpellStatus.baseKnownCount + " registradas.");
    }
    if (arcanistSpellStatus && arcanistSpellStatus.missingNewCircle.length) {
      spellProblems.push("Registre ao menos uma magia no novo círculo " + arcanistSpellStatus.missingNewCircle.join("º, ") + "º.");
    }
    document.getElementById("arcanist-spell-validation").textContent = arcanist
      ? "Magias de progressão registradas: " + arcanistSpellStatus.baseKnownCount + "/" + arcanistSpellStatus.progress.baseSpells + "."
        + (spellProblems.length ? " " + spellProblems.join(" ") : " Acesso aos círculos registrado compatível.")
      : "";
    document.getElementById("arcanist-spell-validation").classList.toggle("invalid", Boolean(arcanist && spellProblems.length));
    var prepared = String(currentValues.arcano_memorizadas || "").split(/[\n,;]+/).map(function (name) { return name.trim(); }).filter(Boolean);
    var preparedNames = prepared.map(T20Rules.normalize);
    var prepareLimit = Math.floor(knownNames.length / 2);
    var preparationProblems = [];
    if (preparedNames.some(function (name) { return knownNames.indexOf(name) === -1; })) preparationProblems.push("Há magia memorizada não registrada como conhecida.");
    if (new Set(preparedNames).size !== preparedNames.length) preparationProblems.push("Não repita magias memorizadas.");
    if (prepared.length > prepareLimit) preparationProblems.push("A quantidade supera metade das magias conhecidas.");
    document.getElementById("wizard-spell-status").textContent = arcanist && arcanist.path === "Mago"
      ? "Memorizadas: " + prepared.length + " de " + prepareLimit + " (só pode lançar as memorizadas; metade das " + knownNames.length + " magias conhecidas, arredondada para baixo; reorganiza 1 vez por dia). Grimório: RD 10 e " + Math.floor(Math.max(0, result.pv_max) / 2) + " PV. " + preparationProblems.join(" ")
      : "";
    document.getElementById("wizard-spell-status").classList.toggle("invalid", Boolean(arcanist && arcanist.path === "Mago" && preparationProblems.length));
    var craftPowers = powerPlan.allPowers.filter(function (power) {
      return typeof power !== "string" && power.name === "Treinamento em Perícia"
        && T20Rules.skillId(power.choice).indexOf("oficio:") === 0;
    }).map(function (power) { return { skill: T20Rules.skillId(power.choice), label: power.choice }; });
    training.origin.skills.filter(function (skill) { return skill.indexOf("oficio:") === 0; }).forEach(function (skill) {
      if (!craftPowers.some(function (craft) { return craft.skill === skill; })) {
        craftPowers.push({ skill: skill, label: "Ofício (" + skill.slice(7) + ")" });
      }
    });
    document.getElementById("power-crafts").textContent = craftPowers.map(function (craft) {
      var skill = craft.skill;
      if (currentValues.oficio_nome && skill === T20Rules.skillId("Ofício (" + currentValues.oficio_nome + ")")) return "";
      var trainedBonus = level < 7 ? 2 : level < 15 ? 4 : 6;
      var total = result.oficio_total - (Number(currentValues.oficio_outros) || 0) + (adjustedValues.oficio_treino ? 0 : trainedBonus);
      return craft.label + ": " + total + " (sem outros modificadores específicos).";
    }).filter(Boolean).join("\n");
    var trainingStatus = document.getElementById("training-status");
    var classRule = T20_DATA.classes[currentValues.classe];
    function skillNames(ids) {
      return ids.map(function (id) {
        var skill = Beast.skills.find(function (item) { return item[0] === id; });
        return skill ? skill[1] : id;
      }).join(", ");
    }
    document.getElementById("skill-options-class").textContent = classRule
      ? "Classe " + currentValues.classe + ": obrigatórias " + (skillNames(classRule.skills) || "nenhuma") + ". "
        + classRule.skillChoiceGroups.map(function (group) { return "Escolha obrigatória: " + skillNames(group) + "."; }).join(" ")
        + " Escolha " + classRule.freeSkills + " da lista da classe; Inteligência e extras concedem até " + training.allowedOther + " escolhas adicionais."
      : "Selecione uma classe para consultar as perícias disponíveis.";
    document.getElementById("skill-options-list").textContent = classRule
      ? "Lista da classe (excluídas as já concedidas): " + (skillNames(classRule.classSkills.filter(function (id) {
        return training.fixed.indexOf(id) === -1;
      })) || "nenhuma disponível") + "." : "";
    var originRule = T20_DATA.origins.find(function (origin) { return origin.name === currentValues.origem; });
    document.getElementById("skill-options-origin").textContent = originRule
      ? "Origem " + originRule.name + ": perícias entre os benefícios possíveis: " + skillNames(originRule.name === "Amnésico"
        ? Beast.skills.map(function (skill) { return skill[0]; }) : originRule.skillOptions) + ". Confira os benefícios e duplicações na origem."
      : "Selecione uma origem para consultar seus benefícios de perícia.";
    var extraTraining = Math.max(0, Math.floor(Number(currentValues.treinos_extra) || 0));
    var remainingTraining = Math.max(0, training.allowedManual - training.manualCount);
    var remainingOutside = Math.min(remainingTraining, Math.max(0, training.allowedOther - training.otherSelections.length));
    document.getElementById("class-training-count").textContent = classRule
      ? " · " + remainingTraining + " por preencher de " + training.allowedManual
        + " (classe " + classRule.freeSkills + ", Inteligência " + (training.allowedOther - extraTraining)
        + ", extras " + extraTraining + "); até " + remainingOutside + " fora da lista da classe."
      : "";
    Beast.skills.forEach(function (skill) {
      var id = skill[0], label = document.querySelector('[data-skill-source="' + id + '"]');
      var classFixed = classRule && (classRule.skills.indexOf(id) !== -1 || classRule.skillChoiceGroups.some(function (group, index) {
        return group.indexOf(id) !== -1 && currentValues["classe_pericia_escolha_" + (index + 1)] === id;
      }));
      var isOrigin = training.origin.skills.some(function (chosen) {
        return chosen === id || (id === "oficio" && chosen === T20Rules.skillId("Ofício (" + currentValues.oficio_nome + ")"));
      });
      var isPower = powerSkills.some(function (chosen) {
        return chosen === id || (id === "oficio" && chosen === T20Rules.skillId("Ofício (" + currentValues.oficio_nome + ")"));
      });
      var sources = [];
      var skillBonuses = Beast.racialSkillBonuses(currentValues, id);
      if (classFixed) sources.push("classe");
      if (isOrigin) sources.push("origem");
      if (isPower) sources.push(id === "enganacao" && lineageTraining.indexOf(id) !== -1 ? "linhagem" : "poder");
      var trainingSource = training.fixed.indexOf(id) !== -1
        ? "Automática: " + (sources.join(", ") || "treinamento")
        : classRule ? classRule.classSkills.indexOf(id) !== -1 ? "Lista da classe" : "Fora da classe: Inteligência / extras" : "";
      var bonusSource = skillBonuses.map(function (source) {
        return source.power + ": +" + source.bonus + " (forma animal)";
      }).join(", ");
      label.textContent = [trainingSource, bonusSource].filter(Boolean).join(" · ");
    });
    trainingStatus.textContent = training.reasons.length
      ? training.reasons.join(" ")
      : classRule ? "Treinadas: " + training.selected.length + " · limite: " + training.limit + " (classe, Inteligência, origem e extras)." : "Selecione uma classe para calcular os treinamentos.";
    trainingStatus.classList.toggle("invalid", !training.valid);
    var populatedRows = 0;
    inventoryRows.forEach(function (row) {
      var index = Number(row.dataset.inventoryRow);
      var populated = ["nome", "descricao", "quantidade", "peso"].some(function (field) {
        var input = row.querySelector('[data-field="item_' + index + "_" + field + '"]');
        return input && input.value !== "" && !(field === "quantidade" && input.value === "1");
      });
      if (populated) populatedRows = Math.max(populatedRows, index);
    });
    inventoryRows.forEach(function (row) {
      row.hidden = Number(row.dataset.inventoryRow) > Math.max(visibleInventoryRows, populatedRows);
    });
    document.getElementById("urso-opcao").hidden = document.getElementById("raca").value !== "Urso";
    document.getElementById("migration-notice").hidden = !reviewAttributes;
    document.querySelectorAll("[data-output]").forEach(function (el) { el.value = result[el.dataset.output] == null ? "" : result[el.dataset.output]; });
    document.querySelectorAll("[data-output-text]").forEach(function (el) { el.textContent = result[el.dataset.outputText] || "Selecione raça e deidade."; });
    var loadStatus = document.querySelector('[data-output-text="carga_status"]');
    loadStatus.classList.toggle("overloaded", result.carga_total > result.carga_limite);
    loadStatus.classList.toggle("over-limit", result.carga_total > result.carga_maxima);
    var racial = document.getElementById("poderes-raciais");
    racial.style.height = "auto";
    racial.style.height = (racial.scrollHeight + 2) + "px";
    printFields.forEach(function (el) { el.nextElementSibling.textContent = el.value || "\u00a0"; });
    pendingContext = {
      values: currentValues, training: training, points: pointStatus, level: level,
      redDuplicate: powerPlan.redDuplicate, arcanistSpellStatus: arcanistSpellStatus,
      spellProblems: spellProblems, spellSelectionIssues: spellSelectionIssues, preparationProblems: preparationProblems
    };
    renderPending();
  }
  function renderPending() {
    if (!pendingContext) return;
    var v = pendingContext.values, training = pendingContext.training, level = pendingContext.level;
    var list = document.getElementById("pending-list"), count = 0;
    list.replaceChildren();
    function add(message, target, openHistory) {
      if (!target) return;
      count++;
      var item = document.createElement("li"), button = document.createElement("button");
      button.type = "button"; button.textContent = message;
      button.addEventListener("click", function () {
        var panel = target.closest("[data-creation-step]");
        if (creation.ativa && panel) {
          creation.etapa = Number(panel.dataset.creationStep);
          renderCreation(false);
          save();
        }
        var parent = target.parentElement;
        while (parent) {
          if (parent.tagName === "DETAILS") parent.open = true;
          parent = parent.parentElement;
        }
        if (openHistory) {
          var history = target.closest(".class-power-row").querySelector(".power-history");
          history.open = true;
        }
        target.focus();
      });
      item.appendChild(button); list.appendChild(item);
    }
    function field(name) { return document.querySelector('[data-field="' + name + '"]'); }
    inputs.filter(function (input) { return input.type === "number" && !input.validity.valid; }).forEach(function (input) {
      add("Corrija o campo numérico: " + (input.getAttribute("aria-label") || input.closest("label").firstChild.textContent.trim()), input);
    });
    if (!v.raca) add("Escolha a raça.", field("raca"));
    if (!v.classe) add("Escolha a classe.", field("classe"));
    if (!v.origem) add("Escolha a origem.", field("origem"));
    if (!v.patrono) add("Escolha a divindade.", field("patrono"));
    if (v.metodo_atributos === "pontos" && (!pendingContext.points.valid || pendingContext.points.remaining < 0)) {
      add("Corrija a compra por pontos.", field("metodo_atributos"));
    } else if (v.metodo_atributos === "pontos" && pendingContext.points.remaining > 0) {
      add("Há " + pendingContext.points.remaining + " ponto(s) de atributo não distribuídos.", field("metodo_atributos"));
    }
    if (reviewAttributes) add("Revise os atributos da ficha anterior.", document.getElementById("migration-confirm"));
    if (!document.getElementById("origin-legacy").hidden) add("Revise os benefícios de origem anteriores.", document.getElementById("origin-legacy-confirm"));
    if (v.origem && document.getElementById("origin-status").classList.contains("invalid")) {
      var originTarget = originBenefitSelects.find(function (select) { return !select.closest("label").hidden && !select.value; }) || originBenefitSelects[0];
      var needsCraft = training.origin.reasons.some(function (reason) { return reason.indexOf("especialidade de Ofício") !== -1; });
      var special = field("origem_poder_escolhido");
      if (needsCraft) originTarget = field("oficio_nome");
      else if (!document.getElementById("origin-special-label").hidden && !special.value.trim()) originTarget = special;
      add("Revise os benefícios da origem: " + document.getElementById("origin-status").textContent, originTarget);
    }
    if (v.patrono) {
      if (!v.poder) add("Escolha o poder concedido pela divindade.", field("poder"));
      if ((v.classe === "Clérigo" || v.classe === "Paladino") && (!v.poder2 || v.poder === v.poder2)) {
        add(v.poder2 ? "Escolha um segundo poder concedido diferente." : "Escolha o segundo poder concedido.", field("poder2"));
      }
    }
    if (T20Rules.arcanistPath(v) === "Feiticeiro") {
      if (!v.arcano_linhagem) add("Escolha a linhagem do feiticeiro.", field("arcano_linhagem"));
      if (v.arcano_linhagem === "Dracônica" && !v.arcano_elemento) add("Escolha o tipo da linhagem dracônica.", field("arcano_elemento"));
      if (v.arcano_linhagem === "Dracônica" && level > 1 && v.arcano_car_pv_inicial === "") {
        add("Informe o Carisma do 1º nível para calcular os PV da linhagem dracônica.", field("arcano_car_pv_inicial"));
      }
      if (v.arcano_linhagem === "Feérica" && !String(v.arcano_magia_feerica || "").trim()) {
        add("Registre a magia adicional da linhagem feérica.", field("arcano_magia_feerica"));
      }
      if (v.arcano_linhagem === "Rubra" && (!v.arcano_poder_rubro || pendingContext.redDuplicate)) {
        add("Escolha um poder da Tormenta diferente para a linhagem rubra.", field("arcano_poder_rubro"));
      }
    }
    var rule = T20_DATA.classes[v.classe];
    if (rule) {
      var fixed = rule.skills.slice();
      rule.skillChoiceGroups.forEach(function (group, index) {
        var choice = v["classe_pericia_escolha_" + (index + 1)];
        if (group.indexOf(choice) === -1 || fixed.indexOf(choice) !== -1) add("Escolha uma perícia obrigatória da classe.", classChoiceSelects[index]);
        else fixed.push(choice);
      });
      var trainingTarget = skills.querySelector('input[type="checkbox"]:not(:disabled)');
      if (!training.validManual && training.manualCount) add("Corrija os treinamentos livres que excedem os limites.", trainingTarget);
      else if (training.manualCount < training.allowedManual) add("Escolha " + (training.allowedManual - training.manualCount) + " treinamento(s) livre(s).", trainingTarget);
    }
    classPowerRows.forEach(function (entry) {
      var selected = v[entry.select.dataset.field];
      if (entry.state.classList.contains("invalid")) add("Revise o poder do " + (entry.index + 1) + "º nível: " + entry.state.textContent, entry.select, true);
      else if (entry.index <= T20Rules.classPowerSlots(v.classe, level) && !selected) add("Escolha o poder do " + (entry.index + 1) + "º nível.", entry.select);
    });
    if (document.getElementById("external-power-status").classList.contains("invalid")) {
      add("Revise os poderes de outras fontes: " + document.getElementById("external-power-status").textContent, field("poderes_outras_fontes"));
    }
    if (!document.getElementById("spell-card").hidden && !T20Rules.spellAttribute(v)) {
      add("Escolha o atributo usado na CD das magias.", field("magias_atributo"));
    }
    if (T20Rules.arcanistPath(v) && pendingContext.spellProblems.length) {
      var spellTarget = field("magias_circulo_" + Math.min(level, 5));
      if (pendingContext.arcanistSpellStatus.missingNewCircle.length) {
        spellTarget = field("magias_circulo_" + pendingContext.arcanistSpellStatus.missingNewCircle[0]);
      }
      add("Revise as magias do Arcanista: " + pendingContext.spellProblems.join(" "), spellTarget);
    }
    pendingContext.spellSelectionIssues.forEach(function (issue) {
      var target = field(issue.field) || field("magias_circulo_1");
      add(issue.message, target, false);
    });
    if (document.getElementById("wizard-spell-status").classList.contains("invalid")) {
      add("Revise as magias memorizadas: " + document.getElementById("wizard-spell-status").textContent, field("arcano_memorizadas"));
    }
    document.getElementById("pending-count").textContent = "· " + count;
    document.getElementById("pending-empty").hidden = count > 0;
  }
  function save() {
    try { localStorage.setItem(key, JSON.stringify(record())); status.textContent = "Salvo neste navegador"; }
    catch (err) { status.textContent = "Não foi possível salvar neste navegador. Exporte o personagem."; }
  }
  function record() { return { versao: 2, valores: values(), revisarAtributos: reviewAttributes, criacao: creation }; }
  function unpack(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Arquivo de personagem inválido.");
    if (Object.prototype.hasOwnProperty.call(data, "versao")) {
      if (data.versao !== 2 || typeof data.revisarAtributos !== "boolean") throw new Error("Versão de ficha inválida.");
      if (Object.prototype.hasOwnProperty.call(data, "criacao") &&
        (!data.criacao || typeof data.criacao.ativa !== "boolean" || !Number.isInteger(data.criacao.etapa)
          || data.criacao.etapa < 0 || data.criacao.etapa >= creationSteps.length)) throw new Error("Etapa de criação inválida.");
      return { values: data.valores, review: data.revisarAtributos, creation: data.criacao || { ativa: false, etapa: 0 } };
    }
    return { values: data, review: true, creation: { ativa: false, etapa: 0 } };
  }
  function renderCreation(focus) {
    document.body.classList.toggle("creating", creation.ativa);
    document.getElementById("wizard").hidden = !creation.ativa;
    document.getElementById("wizard-toggle").textContent = creation.ativa ? "Ver ficha completa" : "Criação em etapas";
    document.getElementById("wizard-progress").textContent = "Etapa " + (creation.etapa + 1) + " de " + creationSteps.length;
    document.getElementById("wizard-previous").disabled = creation.etapa === 0;
    document.getElementById("wizard-next").textContent = creation.etapa === creationSteps.length - 1 ? "Ver ficha completa" : "Próxima etapa";
    creationSteps.forEach(function (button, index) {
      if (index === creation.etapa) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    document.querySelectorAll("[data-creation-step]").forEach(function (panel) {
      panel.classList.toggle("creation-current", Number(panel.dataset.creationStep) === creation.etapa);
    });
    if (creation.ativa && creation.etapa === 0) document.querySelector(".intro-panel details").open = true;
    if (focus && creation.ativa) {
      var heading = document.querySelector(".creation-current h2");
      heading.setAttribute("tabindex", "-1");
      heading.focus();
    }
  }
  function navigateCreation(step) {
    creation.etapa = step;
    renderCreation(true);
    save();
  }
  function resetInputs() {
    visibleInventoryRows = 5;
    activeIncreases = {};
    activePowerSkills = [];
    activeTormentaPenalty = 0;
    inputs.forEach(function (el) {
      delete el.dataset.autoChecked;
      el.disabled = false;
      if (el.type === "checkbox") el.checked = false;
      else if (el.tagName === "SELECT") el.selectedIndex = 0;
      else el.value = el.defaultValue;
    });
  }
  function apply(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Arquivo de personagem inválido.");
    data = Object.assign({}, data);
    if (!Object.prototype.hasOwnProperty.call(data, "xp")) {
      data.xp = String(Beast.experienceForLevel(data.nivel));
    }
    var lookup = {};
    var legacyOrigin = "";
    inputs.forEach(function (el) { lookup[el.dataset.field] = el; });
    Object.keys(data).forEach(function (name) {
      var el = lookup[name], value = data[name];
      if (!el || (el.type === "checkbox" ? typeof value !== "boolean" : typeof value !== "string")) throw new Error("Campo inválido no arquivo: " + name);
      var dynamicSelect = /^(classe_pericia_escolha_|origem_beneficio_|poder_classe_)/.test(name);
      if (el.tagName === "SELECT" && name !== "poder" && name !== "poder2" && name !== "origem" && !dynamicSelect && value && !Array.prototype.some.call(el.options, function (o) { return o.value === value; })) throw new Error("Opção inválida: " + name);
      if (name === "origem" && value && !Array.prototype.some.call(el.options, function (o) { return o.value === value; })) legacyOrigin = value;
      if (el.type === "number") {
        var probe = el.cloneNode(); probe.value = value;
        if ((value !== "" && probe.value !== value) || !probe.validity.valid) throw new Error("Número inválido: " + name);
      }
    });
    if ([data.poder, data.poder2].some(function (power) {
      return power && (!BEAST_DATA.powers[data.patrono] || BEAST_DATA.powers[data.patrono].indexOf(power) < 0);
    })) throw new Error("Poder incompatível com a deidade.");
    resetInputs();
    inputs.forEach(function (el) {
      if (Object.prototype.hasOwnProperty.call(data, el.dataset.field) && el.dataset.field !== "poder" && el.dataset.field !== "poder2") {
        if (el.type === "checkbox") el.checked = data[el.dataset.field];
        else if (el.dataset.field === "origem" && legacyOrigin) el.value = "";
        else {
          if (el.tagName === "SELECT" && data[el.dataset.field] && !Array.prototype.some.call(el.options, function (option) { return option.value === data[el.dataset.field]; })) {
            var previousOption = document.createElement("option"); previousOption.value = data[el.dataset.field]; previousOption.textContent = data[el.dataset.field]; el.appendChild(previousOption);
          }
          el.value = data[el.dataset.field];
        }
      }
    });
    if (!Object.prototype.hasOwnProperty.call(data, "origem_beneficio_1")) {
      [data.origem_pericia_1, data.origem_pericia_2].forEach(function (id) {
        var training = lookup[id + "_treino"];
        if (training) training.checked = false;
      });
    }
    if (legacyOrigin && lookup.origem_obs && !data.origem_obs) lookup.origem_obs.value = legacyOrigin;
    refreshPowers(data.poder || "", data.poder2 || "");
    refresh();
  }
  function load(data) {
    var parsed = unpack(data);
    apply(parsed.values);
    reviewAttributes = parsed.review;
    creation = parsed.creation;
    renderCreation(false);
    refresh();
  }
  try { var saved = localStorage.getItem(key) || localStorage.getItem(legacyKey); if (saved) load(JSON.parse(saved)); else refresh(); }
  catch (err) { status.textContent = "Não foi possível carregar a ficha salva: " + err.message; refresh(); }
  renderCreation(false);
  function validNumbers() {
    var invalid = inputs.find(function (el) { return el.type === "number" && !el.validity.valid; });
    if (invalid) {
      renderPending();
      var label = invalid.closest("label");
      status.textContent = "Corrija o campo numérico: " + (label ? label.textContent.trim() : invalid.getAttribute("aria-label") || invalid.dataset.field);
      return false;
    }
    return true;
  }
  attributeControls.forEach(function (control) {
    function adjust(direction) {
      var current = values();
      if (current.metodo_atributos !== "pontos" || !T20Rules.canAdjustAttribute(current, control.id, direction)) return;
      control.input.value = String(Number(control.input.value) + direction);
      refresh(); save();
    }
    control.decrease.addEventListener("click", function () { adjust(-1); });
    control.increase.addEventListener("click", function () { adjust(1); });
  });
  document.addEventListener("input", function (event) {
    if (!event.target.dataset.field) return;
    if (!validNumbers()) return;
    refresh(); save();
  });
  document.addEventListener("change", function (event) {
    if (!event.target.dataset.field) return;
    if (event.target.dataset.field === "nivel") event.target.value = Math.max(1, Math.min(20, Math.floor(Number(event.target.value) || 1)));
    if (!validNumbers()) return;
    if (event.target.type === "checkbox" && /_treino$/.test(event.target.dataset.field) && event.target.checked) {
      var selectedTraining = values();
      Object.keys(activeIncreases).forEach(function (id) {
        selectedTraining[id] = String((Number(selectedTraining[id]) || 0) + activeIncreases[id]);
      });
      var isRed = T20Rules.arcanistPath(selectedTraining) === "Feiticeiro" && selectedTraining.arcano_linhagem === "Rubra";
      for (var index = 1; index <= activeTormentaPenalty; index++) {
        var reduced = isRed ? selectedTraining["arcano_perda_" + index] : "car";
        selectedTraining[reduced] = String((Number(selectedTraining[reduced]) || 0) - 1);
      }
      var feySkills = T20Rules.arcanistPath(selectedTraining) === "Feiticeiro" && selectedTraining.arcano_linhagem === "Feérica" ? ["enganacao"] : [];
      var plan = T20Rules.trainingPlan(selectedTraining, activePowerSkills.concat(feySkills));
      if (plan.manualCount > plan.allowedManual || plan.otherSelections.length > plan.allowedOther) {
        event.target.checked = false;
        refresh();
        status.textContent = "Esse treinamento ultrapassaria o limite permitido pela classe, Inteligência e treinamentos extras.";
        save();
        return;
      }
    }
    refresh(); save();
  });
  document.getElementById("print").addEventListener("click", function () { window.print(); });
  document.getElementById("clear").addEventListener("click", function () {
    if (!window.confirm("Criar uma ficha nova? Os dados salvos neste navegador serão substituídos.")) return;
    resetInputs(); reviewAttributes = false;
    creation = { ativa: true, etapa: 0 };
    renderCreation(true);
    refresh(); save();
  });
  document.getElementById("wizard-toggle").addEventListener("click", function () {
    creation.ativa = !creation.ativa;
    renderCreation(creation.ativa);
    save();
  });
  creationSteps.forEach(function (button, index) {
    button.addEventListener("click", function () { navigateCreation(index); });
  });
  document.getElementById("wizard-previous").addEventListener("click", function () {
    if (creation.etapa > 0) navigateCreation(creation.etapa - 1);
  });
  document.getElementById("wizard-next").addEventListener("click", function () {
    if (creation.etapa < creationSteps.length - 1) navigateCreation(creation.etapa + 1);
    else {
      creation.ativa = false;
      renderCreation(false);
      document.getElementById("wizard-toggle").focus();
      save();
    }
  });
  document.getElementById("migration-confirm").addEventListener("click", function () { reviewAttributes = false; refresh(); save(); });
  document.getElementById("origin-legacy-confirm").addEventListener("click", function () {
    ["origem_pericia_1", "origem_pericia_2", "origem_poder"].forEach(function (field) {
      document.querySelector('[data-field="' + field + '"]').value = "";
    });
    refresh(); save();
  });
  document.getElementById("add-item").addEventListener("click", function () {
    var next = inventoryRows.find(function (row) { return row.hidden; });
    if (!next) { status.textContent = "A ficha permite até 20 itens. Agrupe itens iguais na quantidade."; return; }
    visibleInventoryRows = Number(next.dataset.inventoryRow);
    next.hidden = false;
    next.querySelector('[data-field$="_nome"]').focus();
    save();
  });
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
