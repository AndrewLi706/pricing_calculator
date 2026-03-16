const dom = {
  excelFile: document.getElementById("excelFile"),
  textInput: document.getElementById("textInput"),
  colKit: document.getElementById("colKit"),
  colTier: document.getElementById("colTier"),
  colTotal: document.getElementById("colTotal"),
  loadSample: document.getElementById("loadSample"),
  inputStatus: document.getElementById("inputStatus"),
  configInput: document.getElementById("configInput"),
  rangeInput: document.getElementById("rangeInput"),
  resetConfig: document.getElementById("resetConfig"),
  configStatus: document.getElementById("configStatus"),
  computeBtn: document.getElementById("computeBtn"),
  computeStatus: document.getElementById("computeStatus"),
  outputTable: document.getElementById("outputTable"),
  downloadTxt: document.getElementById("downloadTxt"),
  downloadExcel: document.getElementById("downloadExcel")
};

const SAMPLE_TEXT = [
  "AT2：",
  "1-19：2100,",
  "20-49：2030,",
  "50-100：1950,",
  "100-10000：1810。",
  "",
  "AH2：",
  "1-19：2100,",
  "20-49：2050,",
  "50-99：2050,",
  "100-10000：1950。",
  "",
  "AS2：",
  "1-19：2080,",
  "20-49：2000,",
  "50-99：2000,",
  "100-10000：1900。",
  "",
  "AT2 MAX：",
  "1-19：2350,",
  "20-49: 2330,",
  "50-100: 2250,",
  "100-10000: 2110。",
  "",
  "AG1:",
  "1-19: 1000,",
  "20-49: 900,",
  "50-99: 900,",
  "100-10000: 800。",
  "",
  "AT2lite:",
  "1-19:1530,",
  "20-49:1500,",
  "50-99:1500,",
  "100-10000: 1460。"
].join("\n");

const state = {
  inputRows: [],
  lastResult: null,
  lastAoa: null
};

function setStatus(el, message, isWarn = false) {
  el.textContent = message;
  el.className = isWarn ? "status warn" : "status";
}

function resetConfig() {
  const config = window.APP_CONFIG || {};
  dom.configInput.value = JSON.stringify(config, null, 2);
  setStatus(dom.configStatus, "已载入默认配置。");
}

function normalizeNumber(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).replace(/[, ]/g, "");
  const num = Number(text);
  return Number.isFinite(num) ? num : null;
}

function detectDelimiter(text) {
  if (text.includes("\t")) return "\t";
  if (text.includes(",")) return ",";
  if (text.includes("，")) return "，";
  return /\s+/;
}

function normalizeTierLabel(raw) {
  const text = String(raw || "").trim();
  if (!text) return text;
  const cleaned = text.replace(/[～—]/g, "-");
  if (/^<\s*20/.test(cleaned) || /^0?\s*-\s*19/.test(cleaned) || /^1\s*-\s*19/.test(cleaned)) {
    return "<20";
  }
  if (/^20\s*-\s*49/.test(cleaned)) {
    return ">=20 & <50";
  }
  if (/^50\s*-\s*99/.test(cleaned) || /^50\s*-\s*100/.test(cleaned)) {
    return ">=50 & <100";
  }
  if (/^>=?\s*100/.test(cleaned) || /^100\s*-\s*\d+/.test(cleaned)) {
    return ">=100";
  }
  return text;
}

function normalizeKitKey(value) {
  return String(value || "")
    .trim()
    .replace(/[\s_-]+/g, "")
    .toUpperCase();
}

function getKitNameMap(config) {
  const kitMap = new Map();
  const kits = (config && config.kits) || (window.APP_CONFIG || {}).kits || {};
  for (const kitName of Object.keys(kits)) {
    kitMap.set(normalizeKitKey(kitName), kitName);
  }
  return kitMap;
}

function normalizeKitName(raw, config) {
  const text = String(raw || "").trim();
  if (!text) return text;
  const kitMap = getKitNameMap(config);
  const key = normalizeKitKey(text);
  return kitMap.get(key) || text;
}

function looksLikeBlockFormat(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let hasKit = false;
  let hasRange = false;
  for (const line of lines) {
    if (/^[A-Za-z0-9 .+-]+[:：]\s*$/.test(line)) hasKit = true;
    if (/^\d+\s*-\s*\d+\s*[:：]/.test(line)) hasRange = true;
  }
  return hasKit && hasRange;
}

function parseBlockInput(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rows = [];
  let currentKit = null;
  for (const rawLine of lines) {
    let line = rawLine.replace(/[，,。]$/g, "").trim();
    const kitMatch = line.match(/^([A-Za-z0-9 .+-]+)[:：]\s*$/);
    if (kitMatch) {
      currentKit = normalizeKitName(kitMatch[1].trim());
      continue;
    }
    if (!currentKit) continue;
    const rangeMatch = line.match(/^([^:：]+)[:：]\s*([0-9.,]+)\s*$/);
    if (!rangeMatch) continue;
    const rangeRaw = rangeMatch[1].trim();
    const priceRaw = rangeMatch[2].trim();
    const total = normalizeNumber(priceRaw);
    if (total === null) continue;
    const tier = normalizeTierLabel(rangeRaw);
    rows.push({ kit: currentKit, tier, total });
  }
  return rows;
}

function parseTabularInput(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const delimiter = detectDelimiter(text);
  const rows = [];
  const header = lines[0];
  const headerHasKit = header.includes("套件") || header.toLowerCase().includes("kit");
  const startIndex = headerHasKit ? 1 : 0;
  for (let i = startIndex; i < lines.length; i += 1) {
    const line = lines[i];
    const parts = typeof delimiter === "string" ? line.split(delimiter) : line.split(delimiter);
    if (parts.length < 3) continue;
    const kit = normalizeKitName(parts[0].trim());
    const tier = normalizeTierLabel(parts[1].trim());
    const total = normalizeNumber(parts[2]);
    if (!kit || !tier || total === null) continue;
    rows.push({ kit, tier, total });
  }
  return rows;
}

function parseTextInput(text) {
  if (looksLikeBlockFormat(text)) {
    const blockRows = parseBlockInput(text);
    if (blockRows.length) return blockRows;
  }
  return parseTabularInput(text);
}

async function readInputRows(config) {
  setStatus(dom.inputStatus, "读取中...");
  try {
    let rows = [];
    if (dom.excelFile.files && dom.excelFile.files.length > 0) {
      const mapping = {
        kit: dom.colKit.value,
        tier: dom.colTier.value,
        total: dom.colTotal.value
      };
      rows = await parseExcelFile(dom.excelFile.files[0], mapping);
    } else {
      rows = parseTextInput(dom.textInput.value);
    }
    state.inputRows = rows;
    const warnings = validateRows(rows, config || window.APP_CONFIG);
    if (warnings.length) {
      setStatus(
        dom.inputStatus,
        `读取完成，${rows.length} 行。存在 ${warnings.length} 条输入告警：${summarizeWarnings(warnings)}`,
        true
      );
    } else {
      setStatus(dom.inputStatus, `读取完成，${rows.length} 行。`);
    }
    return rows;
  } catch (err) {
    setStatus(dom.inputStatus, `读取失败：${err.message}`, true);
    return null;
  }
}

