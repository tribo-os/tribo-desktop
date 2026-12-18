/**
 * Pajé Desktop — NativeApps
 *
 * Os programas que já existem na máquina, e as janelas que eles abrem.
 *
 * A concha do Pajé é uma página; um programa nativo é uma janela X de verdade,
 * gerenciada pelo i3. Os dois convivem sem um fingir ser o outro: a página
 * desenha a moldura — título, botões, sombra — e diz ao i3 onde a janela deve
 * ficar. Não há captura de tela nem reparentamento; é a janela real, colada no
 * quadro que a página reservou para ela.
 *
 * Uma consequência honesta disso: janela X fica acima do navegador, sempre.
 * Por isso, quando o HUD ou o menu abrem, as janelas nativas vão para a
 * scratchpad do i3 — some da tela, continua viva, e volta intacta.
 */

import { apiFetch } from '../../../../paje-ui/js/core/Api.js';

async function pedir(caminho, corpo) {
  const resposta = await apiFetch(caminho, corpo ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo)
  } : undefined);

  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.error || `o backend respondeu ${resposta.status}`);
  return dados;
}

export const native = {
  /** O catálogo do sistema, lido dos arquivos .desktop. */
  async list() {
    const { apps } = await pedir('/api/apps');
    return apps;
  },

  iconUrl: (id) => `/api/apps/${encodeURIComponent(id)}/icon`,

  state: () => pedir('/api/wm/state'),

  launch: (app, frame) => pedir('/api/wm/launch', { app, frame }),

  /** Cola a janela no quadro. Chamado muitas vezes durante um arrasto. */
  place: (id, frame) => pedir('/api/wm/place', { id, ...frame }),

  action: (id, action) => pedir('/api/wm/action', { id, action })
};

/**
 * O retângulo de um elemento em coordenadas de tela.
 *
 * O i3 trabalha em pixels da tela; a página, em pixels de CSS dentro do seu
 * próprio quadro. No modo quiosque os dois coincidem, mas a conta completa
 * também vale numa janela comum — e numa tela de alta densidade, onde um pixel
 * de CSS não é um pixel de tela.
 */
export function screenRect(element) {
  const caixa = element.getBoundingClientRect();
  const densidade = window.devicePixelRatio || 1;

  // A moldura do navegador ocupa o topo; o que sobra é a área da página.
  const cromoAcima = window.outerHeight - window.innerHeight;

  return {
    x: Math.round((window.screenX + caixa.x) * densidade),
    y: Math.round((window.screenY + cromoAcima + caixa.y) * densidade),
    width: Math.round(caixa.width * densidade),
    height: Math.round(caixa.height * densidade)
  };
}
