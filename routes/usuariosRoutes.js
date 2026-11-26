const express = require('express');
const router = express.Router();
const BD = require('../db');

function limparEValidarCPF(cpfBruto) {
    const apenasNumeros = String(cpfBruto || '').replace(/\D/g, '');
    if (apenasNumeros.length !== 11) {
        return { valido: false, erro: 'O CPF deve conter exatamente 11 dígitos numéricos (ex: 000.000.000-00).' };
    }
    const formatado = apenasNumeros.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    return { valido: true, apenasNumeros, formatado };
}

// LISTAR USUÁRIOS
router.get('/', async (req, res) => {
    try {
        const resultado = await BD.query('SELECT * FROM usuarios ORDER BY id ASC');
        res.render('usuarios', { usuarios: resultado.rows });
    } catch (erro) {
        console.error('Erro ao listar usuários:', erro.message);
        res.status(500).send('Erro ao carregar usuários.');
    }
});

// ABRIR FORMULÁRIO DE NOVO USUÁRIO
router.get('/novo', (req, res) => {
    res.render('usuarios-form', { usuario: null, erro: null });
});

// SALVAR NOVO USUÁRIO
router.post('/novo', async (req, res) => {
    const { nome, email, cpf, data_nascimento, senha } = req.body;
    const validacaoCpf = limparEValidarCPF(cpf);

    if (!validacaoCpf.valido) {
        return res.render('usuarios-form', {
            usuario: { nome, email, cpf, data_nascimento, senha },
            erro: validacaoCpf.erro
        });
    }

    if (!senha || senha.length > 8) {
        return res.render('usuarios-form', {
            usuario: { nome, email, cpf, data_nascimento, senha },
            erro: 'A senha deve ter no máximo 8 caracteres.'
        });
    }

    try {
        await BD.query(
            'INSERT INTO usuarios (nome, email, cpf, data_nascimento, senha) VALUES ($1, $2, $3, $4, $5)',
            [nome, email, validacaoCpf.formatado, data_nascimento || null, senha]
        );
        res.redirect('/usuarios');
    } catch (erro) {
        console.error('Erro ao cadastrar usuário:', erro.message);
        res.render('usuarios-form', {
            usuario: { nome, email, cpf, data_nascimento, senha },
            erro: 'Erro ao cadastrar usuário: ' + erro.message
        });
    }
});

// ABRIR FORMULÁRIO DE EDIÇÃO
router.get('/editar/:id', async (req, res) => {
    try {
        const resultado = await BD.query('SELECT * FROM usuarios WHERE id = $1', [req.params.id]);
        if (resultado.rows.length === 0) {
            return res.redirect('/usuarios');
        }
        res.render('usuarios-form', { usuario: resultado.rows[0], erro: null });
    } catch (erro) {
        console.error('Erro ao carregar usuário:', erro.message);
        res.redirect('/usuarios');
    }
});

// ATUALIZAR USUÁRIO
router.post('/editar/:id', async (req, res) => {
    const id = req.params.id;
    const { nome, email, cpf, data_nascimento, senha } = req.body;
    const validacaoCpf = limparEValidarCPF(cpf);

    if (!validacaoCpf.valido) {
        return res.render('usuarios-form', {
            usuario: { id, nome, email, cpf, data_nascimento, senha },
            erro: validacaoCpf.erro
        });
    }

    if (!senha || senha.length > 8) {
        return res.render('usuarios-form', {
            usuario: { id, nome, email, cpf, data_nascimento, senha },
            erro: 'A senha deve ter no máximo 8 caracteres.'
        });
    }

    try {
        await BD.query(
            'UPDATE usuarios SET nome = $1, email = $2, cpf = $3, data_nascimento = $4, senha = $5 WHERE id = $6',
            [nome, email, validacaoCpf.formatado, data_nascimento || null, senha, id]
        );
        res.redirect('/usuarios');
    } catch (erro) {
        console.error('Erro ao editar usuário:', erro.message);
        res.render('usuarios-form', {
            usuario: { id, nome, email, cpf, data_nascimento, senha },
            erro: 'Erro ao atualizar usuário: ' + erro.message
        });
    }
});

// EXCLUIR USUÁRIO
router.post('/excluir/:id', async (req, res) => {
    try {
        await BD.query('DELETE FROM usuarios WHERE id = $1', [req.params.id]);
        res.redirect('/usuarios');
    } catch (erro) {
        console.error('Erro ao excluir usuário:', erro.message);
        res.status(500).send('Erro ao excluir usuário.');
    }
});

module.exports = router;