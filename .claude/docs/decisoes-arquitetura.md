# Decisões de arquitetura

1. **BFF como único servidor do front:** chaves de serviço, ids e sessão ficam no servidor.
2. **Monólito modular:** um deploy, fronteiras conferidas por lint.
3. **Sem banco por padrão:** um BFF de repasse não precisa. `BANCO_ATIVO=true` liga o `BancoModule` sem mudar o resto.
4. **Parâmetros sem tabela:** ambiente e padrão do catálogo; mesma validação de quando houver tabela.
5. **Sessão em memória:** montada a partir do token; o token é conferido no serviço a cada requisição. Com mais de uma
   réplica, cada uma monta a sua.
6. **Ids públicos cifrados:** AES determinístico (`ID_PUBLICO_CHAVE`); trocar a chave invalida links.
7. **Um cliente HTTP comum** para os serviços, com a conversão de erro num lugar só.
8. **Módulo produto é exemplo** e sai no projeto novo; por isso nada do núcleo depende dele.
