const sampleCsv = `Region,Product,Sales,Profit,Units,Channel
North,Laptop,12800,2400,32,Online
South,Tablet,7600,1320,41,Retail
East,Monitor,9800,1880,26,Partner
West,Keyboard,4300,760,95,Online
North,Mouse,3900,680,120,Retail
South,Desktop,14500,3100,18,Partner
East,Headset,5600,940,52,Online
West,Laptop,11800,2210,29,Retail
North,Monitor,10400,2050,24,Partner
South,Keyboard,4800,820,100,Online
East,Mouse,4200,710,112,Retail
West,Tablet,8100,1480,45,Partner`;

const state = {
  headers: [],
  rows: [],
  filteredRows: [],
  barChart: null,
  pieChart: null
};

const elements = {
  csvFile: document.getElementById("csvFile"),
  loadSampleBtn: document.getElementById("loadSampleBtn"),
  exportBtn: document.getElementById("exportBtn"),
  fileStatus: document.getElementById("fileStatus"),
  searchInput: document.getElementById("searchInput"),
  filterColumn: document.getElementById("filterColumn"),
  filterValue: document.getElementById("filterValue"),
  sortColumn: document.getElementById("sortColumn"),
  sortDirection: document.getElementById("sortDirection"),
  numericColumn: document.getElementById("numericColumn"),
  labelColumnBar: document.getElementById("labelColumnBar"),
  labelColumnPie: document.getElementById("labelColumnPie"),
  tableHead: document.getElementById("tableHead"),
  tableBody: document.getElementById("tableBody"),
  rowCount: document.getElementById("rowCount"),
  visibleCount: document.getElementById("visibleCount"),
  totalValue: document.getElementById("totalValue"),
  averageValue: document.getElementById("averageValue"),
  maxValue: document.getElementById("maxValue"),
  minValue: document.getElementById("minValue")
};

elements.csvFile.addEventListener("change", handleFileUpload);
elements.loadSampleBtn.addEventListener("click", () => loadCsv(sampleCsv, "Sample dataset loaded"));
elements.exportBtn.addEventListener("click", exportFilteredData);

[
  elements.searchInput,
  elements.filterColumn,
  elements.filterValue,
  elements.sortColumn,
  elements.sortDirection,
  elements.numericColumn,
  elements.labelColumnBar,
  elements.labelColumnPie
].forEach((control) => control.addEventListener("input", applyControls));

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (loadEvent) => {
    loadCsv(loadEvent.target.result, file.name);
  };
  reader.readAsText(file);
}

function loadCsv(csvText, label) {
  const parsed = parseCsv(csvText);

  if (!parsed.headers.length || !parsed.rows.length) {
    alert("The CSV file does not contain usable data.");
    return;
  }

  state.headers = parsed.headers;
  state.rows = parsed.rows;
  state.filteredRows = [...parsed.rows];
  elements.fileStatus.textContent = label;

  populateSelects();
  applyControls();
}

function parseCsv(csvText) {
  const rows = [];
  let current = "";
  let row = [];
  let insideQuotes = false;

  for (let index = 0; index < csvText.length; index += 1) {
    const char = csvText[index];
    const nextChar = csvText[index + 1];

    if (char === '"' && insideQuotes && nextChar === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(current.trim());
      current = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && nextChar === "\n") index += 1;
      row.push(current.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      current = "";
    } else {
      current += char;
    }
  }

  row.push(current.trim());
  if (row.some((cell) => cell !== "")) rows.push(row);

  const headers = rows.shift() || [];
  const normalizedRows = rows.map((cells) => {
    return headers.reduce((record, header, index) => {
      record[header] = cells[index] || "";
      return record;
    }, {});
  });

  return { headers, rows: normalizedRows };
}

function populateSelects() {
  const numericHeaders = state.headers.filter((header) => {
    return state.rows.some((row) => isNumeric(row[header]));
  });
  const defaultNumeric = numericHeaders[0] || "";
  const defaultLabel = state.headers.find((header) => header !== defaultNumeric) || state.headers[0] || "";

  fillSelect(elements.filterColumn, state.headers, "Choose column");
  fillSelect(elements.sortColumn, state.headers, "Choose column");
  fillSelect(elements.numericColumn, numericHeaders, "Numeric column");
  fillSelect(elements.labelColumnBar, state.headers, "Label column");
  fillSelect(elements.labelColumnPie, state.headers, "Label column");

  elements.numericColumn.value = defaultNumeric;
  elements.labelColumnBar.value = defaultLabel;
  elements.labelColumnPie.value = defaultLabel;
}

function fillSelect(select, values, placeholder) {
  select.innerHTML = `<option value="">${placeholder}</option>`;
  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  });
}

function applyControls() {
  const searchTerm = elements.searchInput.value.trim().toLowerCase();
  const filterColumn = elements.filterColumn.value;
  const filterValue = elements.filterValue.value.trim().toLowerCase();
  const sortColumn = elements.sortColumn.value;
  const sortDirection = elements.sortDirection.value;

  let rows = state.rows.filter((row) => {
    const matchesSearch = !searchTerm || state.headers.some((header) => {
      return String(row[header]).toLowerCase().includes(searchTerm);
    });

    const matchesFilter = !filterColumn || !filterValue || String(row[filterColumn]).toLowerCase().includes(filterValue);

    return matchesSearch && matchesFilter;
  });

  if (sortColumn) {
    rows = [...rows].sort((a, b) => compareValues(a[sortColumn], b[sortColumn], sortDirection));
  }

  state.filteredRows = rows;
  renderTable(rows);
  updateStats(rows);
  renderCharts(rows);
}