function validateRows(rows, config) {
  const warnings = [];
  if (!rows.length) return warnings;
  const kitTierSet = new Map();
  const kitCount = new Map();
  for (const row of rows) {
    if (!kitTierSet.has(row.kit)) kitTierSet.set(row.kit, new Set());
    kitTierSet.get(row.kit).add(row.tier);
    kitCount.set(row.kit, (kitCount.get(row.kit) || 0) + 1);
  }
  for (const [kit, tiers] of kitTierSet.entries()) {
    const uniqueCount = tiers.size;
    const totalCount = kitCount.get(kit) || 0;
    if (uniqueCount !== 4) {
      warnings.push(`${kit} 区间数量 ${uniqueCount}（需要 4 个）`);
    }
    if (totalCount > uniqueCount) {
      warnings.push(`${kit} 存在重复区间`);
    }
  }
  const knownKits = new Set(Object.keys((config && config.kits) || (window.APP_CONFIG || {}).kits || {}));
  for (const kit of kitTierSet.keys()) {
    if (!knownKits.has(kit)) {
      warnings.push(`${kit} 未在配置中定义`);
    }
  }
  return warnings;
}

function summarizeWarnings(warnings, limit = 3) {
  if (!warnings.length) return "";
  const shown = warnings.slice(0, limit);
  const extra = warnings.length > limit ? `…等 ${warnings.length} 条` : "";
  return `${shown.join("；")}${extra ? `，${extra}` : ""}`;
}

function colLetterToIndex(letter) {
  const text = String(letter || "").trim().toUpperCase();
  if (!text) return null;
  if (!/^[A-Z]+$/.test(text)) return null;
  let index = 0;
  for (let i = 0; i < text.length; i += 1) {
    index = index * 26 + (text.charCodeAt(i) - 64);
  }
  return index - 1;
}

function resolveColumnIndex(headerRow, colInput) {
  const letterIndex = colLetterToIndex(colInput);
  if (letterIndex !== null) return letterIndex;
  const target = String(colInput || "").trim().toLowerCase();
  if (!target) return null;
  for (let i = 0; i < headerRow.length; i += 1) {
    const cell = String(headerRow[i] || "").trim().toLowerCase();
    if (cell === target) return i;
  }
  return null;
}

async function parseExcelFile(file, mapping) {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true });
  if (!matrix.length) return [];
  const headerRow = matrix[0];
  const kitCol = resolveColumnIndex(headerRow, mapping.kit);
  const tierCol = resolveColumnIndex(headerRow, mapping.tier);
  const totalCol = resolveColumnIndex(headerRow, mapping.total);
  if (kitCol === null || tierCol === null || totalCol === null) {
    throw new Error("无法识别列，请检查列映射。");
  }
  const mappingIsLetter = [mapping.kit, mapping.tier, mapping.total].every(
    (value) => colLetterToIndex(value) !== null
  );
  const rows = [];
  const startRow = mappingIsLetter ? 0 : 1;
  for (let i = startRow; i < matrix.length; i += 1) {
    const row = matrix[i];
    if (!row || row.length === 0) continue;
    const kit = normalizeKitName(String(row[kitCol] || "").trim());
    const tier = normalizeTierLabel(String(row[tierCol] || "").trim());
    const total = normalizeNumber(row[totalCol]);
    if (!kit || !tier || total === null) continue;
    rows.push({ kit, tier, total });
  }
  return rows;
}

function getConfig() {
  try {
    const parsed = JSON.parse(dom.configInput.value);
    setStatus(dom.configStatus, "配置解析成功。");
    return parsed;
  } catch (err) {
    setStatus(dom.configStatus, `配置解析失败：${err.message}`, true);
    return null;
  }
}

function normalizeCompKey(value) {
  const text = String(value || "").trim();
  if (!text) return null;
  const map = {
    "终端": "terminal",
    "平板": "terminal",
    "终端/平板": "terminal",
    "多功能终端": "terminal",
    "大屏多功能终端": "terminal",
    "GNSS接收机": "gnss",
    "接收机": "gnss",
    "方向盘": "steering",
    "电动方向盘": "steering",
    "比例阀": "valve",
    "线束": "harness",
    "电台天线": "radio",
    "姿态角度传感器": "attitude",
    "姿态传感器": "attitude",
    "激活码": "activation",
    "液压激活码": "activation",
    "CANBUS激活码": "activation",
    "软件": "software"
  };
  if (map[text]) return map[text];
  const lower = text.toLowerCase();
  const englishMap = {
    terminal: "terminal",
    tablet: "terminal",
    gnss: "gnss",
    steering: "steering",
    valve: "valve",
    harness: "harness",
    radio: "radio",
    antenna: "radio",
    attitude: "attitude",
    activation: "activation",
    software: "software"
  };
  return englishMap[lower] || null;
}

function parseCustomRanges(text) {
  const rows = [];
  if (!text || !text.trim()) return rows;
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const delimiter = detectDelimiter(text);
  for (const line of lines) {
    if (line.includes("套件") || line.toLowerCase().includes("kit")) continue;
    const parts = typeof delimiter === "string" ? line.split(delimiter) : line.split(delimiter);
    const cleaned = parts.map((p) => p.trim()).filter(Boolean);
    if (cleaned.length < 3) continue;
    let kit = "ALL";
    let compName = "";
    let minValue = null;
    let maxValue = null;
    if (cleaned.length >= 4) {
      kit = cleaned[0];
      compName = cleaned[1];
      minValue = normalizeNumber(cleaned[2]);
      maxValue = normalizeNumber(cleaned[3]);
    } else {
      compName = cleaned[0];
      minValue = normalizeNumber(cleaned[1]);
      maxValue = normalizeNumber(cleaned[2]);
    }
    const compKey = normalizeCompKey(compName);
    if (!compKey || minValue === null || maxValue === null) continue;
    rows.push({
      kit: kit || "ALL",
      component: compKey,
      min: minValue,
      max: maxValue
    });
  }
  return rows;
}

function applyCustomRanges(config, text) {
  if (!text || !text.trim()) return { config, applied: 0, skipped: 0 };
  const customRows = parseCustomRanges(text);
  if (!customRows.length) return { config, applied: 0, skipped: 1 };
  const clone = JSON.parse(JSON.stringify(config));
  clone.globalMinPrices = clone.globalMinPrices || {};
  clone.globalMaxPrices = clone.globalMaxPrices || {};
  let applied = 0;
  let skipped = 0;
  for (const row of customRows) {
    let minValue = row.min;
    let maxValue = row.max;
    if (minValue > maxValue) {
      const temp = minValue;
      minValue = maxValue;
      maxValue = temp;
    }
    if (row.kit === "ALL" || row.kit === "*") {
      clone.globalMinPrices[row.component] = minValue;
      clone.globalMaxPrices[row.component] = maxValue;
      applied += 1;
    } else if (clone.kits && clone.kits[row.kit]) {
      clone.kits[row.kit].minPrices = clone.kits[row.kit].minPrices || {};
      clone.kits[row.kit].maxPrices = clone.kits[row.kit].maxPrices || {};
      clone.kits[row.kit].minPrices[row.component] = minValue;
      clone.kits[row.kit].maxPrices[row.component] = maxValue;
      applied += 1;
    } else {
      skipped += 1;
    }
  }
  return { config: clone, applied, skipped };
}

