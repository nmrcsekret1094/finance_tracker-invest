    let stocks = {};

    async function loadStocks() {

        const res = await fetch('/api/stocks');
        stocks = await res.json();

        renderStocks();
    }
    let tickers = [];

    async function loadTickers() {
        const res = await fetch('/api/tickers');
        tickers = await res.json();

        fillTickers();
    }

    function renderStocks() {

        const container = document.getElementById('stocksContainer');

        container.innerHTML = '';

        for (const ticker in stocks) {

            const stock = stocks[ticker];

            const positive = Number(stock.profit_loss) >= 0;

            container.innerHTML += `

    <div class="card stock-card mb-3">

    <div class="card-body stock-header">

    <div class="row align-items-center">

    <div class="col-2">

    <h3 class="d-flex align-items-center mb-0">

    <button
        class="btn p-0 border-0 bg-transparent accordion-button-custom collapsed me-2"
        type="button"
        data-bs-toggle="collapse"
        data-bs-target="#${ticker}">

        <i class="bi bi-chevron-right arrow-icon"></i>

    </button>

    ${ticker}

    </h3>

    </div>

    <div class="col text-center">

    ${stock.avg_price} ₽

    </div>

    <div class="col text-center">

    ${stock.price} ₽

    </div>

    <div class="col text-center">

    ${stock.total_value} ₽

    <br>

    ${stock.total_quantity} шт

    </div>

    <div class="col text-center ${positive ? 'profit' : 'loss'}">

    ${positive ? '+' : ''}${stock.profit_loss} ₽

    <br>

    ${positive ? '+' : ''}${stock.profit_loss_percent}%

    </div>

    <div class="col text-end">

    <button
        class="btn btn-outline-danger"
        onclick="openSellModal('${ticker}')">
        Продать
    </button>

    </div>

    </div>

    </div>

    <div class="collapse" id="${ticker}">

    <div class="card-body">

    <table class="table">

    <thead>

    <tr>

    <th>Тип</th>
    <th>Цена</th>
    <th>Количество</th>

    <th></th>

    </tr>

    </thead>

    <tbody>

    ${stock.operations.map(op=>`

    <tr>

    <td>${op.type === 'buy' ? 'Покупка' : 'Продажа'}</td>

    <td>${op.price}</td>

    <td>${op.quantity}</td>



    <td>

    <button
    class="btn btn-sm btn-link text-warning"
    onclick="editOperation(${op.id},
                       '${ticker}',
                       '${op.type}',
                       ${op.quantity},
                       ${op.price},
                       '${op.date}')">

    <i class="bi bi-pencil-square"></i>

</button>

    <button
    class="btn btn-sm btn-link text-danger"
    onclick="deleteOperation(${op.id})">

    <i class="bi bi-trash"></i>

</button>

    </td>

    </tr>

    `).join('')}

    </tbody>

    </table>

    </div>

    </div>

    </div>

    `;

       }
document.querySelectorAll('.collapse').forEach(collapse => {

    const icon = collapse.previousElementSibling.querySelector('.arrow-icon');

    collapse.addEventListener('show.bs.collapse', () => {
    icon.style.transform = 'rotate(90deg)';
});

collapse.addEventListener('hide.bs.collapse', () => {
    icon.style.transform = 'rotate(0deg)';
});

});
    }

    function fillTickers() {

        const select = document.getElementById('ticker');
        select.innerHTML = '';

        tickers.forEach(ticker => {

            select.innerHTML += `
                <option value="${ticker}">
                    ${ticker}
                </option>
            `;

        });

    }
    let operationType = 'buy';
    let editingId = null;
    document.getElementById('refreshBtn').addEventListener('click', loadStocks);

    document.addEventListener('DOMContentLoaded', () => {
        loadStocks();   // портфель пользователя
        loadTickers();  // все возможные акции
    });

    document.getElementById('buyModal').addEventListener('hidden.bs.modal', () => {
    editingId = null;
    operationType = 'buy';

    document.getElementById('modalTitle').innerText = 'Новая покупка';
    document.getElementById('buyBtn').innerText = 'Добавить покупку';

    document.getElementById('ticker').disabled = false;

    document.getElementById('quantity').value = '';
    document.getElementById('price').value = '';
    document.getElementById('date').value = '';

});
    document.getElementById('buyBtn').addEventListener('click', async () => {

        const ticker = document.getElementById('ticker').value;
        const quantity = Number(document.getElementById('quantity').value);
        const price = Number(document.getElementById('price').value);
        let date = document.getElementById('date').value;

        if (!ticker || !quantity || !price) {
            alert('Заполните все поля');
            return;
        }
        if (!date) {
        const today = new Date();
        date = today.toISOString().split('T')[0];
        }
        if (price <= 0) {
            alert("Значение должна быть больше 0");
            return;
        }

        let res;

if (editingId !== null) {

    res = await fetch(`/api/stocks/${editingId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            quantity,
            price,
            date
        })
    });

} else {

    res = await fetch('/api/stocks', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            ticker,
            type: operationType,
            quantity,
            price,
            date
        })
    });

}bootstrap.Modal.getInstance(
    document.getElementById('buyModal')
).hide();

loadStocks();
    });
    window.editOperation = function(id, ticker, type, quantity, price, date) {

    editingId = id;
    operationType = type;

    document.getElementById('ticker').value = ticker;
    document.getElementById('ticker').disabled = true;

    document.getElementById('quantity').value = quantity;
    document.getElementById('price').value = price;
    document.getElementById('date').value = date;

    document.getElementById('modalTitle').innerText =
        type === 'buy' ? 'Редактирование покупки' : 'Редактирование продажи';

    document.getElementById('buyBtn').innerText = 'Сохранить';

    new bootstrap.Modal(document.getElementById('buyModal')).show();

}
    window.openSellModal = function(ticker) {

        operationType = 'sell';

document.getElementById('modalTitle').innerText = 'Новая продажа';
document.getElementById('buyBtn').innerText = 'Продать';

document.getElementById('ticker').value = ticker;
document.getElementById('ticker').disabled = true;

new bootstrap.Modal(
    document.getElementById('buyModal')
).show();

    };

window.deleteOperation = async function(id) {

    if (!confirm('Удалить операцию?')) {
        return;
    }

    const res = await fetch(`/api/stocks/${id}`, {
        method: 'DELETE'
    });

    if (!res.ok) {

        const err = await res.json();
        alert(err.detail);
        return;

    }

    loadStocks();

}