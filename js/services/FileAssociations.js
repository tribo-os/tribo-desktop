const legacy='/api/loja/apps/associacoes';
const formats='/api/apps/service-workspace.files/formatos';
const epub='application/epub+zip';

async function request(url,change){
  const response=await fetch(url,change?{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(change)}:{cache:'no-store'});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw Error(typeof data?.detail==='string'?data.detail:'HTTP '+response.status);
  return data;
}

export async function fileAssociations(){
  const [base,registered]=await Promise.all([request(legacy),
    request(formats).catch(()=>null)]);
  if(!registered)return {...base,managed:false};
  const apps=[...new Map([...base.apps,...registered.apps].map(app=>[app.id,app])).values()];
  const types={...base.types,...registered.types};
  const choices={...base.choices,...registered.choices};
  const defaults={...base.defaults,...registered.defaults};
  for(const [mime,item] of Object.entries(registered.types)){
    const options=choices[mime];
    const chosen=defaults[mime];
    const inherited=defaults[item.group];
    item.handler=options.includes(chosen)?chosen:
      mime!==epub&&options.includes(inherited)?inherited:item.handler;
    if(!Object.hasOwn(registered.overrides,mime))item.icon=base.overrides[mime]||item.icon;
  }
  return {...base,apps,types,choices,defaults,icons:registered.icons.length?registered.icons:base.icons,managed:true};
}

export async function saveFileAssociation(change){
  await request(change.kind==='defaults'&&!change.key.includes('/')?legacy:formats,change);
  return fileAssociations();
}

export async function setEpubDefault(answer){
  const base=await request(legacy);
  return request(formats+'/epub',{answer,current:base.defaults[epub]||null});
}
