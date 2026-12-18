import {getLocale, locales, setLocale} from './PajeLocale.js';
const messages={
  'pt-BR':{section:'Idioma e região',language:'Idioma do Tribo'},
  'en-US':{section:'Language and region',language:'Tribo language'},
  'es-ES':{section:'Idioma y región',language:'Idioma de Tribo'}
};
export function localeSettingsMarkup() {
  const text=messages[getLocale()];
  return `<fieldset class="paje-settings-group" data-locale-group><legend>${text.section}</legend><label class="paje-field"><span>${text.language}</span><select data-paje-locale>${Object.entries(locales).map(([code,name])=>`<option value="${code}" ${code===getLocale()?'selected':''}>${name}</option>`).join('')}</select></label></fieldset>`;
}
export function bindLocaleSettings(root) {
  root.querySelector('[data-paje-locale]').addEventListener('change',event=>{
    const locale=setLocale(event.target.value);
    const group=root.querySelector('[data-locale-group]');
    group.querySelector('legend').textContent=messages[locale].section;
    group.querySelector('span').textContent=messages[locale].language;
  });
}
