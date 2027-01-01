// Roda no container do servico-autenticacao local, logo depois das migrations (docker-compose.auth.yml). Idempotente.
// 1. Tira os valores de PRODUÇÃO que as migrations gravam (endereços, credenciais dos provedores): vale o ambiente.
// 2. Cadastra o aplicativo do template, os perfis, a origem de retorno do login e a conta de teste com o perfil ADMIN.
// Nunca aponte este script para um banco que não seja o do login local.
const { Client } = require('pg');
const bcrypt = require('bcrypt');

const APLICATIVO = { uuid: '7d3f1c52-9a4e-4b86-8f0d-2c61e5a7b930', nome: 'Template' };
// COLABORADOR é o perfil que o servico-autenticacao dá a quem entra pela primeira vez.
const PERFIS = [
  ['CLIENTE', 'Cliente'],
  ['COLABORADOR', 'Perfil padrão inicial'],
  ['ADMIN', 'Administrador'],
];
const VARIAVEIS = [['REDIRECT_ORIGENS', 'http://localhost:4400']];
const CONTA = { email: 'teste@template.test', senha: 'Teste@123', nome: 'Teste', sobrenome: 'Template', perfil: 'ADMIN' };

(async () => {
  if (process.env.NODE_ENV === 'production') throw new Error('semear.js é só para o login local');
  const c = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
  });
  await c.connect();
  try {
    await c.query('BEGIN');
    await c.query('UPDATE tb_parametros_autenticacao SET valor = NULL WHERE valor IS NOT NULL');
    await c.query('DELETE FROM tb_aplicativo_variaveis');

    await c.query(
      `INSERT INTO tb_aplicativos (nome, uuid, situacao) VALUES ($1, $2::uuid, 'ATIVO') ON CONFLICT (uuid) DO NOTHING`,
      [APLICATIVO.nome, APLICATIVO.uuid],
    );
    const { rows: [app] } = await c.query('SELECT id FROM tb_aplicativos WHERE uuid = $1::uuid', [APLICATIVO.uuid]);

    for (const [nome, descricao] of PERFIS) {
      await c.query(
        `INSERT INTO tb_perfis (aplicativo_id, nome, descricao, situacao)
         SELECT $1, $2::varchar, $3, 'ATIVO'
         WHERE NOT EXISTS (SELECT 1 FROM tb_perfis WHERE aplicativo_id = $1 AND nome = $2::varchar AND excluido_em IS NULL)`,
        [app.id, nome, descricao],
      );
    }
    for (const [chave, valor] of VARIAVEIS) {
      await c.query(
        `INSERT INTO tb_aplicativo_variaveis (chave, valor, aplicativo_id) VALUES ($1, $2, $3)
         ON CONFLICT (aplicativo_id, chave) DO UPDATE SET valor = EXCLUDED.valor`,
        [chave, valor, app.id],
      );
    }

    const existente = await c.query(
      'SELECT id FROM tb_usuarios WHERE aplicativo_id = $1 AND lower(email) = $2 AND excluido_em IS NULL',
      [app.id, CONTA.email],
    );
    let usuarioId = existente.rows[0]?.id;
    if (!usuarioId) {
      const { rows: [novo] } = await c.query(
        `INSERT INTO tb_usuarios (aplicativo_id, nome, sobrenome, email, senha, provedor, situacao)
         VALUES ($1, $2, $3, $4, $5, 'INTERNO', 'ATIVO') RETURNING id`,
        [app.id, CONTA.nome, CONTA.sobrenome, CONTA.email, await bcrypt.hash(CONTA.senha, 10)],
      );
      usuarioId = novo.id;
    }
    await c.query(
      `INSERT INTO tb_usuario_perfis (usuario_id, perfil_id)
       SELECT $1, p.id FROM tb_perfis p WHERE p.aplicativo_id = $2 AND p.nome = $3 AND p.excluido_em IS NULL
       ON CONFLICT DO NOTHING`,
      [usuarioId, app.id, CONTA.perfil],
    );
    await c.query('COMMIT');
    console.log(`[login-local] aplicativo ${APLICATIVO.nome} e conta ${CONTA.email} prontos`);
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    await c.end();
  }
})().catch((e) => {
  console.error(`[login-local] falha ao preparar os dados: ${e.message}`);
  process.exit(1);
});
