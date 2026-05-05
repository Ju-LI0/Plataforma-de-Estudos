const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// Banco de dados
const db = new sqlite3.Database(path.join(__dirname, 'database.db'), (err) => {
  if (err) {
    console.error('Erro ao conectar ao banco de dados:', err);
  } else {
    console.log('✅ Conectado ao banco de dados SQLite');
    initializeDatabase();
  }
});

// Inicializar tabelas
function initializeDatabase() {
  // Tabela de usuários
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Tabela de matérias
  db.run(`
    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      completed BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Tabela de anotações
  db.run(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (subject_id) REFERENCES subjects(id)
    )
  `);
}

// ============================================
// ROTAS DE AUTENTICAÇÃO
// ============================================

// Cadastro
app.post('/api/auth/register', (req, res) => {
  const { email, password, name } = req.body;

  if (!email || !password || !name) {
    return res.status(400).json({ error: 'Email, senha e nome são obrigatórios' });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);

  db.run(
    'INSERT INTO users (email, password, name) VALUES (?, ?, ?)',
    [email, hashedPassword, name],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          return res.status(400).json({ error: 'Email já cadastrado' });
        }
        return res.status(500).json({ error: 'Erro ao cadastrar usuário' });
      }
      res.status(201).json({ 
        id: this.lastID, 
        message: 'Usuário cadastrado com sucesso!' 
      });
    }
  );
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email e senha são obrigatórios' });
  }

  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Erro ao buscar usuário' });
    }

    if (!user) {
      return res.status(401).json({ error: 'Email ou senha incorretos' });
    }

    const passwordMatch = bcrypt.compareSync(password, user.password);

    if (!passwordMatch) {
      return res.status(401).json({ error: 'Email ou senha incorretos' });
    }

    res.json({ 
      id: user.id, 
      name: user.name, 
      email: user.email,
      message: 'Login realizado com sucesso!' 
    });
  });
});

// ============================================
// ROTAS DE MATÉRIAS
// ============================================

// Obter todas as matérias do usuário
app.get('/api/subjects/:userId', (req, res) => {
  const { userId } = req.params;

  db.all(
    'SELECT * FROM subjects WHERE user_id = ? ORDER BY created_at DESC',
    [userId],
    (err, subjects) => {
      if (err) {
        return res.status(500).json({ error: 'Erro ao buscar matérias' });
      }
      res.json(subjects);
    }
  );
});

// Adicionar matéria
app.post('/api/subjects', (req, res) => {
  const { user_id, title } = req.body;

  if (!user_id || !title) {
    return res.status(400).json({ error: 'user_id e title são obrigatórios' });
  }

  db.run(
    'INSERT INTO subjects (user_id, title) VALUES (?, ?)',
    [user_id, title],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Erro ao adicionar matéria' });
      }
      res.status(201).json({ 
        id: this.lastID, 
        user_id, 
        title, 
        completed: false,
        message: 'Matéria adicionada com sucesso!' 
      });
    }
  );
});

// Marcar matéria como concluída/não concluída
app.put('/api/subjects/:id', (req, res) => {
  const { id } = req.params;
  const { completed } = req.body;

  if (completed === undefined) {
    return res.status(400).json({ error: 'Campo "completed" é obrigatório' });
  }

  db.run(
    'UPDATE subjects SET completed = ? WHERE id = ?',
    [completed ? 1 : 0, id],
    (err) => {
      if (err) {
        return res.status(500).json({ error: 'Erro ao atualizar matéria' });
      }
      res.json({ message: 'Matéria atualizada com sucesso!' });
    }
  );
});

// Deletar matéria
app.delete('/api/subjects/:id', (req, res) => {
  const { id } = req.params;

  // Primeiro, deletar anotações associadas
  db.run('DELETE FROM notes WHERE subject_id = ?', [id], (err) => {
    if (err) {
      return res.status(500).json({ error: 'Erro ao deletar anotações' });
    }

    // Depois, deletar a matéria
    db.run('DELETE FROM subjects WHERE id = ?', [id], (err) => {
      if (err) {
        return res.status(500).json({ error: 'Erro ao deletar matéria' });
      }
      res.json({ message: 'Matéria deletada com sucesso!' });
    });
  });
});

// ============================================
// ROTAS DE ANOTAÇÕES
// ============================================

// Obter todas as anotações de uma matéria
app.get('/api/notes/:subjectId', (req, res) => {
  const { subjectId } = req.params;

  db.all(
    'SELECT * FROM notes WHERE subject_id = ? ORDER BY created_at DESC',
    [subjectId],
    (err, notes) => {
      if (err) {
        return res.status(500).json({ error: 'Erro ao buscar anotações' });
      }
      res.json(notes);
    }
  );
});

// Adicionar anotação
app.post('/api/notes', (req, res) => {
  const { subject_id, content } = req.body;

  if (!subject_id || !content) {
    return res.status(400).json({ error: 'subject_id e content são obrigatórios' });
  }

  db.run(
    'INSERT INTO notes (subject_id, content) VALUES (?, ?)',
    [subject_id, content],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Erro ao adicionar anotação' });
      }
      res.status(201).json({ 
        id: this.lastID, 
        subject_id, 
        content,
        message: 'Anotação adicionada com sucesso!' 
      });
    }
  );
});

// Deletar anotação
app.delete('/api/notes/:id', (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM notes WHERE id = ?', [id], (err) => {
    if (err) {
      return res.status(500).json({ error: 'Erro ao deletar anotação' });
    }
    res.json({ message: 'Anotação deletada com sucesso!' });
  });
});

// ============================================
// Iniciar servidor
// ============================================

app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
});
