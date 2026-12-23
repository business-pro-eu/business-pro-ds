/* Public read-only map: no analytics, storage, cookies or arbitrary configuration URLs. */
(async()=>{
 'use strict';
 const query=new URLSearchParams(location.search);const profile=query.get('profile')||'duna-armatura';
 if(!/^[a-z0-9-]+$/.test(profile))return;
 document.documentElement.dataset.compact=String(query.get('compact')==='1');const setWidth=value=>{const width=Number(value);if(Number.isFinite(width)&&width>=100&&width<=5000)document.documentElement.style.setProperty('--bp-map-width',width+'px');};setWidth(query.get('width'));
 const container=document.getElementById('map');let config,parentOrigin,map,timer,observer;
 const notify=state=>{container.dataset.mapState=state;if(parent!==window&&parentOrigin)parent.postMessage({type:'bp-map-embed:state',state},parentOrigin);};
 try{
  const response=await fetch('./profiles/'+profile+'.json',{credentials:'omit'});if(!response.ok)throw Error('Map profile unavailable');config=await response.json();
  const requested=query.get('parentOrigin');
  if(requested){const url=new URL(requested);const local=url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname);if(config.parentOrigins.includes(url.origin)||local)parentOrigin=url.origin;}
  // Loopback HTTP origins are supported for isolated local QA of this public read-only widget.
  window.addEventListener('message',event=>{if(event.source!==parent||event.origin!==parentOrigin||event.data?.type!=='bp-map-embed:viewport'||typeof event.data.compact!=='boolean')return;document.documentElement.dataset.compact=String(event.data.compact);setWidth(event.data.width);});
  for(const [key,value]of Object.entries(config.theme)){if(/^#[a-f0-9]{6}(?:[a-f0-9]{2})?$/i.test(value))document.documentElement.style.setProperty('--bp-map-'+key,value);}
  container.setAttribute('aria-label',config.regionLabel);await Promise.all([document.fonts.load('400 12px Inter'),document.fonts.load('700 15px Inter')]);await document.fonts.ready;
  map=new maplibregl.Map({container,style:new URL(config.style,location.href).href,center:config.position,zoom:config.zoom,minZoom:config.minZoom,maxZoom:config.maxZoom,scrollZoom:false,touchPitch:false,dragRotate:false,pitchWithRotate:false,attributionControl:{customAttribution:'<a href="https://maplibre.org/" target="_blank" rel="noopener">MapLibre</a>'},locale:{'NavigationControl.ZoomIn':'Mărește harta','NavigationControl.ZoomOut':'Micșorează harta','AttributionControl.ToggleAttribution':'Sursele hărții'}});
  map.touchZoomRotate.disableRotation();map.addControl(new maplibregl.NavigationControl({showCompass:false}),'bottom-right');
  const marker=document.createElement('a');marker.className='bp-map-marker office-marker';marker.href=config.url;marker.target='_blank';marker.rel='noopener';marker.setAttribute('aria-label',config.markerLabel);
  const label=document.createElement('span');label.className='bp-map-marker-label';const name=document.createElement('strong');name.textContent=config.name;const address=document.createElement('span');address.textContent=config.address;label.append(name,address);const dot=document.createElement('span');dot.className='bp-map-marker-dot';dot.setAttribute('aria-hidden','true');marker.append(label,dot);new maplibregl.Marker({element:marker,anchor:'bottom'}).setLngLat(config.position).addTo(map);
  timer=setTimeout(()=>{map.remove();notify('unavailable');},20000);
  map.once('load',()=>{clearTimeout(timer);const attribution=container.querySelector('.maplibregl-ctrl-attrib');if(attribution?.classList.contains('maplibregl-compact')){attribution.classList.remove('maplibregl-compact-show');attribution.removeAttribute('open');}notify('ready');});
  observer=new ResizeObserver(()=>requestAnimationFrame(()=>map.resize()));observer.observe(container);map.on('remove',()=>{clearTimeout(timer);observer.disconnect();});
  window.addEventListener('pagehide',event=>{if(!event.persisted)map.remove();});
 }catch{clearTimeout(timer);notify('unavailable');}
})();
