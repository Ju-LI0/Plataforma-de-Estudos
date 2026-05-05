// ============================================
// CONFIGURAÇÕES E CONSTANTES
// ============================================

const API_BASE_URL = 'http://localhost:3000/api';
let currentUser = null;
let currentSubject = null;

// ============================================
// DOM ELEMENTS
// ============================================

const authContainer = document.getElementById('authContainer');
const appContainer = document.getElementById('appContainer');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const authMessage = document.getElementById('authMessage');

const logoutBtn = document.getElementById('logoutBtn');
const userName = document.getElementById('userName');
const subjectsList = document.getElementById('subjectsList');
const addSubjectBtn = document.getElementById('addSubjectBtn');
const addSubjectModal = document.getElementById('addSubjectModal');
const subjectTitle = document.getElementById('subjectTitle');
const saveSubjectBtn = document.getElementById('saveSubjectBtn');
const closeModalBtn = document.getElementById('closeModalBtn');

const noSubjectSelected = document.getElementById('noSubjectSelected');
const subjectDetail = document.getElementById('subjectDetail');
const subjectTitleDisplay = document.getElementById('subjectTitleDisplay');
const deleteSubjectBtn = document.getElementById('deleteSubjectBtn');
const subjectCompleted = document.getElementById('subjectCompleted');
const notesList = document.getElementById('notesList');
const addNoteBtn = document.getElementById('addNoteBtn');
const addNoteForm = document.getElementById('addNoteForm');
const noteContent = document.getElementById('noteContent');
const saveNoteBtn = document.getElementById('saveNoteBtn');
const cancelNoteBtn = document.getElementById('cancelNoteBtn');

// ============================================
// AUTENTICAÇÃO - LOGIN
// ============================================

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;

  if (!email || !password) {
    showMessage('Email e senha são obrigatórios', 'error');
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      showMessage(data.error || 'Erro ao fazer login', 'error');
      return;
    }

    // Armazenar usuário no localStorage
    currentUser = data;
    localStorage.setItem('user', JSON.stringify(data));

    showMessage('Login realizado com sucesso!', 'success');
    showApp();
    loadSubjects();
  } catch (error) {
    console.error('Erro:', error);
    showMessage('Erro ao conectar com o servidor', 'error');
  }
});

// ============================================
// AUTENTICAÇÃO - CADASTRO
// ============================================

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = document.getElementById('registerName').value.trim();
  const email = document.getElementById('registerEmail').value.trim();
  const password = document.getElementById('registerPassword').value;
  const confirmPassword = document.getElementById('registerConfirmPassword').value;

  if (!name || !email || !password || !confirmPassword) {
    showMessage('Todos os campos são obrigatórios', 'error');
    return;
  }

  if (password !== confirmPassword) {
    showMessage('As senhas não conferem', 'error');
    return;
  }

  if (password.length < 6) {
    showMessage('A senha deve ter no mínimo 6 caracteres', 'error');
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      showMessage(data.error || 'Erro ao cadastrar', 'error');
      return;
    }

    showMessage('Cadastro realizado com sucesso! Faça login agora.', 'success');
    setTimeout(() => toggleForms(), 2000);

    // Limpar formulário
    registerForm.reset();
  } catch (error) {
    console.error('Erro:', error);
    showMessage('Erro ao conectar com o servidor', 'error');
  }
});

// ============================================
// LOGOUT
// ============================================

logoutBtn.addEventListener('click', () => {
  currentUser = null;
  currentSubject = null;
  localStorage.removeItem('user');
  loginForm.reset();
  registerForm.reset();
  showAuth();
});

// ============================================
// MATÉRIAS
// ============================================

// Adicionar matéria
addSubjectBtn.addEventListener('click', () => {
  subjectTitle.value = '';
  addSubjectModal.classList.remove('hidden');
});

closeModalBtn.addEventListener('click', () => {
  addSubjectModal.classList.add('hidden');
});

saveSubjectBtn.addEventListener('click', async () => {
  const title = subjectTitle.value.trim();

  if (!title) {
    alert('Digite o nome da matéria');
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/subjects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: currentUser.id, title })
    });

    const data = await response.json();

    if (!response.ok) {
      alert(data.error || 'Erro ao adicionar matéria');
      return;
    }

    addSubjectModal.classList.add('hidden');
    loadSubjects();
  } catch (error) {
    console.error('Erro:', error);
    alert('Erro ao conectar com o servidor');
  }
});

// Carregar matérias
async function loadSubjects() {
  try {
    const response = await fetch(`${API_BASE_URL}/subjects/${currentUser.id}`);
    const subjects = await response.json();

    subjectsList.innerHTML = '';

    if (subjects.length === 0) {
      subjectsList.innerHTML = '<p style="color: #999; text-align: center; padding: 20px;">Nenhuma matéria ainda</p>';
      return;
    }

    subjects.forEach(subject => {
      const div = document.createElement('div');
      div.className = `subject-item ${subject.completed ? 'completed' : ''}`;
      div.innerHTML = `
        <div class="subject-item-text">${subject.title}</div>
        <span class="subject-item-badge">${subject.completed ? '✓' : '○'}</span>
      `;
      div.addEventListener('click', () => selectSubject(subject));
      subjectsList.appendChild(div);
    });
  } catch (error) {
    console.error('Erro ao carregar matérias:', error);
  }
}

