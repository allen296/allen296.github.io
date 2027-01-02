// Analítica opcional. Enviar solo categorías cerradas, nunca valores de formularios ni URL del visitante.
(()=>{
  'use strict';
  const site=document.currentScript.dataset.site;
  if(window!==top || location.origin!=='https://www.viscosoperosabroso.com')return;
  const key='vps.metricas.1', ttl=180*86400000;
  let frame=null, ready=false, queue=[], view=site;
  const allowed=(value,list)=>list.split(' ').includes(value)?value:'';
  function send(event='',option=''){
    if(!frame)return;
    const message={type:'vps:ga4',view,event,option};
    if(site==='inicio'||site==='commander'){
      // Conservar solo el origen externo que llevó a la portada, sin ruta ni parámetros.
      try{const ref=new URL(document.referrer);if(/^https?:$/.test(ref.protocol)&&ref.origin!==location.origin)message.origin=ref.origin}catch{}
    }
    if(ready)frame.contentWindow?.postMessage(message,location.origin);
    else if(queue.length<32)queue.push(message);
  }
  window.addEventListener('message',e=>{
    if(!frame || e.source!==frame.contentWindow || e.origin!==location.origin || e.data!=='vps:ready')return;
    ready=true;
    for(const msg of queue)frame.contentWindow.postMessage(msg,location.origin);
    queue=[];
  });
  const host=document.createElement('div'), root=host.attachShadow({mode:'open'});
  host.id='vps-metricas';
  root.innerHTML=`<style>
  :host{all:initial;position:fixed;inset:auto 0 0 0;z-index:2147483645;pointer-events:none;color-scheme:light;font:14px/1.45 system-ui,sans-serif}
  *{box-sizing:border-box}[hidden]{display:none!important}
  section,button{pointer-events:auto}
  section{margin:0 auto max(12px,env(safe-area-inset-bottom));width:min(510px,94vw);max-height:85dvh;overflow:auto;background:#fffefa;color:#22382f;border:1px solid #becac1;box-shadow:0 6px 36px #152b2840;border-radius:16px;padding:17px 19px}
  strong{font-size:16px}p{margin:6px 0 14px}div{display:flex;gap:10px}
  button{font:600 14px system-ui;cursor:pointer;background:#214b40;color:white;padding:11px 15px;border:0;border-radius:10px;flex:1}
  button:hover{background:#356859}button:focus-visible{outline:3px solid #d88a26;outline-offset:2px}
  #settings{position:absolute;bottom:max(5px,env(safe-area-inset-bottom));right:5px;border:1px solid #79988a;background:#fffefa;color:#244a40;border-radius:50%;width:29px;height:29px;padding:5px;display:grid;place-items:center;opacity:.8}
  #settings:hover,#settings:focus-visible{opacity:1}
  </style><section role="region" aria-label="Estadísticas opcionales" hidden>
  <strong>Estadísticas opcionales</strong>
  <p>¿Aceptas que use Google Analytics para saber qué secciones y funciones se utilizan? Google usará cookies para medir visitas e interacciones. No envío nombres de familiares, búsquedas, fotos ni enlaces privados. Puedes cambiar tu elección en el icono de estadísticas.</p>
  <div><button id="no">Rechazar</button><button id="yes">Aceptar</button></div></section>
  <button id="settings" title="Preferencias de estadísticas" aria-label="Preferencias de estadísticas" hidden><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 14h12M3 11V8m5 3V2m5 9V5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`;
  const panel=root.querySelector('section'),settings=root.getElementById('settings');
  function read(){
    try{const item=JSON.parse(localStorage.getItem(key));if(item?.until>Date.now()&&typeof item.yes==='boolean')return item.yes}catch{}
    return null;
  }
  function apply(yes){
    panel.hidden=yes!==null;settings.hidden=!panel.hidden;
    if(!yes){
      frame?.remove();frame=null;ready=false;queue=[];
      if(yes===false)try{
        for(const name of ['_ga','_ga_96BWERYDM0'])for(const domain of ['','; Domain=viscosoperosabroso.com','; Domain=www.viscosoperosabroso.com'])
          document.cookie=name+'=; Max-Age=0; Path=/'+domain;
      }catch{}
      return;
    }
    if(frame)return;
    frame=document.createElement('iframe');frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;frame.style.cssText='position:fixed!important;top:0;left:0;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important;border:0';frame.title='Estadísticas';
    frame.referrerPolicy='no-referrer';frame.src='/metricas.html?v=58';document.body.append(frame);send();
    if(site==='familia' && document.querySelector('#gate')?.hidden)send('arbol_acceso');
  }
  function choose(yes){
    try{localStorage.setItem(key,JSON.stringify({yes,until:Date.now()+ttl}))}catch{}
    apply(yes);settings.focus({preventScroll:true});
  }
  root.getElementById('yes').onclick=()=>choose(true);
  root.getElementById('no').onclick=()=>choose(false);
  settings.onclick=()=>{settings.hidden=true;panel.hidden=false;root.getElementById('no').focus({preventScroll:true})};
  window.addEventListener('storage',e=>{if(!e.key||e.key===key)apply(read())});
  window.addEventListener('pageshow',e=>{if(e.persisted)apply(read())});
  function home(){
    if(site==='inicio'){
      const route=()=>allowed(location.hash.slice(1),'commander proyectos')||'inicio';
      view=route();
      window.addEventListener('hashchange',()=>{if(view!==route()){view=route();send()}});
    }
    document.addEventListener('click',e=>{
      const a=e.target.closest('a');
      if(a?.href==='https://www.commazos.com/')send('portada_proyecto','commazos');
      if(a?.pathname==='/familia/'||a?.pathname==='/shadesmar/')send('portada_proyecto',a.pathname==='/familia/'?'familia':'shadesmar');
      if(e.target.closest('#theme-toggle'))send('portada_tema');
    },true);
  }
  function cards(){
    document.addEventListener('change',e=>{
      const el=e.target;
      const option=el.matches('input[data-color]')?'color':el.id.replace(/[1-4]$/,'');
      if(allowed(option,'lock legendary random color')){
        const color=option==='color'&&allowed(el.value,'W U B R G C')?'_'+el.value.toLowerCase():'';
        send('commander_filtro',option+color+(el.checked?'_si':'_no'));
      }
    });
    document.addEventListener('click',e=>{if(e.target.closest('#randomize'))send('commander_sorteo')},true);
    window.addEventListener('vps:carta',e=>{if(e.detail==='error')send('commander_error');else if(e.detail==='ok'||/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(e.detail))send('commander_carta',e.detail==='ok'?'':e.detail)});
  }
  function atlas(){
    let timer;
    document.addEventListener('input',e=>{
      if(!e.target.matches('input[type=search],#search,#relationshipSearch'))return;
      clearTimeout(timer);
      if(frame && e.target.value.trim())timer=setTimeout(()=>send('shadesmar_busqueda'),700);
    });
    window.addEventListener('vps:personaje',e=>{
      if(!window.ATLAS_DATA?.cast?.some(person=>person.id===e.detail))return;
      if(typeof e.detail==='string' && /^[a-z0-9_-]{1,48}$/i.test(e.detail))send('shadesmar_personaje',e.detail.toLowerCase());
      else send('shadesmar_personaje');
    });
    window.addEventListener('vps:enlace',()=>send('shadesmar_conexion','red'));
    const main=document.getElementById('atlasLayout');
    if(main){
      let current=main.dataset.view;
      new MutationObserver(()=>{
        const next=allowed(main.dataset.view,'map relationships heralds spren');
        if(next&&next!==current){current=next;send('shadesmar_seccion',next)}
      }).observe(main,{attributes:true,attributeFilter:['data-view']});
    }
    document.addEventListener('change',e=>{
      if(e.target.id==='relationshipWith'&&e.target.value)send('shadesmar_conexion','selector');
      if(e.target.id==='relationshipMode'||e.target.id==='relationshipDepth')send('shadesmar_relaciones');
      if(e.target.id==='chapter')send('shadesmar_capitulo');
    });
    document.addEventListener('click',e=>{
      const btn=e.target.closest('button');
      if(btn?.matches('.reveal-surface:not(:disabled)'))send('shadesmar_conexion','revelar');
      if(btn?.matches('.relationship-contact'))send('shadesmar_conexion','contacto');
      const id=btn?.id;
      if(allowed(id,'next prev play'))send('shadesmar_capitulo',id);
      if(allowed(id,'planeRoshar planeShadesmar'))send('shadesmar_plano',id.toLowerCase());
    },true);
    const answers=document.getElementById('answerPanel');
    if(answers)new MutationObserver(()=>{if(!answers.hidden)send('shadesmar_conexion','detalle')}).observe(answers,{attributes:true,attributeFilter:['hidden']});
  }
  function family(){
    window.addEventListener('message',e=>{
      const main=document.querySelector('iframe.private-view');
      if(!main||main.contentWindow!==e.source||e.origin!=='null'||e.data?.action!=='vps-stat')return;
      const event=allowed(e.data.event,'vista ficha foto mapa fuente');
      const option=allowed(e.data.option,'fan all branch tree archive time places history zoom provincia lugar');
      if(event)send('arbol_'+event,option);
    });
    const gate=document.querySelector('#gate');
    if(gate)new MutationObserver(()=>{if(gate.hidden)send('arbol_acceso')}).observe(gate,{attributes:true,attributeFilter:['hidden']});
  }
  function house(){
    const room=label=>({'dormitorio principal':'dormitorio','dormitorio amarillo':'dormitorio','ventana del salon':'salon',cocina:'cocina',comedor:'comedor',salon:'salon',estudio:'estudio',dormitorio:'dormitorio',bano:'bano',entrada:'entrada',pasillo:'pasillo'})[label?.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')]||'otra';
    const furniture=k=>allowed(k,'kitchen center pantry table chairs ledge lounge bay storage study bed suite wardrobe dresser bath wc')||'otro';
    document.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.matches('#destinations button,.tags button'))return send('casa_estancia',room(b.textContent));
      if(b.id.startsWith('room-'))return send('casa_estancia',room(b.textContent));
      if(allowed(b.dataset.mode,'model plan walk'))return send('casa_vista',b.dataset.mode);
      if(b.matches('#shelfList [role=switch]'))return send('casa_mueble','estante');
      if(b.closest('.item .pair'))return send('casa_mueble',furniture(b.closest('.item').id.slice(5)));
      if(b.matches('.combine'))return send('casa_configuracion','amueblar');
      if(allowed(b.id,'height furn labels measure free split reset saveMix revert'))send('casa_configuracion',b.id.toLowerCase());
    },true);
    document.addEventListener('change',e=>{
      if(e.target.id==='jump')send('casa_estancia',room(e.target.selectedOptions[0]?.parentElement?.label));
      if(e.target.matches('select.layout'))send('casa_distribucion');
      if(e.target.matches('select[id^="z-"]'))send('casa_mueble',furniture(e.target.id.slice(2)));
    },true);
    new MutationObserver(records=>{
      if(records.some(r=>r.target.matches('.objectNote')&&!r.target.hidden))send('casa_mueble','interactivo');
    }).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden']});
  }
  if(site==='inicio'||site==='commander'){home();cards()}
  if(site==='shadesmar'||site==='conexiones')atlas();
  if(site==='casa')house();
  if(site==='familia')family();
  document.body.append(host);apply(read());
})();
