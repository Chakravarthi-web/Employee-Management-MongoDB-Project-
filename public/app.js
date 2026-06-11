const apiBase = '/api/employees';

const employeeForm = document.getElementById('employeeForm');
const formTitle = document.getElementById('formTitle');
const formHint = document.getElementById('formHint');
const employeeIdInput = document.getElementById('employeeId');
const nameInput = document.getElementById('name');
const departmentInput = document.getElementById('department');
const salaryInput = document.getElementById('salary');
const submitBtn = document.getElementById('submitBtn');
const resetBtn = document.getElementById('resetBtn');
const refreshBtn = document.getElementById('refreshBtn');
const searchInput = document.getElementById('searchInput');
const employeeTable = document.getElementById('employeeTable');
const emptyState = document.getElementById('emptyState');
const statusMessage = document.getElementById('statusMessage');
const departmentList = document.getElementById('departmentList');
const totalEmployees = document.getElementById('totalEmployees');
const topDepartment = document.getElementById('topDepartment');
const topDepartmentCount = document.getElementById('topDepartmentCount');
const averageSalary = document.getElementById('averageSalary');

let employees = [];
let searchTerm = '';

function setStatus(message, isError = false) {
    statusMessage.textContent = message;
    statusMessage.style.color = isError ? '#fb7185' : '#91a4bf';
}

function money(value) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
    }).format(Number(value || 0));
}

function clearForm() {
    employeeIdInput.value = '';
    employeeForm.reset();
    formTitle.textContent = 'Add employee';
    submitBtn.textContent = 'Save employee';
    formHint.textContent = 'Create a new record or select Edit on an existing employee.';
}

function startEdit(employee) {
    employeeIdInput.value = employee.employeeId;
    nameInput.value = employee.name || '';
    departmentInput.value = employee.department || '';
    salaryInput.value = employee.salary ?? '';
    formTitle.textContent = `Edit employee #${employee.employeeId}`;
    submitBtn.textContent = 'Update employee';
    formHint.textContent = 'Update the fields and save to persist the changes.';
    nameInput.focus();
}

async function loadEmployees() {
    setStatus('Loading employee data...');
    const response = await fetch(apiBase);

    if (!response.ok) {
        throw new Error('Failed to load employees');
    }

    employees = await response.json();
}

async function loadDepartmentSummary() {
    try {
        const response = await fetch(`${apiBase}/department-count`);

        if (!response.ok) {
            throw new Error('Failed to load department summary');
        }

        return await response.json();
    } catch (error) {
        console.error(error);
        return [];
    }
}

function filteredEmployees() {
    const term = searchTerm.trim().toLowerCase();

    if (!term) {
        return employees;
    }

    return employees.filter((employee) => {
        return [employee.name, employee.department, String(employee.employeeId)]
            .join(' ')
            .toLowerCase()
            .includes(term);
    });
}

function renderStats() {
    const list = filteredEmployees();
    const departments = new Map();

    list.forEach((employee) => {
        departments.set(employee.department, (departments.get(employee.department) || 0) + 1);
    });

    const totalSalary = list.reduce((sum, employee) => sum + Number(employee.salary || 0), 0);
    const average = list.length ? totalSalary / list.length : 0;
    const topEntry = [...departments.entries()].sort((a, b) => b[1] - a[1])[0];

    totalEmployees.textContent = String(list.length);
    averageSalary.textContent = money(average);

    if (topEntry) {
        topDepartment.textContent = topEntry[0];
        topDepartmentCount.textContent = `${topEntry[1]} employee${topEntry[1] === 1 ? '' : 's'}`;
    } else {
        topDepartment.textContent = '-';
        topDepartmentCount.textContent = 'No data yet';
    }
}

function renderDepartments(summary) {
    if (!summary.length) {
        departmentList.innerHTML = '<div class="department-row"><strong>No department data yet</strong><small>Add employees to see the summary.</small></div>';
        return;
    }

    const total = summary.reduce((sum, item) => sum + item.totalEmployees, 0) || 1;

    departmentList.innerHTML = summary
        .sort((a, b) => b.totalEmployees - a.totalEmployees)
        .map((item) => {
            const width = Math.max(8, Math.round((item.totalEmployees / total) * 100));

            return `
                <div class="department-row">
                    <div>
                        <strong>${item._id || 'Unassigned'}</strong>
                        <small>${item.totalEmployees} employee${item.totalEmployees === 1 ? '' : 's'}</small>
                    </div>
                    <div class="department-track" aria-hidden="true">
                        <span style="width: ${width}%"></span>
                    </div>
                </div>
            `;
        })
        .join('');
}

function renderTable() {
    const list = filteredEmployees();
    employeeTable.innerHTML = list
        .map((employee) => `
            <tr>
                <td>#${employee.employeeId}</td>
                <td>${employee.name}</td>
                <td>${employee.department}</td>
                <td>${money(employee.salary)}</td>
                <td>
                    <div class="row-actions">
                        <button class="action-btn" type="button" data-action="edit" data-id="${employee.employeeId}">Edit</button>
                        <button class="action-btn danger" type="button" data-action="delete" data-id="${employee.employeeId}">Delete</button>
                    </div>
                </td>
            </tr>
        `)
        .join('');

    emptyState.classList.toggle('hidden', list.length !== 0);
    renderStats();
}

async function refreshData(message = 'Dashboard refreshed.') {
    await loadEmployees();
    renderTable();
    renderDepartments(await loadDepartmentSummary());
    setStatus(message);
}

employeeForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const payload = {
        name: nameInput.value.trim(),
        department: departmentInput.value.trim(),
        salary: Number(salaryInput.value),
    };

    const isEditing = Boolean(employeeIdInput.value);
    const endpoint = isEditing ? `${apiBase}/${employeeIdInput.value}` : apiBase;
    const method = isEditing ? 'PUT' : 'POST';

    try {
        submitBtn.disabled = true;
        setStatus(isEditing ? 'Updating employee...' : 'Saving employee...');

        const response = await fetch(endpoint, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.message || 'Request failed');
        }

        clearForm();
        await refreshData(isEditing ? 'Employee updated successfully.' : 'Employee created successfully.');
    } catch (error) {
        console.error(error);
        setStatus(error.message, true);
    } finally {
        submitBtn.disabled = false;
    }
});

employeeTable.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-action]');

    if (!button) {
        return;
    }

    const id = button.dataset.id;
    const action = button.dataset.action;
    const employee = employees.find((item) => String(item.employeeId) === String(id));

    if (action === 'edit' && employee) {
        startEdit(employee);
        return;
    }

    if (action === 'delete') {
        const confirmed = window.confirm(`Delete employee #${id}?`);

        if (!confirmed) {
            return;
        }

        try {
            setStatus('Deleting employee...');
            const response = await fetch(`${apiBase}/${id}`, { method: 'DELETE' });

            if (!response.ok) {
                throw new Error('Delete request failed');
            }

            clearForm();
            await refreshData('Employee deleted successfully.');
        } catch (error) {
            console.error(error);
            setStatus(error.message, true);
        }
    }
});

searchInput.addEventListener('input', () => {
    searchTerm = searchInput.value;
    renderTable();
});

resetBtn.addEventListener('click', clearForm);
refreshBtn.addEventListener('click', () => refreshData());

(async function init() {
    try {
        await refreshData('Connected to the employee API.');
    } catch (error) {
        console.error(error);
        setStatus('Unable to load employee data. Make sure the server and MongoDB are running.', true);
        emptyState.classList.remove('hidden');
        emptyState.innerHTML = '<h4>Unable to load records</h4><p>Check the API connection and refresh the page.</p>';
    }
})();