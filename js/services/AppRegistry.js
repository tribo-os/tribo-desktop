import {policy} from './PanelPolicy.js';
/**
 * Pajé Desktop — AppRegistry
 *
 * O catálogo de aplicações do sistema. Alimenta os dois modos: o menu por
 * categorias do modo desktop e o anel do modo futurista.
 */

import { getLocale } from './PajeLocale.js';
export const storeName=()=>({'pt-BR':'Loja','en-US':'App Store','es-ES':'Tienda'}[getLocale()]||'Loja');

export const CATEGORIES = [
  { id:'dev', label:'Desenvolvimento', icon:'code', accent:'#448fc1' },
  { id: 'sistema', label: 'Sistema', icon: 'config', accent: '#E67E22' },
  { id: 'midia', label: 'Mídia', icon: 'album', accent: '#D4A017' },
  { id: 'rede', label: 'Rede', icon: 'album', accent: '#3498DB' },
  { id: 'criacao', label: 'Criação', icon: 'image', accent: '#9B59B6' },
  { id: 'ferramentas', label: 'Ferramentas', icon: 'code', accent: '#2ECC71' }
];

export const APPS = [{
  id: 'loja', get name(){return storeName()}, get subtitle(){return ({'pt-BR':'Componentes e aplicativos','en-US':'Components and apps','es-ES':'Componentes y aplicaciones'}[getLocale()])},
  tags: ['pacotes', 'instalação', 'drivers'], url: '/loja/', category: 'sistema',
  icon: 'package', accent: '#34776b', logo: '/app/paje/icons/system/apps/store.svg', width: 950, height: 680
}, {
  id: 'git-apps', name: 'Apps Git / Node', subtitle: 'Clonar, compilar e rodar apps em /usr/tribo/apps',
  tags: ['git', 'node', 'npm', 'yarn', 'web', 'instalar'], url: '/git-apps/', category: 'dev',
  icon: 'code', accent: '#2a6df4', width: 960, height: 700
}];

/**
 * Os programas da máquina, carregados do backend quando ele responde.
 *
 * Eles não entram em `APPS`: uma coisa é a aplicação do Pajé, que abre num
 * quadro da página; outra é o programa nativo, que abre numa janela do i3.
 * Misturar os dois numa lista só faria o resto do sistema ter de perguntar
 * "de que tipo é este?" a cada uso.
 */
export const NATIVE = [];

export const NATIVE_CATEGORY = {
  id: 'nativos', label: 'Programas', icon: 'package', accent: '#95A5A6'
};

export async function loadNative() {
  try {
    const { native } = await import('./NativeApps.js');
    const lista = await native.list();

    NATIVE.length = 0;
    NATIVE.push(...lista.map(item => ({
      id: item.id,
      name: item.name,
      subtitle: item.comment || item.category,
      icon: 'package',
      logo: item.icon ? native.iconUrl(item.id) : null,
      accent: NATIVE_CATEGORY.accent,
      category: 'nativos',
      kind: 'native',
      systemCategory: item.category
    })));

    return NATIVE;
  } catch {
    // Sem backend ou sem i3, o menu fica só com as aplicações do Pajé.
    return [];
  }
}

export function nativeById(id) {
  return NATIVE.find(item => item.id === id) || null;
}

/**
 * Os programas abertos há pouco.
 *
 * O anel do HUD não comporta 138 ícones — e não deveria: um anel com tudo é
 * uma lista redonda, não um atalho. O que cabe ali é o que se usa, e isso o
 * sistema descobre observando. A busca do menu continua cobrindo o resto.
 */
const RECENTES = 'paje_native_recent';

export function rememberNative(id) {
  if (!policy.usage) return;
  try {
    const anterior = JSON.parse(localStorage.getItem(RECENTES) || '[]');
    const lista = [id, ...anterior.filter(item => item !== id)].slice(0, 8);
    localStorage.setItem(RECENTES, JSON.stringify(lista));
  } catch {
    /* sem armazenamento: o anel fica com o atalho para o menu */
  }
}

export function recentNative(limit = 6) {
  if (!policy.usage) return [];
  try {
    const lista = JSON.parse(localStorage.getItem(RECENTES) || '[]');
    return lista.map(nativeById).filter(Boolean).slice(0, limit);
  } catch {
    return [];
  }
}

/** Categorias que têm ao menos uma aplicação, na ordem declarada. */
export function activeCategories() {
  return CATEGORIES.filter(category => APPS.some(app => app.category === category.id));
}

export function appsOf(categoryId) {
  if (categoryId === 'all') return [...APPS,...NATIVE];
  if (categoryId === NATIVE_CATEGORY.id) return NATIVE;
  return APPS.filter(app => app.category === categoryId);
}

export function appById(id) {
  return APPS.find(app => app.id === id) || null;
}

/**
 * A busca cobre os dois mundos, com as do Pajé na frente.
 *
 * São 138 programas nativos nesta máquina contra 8 aplicações do Pajé: sem
 * essa ordem, procurar "iara" devolveria meia dúzia de coisas antes dela.
 */
export function search(query) {
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const needle = normalize(String(query).trim());
  if (!needle) return [];

  const casa = item =>
    [item.name, item.subtitle, item.category, ...(item.tags || [])].some(value => value && normalize(value).includes(needle));

  return [...APPS.filter(casa), ...NATIVE.filter(casa)];
}
