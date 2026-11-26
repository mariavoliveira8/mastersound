const express = require('express');
const router = express.Router();
const BD = require('../db');

// LISTAR CATEGORIAS
router.get('/', async (req, res) => {
    try {
        const resultado = await BD.query('SELECT * FROM categorias ORDER BY id ASC');
        res.render('categorias', { categorias: resultado.rows });
    } catch (erro) {
        console.error('Erro ao listar categorias:', erro.message);
        res.status(500).send('Erro ao carregar categorias.');
    }
});

// ABRIR FORMULÁRIO DE NOVA CATEGORIA
router.get('/novo', (req, res) => {
    res.render('categorias-form', { categoria: null, erro: null });
});

// SALVAR NOVA CATEGORIA (COM VALIDAÇÃO DE 50 E 100 CARACTERES)
router.post('/novo', async (req, res) => {
    const { nome, descricao } = req.body;

    if (nome && nome.length > 50) {
        return res.render('categorias-form', {
            categoria: { nome, descricao },
            erro: 'O nome da categoria deve ter no máximo 50 caracteres.'
        });
    }

    if (descricao && descricao.length > 100) {
        return res.render('categorias-form', {
            categoria: { nome, descricao },
            erro: `A descrição ultrapassou o limite de 100 caracteres (você digitou ${descricao.length}).`
        });
    }

    try {
        await BD.query(
            'INSERT INTO categorias (nome, descricao) VALUES ($1, $2)',
            [nome, descricao || null]
        );
        res.redirect('/categorias');
    } catch (erro) {
        console.error('Erro ao cadastrar categoria:', erro.message);
        res.render('categorias-form', {
            categoria: { nome, descricao },
            erro: 'Erro ao salvar categoria: ' + erro.message
        });
    }
});

// ABRIR FORMULÁRIO DE EDIÇÃO
router.get('/editar/:id', async (req, res) => {
    try {
        const resultado = await BD.query('SELECT * FROM categorias WHERE id = $1', [req.params.id]);
        if (resultado.rows.length === 0) {
            return res.redirect('/categorias');
        }
        res.render('categorias-form', { categoria: resultado.rows[0], erro: null });
    } catch (erro) {
        console.error('Erro ao carregar categoria:', erro.message);
        res.redirect('/categorias');
    }
});

// ATUALIZAR CATEGORIA (COM VALIDAÇÃO DE 50 E 100 CARACTERES)
router.post('/editar/:id', async (req, res) => {
    const id = req.params.id;
    const { nome, descricao } = req.body;

    if (nome && nome.length > 50) {
        return res.render('categorias-form', {
            categoria: { id, nome, descricao },
            erro: 'O nome da categoria deve ter no máximo 50 caracteres.'
        });
    }

    if (descricao && descricao.length > 100) {
        return res.render('categorias-form', {
            categoria: { id, nome, descricao },
            erro: `A descrição ultrapassou o limite de 100 caracteres (você digitou ${descricao.length}).`
        });
    }

    try {
        await BD.query(
            'UPDATE categorias SET nome = $1, descricao = $2 WHERE id = $3',
            [nome, descricao || null, id]
        );
        res.redirect('/categorias');
    } catch (erro) {
        console.error('Erro ao editar categoria:', erro.message);
        res.render('categorias-form', {
            categoria: { id, nome, descricao },
            erro: 'Erro ao atualizar categoria: ' + erro.message
        });
    }
});

// EXCLUIR CATEGORIA
router.post('/excluir/:id', async (req, res) => {
    try {
        await BD.query('DELETE FROM categorias WHERE id = $1', [req.params.id]);
        res.redirect('/categorias');
    } catch (erro) {
        console.error('Erro ao excluir categoria:', erro.message);
        res.status(500).send('Não é possível excluir esta categoria pois existem produtos vinculados a ela.');
    }
});

module.exports = router;