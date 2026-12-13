(() => {
  'use strict';
  const A=window.Atlas, {cards,get,icon,esc,mass,temperature,number,bookmark}=A;
  const dialog=document.querySelector('#viewer');
  const $=s=>dialog.querySelector(s);
  const modes={info:['info','Об элементе'],sample:['cube','Образец'],atom:['atom','Атом'],pour:['drop','Перелить']};
  const shades={H:'#f78dd0',He:'#ffae59',Li:'#d5deef',Be:'#a8b6bf',B:'#6a7999',C:'#8892a6',N:'#98c8ee',O:'#7fbef4',F:'#f5e797',Ne:'#ff784e',Na:'#dadada',Mg:'#cececb',Al:'#c3cfda',Si:'#7f88a8',P:'#c97248',S:'#ffcb13',Cl:'#d7e678',Ar:'#b88aff',K:'#dedcec',Ca:'#ccc9c8',Ti:'#a8b1bf',Fe:'#b2adb1',Ni:'#cbc1af',Cu:'#e2804b',Zn:'#a8b9ce',Ga:'#cfdbe6',Ge:'#a59fbc',As:'#919199',Se:'#954c45',Br:'#c14129',Kr:'#b5dbfe',Ag:'#e8edf3',I:'#9065a3',Xe:'#83adf3',Cs:'#ffde9e',Ba:'#d1d1cb',Os:'#799cbd',Pt:'#cec8b9',Au:'#eeb235',Hg:'#dde4ea',Pb:'#81879d',Bi:'#ac93e4',Rn:'#92c4ff'};
  const phaseNames={solid:'Твёрдое',liquid:'Жидкость',gas:'Газ'};
  const stateLabel={'твёрдое':'Твёрдое','жидкое':'Жидкость','газообразное':'Газ','неизвестно':'Неизвестно'};
  let z=29,mode='info',model=null,temp=293.15,unknownPhase='solid',viaPage=false,urlTimer;
  const link=(url,content)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${content} ${icon('arrowUp')}</a>`;
  const smallBtn=(id,label,pic)=>`<button class="round" data-act="${id}" title="${label}" aria-label="${label}">${icon(pic)}</button>`;
  const properties=rows=>`<dl class="facts">${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  function info(c){
    const records=[
      [c.isMassNumber?'Массовое число':'Атомная масса',mass(c)+(c.isMassNumber?'':' а.е.м.')],['Состояние при 20 °C',stateLabel[c.phaseAtSTP]],
      ['Период · группа',c.period+' · '+(c.group??'—')],['Плотность',c.density==null?'—':number(c.density)+' г/см³'],
      ...(c.sublimationPointK?[['Сублимация',temperature(c.sublimationPointK)],['Блок',c.block]]:[['Плавление',temperature(c.meltingPointK)],['Кипение',temperature(c.boilingPointK)]]),
      ['Электроотрицательность',number(c.electronegativity)],['Электроны по слоям',c.shells.join(' · ')]
    ];
    return `<div class="infoBody">
      <div class="overview">
        <figure>
          <div class="snapshot"><img class="${c.photoKind?'smallPic':''}" alt="${esc(c.imageCaption)}" src="${esc(c.image)}"></div>
          <figcaption>${c.photoKind?'<b>'+esc(c.photoKind)+'</b> · ':''}${esc(c.imageCaption)}
            <div class="credits">${link(c.imagePage,'Источник снимка')}${c.credit?link(c.licenseUrl,esc(c.credit)):''}</div>
          </figcaption>
        </figure>
        <div>
          ${properties(records)}
          <div class="config"><span>Электронная конфигурация${c.configPredicted?' · расчёт':''}</span>
            <p>${c.electronConfiguration.split(' ').map(part=>part.replace(/([spdf])(\d+)/,'$1<sup>$2</sup>')).join(' ')}</p>
          </div>
          <button class="primary" data-mode="sample">${icon('cube')}Изучить в 3D</button>
        </div>
      </div>
      <div class="story">${[['Особенность',c.fact],['Открытие',c.discovery],['Применение',c.uses]].map(([k,v])=>`<section><h3>${k}</h3><p>${esc(v)}</p></section>`).join('')}</div>
      <div class="dataNote">${link(c.rsc,'Справочник RSC')}<span>Прочерк означает отсутствие справочного значения.</span></div>
    </div>`;
  }
  // Значения в данных хранятся в К. Для As и C при 1 атм нет жидкой фазы.
  function phaseOf(c,t){
    const p=A.phaseOf(c,t);
    if(p!=='unknown')return p;
    return c.phaseAtSTP==='неизвестно'?unknownPhase:'liquid';
  }
  function thresholds(c){
    if(c.sublimationPointK)return [['Сублимация',c.sublimationPointK]];
    return [['Плавление',c.meltingPointK],['Кипение',c.boilingPointK]].filter(([,v])=>v!=null);
  }
  function phaseTemp(c,phase){
    if(c.phaseAtSTP==='неизвестно')return temp;
    if(phaseOf(c,293.15)===phase)return 293.15;
    if(phase==='solid')return Math.max(.1,c.meltingPointK*.78);
    if(phase==='gas')return (c.boilingPointK||c.sublimationPointK)*1.07;
    return c.boilingPointK?((c.meltingPointK||0)+c.boilingPointK)/2:c.meltingPointK+30;
  }
  function tempPanel(c){
    const unknown=c.phaseAtSTP==='неизвестно';
    const maxK=Math.max(310,...thresholds(c).map(([,v])=>Math.ceil(v*1.14)));
    const phases=Object.keys(phaseNames).filter(p=>unknown||(p==='solid'?c.symbol!=='He':p==='gas'?!!(c.boilingPointK||c.sublimationPointK):!c.sublimationPointK));
    return `<div class="heat">
      <div class="heatTop">${unknown?'<b>Условная модель</b>':'<label for="temperature">Температура</label><output id="degrees"></output>'}
        <div class="steps">${phases.map(p=>`<button data-phase="${p}">${phaseNames[p]}</button>`).join('')}</div>
      </div>
      ${unknown?'':`<input type="range" min="0.01" step="any" id="temperature" max="${maxK}" value="${temp}" aria-label="Температура образца в кельвинах">
        <div class="points"><button data-k="293.15">Комнатная · 20 °C</button>${thresholds(c).map(([name,value])=>`<button data-k="${value}">${name} · ${temperature(value)}</button>`).join('')}</div>`}
      <p class="note">${unknown?'Состояние вещества не установлено. Можно сравнить три условные формы.':c.sublimationPointK?'При атмосферном давлении вещество переходит из твёрдой фазы сразу в газ.':c.symbol==='He'?'При атмосферном давлении гелий не затвердевает даже у абсолютного нуля.':!c.boilingPointK?'Температура кипения неизвестна. Показаны только две фазы.':'Модель при давлении около 1 атм. Форма, цвет и масштаб условны.'}</p>
    </div>`;
  }
  function atomPanel(c){
    const n=window.atomMassNumber(c);
    return `<div class="atomInfo">
      ${properties([['Изотоп',c.symbol+'-'+n],['Протоны',z],['Нейтроны',n-z],['Электроны',z]])}
      <p>Электроны по слоям${c.configPredicted?' (расчёт)':''} &nbsp; <b>${c.shells.join(' · ')}</b></p>
      <p class="note">Упрощённая модель атома. Размеры частиц и траектории электронов условны.</p>
    </div>`;
  }
  function fluidPanel(c){
    let label='Модель жидкости';
    if(c.phaseAtSTP==='неизвестно'||c.sublimationPointK)label='Условная жидкость';
    else if(c.phaseAtSTP==='твёрдое')label='Расплав';
    else if(c.phaseAtSTP==='газообразное')label='Сжиженный газ';
    const text=c.phaseAtSTP==='неизвестно'?'Жидкое состояние не подтверждено. Показан условный пример.':
      c.sublimationPointK?'При 1 атм вещество сублимирует. Здесь показана условная жидкость.':
      'Цвет и текучесть условны. Температура в этом режиме не моделируется.';
    return `<div class="pourInfo"><div><b>${label} · ${c.symbol}</b><p>Потяните стакан к соседнему и держите. Отпустите, чтобы остановить струю.</p></div>
      <button class="primary" data-act="pour">${icon('drop')}Перелить</button>
      <p class="note">${text}</p></div>`;
  }
  function updateTemp(c){
    const phase=phaseOf(c,temp);
    model.setPhase(phase);
    dialog.querySelectorAll('[data-phase]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.phase===phase)));
    const slider=$('#temperature');
    if(!slider)return;
    slider.value=temp;
    slider.style.setProperty('--pos',(temp/Number(slider.max)*100)+'%');
    slider.setAttribute('aria-valuetext',temperature(temp));
    $('#degrees').textContent=temperature(temp);
    dialog.querySelectorAll('[data-k]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.k===temp)));
  }
  function updatePlay(){
    const b=$('[data-act=play]');
    b.title=b.ariaLabel=model.playing?'Пауза':'Вращать';
    b.innerHTML=icon(model.playing?'pause':'play');
  }
  function clearModel(){model?.destroy();model=null}
  function renderBody(){
    clearModel();
    const c=get(z),pour=mode==='pour',sample=mode==='sample';
    const color=shades[c.symbol]||'#b9c3cf';
    const body=$('.viewerBody');
    body.scrollTop=0;
    dialog.querySelectorAll('.modes button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    if(mode==='info'){body.innerHTML=info(c);return}
    const controls=pour?'':smallBtn('play','Пауза','pause')+smallBtn('in','Приблизить','plus')+smallBtn('out','Отдалить','minus');
    body.innerHTML=`<div class="stage ${mode}" style="--metal:${color}">
      <div class="scene"><canvas aria-label="${c.nameRu}, ${modes[mode][1].toLowerCase()}"></canvas></div>
      <div class="modelBar">${pour?'':`<span>${icon('spin')}<span>Тяните, чтобы вращать</span></span>`}
        <div>${controls}${smallBtn('reset','Сбросить','reset')}</div></div></div>
      ${sample?tempPanel(c):pour?fluidPanel(c):atomPanel(c)}`;
    const canvas=$('.scene canvas');
    model=sample?window.createSample(canvas,c,{color,phase:phaseOf(c,temp)}):pour?window.createPour(canvas,{color,symbol:c.symbol}):window.createAtom(canvas,c);
    if(!pour)updatePlay();
    if(sample)updateTemp(c);
  }
  function header(){
    const c=get(z);
    dialog.style.setProperty('--cat',c.color);
    dialog.innerHTML=`<div class="viewerHead">
      <div class="selector">
        <span class="chemical"><sup>${z}</sup>${c.symbol}</span>
        <div><h2 id="viewTitle">${c.nameRu} ${icon('down')}</h2><span class="catLabel"><b></b>${c.category}</span></div>
        <select id="choose" aria-label="Сменить элемент">${cards.map(item=>`<option value="${item.atomicNumber}" ${item===c?'selected':''}>${item.atomicNumber}. ${item.symbol} · ${item.nameRu}</option>`).join('')}</select>
      </div>
      <div class="viewerActions">${smallBtn('prev','Предыдущий элемент','left')+smallBtn('next','Следующий элемент','right')+bookmark(z)+smallBtn('close','Закрыть','x')}</div>
    </div>
    <div class="modes">${Object.entries(modes).map(([k,[pic,label]])=>`<button data-mode="${k}">${icon(pic)}${label}</button>`).join('')}</div>
    <div class="viewerBody"></div>`;
    $('#choose').onchange=e=>show(+e.target.value,mode,false,'choose');
    A.markSaved();
  }
  function show(nextZ,nextMode,fromURL=false,focus=''){
    clearTimeout(urlTimer);
    const first=!dialog.open,change=first||z!==nextZ;
    if(change){temp=293.15;unknownPhase='solid'}
    z=nextZ;mode=nextMode;A.last=z;
    if(change){clearModel();header()}
    if(first)dialog.showModal();
    renderBody();
    if(focus==='choose')$('#choose').focus({preventScroll:true});
    else if(focus)$('[data-act="'+focus+'"]')?.focus({preventScroll:true});
    else $('.modes [aria-pressed=true]').focus({preventScroll:true});
    if(!fromURL){
      const hash='#'+get(z).symbol+(mode==='info'?'':'/'+mode);
      try{
        if(first){history.pushState({atlas:true},'',hash);viaPage=true}
        else urlTimer=setTimeout(()=>{
          if(dialog.open)history.replaceState(history.state,'',hash);
        },180);
      }catch{}
    }
  }
  function route(){
    const [sym,key]=location.hash.slice(1).split('/');
    const c=cards.find(i=>i.symbol.toLowerCase()===sym.toLowerCase());
    if(c){viaPage=!!history.state?.atlas;show(c.atomicNumber,Object.hasOwn(modes,key)?key:'info',true)}
    else if(dialog.open){viaPage=false;dialog.close()}
  }
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    clearTimeout(urlTimer);clearModel();dialog.replaceChildren();
    if(viaPage&&history.state?.atlas){viaPage=false;history.back()}
    else if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  });
  const neighbor=dir=>show((z+117+dir)%118+1,mode,false,dir===1?'next':'prev');
  dialog.addEventListener('keydown',e=>{
    if(e.target.matches('select,input,canvas'))return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();neighbor(e.key==='ArrowRight'?1:-1)}
  });
  dialog.addEventListener('input',e=>{if(e.target.id==='temperature'){temp=+e.target.value;updateTemp(get(z))}});
  dialog.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const {act,mode:tab,phase,k}=button.dataset,c=get(z);
    if(tab)return show(z,tab);
    if(phase||k){if(phase)unknownPhase=phase;temp=k?+k:phaseTemp(c,phase);updateTemp(c);return}
    switch(act){
      case 'prev':neighbor(-1);break;
      case 'next':neighbor(1);break;
      case 'close':dialog.close();break;
      case 'pour':model.pour();break;
      case 'play':model.toggle();updatePlay();break;
      case 'in':model.zoomBy(1.2);break;
      case 'out':model.zoomBy(1/1.2);break;
      case 'reset':
        model.reset();if(mode==='sample'){temp=293.15;unknownPhase='solid';updateTemp(c)}
        if(mode!=='pour')updatePlay();break;
    }
  });
  A.open=show;
  window.addEventListener('popstate',route);route();
})();
