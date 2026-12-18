// Activity of streams opened by the Pajé browser context. Never infer capture
// from permission alone; report only living tracks belonging to a stream.
const tracked=new Set();
let previous='';
function publish(){
  const state={camera:false,microphone:false,screen:false};
  for(const item of tracked){
    const tracks=item.stream.getTracks().filter(track=>track.readyState==='live');
    if(!tracks.length){tracked.delete(item);continue}
    for(const track of tracks){
      if(track.kind==='audio')state.microphone=true;
      if(track.kind==='video')state[item.display?'screen':'camera']=true;
    }
  }
  const now=JSON.stringify(state);
  if(now!==previous){previous=now;window.dispatchEvent(new CustomEvent('paje:media-state',{detail:state}));}
}
const devices=navigator.mediaDevices;
if(devices){
  for(const method of ['getUserMedia','getDisplayMedia']){
    if(typeof devices[method]!=='function')continue;
    const original=devices[method].bind(devices);
    try{devices[method]=async (...args)=>{
      const stream=await original(...args);
      tracked.add({stream,display:method==='getDisplayMedia'});
      for(const track of stream.getTracks())track.addEventListener('ended',publish,{once:true});
      publish();return stream;
    }}catch{ /* Browser does not allow modification. No simulated status. */ }
  }
}
setInterval(publish,500);
