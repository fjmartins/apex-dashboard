/**
 * Apex Dashboard Enhancer - Content Script
 * Adds Trading Stats and Account Balance chart to dashboard.apextraderfunding.com
 */

(function () {
  'use strict';

  const SELECTORS = {
    tradingTab: '#trading-details-tab',
    chartSection: '#trading-chart-section',
    chartContainer: '#trading-chart-container',
    sessionsTable: '#sessions-datatable',
    sessionsBody: '#sessions-datatable tbody',
  };

  /** Parse currency string like "$52,480.64" or "$-129.05" to number */
  function parseCurrency(text) {
    if (text == null || text === '') return NaN;
    const cleaned = String(text).replace(/[\s$,]/g, '').trim();
    return parseFloat(cleaned) || NaN;
  }

  /** Parse date string from cell (e.g. "2026-02-25") */
  function parseDate(text) {
    if (text == null || text === '') return null;
    const d = new Date(String(text).trim());
    return isNaN(d.getTime()) ? null : d;
  }

  /** Read session rows from the DataTable (handles both raw DOM and DataTables) */
  function getSessionRows() {
    const table = document.querySelector(SELECTORS.sessionsTable);
    if (!table || !table.querySelector('tbody')) return [];

    const tbody = table.querySelector('tbody');
    return Array.from(tbody.querySelectorAll('tr')).filter(
      (tr) => tr.querySelectorAll('td').length >= 4
    );
  }

  /** Parse a single session row into { date, dateStr, balance, pnl, fills } */
  function parseRow(tr) {
    const cells = tr.querySelectorAll('td');
    const dateStr = (cells[0].textContent || '').trim();
    const balance = parseCurrency(cells[1].textContent);
    const pnl = parseCurrency(cells[2].textContent);
    const fills = parseInt(cells[3].textContent, 10) || 0;
    return {
      date: parseDate(dateStr),
      dateStr,
      balance,
      pnl,
      fills,
    };
  }

  /** Get all sessions data from the table, sorted by date ascending */
  function getSessionsData() {
    const rows = getSessionRows();
    const sessions = rows.map(parseRow).filter((s) => !isNaN(s.balance) && s.date);
    sessions.sort((a, b) => a.date.getTime() - b.date.getTime());
    return sessions;
  }

  /** Compute trading stats from sessions */
  function computeStats(sessions) {
    if (!sessions.length) {
      return {
        totalPnl: 0,
        winRate: null,
        profitFactor: null,
        winningSessions: 0,
        losingSessions: 0,
        totalSessions: 0,
        grossProfit: 0,
        grossLoss: 0,
        avgWin: null,
        avgLoss: null,
        totalFills: 0,
        startBalance: null,
        currentBalance: null,
      };
    }

    const totalPnl = sessions.reduce((sum, s) => sum + (isNaN(s.pnl) ? 0 : s.pnl), 0);
    const wins = sessions.filter((s) => s.pnl > 0);
    const losses = sessions.filter((s) => s.pnl < 0);
    const grossProfit = wins.reduce((sum, s) => sum + s.pnl, 0);
    const grossLoss = Math.abs(losses.reduce((sum, s) => sum + s.pnl, 0));
    const totalSessions = sessions.length;
    const winningSessions = wins.length;
    const losingSessions = losses.length;

    const winRate =
      totalSessions > 0 ? (winningSessions / totalSessions) * 100 : null;
    const profitFactor =
      grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? null : null; // null = no losses (or no data)
    const avgWin = winningSessions > 0 ? grossProfit / winningSessions : null;
    const avgLoss = losingSessions > 0 ? grossLoss / losingSessions : null;
    const totalFills = sessions.reduce((sum, s) => sum + (s.fills || 0), 0);
    // Start balance = balance before first trading day (first row is end-of-day balance)
    const first = sessions[0];
    const startBalance = first.balance - (isNaN(first.pnl) ? 0 : first.pnl);
    const currentBalance = sessions[sessions.length - 1].balance;

    return {
      totalPnl,
      winRate,
      profitFactor,
      winningSessions,
      losingSessions,
      totalSessions,
      grossProfit,
      grossLoss,
      avgWin,
      avgLoss,
      totalFills,
      startBalance,
      currentBalance,
    };
  }

  function formatMoney(n) {
    if (n == null || isNaN(n)) return '—';
    const sign = n < 0 ? '−' : '';
    return sign + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatPercent(n) {
    if (n == null || isNaN(n)) return '—';
    return n.toFixed(1) + '%';
  }

  function formatNum(n) {
    if (n == null || isNaN(n)) return '—';
    return n.toFixed(2);
  }

  /** Inject the Trading Stats panel above the chart */
  function injectStats() {
    const container = document.querySelector(SELECTORS.chartContainer);
    const section = document.querySelector(SELECTORS.chartSection);
    if (!container || !section) return;

    const existing = document.getElementById('apex-enhancer-stats');
    if (existing) existing.remove();

    const sessions = getSessionsData();
    const stats = computeStats(sessions);

    const totalPnlClass = stats.totalPnl >= 0 ? 'positive' : 'negative';
    const profitFactorStr =
      stats.profitFactor != null
        ? formatNum(stats.profitFactor)
        : stats.grossProfit > 0
          ? '∞'
          : '—';

    const dayWinRateLabel = 'DAY WIN RATE';
    const dayWinRateDisplay = stats.totalSessions > 0
      ? formatPercent(stats.winRate) + ' (' + stats.winningSessions + ' / ' + stats.losingSessions + ')'
      : '—';

    const statsHtml = `
      <div id="apex-enhancer-stats">
        <h3>Trading Stats <span style="font-weight:400;color:#64748b;font-size:0.85rem;">(from Trading Sessions)</span></h3>
        <div class="apex-enhancer-grid">
          <div class="apex-enhancer-stat">
            <span class="apex-enhancer-stat__label">${dayWinRateLabel}</span>
            <span class="apex-enhancer-stat__value">${dayWinRateDisplay}</span>
          </div>
          <div class="apex-enhancer-stat">
            <span class="apex-enhancer-stat__label">Total P&L</span>
            <span class="apex-enhancer-stat__value ${totalPnlClass}">${formatMoney(stats.totalPnl)}</span>
          </div>
          <div class="apex-enhancer-stat">
            <span class="apex-enhancer-stat__label">Profit Factor</span>
            <span class="apex-enhancer-stat__value">${profitFactorStr}</span>
          </div>
          <div class="apex-enhancer-stat">
            <span class="apex-enhancer-stat__label">Avg Win</span>
            <span class="apex-enhancer-stat__value positive">${formatMoney(stats.avgWin)}</span>
          </div>
          <div class="apex-enhancer-stat">
            <span class="apex-enhancer-stat__label">Avg Loss</span>
            <span class="apex-enhancer-stat__value negative">${formatMoney(stats.avgLoss)}</span>
          </div>
          <div class="apex-enhancer-stat">
            <span class="apex-enhancer-stat__label">Total Fills</span>
            <span class="apex-enhancer-stat__value">${stats.totalFills}</span>
          </div>
          <div class="apex-enhancer-stat">
            <span class="apex-enhancer-stat__label">Start Balance</span>
            <span class="apex-enhancer-stat__value">${formatMoney(stats.startBalance)}</span>
          </div>
          <div class="apex-enhancer-stat">
            <span class="apex-enhancer-stat__label">Current Balance</span>
            <span class="apex-enhancer-stat__value">${formatMoney(stats.currentBalance)}</span>
          </div>
        </div>
      </div>
    `;

    section.insertAdjacentHTML('afterend', statsHtml);
  }

  /** Inject script that runs in page context to draw Chart.js balance + daily P&L charts */
  function injectBalanceChart() {
    const container = document.querySelector(SELECTORS.chartContainer);
    if (!container) return;

    const script = document.createElement('script');
    script.textContent = `
(function() {
  var GOAL = 53000;
  var TRAILING_DRAWDOWN = 2500;

  var container = document.querySelector('#trading-chart-container');
  if (!container) return;

  function parseCurrency(text) {
    if (text == null || text === '') return NaN;
    return parseFloat(String(text).replace(/[\\s$,]/g, '').trim()) || NaN;
  }

  function parseDate(text) {
    if (text == null || text === '') return null;
    var d = new Date(String(text).trim());
    return isNaN(d.getTime()) ? null : d;
  }

  var table = document.querySelector('#sessions-datatable tbody');
  if (!table) return;

  var rows = Array.from(table.querySelectorAll('tr')).filter(function(tr) {
    return tr.querySelectorAll('td').length >= 4;
  });

  var data = rows.map(function(tr) {
    var cells = tr.querySelectorAll('td');
    var dateStr = (cells[0].textContent || '').trim();
    var balance = parseCurrency(cells[1].textContent);
    var pnl = parseCurrency(cells[2].textContent);
    var date = parseDate(dateStr);
    return { date: date, dateStr: dateStr, balance: balance, pnl: isNaN(pnl) ? 0 : pnl };
  }).filter(function(s) { return s.date && !isNaN(s.balance); });

  data.sort(function(a, b) { return a.date.getTime() - b.date.getTime(); });

  if (data.length === 0) return;

  var labels = data.map(function(d) {
    try { return d.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' }); }
    catch (e) { return d.dateStr; }
  });
  var balanceValues = data.map(function(d) { return d.balance; });
  var pnlValues = data.map(function(d) { return d.pnl; });
  var goalValues = labels.map(function() { return GOAL; });
  var trailingValues = balanceValues.map(function(b) { return b - TRAILING_DRAWDOWN; });

  var yMin = Math.min.apply(null, trailingValues.concat([GOAL]));
  var yMax = Math.max.apply(null, balanceValues.concat([GOAL]));
  var padding = (yMax - yMin) * 0.08 || 200;
  yMin = Math.max(yMin - padding, 45000);
  yMax = yMax + padding;

  container.innerHTML =
    '<div class="apex-enhancer-chart-title">Account Balance Over Time</div>' +
    '<div id="apex-enhancer-balance-chart-wrap" style="width:100%;height:320px;margin-top:8px;"><canvas id="apex-enhancer-balance-chart"></canvas></div>' +
    '<div class="apex-enhancer-chart-title" style="margin-top:24px;">Daily P&L</div>' +
    '<div id="apex-enhancer-pnl-chart-wrap" style="width:100%;height:260px;margin-top:8px;"><canvas id="apex-enhancer-pnl-chart"></canvas></div>';

  var script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
  script.crossOrigin = 'anonymous';
  script.onload = function() {
    var Chart = window.Chart;

    var balanceCtx = document.getElementById('apex-enhancer-balance-chart').getContext('2d');
    new Chart(balanceCtx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Account Balance',
            data: balanceValues,
            borderColor: '#0073aa',
            backgroundColor: 'rgba(0, 115, 170, 0.1)',
            fill: true,
            tension: 0.2,
            pointRadius: 4,
            pointHoverRadius: 6,
            order: 3
          },
          {
            label: 'GOAL',
            data: goalValues,
            borderColor: '#16a34a',
            borderWidth: 2,
            borderDash: [6, 4],
            pointRadius: 0,
            fill: false,
            tension: 0,
            order: 1
          },
          {
            label: '2,500 Trailing Drawdown',
            data: trailingValues,
            borderColor: '#dc2626',
            borderWidth: 2,
            borderDash: [4, 3],
            pointRadius: 0,
            fill: false,
            tension: 0.2,
            order: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: true, position: 'top' },
          tooltip: {
            callbacks: {
              label: function(ctx) {
                if (ctx.dataset.label === 'Account Balance') return ctx.dataset.label + ': $' + ctx.raw.toLocaleString('en-US', { minimumFractionDigits: 2 });
                if (ctx.dataset.label === 'GOAL') return ctx.dataset.label + ': $53,000';
                return ctx.dataset.label + ': $' + ctx.raw.toLocaleString('en-US', { minimumFractionDigits: 2 });
              }
            }
          }
        },
        scales: {
          y: {
            min: yMin,
            max: yMax,
            ticks: {
              callback: function(v) { return '$' + v.toLocaleString(); }
            }
          }
        }
      }
    });

    var pnlCtx = document.getElementById('apex-enhancer-pnl-chart').getContext('2d');
    new Chart(pnlCtx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Daily P&L',
          data: pnlValues,
          backgroundColor: pnlValues.map(function(v) { return v >= 0 ? 'rgba(22, 163, 74, 0.7)' : 'rgba(220, 38, 38, 0.7)'; }),
          borderColor: pnlValues.map(function(v) { return v >= 0 ? '#16a34a' : '#dc2626'; }),
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function(ctx) { return '$' + ctx.raw.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
            }
          }
        },
        scales: {
          y: {
            ticks: {
              callback: function(v) { return '$' + v.toLocaleString(); }
            }
          }
        }
      }
    });
  };
  (document.head || document.documentElement).appendChild(script);
})();
`;
    (document.head || document.documentElement).appendChild(script);
    script.remove();
  }

  /** Run stats + chart; returns true if we had session data to show */
  function tryRun() {
    if (!document.querySelector(SELECTORS.tradingTab)) return false;
    const sessions = getSessionsData();
    injectStats(); // always inject/update so panel is visible
    if (sessions.length > 0) {
      injectBalanceChart();
      return true;
    }
    return false;
  }

  function run() {
    tryRun();
  }

  // Run when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }

  // Retry several times so we catch AJAX-loaded table (get-trading-details)
  const retryDelays = [400, 1000, 2000, 4000];
  retryDelays.forEach(function (delay) {
    setTimeout(function () {
      const hadData = tryRun();
      if (hadData) return;
      // If still no data, ensure stats panel exists (with zeros) and chart not overwritten
      if (!document.getElementById('apex-enhancer-stats') && document.querySelector(SELECTORS.chartSection)) {
        injectStats();
      }
    }, delay);
  });

  // When the sessions table appears or gets rows, update stats and chart
  function observeSessionsTable() {
    const wrapper = document.querySelector('#trading-details-content') || document.querySelector(SELECTORS.tradingTab);
    if (!wrapper) return;
    const observer = new MutationObserver(function () {
      const sessions = getSessionsData();
      if (sessions.length === 0) return;
      tryRun();
      observer.disconnect();
    });
    observer.observe(wrapper, { childList: true, subtree: true });
    // Stop observing after 10s so we don't run forever
    setTimeout(function () {
      observer.disconnect();
    }, 10000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observeSessionsTable);
  } else {
    observeSessionsTable();
  }
})();