function clamp(value, min, max) {
  let result = value;
  if (Number.isFinite(min)) result = Math.max(result, min);
  if (Number.isFinite(max)) result = Math.min(result, max);
  return result;
}

function roundValue(value, digits) {
  const factor = Math.pow(10, digits || 0);
  return Math.round(value * factor) / factor;
}

function toInteger(value) {
  return Number.isFinite(value) ? Math.round(value) : value;
}

function buildKitPcts(kitDef, config) {
  const comps = kitDef.components || {};
  const entries = Object.entries(comps);
  const sum = entries.reduce((acc, [, pct]) => acc + pct, 0);
  const scale = config.normalizePercentages && sum > 0 ? 1 / sum : 1;
  const scaled = {};
  for (const [key, pct] of entries) {
    scaled[key] = pct * scale;
  }
  return scaled;
}

function getPctRange(config, kitDef, compKey, targetPct) {
  if (!targetPct) return null;
  let minPct = Math.max(0, targetPct - (config.pctFlex || 0));
  let maxPct = Math.min(1, targetPct + (config.pctFlex || 0));
  const globalRange = (config.componentPctRanges || {})[compKey] || {};
  const kitRange = (kitDef.pctRanges || {})[compKey] || {};
  if (Number.isFinite(globalRange.minPct)) minPct = Math.max(minPct, globalRange.minPct);
  if (Number.isFinite(globalRange.maxPct)) maxPct = Math.min(maxPct, globalRange.maxPct);
  if (Number.isFinite(kitRange.minPct)) minPct = Math.max(minPct, kitRange.minPct);
  if (Number.isFinite(kitRange.maxPct)) maxPct = Math.min(maxPct, kitRange.maxPct);
  return { minPct, maxPct };
}

function getMinMaxPrice(config, kit, compKey) {
  let minPrice = 0;
  let maxPrice = Infinity;
  const kitDef = (config.kits || {})[kit] || {};
  if (kitDef.minPrices && Number.isFinite(kitDef.minPrices[compKey])) {
    minPrice = Math.max(minPrice, kitDef.minPrices[compKey]);
  }
  if (kitDef.maxPrices && Number.isFinite(kitDef.maxPrices[compKey])) {
    maxPrice = Math.min(maxPrice, kitDef.maxPrices[compKey]);
  }
  if (config.globalMinPrices && Number.isFinite(config.globalMinPrices[compKey])) {
    minPrice = Math.max(minPrice, config.globalMinPrices[compKey]);
  }
  if (config.globalMaxPrices && Number.isFinite(config.globalMaxPrices[compKey])) {
    maxPrice = Math.min(maxPrice, config.globalMaxPrices[compKey]);
  }
  const special = config.specialRules || {};
  if (compKey === "harness") {
    const minByKit = special.harnessMinByKit || {};
    const maxByKit = special.harnessMaxByKit || {};
    if (Number.isFinite(minByKit[kit])) minPrice = Math.max(minPrice, minByKit[kit]);
    if (Number.isFinite(maxByKit[kit])) maxPrice = Math.min(maxPrice, maxByKit[kit]);
  }
  return { minPrice, maxPrice };
}

function getTierOrder(config, tier) {
  const map = config.tierOrderMap || {};
  if (Number.isFinite(map[tier])) return map[tier];
  const numbers = String(tier || "").match(/\d+/g);
  if (!numbers) return 99;
  const base = Number(numbers[0]);
  return Number.isFinite(base) ? base : 99;
}

function buildRecords(rows, config) {
  const records = [];
  const kits = config.kits || {};
  const outputComponents = config.outputComponents || [];
  const compKeys = outputComponents.map((c) => c.key);
  for (const row of rows) {
    const kitDef = kits[row.kit] || { components: {} };
    const pcts = buildKitPcts(kitDef, config);
    const comps = {};
    for (const key of compKeys) {
      comps[key] = 0;
    }
    for (const [compKey, pct] of Object.entries(pcts)) {
      const fixedByTier = (kitDef.fixedByTier || {})[compKey] || {};
      let value = Number.isFinite(fixedByTier[row.tier]) ? fixedByTier[row.tier] : row.total * pct;
      if (compKey === "radio" && config.useRadioSeed) {
        const seed = (config.radioSeedByTier || {})[row.tier];
        if (Number.isFinite(seed)) value = seed;
      }
      const range = getPctRange(config, kitDef, compKey, pct);
      if (range) {
        value = clamp(value, row.total * range.minPct, row.total * range.maxPct);
      }
      const { minPrice, maxPrice } = getMinMaxPrice(config, row.kit, compKey);
      value = clamp(value, minPrice, maxPrice);
      comps[compKey] = value;
    }
    records.push({
      kit: row.kit,
      tier: row.tier,
      total: row.total,
      comps,
      delta: 0,
      locked: {}
    });
  }
  return records;
}

function indexRecords(records) {
  const map = new Map();
  for (const record of records) {
    if (!map.has(record.kit)) map.set(record.kit, new Map());
    map.get(record.kit).set(record.tier, record);
  }
  return map;
}

function getAllTiers(records) {
  const tiers = new Set();
  for (const record of records) tiers.add(record.tier);
  return Array.from(tiers);
}

function applyLockGroups(records, config) {
  const indexed = indexRecords(records);
  const allKits = Array.from(indexed.keys());
  const tiers = getAllTiers(records);
  for (const group of config.lockGroups || []) {
    const kits = group.kits === "ALL" ? allKits : group.kits;
    if (!Array.isArray(kits)) continue;
    const compKey = group.component;
    if (!compKey) continue;
    const byTier = group.byTier !== false;
    const targetTiers = byTier ? tiers : ["ALL"];
    for (const tier of targetTiers) {
      const values = [];
      const targets = [];
      for (const kit of kits) {
        const record = indexed.get(kit)?.get(tier);
        if (!record) continue;
        if (record.comps[compKey] === undefined) continue;
        values.push(record.comps[compKey]);
        targets.push(record);
      }
      if (!values.length) continue;
      let targetValue = values[0];
      if (group.method === "average") {
        targetValue = values.reduce((a, b) => a + b, 0) / values.length;
      }
      if (group.method === "max") {
        targetValue = Math.max(...values);
      }
      if (group.method === "min") {
        targetValue = Math.min(...values);
      }
      for (const record of targets) {
        const limits = getMinMaxPrice(config, record.kit, compKey);
        record.comps[compKey] = clamp(targetValue, limits.minPrice, limits.maxPrice);
        record.locked[compKey] = true;
      }
    }
  }
}

function applySoftwareGroups(records, config) {
  const indexed = indexRecords(records);
  for (const group of config.softwareGroups || []) {
    const kits = group.kits || [];
    const compKey = group.component;
    const values = [];
    const targets = [];
    for (const kit of kits) {
      const tiers = indexed.get(kit);
      if (!tiers) continue;
      for (const record of tiers.values()) {
        if (record.comps[compKey] === undefined) continue;
        values.push(record.comps[compKey]);
        targets.push(record);
      }
    }
    if (!values.length) continue;
    let targetValue = values[0];
    if (group.method === "average") {
      targetValue = values.reduce((a, b) => a + b, 0) / values.length;
    }
    if (group.method === "max") {
      targetValue = Math.max(...values);
    }
    if (group.method === "min") {
      targetValue = Math.min(...values);
    }
    for (const record of targets) {
      const limits = getMinMaxPrice(config, record.kit, compKey);
      record.comps[compKey] = clamp(targetValue, limits.minPrice, limits.maxPrice);
      record.locked[compKey] = true;
    }
  }
}

