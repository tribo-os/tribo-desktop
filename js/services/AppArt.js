const base='/app/paje/icons/system/apps/';
const drawings={
 'system.settings':['#657c90','M9 7h25m8 0h4M0 22h8m8 0h22M3 36h21m8 0h7M34 3h7v8h-7zM8 18h8v8H8zM24 32h8v8h-8z'],
 'development.ide':['#277aaa','M12 10 1 21l11 11m18-22 11 11-11 11M25 4l-8 34'],
 'chat.tribo':['#008479','M3 4h36v26H20L9 39v-9H3zM12 17h1m7 0h1m7 0h1'],
 'video.player':['#c05535','M2 7h38v28H2zM17 14l10 7-10 7z'],
 'audio.player':['#7958b5','M5 16v10m8-18v26m8-32v38m8-30v22m8-17v12'],
 'mail.client':['#356dba','M1 6h40v30H1zM2 8l19 15L40 8'],
 'system.dashboard':['#396687','M2 35V7m0 28h38M8 26l9-13 8 8 12-15'],
 'vlc':['#c95e13','M18 3h6l10 32H8zM4 36h34M16 13h10m-14 11h18']
};
export function art(id,name,services=[]){
 if(id==='terminal')return base+'terminal.svg';
 if(id==='externo-firefox')return base+'firefox.png';
 const key=services.find(s=>Object.hasOwn(drawings,s)) || id.replace(/^externo-(port-)?/,'');
 const initial=String(name).match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase()||'•';
 const [color,path]=Object.hasOwn(drawings,key)?drawings[key]:['#446779',null];
 const mark=path?'<path transform="translate(11 11)" fill="none" stroke="white" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" d="'+path+'"/>':'<text x="32" y="44" text-anchor="middle" font-family="sans-serif" font-size="34" font-weight="bold" fill="white">'+initial+'</text>';
 return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="'+color+'"/><stop offset="1" stop-color="#182335"/></linearGradient></defs><rect x="3" y="3" width="58" height="58" rx="14" fill="url(#a)" stroke="'+color+'"/>'+mark+'</svg>');
}
