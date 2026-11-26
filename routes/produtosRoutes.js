const express = require('express');
const router = express.Router();
const BD = require('../db');

function validarProduto(dados) {
    const precoNum = parseFloat(dados.preco);
    if (isNaN(precoNum) || precoNum <= 0) {
        return 'O preço do produto deve ser maior que R$ 0,00 (não é permitido valor negativo ou zero).';
    }
    if (dados.nome && dados.nome.length > 60) {
        return 'O nome do produto deve ter no máximo 60 caracteres.';
    }
    if (dados.modelo && dados.modelo.length > 40) {
        return 'O modelo deve ter no máximo 40 caracteres.';
    }
    if (dados.marca && dados.marca.length > 40) {
        return 'A marca deve ter no máximo 40 caracteres.';
    }
    if (dados.imagem && dados.imagem.length > 150) {
        return 'O caminho da imagem deve ter no máximo 150 caracteres.';
    }
    if (dados.descricao && dados.descricao.length > 120) {
        return `A descrição ultrapassou o limite de 120 caracteres (você digitou ${dados.descricao.length}).`;
    }
    return null;
}

// LISTAR PRODUTOS FAZENDO JOIN COM O ID DA CATEGORIA
router.get('/', async (req, res) => {
    try {
        const resultado = await BD.query(`
            SELECT p.*, c.nome AS categoria_nome
            FROM produtos p
            LEFT JOIN categorias c ON p.fk_categoria = c.id
            ORDER BY p.id ASC
        `);
        res.render('produtos', { produtos: resultado.rows });
    } catch (erro) {
        console.error('Erro ao listar produtos:', erro.message);
        res.status(500).send('Erro ao carregar produtos.');
    }
});

// ABRIR FORMULÁRIO DE NOVO PRODUTO
router.get('/novo', async (req, res) => {
    try {
        const resCat = await BD.query('SELECT * FROM categorias ORDER BY nome ASC');
        res.render('produtos-form', { produto: null, categorias: resCat.rows, erro: null });
    } catch (erro) {
        console.error('Erro ao carregar categorias:', erro.message);
        res.render('produtos-form', { produto: null, categorias: [], erro: null });
    }
});

// SALVAR NOVO PRODUTO VINCULADO AO ID DA CATEGORIA (fk_categoria)
router.post('/novo', async (req, res) => {
    const { nome, modelo, marca, preco, fk_categoria, imagem, descricao } = req.body;
    const erroValidacao = validarProduto(req.body);
    const resCat = await BD.query('SELECT * FROM categorias ORDER BY nome ASC').catch(() => ({ rows: [] }));

    if (erroValidacao) {
        return res.render('produtos-form', {
            produto: { nome, modelo, marca, preco, fk_categoria, imagem, descricao },
            categorias: resCat.rows,
            erro: erroValidacao
        });
    }

    try {
        const catId = fk_categoria ? parseInt(fk_categoria, 10) : null;
        let nomeCategoria = null;
        if (catId) {
            const catEncontrada = resCat.rows.find(c => c.id === catId);
            if (catEncontrada) nomeCategoria = catEncontrada.nome;
        }

        await BD.query(
            'INSERT INTO produtos (nome, modelo, marca, preco, fk_categoria, tipos, imagem, descricao, estoque) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0)',
            [nome, modelo || null, marca || null, parseFloat(preco), catId, nomeCategoria, imagem || null, descricao || null]
        );
        res.redirect('/produtos');
    } catch (erro) {
        console.error('Erro ao cadastrar produto:', erro.message);
        res.render('produtos-form', {
            produto: { nome, modelo, marca, preco, fk_categoria, imagem, descricao },
            categorias: resCat.rows,
            erro: 'Erro ao cadastrar produto: ' + erro.message
        });
    }
});

// ABRIR FORMULÁRIO DE EDIÇÃO
router.get('/editar/:id', async (req, res) => {
    try {
        const resultado = await BD.query('SELECT * FROM produtos WHERE id = $1', [req.params.id]);
        if (resultado.rows.length === 0) {
            return res.redirect('/produtos');
        }
        const resCat = await BD.query('SELECT * FROM categorias ORDER BY nome ASC').catch(() => ({ rows: [] }));
        res.render('produtos-form', { produto: resultado.rows[0], categorias: resCat.rows, erro: null });
    } catch (erro) {
        console.error('Erro ao carregar produto:', erro.message);
        res.redirect('/produtos');
    }
});

// ATUALIZAR PRODUTO VINCULADO AO ID DA CATEGORIA (fk_categoria)
router.post('/editar/:id', async (req, res) => {
    const id = req.params.id;
    const { nome, modelo, marca, preco, fk_categoria, imagem, descricao } = req.body;
    const erroValidacao = validarProduto(req.body);
    const resCat = await BD.query('SELECT * FROM categorias ORDER BY nome ASC').catch(() => ({ rows: [] }));

    if (erroValidacao) {
        return res.render('produtos-form', {
            produto: { id, nome, modelo, marca, preco, fk_categoria, imagem, descricao },
            categorias: resCat.rows,
            erro: erroValidacao
        });
    }

    try {
        const catId = fk_categoria ? parseInt(fk_categoria, 10) : null;
        let nomeCategoria = null;
        if (catId) {
            const catEncontrada = resCat.rows.find(c => c.id === catId);
            if (catEncontrada) nomeCategoria = catEncontrada.nome;
        }

        await BD.query(
            'UPDATE produtos SET nome = $1, modelo = $2, marca = $3, preco = $4, fk_categoria = $5, tipos = $6, imagem = $7, descricao = $8 WHERE id = $9',
            [nome, modelo || null, marca || null, parseFloat(preco), catId, nomeCategoria, imagem || null, descricao || null, id]
        );
        res.redirect('/produtos');
    } catch (erro) {
        console.error('Erro ao editar produto:', erro.message);
        res.render('produtos-form', {
            produto: { id, nome, modelo, marca, preco, fk_categoria, imagem, descricao },
            categorias: resCat.rows,
            erro: 'Erro ao atualizar produto: ' + erro.message
        });
    }
});

// EXCLUIR PRODUTO
router.post('/excluir/:id', async (req, res) => {
    try {
        await BD.query('DELETE FROM produtos WHERE id = $1', [req.params.id]);
        res.redirect('/produtos');
    } catch (erro) {
        console.error('Erro ao excluir produto:', erro.message);
        res.status(500).send('Não é possível excluir este produto pois existem movimentações vinculadas a ele.');
    }
});

module.exports = router;