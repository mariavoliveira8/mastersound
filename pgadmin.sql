-- =========================================================================
-- BANCO DE DADOS COMPLETO: MASTER SOUND
-- Script unificado com tabelas, relacionamentos (FK) e validações
-- =========================================================================

-- 1. TABELA DE CATEGORIAS
CREATE TABLE IF NOT EXISTS categorias (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(50) NOT NULL,
    descricao VARCHAR(150)
);

-- 2. TABELA DE PRODUTOS (COM CHAVE ESTRANGEIRA PARA CATEGORIAS E ESTOQUE)
CREATE TABLE IF NOT EXISTS produtos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(60) NOT NULL,
    modelo VARCHAR(40),
    marca VARCHAR(40),
    preco NUMERIC(10, 2) NOT NULL CHECK (preco > 0),
    fk_categoria INTEGER,
    tipos VARCHAR(40),
    imagem VARCHAR(150),
    descricao VARCHAR(120),
    estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0),
    CONSTRAINT fk_produtos_categoria
        FOREIGN KEY (fk_categoria)
        REFERENCES categorias(id)
        ON DELETE SET NULL
);

-- 3. TABELA DE MOVIMENTAÇÕES DE ESTOQUE (COM CHAVE ESTRANGEIRA PARA PRODUTOS)
CREATE TABLE IF NOT EXISTS movimentacoes (
    id SERIAL PRIMARY KEY,
    fk_produto INTEGER NOT NULL,
    tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('ENTRADA', 'SAIDA')),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    observacao VARCHAR(50),
    data_movimentacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_movimentacoes_produto
        FOREIGN KEY (fk_produto)
        REFERENCES produtos(id)
        ON DELETE RESTRICT
);

-- 4. TABELA DE USUÁRIOS
CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(80) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    cpf VARCHAR(14) NOT NULL,
    data_nascimento DATE,
    senha VARCHAR(8) NOT NULL
);

-- =========================================================================
-- GARANTIA DE COLUNAS E CHAVES CASO AS TABELAS JÁ EXISTAM NO SEU BANCO
-- =========================================================================

ALTER TABLE produtos ADD COLUMN IF NOT EXISTS fk_categoria INTEGER;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS estoque INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_produtos_categoria'
    ) THEN
        ALTER TABLE produtos
        ADD CONSTRAINT fk_produtos_categoria
        FOREIGN KEY (fk_categoria) REFERENCES categorias(id)
        ON DELETE SET NULL;
    END IF;
END $$;

-- =========================================================================
-- USUÁRIO ADMINISTRADOR PADRÃO (CASO AINDA NÃO EXISTA)
-- =========================================================================

INSERT INTO usuarios (nome, email, cpf, data_nascimento, senha)
SELECT 'Administrador', 'admin@mastersound.com', '000.000.000-00', '2000-01-01', '123456'
WHERE NOT EXISTS (
    SELECT 1 FROM usuarios WHERE email = 'admin@mastersound.com'
);