// Selecionar matéria
async function selectSubject(subject) {
  currentSubject = subject;

  // Atualizar classe ativa
  document.querySelectorAll('.subject-item').forEach(el => {
    el.classList.remove('active');
  });
  event.currentTarget.classList.add('active');

  // Mostrar detalhes
  noSubjectSelected.classList.add('hidden');
  subjectDetail.classList.remove('hidden');

  // Atualizar interface
  subjectTitleDisplay.textContent = subject.title;
  subjectCompleted.checked = subject.completed;

  // Carregar anotações
  await loadNotes(subject.id);
}

// Atualizar conclusão da matéria
subjectCompleted.addEventListener('change', async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/subjects/${currentSubject.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: subjectCompleted.checked })
    });

    if (!response.ok) {
      alert('Erro ao atualizar matéria');
      return;
    }

    currentSubject.completed = subjectCompleted.checked;
    loadSubjects();
  } catch (error) {
    console.error('Erro:', error);
  }
});

// Deletar matéria
deleteSubjectBtn.addEventListener('click', async () => {
  if (!confirm('Tem certeza que deseja deletar esta matéria? Todas as anotações serão perdidas.')) {
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/subjects/${currentSubject.id}`, {
      method: 'DELETE'
    });

    if (!response.ok) {
      alert('Erro ao deletar matéria');
      return;
    }

    currentSubject = null;
    noSubjectSelected.classList.remove('hidden');
    subjectDetail.classList.add('hidden');
    loadSubjects();
  } catch (error) {
    console.error('Erro:', error);
  }
});

// ============================================
// ANOTAÇÕES
// ============================================

// Mostrar formulário de anotação
addNoteBtn.addEventListener('click', () => {
  noteContent.value = '';
  addNoteForm.classList.remove('hidden');
  noteContent.focus();
});

cancelNoteBtn.addEventListener('click', () => {
  addNoteForm.classList.add('hidden');
});

// Salvar anotação
saveNoteBtn.addEventListener('click', async () => {
  const content = noteContent.value.trim();

  if (!content) {
    alert('Digite a anotação');
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject_id: currentSubject.id, content })
    });

    const data = await response.json();

    if (!response.ok) {
      alert(data.error || 'Erro ao adicionar anotação');
      return;
    }

    addNoteForm.classList.add('hidden');
    loadNotes(currentSubject.id);
  } catch (error) {
    console.error('Erro:', error);
    alert('Erro ao conectar com o servidor');
  }
});

// Carregar anotações
async function loadNotes(subjectId) {
  try {
    const response = await fetch(`${API_BASE_URL}/notes/${subjectId}`);
    const notes = await response.json();

    notesList.innerHTML = '';

    if (notes.length === 0) {
      notesList.innerHTML = '<p style="color: #999; text-align: center; padding: 20px;">Nenhuma anotação ainda</p>';
      return;
    }

    notes.forEach(note => {
      const div = document.createElement('div');
      div.className = 'note-item';
      
      const date = new Date(note.created_at).toLocaleDateString('pt-BR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });

      div.innerHTML = `
        <div>
          <div class="note-content">${escapeHtml(note.content)}</div>
          <div class="note-date">${date}</div>
        </div>
        <div class="note-actions">
          <button class="btn-delete" onclick="deleteNote(${note.id})">🗑️</button>
        </div>
      `;
      notesList.appendChild(div);
    });
  } catch (error) {
    console.error('Erro ao carregar anotações:', error);
  }
}

// Deletar anotação
async function deleteNote(noteId) {
  if (!confirm('Tem certeza que deseja deletar esta anotação?')) {
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/notes/${noteId}`, {
      method: 'DELETE'
    });

    if (!response.ok) {
      alert('Erro ao deletar anotação');
      return;
    }

    loadNotes(currentSubject.id);
  } catch (error) {
    console.error('Erro:', error);
  }
}

// ============================================
// UTILITÁRIOS
// ============================================

// Alternar entre login e cadastro
function toggleForms() {
  loginForm.classList.toggle('active');
  registerForm.classList.toggle('active');
}

// Mostrar autenticação
function showAuth() {
  authContainer.style.display = 'flex';
  appContainer.classList.add('hidden');
}

// Mostrar app
function showApp() {
  authContainer.style.display = 'none';
  appContainer.classList.remove('hidden');
  userName.textContent = `Olá, ${currentUser.name}`;
}

// Mostrar mensagem
function showMessage(message, type) {
  authMessage.textContent = message;
  authMessage.className = `message show ${type}`;
  setTimeout(() => {
    authMessage.classList.remove('show');
  }, 4000);
}

// Escapar HTML (segurança)
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ============================================
// INICIALIZAÇÃO
// ============================================

window.addEventListener('DOMContentLoaded', () => {
  // Verificar se há usuário salvo
  const savedUser = localStorage.getItem('user');
  if (savedUser) {
    currentUser = JSON.parse(savedUser);
    showApp();
    loadSubjects();
  } else {
    showAuth();
  }

  // Fechar modal ao clicar fora
  addSubjectModal.addEventListener('click', (e) => {
    if (e.target === addSubjectModal) {
      addSubjectModal.classList.add('hidden');
    }
  });
});