function applyRelativeConstraints(records, config) {
  const indexed = indexRecords(records);
  for (const rule of config.relativeConstraints || []) {
    const refValues = [];
    for (const kit of rule.referenceKits || []) {
      const tiers = indexed.get(kit);
      if (!tiers) continue;
      for (const record of tiers.values()) {
        if (record.comps[rule.referenceComponent] === undefined) continue;
        refValues.push(record.comps[rule.referenceComponent]);
      }
    }
    if (!refValues.length) continue;
    const refAvg = refValues.reduce((a, b) => a + b, 0) / refValues.length;
    const targetValue = clamp(refAvg + (rule.deltaMin + rule.deltaMax) / 2, refAvg + rule.deltaMin, refAvg + rule.deltaMax);
    const kit = rule.targetKit;
    const tiers = indexed.get(kit);
    if (!tiers) continue;
    for (const record of tiers.values()) {
      const limits = getMinMaxPrice(config, record.kit, rule.targetComponent);
      record.comps[rule.targetComponent] = clamp(targetValue, limits.minPrice, limits.maxPrice);
      record.locked[rule.targetComponent] = true;
    }
  }
}

function applyTierRelativeConstraints(records, config) {
  const rules = config.tierRelativeConstraints || [];
  if (!rules.length) return;
  const indexed = indexRecords(records);
  const allKits = Array.from(indexed.keys());
  const tiers = getAllTiers(records);
  for (const rule of rules) {
    const compKey = rule.component;
    if (!compKey) continue;
    const refKits = rule.referenceKits === "ALL" ? allKits : rule.referenceKits || [];
    const targetKits = rule.targetKits === "ALL" ? allKits : rule.targetKits || [];
    if (!Array.isArray(refKits) || !refKits.length) continue;
    if (!Array.isArray(targetKits) || !targetKits.length) continue;
    for (const tier of tiers) {
      const refValues = [];
      for (const kit of refKits) {
        const record = indexed.get(kit)?.get(tier);
        if (!record) continue;
        if (record.comps[compKey] === undefined) continue;
        refValues.push(record.comps[compKey]);
      }
      if (!refValues.length) continue;
      let refValue = refValues[0];
      if (rule.method === "average") {
        refValue = refValues.reduce((a, b) => a + b, 0) / refValues.length;
      }
      if (rule.method === "max") {
        refValue = Math.max(...refValues);
      }
      if (rule.method === "min") {
        refValue = Math.min(...refValues);
      }
      const minAllowed = Number.isFinite(rule.deltaMin) ? refValue + rule.deltaMin : -Infinity;
      const maxAllowed = Number.isFinite(rule.deltaMax) ? refValue + rule.deltaMax : Infinity;
      for (const kit of targetKits) {
        const record = indexed.get(kit)?.get(tier);
        if (!record) continue;
        if (record.comps[compKey] === undefined) continue;
        const limits = getMinMaxPrice(config, kit, compKey);
        let value = record.comps[compKey];
        value = clamp(value, minAllowed, maxAllowed);
        value = clamp(value, limits.minPrice, limits.maxPrice);
        record.comps[compKey] = value;
        record.locked[compKey] = true;
      }
    }
  }
}

function hasComponent(kitDef, compKey, tier) {
  if (kitDef.components && Object.prototype.hasOwnProperty.call(kitDef.components, compKey)) {
    return true;
  }
  if (kitDef.fixedByTier && kitDef.fixedByTier[compKey]) {
    const value = kitDef.fixedByTier[compKey][tier];
    return Number.isFinite(value);
  }
  return false;
}

function getAllowedRangeForRecord(record, kitDef, compKey, config) {
  const pct = (buildKitPcts(kitDef, config) || {})[compKey] || 0;
  const range = getPctRange(config, kitDef, compKey, pct) || { minPct: 0, maxPct: 1 };
  const limits = getMinMaxPrice(config, record.kit, compKey);
  let minAllowed = clamp(record.total * range.minPct, limits.minPrice, limits.maxPrice);
  let maxAllowed = clamp(record.total * range.maxPct, limits.minPrice, limits.maxPrice);
  if (minAllowed > maxAllowed) {
    const temp = minAllowed;
    minAllowed = maxAllowed;
    maxAllowed = temp;
  }
  return { minAllowed, maxAllowed };
}

function getAbsorbRange(record, kitDef, compKey, config, ignorePct) {
  if (ignorePct) {
    const limits = getMinMaxPrice(config, record.kit, compKey);
    return { minAllowed: limits.minPrice, maxAllowed: limits.maxPrice };
  }
  return getAllowedRangeForRecord(record, kitDef, compKey, config);
}

function isTierAllowed(rule, tier) {
  if (!rule || !rule.tiers) return true;
  return rule.tiers.includes(tier);
}

function getTierNeighbors(tiers, tier) {
  const index = tiers.indexOf(tier);
  return {
    prev: index > 0 ? tiers[index - 1] : null,
    next: index >= 0 && index < tiers.length - 1 ? tiers[index + 1] : null
  };
}

function getSharedTierStepRule(config, kit, compKey) {
  for (const rule of config.sharedTierMonotonic || []) {
    if (rule.component !== compKey) continue;
    if (!Number.isFinite(rule.minStepRatio)) continue;
    if (rule.kits === "ALL") return rule;
    if (Array.isArray(rule.kits) && rule.kits.includes(kit)) return rule;
  }
  return null;
}

function getVerticalMonotonicRule(config, kit, compKey) {
  for (const rule of config.verticalMonotonic || []) {
    if (rule.component !== compKey) continue;
    if (rule.kits === "ALL") return rule;
    if (Array.isArray(rule.kits) && rule.kits.includes(kit)) return rule;
  }
  return null;
}

function applyStepRatioBounds(record, compKey, minAllowed, maxAllowed, indexed, config, tiers) {
  const rule = getSharedTierStepRule(config, record.kit, compKey);
  if (!rule) return { minAllowed, maxAllowed };
  const { prev, next } = getTierNeighbors(tiers, record.tier);
  if (prev) {
    const prevRecord = indexed.get(record.kit)?.get(prev);
    if (prevRecord && prevRecord.comps[compKey] !== undefined) {
      const prevValue = toInteger(prevRecord.comps[compKey]);
      minAllowed = Math.max(minAllowed, prevValue * rule.minStepRatio);
      maxAllowed = Math.min(maxAllowed, prevValue);
    }
  }
  if (next) {
    const nextRecord = indexed.get(record.kit)?.get(next);
    if (nextRecord && nextRecord.comps[compKey] !== undefined) {
      const nextValue = toInteger(nextRecord.comps[compKey]);
      minAllowed = Math.max(minAllowed, nextValue);
      maxAllowed = Math.min(maxAllowed, nextValue / rule.minStepRatio);
    }
  }
  return { minAllowed, maxAllowed };
}

