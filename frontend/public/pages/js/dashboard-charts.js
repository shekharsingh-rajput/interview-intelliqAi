// Lazy-loaded Chart.js analytics module for Dashboard (Warm Ceramic Palette)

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

  // Score history line chart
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
          borderColor: '#B5573B',
          backgroundColor: 'rgba(181, 87, 59, 0.14)',
          borderWidth: 2.5,
          fill: true,
          tension: 0.36,
          pointBackgroundColor: '#C9963F',
          pointBorderColor: '#B5573B',
          pointBorderWidth: 2,
          pointRadius: 4.5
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
          grid: { color: 'rgba(32, 27, 22, 0.08)' },
          ticks: { color: '#5B5249', callback: (v) => `${v}%` }
        },
        x: {
          grid: { color: 'rgba(32, 27, 22, 0.05)' },
          ticks: { color: '#5B5249' }
        }
      }
    }
  });

  // Domain performance doughnut chart
  const ctx2 = domainCanvas.getContext('2d');
  if (domainChartInstance) domainChartInstance.destroy();

  const domainEntries = Object.entries(stats.domainStats || {});
  const domainLabels = domainEntries.map(([k]) => k);
  const domainScores = domainEntries.map(([, v]) => v.avgScore);
  const colors = [
    '#B5573B',
    '#5F6E4F',
    '#C9963F',
    '#34415A',
    '#8B6B4D',
    '#D4846A',
    '#7D8F6B',
    '#5C6F8C'
  ];

  domainChartInstance = new ChartLib(ctx2, {
    type: 'doughnut',
    data: {
      labels: domainLabels.length ? domainLabels : ['No data'],
      datasets: [
        {
          data: domainScores.length ? domainScores : [1],
          backgroundColor: domainLabels.length
            ? colors.slice(0, domainLabels.length)
            : ['#E9E0D0'],
          borderColor: '#F4EFE6',
          borderWidth: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#5B5249', boxWidth: 12, padding: 14 }
        }
      },
      cutout: '64%'
    }
  });
}
