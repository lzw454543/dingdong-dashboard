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

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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
            </label>
          `).join("")}
        </div>
      </div>`;

    const button = host.querySelector(".ms-button");
    const panel = host.querySelector(".ms-panel");
    const allCheckbox = panel.querySelector('[data-role="all"]');
    const optionBoxes = Array.from(panel.querySelectorAll(".ms-options input[type=checkbox]"));

    function syncButton() {
      const count = selected.size;
      let text;
      let title = allValues.map((v) => optionLabel(options.find((o) => o.value === v))).join("、");
      if (count === allValues.length) {
        text = `${config.label}：全部`;
      } else if (count === 0) {
        text = `${config.label}：未选择`;
        title = "未选择任何项目";
      } else if (count === 1) {
        const value = Array.from(selected)[0];
        const option = options.find((o) => o.value === value);
        text = `${config.label}：${option ? optionLabel(option) : value}`;
        title = text;
      } else {
        text = `${config.label}：已选 ${count}/${allValues.length} 项`;
      }
      button.textContent = text;
      button.title = title;
    }

    function syncAllCheckbox() {
      allCheckbox.checked = selected.size === allValues.length && allValues.length > 0;
      allCheckbox.indeterminate = selected.size > 0 && selected.size < allValues.length;
    }

    function syncOptionChecks() {
      optionBoxes.forEach((box) => {
        box.checked = selected.has(box.value);
      });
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
      if (allCheckbox.checked) {
        allValues.forEach((v) => selected.add(v));
      } else {
        selected.clear();
      }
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

  const salesState = {
    products: new Set(productOptions.map((o) => o.value)),
    warehouses: new Set(warehouseOptions.map((o) => o.value)),
    dates: new Set(salesDateOptions.map((o) => o.value)),
  };
  const inventoryState = {
    products: new Set(productOptions.map((o) => o.value)),
    warehouses: new Set(warehouseOptions.map((o) => o.value)),
    dates: new Set(inventoryDateOptions.map((o) => o.value)),
  };

  let monthMode = "sum";
  let detailMode = "sales";
  const hiddenInventorySeries = new Set();

  function aggregateSales() {
    const totals = new Map(DATA.salesDates.map((d) => [d, 0]));
    DATA.sales.forEach((r) => {
      if (
        salesState.products.has(String(r.productId)) &&
        salesState.warehouses.has(r.warehouse) &&
        salesState.dates.has(r.date)
      ) {
        totals.set(r.date, (totals.get(r.date) || 0) + Number(r.qty || 0));
      }
    });
    return DATA.salesDates
      .filter((d) => salesState.dates.has(d))
      .sort()
      .map((date) => ({ date, value: totals.get(date) || 0 }));
  }

  function aggregateMonthly(daily) {
    const groups = new Map();
    const dayCounts = new Map();
    salesState.dates.forEach((date) => {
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
    return DATA.inventoryDates
      .filter((d) => inventoryState.dates.has(d))
      .sort()
      .map((date) => {
        const rows = DATA.inventory.filter((r) =>
          r.date === date &&
          inventoryState.products.has(String(r.productId)) &&
          inventoryState.warehouses.has(r.warehouse)
        );
        return {
          date,
          total: rows.reduce((a, r) => a + Number(r.total || 0), 0),
          warehouseStock: rows.reduce((a, r) => a + Number(r.warehouseStock || 0), 0),
          storeStock: rows.reduce((a, r) => a + Number(r.storeStock || 0), 0),
          inTransit: rows.reduce((a, r) => a + Number(r.inTransit || 0), 0),
        };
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

  function renderSalesKpis(daily) {
    const total = daily.reduce((sum, r) => sum + r.value, 0);
    const days = salesState.dates.size;
    const avg = days ? total / days : 0;
    let peak = null;
    daily.forEach((r) => {
      if (!peak || r.value > peak.value) peak = r;
    });

    $("salesKpis").innerHTML = [
      kpiCard("accent", "选中范围销量", fmtInt(total), unitText),
      kpiCard("", "日均销量", fmt1(avg), `${fmtInt(days)} 个所选销售日`),
      kpiCard("teal", "单日峰值", peak ? fmtInt(peak.value) : "—", peak ? `${fullDate(peak.date)} ${weekday(peak.date)}` : "请选择时间"),
      kpiCard("amber", "当前筛选范围", `${salesState.products.size} 商品 / ${salesState.warehouses.size} 仓`, `时间已选 ${days} 天`),
    ].join("");
  }

  const INVENTORY_SERIES = [
    { key: "total", name: "总仓和门店库存总量", color: "#2457d6", cardClass: "accent" },
    { key: "warehouseStock", name: "总仓库存", color: "#0f766e", cardClass: "teal" },
    { key: "storeStock", name: "门店总库存", color: "#d97706", cardClass: "amber" },
    { key: "inTransit", name: "在途库存", color: "#dc2626", cardClass: "red" },
  ];

  function renderInventoryKpis(rows) {
    const last = rows.length ? rows[rows.length - 1] : null;
    const dateSub = last ? `快照日 ${fullDate(last.date)}` : "未选择快照日期";
    $("inventoryKpis").innerHTML = INVENTORY_SERIES.map((s) =>
      kpiCard(s.cardClass, s.name, last ? fmtInt(last[s.key]) : "0", dateSub)
    ).join("");
  }

  function renderInventoryLegend() {
    $("inventoryLegend").innerHTML = INVENTORY_SERIES.map((s) => {
      const off = hiddenInventorySeries.has(s.key);
      return `
        <button type="button" class="legend-item ${off ? "off" : ""}" data-series="${s.key}" aria-pressed="${!off}">
          <span class="legend-dot" style="background:${s.color}"></span>${esc(s.name)}
        </button>`;
    }).join("");

    $("inventoryLegend").querySelectorAll(".legend-item").forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.dataset.series;
        if (hiddenInventorySeries.has(key)) hiddenInventorySeries.delete(key);
        else hiddenInventorySeries.add(key);
        renderInventory();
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

    const hasValue = labels.length && series.length && series.some((s) => s.values.some((v) => Number.isFinite(v)));
    if (!hasValue) {
      host.innerHTML = '<div class="empty">当前筛选条件下暂无数据，请至少选择一个商品、仓库和时间。</div>';
      return;
    }

    const width = Math.max(300, Math.floor(host.clientWidth || host.parentElement.clientWidth || 920));
    const height = config.height || 360;
    const margin = { top: 26, right: 24, bottom: config.rotateX === false ? 58 : 78, left: 76 };
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;

    const rawMax = Math.max(...series.flatMap((s) => s.values).filter((v) => Number.isFinite(v)));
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
      const points = s.values.map((v, i) => [x(i), y(v)]);
      const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
      svg += `<path d="${esc(path)}" fill="none" stroke="${s.color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path>`;
      points.forEach((p, i) => {
        svg += `<circle class="dot" data-i="${i}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4.5" fill="#ffffff" stroke="${s.color}" stroke-width="2.5"></circle>`;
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
          ${series.map((s) => `
            <div class="tt-row">
              <span class="tt-name"><i class="tt-swatch" style="background:${s.color}"></i>${esc(s.name)}</span>
              <span class="tt-value">${esc(tooltipValue(s.values[i], i, s))}</span>
            </div>`).join("")}`;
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

  function renderSales() {
    const daily = aggregateSales();
    renderSalesKpis(daily);
    renderLineChart($("dailyChart"), {
      labels: daily.map((r) => r.date),
      series: [{ name: "销量", color: "#2457d6", values: daily.map((r) => r.value) }],
      xFormatter: shortDate,
      tooltipTitle: (d) => `${fullDate(d)} ${weekday(d)}`,
      yFormatter: fmtInt,
      tooltipValue: fmtInt,
      height: 360,
      ariaLabel: "PSD 整体日趋势折线图",
    });

    const monthly = aggregateMonthly(daily);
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

  function renderInventory() {
    const rows = aggregateInventory();
    renderInventoryKpis(rows);
    renderInventoryLegend();
    const visibleSeries = INVENTORY_SERIES.filter((s) => !hiddenInventorySeries.has(s.key));
    renderLineChart($("inventoryChart"), {
      labels: rows.map((r) => r.date),
      series: visibleSeries.map((s) => ({ name: s.name, color: s.color, values: rows.map((r) => r[s.key]) })),
      xFormatter: shortDate,
      tooltipTitle: (d) => `库存快照日 ${fullDate(d)}`,
      yFormatter: fmtInt,
      tooltipValue: fmtInt,
      rotateX: false,
      height: 390,
      ariaLabel: "仓库阶段日期库存折线图",
    });
  }

  function renderDetail() {
    const table = $("detailTable");
    if (detailMode === "sales") {
      const rows = DATA.sales
        .filter((r) =>
          salesState.products.has(String(r.productId)) &&
          salesState.warehouses.has(r.warehouse) &&
          salesState.dates.has(r.date)
        )
        .sort((a, b) =>
          a.date.localeCompare(b.date) ||
          Number(a.productId) - Number(b.productId) ||
          a.warehouse.localeCompare(b.warehouse, "zh-Hans-CN")
        );
      const shown = rows.slice(0, 1000);
      table.innerHTML = `
        <thead>
          <tr><th>销售日期</th><th>商品名称</th><th>仓库</th><th class="num">销量</th></tr>
        </thead>
        <tbody>
          ${shown.map((r) => `
            <tr>
              <td>${fullDate(r.date)} ${weekday(r.date)}</td>
              <td>${esc(productName.get(String(r.productId)) || r.productId)}</td>
              <td>${esc(r.warehouse)}</td>
              <td class="num">${fmtInt(r.qty)}</td>
            </tr>`).join("")}
        </tbody>`;
    } else {
      const rows = DATA.inventory
        .filter((r) =>
          inventoryState.products.has(String(r.productId)) &&
          inventoryState.warehouses.has(r.warehouse) &&
          inventoryState.dates.has(r.date)
        )
        .sort((a, b) =>
          a.date.localeCompare(b.date) ||
          Number(a.productId) - Number(b.productId) ||
          a.warehouse.localeCompare(b.warehouse, "zh-Hans-CN")
        );
      const shown = rows.slice(0, 1000);
      table.innerHTML = `
        <thead>
          <tr>
            <th>快照日期</th><th>商品名称</th><th>仓库</th>
            <th class="num">总仓和门店库存总量</th>
            <th class="num">总仓库存</th>
            <th class="num">门店总库存</th>
            <th class="num">在途库存</th>
            <th class="num">7日均销</th>
          </tr>
        </thead>
        <tbody>
          ${shown.map((r) => `
            <tr>
              <td>${fullDate(r.date)}</td>
              <td>${esc(productName.get(String(r.productId)) || r.productId)}</td>
              <td>${esc(r.warehouse)}</td>
              <td class="num">${fmtInt(r.total)}</td>
              <td class="num">${fmtInt(r.warehouseStock)}</td>
              <td class="num">${fmtInt(r.storeStock)}</td>
              <td class="num">${fmtInt(r.inTransit)}</td>
              <td class="num">${r.avgDailySales == null ? "—" : fmt1(r.avgDailySales)}</td>
            </tr>`).join("")}
        </tbody>`;
    }
  }

  function renderAll() {
    renderSales();
    renderInventory();
    renderDetail();
  }

  mountMultiSelect($("salesProductFilter"), {
    label: "商品名称",
    options: productOptions,
    selected: salesState.products,
    onChange: renderAll,
  });
  mountMultiSelect($("salesWarehouseFilter"), {
    label: "仓库",
    options: warehouseOptions,
    selected: salesState.warehouses,
    onChange: renderAll,
  });
  mountMultiSelect($("salesDateFilter"), {
    label: "时间",
    options: salesDateOptions,
    selected: salesState.dates,
    quickLast7: true,
    onChange: renderAll,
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

  $("monthMetricToggle").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-mode]");
    if (!button) return;
    monthMode = button.dataset.mode;
    $("monthMetricToggle").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === button));
    renderSales();
  });

  $("detailModeToggle").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-mode]");
    if (!button) return;
    detailMode = button.dataset.mode;
    $("detailModeToggle").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === button));
    renderDetail();
  });

  $("metaLine").textContent = `销售日期 ${fullDate(DATA.meta.salesDateStart)}–${fullDate(DATA.meta.salesDateEnd)}；库存快照 ${DATA.meta.inventoryDates.map(fullDate).join("、")}；共 ${DATA.products.length} 个商品、${DATA.warehouses.length} 个仓库。`;
  $("footerLine").textContent = `生成时间：${DATA.meta.generatedAt.replace("T", " ")} · 数据来源：${DATA.meta.sourceFiles.map((f) => f.name).join("；")}`;

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      renderSales();
      renderInventory();
    }, 160);
  });

  renderAll();
})();
