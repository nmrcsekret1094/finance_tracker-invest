let selectedDeleteId = null;
let categoriesCache = [];

// ===============================
// 1. ЗАГРУЗКА
// ===============================
async function loadCategories() {
    try {
        const res = await fetch('/api/categories');
        const result = await res.json();

        const categories = result.data || result;

        categoriesCache = categories;

        renderCategories(categories);

    } catch (err) {
        console.error(err);
    }
}

// ===============================
// 2. РЕНДЕР
// ===============================
function renderCategories(categories) {
    const container = document.getElementById('categories-container');
    container.innerHTML = '';

    categories.forEach(cat => {
        container.innerHTML += `
        <div class="category-row row align-items-center py-3 mb-3">

            <div class="col-3">
                <select class="form-select form-select-sm"
                        id="type-${cat.id}">
                    <option value="income" ${cat.type === 'income' ? 'selected' : ''}>Доход</option>
                    <option value="expense" ${cat.type === 'expense' ? 'selected' : ''}>Расход</option>
                </select>
            </div>

            <div class="col-5">
                <input class="form-control form-control-sm"
                       id="name-${cat.id}"
                       value="${cat.name}">
            </div>

            <div class="col-2 text-end">
                <button class="btn btn-success btn-sm"
                        onclick="saveCategory(${cat.id})">
                    <i class="bi bi-check-lg"></i>
                </button>
            </div>

            <div class="col-2 text-end">
                <button class="btn btn-danger btn-sm"
                        onclick="deleteCategory(${cat.id})">
                    <i class="bi bi-trash"></i>
                </button>
            </div>

        </div>`;
    });
}

// ===============================
// 3. СОХРАНЕНИЕ
// ===============================
async function saveCategory(id) {

    const name = document.getElementById(`name-${id}`).value.trim();
    const type = document.getElementById(`type-${id}`).value;

    if (!name) return alert("Название пустое");

    const res = await fetch(`/api/categories/${id}`, {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
            category_name: name,
            transaction_type: type
        })
    });

    if (!res.ok) {
        const err = await res.json();
        alert(err.detail);
        return;
    }

    loadCategories();
}

// ===============================
// 4. УДАЛЕНИЕ (ОТКРЫТИЕ МОДАЛКИ)
// ===============================
async function deleteCategory(id) {

    selectedDeleteId = id;

    const cat = categoriesCache.find(c => c.id === id);
    if (!cat) return;

    document.getElementById('deleteCategoryName').innerText = cat.name;

    let count = 0;

    try {
        const res = await fetch(`/api/categories/${id}/count`);
        const data = await res.json();
        count = data.count ?? data.cnt ?? 0;
    } catch (e) {
        count = 0;
    }

    document.getElementById('transactionsCount').innerText = count;

    const moveBlock = document.getElementById('moveBlock');
const moveBtn = document.getElementById('moveDeleteBtn');
const deleteAllBtn = document.getElementById('deleteAllBtn');
const select = document.getElementById('moveCategorySelect');


    select.innerHTML = '';

    categoriesCache
        .filter(c => c.id !== id)
        .forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = `${c.type === 'income' ? 'Доход' : 'Расход'} - ${c.name}`;
            select.appendChild(opt);
        });

    // 👇 ВАЖНО: логика UI
    if (count === 0) {
    // ❌ нет транзакций → упрощаем UI

    moveBlock.style.display = 'none';

    moveBtn.textContent = 'Удалить';
    deleteAllBtn.style.display = 'none';

} else {
    // ✔ есть транзакции → полный режим

    moveBlock.style.display = 'block';

    moveBtn.textContent = 'Перенести и удалить';
    deleteAllBtn.style.display = 'inline-block';
}

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById('deleteCategoryModal')
    ).show();
}

// ===============================
// 5. ПЕРЕНОС + УДАЛЕНИЕ
// ===============================
document.getElementById('moveDeleteBtn').addEventListener('click', async () => {

    if (!selectedDeleteId) return;

    const moveId = document.getElementById('moveCategorySelect').value;

    const res = await fetch(`/api/categories/${selectedDeleteId}/move`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ move_id: Number(moveId) })
    });

    if (!res.ok) {
        const err = await res.json();
        alert(err.detail);
        return;
    }

    bootstrap.Modal.getInstance(
        document.getElementById('deleteCategoryModal')
    ).hide();

    loadCategories();
});

// ===============================
// 6. УДАЛИТЬ ВСЁ
// ===============================
document.getElementById('deleteAllBtn').addEventListener('click', async () => {

    if (!selectedDeleteId) return;

    const res = await fetch(`/api/categories/${selectedDeleteId}`, {
        method: 'DELETE'
    });

    if (!res.ok) {
        const err = await res.json();
        alert(err.detail);
        return;
    }

    bootstrap.Modal.getInstance(
        document.getElementById('deleteCategoryModal')
    ).hide();

    loadCategories();
});

// ===============================
// INIT
// ===============================
document.addEventListener('DOMContentLoaded', loadCategories);

// глобальные функции (ВАЖНО)
window.deleteCategory = deleteCategory;
window.saveCategory = saveCategory;