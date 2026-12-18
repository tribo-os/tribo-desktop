import {policy} from './PanelPolicy.js';
/**
 * Pajé Desktop — ContextFeed
 *
 * O contexto vivo do sistema: quem apareceu no correio, que arquivos foram
 * mexidos, o que a Iara gerou, por onde o Curupira andou.
 *
 * Isso é possível porque o backend serve todas as aplicações da mesma origem —
 * logo, elas dividem o mesmo localStorage. O desktop lê o estado real dos
 * outros apps, sem inventar nada e sem precisar de um canal entre eles.
 */

import { api } from '../../../../paje-ui/js/core/Api.js';

const SOURCES = {
  mail: 'tupa_mail',
  files: 'saci_fs',
  images: 'iara_gallery',
  music: 'uirapuru_library',
  browser: 'curupira_data',
  media: 'boitata_library'
};

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}

/** Iniciais para o avatar da lista de pessoas. */
function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hue(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return hash % 360;
}

export class ContextFeed {
  /** Pessoas com quem o sistema trocou mensagens recentemente. */
  people(limit = 6) {
    const data = read(SOURCES.mail);
    if (!data?.messages) return [];

    const seen = new Map();
    [...data.messages]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .forEach(message => {
        const person = message.folder === 'sent' ? message.to?.[0] : message.from;
        if (!person?.email || seen.has(person.email)) return;

        seen.set(person.email, {
          name: person.name || person.email,
          email: person.email,
          initials: initials(person.name || person.email),
          hue: hue(person.email),
          unread: data.messages.filter(item => item.from?.email === person.email && !item.read).length,
          last: message.date
        });
      });

    return [...seen.values()].slice(0, limit);
  }

  /** Arquivos mexidos por último no workspace. */
  files(limit = 7) {
    if (!policy.recent) return [];
    const data = read(SOURCES.files);
    if (!data) return [];

    return Object.entries(data)
      .filter(([path, node]) => path && node?.type === 'file')
      .map(([path, node]) => ({
        name: node.name,
        path,
        size: node.size || 0,
        date: node.mtime || null
      }))
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
      .slice(0, limit);
  }

  /** Últimas imagens geradas pela Iara. */
  generations(limit = 8) {
    const items = read(SOURCES.images);
    if (!Array.isArray(items)) return [];

    return items.slice(0, limit).map(item => ({
      id: item.id,
      prompt: item.prompt || 'sem descrição',
      size: `${item.width}×${item.height}`,
      seed: item.seed,
      url: api(`/api/comfy/view?filename=${encodeURIComponent(item.image.filename)}`)
        + `&subfolder=${encodeURIComponent(item.image.subfolder || '')}`
        + `&type=${encodeURIComponent(item.image.type || 'output')}`
    }));
  }

  /** Páginas visitadas no Curupira. */
  visits(limit = 5) {
    const data = read(SOURCES.browser);
    if (!data?.history) return [];

    return data.history.slice(0, limit).map(entry => ({
      title: entry.title,
      url: entry.url,
      date: entry.date
    }));
  }

  /** Números de uma olhada só, para as fichas do HUD. */
  summary() {
    const mail = read(SOURCES.mail);
    const music = read(SOURCES.music);
    const files = read(SOURCES.files);

    return {
      unread: mail?.messages?.filter(message => !message.read && message.folder === 'inbox').length || 0,
      tracks: music?.tracks?.length || 0,
      files: files ? Object.values(files).filter(node => node?.type === 'file').length : 0,
      generations: (read(SOURCES.images) || []).length
    };
  }
}

export const context = new ContextFeed();