function applyMonotonicBounds(record, compKey, minAllowed, maxAllowed, indexed, config, tiers) {
  const rule = getVerticalMonotonicRule(config, record.kit, compKey);
  if (!rule) return { minAllowed, maxAllowed };
  const { prev, next } = getTierNeighbors(tiers, record.tier);
  if (prev) {
    const prevRecord = indexed.get(record.kit)?.get(prev);
    if (prevRecord && prevRecord.comps[compKey] !== undefined) {
      const prevValue = toInteger(prevRecord.comps[compKey]);
      maxAllowed = Math.min(maxAllowed, prevValue);
    }
  }
  if (next) {
    const nextRecord = indexed.get(record.kit)?.get(next);
    if (nextRecord && nextRecord.comps[compKey] !== undefined) {
      const nextValue = toInteger(nextRecord.comps[compKey]);
      minAllowed = Math.max(minAllowed, nextValue);
    }
  }
  return { minAllowed, maxAllowed };
}

function applyDeltaAbsorptionRules(records, config) {
  const rules = config.deltaAbsorptionRules || [];
  if (!rules.length) return;
  const indexed = indexRecords(records);
  const kitDefs = config.kits || {};
  const tiers = getAllTiers(records).sort((a, b) => getTierOrder(config, a) - getTierOrder(config, b));
  for (const record of records) {
    computeDelta(record);
  }

  const absorbForRecord = (record, kitDef, compKey, direction) => {
    if (!record || record.comps[compKey] === undefined) return;
    if (!hasComponent(kitDef, compKey, record.tier)) return;
    computeDelta(record);
    const delta = toInteger(record.delta);
    if (Math.abs(delta) <= 0.0001) return;
    let { minAllowed, maxAllowed } = getAllowedRangeForRecord(record, kitDef, compKey, config);
    ({ minAllowed, maxAllowed } = applyStepRatioBounds(record, compKey, minAllowed, maxAllowed, indexed, config, tiers));
    ({ minAllowed, maxAllowed } = applyMonotonicBounds(record, compKey, minAllowed, maxAllowed, indexed, config, tiers));
    const minInt = Math.floor(minAllowed);
    const maxInt = Math.ceil(maxAllowed);
    const current = toInteger(record.comps[compKey]);
    let next = current;
    if (direction === "increase") {
      if (delta <= 0) return;
      const lower = Math.max(current, minInt);
      next = clamp(current + delta, lower, maxInt);
    } else if (direction === "decrease") {
      if (delta >= 0) return;
      const upper = Math.min(current, maxInt);
      next = clamp(current + delta, minInt, upper);
    } else {
      next = clamp(current + delta, minInt, maxInt);
    }
    next = toInteger(next);
    next = clamp(next, minInt, maxInt);
    if (next === current) return;
    record.comps[compKey] = next;
    record.locked[compKey] = true;
    computeDelta(record);
    record.delta = toInteger(record.delta);
  };

  const absorbSharedByDriver = (rule, kits, driverKit, compKey, direction) => {
    for (const tier of tiers) {
      if (!isTierAllowed(rule, tier)) continue;
      const driverRecord = indexed.get(driverKit)?.get(tier);
      if (!driverRecord || driverRecord.comps[compKey] === undefined) continue;
      const driverDef = kitDefs[driverKit] || {};
      if (!hasComponent(driverDef, compKey, tier)) continue;
      computeDelta(driverRecord);
      const delta = toInteger(driverRecord.delta);
      if (direction === "increase" && delta <= 0) continue;
      if (direction === "decrease" && delta >= 0) continue;
      let minAllowed = -Infinity;
      let maxAllowed = Infinity;
      let hasAny = false;
      for (const kit of kits) {
        const record = indexed.get(kit)?.get(tier);
        if (!record || record.comps[compKey] === undefined) continue;
        const kitDef = kitDefs[kit] || {};
        if (!hasComponent(kitDef, compKey, tier)) continue;
        let range = getAllowedRangeForRecord(record, kitDef, compKey, config);
        range = applyStepRatioBounds(record, compKey, range.minAllowed, range.maxAllowed, indexed, config, tiers);
        range = applyMonotonicBounds(record, compKey, range.minAllowed, range.maxAllowed, indexed, config, tiers);
        const minInt = Math.floor(range.minAllowed);
        const maxInt = Math.ceil(range.maxAllowed);
        minAllowed = Math.max(minAllowed, minInt);
        maxAllowed = Math.min(maxAllowed, maxInt);
        hasAny = true;
      }
      if (!hasAny) continue;
      if (minAllowed > maxAllowed) {
        maxAllowed = minAllowed;
      }
      const current = toInteger(driverRecord.comps[compKey]);
      let next = current;
      if (direction === "increase") {
        const lower = Math.max(current, minAllowed);
        next = clamp(current + delta, lower, maxAllowed);
      } else if (direction === "decrease") {
        const upper = Math.min(current, maxAllowed);
        next = clamp(current + delta, minAllowed, upper);
      } else {
        next = clamp(current + delta, minAllowed, maxAllowed);
      }
      next = toInteger(next);
      next = clamp(next, minAllowed, maxAllowed);
      if (next === current) continue;
      for (const kit of kits) {
        const record = indexed.get(kit)?.get(tier);
        if (!record || record.comps[compKey] === undefined) continue;
        const kitDef = kitDefs[kit] || {};
        if (!hasComponent(kitDef, compKey, tier)) continue;
        record.comps[compKey] = next;
        record.locked[compKey] = true;
        computeDelta(record);
        record.delta = toInteger(record.delta);
      }
    }
  };

  for (const rule of rules) {
    const compKey = rule.component;
    if (!compKey) continue;
    const direction = rule.direction || "both";
    if (rule.type === "shared") {
      const kits = rule.kits || [];
      const driverKit = rule.driverKit;
      if (!driverKit || !Array.isArray(kits) || !kits.length) continue;
      absorbSharedByDriver(rule, kits, driverKit, compKey, direction);
    } else {
      const kits = rule.kits || [];
      for (const kit of kits) {
        const tiersMap = indexed.get(kit);
        if (!tiersMap) continue;
        const kitDef = kitDefs[kit] || {};
        const ordered = Array.from(tiersMap.keys()).sort((a, b) => getTierOrder(config, a) - getTierOrder(config, b));
        for (const tier of ordered) {
          if (!isTierAllowed(rule, tier)) continue;
          const record = tiersMap.get(tier);
          absorbForRecord(record, kitDef, compKey, direction);
        }
      }
    }
  }
}

