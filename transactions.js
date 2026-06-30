function formatDateLabel(dateString) {
    const options = { day: 'numeric', month: 'long', year: 'numeric' };
    return new Date(dateString).toLocaleDateString('ru-RU', options);
}
let allTransactions = [];
function fetchTransactions() {
    fetch('/api/transactions')
        .then(res => res.json())
        .then(data => {

            allTransactions = data;
            const transactions = data;

            if (!Array.isArray(transactions)) {
                console.error('Ошибка формата:', data);
                return;
            }

            renderTransactions(transactions);
        })
        .catch(err => {
            console.error(err);
        });
}

function renderTransactions(transactions) {
    const container = document.getElementById('transactions-container');
    container.innerHTML = '';

    const grouped = {};

    const today = new Date();
    const todayStr =
        `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;

    transactions.forEach(t => {
        if (!grouped[t.date]) grouped[t.date] = [];
        grouped[t.date].push(t);
    });

    if (!grouped[todayStr]) grouped[todayStr] = [];

    const dates = Object.keys(grouped).sort((a,b) => new Date(b) - new Date(a));

    dates.forEach((date, idx) => {

        const list = grouped[date];
        const id = `c${idx}`;

        let rows = '';

        list.forEach(t => {

            const typeClass = t.type === 'income' ? 'type-income' : 'type-expense';
            const typeText = t.type === 'income' ? 'Доход' : 'Расход';

            rows += `
<div class="row align-items-center py-2 border-bottom transaction-row px-5">

    <div class="col-2 text-end">
        <span class="${typeClass}">
            ${typeText}
        </span>
    </div>

    <div class="col-3 text-center">
        <span class="category-badge"
              style="background:${t.color || '#6c757d'}">
            ${t.name || 'Разное'}
        </span>
    </div>

    <div class="col-3 text-end fw-bold">
        ${Number(t.amount).toFixed(2)} BYN
    </div>

    <div class="col-2 text-end">

        <button class="btn btn-sm btn-link text-warning p-0"
        onclick="editTransaction(${t.id})">
            <i class="bi bi-pencil-square"></i>
        </button>

        <button class="btn btn-sm btn-link text-danger p-0 ms-2"
         onclick="deleteTransaction(${t.id})">
            <i class="bi bi-trash"></i>
        </button>
    </div>

</div>
`;
        });

        container.innerHTML += `
        <div class="card border-0 shadow-sm mb-3">

            <div class="card-body d-flex justify-content-between align-items-center">

                <div class="d-flex align-items-center">
                    <button class="accordion-button-custom me-3"
                            data-bs-toggle="collapse"
                            data-bs-target="#${id}">
                        <i class="bi bi-chevron-down arrow-icon"></i>
                    </button>

                    <h5 class="m-0 fw-bold">
                        ${formatDateLabel(date)}
                    </h5>
                </div>

                <button class="btn btn-primary btn-sm rounded-circle"
        onclick="openModal('${date}')"
        style="width:35px;height:35px;">
                    <i class="bi bi-plus"></i>
                </button>

            </div>


            <div class="collapse show" id="${id}">
    ${rows}
</div>
        </div>
        `;
    });
}

function openModal(date) {

    editingId = null;

    document.getElementById('type').value = 'expense';
    document.getElementById('category').value = '';
    document.getElementById('amount').value = '';
    document.getElementById('date').value = date;

    document.getElementById('saveBtn').innerText = 'Добавить';
    document.getElementById('modalTitle').innerText = 'Новая транзакция';

    updateCategoryList();

    new bootstrap.Modal(
        document.getElementById('transactionModal')
    ).show();
}
let allCategories = [];
async function loadCategories() {

    const res = await fetch('/api/categories');
    allCategories = await res.json();

    updateCategoryList();
}

function updateCategoryList() {

    const type = document.getElementById('type').value;

    const datalist = document.getElementById('categoriesList');
    datalist.innerHTML = '';

    allCategories
        .filter(c => c.type === type)
        .forEach(c => {

            const option = document.createElement('option');
            option.value = c.name;

            datalist.appendChild(option);

        });
}
let editingId = null;
function editTransaction(id) {

    const t = allTransactions.find(x => x.id === id);
    if (!t) return;

    editingId = id;
    document.getElementById('saveBtn').innerText = 'Обновить';
    document.getElementById('modalTitle').innerText = 'Редактирование транзакции';
    document.getElementById('type').value = t.type;
    document.getElementById('category').value = t.name;
    document.getElementById('amount').value = t.amount;
    document.getElementById('date').value = t.date;

    updateCategoryList();

    const modal = new bootstrap.Modal(
        document.getElementById('transactionModal')
    );

    modal.show();
}
async function deleteTransaction(id) {

    if (!confirm("Удалить транзакцию?")) {
        return;
    }

    try {

        const res = await fetch(`/api/transactions/${id}`, {
            method: 'DELETE'
        });

        if (!res.ok) {
            console.error(await res.json());
            return;
        }

        fetchTransactions();

    }
    catch (err) {
        console.error(err);
    }
}

document.getElementById('saveBtn').addEventListener('click', async () => {

    const type = document.getElementById('type').value;
    const category = document.getElementById('category').value.trim();
    const amount = document.getElementById('amount').value;
    let date = document.getElementById('date').value;

    if (!category || !amount) {
        alert("Заполни все поля");
        return;
    }
    if (!date) {
    const today = new Date();
    date = today.toISOString().split('T')[0];
    }
    if (amount <= 0) {
        alert("Сумма должна быть больше 0");
        return;
    }

    const data = {
        transaction_type: type,
        category_name: category,
        amount: Number(amount),
        date: date
    };

    try {
        let url = '/api/transactions';
        let method = 'POST';

        if (editingId !== null) {
            url = `/api/transactions/${editingId}`;
            method = 'PUT';}

        const res = await fetch(url, {
        method: method,
        headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });

        const result = await res.json();

        if (!res.ok) {
            console.error(result);
            return;
        }

        // закрыть модалку
        const modalEl = document.getElementById('transactionModal');
        bootstrap.Modal.getInstance(modalEl).hide();

        document.getElementById('category').value = '';
        document.getElementById('amount').value = '';
        document.getElementById('date').value = '';

        editingId = null;
        document.getElementById('saveBtn').innerText = 'Добавить';
        document.getElementById('modalTitle').innerText = 'Новая транзакция';
        fetchTransactions();

    } catch (err) {
        console.error(err);
    }
});
document.getElementById('type')
.addEventListener('change', () => {

    document.getElementById('category').value = '';

    updateCategoryList();

});
document.addEventListener('DOMContentLoaded', () => {
    fetchTransactions();
    loadCategories();
});