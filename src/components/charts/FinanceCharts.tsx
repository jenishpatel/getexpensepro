import React, { useEffect, useRef } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
} from 'chart.js';
import type { ChartConfiguration, Plugin } from 'chart.js';

Chart.register(
  DoughnutController,
  BarController,
  LineController,
  ArcElement,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
  Legend
);
import { formatCurrency, getCurrencyMeta } from '../../core/formatters.ts';
import { getCssVar } from '../../utils/themes.ts';

function getChartTheme(darkMode: boolean) {
  const accent = getCssVar('--accent') || '#0f766e';
  const income = getCssVar('--income-color') || '#15803d';
  const expense = getCssVar('--expense-color') || '#dc2626';
  const transfer = getCssVar('--transfer-color') || '#0284c7';
  const warning = getCssVar('--warning-color') || '#d97706';

  return {
    textPrimary: getCssVar('--text-color-primary') || (darkMode ? '#f4f4f5' : '#111214'),
    textSecondary: getCssVar('--text-color-secondary') || (darkMode ? '#9ca3af' : '#52534f'),
    borderColor: getCssVar('--border-color') || (darkMode ? '#232732' : '#e5e5e0'),
    containerBg: getCssVar('--card-bg') || (darkMode ? '#12151c' : '#ffffff'),
    income,
    expense,
    palette: [
      accent,
      transfer,
      warning,
      expense,
      income,
      '#6366f1',
      '#65a30d',
      '#475569'
    ],
    tooltip: {
      backgroundColor: darkMode ? '#1e293b' : '#111214',
      titleColor: '#f8fafc',
      bodyColor: '#e2e8f0',
      borderColor: darkMode ? '#334155' : '#27272a',
      borderWidth: 1,
      padding: 10,
      cornerRadius: 8,
      displayColors: true,
      boxPadding: 5
    },
    font: {
      family: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
      size: 12
    }
  };
}

interface DoughnutCenterOpts {
  caption?: string;
  totalLabel?: string;
  mainColor?: string;
  subColor?: string;
}

const doughnutCenterTextPlugin: Plugin<'doughnut'> = {
  id: 'doughnutCenterText',
  afterDraw(chart) {
    const pluginOptions = (chart.options.plugins as Record<string, unknown> | undefined)?.doughnutCenterText as
      | DoughnutCenterOpts
      | undefined;
    if (!pluginOptions?.totalLabel) return;
    const meta = chart.getDatasetMeta(0);
    if (!meta?.data?.[0]) return;
    const { ctx } = chart;
    const { x, y } = meta.data[0];
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = pluginOptions.subColor || '#6e6f6a';
    ctx.font = "600 10px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(pluginOptions.caption || 'TOTAL SPENT', x, y - 11);

    ctx.fillStyle = pluginOptions.mainColor || '#111214';
    ctx.font = "700 15px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(pluginOptions.totalLabel, x, y + 8);
    ctx.restore();
  }
};

interface CategoryDoughnutChartProps {
  categoryExpenses: Record<string, number>;
  currency: string;
  privacyMode: boolean;
  darkMode: boolean;
  totalCaption: string;
  emptyText: string;
  onSelectCategory?: (category: string) => void;
}

export const CategoryDoughnutChart: React.FC<CategoryDoughnutChartProps> = ({
  categoryExpenses,
  currency,
  privacyMode,
  darkMode,
  totalCaption,
  emptyText,
  onSelectCategory
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'doughnut'> | null>(null);

  const entries = Object.entries(categoryExpenses).sort((a, b) => b[1] - a[1]);
  const isEmpty = entries.length === 0;

  useEffect(() => {
    chartRef.current?.destroy();
    chartRef.current = null;
    if (isEmpty || !canvasRef.current) return;

    const labels = entries.map((e) => e[0]);
    const values = entries.map((e) => e[1]);
    const totalSpent = values.reduce((a, b) => a + b, 0);
    const theme = getChartTheme(darkMode);

    const config: ChartConfiguration<'doughnut'> = {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: labels.map((_, i) => theme.palette[i % theme.palette.length]),
            borderColor: theme.containerBg,
            borderWidth: 2.5,
            hoverOffset: 4
          }
        ]
      },
      plugins: [doughnutCenterTextPlugin],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        onClick: (_evt, elements) => {
          if (elements.length > 0 && onSelectCategory) {
            const cat = labels[elements[0].index];
            if (cat) onSelectCategory(cat);
          }
        },
        plugins: {
          // @ts-expect-error custom plugin options
          doughnutCenterText: {
            caption: totalCaption,
            totalLabel: formatCurrency(totalSpent, currency, privacyMode),
            mainColor: theme.textPrimary,
            subColor: theme.textSecondary
          },
          legend: {
            position: 'right',
            labels: {
              color: theme.textSecondary,
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 8,
              boxHeight: 8,
              padding: 10,
              font: theme.font
            }
          },
          tooltip: {
            ...theme.tooltip,
            callbacks: {
              label: (context) => {
                const pct = totalSpent > 0 ? ((context.parsed / totalSpent) * 100).toFixed(1) : '0.0';
                return `${context.label}: ${formatCurrency(context.parsed, currency, privacyMode)} (${pct}%)`;
              }
            }
          }
        }
      }
    };

    chartRef.current = new Chart(canvasRef.current, config);
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [categoryExpenses, currency, privacyMode, darkMode, totalCaption, isEmpty]);

  return (
    <div className="chart-stage">
      {isEmpty ? (
        <div className="chart-empty-state">{emptyText}</div>
      ) : (
        <canvas ref={canvasRef} />
      )}
    </div>
  );
};