function applyForceZeroDelta(records, config) {
  if (!config.forceZeroDelta) return;
  const indexed = indexRecords(records);
  const kitDefs = config.kits || {};
  const allKits = Array.from(indexed.keys());
  const lockGroups = config.lockGroups || [];
  const compOrder = (config.outputComponents || []).map((c) => c.key);
  const tiers = getAllTiers(records).sort((a, b) => getTierOrder(config, a) - getTierOrder(config, b));
  const passes = Number.isFinite(config.forceZeroPasses) ? config.forceZeroPasses : 3;
  const ignorePct = config.forceZeroIgnorePct !== false;
  const kitIndex = new Map();
  (config.kitOrder || []).forEach((kit, idx) => kitIndex.set(kit, idx));
  const orderedRecords = [...records].sort((a, b) => {
    const kitA = kitIndex.has(a.kit) ? kitIndex.get(a.kit) : 999;
    const kitB = kitIndex.has(b.kit) ? kitIndex.get(b.kit) : 999;
    if (kitA !== kitB) return kitA - kitB;
    return getTierOrder(config, a.tier) - getTierOrder(config, b.tier);
  });
  const priorityCache = new Map();

  const findLockGroup = (kit, compKey) => {
    for (const group of lockGroups) {
      if (group.component !== compKey) continue;
      if (group.kits === "ALL") return group;
      if (Array.isArray(group.kits) && group.kits.includes(kit)) return group;
    }
    return null;
  };

  const getDirectionOverride = (kit, compKey, tier) => {
    for (const rule of config.deltaAbsorptionRules || []) {
      if (rule.component !== compKey) continue;
      if (rule.type === "shared") {
        if (rule.driverKit !== kit) continue;
        if (!isTierAllowed(rule, tier)) continue;
        return rule.direction || "both";
      }
      if (rule.kits && Array.isArray(rule.kits) && rule.kits.includes(kit)) {
        if (!isTierAllowed(rule, tier)) continue;
        return rule.direction || "both";
      }
      if (rule.kits === "ALL") {
        if (!isTierAllowed(rule, tier)) continue;
        return rule.direction || "both";
      }
    }
    return "both";
  };

  const isComponentAllowedForTier = (kit, compKey, tier) => {
    let hasTierRule = false;
    let allowed = false;
    for (const rule of config.deltaAbsorptionRules || []) {
      if (rule.component !== compKey) continue;
      if (rule.type === "shared") {
        if (rule.driverKit !== kit) continue;
      } else if (rule.kits === "ALL") {
        // ok
      } else if (Array.isArray(rule.kits) && rule.kits.includes(kit)) {
        // ok
      } else {
        continue;
      }
      if (rule.tiers) {
        hasTierRule = true;
        if (rule.tiers.includes(tier)) allowed = true;
      }
    }
    return hasTierRule ? allowed : true;
  };

  const getPriorityComponents = (kit) => {
    if (priorityCache.has(kit)) return priorityCache.get(kit);
    const priority = [];
    for (const rule of config.deltaAbsorptionRules || []) {
      if (!rule.component) continue;
      if (rule.type === "shared") {
        if (rule.driverKit === kit) priority.push(rule.component);
        continue;
      }
      if (rule.kits === "ALL") {
        priority.push(rule.component);
        continue;
      }
      if (Array.isArray(rule.kits) && rule.kits.includes(kit)) {
        priority.push(rule.component);
      }
    }
    const seen = new Set(priority);
    for (const compKey of compOrder) {
      if (!seen.has(compKey)) priority.push(compKey);
    }
    priorityCache.set(kit, priority);
    return priority;
  };

  const buildTargets = (record, compKey) => {
    const group = findLockGroup(record.kit, compKey);
    if (!group) return [record];
    const kits = group.kits === "ALL" ? allKits : group.kits;
    if (!Array.isArray(kits)) return [record];
    const targets = [];
    if (group.byTier === false) {
      for (const kit of kits) {
        const tiersMap = indexed.get(kit);
        if (!tiersMap) continue;
        for (const target of tiersMap.values()) {
          if (target.comps[compKey] === undefined) continue;
          targets.push(target);
        }
      }
      return targets;
    }
    for (const kit of kits) {
      const target = indexed.get(kit)?.get(record.tier);
      if (!target) continue;
      if (target.comps[compKey] === undefined) continue;
      targets.push(target);
    }
    return targets.length ? targets : [record];
  };

  const applyDeltaToComponent = (record, compKey, direction) => {
    const targets = buildTargets(record, compKey);
    let minAllowed = -Infinity;
    let maxAllowed = Infinity;
    let hasAny = false;
    for (const target of targets) {
      const kitDef = kitDefs[target.kit] || {};
      if (!hasComponent(kitDef, compKey, target.tier)) continue;
      let range = getAbsorbRange(target, kitDef, compKey, config, ignorePct);
      range = applyStepRatioBounds(target, compKey, range.minAllowed, range.maxAllowed, indexed, config, tiers);
      range = applyMonotonicBounds(target, compKey, range.minAllowed, range.maxAllowed, indexed, config, tiers);
      if (Number.isFinite(range.minAllowed)) minAllowed = Math.max(minAllowed, range.minAllowed);
      if (Number.isFinite(range.maxAllowed)) maxAllowed = Math.min(maxAllowed, range.maxAllowed);
      hasAny = true;
    }
    if (!hasAny) return false;
    const minInt = Number.isFinite(minAllowed) ? Math.ceil(minAllowed) : -Infinity;
    const maxInt = Number.isFinite(maxAllowed) ? Math.floor(maxAllowed) : Infinity;
    if (minInt > maxInt) return false;
    computeDelta(record);
    record.delta = toInteger(record.delta);
    const delta = record.delta;
    if (direction === "increase" && delta <= 0) return false;
    if (direction === "decrease" && delta >= 0) return false;
    const current = toInteger(record.comps[compKey]);
    let desired = current + delta;
    if (direction === "increase") desired = current + Math.max(delta, 0);
    if (direction === "decrease") desired = current + Math.min(delta, 0);
    desired = clamp(desired, minInt, maxInt);
    desired = toInteger(desired);
    desired = clamp(desired, minInt, maxInt);
    if (desired === current) return false;
    for (const target of targets) {
      const kitDef = kitDefs[target.kit] || {};
      if (!hasComponent(kitDef, compKey, target.tier)) continue;
      target.comps[compKey] = desired;
      computeDelta(target);
      target.delta = toInteger(target.delta);
    }
    return true;
  };

  for (let pass = 0; pass < passes; pass += 1) {
    let changed = false;
    for (const record of orderedRecords) {
      computeDelta(record);
      record.delta = toInteger(record.delta);
      if (record.delta === 0) continue;
      const priorityComponents = getPriorityComponents(record.kit);
      for (const compKey of priorityComponents) {
        if (record.comps[compKey] === undefined) continue;
        if (!isComponentAllowedForTier(record.kit, compKey, record.tier)) continue;
        const direction = getDirectionOverride(record.kit, compKey, record.tier);
        const applied = applyDeltaToComponent(record, compKey, direction);
        if (applied) changed = true;
        computeDelta(record);
        record.delta = toInteger(record.delta);
        if (record.delta === 0) break;
      }
    }
    if (!changed) break;
  }
}

