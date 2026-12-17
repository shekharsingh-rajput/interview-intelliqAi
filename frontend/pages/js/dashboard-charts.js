// Lazy-loaded Chart.js analytics module for Dashboard

let chartJsPromise = null;
let scoreChartInstance = null;
let domainChartInstance = null;

function loadChartJs() {
  if (window.Chart) return Promise.resolve(window.Chart);
  if (!chartJsPromise) {
    chartJsPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js';
      script.async = true;
      script.onload = () => resolve(window.Chart);
      script.onerror = () => reject(new Error('Failed to load chart library'));
      document.head.appendChild(script);
    });
  }
  return chartJsPromise;
}

export async function renderDashboardCharts(stats) {
  if (!stats) return;
  const ChartLib = await loadChartJs();

  const scoreCanvas = document.getElementById('scoreChart');
  const domainCanvas = document.getElementById('domainChart');
  if (!scoreCanvas || !domainCanvas) return;

  // Score history chart
  const ctx1 = scoreCanvas.getContext('2d');
  if (scoreChartInstance) scoreChartInstance.destroy();

  const history = stats.scoreHistory || [];
  const labels = history.map((_, i) => `#${i + 1}`);
  const scores = history.map((h) => h.score);

  scoreChartInstance = new ChartLib(ctx1, {
    type: 'line',
    data: {
      labels: labels.length ? labels : ['No data yet'],
      datasets: [
        {
          label: 'Score %',
          data: scores.length ? scores : [0],
          borderColor: '#6366F1',
          backgroundColor: 'rgba(99, 102, 241, 0.14)',
          borderWidth: 2,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#22D3EE',
          pointBorderColor: '#6366F1',
          pointRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          min: 0,
          max: 100,
          grid: { color: 'rgba(31, 41, 55, 0.8)' },
          ticks: { color: '#94A3B8', callback: (v) => `${v}%` }
        },
        x: {
          grid: { color: 'rgba(31, 41, 55, 0.55)' },
          ticks: { color: '#94A3B8' }
        }
      }
    }
  });

  // Domain chart
  const ctx2 = domainCanvas.getContext('2d');
  if (domainChartInstance) domainChartInstance.destroy();

  const domainEntries = Object.entries(stats.domainStats || {});
  const domainLabels = domainEntries.map(([k]) => k);
  const domainScores = domainEntries.map(([, v]) => v.avgScore);
  const colors = [
    '#6366F1',
    '#22D3EE',
    '#10B981',
    '#818CF8',
    '#F59E0B',
    '#F43F5E',
    '#38BDF8',
    '#A78BFA'
  ];

  domainChartInstance = new ChartLib(ctx2, {
    type: 'doughnut',
    data: {
      labels: domainLabels.length ? domainLabels : ['No data'],
      datasets: [
        {
          data: domainScores.length ? domainScores : [1],
          backgroundColor: colors.slice(0, domainLabels.length || 1),
          borderWidth: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#94A3B8', boxWidth: 12, padding: 12 }
        }
      },
      cutout: '65%'
    }
  });
}
