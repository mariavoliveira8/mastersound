const express = require('express');
const router = express.Router();
const BD = require('../db');

// LISTAR MOVIMENTAÇÕES E PRODUTOS (E CARREGAR EDIÇÃO SE HOUVER ?editar=ID)
router.get('/', async (req, res) => {
    try {
        const resMov = await BD.query(`
            SELECT m.*, p.nome AS produto_nome, p.estoque AS estoque_atual
            FROM movimentacoes m
            INNER JOIN produtos p ON m.fk_produto = p.id
            ORDER BY m.data_movimentacao DESC, m.id DESC
        `);

        const resProd = await BD.query('SELECT id, nome, estoque FROM produtos ORDER BY nome ASC');

        let movEditando = null;
        if (req.query.editar) {
            const resEdit = await BD.query('SELECT * FROM movimentacoes WHERE id = $1', [req.query.editar]);
            if (resEdit.rows.length > 0) {
                movEditando = resEdit.rows[0];
            }
        }

        res.render('movimentacoes', {
            movimentacoes: resMov.rows,
            produtos: resProd.rows,
            movEditando,
            erro: req.query.erro || null
        });
    } catch (erro) {
        console.error('Erro ao carregar movimentações:', erro.message);
        res.status(500).send('Erro ao carregar movimentações: ' + erro.message);
    }
});

// REGISTRAR NOVA MOVIMENTAÇÃO (ENTRADA OU SAÍDA)
router.post('/novo', async (req, res) => {
    try {
        const { fk_produto, tipo, observacao } = req.body;
        const qtd = parseInt(req.body.quantidade, 10);

        if (!fk_produto || !qtd || qtd <= 0) {
            return res.redirect('/movimentacoes?erro=' + encodeURIComponent('Informe uma quantidade válida maior que zero.'));
        }

        if (observacao && observacao.length > 50) {
            return res.redirect('/movimentacoes?erro=' + encodeURIComponent(`A observação deve ter no máximo 50 caracteres (você digitou ${observacao.length}).`));
        }

        const resProd = await BD.query('SELECT estoque FROM produtos WHERE id = $1', [fk_produto]);
        if (resProd.rows.length === 0) {
            return res.redirect('/movimentacoes?erro=' + encodeURIComponent('Produto não encontrado.'));
        }

        const estoqueAtual = resProd.rows[0].estoque || 0;

        if (tipo === 'SAIDA' && qtd > estoqueAtual) {
            return res.redirect('/movimentacoes?erro=' + encodeURIComponent(`Estoque insuficiente! Saldo atual: ${estoqueAtual} unidade(s).`));
        }

        const novoEstoque = tipo === 'ENTRADA' ? estoqueAtual + qtd : estoqueAtual - qtd;

        await BD.query(
            'INSERT INTO movimentacoes (fk_produto, tipo, quantidade, observacao) VALUES ($1, $2, $3, $4)',
            [fk_produto, tipo, qtd, observacao || null]
        );

        await BD.query(
            'UPDATE produtos SET estoque = $1 WHERE id = $2',
            [novoEstoque, fk_produto]
        );

        res.redirect('/movimentacoes');
    } catch (erro) {
        console.error('Erro ao registrar movimentação:', erro.message);
        res.status(500).send('Erro ao registrar movimentação: ' + erro.message);
    }
});

// EDITAR MOVIMENTAÇÃO EXISTENTE (ESTORNA A ANTIGA E APLICA A NOVA)
router.post('/editar/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const { fk_produto, tipo, observacao } = req.body;
        const novaQtd = parseInt(req.body.quantidade, 10);

        if (!fk_produto || !novaQtd || novaQtd <= 0) {
            return res.redirect(`/movimentacoes?editar=${id}&erro=` + encodeURIComponent('Informe uma quantidade válida maior que zero.'));
        }

        if (observacao && observacao.length > 50) {
            return res.redirect(`/movimentacoes?editar=${id}&erro=` + encodeURIComponent(`A observação deve ter no máximo 50 caracteres (você digitou ${observacao.length}).`));
        }

        const resAntiga = await BD.query('SELECT * FROM movimentacoes WHERE id = $1', [id]);
        if (resAntiga.rows.length === 0) {
            return res.redirect('/movimentacoes');
        }
        const antiga = resAntiga.rows[0];

        const resProdNovo = await BD.query('SELECT estoque FROM produtos WHERE id = $1', [fk_produto]);
        let estoqueBase = Number(resProdNovo.rows[0].estoque) || 0;

        if (String(antiga.fk_produto) === String(fk_produto)) {
            estoqueBase = antiga.tipo === 'ENTRADA'
                ? estoqueBase - Number(antiga.quantidade)
                : estoqueBase + Number(antiga.quantidade);
        }

        if (tipo === 'SAIDA' && novaQtd > estoqueBase) {
            return res.redirect(`/movimentacoes?editar=${id}&erro=` + encodeURIComponent(`Estoque insuficiente para essa alteração! Saldo disponível: ${estoqueBase} un.`));
        }

        if (String(antiga.fk_produto) !== String(fk_produto)) {
            if (antiga.tipo === 'ENTRADA') {
                await BD.query('UPDATE produtos SET estoque = GREATEST(0, COALESCE(estoque, 0) - $1) WHERE id = $2', [antiga.quantidade, antiga.fk_produto]);
            } else {
                await BD.query('UPDATE produtos SET estoque = COALESCE(estoque, 0) + $1 WHERE id = $2', [antiga.quantidade, antiga.fk_produto]);
            }
        }

        const estoqueFinal = tipo === 'ENTRADA' ? estoqueBase + novaQtd : estoqueBase - novaQtd;

        await BD.query(
            'UPDATE movimentacoes SET fk_produto = $1, tipo = $2, quantidade = $3, observacao = $4 WHERE id = $5',
            [fk_produto, tipo, novaQtd, observacao || null, id]
        );

        await BD.query('UPDATE produtos SET estoque = $1 WHERE id = $2', [estoqueFinal, fk_produto]);

        res.redirect('/movimentacoes');
    } catch (erro) {
        console.error('Erro ao editar movimentação:', erro.message);
        res.status(500).send('Erro ao editar movimentação: ' + erro.message);
    }
});

// EXCLUIR REGISTRO DE MOVIMENTAÇÃO (ESTORNANDO O ESTOQUE)
router.post('/excluir/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const resMov = await BD.query('SELECT * FROM movimentacoes WHERE id = $1', [id]);

        if (resMov.rows.length > 0) {
            const mov = resMov.rows[0];
            if (mov.tipo === 'ENTRADA') {
                await BD.query('UPDATE produtos SET estoque = GREATEST(0, COALESCE(estoque, 0) - $1) WHERE id = $2', [mov.quantidade, mov.fk_produto]);
            } else {
                await BD.query('UPDATE produtos SET estoque = COALESCE(estoque, 0) + $1 WHERE id = $2', [mov.quantidade, mov.fk_produto]);
            }
            await BD.query('DELETE FROM movimentacoes WHERE id = $1', [id]);
        }

        res.redirect('/movimentacoes');
    } catch (erro) {
        console.error('Erro ao excluir movimentação:', erro.message);
        res.status(500).send('Erro ao excluir movimentação.');
    }
});

module.exports = router;