function enforceSharedTierMonotonic(records, config) {
  const rules = config.sharedTierMonotonic || [];
  if (!rules.length) return;
  const indexed = indexRecords(records);
  const allKits = Array.from(indexed.keys());
  const tiers = getAllTiers(records).sort((a, b) => getTierOrder(config, a) - getTierOrder(config, b));
  for (const rule of rules) {
    const compKey = rule.component;
    if (!compKey) continue;
    const kits = rule.kits === "ALL" ? allKits : rule.kits || [];
    if (!Array.isArray(kits) || !kits.length) continue;
    const tierValues = new Map();
    const tierLimits = new Map();
    for (const tier of tiers) {
      const values = [];
      let minAllowed = -Infinity;
      let maxAllowed = Infinity;
      for (const kit of kits) {
        const record = indexed.get(kit)?.get(tier);
        if (!record) continue;
        if (record.comps[compKey] === undefined) continue;
        values.push(record.comps[compKey]);
        const limits = getMinMaxPrice(config, kit, compKey);
        minAllowed = Math.max(minAllowed, limits.minPrice);
        maxAllowed = Math.min(maxAllowed, limits.maxPrice);
      }
      if (!values.length) continue;
      let targetValue = values[0];
      if (rule.method === "average") {
        targetValue = values.reduce((a, b) => a + b, 0) / values.length;
      }
      if (rule.method === "max") {
        targetValue = Math.max(...values);
      }
      if (rule.method === "min") {
        targetValue = Math.min(...values);
      }
      if (minAllowed > maxAllowed) {
        maxAllowed = minAllowed;
      }
      targetValue = clamp(targetValue, minAllowed, maxAllowed);
      tierValues.set(tier, targetValue);
      tierLimits.set(tier, { minAllowed, maxAllowed });
    }
    let prevValue = null;
    for (const tier of tiers) {
      if (!tierValues.has(tier)) continue;
      let value = tierValues.get(tier);
      const limits = tierLimits.get(tier) || { minAllowed: -Infinity, maxAllowed: Infinity };
      let minAllowed = limits.minAllowed;
      let maxAllowed = limits.maxAllowed;
      if (prevValue !== null) {
        if (Number.isFinite(rule.minStepRatio)) {
          minAllowed = Math.max(minAllowed, prevValue * rule.minStepRatio);
        }
        maxAllowed = Math.min(maxAllowed, prevValue);
        if (value > prevValue) value = prevValue;
      }
      const minInt = Number.isFinite(minAllowed) ? Math.ceil(minAllowed) : -Infinity;
      const maxInt = Number.isFinite(maxAllowed) ? Math.floor(maxAllowed) : Infinity;
      if (minInt <= maxInt) {
        value = clamp(value, minInt, maxInt);
      } else {
        value = clamp(value, limits.minAllowed, limits.maxAllowed);
        if (prevValue !== null && value > prevValue) value = prevValue;
      }
      value = toInteger(value);
      tierValues.set(tier, value);
      prevValue = value;
    }
    for (const tier of tiers) {
      if (!tierValues.has(tier)) continue;
      const value = tierValues.get(tier);
      for (const kit of kits) {
        const record = indexed.get(kit)?.get(tier);
        if (!record) continue;
        if (record.comps[compKey] === undefined) continue;
        const limits = getMinMaxPrice(config, kit, compKey);
        record.comps[compKey] = clamp(value, limits.minPrice, limits.maxPrice);
        record.locked[compKey] = true;
      }
    }
  }
}

function applySpecialRules(records, config) {
  const indexed = indexRecords(records);
  const rules = config.specialRules || {};
  const minAbove = rules.harnessMinAboveByKit || {};
  for (const [kit, rule] of Object.entries(minAbove)) {
    const otherKit = rule.kit;
    const delta = rule.delta || 0;
    const kitTiers = indexed.get(kit);
    const otherTiers = indexed.get(otherKit);
    if (!kitTiers || !otherTiers) continue;
    for (const [tier, record] of kitTiers.entries()) {
      const other = otherTiers.get(tier);
      if (!other) continue;
      const target = other.comps.harness + delta;
      const limits = getMinMaxPrice(config, kit, "harness");
      const value = clamp(target, limits.minPrice, limits.maxPrice);
      record.comps.harness = Math.max(record.comps.harness, value);
    }
  }
}

function enforceVerticalRules(records, config) {
  const indexed = indexRecords(records);
  const ignore = new Set(config.verticalIgnoreComponents || []);
  for (const [kit, tiersMap] of indexed.entries()) {
    const tiers = Array.from(tiersMap.keys()).sort((a, b) => getTierOrder(config, a) - getTierOrder(config, b));
    const compKeys = config.outputComponents.map((c) => c.key);
    for (const compKey of compKeys) {
      if (ignore.has(compKey)) continue;
      const anyLocked = tiers.some((tier) => {
        const record = tiersMap.get(tier);
        return record && record.locked && record.locked[compKey];
      });
      if (anyLocked) continue;
      let iterations = 0;
      while (iterations < 5) {
        iterations += 1;
        for (let i = 1; i < tiers.length; i += 1) {
          const prev = tiersMap.get(tiers[i - 1]);
          const curr = tiersMap.get(tiers[i]);
          if (!prev || !curr) continue;
          if (curr.comps[compKey] > prev.comps[compKey]) {
            curr.comps[compKey] = prev.comps[compKey];
          }
          const limits = getMinMaxPrice(config, kit, compKey);
          curr.comps[compKey] = clamp(curr.comps[compKey], limits.minPrice, limits.maxPrice);
        }
        const first = tiersMap.get(tiers[0]);
        const last = tiersMap.get(tiers[tiers.length - 1]);
        if (!first || !last) break;
        const floor = first.comps[compKey] * 0.6;
        if (last.comps[compKey] < floor) {
          last.comps[compKey] = floor;
          for (let i = tiers.length - 2; i >= 0; i -= 1) {
            const curr = tiersMap.get(tiers[i]);
            const next = tiersMap.get(tiers[i + 1]);
            if (!curr || !next) continue;
            if (curr.comps[compKey] < next.comps[compKey]) {
              curr.comps[compKey] = next.comps[compKey];
            }
          }
        } else {
          break;
        }
      }
    }
  }
}

function computeDelta(record) {
  const sum = Object.values(record.comps).reduce((a, b) => a + b, 0);
  record.delta = record.total - sum;
  return record.delta;
}

function applyElasticAdjustments(records, config) {
  const kitDefs = config.kits || {};
  const indexed = indexRecords(records);
  const tiers = getAllTiers(records).sort((a, b) => getTierOrder(config, a) - getTierOrder(config, b));
  for (const record of records) {
    computeDelta(record);
    const kitDef = kitDefs[record.kit] || {};
    const elastic = kitDef.elastic || [];
    if (!elastic.length) continue;
    for (const compKey of elastic) {
      if (Math.abs(record.delta) <= 0.0001) break;
      if (record.locked[compKey]) continue;
      const pct = (buildKitPcts(kitDef, config) || {})[compKey] || 0;
      const range = getPctRange(config, kitDef, compKey, pct) || { minPct: 0, maxPct: 1 };
      const limits = getMinMaxPrice(config, record.kit, compKey);
      let minAllowed = clamp(record.total * range.minPct, limits.minPrice, limits.maxPrice);
      let maxAllowed = clamp(record.total * range.maxPct, limits.minPrice, limits.maxPrice);
      ({ minAllowed, maxAllowed } = applyMonotonicBounds(record, compKey, minAllowed, maxAllowed, indexed, config, tiers));
      if (minAllowed > maxAllowed) continue;
      let current = record.comps[compKey];
      if (record.delta > 0) {
        const add = Math.min(record.delta, maxAllowed - current);
        if (add > 0) {
          current += add;
          record.delta -= add;
          record.comps[compKey] = current;
        }
      } else if (record.delta < 0) {
        const reduce = Math.min(-record.delta, current - minAllowed);
        if (reduce > 0) {
          current -= reduce;
          record.delta += reduce;
          record.comps[compKey] = current;
        }
      }
    }
    computeDelta(record);
  }
}

