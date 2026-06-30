let incomeChart = null;
let expenseChart = null;

function todayString() {
    return new Date().toISOString().split('T')[0];
}
function formatDate(date) {
    const year = date.getFullYear();

    const month = String(date.getMonth() + 1)
        .padStart(2, '0');

    const day = String(date.getDate())
        .padStart(2, '0');

    return `${year}-${month}-${day}`;
}
function getDateRange() {

    let start = document.getElementById('startDate').value;
    let end = document.getElementById('endDate').value;

    // если не указали "с"
    if (!start) {
        start = '2000-01-01';
    }

    // если не указали "по"
    if (!end) {
        const today = new Date();
        end = today.toISOString().split('T')[0];
    }

    return { start, end };
}

async function loadStatistics() {

    const { start, end } = getDateRange();
    const res = await fetch(`/api/statistics?start_date=${start}&end_date=${end}`);

    const data = await res.json();

    console.log(data);
    // карточки сверху
    document.getElementById('incomeValue').innerText =
        `${Number(data.income).toFixed(2)} BYN`;

    document.getElementById('expenseValue').innerText =
        `${Number(data.expense).toFixed(2)} BYN`;

    document.getElementById('resultValue').innerText =
        `${Number(data.result).toFixed(2)} BYN`;

    incomeChart = drawChart('incomeChart', data.income_categories, incomeChart);
    expenseChart = drawChart('expenseChart', data.expense_categories, expenseChart);
}

function drawChart(canvasId, categories, chartInstanceRef) {

    const labels = categories.map(c => c.name);
    const values = categories.map(c => Number(c.total));
    const colors = categories.map(c => c.color);

    const totalSum = values.reduce((sum, x) => sum + x, 0);

    const ctx = document.getElementById(canvasId);

    // ❗ уничтожаем старый график
    if (chartInstanceRef) {
        chartInstanceRef.destroy();
    }

    const newChart = new Chart(ctx, {
        type: 'pie',
        data: {
            labels,
            datasets: [{
                data: values,
                backgroundColor: colors
            }]
        },
        options: {
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        generateLabels(chart) {
                            return chart.data.labels.map((label, i) => {

                                const value = values[i];
                                const percent = totalSum === 0
                                    ? 0
                                    : value * 100 / totalSum;

                                return {
                                    text: `${label} (${percent.toFixed(1)}%) - ${value.toFixed(2)} BYN`,
                                    fillStyle: colors[i],
                                    strokeStyle: colors[i],
                                    index: i
                                };
                            });
                        }
                    }
                }
            }
        }
    });

    return newChart;
}

document.getElementById('monthBtn').addEventListener('click', () => {

    const now = new Date();

const firstDay = new Date(now.getFullYear(),now.getMonth(),1);

document.getElementById('startDate').value =
    formatDate(firstDay);

document.getElementById('endDate').value =
    formatDate(now);

    loadStatistics();
});

document.getElementById('yearBtn').addEventListener('click', () => {

    const now = new Date();

    const firstDay = new Date(now.getFullYear(), 0, 1);

document.getElementById('startDate').value =
    formatDate(firstDay);

document.getElementById('endDate').value =
    formatDate(now);

    loadStatistics();
});

document.getElementById('allBtn').addEventListener('click', () => {

    document.getElementById('startDate').value = '';
    document.getElementById('endDate').value = '';

    loadStatistics();
});


document.getElementById('showBtn').addEventListener('click', () => {
    loadStatistics();
});