interface CashflowChartProps {
  kind: 'line' | 'bar';
  labels: string[];
  incomeSeries: number[];
  expenseSeries: number[];
  incomeLabel: string;
  expenseLabel: string;
  currency: string;
  privacyMode: boolean;
  darkMode: boolean;
  emptyText: string;
}

export const CashflowSeriesChart: React.FC<CashflowChartProps> = ({
  kind,
  labels,
  incomeSeries,
  expenseSeries,
  incomeLabel,
  expenseLabel,
  currency,
  privacyMode,
  darkMode,
  emptyText
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const hasValues = incomeSeries.some((v) => v > 0) || expenseSeries.some((v) => v > 0);

  useEffect(() => {
    chartRef.current?.destroy();
    chartRef.current = null;
    if (!hasValues || !canvasRef.current) return;

    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const theme = getChartTheme(darkMode);
    const { symbol } = getCurrencyMeta(currency);

    const makeGrad = (top: string) => {
      const grad = ctx.createLinearGradient(0, 0, 0, 260);
      grad.addColorStop(0, top);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      return grad;
    };

    chartRef.current = new Chart(ctx, {
      type: kind,
      data: {
        labels,
        datasets: [
          {
            label: `${incomeLabel} (${symbol})`,
            data: incomeSeries,
            borderColor: theme.income,
            backgroundColor: kind === 'line' ? makeGrad('rgba(21, 128, 61, 0.16)') : theme.income,
            borderWidth: 2,
            borderRadius: kind === 'bar' ? 4 : undefined,
            pointRadius: kind === 'line' ? 2.5 : undefined,
            fill: kind === 'line',
            tension: 0.32
          },
          {
            label: `${expenseLabel} (${symbol})`,
            data: expenseSeries,
            borderColor: theme.expense,
            backgroundColor: kind === 'line' ? makeGrad('rgba(220, 38, 38, 0.12)') : theme.expense,
            borderWidth: 2,
            borderRadius: kind === 'bar' ? 4 : undefined,
            pointRadius: kind === 'line' ? 2.5 : undefined,
            fill: kind === 'line',
            tension: 0.32
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          y: {
            beginAtZero: true,
            border: { display: false },
            ticks: {
              color: theme.textSecondary,
              font: theme.font,
              callback: (val) => (privacyMode ? '••••' : formatCurrency(Number(val), currency, false))
            },
            grid: { color: theme.borderColor, tickLength: 0 }
          },
          x: {
            border: { display: false },
            ticks: { color: theme.textSecondary, font: theme.font },
            grid: { display: false }
          }
        },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              color: theme.textSecondary,
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 8,
              boxHeight: 8,
              font: theme.font
            }
          },
          tooltip: {
            ...theme.tooltip,
            callbacks: {
              label: (context) => `${context.dataset.label}: ${formatCurrency(Number(context.parsed.y), currency, privacyMode)}`
            }
          }
        }
      }
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [kind, labels, incomeSeries, expenseSeries, incomeLabel, expenseLabel, currency, privacyMode, darkMode, hasValues]);

  return (
    <div className="chart-stage">
      {!hasValues ? (
        <div className="chart-empty-state">{emptyText}</div>
      ) : (
        <canvas ref={canvasRef} />
      )}
    </div>
  );
};

interface CategoryBarChartProps {
  categoryExpenses: Record<string, number>;
  currency: string;
  privacyMode: boolean;
  darkMode: boolean;
  datasetLabel: string;
  emptyText: string;
}

export const CategoryBarChart: React.FC<CategoryBarChartProps> = ({
  categoryExpenses,
  currency,
  privacyMode,
  darkMode,
  datasetLabel,
  emptyText
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'bar'> | null>(null);
  const entries = Object.entries(categoryExpenses).sort((a, b) => b[1] - a[1]);
  const isEmpty = entries.length === 0;

  useEffect(() => {
    chartRef.current?.destroy();
    chartRef.current = null;
    if (isEmpty || !canvasRef.current) return;

    const labels = entries.map((e) => e[0]);
    const values = entries.map((e) => e[1]);
    const theme = getChartTheme(darkMode);

    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: datasetLabel,
            data: values,
            backgroundColor: labels.map((_, i) => theme.palette[i % theme.palette.length]),
            borderRadius: 6,
            maxBarThickness: 44
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            border: { display: false },
            ticks: {
              color: theme.textSecondary,
              font: theme.font,
              callback: (val) => (privacyMode ? '••••' : formatCurrency(Number(val), currency, false))
            },
            grid: { color: theme.borderColor, tickLength: 0 }
          },
          x: {
            border: { display: false },
            ticks: { color: theme.textSecondary, font: theme.font },
            grid: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...theme.tooltip,
            callbacks: {
              label: (context) => formatCurrency(Number(context.parsed.y), currency, privacyMode)
            }
          }
        }
      }
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [categoryExpenses, currency, privacyMode, darkMode, datasetLabel, isEmpty]);

  return (
    <div className="chart-stage">
      {isEmpty ? <div className="chart-empty-state">{emptyText}</div> : <canvas ref={canvasRef} />}
    </div>
  );
};