function compareValues(first, second, direction) {
  const firstNumeric = parseNumber(first);
  const secondNumeric = parseNumber(second);
  const bothNumeric = !Number.isNaN(firstNumeric) && !Number.isNaN(secondNumeric);
  const comparison = bothNumeric
    ? firstNumeric - secondNumeric
    : String(first).localeCompare(String(second), undefined, { sensitivity: "base" });

  return direction === "desc" ? comparison * -1 : comparison;
}

function renderTable(rows) {
  elements.tableHead.innerHTML = "";
  elements.tableBody.innerHTML = "";

  if (!state.headers.length) {
    elements.tableBody.innerHTML = `<tr><td class="empty-state">Upload a CSV file or load the sample dataset to begin.</td></tr>`;
    elements.visibleCount.textContent = "0 visible rows";
    return;
  }

  const headerRow = document.createElement("tr");
  state.headers.forEach((header) => {
    const th = document.createElement("th");
    th.textContent = header;
    headerRow.appendChild(th);
  });
  elements.tableHead.appendChild(headerRow);

  if (!rows.length) {
    const emptyRow = document.createElement("tr");
    const emptyCell = document.createElement("td");
    emptyCell.className = "empty-state";
    emptyCell.colSpan = state.headers.length;
    emptyCell.textContent = "No rows match the current filters.";
    emptyRow.appendChild(emptyCell);
    elements.tableBody.appendChild(emptyRow);
  } else {
    rows.forEach((row) => {
      const tr = document.createElement("tr");
      state.headers.forEach((header) => {
        const td = document.createElement("td");
        td.textContent = row[header];
        tr.appendChild(td);
      });
      elements.tableBody.appendChild(tr);
    });
  }

  elements.visibleCount.textContent = `${rows.length} visible row${rows.length === 1 ? "" : "s"}`;
}

function updateStats(rows) {
  const numericColumn = elements.numericColumn.value;
  const values = rows.map((row) => parseNumber(row[numericColumn])).filter((value) => !Number.isNaN(value));
  const total = values.reduce((sum, value) => sum + value, 0);
  const average = values.length ? total / values.length : 0;
  const max = values.length ? Math.max(...values) : 0;
  const min = values.length ? Math.min(...values) : 0;

  elements.rowCount.textContent = rows.length;
  elements.totalValue.textContent = formatNumber(total);
  elements.averageValue.textContent = formatNumber(average);
  elements.maxValue.textContent = formatNumber(max);
  elements.minValue.textContent = formatNumber(min);
}

function renderCharts(rows) {
  const numericColumn = elements.numericColumn.value;
  const barLabelColumn = elements.labelColumnBar.value || state.headers[0];
  const pieLabelColumn = elements.labelColumnPie.value || state.headers[0];

  const barData = aggregateRows(rows, barLabelColumn, numericColumn).slice(0, 10);
  const pieData = aggregateRows(rows, pieLabelColumn, numericColumn).slice(0, 8);

  state.barChart = drawChart(state.barChart, "barChart", "bar", barData, numericColumn, [
    "#2563eb",
    "#10b981",
    "#f59e0b",
    "#ef4444",
    "#8b5cf6",
    "#06b6d4",
    "#84cc16",
    "#f97316",
    "#14b8a6",
    "#64748b"
  ]);

  state.pieChart = drawChart(state.pieChart, "pieChart", "pie", pieData, numericColumn, [
    "#2563eb",
    "#10b981",
    "#f59e0b",
    "#ef4444",
    "#8b5cf6",
    "#06b6d4",
    "#84cc16",
    "#f97316"
  ]);
}

function aggregateRows(rows, labelColumn, numericColumn) {
  const totals = new Map();

  rows.forEach((row) => {
    const label = row[labelColumn] || "Unknown";
    const value = parseNumber(row[numericColumn]);
    if (!Number.isNaN(value)) {
      totals.set(label, (totals.get(label) || 0) + value);
    }
  });

  return Array.from(totals, ([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

function drawChart(existingChart, canvasId, type, data, numericColumn, colors) {
  if (existingChart) existingChart.destroy();

  const canvas = document.getElementById(canvasId);
  const context = canvas.getContext("2d");

  return new Chart(context, {
    type,
    data: {
      labels: data.map((item) => item.label),
      datasets: [{
        label: numericColumn || "Value",
        data: data.map((item) => item.value),
        backgroundColor: colors,
        borderColor: "#ffffff",
        borderWidth: type === "pie" ? 2 : 0,
        borderRadius: type === "bar" ? 8 : 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: type === "pie",
          position: "bottom"
        }
      },
      scales: type === "bar" ? {
        y: {
          beginAtZero: true,
          grid: { color: "#e5edf7" }
        },
        x: {
          grid: { display: false }
        }
      } : {}
    }
  });
}

function exportFilteredData() {
  if (!state.headers.length) {
    alert("Load a CSV file before exporting.");
    return;
  }

  const csv = [
    state.headers.map(escapeCsvValue).join(","),
    ...state.filteredRows.map((row) => state.headers.map((header) => escapeCsvValue(row[header])).join(","))
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "filtered-data.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function escapeCsvValue(value) {
  const stringValue = String(value ?? "");
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replaceAll('"', '""')}"`;
  }
  return stringValue;
}

function parseNumber(value) {
  const cleaned = String(value ?? "").replace(/[$,%\s]/g, "");
  return Number(cleaned);
}

function isNumeric(value) {
  return value !== "" && !Number.isNaN(parseNumber(value));
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2
  }).format(value);
}

loadCsv(sampleCsv, "Sample dataset loaded");
