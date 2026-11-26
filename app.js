const express = require('express');
const { Pool } = require('pg');
const path = require('path');

const app = express();
const port = 3005;

// Conexão com o PostgreSQL
const db = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'master_sound',
    password: 'admin',
    port: 5432,
});

// Configuração do EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'Views'));

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'Public')));

// Importar rotas do painel administrativo
const produtosRoutes = require('./routes/produtosRoutes');
const categoriasRoutes = require('./routes/categoriasRoutes');
const usuariosRoutes = require('./routes/usuariosRoutes');
const movimentacoesRoutes = require('./routes/movimentacoesRoutes');

app.use('/produtos', produtosRoutes);
app.use('/categorias', categoriasRoutes);
app.use('/usuarios', usuariosRoutes);
app.use('/movimentacoes', movimentacoesRoutes);

// Rota Principal (Landing Page)
app.get('/', async (req, res) => {
    try {
        let produtos = [];
        try {
            const resultado = await db.query('SELECT * FROM produtos ORDER BY id ASC');
            produtos = resultado.rows;
        } catch (dbErr) {
            console.log('Usando produtos padrão (banco vazio ou sem conexão)');
        }

        res.render('landing/index', { produtos });
    } catch (err) {
        console.error('Erro ao renderizar Views/landing/index.ejs:', err);
        res.status(500).send('Erro interno ao carregar a view');
    }
});

// Rota da API de Produtos
app.get('/api/produtos', async (req, res) => {
    try {
        const resultado = await db.query('SELECT * FROM produtos ORDER BY id ASC');
        res.json(resultado.rows);
    } catch (err) {
        console.error('Erro no PostgreSQL:', err.message);
        res.json([]);
    }
});

// ==========================================
// ROTAS DA ÁREA ADMINISTRATIVA (LOGIN)
// ==========================================

app.get(['/admin', '/login'], (req, res) => {
    res.render('login', { erro: null });
});

app.post('/login', async (req, res) => {
    const { email, senha } = req.body;

    try {
        const resultado = await db.query(
            'SELECT * FROM usuarios WHERE email = $1 AND senha = $2',
            [email, senha]
        );

        if (resultado.rows.length > 0) {
            const nomeUsuario = encodeURIComponent(resultado.rows[0].nome);
            res.redirect(`/dashboard?nome=${nomeUsuario}`);
        } else {
            res.render('login', { erro: 'E-mail ou senha inválidos!' });
        }
    } catch (err) {
        console.error('Erro ao realizar login:', err.message);
        res.render('login', { erro: 'Erro ao conectar com o banco de dados.' });
    }
});

// Rota do Dashboard após o login (Tempo Real integrado)
app.get('/dashboard', async (req, res) => {
    try {
        const nome = req.query.nome || 'Administrador';

        let produtos = [];
        let categorias = [];
        let movimentacoes = [];
        let totalUsuarios = 1;
        let estoqueTotal = 0;

        try {
           const resProd = await db.query(`
                SELECT p.*, c.nome AS categoria_nome
                FROM produtos p
                LEFT JOIN categorias c ON p.fk_categoria = c.id
                ORDER BY p.id DESC
            `);
            produtos = resProd.rows;
            estoqueTotal = produtos.reduce((soma, p) => soma + (Number(p.estoque) || 0), 0);
        } catch (e) {
            console.log('Tabela produtos ainda vazia ou não consultada');
        }

        try {
            const resCat = await db.query('SELECT * FROM categorias ORDER BY id ASC');
            categorias = resCat.rows;
        } catch (e) {
            console.log('Tabela categorias ainda vazia ou não consultada');
        }

        try {
            const resUsers = await db.query('SELECT COUNT(*) FROM usuarios');
            totalUsuarios = resUsers.rows[0].count;
        } catch (e) {
            console.log('Usando contagem padrão de usuários');
        }

        try {
            const resMov = await db.query(`
                SELECT m.*, p.nome AS produto_nome
                FROM movimentacoes m
                INNER JOIN produtos p ON m.fk_produto = p.id
                ORDER BY m.data_movimentacao DESC, m.id DESC
                LIMIT 5
            `);
            movimentacoes = resMov.rows;
        } catch (e) {
            console.log('Tabela movimentacoes ainda vazia');
        }

        res.render('dashboard', {
            usuario: { nome },
            produtos,
            categorias,
            movimentacoes,
            totalProdutos: produtos.length,
            totalCategorias: categorias.length,
            totalUsuarios,
            estoqueTotal
        });
    } catch (err) {
        console.error('Erro ao carregar dashboard:', err.message);
        res.status(500).send('Erro ao carregar o dashboard');
    }
});

process.on('uncaughtException', (err) => {
    console.error('Erro capturado (servidor mantido ativo):', err.message);
});

const server = app.listen(port, () => {
    console.log(`==================================================`);
    console.log(` SERVIDOR ATIVO E RODANDO EM: http://localhost:${port}`);
    console.log(`==================================================`);
});

server.on('error', (err) => {
    console.error('ERRO NO SERVIDOR:', err.message);
});