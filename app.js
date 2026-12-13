(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const $$ = sel => [...document.querySelectorAll(sel)];
  const paths = {
    grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    table:'M2 5h20v14H2z M2 10h20M2 14.5h20 M7 5v14 M12 5v14 M17 5v14',
    lab:'M9 3h6 M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3 M7 15c3-2 7 2 10 0',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5',
    bookmark:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z',
    cube:'M12 2 21 7v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
    arrowUp:'M6 18 18 6 M6 6h12v12', arrow:'M12 20V4m-7 7 7-7 7 7',
    right:'M5 12h14 M13 6l6 6-6 6',left:'M19 12H5 M11 18l-6-6 6-6',down:'M6 9l6 6 6-6',
    filter:'M3 7h3m5 0h10M3 17h10m5 0h3 M11 7a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0 M18 17a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0',
    drop:'M12 2C9 7 5 10 5 14a7 7 0 1 0 14 0c0-4-4-7-7-12z',
    sort:'M8 20V4M4 8l4-4 4 4 M16 4v16m-4-4 4 4 4-4',
    list:'M8 5h13M8 12h13M8 19h13 M3 5h.3M3 12h.3M3 19h.3',
    x:'M6 6l12 12M6 18 18 6',check:'M4 12l5 5L20 6',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.4',
    pause:'M8 5v14M16 5v14',play:'M6 4v16l13-8z',reset:'M4 11a8 8 0 1 1 2 7M4 5v6h6',
    plus:'M4 12h16M12 4v16',minus:'M4 12h16',spin:'M16 7C30 10 18 21 4 14q-5-4 3-7 M7 11l-4 3 2 4 M12 3v4m0 4v2m0 4v4',
    atom:'M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M20 4C14-2-2 14 4 20S26 10 20 4 M4 4C-2 10 14 26 20 20S10-2 4 4',
    share:'M12 15V2m-4 4 4-4 4 4M6 10H4v11h16V10h-2'
  };
  function icon(key){return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`}
  $$('[data-icon]').forEach(i => i.outerHTML=icon(i.dataset.icon));
  const esc = text => String(text??'').replace(/[<>"&']/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;','&':'&amp;',"'":'&#39;'}[c]));
  const number = x => x == null ? '—' : x.toLocaleString('ru-RU',{maximumSignificantDigits:8});
  const mass = c=>c.isMassNumber?'['+c.atomicMass+']':number(c.atomicMass);
  const temperature = k => k==null?'—': number(Math.round((k-273.15)*100)/100)+' °C';
  const colors = {
    'Неметалл':'#5fdbb2','Благородный газ':'#bd9aff','Щелочной металл':'#ff8686',
    'Щёлочноземельный металл':'#ffbe64','Металлоид':'#69caff','Галоген':'#bddf67',
    'Постпереходный металл':'#8faafa','Переходный металл':'#ff9369','Лантаноид':'#60d4da','Актиноид':'#e98ab4'
  };
  const cards = window.CARDS.map(c=>({...c, ...window.CONTEXT?.[c.atomicNumber], color:colors[c.category]}));
  const get=z=>cards[z-1];
  const saved = new Set();
  try{JSON.parse(localStorage.getItem('mendeleev.saved')||'[]').filter(get).forEach(z=>saved.add(z))}catch{}
  const state={view:'grid',cats:new Set(),list:false,saved:false};
  const query=$('#query'), phase=$('#phase'), sort=$('#sort'), grid=$('#elements');
  const menu=$('#categoryMenu'), hero=$('.feature'), catalog=$('#catalog');
  const climate=$('#climate'),colorBy=$('#colorBy');
  function phaseOf(c,t){
    if(c.phaseAtSTP==='неизвестно')return 'unknown';
    if(c.sublimationPointK)return t<c.sublimationPointK?'solid':'gas';
    if(c.boilingPointK!=null&&t>=c.boilingPointK)return 'gas';
    if(c.meltingPointK==null||t>=c.meltingPointK){
      if(!c.boilingPointK&&t>c.meltingPointK)return 'unknown';
      return 'liquid';
    }
    return 'solid';
  }
  const palette={solid:['#85b9fc','Твёрдые'],liquid:['#67e2c3','Жидкие'],gas:['#ff9461','Газы'],unknown:['#9999a7','Нет данных']};
  function climateView(active){
    const t=+climate.value;
    colorBy.setAttribute('aria-pressed',String(active));
    $('#climateT').textContent=number(t)+' °C';
    const count={solid:0,liquid:0,gas:0,unknown:0};
    for(const cell of $$('#periodic button')){
      const c=get(+cell.dataset.z);
      const p=phaseOf(c,t+273.15);
      if(!cell.disabled)count[p]++;
      cell.style.setProperty('--cat',active?palette[p][0]:c.color);
      const label=c.nameRu+' · '+(active?palette[p][1]:c.category);
      cell.title=label;cell.setAttribute('aria-label',label);
    }
    $('#climateLegend').innerHTML=active?Object.keys(palette).map(p=>`<span style="--cat:${palette[p][0]}">${palette[p][1]} <b>${count[p]}</b></span>`).join(''):'Двигайте ползунок, чтобы сравнить состояния при 1 атм';
  }
  climate.oninput=()=>climateView(true);
  colorBy.onclick=()=>climateView(colorBy.getAttribute('aria-pressed')!=='true');
  $('#ambient').onclick=()=>{climate.value='20';climateView(true)};
  function bookmark(z){
    return `<button class="saveIcon" data-save="${z}" aria-pressed="${saved.has(z)}" aria-label="Избранное, ${get(z).nameRu}">${icon('bookmark')}</button>`;
  }
  function markSaved(){
    $('#saved').classList.toggle('hasItems',saved.size>0);
    $('#saved').setAttribute('aria-pressed',String(state.saved));
    $('#saved').title=`Избранное · ${saved.size}`;
    $$('[data-save]').forEach(b=>b.setAttribute('aria-pressed',String(saved.has(+b.dataset.save))));
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-save]');
    if(!button)return;
    const z=+button.dataset.save;
    if(saved.has(z))saved.delete(z);else saved.add(z);
    try{localStorage.setItem('mendeleev.saved',JSON.stringify([...saved]))}catch{}
    if(state.saved)render();else markSaved();
  });

  // Иллюстрации для витрины. В карточке всегда показан архивный снимок.
  const highlights=[
    [29,'#ff8752','Красноватый металл, знакомый людям с древности. По электропроводности уступает только серебру.'],
    [16,'#f8ce46','Лимонно-жёлтые кристаллы встречаются у вулканов. Внутри них атомы серы собираются в кольца по восемь.'],
    [83,'#cd9bff','Кристаллы висмута растут ступеньками. Тончайшая оксидная плёнка на их гранях переливается всеми цветами радуги.'],
    [79,'#ffbf43','Из одного грамма золота можно вытянуть нить длиной в несколько километров. Эту пластичность ценят ювелиры и инженеры.']
  ];
  let slide=0;
  const sprite=(i,n=2)=>`background-position:${i%n*100/(n-1)}% ${Math.floor(i/n)*100/(n-1)}%`;
  function showSlide(i){
    slide=(i+highlights.length)%highlights.length;
    const [z,accent,desc]=highlights[slide],c=get(z);
    hero.style.setProperty('--tone',accent);
    $('#featureCategory').textContent=c.category;
    $('#featureText').innerHTML=`<h1>${c.nameRu}<span class="chemical"><sup>${z}</sup>${c.symbol}</span></h1><p>${desc}</p>`;
    $('#heroSpec').innerHTML=[['Атомная масса',mass(c),'а.е.м.'],['Плотность',number(c.density),'г/см³'],['Плавление',number(Math.round(c.meltingPointK-273.15)),'°C']].map(([key,v,unit])=>`<div><dt>${key}</dt><dd>${v} <small>${unit}</small></dd></div>`).join('');
    $('#mineral').style.cssText=sprite(slide);
    $('#mineral').setAttribute('aria-label',c.nameRu+' в лаборатории');
    $('#slideCount').innerHTML=`<b>0${slide+1}</b> <span>/</span> 04`;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      $('#mineral').animate([{opacity:0,translate:'0 5px'},{opacity:1,translate:'none'}],{duration:420,easing:'ease-out'});
    drawSky();
  }
  // Наклонные орбиты строятся в координатах витрины, отдельно от образца.
  function drawSky(){
    const el=$('#sky'),w=el.clientWidth,h=el.clientHeight;
    if(!w||!h)return;
    const d=Math.min(devicePixelRatio||1,2),ctx=el.getContext('2d');
    el.width=w*d;el.height=h*d;
    ctx.scale(d,d);ctx.translate(w/2,h/2);
    const scale=Math.min(w/810,h/500);
    ctx.scale(scale,scale);
    const hue=highlights[slide][1];
    let seed=83;const rng=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<1250;i++){
      const a=rng()*Math.PI*2,r=rng()**.7*430,x=r*Math.cos(a)*1.5,y=r*Math.sin(a)*.78;
      ctx.globalAlpha=rng()**2*.65;ctx.fillStyle=rng()>.2?hue:'#ffefe5';
      ctx.beginPath();ctx.arc(x,y,rng()**3*1.25+.3,0,Math.PI*2);ctx.fill();
    }
    function orbit(rx,ry,angle,marks,dash,alpha){
      ctx.save();ctx.rotate(angle);
      ctx.strokeStyle=hue;ctx.globalAlpha=alpha;ctx.lineWidth=1.05;ctx.setLineDash(dash);
      ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
      marks.forEach(t=>{
        const x=rx*Math.cos(t),y=ry*Math.sin(t);
        ctx.fillStyle=hue;ctx.globalAlpha=1;
        ctx.shadowColor=hue;ctx.shadowBlur=14;ctx.beginPath();ctx.arc(x,y,4.2,0,Math.PI*2);ctx.fill();
        ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.globalAlpha=.35;ctx.stroke();
      });ctx.restore();
    }
    orbit(338,130,-.36,[3.55,-.25],[],.32);orbit(306,157,.49,[.27],[2,5],.32);
    orbit(240,211,-.64,[4.9,2.52],[],.17);
  }
  new ResizeObserver(drawSky).observe($('.exhibit'));
  $('#prev').onclick=()=>showSlide(slide-1);$('#next').onclick=()=>showSlide(slide+1);
  $('#details').onclick=()=>open(highlights[slide][0]);
  $('#explore').onclick=$('#mineral').onclick=()=>open(highlights[slide][0],'sample');
  $('#openLab').onclick=()=>open(window.Atlas.last||highlights[slide][0],'sample');
  let tx,ty,swiped=false;
  hero.addEventListener('touchstart',e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY;swiped=false},{passive:true});
  hero.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-tx;
    if(Math.abs(dx)>55&&Math.abs(dx)>1.5*Math.abs(e.changedTouches[0].clientY-ty)){showSlide(slide-Math.sign(dx));swiped=true;setTimeout(()=>swiped=false,350)}
  },{passive:true});
  hero.addEventListener('click',e=>{if(swiped)e.stopPropagation()},true);

  function cardHTML(c){
    const z=c.atomicNumber,hi=highlights.findIndex(x=>x[0]===z);
    const spriteClass=z<=9?'firstNine':hi>=0?'showcase':'';
    const art=spriteClass?`<span aria-hidden="true" class="art ${spriteClass}" style="${z<=9?sprite(z-1,3):sprite(hi)}"></span>`:
      `<span class="art photo"><img alt="" loading="lazy" decoding="async" src="${esc(c.image)}"></span>`;
    const tag=c.photoKind&&c.photoKind!=='Образец'?`<span class="contextTag">${c.photoKind}</span>`:'';
    return `<article class="card" style="--cat:${c.color}">
      <button class="tile" data-z="${z}" aria-label="${z}. ${c.nameRu}, ${c.symbol}. ${c.category}">
        ${art}<span class="index">${z}</span>
        <span class="symbol">${c.symbol}</span><strong>${c.nameRu}</strong>
        <span class="category"><b></b>${c.category}</span>${tag}
        <span class="listMass">${mass(c)}</span>
      </button>${bookmark(z)}</article>`;
  }
  function tableHTML(matches){
    let html='';
    for(let i=1;i<=18;i++)html+=`<span style="grid-area:1/${i+1}">${i}</span>`;
    for(let i=1;i<=7;i++)html+=`<span style="grid-area:${i+1}/1">${i}</span>`;
    html+='<span class="placeholder" style="grid-area:7/4">57–71</span><span class="placeholder" style="grid-area:8/4">89–103</span><span style="grid-area:10/1/11/4">Лантаноиды</span><span style="grid-area:11/1/12/4">Актиноиды</span>';
    for(const c of cards){
      const z=c.atomicNumber,lan=z>=57&&z<=71,act=z>=89&&z<=103;
      const row=lan?10:act?11:c.period+1;
      const col=lan?z-53:act?z-85:c.group+1;
      html+=`<button data-z="${z}" title="${c.nameRu}" style="--cat:${c.color};grid-area:${row}/${col}" ${matches.has(c)?'':'disabled'}><span>${z}</span><b>${c.symbol}</b><small>${c.nameRu}</small></button>`;
    }
    $('#periodic').innerHTML=html;
    climateView(colorBy.getAttribute('aria-pressed')==='true');
  }
  function normalize(s){return String(s||'').toLowerCase().replaceAll('ё','е').trim()}
  function results(){
    const q=normalize(query.value),key=sort.value;
    const list=cards.filter(c=>{
      if(state.saved&&!saved.has(c.atomicNumber)||state.cats.size&&!state.cats.has(c.category)||phase.value&&phase.value!==c.phaseAtSTP)return false;
      if(!q)return true;
      if(/^\d+$/.test(q))return c.atomicNumber===Number(q);
      const inNames=[c.nameRu,c.symbol,c.nameEn,...(c.aliases||[])].some(s=>normalize(s).includes(q));
      return inNames||q.length>=3&&[c.discoverer,c.discovery].some(s=>normalize(s).includes(q));
    });
    const exact=c=>[c.symbol,c.nameEn,c.nameRu,...(c.aliases||[])].some(s=>normalize(s)===q);
    if(q&&list.some(exact))return list.filter(exact);
    return list.sort((a,b)=>(q?Number(exact(b))-Number(exact(a)):0)||(key==='nameRu'?a[key].localeCompare(b[key],'ru'):(a[key]??Infinity)-(b[key]??Infinity))||a.atomicNumber-b.atomicNumber);
  }
  const categoryButtons=Object.entries(colors).map(([name,col])=>`<button data-cat="${name}" style="--cat:${col}"><b></b>${name}${icon('check')}</button>`).join('');
  menu.innerHTML=`<button data-cat="">Все категории${icon('check')}</button>${categoryButtons}`;
  $('.legend').innerHTML=categoryButtons;
  function placeMenu(){
    const r=$('#filter').getBoundingClientRect();
    menu.style.left=Math.max(10,Math.min(innerWidth-menu.offsetWidth-12,r.left))+'px';
    menu.style.top=Math.max(8,Math.min(r.bottom+7,innerHeight-menu.offsetHeight-10))+'px';
  }
  menu.ontoggle=e=>{if(e.newState==='open')placeMenu()};
  window.addEventListener('resize',()=>{if(menu.matches(':popover-open'))placeMenu()});
  function render(){
    const list=results(),table=state.view==='table',q=query.value.trim(),filtered=!!q||!!phase.value||!!state.cats.size;
    hero.hidden=table||filtered||state.saved;
    $('#heading').textContent=table?'Таблица Менделеева':state.saved?'Избранное':q?'Результаты поиска':filtered?'Элементы':'Все элементы';
    $('#total').textContent=list.length;
    $('#filter span').textContent=state.cats.size?'Категории · '+state.cats.size:'Все категории';
    $$('#categoryMenu button, .legend button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cat?state.cats.has(b.dataset.cat):!state.cats.size));
    $('#phaseBox span').textContent=phase.selectedOptions[0].textContent;
    $('#filter').classList.toggle('active',!!state.cats.size);
    $('#phaseBox').classList.toggle('active',!!phase.value);
    $('#sortBox span').textContent=sort.selectedOptions[0].textContent;
    $('#sortBox').hidden=$('#layout').hidden=table;
    $('#chips').innerHTML=filtered||state.saved?[
      ...Array.from(state.cats).map(c=>`<button data-cat="${c}">${c} ${icon('x')}</button>`),
      state.saved?`<button data-saved>Избранное ${icon('x')}</button>`:'',
      q?`<button data-clear="query">«${esc(q)}» ${icon('x')}</button>`:'',
      phase.value?`<button data-clear="phase">${phase.selectedOptions[0].textContent} ${icon('x')}</button>`:'',
      list.length?'<button data-reset>Сбросить</button>':''
    ].join(''):'';
    $('#empty').hidden=!!list.length;
    $('#empty h3').textContent=state.saved&&!saved.size?'Сохраните элементы с помощью закладки на карточке':'Таких элементов не найдено';
    grid.hidden=table||!list.length;
    $('#table').hidden=!table||!list.length;
    if(table){
      tableHTML(new Set(list));
      if(q&&list.length){
        const el=$('#periodic button[data-z="'+list[0].atomicNumber+'"]');
        const s=$('.scroller');s.scrollLeft+=el.getBoundingClientRect().left-s.getBoundingClientRect().left-s.clientWidth/2+el.clientWidth/2;
      }
    }else{
      grid.innerHTML=list.map(cardHTML).join('');
      grid.classList.toggle('as-list',state.list);
    }
    markSaved();
    $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',state.view===b.dataset.view));
  }
  const goTop=()=>window.scrollTo(0,0);
  function open(z,mode='info'){window.Atlas.open(z,mode)}
  function reset(){
    query.value=phase.value='';state.cats.clear();state.saved=false;
    render();catalog.scrollIntoView();
  }
  function toggleSaved(){state.saved=!state.saved;render();goTop()}
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.view){
      if(state.view===b.dataset.view)reset();
      state.view=b.dataset.view;render();goTop();
    }else if(b.dataset.z)open(+b.dataset.z);
    else if(b.hasAttribute('data-cat')){
      const cat=b.dataset.cat;
      if(!cat)state.cats.clear();else if(state.cats.has(cat))state.cats.delete(cat);else state.cats.add(cat);
      render();if(menu.matches(':popover-open'))menu.hidePopover();
    }else if(b.hasAttribute('data-reset'))reset();
    else if(b.hasAttribute('data-clear')){$('#'+b.dataset.clear).value='';render()}
    else if(b.hasAttribute('data-saved'))toggleSaved();
    else if(b.hasAttribute('data-close'))b.closest('dialog').close();
  });
  $('#layout').onclick=()=>{
    state.list=!state.list;
    const b=$('#layout');b.innerHTML=icon(state.list?'grid':'list');
    b.title=b.ariaLabel=state.list?'Показать карточки':'Показать списком';
    grid.classList.toggle('as-list',state.list);
  };
  $('#saved').onclick=toggleSaved;
  $('#about').onclick=()=>$('#sources').showModal();
  $$('#viewer,#sources').forEach(dialog=>dialog.addEventListener('click',e=>{
    if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}
  }));
  function showSearch(){document.body.classList.add('searching');query.focus();query.select()}
  $('#mobileSearch').onclick=()=>document.body.classList.contains('searching')?document.body.classList.remove('searching'):showSearch();
  query.oninput=()=>{render();goTop()};
  sort.onchange=phase.onchange=()=>{render();catalog.scrollIntoView()};
  $('#up').onclick=goTop;
  document.addEventListener('keydown',e=>{
    if($('dialog[open]'))return;
    if(e.key==='/'&&e.target!==query&&!e.ctrlKey&&!e.metaKey){e.preventDefault();showSearch()}
    if(e.key==='Escape'){document.body.classList.remove('searching');query.blur()}
    if(e.target===query&&e.key==='Enter'){const c=results()[0];if(c)open(c.atomicNumber)}
  });
  window.Atlas={cards,get,icon,esc,mass,temperature,number,bookmark,markSaved,results,phaseOf};
  showSlide(0);render();
})();
