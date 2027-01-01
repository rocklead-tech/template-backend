import { registrarParametros } from '@shared/utils/parametros-sistema';

// O grupo "servicos" é do shared (registrado ao importar o catálogo).
registrarParametros(
  [],
  [
    {
      chave: 'SERVICO_TEMPLATE_URL',
      grupo: 'servicos',
      rotulo: 'Serviço de produtos',
      descricao: 'Endereço do servico-template, sem /api. Cadastro de produtos.',
      tipo: 'url',
      padrao: 'http://localhost:3030',
    },
  ],
);
