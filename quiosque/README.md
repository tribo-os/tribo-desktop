# Captura de aplicativos internos do Tribo Desktop

O Gravador seleciona um aplicativo pela lista de janelas do Tribo. O módulo do Firefox captura o quadro desse aplicativo, incluindo o Terminal e a Loja. A fonte **Janela do sistema** continua usando o seletor do Firefox para janelas externas.

- `capture/` contém os módulos do quiosque que capturam o quadro.
- `paje-capture.cfg` é o bloco de registro desses módulos na configuração do Firefox.
- `atualizar-captura.py` verifica e atualiza o Firefox do Tribo numa instalação existente. Sem argumentos, verifica a compatibilidade. `--aplicar` grava um backup antes da instalação. `--restaurar CAMINHO` restaura o backup. A mudança passa a valer na próxima sessão gráfica.
- `integracao-nucleo.patch` reúne a integração para futuras versões do núcleo do Tribo OS. Inclui a configuração do Firefox, a entrega dos módulos na imagem, o acesso do worker do Saci ao Xorg e a entrega das fontes locais do Pajé na tela de login.

Na Loja, abra a ficha do **Tribo Desktop** e escolha **Atualizar quiosque**.
A ação usa o instalador administrativo da Loja e confere a origem da versão instalada.
Ao concluir, saia da sessão gráfica e entre novamente para carregar o módulo no Firefox.

Para integrar na árvore de compilação do Tribo OS, confira o patch na base em uso e inclua os dois módulos de `capture/` em `instalador/quiosque/capture/` nessa árvore. O atualizador de uma instalação existente atua somente no módulo de captura do Firefox.
