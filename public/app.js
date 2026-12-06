import { ToastManager } from './managers/toast.js';


document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const todoForm = document.getElementById('todoForm');
    const todoInput = document.getElementById('todoInput');
    const todoList = document.getElementById('todoList');
    const themeToggle = document.getElementById('themeToggle');
    const moonIcon = themeToggle.querySelector('.moon');
    const sunIcon = themeToggle.querySelector('.sun');
    const toastContainer = document.getElementById('toast-container');
    const toastManager = new ToastManager(toastContainer);
    const pinModal = document.getElementById('pinModal');
    const pinInputs = [...document.querySelectorAll('.pin-input')];
    const pinError = document.getElementById('pinError');
    const clearCompletedBtn = document.getElementById('clearCompleted');
    const undoBtn = document.getElementById('undoBtn');
    const suggestionsEl = document.getElementById('suggestions');
    const listSelector = document.getElementById('listSelector');
    const renameListBtn = document.getElementById('renameList');
    const deleteListBtn = document.getElementById('deleteList');
    const addListBtn = document.getElementById('addList');

    const listControls = document.getElementById('listControls');

    // Set up list selector event handlers once
    const selectorContainer = listSelector.parentElement;

    // Show/hide custom select on click
    function handleSelectorClick(e) {
        e.preventDefault();
        e.stopPropagation();
        const customSelect = selectorContainer.querySelector('.custom-select');
        if (customSelect) {
            const isHidden = customSelect.style.display === 'none' || !customSelect.style.display;
            customSelect.style.display = isHidden ? 'block' : 'none';
        }
    }

    // Hide custom select when clicking outside
    function handleOutsideClick(e) {
        const customSelect = selectorContainer.querySelector('.custom-select');
        if (customSelect && !selectorContainer.contains(e.target)) {
            customSelect.style.display = 'none';
        }
    }

    // Handle keyboard navigation
    function handleKeyboard(e) {
        const customSelect = selectorContainer.querySelector('.custom-select');
        if (customSelect) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                customSelect.style.display = customSelect.style.display === 'none' ? 'block' : 'none';
            } else if (e.key === 'Escape') {
                customSelect.style.display = 'none';
            }
        }
    }

    // Initialize dropdown event listeners after data is loaded
    function initializeDropdown() {
        listSelector.addEventListener('mousedown', handleSelectorClick);
        document.addEventListener('click', handleOutsideClick);
        listSelector.addEventListener('keydown', handleKeyboard);
    }

    // State
    let todos = {};
    let currentList = 'List 1';

    // ---------- Undo stack ----------
    // Snapshot the whole todos object before every mutation. Cheap here:
    // the dataset is a handful of small lists.
    const UNDO_LIMIT = 50;
    let undoStack = [];

    function pushUndo(label) {
        undoStack.push({ label, state: JSON.parse(JSON.stringify(todos)) });
        if (undoStack.length > UNDO_LIMIT) undoStack.shift();
        updateUndoButton();
    }

    function updateUndoButton() {
        if (undoBtn) undoBtn.disabled = undoStack.length === 0;
    }

    async function undo() {
        const entry = undoStack.pop();
        updateUndoButton();
        if (!entry) {
            toastManager.show('Nothing to undo');
            return;
        }
        todos = entry.state;
        if (!todos[currentList]) {
            currentList = Object.keys(todos).sort((a, b) => {
                if (a === 'List 1') return -1;
                if (b === 'List 1') return 1;
                return a.localeCompare(b);
            })[0] || 'List 1';
        }
        updateListSelector();
        renderTodos();
        saveTodos();
        toastManager.show(`Undid: ${entry.label}`);
    }

    if (undoBtn) undoBtn.addEventListener('click', undo);

    document.addEventListener('keydown', (e) => {
        if (!(e.ctrlKey || e.metaKey) || e.shiftKey) return;
        if (e.key.toLowerCase() !== 'z') return;
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        e.preventDefault();
        undo();
    });

    updateUndoButton();

    // List Management
    function initializeLists(data) {
        if (!data || Object.keys(data).length === 0) {
            // Only create List 1 when there are no lists at all
            todos = { 'List 1': [] };
            currentList = 'List 1';
        } else {
            // Convert only numeric keys, preserve custom names
            const convertedData = {};
            Object.entries(data).forEach(([key, value]) => {
                // Only convert numeric keys
                if (/^\d+$/.test(key)) {
                    const newKey = `List ${Object.keys(convertedData).length + 1}`;
                    convertedData[newKey] = value;
                } else {
                    convertedData[key] = value;
                }
            });
            
            todos = convertedData;
            currentList = Object.keys(convertedData)[0];
        }
        
        updateListSelector();
        renderTodos();
    }

    function updateListSelector() {
        // Sort the list keys to ensure List 1 comes first
        const sortedKeys = Object.keys(todos).sort((a, b) => {
            if (a === 'List 1') return -1;
            if (b === 'List 1') return 1;
            return a.localeCompare(b);
        });
        
        // Update the native select
        listSelector.innerHTML = sortedKeys.map(listId => 
            `<option value="${listId}"${listId === currentList ? ' selected' : ''}>${listId}</option>`
        ).join('');
        
        // Create a custom select
        const customSelect = document.createElement('div');
        customSelect.className = 'custom-select';
        customSelect.style.display = 'none'; // Explicitly set initial state
        
        sortedKeys.forEach(listId => {
            const item = document.createElement('div');
            item.className = `list-item ${listId === 'List 1' ? 'list-1' : ''}`;
            item.dataset.value = listId;
            
            const nameSpan = document.createElement('span');
            nameSpan.textContent = listId;
            item.appendChild(nameSpan);
            
            if (listId !== 'List 1') {
                const deleteBtn = document.createElement('button');
                deleteBtn.type = 'button';
                deleteBtn.className = 'delete-btn';
                deleteBtn.setAttribute('aria-label', `Delete ${listId}`);
                deleteBtn.innerHTML = `
                    <svg viewBox="0 0 24 24">
                        <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                `;
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    deleteList(listId);
                });
                item.appendChild(deleteBtn);
            }
            
            item.addEventListener('click', () => {
                if (listId !== currentList) {
                    switchList(listId);
                    customSelect.style.display = 'none';
                }
            });
            
            customSelect.appendChild(item);
        });
        
        // Replace the existing custom select if any
        const existingCustomSelect = selectorContainer.querySelector('.custom-select');
        if (existingCustomSelect) {
            const wasVisible = existingCustomSelect.style.display === 'block';
            selectorContainer.removeChild(existingCustomSelect);
            if (wasVisible) {
                customSelect.style.display = 'block';
            }
        }
        selectorContainer.appendChild(customSelect);
    }

    function switchList(listId) {
        currentList = listId;
        listSelector.value = listId; // Update the native select value
        renderTodos();
    }

    function addNewList() {
        pushUndo('add list');
        const listCount = Object.keys(todos).length + 1;
        const newListId = `List ${listCount}`;
        todos[newListId] = [];
        currentList = newListId;
        updateListSelector();
        renderTodos();
        saveTodos();
        toastManager.show('New list added');
    }

    async function renameCurrentList() {
        const newName = prompt('Enter new list name:', currentList);
        if (newName && newName.trim() && newName !== currentList && !todos[newName]) {
            pushUndo('rename list');
            const oldName = currentList;
            const oldTodos = { ...todos };  // Keep a full backup
            
            try {
                // Update the data structure
                todos[newName] = todos[currentList];
                delete todos[currentList];
                currentList = newName;
                
                // Update UI
                updateListSelector();
                
                // Save changes
                await saveTodos();
                toastManager.show('List renamed');
            } catch (error) {
                // Revert all changes on failure
                todos = oldTodos;
                currentList = oldName;
                updateListSelector();
                toastManager.show('Failed to save list name change', 'error', false, 5000);
            }
        }
    }

    async function deleteList(listId) {
        // Don't allow deleting the last list or List 1
        if (Object.keys(todos).length <= 1 || listId === 'List 1') {
            toastManager.show('Cannot delete this list', 'error');
            return;
        }

        if (confirm(`Are you sure you want to delete "${listId}" and all its tasks?`)) {
            pushUndo('delete list');
            const oldTodos = { ...todos };
            try {
                // Remove the list
                delete todos[listId];
                
                // If we're deleting the current list, switch to another one
                if (listId === currentList) {
                    currentList = Object.keys(todos)[0];
                }
                
                // Update UI
                updateListSelector();
                renderTodos();
                
                // Save changes
                await saveTodos();
                toastManager.show('List deleted');
            } catch (error) {
                // Revert changes on failure
                todos = oldTodos;
                updateListSelector();
                renderTodos();
                toastManager.show('Failed to delete list', 'error', false, 5000);
            }
        }
    }

    // Event Listeners for List Management
    listSelector.addEventListener('change', (e) => {
        switchList(e.target.value);
    });

    renameListBtn.addEventListener('click', renameCurrentList);
    addListBtn.addEventListener('click', addNewList);

    // Enhanced fetch with auth headers
    async function fetchWithAuth(url, options = {}) {
        return fetch(url, options);
    }

    // Theme Management
    function updateThemeIcons() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        moonIcon.style.display = isDark ? 'none' : 'block';
        sunIcon.style.display = isDark ? 'block' : 'none';
    }

    // Initialize theme icons
    updateThemeIcons();

    themeToggle.addEventListener('click', () => {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const newTheme = isDark ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeIcons();
    });

    // Todo Management
    async function loadTodos() {
        try {
            const response = await fetchWithAuth('/api/todos');
            if (!response.ok) throw new Error('Failed to load todos');
            const data = await response.json();
            initializeLists(data);
            initializeDropdown(); // Initialize dropdown after data is loaded
        } catch (error) {
            toastManager.show('Failed to load todos', 'error', true);
            console.error(error);
        }
    }

    async function saveTodos() {
        try {
            const response = await fetchWithAuth('/api/todos', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(todos)
            });
            if (!response.ok) throw new Error('Failed to save todos');
            return true;
        } catch (error) {
            toastManager.show('Failed to save todos', 'error');
            console.error(error);
            throw error;  // Re-throw to handle in calling function
        }
    }

    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

    // Rebuild todos[currentList] order from the DOM (active items first)
    function syncOrderFromDOM() {
        const ordered = [...document.querySelectorAll('.todo-item:not(.completed)')]
            .map(item => (todos[currentList] || []).find(t => t.text === item.getAttribute('data-todo-id')))
            .filter(Boolean);
        todos[currentList] = [...ordered, ...(todos[currentList] || []).filter(t => t.completed)];
    }

    function createTodoElement(todo) {
        const li = document.createElement('li');
        li.className = `todo-item ${todo.completed ? 'completed' : ''}`;
        
        // Add drag attributes only for non-completed items
        if (!todo.completed) {
            li.draggable = true;
            li.setAttribute('data-todo-id', todo.text); // Using text as a simple identifier
        }
        
        li.innerHTML = `
            <div class="checkbox-wrapper">
                <input type="checkbox" ${todo.completed ? 'checked' : ''}>
            </div>
            <span class="todo-text">${linkifyText(todo.text)}</span>
            <button class="delete-btn" aria-label="Delete todo">×</button>
        `;

        const checkbox = li.querySelector('input');
        const checkboxWrapper = li.querySelector('.checkbox-wrapper');
        const todoText = li.querySelector('.todo-text');
        
        // Add click handler to the wrapper
        checkboxWrapper.addEventListener('click', (e) => {
            // Only trigger if clicking the wrapper (not the checkbox directly)
            if (e.target === checkboxWrapper) {
                pushUndo(todo.completed ? 'uncomplete task' : 'complete task');
                checkbox.checked = !checkbox.checked;
                todo.completed = checkbox.checked;
                renderTodos();
                saveTodos();
                toastManager.show(todo.completed ? 'Task completed! 🎉' : 'Task uncompleted');
            }
        });
        
        checkbox.addEventListener('change', () => {
            pushUndo(checkbox.checked ? 'complete task' : 'uncomplete task');
            todo.completed = checkbox.checked;
            renderTodos();
            saveTodos();
            toastManager.show(todo.completed ? 'Task completed! 🎉' : 'Task uncompleted');
        });

        // Make text editable on click
        todoText.addEventListener('click', (e) => {
            // Don't trigger edit if clicking a link
            if (e.target.tagName === 'A') return;
            
            const input = document.createElement('input');
            input.type = 'text';
            input.value = todo.text;
            input.className = 'edit-input';
            
            const originalText = todoText.innerHTML;
            todoText.replaceWith(input);
            input.focus();
            
            function saveEdit() {
                const newText = input.value.trim();
                if (newText && newText !== todo.text) {
                    pushUndo('edit task');
                    todo.text = newText;
                    renderTodos();
                    saveTodos();
                    toastManager.show('Task updated');
                } else {
                    input.replaceWith(todoText);
                    todoText.innerHTML = originalText;
                }
            }
            
            input.addEventListener('blur', saveEdit);
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    saveEdit();
                } else if (e.key === 'Escape') {
                    input.replaceWith(todoText);
                    todoText.innerHTML = originalText;
                }
            });
        });

        const deleteBtn = li.querySelector('.delete-btn');
        deleteBtn.addEventListener('click', () => {
            if (confirm(`Are you sure you want to delete "${todo.text}"?`)) {
                pushUndo('delete task');
                li.remove();
                todos[currentList] = todos[currentList].filter(t => t !== todo);
                saveTodos();
                toastManager.show('Task deleted', 'error');
            }
        });

        // Add drag and drop event listeners for non-completed items
        if (!todo.completed) {
            li.addEventListener('dragstart', (e) => {
                pushUndo('reorder tasks');
                e.dataTransfer.setData('text/plain', todo.text);
                li.classList.add('dragging');
                // Set a custom drag image (optional)
                const dragImage = li.cloneNode(true);
                dragImage.style.position = 'absolute';
                dragImage.style.top = '-1000px';
                document.body.appendChild(dragImage);
                e.dataTransfer.setDragImage(dragImage, 0, 0);
                setTimeout(() => document.body.removeChild(dragImage), 0);
            });

            li.addEventListener('dragend', () => {
                li.classList.remove('dragging');
            });

            li.addEventListener('dragover', (e) => {
                e.preventDefault();
                const draggingItem = document.querySelector('.dragging');
                if (draggingItem && !li.classList.contains('dragging') && !todo.completed) {
                    const items = [...todoList.querySelectorAll('.todo-item:not(.completed)')];
                    const currentPos = items.indexOf(draggingItem);
                    const newPos = items.indexOf(li);
                    
                    if (currentPos !== newPos) {
                        const rect = li.getBoundingClientRect();
                        const midY = rect.top + rect.height / 2;
                        const mouseY = e.clientY;
                        
                        if (mouseY < midY) {
                            li.parentNode.insertBefore(draggingItem, li);
                        } else {
                            li.parentNode.insertBefore(draggingItem, li.nextSibling);
                        }
                        
                        // Update the todos array to match the new order
                        syncOrderFromDOM();
                        saveTodos();
                    }
                }
            });
        }

        // Touch fallback for drag-reorder: HTML5 drag events never fire on touch.
        // Long-press (300ms) starts the drag; a normal scroll cancels it.
        if (isTouchDevice && !todo.completed) {
            let pressTimer = null;
            let touchDragActive = false;
            let orderChanged = false;

            const startTouchDrag = () => {
                pushUndo('reorder tasks');
                touchDragActive = true;
                li.classList.add('dragging');
                if (navigator.vibrate) navigator.vibrate(10);
            };

            const endTouchDrag = () => {
                if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
                if (touchDragActive) {
                    li.classList.remove('dragging');
                    touchDragActive = false;
                    if (orderChanged) {
                        syncOrderFromDOM();
                        saveTodos();
                        orderChanged = false;
                    }
                    // Swallow the click that follows the touch so it does not
                    // open the text editor or toggle the checkbox
                    li.addEventListener('click', (e) => e.stopPropagation(), { capture: true, once: true });
                }
            };

            li.addEventListener('touchstart', (e) => {
                if (e.target.closest('input, button, a')) return;
                pressTimer = setTimeout(startTouchDrag, 300);
            }, { passive: true });

            li.addEventListener('touchmove', (e) => {
                const touch = e.touches[0];
                if (!touchDragActive) {
                    // Moved before the long-press fired: this is a scroll
                    if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
                    return;
                }
                e.preventDefault(); // keep the page from scrolling while dragging

                const targetItem = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('.todo-item:not(.completed)');
                if (targetItem && targetItem !== li) {
                    const rect = targetItem.getBoundingClientRect();
                    const before = touch.clientY < rect.top + rect.height / 2;
                    if (before && targetItem.previousSibling !== li) {
                        targetItem.parentNode.insertBefore(li, targetItem);
                        orderChanged = true;
                    } else if (!before && targetItem.nextSibling !== li) {
                        targetItem.parentNode.insertBefore(li, targetItem.nextSibling);
                        orderChanged = true;
                    }
                } else {
                    // Drop into an empty active container
                    const container = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('.active-todos');
                    if (container && container !== li.parentNode && container.querySelector('.todo-item') === null) {
                        container.appendChild(li);
                        orderChanged = true;
                    }
                }
            }, { passive: false });

            li.addEventListener('touchend', endTouchDrag);
            li.addEventListener('touchcancel', endTouchDrag);
            li.addEventListener('contextmenu', (e) => {
                if (touchDragActive) e.preventDefault();
            });
        }

        return li;
    }

    // Helper function to convert URLs in text to clickable links
    function linkifyText(text) {
        // Updated regex that doesn't include trailing punctuation in the URL
        const urlRegex = /(https?:\/\/[^\s)]+)([)\s]|$)/g;
        return text.replace(urlRegex, (match, url, endChar) => {
            // Return the URL as a link plus any trailing character
            return `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>${endChar}`;
        });
    }

    function renderTodos() {
        todoList.innerHTML = '';
        const currentTodos = todos[currentList] || [];
        
        // Separate todos into active and completed
        const activeTodos = currentTodos.filter(todo => !todo.completed);
        const completedTodos = currentTodos.filter(todo => todo.completed);
        
        // Create a container for active todos
        const activeTodosContainer = document.createElement('div');
        activeTodosContainer.className = 'active-todos';
        activeTodosContainer.addEventListener('dragover', (e) => {
            e.preventDefault();
            const draggingItem = document.querySelector('.dragging');
            if (draggingItem) {
                const items = [...activeTodosContainer.querySelectorAll('.todo-item')];
                if (items.length === 0) {
                    activeTodosContainer.appendChild(draggingItem);
                }
            }
        });
        todoList.appendChild(activeTodosContainer);
        
        // Render active todos
        activeTodos.forEach(todo => {
            activeTodosContainer.appendChild(createTodoElement(todo));
        });
        
        // Add divider if there are both active and completed todos
        if (activeTodos.length > 0 && completedTodos.length > 0) {
            const divider = document.createElement('li');
            divider.className = 'todo-divider';
            divider.textContent = 'Completed';
            todoList.appendChild(divider);
        }
        
        // Render completed todos
        completedTodos.forEach(todo => {
            todoList.appendChild(createTodoElement(todo));
        });
    }

    // ---------- Fuzzy restore suggestions ----------
    // While typing a new task, offer previously completed tasks from the
    // current list that fuzzy-match, so the user restores instead of
    // creating a near-duplicate entry.
    let suggestionMatches = [];
    let suggestionIndex = -1;

    function escapeHtml(s) {
        return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function fuzzyScore(query, text) {
        const q = query.toLowerCase();
        const t = text.toLowerCase();
        const idx = t.indexOf(q);
        if (idx === 0) return 100;
        if (idx > 0) return 80 - Math.min(idx, 20);
        // subsequence match: all query chars in order
        let ti = 0;
        let first = -1;
        for (const ch of q) {
            const p = t.indexOf(ch, ti);
            if (p === -1) return -1;
            if (first < 0) first = p;
            ti = p + 1;
        }
        return 40 - Math.min(first, 20);
    }

    function updateSuggestions() {
        const query = todoInput.value.trim();
        if (query.length < 2) return hideSuggestions();

        const activeTexts = new Set((todos[currentList] || [])
            .filter(t => !t.completed)
            .map(t => t.text.toLowerCase()));

        suggestionMatches = (todos[currentList] || [])
            .filter(t => t.completed)
            .map(todo => ({ todo, score: fuzzyScore(query, todo.text) }))
            .filter(m => m.score > 0 && !activeTexts.has(m.todo.text.toLowerCase()))
            .sort((a, b) => b.score - a.score)
            .slice(0, 5)
            .map(m => m.todo);

        if (!suggestionMatches.length) return hideSuggestions();

        suggestionIndex = -1;
        suggestionsEl.innerHTML = suggestionMatches.map((todo, i) =>
            `<div class="suggestion-item" role="option" id="suggestion-${i}" data-idx="${i}">
                <span>${escapeHtml(todo.text)}</span>
                <span class="suggestion-hint">restore</span>
            </div>`
        ).join('');
        suggestionsEl.hidden = false;
        todoInput.setAttribute('aria-expanded', 'true');
    }

    function hideSuggestions() {
        suggestionMatches = [];
        suggestionIndex = -1;
        suggestionsEl.hidden = true;
        suggestionsEl.innerHTML = '';
        todoInput.setAttribute('aria-expanded', 'false');
    }

    function highlightSuggestion(nextIndex) {
        const items = suggestionsEl.querySelectorAll('.suggestion-item');
        items.forEach(el => el.classList.remove('active'));
        suggestionIndex = nextIndex;
        if (nextIndex >= 0 && items[nextIndex]) {
            items[nextIndex].classList.add('active');
            items[nextIndex].scrollIntoView({ block: 'nearest' });
            todoInput.setAttribute('aria-activedescendant', `suggestion-${nextIndex}`);
        } else {
            todoInput.removeAttribute('aria-activedescendant');
        }
    }

    function selectSuggestion(i) {
        const todo = suggestionMatches[i];
        if (!todo) return;
        pushUndo('restore task');
        todo.completed = false;
        hideSuggestions();
        todoInput.value = '';
        renderTodos();
        saveTodos();
        toastManager.show('Task restored');
    }

    todoInput.addEventListener('input', updateSuggestions);
    todoInput.addEventListener('focus', updateSuggestions);

    todoInput.addEventListener('keydown', (e) => {
        if (suggestionsEl.hidden) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            highlightSuggestion((suggestionIndex + 1) % suggestionMatches.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const next = suggestionIndex <= 0 ? suggestionMatches.length - 1 : suggestionIndex - 1;
            highlightSuggestion(next);
        } else if (e.key === 'Enter') {
            if (suggestionIndex >= 0) {
                e.preventDefault();
                selectSuggestion(suggestionIndex);
            }
        } else if (e.key === 'Escape') {
            hideSuggestions();
        }
    });

    // Keep focus in the input while clicking a suggestion
    suggestionsEl.addEventListener('mousedown', (e) => e.preventDefault());
    suggestionsEl.addEventListener('click', (e) => {
        const item = e.target.closest('.suggestion-item');
        if (item) selectSuggestion(Number(item.dataset.idx));
    });
    todoInput.addEventListener('blur', () => setTimeout(hideSuggestions, 100));

    // Event Listeners
    todoForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = todoInput.value.trim();
        
        if (text) {
            const todo = { text, completed: false };
            pushUndo('add task');
            todos[currentList].push(todo);
            renderTodos();
            saveTodos();
            todoInput.value = '';
            hideSuggestions();
            toastManager.show('Task added');
        }
    });

    // Clear completed tasks
    clearCompletedBtn.addEventListener('click', () => {
        const currentTodos = todos[currentList];
        const completedCount = currentTodos.filter(todo => todo.completed).length;
        
        if (completedCount === 0) {
            toastManager.show('No completed tasks to clear');
            return;
        }
        
        if (confirm(`Are you sure you want to delete ${completedCount} completed task${completedCount === 1 ? '' : 's'}?`)) {
            pushUndo('clear completed');
            todos[currentList] = currentTodos.filter(todo => !todo.completed);
            renderTodos();
            saveTodos();
            toastManager.show(`Cleared ${completedCount} completed task${completedCount === 1 ? '' : 's'}`);
        }
    });

    const initialize = async () => {
        fetch(`api/config`)
            .then(resp => resp.json())
            .then(config => {
                if (config.error) {
                    throw new Error(config.error);
                }

                document.getElementById('page-title').textContent = config.siteTitle;
                document.getElementById('header-title').textContent = config.siteTitle;
                if (listControls) listControls.style.display = config.singleList ? 'none' : '';

                loadTodos();
            })
            .catch(err => {
                console.error('Error loading site config:', err);
                toastManager.show(err, 'error', true);
            })

        // Register PWA Service Worker
        if ("serviceWorker" in navigator) {
            navigator.serviceWorker.register("/service-worker.js")
                .then((reg) => console.log("Service Worker registered:", reg.scope))
                .catch((err) => console.log("Service Worker registration failed:", err));
        }
    }

    initialize();
})