function balanceAcrossAdjustables(records, config) {
  const kitDefs = config.kits || {};
  const indexed = indexRecords(records);
  const tiers = getAllTiers(records).sort((a, b) => getTierOrder(config, a) - getTierOrder(config, b));
  for (const record of records) {
    if (Math.abs(record.delta) <= 0.0001) continue;
    const kitDef = kitDefs[record.kit] || {};
    const compKeys = Object.keys(record.comps);
    const adjustables = [];
    for (const compKey of compKeys) {
      if (record.locked[compKey]) continue;
      const pct = (buildKitPcts(kitDef, config) || {})[compKey] || 0;
      if (!pct) continue;
      const range = getPctRange(config, kitDef, compKey, pct) || { minPct: 0, maxPct: 1 };
      const limits = getMinMaxPrice(config, record.kit, compKey);
      let minAllowed = clamp(record.total * range.minPct, limits.minPrice, limits.maxPrice);
      let maxAllowed = clamp(record.total * range.maxPct, limits.minPrice, limits.maxPrice);
      ({ minAllowed, maxAllowed } = applyMonotonicBounds(record, compKey, minAllowed, maxAllowed, indexed, config, tiers));
      if (minAllowed > maxAllowed) continue;
      adjustables.push({ compKey, minAllowed, maxAllowed });
    }
    if (!adjustables.length) continue;
    let remaining = record.delta;
    for (const adj of adjustables) {
      if (Math.abs(remaining) <= 0.0001) break;
      const current = record.comps[adj.compKey];
      if (remaining > 0) {
        const add = Math.min(remaining, adj.maxAllowed - current);
        if (add > 0) {
          record.comps[adj.compKey] = current + add;
          remaining -= add;
        }
      } else {
        const reduce = Math.min(-remaining, current - adj.minAllowed);
        if (reduce > 0) {
          record.comps[adj.compKey] = current - reduce;
          remaining += reduce;
        }
      }
    }
    computeDelta(record);
  }
}

function finalizeRecords(records, config) {
  const digits = (config.rounding || {}).digits || 0;
  for (const record of records) {
    for (const key of Object.keys(record.comps)) {
      record.comps[key] = toInteger(roundValue(record.comps[key], digits));
    }
    record.total = toInteger(roundValue(record.total, digits));
    computeDelta(record);
    record.delta = toInteger(record.delta);
  }
}

function computePricing(rows, config) {
  const records = buildRecords(rows, config);
  applyLockGroups(records, config);
  applySoftwareGroups(records, config);
  applyRelativeConstraints(records, config);
  applyTierRelativeConstraints(records, config);
  enforceSharedTierMonotonic(records, config);
  applySpecialRules(records, config);
  enforceVerticalRules(records, config);
  applyElasticAdjustments(records, config);
  balanceAcrossAdjustables(records, config);
  finalizeRecords(records, config);
  applyDeltaAbsorptionRules(records, config);
  applyForceZeroDelta(records, config);
  return records;
}

function buildOutput(records, config) {
      const headers = ["\u5957\u4ef6\u578b\u53f7", "\u4ef7\u683c\u533a\u95f4", "\u603b\u4ef7"];
  for (const comp of config.outputComponents) headers.push(comp.label);
  headers.push("差额");
  const kitIndex = new Map();
  (config.kitOrder || []).forEach((kit, idx) => kitIndex.set(kit, idx));
  const sorted = [...records].sort((a, b) => {
    const kitA = kitIndex.has(a.kit) ? kitIndex.get(a.kit) : 999;
    const kitB = kitIndex.has(b.kit) ? kitIndex.get(b.kit) : 999;
    if (kitA !== kitB) return kitA - kitB;
    return getTierOrder(config, a.tier) - getTierOrder(config, b.tier);
  });
  const rows = [headers];
  let lastKit = null;
  for (const record of sorted) {
    if (lastKit && record.kit !== lastKit) {
      rows.push(new Array(headers.length).fill(""));
    }
    const row = [record.kit, record.tier, record.total];
    for (const comp of config.outputComponents) {
      row.push(record.comps[comp.key] ?? 0);
    }
    row.push(toInteger(record.delta));
    rows.push(row);
    lastKit = record.kit;
  }
  return { rows, sorted };
}

function renderTable(rows) {
  if (!rows.length) {
    dom.outputTable.innerHTML = "";
    return;
  }
  const [header, ...body] = rows;
  const thead = document.createElement("thead");
  const trHead = document.createElement("tr");
  header.forEach((cell) => {
    const th = document.createElement("th");
    th.textContent = cell;
    trHead.appendChild(th);
  });
  thead.appendChild(trHead);
  const tbody = document.createElement("tbody");
  body.forEach((row) => {
    const tr = document.createElement("tr");
    row.forEach((cell) => {
      const td = document.createElement("td");
      td.textContent = cell;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  dom.outputTable.innerHTML = "";
  dom.outputTable.appendChild(thead);
  dom.outputTable.appendChild(tbody);
}

function buildWarnings(records, config) {
  const warnings = [];
  for (const record of records) {
    const pct = record.total ? Math.abs(record.delta) / record.total : 0;
    if (pct > (config.tolerancePercent || 0.02)) {
      warnings.push(`${record.kit} ${record.tier} 差额超出比例 ${toInteger(pct * 100)}%`);
    }
    if (Math.abs(record.delta) > (config.toleranceAbsolute || 50)) {
      warnings.push(`${record.kit} ${record.tier} 差额超出绝对值 ${record.delta}`);
    }
  }
  return warnings;
}

function downloadBlob(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

dom.loadSample.addEventListener("click", () => {
  dom.textInput.value = SAMPLE_TEXT;
  setStatus(dom.inputStatus, "已载入示例文本。");
});

dom.resetConfig.addEventListener("click", resetConfig);

dom.computeBtn.addEventListener("click", async () => {
  const rawConfig = getConfig();
  if (!rawConfig) return;
  const customResult = applyCustomRanges(rawConfig, dom.rangeInput.value);
  const config = customResult.config;
  const inputRows = await readInputRows(config);
  if (!inputRows || !inputRows.length) {
    setStatus(dom.computeStatus, "请先输入价格数据。", true);
    return;
  }
  const records = computePricing(inputRows, config);
  const { rows: outputRows, sorted } = buildOutput(records, config);
  renderTable(outputRows);
  const warnings = buildWarnings(sorted, config);
  const customNote =
    customResult.applied || customResult.skipped
      ? `已应用 ${customResult.applied} 条自定义范围，忽略 ${customResult.skipped} 条。`
      : "";
  if (warnings.length) {
    setStatus(dom.computeStatus, `计算完成，存在 ${warnings.length} 条告警。`, true);
  } else {
    setStatus(dom.computeStatus, "计算完成，未发现超限差额。");
  }
  if (customNote) {
    dom.computeStatus.textContent = `${dom.computeStatus.textContent} ${customNote}`;
  }
  state.lastResult = sorted;
  state.lastAoa = outputRows;
  dom.downloadTxt.disabled = false;
  dom.downloadExcel.disabled = false;
});

dom.downloadTxt.addEventListener("click", () => {
  if (!state.lastAoa) return;
  const content = state.lastAoa.map((row) => row.join("\t")).join("\n");
  downloadBlob("pricing-output.txt", content, "text/plain");
});

dom.downloadExcel.addEventListener("click", () => {
  if (!state.lastAoa) return;
  const sheet = XLSX.utils.aoa_to_sheet(state.lastAoa);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "拆分结果");
  XLSX.writeFile(workbook, "pricing-output.xlsx");
});

resetConfig();
