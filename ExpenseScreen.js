import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Button,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

// Get todays date as "YYYY-MM-DD"
function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Check if date is in this week
function isThisWeek(dateString) {
  const expenseDate = new Date(dateString);
  const today = new Date();
  
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  startOfWeek.setHours(0, 0, 0, 0);
  
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 7);
  
  return expenseDate >= startOfWeek && expenseDate < endOfWeek;
}

// Check if date is in this month
function isThisMonth(dateString) {
  const expenseDate = new Date(dateString);
  const today = new Date();
  
  return (
    expenseDate.getFullYear() === today.getFullYear() &&
    expenseDate.getMonth() === today.getMonth()
  );
}

export default function ExpenseScreen() {
  const db = useSQLiteContext();

  const [allExpenses, setAllExpenses] = useState([]);

  const [amountInput, setAmountInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [dateInput, setDateInput] = useState(getTodayDate());

  const [editingId, setEditingId] = useState(null);

  // Filter
  const [currentFilter, setCurrentFilter] = useState('ALL');

  // Load all expenses from database
  async function loadExpenses() {
    const rows = await db.getAllAsync('SELECT * FROM expenses ORDER BY id DESC;');
    setAllExpenses(rows);
  }

  // Clear all input fields
  function clearInputs() {
    setAmountInput('');
    setCategoryInput('');
    setNoteInput('');
    setDateInput(getTodayDate());
    setEditingId(null);
  }

  // Add a new expense
  async function addExpense() {
    const amount = parseFloat(amountInput);
    
    // Check if amount is valid
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    
    // Check if category is filled
    if (!categoryInput.trim()) {
      Alert.alert('Error', 'Please enter a category');
      return;
    }
    
    // Add to database
    await db.runAsync(
      'INSERT INTO expenses (amount, category, note, date) VALUES (?, ?, ?, ?);',
      [amount, categoryInput.trim(), noteInput.trim(), dateInput]
    );
    
    clearInputs();
    loadExpenses();
  }

  // Editing an expense
  function startEdit(expense) {
    setEditingId(expense.id);
    setAmountInput(String(expense.amount));
    setCategoryInput(expense.category);
    setNoteInput(expense.note || '');
    setDateInput(expense.date);
  }

  // Save edited expense
  async function saveEdit() {
    const amount = parseFloat(amountInput);
    
    // Check if amount is valid
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    
    // Check if category is filled
    if (!categoryInput.trim()) {
      Alert.alert('Error', 'Please enter a category');
      return;
    }
    
    // Update in database
    await db.runAsync(
      'UPDATE expenses SET amount = ?, category = ?, note = ?, date = ? WHERE id = ?;',
      [amount, categoryInput.trim(), noteInput.trim(), dateInput, editingId]
    );
    
    clearInputs();
    loadExpenses();
  }

  // Delete an expense
  async function deleteExpense(id) {
    await db.runAsync('DELETE FROM expenses WHERE id = ?;', [id]);
    loadExpenses();
  }

  // Filter expenses based on selected filter
  let expensesToShow = allExpenses;
  
  if (currentFilter === 'WEEK') {
    expensesToShow = allExpenses.filter(exp => exp.date && isThisWeek(exp.date));
  } else if (currentFilter === 'MONTH') {
    expensesToShow = allExpenses.filter(exp => exp.date && isThisMonth(exp.date));
  }

  // Calculate total spending
  let totalSpending = 0;
  for (let expense of expensesToShow) {
    totalSpending += expense.amount;
  }

  // Calculate spending by category
  const categoryTotals = {};
  for (let expense of expensesToShow) {
    const cat = expense.category;
    if (categoryTotals[cat]) {
      categoryTotals[cat] += expense.amount;
    } else {
      categoryTotals[cat] = expense.amount;
    }
  }

  // Set up database when app starts and check if it exists already
  useEffect(() => {
    async function setupDatabase() {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS expenses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          amount REAL NOT NULL,
          category TEXT NOT NULL,
          note TEXT,
          date TEXT NOT NULL
        );
      `);
      
      loadExpenses();
    }
    
    setupDatabase();
  }, []);

  // Render one expense row
  function renderExpense({item}) {
    return (
      <TouchableOpacity
        style={styles.expenseRow}
        onPress={() => startEdit(item)}
      >
        <View style={{flex: 1}}>
          <Text style={styles.expenseAmount}>
            ${item.amount.toFixed(2)}
          </Text>
          <Text style={styles.expenseCategory}>{item.category}</Text>
          <Text style={styles.expenseDate}>{item.date}</Text>
          {item.note ? (
            <Text style={styles.expenseNote}>{item.note}</Text>
          ) : null}
        </View>
        
        <TouchableOpacity onPress={() => deleteExpense(item.id)}>
          <Text style={styles.deleteButton}>✕</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Student Expense Tracker</Text>

      {/* Filter Buttons */}
      <View style={styles.filterRow}>
        <TouchableOpacity onPress={() => setCurrentFilter('ALL')}>
          <Text style={currentFilter === 'ALL' ? styles.filterActive : styles.filter}>
            All
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity onPress={() => setCurrentFilter('WEEK')}>
          <Text style={currentFilter === 'WEEK' ? styles.filterActive : styles.filter}>
            This Week
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity onPress={() => setCurrentFilter('MONTH')}>
          <Text style={currentFilter === 'MONTH' ? styles.filterActive : styles.filter}>
            This Month
          </Text>
        </TouchableOpacity>
      </View>

      {/* Total Spending */}
      <View style={styles.summaryBox}>
        <Text style={styles.summaryLabel}>Total Spending</Text>
        <Text style={styles.summaryTotal}>${totalSpending.toFixed(2)}</Text>
      </View>

      {/* Spending by Category */}
      <View style={styles.summaryBox}>
        <Text style={styles.summaryLabel}>By Category</Text>
        {Object.keys(categoryTotals).length === 0 ? (
          <Text style={styles.emptyText}>No expenses</Text>
        ) : (
          Object.keys(categoryTotals).map(cat => (
            <View key={cat} style={styles.categoryRow}>
              <Text style={styles.categoryName}>{cat}</Text>
              <Text style={styles.categoryAmount}>
                ${categoryTotals[cat].toFixed(2)}
              </Text>
            </View>
          ))
        )}
      </View>

      {/* Input Form */}
      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Amount (12.50)"
          placeholderTextColor="#999"
          keyboardType="numeric"
          value={amountInput}
          onChangeText={setAmountInput}
        />
        
        <TextInput
          style={styles.input}
          placeholder="Category (Food, Books, etc.)"
          placeholderTextColor="#999"
          value={categoryInput}
          onChangeText={setCategoryInput}
        />
        
        <TextInput
          style={styles.input}
          placeholder="Date (YYYY-MM-DD)"
          placeholderTextColor="#999"
          value={dateInput}
          onChangeText={setDateInput}
        />
        
        <TextInput
          style={styles.input}
          placeholder="Note (optional)"
          placeholderTextColor="#999"
          value={noteInput}
          onChangeText={setNoteInput}
        />
        
        <Button
          title={editingId ? 'Save Changes' : 'Add Expense'}
          onPress={editingId ? saveEdit : addExpense}
        />
        
        {editingId && (
          <View style={{ marginTop: 8 }}>
            <Button title="Cancel" color="#888" onPress={clearInputs} />
          </View>
        )}
      </View>

      {/* List of Expenses */}
      <FlatList
        data={expensesToShow}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderExpense}
        ListEmptyComponent={
          <Text style={styles.emptyList}>No expenses yet</Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#111827',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
    textAlign: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  filter: {
    padding: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#555',
    color: '#ddd',
    fontSize: 12,
  },
  filterActive: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#2563eb',
    color: '#fff',
    fontSize: 12,
  },
  summaryBox: {
    backgroundColor: '#1f2937',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  summaryLabel: {
    color: '#999',
    fontSize: 12,
    marginBottom: 4,
  },
  summaryTotal: {
    color: '#fbbf24',
    fontSize: 20,
    fontWeight: 'bold',
  },
  categoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  categoryName: {
    color: '#ddd',
    fontSize: 14,
  },
  categoryAmount: {
    color: '#fbbf24',
    fontWeight: 'bold',
    fontSize: 14,
  },
  form: {
    marginBottom: 16,
    gap: 8,
  },
  input: {
    padding: 10,
    backgroundColor: '#1f2937',
    color: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#374151',
  },
  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f2937',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  expenseAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fbbf24',
  },
  expenseCategory: {
    fontSize: 14,
    color: '#ddd',
  },
  expenseDate: {
    fontSize: 12,
    color: '#a5b4fc',
  },
  expenseNote: {
    fontSize: 12,
    color: '#999',
  },
  deleteButton: {
    color: '#f87171',
    fontSize: 20,
    marginLeft: 12,
  },
  emptyText: {
    color: '#999',
    marginTop: 4,
    fontSize: 12,
  },
  emptyList: {
    color: '#999',
    marginTop: 24,
    textAlign: 'center',
  },
});