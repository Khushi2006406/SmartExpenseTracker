
// =====================================
// SMART EXPENSE TRACKER
// AWS DYNAMODB INTEGRATION
// =====================================

const API_URL = "https://638jm6951rs8hzbh.t52.lambda-web.us-east-1.on.aws/api/expenses";

// =====================================
// MONTHLY INCOME
// =====================================

let monthlyIncome =
    Number(localStorage.getItem("monthlyIncome")) || 50000;

// =====================================
// HTML ELEMENTS
// =====================================

const expenseForm = document.getElementById("expenseForm");
const transactionList = document.getElementById("transactionList");

const titleInput = document.getElementById("title");
const amountInput = document.getElementById("amount");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const paymentInput = document.getElementById("payment");

const addIncomeBtn = document.getElementById("addIncomeBtn");
const expenseSubmitBtn = expenseForm.querySelector('button[type="submit"]');

// =====================================
// FORMAT INDIAN RUPEES
// =====================================

function formatCurrency(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    }).format(amount);
}

// =====================================
// TODAY'S DATE
// =====================================

function getToday() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

dateInput.value = getToday();

// =====================================
// ADD MONTHLY INCOME
// =====================================

addIncomeBtn.addEventListener("click", function() {

    const income = prompt("Enter your monthly income:");

    if (income === null) return;

    const amount = Number(income);

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Please enter a valid income amount.");
        return;
    }

    monthlyIncome = amount;

    localStorage.setItem("monthlyIncome", monthlyIncome);

    updateDashboard();

    alert("Income added successfully!");
});

// =====================================
// EXPENSE DATA
// =====================================

let expenses = [];
let editingId = null;

// =====================================
// ESCAPE HTML
// =====================================

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// =====================================
// LOAD EXPENSES FROM AWS
// =====================================

async function loadExpenses() {

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Unable to load expenses from AWS.");
        }

        const data = await response.json();

        expenses = data.map(expense => ({
            ...expense,
            id: expense.expenseId,
            payment: expense.paymentMethod,
            amount: Number(expense.amount)
        }));

        updateDashboard();

    } catch (error) {
        console.error("Loading error:", error);

        alert(
            "Unable to connect to AWS. Please check your internet connection and try again."
        );
    }
}

// =====================================
// ADD / UPDATE EXPENSE
// =====================================

expenseForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const title = titleInput.value.trim();
    const amount = Number(amountInput.value);
    const category = categoryInput.value;
    const date = dateInput.value;
    const payment = paymentInput.value;

    if (
        !title ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !category ||
        !date ||
        !payment
    ) {
        alert("Please enter valid expense details.");
        return;
    }

    const expenseData = {
        title,
        amount,
        category,
        date,
        paymentMethod: payment
    };

    try {

        let response;

        if (editingId !== null) {

            response = await fetch(
                `${API_URL}/${encodeURIComponent(editingId)}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(expenseData)
                }
            );

        } else {

            response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(expenseData)
            });

        }

        if (!response.ok) {
            throw new Error("AWS could not save the expense.");
        }

        alert(
            editingId !== null
                ? "Expense updated successfully!"
                : "Expense added successfully!"
        );

        editingId = null;

        expenseSubmitBtn.textContent = "+ Add Expense";

        cancelButton.hidden = true;

        expenseForm.reset();

        dateInput.value = getToday();

        await loadExpenses();

    } catch (error) {

        console.error("Save error:", error);

        alert("Unable to save expense. Please try again.");

    }

});

// =====================================
// DISPLAY TRANSACTIONS
// =====================================

function displayTransactions() {

    if (expenses.length === 0) {

        transactionList.innerHTML = `
            <tr>
                <td colspan="6" style="text-align:center;">
                    No transactions found.
                </td>
            </tr>
        `;

        return;
    }

    const sortedExpenses = [...expenses].sort(
        (a, b) => b.date.localeCompare(a.date)
    );

    transactionList.innerHTML = sortedExpenses.map(expense => `

        <tr>
            <td>${escapeHTML(expense.title)}</td>

            <td>${escapeHTML(expense.category)}</td>

            <td>${escapeHTML(expense.date)}</td>

            <td>${escapeHTML(expense.payment)}</td>

            <td>${formatCurrency(expense.amount)}</td>

            <td>

                <button class="edit-btn"
                    data-action="edit"
                    data-id="${escapeHTML(expense.id)}">
                    Edit
                </button>

                <button class="delete-btn"
                    data-action="delete"
                    data-id="${escapeHTML(expense.id)}">
                    Delete
                </button>

            </td>
        </tr>

    `).join("");

}

// =====================================
// EDIT AND DELETE EXPENSES
// =====================================

transactionList.addEventListener("click", async function(event) {

    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const id = button.dataset.id;

    // DELETE EXPENSE

    if (button.dataset.action === "delete") {

        const confirmDelete = confirm(
            "Are you sure you want to delete this expense?"
        );

        if (!confirmDelete) return;

        try {

            const response = await fetch(
                `${API_URL}/${encodeURIComponent(id)}`,
                {
                    method: "DELETE"
                }
            );

            if (!response.ok) {
                throw new Error("Delete request failed.");
            }

            alert("Expense deleted successfully!");

            await loadExpenses();

        } catch (error) {

            console.error("Delete error:", error);

            alert("Unable to delete expense. Please try again.");

        }

    }

    // EDIT EXPENSE

    if (button.dataset.action === "edit") {

        const expense = expenses.find(item => item.id === id);

        if (!expense) return;

        titleInput.value = expense.title;
        amountInput.value = expense.amount;
        categoryInput.value = expense.category;
        dateInput.value = expense.date;
        paymentInput.value = expense.payment;

        editingId = id;

        expenseSubmitBtn.textContent = "Update Expense";

        cancelButton.hidden = false;

        document.getElementById("add-expense").scrollIntoView({
            behavior: "smooth"
        });

    }

});

// =====================================
// CANCEL EDIT
// =====================================

const cancelButton = document.createElement("button");

cancelButton.id = "cancelEdit";
cancelButton.type = "button";
cancelButton.className = "edit-btn";
cancelButton.textContent = "Cancel Edit";
cancelButton.hidden = true;

expenseSubmitBtn.after(cancelButton);

cancelButton.addEventListener("click", function() {

    editingId = null;

    expenseForm.reset();

    dateInput.value = getToday();

    expenseSubmitBtn.textContent = "+ Add Expense";

    cancelButton.hidden = true;

});

// =====================================
// UPDATE DASHBOARD
// =====================================

function updateDashboard() {

    const totalExpenses = expenses.reduce(
        (total, expense) => total + expense.amount,
        0
    );

    const currentDate = new Date();

    const currentMonth = currentDate.getMonth();
    const currentYear = currentDate.getFullYear();

    const monthlyExpenses = expenses
        .filter(expense => {

            const expenseDate = new Date(expense.date + "T00:00:00");

            return (
                expenseDate.getMonth() === currentMonth &&
                expenseDate.getFullYear() === currentYear
            );

        })
        .reduce((total, expense) => total + expense.amount, 0);

    const balance = monthlyIncome - monthlyExpenses;

    document.getElementById("totalIncome").textContent =
        formatCurrency(monthlyIncome);

    document.getElementById("totalExpenses").textContent =
        formatCurrency(totalExpenses);

    document.getElementById("balance").textContent =
        formatCurrency(balance);

    document.getElementById("transactionCount").textContent =
        expenses.length;

    displayTransactions();

    updateCharts();

}

// =====================================
// CATEGORY AND MONTHLY CHARTS
// =====================================

let categoryChart = null;
let monthlyChart = null;

function updateCharts() {

    if (typeof Chart === "undefined") {

        console.error("Chart.js could not be loaded.");

        return;
    }

    const categories = [
        "Food",
        "Travel",
        "Bills",
        "Shopping",
        "Other"
    ];

    const categoryTotals = categories.map(category =>

        expenses
            .filter(expense => expense.category === category)
            .reduce((total, expense) => total + expense.amount, 0)

    );

    if (categoryChart) {
        categoryChart.destroy();
    }

    categoryChart = new Chart(
        document.getElementById("categoryChart"),
        {
            type: "doughnut",

            data: {
                labels: categories,

                datasets: [{
                    data: categoryTotals,

                    backgroundColor: [
                        "#2563eb",
                        "#06b6d4",
                        "#f59e0b",
                        "#8b5cf6",
                        "#10b981"
                    ],

                    borderWidth: 2
                }]
            },

            options: {
                responsive: true,

                maintainAspectRatio: true,

                plugins: {
                    legend: {
                        position: "bottom"
                    }
                }
            }
        }
    );

    // MONTHLY CHART

    const months = [];
    const monthlyTotals = [];

    for (let i = 5; i >= 0; i--) {

        const date = new Date(
            new Date().getFullYear(),
            new Date().getMonth() - i,
            1
        );

        const month = date.getMonth();
        const year = date.getFullYear();

        months.push(
            date.toLocaleString("en-IN", {
                month: "short"
            })
        );

        const total = expenses
            .filter(expense => {

                const expenseDate = new Date(
                    expense.date + "T00:00:00"
                );

                return (
                    expenseDate.getMonth() === month &&
                    expenseDate.getFullYear() === year
                );

            })
            .reduce((sum, expense) => sum + expense.amount, 0);

        monthlyTotals.push(total);

    }

    if (monthlyChart) {
        monthlyChart.destroy();
    }

    monthlyChart = new Chart(
        document.getElementById("monthlyChart"),
        {
            type: "bar",

            data: {
                labels: months,

                datasets: [{
                    label: "Expenses (₹)",

                    data: monthlyTotals,

                    backgroundColor: "#2563eb",

                    borderRadius: 6
                }]
            },

            options: {
                responsive: true,

                maintainAspectRatio: true,

                plugins: {
                    legend: {
                        display: false
                    }
                },

                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        }
    );

}

// =====================================
// LOGIN AND SIGNUP
// DEMO ONLY - LOCAL STORAGE
// =====================================

(function () {

    const style = document.createElement("style");

    style.textContent = `

        #authScreen {
            position: fixed;
            inset: 0;
            z-index: 9999;
            background: #f3f6fb;
            display: flex;
            align-items: center;
            justify-content: center;
            font-family: Arial, sans-serif;
        }

        .auth-box {
            background: white !important;
            padding: 50px !important;
            width: 520px !important;
            max-width: 95vw !important;
            min-height: 400px !important;
            border-radius: 18px !important;
            box-shadow: 0 10px 35px rgba(22, 59, 114, 0.15) !important;
        }

        .auth-box h2 {
            color: #163b72;
            text-align: center;
        }

        .auth-box input {
            width: 100%;
            padding: 12px;
            margin: 8px 0;
            box-sizing: border-box;
            border: 1px solid #ccc;
            border-radius: 6px;
        }

        .auth-box button {
            width: 100%;
            padding: 12px;
            margin-top: 12px;
            background: #163b72;
            color: white;
            border: 0;
            border-radius: 6px;
            cursor: pointer;
        }

        .auth-box p {
            text-align: center;
            font-size: 14px;
        }

        .auth-box a {
            color: #163b72;
            cursor: pointer;
        }

        #authMessage {
            color: red;
        }

    `;

    document.head.appendChild(style);

    const screen = document.createElement("div");

    screen.id = "authScreen";

    screen.innerHTML = `

        <div class="auth-box">

            <h2 id="authTitle">Login</h2>

            <div id="nameField" hidden>
                <input id="authName" placeholder="Full Name">
            </div>

            <input id="authEmail"
                type="email"
                placeholder="Email">

            <input id="authPassword"
                type="password"
                placeholder="Password">

            <p id="authMessage"></p>

            <button id="authSubmit">Login</button>

            <p id="authSwitch">
                Don't have an account?
                <a href="#" id="switchMode">Sign Up</a>
            </p>

        </div>

    `;

    document.body.appendChild(screen);

    let signupMode = false;

    // SWITCH LOGIN / SIGNUP

    function setAuthMode(isSignup) {

        signupMode = isSignup;

        document.getElementById("authTitle").textContent =
            signupMode ? "Create Account" : "Login";

        document.getElementById("nameField").hidden =
            !signupMode;

        document.getElementById("authSubmit").textContent =
            signupMode ? "Sign Up" : "Login";

        document.getElementById("authSwitch").innerHTML =
            signupMode
                ? 'Already have an account? <a href="#" id="switchMode">Login</a>'
                : 'Don\'t have an account? <a href="#" id="switchMode">Sign Up</a>';

        document.getElementById("authMessage").textContent = "";

        document.getElementById("authMessage").style.color = "red";

    }

    document.getElementById("authSwitch").addEventListener(
        "click",
        function(event) {

            if (event.target.id === "switchMode") {

                event.preventDefault();

                setAuthMode(!signupMode);

            }

        }
    );

    // LOGIN AND SIGNUP

    document.getElementById("authSubmit").addEventListener(
        "click",
        function() {

            const name = document.getElementById("authName")
                .value.trim();

            const email = document.getElementById("authEmail")
                .value.trim().toLowerCase();

            const password = document.getElementById("authPassword")
                .value;

            const message = document.getElementById("authMessage");

            if (!email || !password || (signupMode && !name)) {

                message.textContent = "Please fill all fields.";

                return;
            }

            if (password.length < 6) {

                message.textContent =
                    "Password must contain at least 6 characters.";

                return;
            }

            let users = [];

            try {

                users = JSON.parse(
                    localStorage.getItem("demoUsers") || "[]"
                );

            } catch (error) {

                users = [];

            }

            // SIGNUP

            if (signupMode) {

                const existingUser = users.find(
                    user => user.email === email
                );

                if (existingUser) {

                    message.textContent =
                        "Email already registered. Please login.";

                    return;
                }

                users.push({
                    name: name,
                    email: email,
                    password: password
                });

                localStorage.setItem(
                    "demoUsers",
                    JSON.stringify(users)
                );

                setAuthMode(false);

                message.style.color = "green";

                message.textContent =
                    "Signup successful! Please login.";

                document.getElementById("authPassword").value = "";

                return;
            }

            // LOGIN

            const user = users.find(
                user =>
                    user.email === email &&
                    user.password === password
            );

            if (!user) {

                message.textContent =
                    "Invalid email or password.";

                return;
            }

            localStorage.setItem(
                "demoLoggedInUser",
                user.name
            );

            screen.remove();

            alert("Welcome, " + user.name + "!");

        }
    );

})();

// =====================================
// INITIALIZE APPLICATION
// =====================================

loadExpenses();

console.log("Smart Expense Tracker is ready!");

