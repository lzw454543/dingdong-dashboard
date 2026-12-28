(function () {
  "use strict";

  const DATA = window.DASHBOARD_DATA;
  if (!DATA) {
    document.body.innerHTML = '<main class="wrap"><section class="card"><h2>数据文件未加载</h2><p>请确认 assets/data.js 与 index.html 一起发布。</p></section></main>';
    return;
  }

  const $ = (id) => document.getElementById(id);
  const productName = new Map(DATA.products.map((p) => [String(p.id), p.name]));
  const fmtInt = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 }).format;
  const fmt1 = new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format;
  const unitText = DATA.meta.units && DATA.meta.units.length ? "单位：" + DATA.meta.units.join(" / ") : "销量单位以原表为准";
  const CHART_PALETTE = ["#2457d6", "#0f766e", "#d97706", "#dc2626", "#7c3aed", "#0891b2", "#be185d", "#65a30d", "#ea580c", "#475569"];
  const colorAt = (i) => CHART_PALETTE[i % CHART_PALETTE.length];
  const isFiniteNumber = (v) => typeof v === "number" && Number.isFinite(v);
  const fmtDays = (v) => isFiniteNumber(v) ? fmt1(v) : "—";

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function shortDate(iso) {
    const parts = String(iso).split("-");
    return parts.length === 3 ? `${Number(parts[1])}/${Number(parts[2])}` : iso;
  }

  function fullDate(iso) {
    const parts = String(iso).split("-");
    return parts.length === 3 ? `${parts[0]}/${parts[1]}/${parts[2]}` : iso;
  }

  function weekday(iso) {
    return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][new Date(iso + "T00:00:00").getDay()];
  }

  function addDaysISO(iso, delta) {
    const dt = new Date(iso + "T00:00:00");
    dt.setDate(dt.getDate() + delta);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function mountMultiSelect(host, config) {
    const options = config.options;
    const selected = config.selected;
    const allValues = options.map((o) => o.value);
    const optionLabel = config.optionLabel || ((o) => o.label);

    host.classList.add("ms");
    host.innerHTML = `
      <button type="button" class="ms-button" aria-haspopup="listbox" aria-expanded="false"></button>
      <div class="ms-panel" role="listbox" aria-multiselectable="true">
        <label class="ms-option ms-select-all">
          <input type="checkbox" data-role="all" />
          <span><b>全选</b></span>
        </label>
        ${config.quickLast7 ? `
          <div class="ms-tools">
            <button type="button" data-action="last7">最近 7 天</button>
          </div>` : ""}
        <div class="ms-options">
          ${options.map((o) => `
            <label class="ms-option">
              <input type="checkbox" value="${esc(o.value)}" ${selected.has(o.value) ? "checked" : ""} />
              <span>${esc(optionLabel(o))}</span>
            </label>`).join("")}
        </div>
      </div>`;

    const button = host.querySelector(".ms-button");
    const panel = host.querySelector(".ms-panel");
    const allCheckbox = panel.querySelector('[data-role="all"]');
    const optionBoxes = Array.from(panel.querySelectorAll(".ms-options input[type=checkbox]"));

    function syncButton() {
      const count = selected.size;
      const title = allValues.map((v) => optionLabel(options.find((o) => o.value === v))).join("、");
      let text;
      if (count === allValues.length) text = `${config.label}：全部`;
      else if (count === 0) {
        text = `${config.label}：未选择`;
        button.title = "未选择任何项目";
        return;
      } else if (count === 1) {
        const value = Array.from(selected)[0];
        const option = options.find((o) => o.value === value);
        text = `${config.label}：${option ? optionLabel(option) : value}`;
      } else text = `${config.label}：已选 ${count}/${allValues.length} 项`;
      button.textContent = text;
      button.title = title;
    }

    function syncAllCheckbox() {
      allCheckbox.checked = selected.size === allValues.length && allValues.length > 0;
      allCheckbox.indeterminate = selected.size > 0 && selected.size < allValues.length;
    }

    function syncOptionChecks() {
      optionBoxes.forEach((box) => { box.checked = selected.has(box.value); });
      syncAllCheckbox();
      syncButton();
    }

    button.addEventListener("click", (event) => {
      event.stopPropagation();
      document.querySelectorAll(".ms.open").forEach((other) => {
        if (other !== host) other.classList.remove("open");
      });
      const open = host.classList.toggle("open");
      button.setAttribute("aria-expanded", open ? "true" : "false");
    });

    panel.addEventListener("click", (event) => event.stopPropagation());

    allCheckbox.addEventListener("change", () => {
      if (allCheckbox.checked) allValues.forEach((v) => selected.add(v));
      else selected.clear();
      syncOptionChecks();
      config.onChange();
    });

    panel.addEventListener("change", (event) => {
      const box = event.target;
      if (!(box instanceof HTMLInputElement) || box.type !== "checkbox" || box.dataset.role === "all") return;
      if (box.checked) selected.add(box.value);
      else selected.delete(box.value);
      syncAllCheckbox();
      syncButton();
      config.onChange();
    });

    panel.querySelectorAll("[data-action]").forEach((actionButton) => {
      actionButton.addEventListener("click", () => {
        if (actionButton.dataset.action === "last7") {
          selected.clear();
          allValues.slice(-7).forEach((v) => selected.add(v));
          syncOptionChecks();
          config.onChange();
        }
      });
    });

    document.addEventListener("click", (event) => {
      if (!host.contains(event.target)) host.classList.remove("open");
    });

    syncButton();
    syncAllCheckbox();
  }

  const productOptions = DATA.products.map((p) => ({ value: String(p.id), label: p.name }));
  const warehouseOptions = DATA.warehouses.map((w) => ({ value: w, label: w }));
  const salesDateOptions = DATA.salesDates.map((d) => ({ value: d, label: `${shortDate(d)} ${weekday(d)}` }));
  const inventoryDateOptions = DATA.inventoryDates.map((d) => ({ value: d, label: `${shortDate(d)} 快照` }));

  const salesDateState = new Set(salesDateOptions.map((o) => o.value));
  const allProductValues = new Set(productOptions.map((o) => o.value));
  const allWarehouseValues = new Set(warehouseOptions.map((o) => o.value));

  // KPI/月度图使用共同日期下的整体口径；A/B 两张图的商品、仓库筛选互相独立。
  const salesOverviewState = {
    products: new Set(allProductValues),
    warehouses: new Set(allWarehouseValues),
    dates: salesDateState,
  };
  const productSalesState = {
    products: new Set(allProductValues),
    warehouses: new Set(allWarehouseValues),
    dates: salesDateState,
  };
  const warehouseSalesState = {
    products: new Set(allProductValues),
    warehouses: new Set(allWarehouseValues),
    dates: salesDateState,
  };
  const inventoryState = {
    products: new Set(productOptions.map((o) => o.value)),
    warehouses: new Set(warehouseOptions.map((o) => o.value)),
    dates: new Set(inventoryDateOptions.map((o) => o.value)),
  };
  const turnoverState = {
    products: new Set(productOptions.map((o) => o.value)),
    warehouses: new Set(warehouseOptions.map((o) => o.value)),
    dates: new Set(inventoryDateOptions.map((o) => o.value)),
  };

  let monthMode = "sum";
  let salesProductView = "byProduct";
  let salesWarehouseView = "byWarehouse";
  let turnoverMetric = "total";
  let turnoverView = "aggregate";
  const hiddenProductSeries = new Set();
  const hiddenWarehouseSeries = new Set();
  const hiddenInventorySeries = new Set();
  const hiddenTurnoverSeries = new Set();

  function aggregateSales(state = salesOverviewState) {
    const totals = new Map(DATA.salesDates.map((d) => [d, 0]));
    DATA.sales.forEach((r) => {
      if (
        state.products.has(String(r.productId)) &&
        state.warehouses.has(r.warehouse) &&
        state.dates.has(r.date)
      ) totals.set(r.date, (totals.get(r.date) || 0) + Number(r.qty || 0));
    });
    return DATA.salesDates.filter((d) => state.dates.has(d)).sort()
      .map((date) => ({ date, value: totals.get(date) || 0 }));
  }

  function aggregateMonthly(daily, state = salesOverviewState) {
    const groups = new Map();
    const dayCounts = new Map();
    state.dates.forEach((date) => {
      const ym = date.slice(0, 7);
      dayCounts.set(ym, (dayCounts.get(ym) || 0) + 1);
    });
    daily.forEach((row) => {
      const ym = row.date.slice(0, 7);
      groups.set(ym, (groups.get(ym) || 0) + row.value);
    });
    return Array.from(groups.keys()).sort().map((ym) => {
      const sum = groups.get(ym) || 0;
      const days = dayCounts.get(ym) || 0;
      return { ym, sum, days, avg: days ? sum / days : 0 };
    });
  }

  function aggregateInventory() {
    return DATA.inventoryDates.filter((d) => inventoryState.dates.has(d)).sort().map((date) => {
      const rows = DATA.inventory.filter((r) =>
        r.date === date &&
        inventoryState.products.has(String(r.productId)) &&
        inventoryState.warehouses.has(r.warehouse)
      );
      const total = rows.reduce((a, r) => a + Number(r.total || 0), 0);
      const warehouseStock = rows.reduce((a, r) => a + Number(r.warehouseStock || 0), 0);
      const storeStock = rows.reduce((a, r) => a + Number(r.storeStock || 0), 0);
      const inTransit = rows.reduce((a, r) => a + Number(r.inTransit || 0), 0);
      return { date, total, warehouseStock, storeStock, inTransit, totalWithTransit: total + inTransit };
    });
  }

  function kpiCard(extraClass, label, value, sub) {
    return `
      <div class="kpi ${extraClass || ""}">
        <div class="kpi-label">${esc(label)}</div>
        <div class="kpi-value">${esc(value)}</div>
        <div class="kpi-sub" title="${esc(sub || "")}">${esc(sub || "")}</div>
      </div>`;
  }

  const INVENTORY_SERIES = [
    { key: "total", name: "总仓和门店库存总量", color: "#2457d6", cardClass: "accent" },
    { key: "warehouseStock", name: "总仓库存", color: "#0f766e", cardClass: "teal" },
    { key: "storeStock", name: "门店总库存", color: "#d97706", cardClass: "amber" },
    { key: "inTransit", name: "在途库存", color: "#dc2626", cardClass: "red" },
    { key: "totalWithTransit", name: "总量+在途库存", color: "#7c3aed", cardClass: "purple" },
  ];

  const TURNOVER_METRICS = [
    { key: "store", name: "A 门店库存周转天数", short: "A 门店", color: "#d97706" },
    { key: "total", name: "B 总库存周转天数", short: "B 总库存", color: "#2457d6" },
    { key: "totalWithTransit", name: "C 总库存含在途周转天数", short: "C 含在途", color: "#7c3aed" },
  ];

  function renderLegend(hostId, items, hiddenSet, onChange) {
    const host = $(hostId);
    if (!host) return;
    host.innerHTML = items.map((item) => {
      const off = hiddenSet.has(item.key);
      return `
        <button type="button" class="legend-item ${off ? "off" : ""}" data-key="${esc(item.key)}" aria-pressed="${!off}">
          <span class="legend-dot" style="background:${item.color}"></span>${esc(item.label || item.name)}
        </button>`;
    }).join("");
    host.querySelectorAll(".legend-item").forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.dataset.key;
        if (hiddenSet.has(key)) hiddenSet.delete(key);
        else hiddenSet.add(key);
        onChange();
      });
    });
  }
  function niceTicks(min, max, targetCount) {
    if (!(max > min)) return [0];
    const rough = (max - min) / targetCount;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
    const normalized = rough / magnitude;
    const step = (normalized < 1.5 ? 1 : normalized < 3 ? 2 : normalized < 7 ? 5 : 10) * magnitude;
    const start = Math.floor(min / step) * step;
    const end = Math.ceil(max / step) * step;
    const ticks = [];
    for (let value = start; value <= end + step / 2; value += step) {
      ticks.push(Math.round(value * 1000) / 1000);
    }
    return ticks;
  }

  function renderLineChart(host, config) {
    const labels = config.labels || [];
    const series = (config.series || []).filter((s) => s && Array.isArray(s.values));
    host.innerHTML = "";

    const numericValues = series.flatMap((s) => s.values).filter(isFiniteNumber);
    const hasValue = labels.length && series.length && numericValues.length > 0;
    if (!hasValue) {
      host.innerHTML = '<div class="empty">当前筛选条件下暂无数据，请至少选择一个商品、仓库和时间。</div>';
      return;
    }

    const width = Math.max(300, Math.floor(host.clientWidth || host.parentElement.clientWidth || 920));
    const height = config.height || 360;
    const margin = { top: 26, right: 24, bottom: config.rotateX === false ? 58 : 78, left: 76 };
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;

    const rawMax = Math.max(...numericValues);
    const ticks = niceTicks(0, rawMax * 1.08, 5);
    const yMax = ticks[ticks.length - 1] || 1;

    const x = (i) => margin.left + (labels.length === 1 ? plotW / 2 : (i * plotW) / (labels.length - 1));
    const y = (value) => margin.top + plotH - ((Number(value) || 0) / yMax) * plotH;
    const yFormatter = config.yFormatter || fmtInt;
    const tooltipValue = config.tooltipValue || fmtInt;
    const xFormatter = config.xFormatter || ((v) => v);
    const tooltipTitle = config.tooltipTitle || ((v) => v);
    const rotateX = config.rotateX !== false;
    const maxLabelCount = Math.max(3, Math.floor(plotW / (rotateX ? 58 : 92)));
    const labelInterval = Math.max(1, Math.ceil(labels.length / maxLabelCount));

    let svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(config.ariaLabel || "折线图")}">
        <rect x="0" y="0" width="${width}" height="${height}" fill="transparent"></rect>`;

    ticks.forEach((tick) => {
      const yy = y(tick);
      svg += `
        <line x1="${margin.left}" y1="${yy.toFixed(1)}" x2="${margin.left + plotW}" y2="${yy.toFixed(1)}" stroke="#e7edf5" stroke-width="1"></line>
        <text x="${margin.left - 12}" y="${(yy + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#667085" font-variant-numeric="tabular-nums">${esc(yFormatter(tick))}</text>`;
    });

    svg += `<line x1="${margin.left}" y1="${margin.top + plotH}" x2="${margin.left + plotW}" y2="${margin.top + plotH}" stroke="#cbd5e1" stroke-width="1.2"></line>`;

    labels.forEach((label, i) => {
      if (i % labelInterval !== 0 && i !== labels.length - 1) return;
      const xx = x(i);
      const yy = margin.top + plotH + 18;
      if (rotateX) {
        svg += `<text x="${xx.toFixed(1)}" y="${yy}" text-anchor="end" font-size="12" fill="#667085" transform="rotate(-38 ${xx.toFixed(1)} ${yy})">${esc(xFormatter(label, i))}</text>`;
      } else {
        svg += `<text x="${xx.toFixed(1)}" y="${yy + 4}" text-anchor="middle" font-size="12" fill="#667085">${esc(xFormatter(label, i))}</text>`;
      }
    });

    series.forEach((s) => {
      let pathD = "";
      let started = false;
      s.values.forEach((v, i) => {
        if (!isFiniteNumber(v)) {
          started = false;
          return;
        }
        const xx = x(i).toFixed(1);
        const yy = y(v).toFixed(1);
        pathD += `${started ? " L" : "M"}${xx},${yy}`;
        started = true;
      });
      svg += `<path d="${esc(pathD)}" fill="none" stroke="${s.color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path>`;
      s.values.forEach((v, i) => {
        if (!isFiniteNumber(v)) return;
        svg += `<circle class="dot" data-i="${i}" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4.5" fill="#ffffff" stroke="${s.color}" stroke-width="2.5"></circle>`;
      });
    });

    const step = labels.length > 1 ? plotW / (labels.length - 1) : plotW;
    svg += `<line class="guide" x1="0" y1="${margin.top}" x2="0" y2="${margin.top + plotH}" stroke="#98a2b3" stroke-width="1" stroke-dasharray="4 4" style="display:none;pointer-events:none"></line>`;
    labels.forEach((_, i) => {
      const xx = labels.length === 1 ? margin.left : x(i) - step / 2;
      svg += `<rect class="hover-zone" data-i="${i}" x="${xx.toFixed(1)}" y="${margin.top}" width="${step.toFixed(1)}" height="${plotH}" fill="transparent"></rect>`;
    });

    svg += `</svg><div class="chart-tooltip" hidden></div>`;
    host.innerHTML = svg;

    const tooltip = host.querySelector(".chart-tooltip");
    const guide = host.querySelector(".guide");

    function clearHighlight() {
      host.querySelectorAll(".dot").forEach((dot) => dot.setAttribute("r", "4.5"));
    }

    function positionTooltip(event) {
      const rect = host.getBoundingClientRect();
      const tooltipWidth = tooltip.offsetWidth || 180;
      const tooltipHeight = tooltip.offsetHeight || 80;
      let left = event.clientX - rect.left + 15;
      let top = event.clientY - rect.top + 15;
      if (left + tooltipWidth > rect.width - 8) left = event.clientX - rect.left - tooltipWidth - 15;
      if (top + tooltipHeight > rect.height - 8) top = rect.height - tooltipHeight - 8;
      tooltip.style.left = `${Math.max(8, left)}px`;
      tooltip.style.top = `${Math.max(8, top)}px`;
    }

    host.querySelectorAll(".hover-zone").forEach((zone) => {
      zone.addEventListener("mouseenter", (event) => {
        const i = Number(zone.dataset.i);
        guide.setAttribute("x1", x(i).toFixed(1));
        guide.setAttribute("x2", x(i).toFixed(1));
        guide.style.display = "block";
        host.querySelectorAll(".dot").forEach((dot) => {
          dot.setAttribute("r", Number(dot.dataset.i) === i ? "6.5" : "4.5");
        });
        tooltip.innerHTML = `
          <div class="tt-title">${esc(tooltipTitle(labels[i], i))}</div>
          ${series.map((s) => {
            const raw = s.values[i];
            const valueText = isFiniteNumber(raw) ? tooltipValue(raw, i, s) : "—";
            return `
            <div class="tt-row">
              <span class="tt-name"><i class="tt-swatch" style="background:${s.color}"></i>${esc(s.name)}</span>
              <span class="tt-value">${esc(valueText)}</span>
            </div>`;
          }).join("")}`;
        tooltip.hidden = false;
        positionTooltip(event);
      });
      zone.addEventListener("mousemove", positionTooltip);
    });

    host.addEventListener("mouseleave", () => {
      tooltip.hidden = true;
      guide.style.display = "none";
      clearHighlight();
    });
  }

  function renderSalesKpis(daily, state = salesOverviewState) {
    const total = daily.reduce((sum, r) => sum + r.value, 0);
    const days = state.dates.size;
    const avg = days ? total / days : 0;
    let peak = null;
    daily.forEach((r) => { if (!peak || r.value > peak.value) peak = r; });

    $("salesKpis").innerHTML = [
      kpiCard("accent", "选中范围销量", fmtInt(total), unitText),
      kpiCard("", "日均销量", fmt1(avg), `${fmtInt(days)} 个所选销售日`),
      kpiCard("teal", "单日峰值", peak ? fmtInt(peak.value) : "—", peak ? `${fullDate(peak.date)} ${weekday(peak.date)}` : "请选择时间"),
      kpiCard("amber", "当前筛选范围", `${state.products.size} 商品 / ${state.warehouses.size} 仓`, `时间已选 ${days} 天`),
    ].join("");
  }

  function buildSalesDimensionSeries(dimension, state) {
    const labels = DATA.salesDates.filter((d) => state.dates.has(d)).sort();
    const dimensionItems = dimension === "product"
      ? productOptions.filter((o) => state.products.has(o.value)).map((o, i) => ({ key: o.value, label: o.label, color: colorAt(i) }))
      : DATA.warehouses.filter((w) => state.warehouses.has(w)).map((w, i) => ({ key: w, label: w, color: colorAt(i) }));

    const series = dimensionItems.map((item) => {
      const values = labels.map((date) => DATA.sales.reduce((sum, r) => {
        const dateMatch = r.date === date;
        const dimensionMatch = dimension === "product" ? String(r.productId) === item.key : r.warehouse === item.key;
        const otherMatch = dimension === "product" ? state.warehouses.has(r.warehouse) : state.products.has(String(r.productId));
        return dateMatch && dimensionMatch && otherMatch ? sum + Number(r.qty || 0) : sum;
      }, 0));
      return { key: item.key, name: item.label, label: item.label, color: item.color, values };
    });
    return { labels, items: dimensionItems, series };
  }

  function renderSalesDimensionChart(kind) {
    const isProduct = kind === "product";
    const view = isProduct ? salesProductView : salesWarehouseView;
    const hostId = isProduct ? "productSeriesChart" : "warehouseSeriesChart";
    const legendId = isProduct ? "productSeriesLegend" : "warehouseSeriesLegend";
    const toggleId = isProduct ? "salesProductViewToggle" : "salesWarehouseViewToggle";
    const hiddenSet = isProduct ? hiddenProductSeries : hiddenWarehouseSeries;
    const state = isProduct ? productSalesState : warehouseSalesState;
    const toggle = $(toggleId);

    toggle.querySelectorAll("button").forEach((button) => {
      const expected = isProduct ? button.dataset.view === "byProduct" : button.dataset.view === "byWarehouse";
      const active = button.dataset.view === "aggregate" ? view === "aggregate" : expected && view !== "aggregate";
      button.classList.toggle("active", active);
    });

    const chartOptions = {
      xFormatter: shortDate,
      tooltipTitle: (d) => `${fullDate(d)} ${weekday(d)}`,
      yFormatter: fmtInt,
      tooltipValue: fmtInt,
      height: isProduct ? 370 : 390,
      ariaLabel: isProduct ? "PSD 分产品日趋势折线图" : "PSD 分仓库发货趋势折线图",
    };

    if (view === "aggregate") {
      $(legendId).innerHTML = "";
      const daily = aggregateSales(state);
      renderLineChart($(hostId), {
        ...chartOptions,
        labels: daily.map((r) => r.date),
        series: [{
          key: "aggregate",
          name: "所选范围合计",
          color: isProduct ? "#2457d6" : "#0f766e",
          values: daily.map((r) => r.value),
        }],
      });
      return;
    }

    const built = buildSalesDimensionSeries(isProduct ? "product" : "warehouse", state);
    renderLegend(legendId, built.items, hiddenSet, renderSales);
    const visibleSeries = built.series.filter((s) => !hiddenSet.has(s.key));
    renderLineChart($(hostId), {
      ...chartOptions,
      labels: built.labels,
      series: visibleSeries,
    });
  }

  function renderSales() {
    const daily = aggregateSales(salesOverviewState);
    renderSalesKpis(daily, salesOverviewState);
    renderSalesDimensionChart("product");
    renderSalesDimensionChart("warehouse");

    const monthly = aggregateMonthly(daily, salesOverviewState);
    const modeLabel = monthMode === "sum" ? "月销量" : "月日均销量";
    renderLineChart($("monthlyChart"), {
      labels: monthly.map((r) => r.ym),
      series: [{ name: modeLabel, color: "#0f766e", values: monthly.map((r) => monthMode === "sum" ? r.sum : r.avg) }],
      xFormatter: (ym) => `${ym.slice(0, 4)}年${Number(ym.slice(5))}月`,
      tooltipTitle: (ym, i) => `${ym.slice(0, 4)}年${Number(ym.slice(5))}月 · ${monthly[i].days} 个所选销售日`,
      yFormatter: monthMode === "avg" ? fmt1 : fmtInt,
      tooltipValue: monthMode === "avg" ? fmt1 : fmtInt,
      rotateX: false,
      height: 340,
      ariaLabel: "PSD 月度趋势折线图",
    });
    $("monthNote").textContent = monthly.length
      ? `当前为“${modeLabel}”口径；月日均 = 所选日期销量合计 ÷ 所选日期天数。`
      : "请选择至少一个销售日期。";
  }

  function renderInventoryKpis(rows) {
    const last = rows.length ? rows[rows.length - 1] : null;
    const dateSub = last ? `快照日 ${fullDate(last.date)}` : "未选择快照日期";
    $("inventoryKpis").innerHTML = INVENTORY_SERIES.map((s) =>
      kpiCard(s.cardClass, s.name, last ? fmtInt(last[s.key]) : "0", dateSub)
    ).join("");
  }

  function renderInventory() {
    const rows = aggregateInventory();
    renderInventoryKpis(rows);
    renderLegend("inventoryLegend", INVENTORY_SERIES, hiddenInventorySeries, renderInventory);
    const visibleSeries = INVENTORY_SERIES.filter((s) => !hiddenInventorySeries.has(s.key));
    renderLineChart($("inventoryChart"), {
      labels: rows.map((r) => r.date),
      series: visibleSeries.map((s) => ({ key: s.key, name: s.name, color: s.color, values: rows.map((r) => r[s.key]) })),
      xFormatter: shortDate,
      tooltipTitle: (d) => `库存快照日 ${fullDate(d)}`,
      yFormatter: fmtInt,
      tooltipValue: fmtInt,
      rotateX: false,
      height: 390,
      ariaLabel: "仓库阶段日期库存折线图",
    });
  }
  function calcTurnoverAt(date, productSet, warehouseSet) {
    const start = addDaysISO(date, -7);
    const end = addDaysISO(date, -1);
    let salesQty = 0;
    DATA.sales.forEach((r) => {
      if (
        r.date >= start && r.date <= end &&
        productSet.has(String(r.productId)) &&
        warehouseSet.has(r.warehouse)
      ) salesQty += Number(r.qty || 0);
    });

    const avg7 = salesQty / 7;
    let warehouseStock = 0;
    let storeStock = 0;
    let inTransit = 0;
    DATA.inventory.forEach((r) => {
      if (r.date === date && productSet.has(String(r.productId)) && warehouseSet.has(r.warehouse)) {
        warehouseStock += Number(r.warehouseStock || 0);
        storeStock += Number(r.storeStock || 0);
        inTransit += Number(r.inTransit || 0);
      }
    });

    const totalStock = warehouseStock + storeStock;
    const ratio = (stock) => avg7 > 0 ? stock / avg7 : null;
    return {
      start, end, salesQty, avg7,
      warehouseStock, storeStock, inTransit, totalStock,
      store: ratio(storeStock),
      total: ratio(totalStock),
      totalWithTransit: ratio(totalStock + inTransit),
    };
  }

  function buildTurnoverRows() {
    return DATA.inventoryDates.filter((d) => turnoverState.dates.has(d)).sort().map((date) => ({
      date,
      ...calcTurnoverAt(date, turnoverState.products, turnoverState.warehouses),
    }));
  }

  function renderTurnoverKpis(rows) {
    const latest = rows.length ? rows[rows.length - 1] : null;
    const sub = latest
      ? `前7天 ${fullDate(latest.start)}–${fullDate(latest.end)}；日均销量 ${fmt1(latest.avg7)}`
      : "未选择快照日期";
    $("turnoverKpis").innerHTML = [
      kpiCard("amber", "A 门店库存周转天数", latest ? fmtDays(latest.store) : "—", sub),
      kpiCard("accent", "B 总库存周转天数", latest ? fmtDays(latest.total) : "—", sub),
      kpiCard("purple", "C 总库存含在途周转天数", latest ? fmtDays(latest.totalWithTransit) : "—", sub),
    ].join("");
  }

  function renderTurnover() {
    const rows = buildTurnoverRows();
    const labels = rows.map((r) => r.date);
    const metric = TURNOVER_METRICS.find((m) => m.key === turnoverMetric) || TURNOVER_METRICS[1];

    $("turnoverMetricToggle").querySelectorAll("button").forEach((button) => {
      button.classList.toggle("active", button.dataset.metric === turnoverMetric);
    });
    $("turnoverViewToggle").querySelectorAll("button").forEach((button) => {
      button.classList.toggle("active", button.dataset.view === turnoverView);
    });

    let series = [];
    if (turnoverView === "byProduct") {
      const items = productOptions
        .filter((o) => turnoverState.products.has(o.value))
        .map((o, i) => ({ key: o.value, label: o.label, color: colorAt(i) }));
      renderLegend("turnoverLegend", items, hiddenTurnoverSeries, renderTurnover);
      series = items.filter((item) => !hiddenTurnoverSeries.has(item.key)).map((item) => ({
        key: item.key,
        name: item.label,
        color: item.color,
        values: labels.map((date) => calcTurnoverAt(date, new Set([item.key]), turnoverState.warehouses)[metric.key]),
      }));
    } else {
      $("turnoverLegend").innerHTML = "";
      series = [{
        key: metric.key,
        name: metric.name,
        color: metric.color,
        values: rows.map((r) => r[metric.key]),
      }];
    }

    renderTurnoverKpis(rows);
    renderLineChart($("turnoverChart"), {
      labels,
      series,
      xFormatter: shortDate,
      tooltipTitle: (d) => `库存快照日 ${fullDate(d)}`,
      yFormatter: fmt1,
      tooltipValue: (v) => `${fmt1(v)} 天`,
      rotateX: false,
      height: 400,
      ariaLabel: "各产品各仓可周转天数折线图",
    });
  }

  function renderAll() {
    renderSales();
    renderInventory();
    renderTurnover();
  }

  mountMultiSelect($("salesDateFilter"), {
    label: "时间",
    options: salesDateOptions,
    selected: salesDateState,
    quickLast7: true,
    onChange: renderSales,
  });
  mountMultiSelect($("productChartProductFilter"), {
    label: "A 商品名称",
    options: productOptions,
    selected: productSalesState.products,
    onChange: renderSales,
  });
  mountMultiSelect($("productChartWarehouseFilter"), {
    label: "A 仓库",
    options: warehouseOptions,
    selected: productSalesState.warehouses,
    onChange: renderSales,
  });
  mountMultiSelect($("warehouseChartWarehouseFilter"), {
    label: "B 仓库",
    options: warehouseOptions,
    selected: warehouseSalesState.warehouses,
    onChange: renderSales,
  });
  mountMultiSelect($("warehouseChartProductFilter"), {
    label: "B 商品名称",
    options: productOptions,
    selected: warehouseSalesState.products,
    onChange: renderSales,
  });

  mountMultiSelect($("inventoryProductFilter"), {
    label: "商品名称",
    options: productOptions,
    selected: inventoryState.products,
    onChange: renderAll,
  });
  mountMultiSelect($("inventoryWarehouseFilter"), {
    label: "仓库",
    options: warehouseOptions,
    selected: inventoryState.warehouses,
    onChange: renderAll,
  });
  mountMultiSelect($("inventoryDateFilter"), {
    label: "时间",
    options: inventoryDateOptions,
    selected: inventoryState.dates,
    onChange: renderAll,
  });

  mountMultiSelect($("turnoverProductFilter"), {
    label: "商品名称",
    options: productOptions,
    selected: turnoverState.products,
    onChange: renderTurnover,
  });
  mountMultiSelect($("turnoverWarehouseFilter"), {
    label: "仓库",
    options: warehouseOptions,
    selected: turnoverState.warehouses,
    onChange: renderTurnover,
  });
  mountMultiSelect($("turnoverDateFilter"), {
    label: "时间",
    options: inventoryDateOptions,
    selected: turnoverState.dates,
    onChange: renderTurnover,
  });

  $("monthMetricToggle").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-mode]");
    if (!button) return;
    monthMode = button.dataset.mode;
    $("monthMetricToggle").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === button));
    renderSales();
  });

  $("salesProductViewToggle").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    salesProductView = button.dataset.view;
    renderSales();
  });

  $("salesWarehouseViewToggle").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    salesWarehouseView = button.dataset.view;
    renderSales();
  });

  $("turnoverMetricToggle").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-metric]");
    if (!button) return;
    turnoverMetric = button.dataset.metric;
    renderTurnover();
  });

  $("turnoverViewToggle").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    turnoverView = button.dataset.view;
    renderTurnover();
  });

  $("metaLine").textContent = `销售日期 ${fullDate(DATA.meta.salesDateStart)}–${fullDate(DATA.meta.salesDateEnd)}；库存快照 ${DATA.meta.inventoryDates.map(fullDate).join("、")}；共 ${DATA.products.length} 个商品、${DATA.warehouses.length} 个仓库。`;
  $("footerLine").textContent = `生成时间：${DATA.meta.generatedAt.replace("T", " ")} · 数据来源：${DATA.meta.sourceFiles.map((f) => f.name).join("；")}`;

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(renderAll, 160);
  });

  renderAll();
})();