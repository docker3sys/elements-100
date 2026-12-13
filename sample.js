// Программная 3D-сцена. Все поверхности строятся из геометрии, фотографий здесь нет.
(() => {
  'use strict';
  const {min, max, abs, sqrt, cos, sin, hypot, PI, exp, pow, floor, ceil} = Math;
  const tau = PI * 2;
  const clamp = (x, a, b) => min(b,max(a,x));
  const unit = ([x,y,z]) => {
    const r = hypot(x,y,z) || 1;
    return [x/r,y/r,z/r];
  };
  const minus = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross = ([x,y,z],[i,j,k]) => [y*k-z*j,z*i-x*k,x*j-y*i];
  const sum = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const turn = (yaw,pitch,roll=0) => {
    const c=cos(yaw),s=sin(yaw),d=cos(pitch),t=sin(pitch),m=cos(roll),n=sin(roll);
    return ([x,y,z]) => {
      const a = c*x+s*z, b = d*y-t*(c*z-s*x);
      return [m*a-n*b,n*a+m*b,t*y+d*(c*z-s*x)];
    };
  };
  function random(seed) {
    return () => (seed = Math.imul(1664525,seed)+1013904223>>>0) / 4294967296;
  }
  const tint = color => [1,3,5].map(i=>parseInt(color.slice(i,i+2),16));

  // Отражение студийного окружения. Освещение рассеянное и зеркальное.
  function studio(rgb, wet, matte) {
    const map = new Uint8ClampedArray(256*256*4);
    const box = (a,b,w,h,r) => clamp(.5+(min(w-abs(a),h-abs(b)))/r,0,1);
    const soft = wet ? .05 : matte ? .5 : .16;
    for(let i=0;i<65536;i++) {
      let x=((i&255)-127.5)/127,y=((i>>8)-127.5)/127;
      const a=x*x+y*y, z=sqrt(max(0,1-a));
      const X=2*x*z,Y=2*y*z,Z=2*z*z-1;
      const broad=box(X+.51,Y-.59,.29,.26,soft*2);
      const strip=box(X-.69,Y-.14,.09,.38,soft);
      const ceiling=clamp(.65*Y+.39,0,1);
      const horizon=box(Y+.28,X,.055,.86,soft+.1);
      const key=broad*(.4+max(0,Z)) + strip*(1.15-Z*.6)
        + box(X+.74,Y-.22,.085,.38,soft)*.62
        + box(Y-.78,X+.2,.08,.51,soft)*.43
        + horizon*max(0,-Z)*1.24;
      const rim=pow(1-z,3);
      const diffuse=max(0,.66*y-.4*x+.52*z);
      const light=.065+ceiling*.6+diffuse*.35+max(0,-Y)*.18
        +.11*sin(Y*8+X*3)+.075*cos(Y*6-Z*3)+rim*.56;
      const F=wet ? .88 : matte ? .25 : .69;
      const shine=key*F;
      const env=matte ? .17+diffuse*.88+rim*.36 : light;
      for(let j=0;j<3;j++) {
        map[i*4+j] = rgb[j]*(env+shine*.62)+shine*132+rim*70+14*strip*j;
      }
      map[i*4+3]=255;
    }
    return map;
  }

  function buildMesh(card) {
    const z=card.atomicNumber, rand=random(367*z+1), v=[], triangles=[];
    const rough=[29,47,78,79,22,44,74].includes(z);
    const gem=[6,14,16,5,32,34,52,53].includes(z);
    const bi=z===83;
    // Каждое зерно строится на сетке шести граней суперэллипсоида.
    // Степень определяет форму от заострённой до почти кубической.
    function grain(origin, size, orient, power, noise, n, shade=1, film=0) {
      const distort = ([x,y,w]) => {
        const k=1/pow(pow(abs(x),power)+pow(abs(y),power)+pow(abs(w),power),1/power);
        const relief=1+noise*(.49*cos(x*4+w*6)*sin(y*4+w*5)+.27*sin(x*12+y*9-w*3)+.24*cos(w*21+x*15+y*6));
        return sum(origin,orient([x*k*size[0]*relief,y*k*size[1]*relief,w*k*size[2]*relief]));
      };
      for(let axis=0;axis<3;axis++) for(let sign of [1,-1]) {
        const base=v.length, row=n+1;
        const u=(axis+1)%3, w=(axis+2)%3;
        for(let i=0;i<=n;i++) for(let j=0;j<=n;j++) {
          const a=[0,0,0];
          a[axis]=sign;
          a[u]=Math.sin(PI*(i/n-.5));
          a[w]=Math.sin(PI*(j/n-.5))*sign;
          const p=distort(a);
          v.push({p,u:a[u]*size[u]*420,w:a[w]*size[w]*420,
            shade:shade*min(1.05,.36+.8*hypot(...p)),film});
        }
        for(let i=0;i<=n;i++) for(let j=0;j<=n;j++) {
          const index=base+i*row+j;
          const di=minus(v[index+(i<n?row:0)].p,v[index-(i?row:0)].p);
          const dj=minus(v[index+(j<n?1:0)].p,v[index-(j?1:0)].p);
          v[index].normal=unit(cross(di,dj));
          if(i<n && j<n) {
            const a=v[index],b=v[index+row],c=v[index+1],d=v[index+row+1];
            triangles.push([a,b,c],[c,b,d]);
          }
        }
      }
    }
    if(bi) {
      // Три полые ступенчатые пирамиды из полос с переливами оксидной плёнки.
      function stack(start, radius, rotation, count) {
        const t=radius/count;
        for(let k=0;k<count;k++) {
          const r=radius-k*t;
          for(let side of [-1,1]) {
            const args=[rotation,22,0,3,1,k+1];
            grain(sum(start,rotation([0,(r-.5*t)*side,(count-k)*t*.59])),[r,.51*t,.81*t],...args);
            grain(sum(start,rotation([(r-.5*t)*side,0,(count-k)*t*.59])),[.51*t,r,.8*t],...args);
          }
        }
      }
      stack([.09,.12,-.2],.61,turn(-.54,.6,-.39),8);
      stack([-.42,-.22,.13],.38,turn(.58,.4,.32),6);
      stack([.38,-.24,.15],.32,turn(.57,-.23,-.32),5);
    } else if(gem) {
      const n=z===16?18:12;
      for(let i=0;i<n;i++) {
        const a=tau*i*.618;
        const r=sqrt(i/n), size=(.32-.12*r)*(.7+.6*rand()), l=.82-.44*r+.17*rand();
        const origin=[.57*r*sin(a),.12-.46*r,.54*r*cos(a)];
        grain(origin,[size,l,size],turn(rand()*tau,.75*r*cos(a),-.92*r*sin(a)+.21),
          z===16?1.31:z===6?1.1:1.55,.064,5,.9+.2*rand());
      }
    } else {
      // Неровный металлический самородок либо более крупные прямоугольные кристаллы.
      const count=rough?42:16;
      for(let i=0;i<count;i++) {
        const y=1-2*(i+.5)/count;
        const a=2.4*i,r=sqrt(1-y*y),k=i===0?0:.46+.29*rand();
        const p=[r*k*cos(a)+y*.3*k,y*k*.88,r*k*sin(a)*.67];
        const d=i===0?.58:rough?.11+.24*rand():.21+.21*rand();
        const power=rough?2+5*rand():4+9*rand();
        grain(p,[d,d*(.86+.48*rand()),d*.9],turn(rand()*tau,rand(),rand()),
          power,rough?.25:.14,rough?5:6,.84+.24*rand());
      }
    }
    const center=[0,1,2].map(j=>{
      let lo=Infinity,hi=-Infinity;
      for(const q of v){lo=min(q.p[j],lo);hi=max(q.p[j],hi)}
      return (lo+hi)/2;
    });
    let radius=0;
    for(const a of v) {a.p=minus(a.p,center);radius=max(radius,hypot(...a.p))}
    for(const a of v) a.p=a.p.map(x=>x/radius);
    return {v,triangles,rough,bi,gem};
  }

  function surface(seed) {
    const r=random(seed), noise=new Int8Array(256*256);
    for(let i=0;i<noise.length;i++) {
      const u=i&255,v=i>>8;
      noise[i]=floor(17*(r()-.5)+3*cos(v*3)+4*sin(.23*u+v*.37)*sin(v*.19)+3*cos(.07*v-.09*u));
    }
    return noise;
  }

  function solid(state,model,transform,mat) {
    const {w,h,scale,depth,pixels,noise}=state;
    const {v,triangles,rough,bi,gem}=model;
    for(const a of v) {
      const [x,y,z]=transform(a.p);
      const [nx,ny,nz]=transform(a.normal);
      const k=1/(1-z*.205);
      a.x=x*scale*k+w*.5;a.y=-y*scale*k+h*.5;a.z=k;
      a.nx=nx+.14*nz*x;a.ny=ny+.14*nz*y;a.nz=nz;
    }
    const texture=bi?.15:gem?.26:rough?.96:.61;
    for(let q=0;q<triangles.length;q++) {
      const [a,b,c]=triangles[q];
      const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y;
      const det=bx*cy-cx*by;
      if(det>=-.002) continue;
      const x0=max(0,ceil(min(a.x,b.x,c.x))),x1=min(w-1,floor(max(a.x,b.x,c.x)));
      const y0=max(0,ceil(min(a.y,b.y,c.y))),y1=min(h-1,floor(max(a.y,b.y,c.y)));
      if(y0>y1||x0>x1) continue;
      const fluence=bi ? a.film*.72+a.nx*1.1+a.ny*1.18 : 0;
      const red=bi?.64+.47*cos(fluence):1;
      const green=bi?.69+.41*cos(fluence-2.09):1;
      const blue=bi?.68+.55*cos(fluence+2.09):1;
      const dU=cy/det,dV=-by/det;
      const flat=bi?.18:gem?.85:.57,smooth=1-flat;
      const mx=(a.nx+b.nx+c.nx)*flat/3, my=(a.ny+b.ny+c.ny)*flat/3;
      for(let y=y0;y<=y1;y++) {
        let u=((x0-a.x)*cy-(y-a.y)*cx)/det;
        let v=((y-a.y)*bx-(x0-a.x)*by)/det;
        let i=y*w+x0;
        for(let x=x0;x<=x1;x++,u+=dU,v+=dV,i++) {
          const t=1-u-v;
          if(u<-.00001||v<-.00001||t<-.00001) continue;
          const z=t*a.z+u*b.z+v*c.z;
          if(depth[i]>=z) continue;
          depth[i]=z;
          const uv=((t*a.w+u*b.w+v*c.w)&255)*256+((t*a.u+u*b.u+v*c.u)&255);
          let nx=mx+smooth*(a.nx*t+b.nx*u+c.nx*v)+noise[uv]*texture*.004;
          let ny=my+smooth*(a.ny*t+b.ny*u+c.ny*v)+noise[uv^8721]*texture*.004;
          const f=4*((clamp(128+126*ny,0,255)|0)*256+(clamp(128+126*nx,0,255)|0));
          const k=(t*a.shade+u*b.shade+v*c.shade)*(1+noise[uv^171]*.01*texture);
          const off=i*4;
          pixels[off]=mat[f]*k*red;pixels[off+1]=mat[f+1]*k*green;
          pixels[off+2]=mat[f+2]*k*blue;pixels[off+3]=255;
        }
      }
    }
    // Локальное затенение узких зазоров между кристаллами в пространстве экрана.
    const m=clamp(floor(scale*.025),2,8);
    for(let y=m;y<h-m;y++) for(let x=m,i=y*w+m;x<w-m;x++,i++) {
      const z=depth[i];
      if(!z) continue;
      const shade=1-.165*(clamp((depth[i-m]-z)*29,0,1)+clamp((depth[i+m]-z)*29,0,1)
        +clamp((depth[i-m*w]-z)*29,0,1)+clamp((depth[i+m*w]-z)*29,0,1));
      pixels[4*i]*=shade;pixels[4*i+1]*=shade;pixels[4*i+2]*=shade;
    }
  }

  // Капли. Вдоль лучей, пересекающих несколько капель, ищем поверхность
  // гладкого объединения полей расстояний и сразу вычисляем её нормаль.
  function drops(state,transform,time,mat) {
    const {w,h,pixels,scale}=state;
    const balls=[],blend=.125*scale;
    for(let i=0;i<13;i++) {
      const a=i*2.4+time*(.17+.02*i), b=i*1.6+time*.4;
      const d=i===0?0:i<4?.62+.16*sin(b):.84+.06*cos(b);
      const [x,y,z]=transform([d*sin(a),d*cos(a)*sin(b),d*cos(a)*cos(b)]);
      const k=scale/(1-z*.205),r=k*(i===0?.51:i===1?.26:i<4?.18:i%2?.085:.047);
      const X=.5*w+x*k,Y=.5*h-y*k;
      balls.push({x:X,y:Y,z:z*scale,r,margin:r+blend,dx:0,dy:0,len:0});
    }
    const row=[],hit=[];
    for(let y=0;y<h;y++){
      let n=0,x0=w,x1=0;
      for(const b of balls){
        b.dy=b.y-y;
        if(abs(b.dy)>b.margin) continue;
        row[n++]=b;
        x0=min(x0,max(0,ceil(b.x-b.margin)));x1=max(x1,min(w-1,floor(b.x+b.margin)));
      }
      for(let x=x0,idx=(y*w+x0)*4;x<=x1;x++,idx+=4) {
        let count=0;
        for(let i=0;i<n;i++) {
          const b=row[i];
          b.dx=x-b.x;
          b.len=b.dx*b.dx+b.dy*b.dy;
          if(b.len<b.margin*b.margin)hit[count++]=b;
        }
        if(!count) continue;
        let nx,ny;
        if(count===1){
          const b=hit[0];
          if(b.len>b.r*b.r) continue;
          nx=b.dx/b.r;ny=b.dy/b.r;
        }else{
          let z=-Infinity,lower=-Infinity,found=false;
          for(let i=0;i<count;i++){
            const b=hit[i];
            const r=b.r+.42*blend;
            if(b.len<=r*r)z=max(z,b.z+sqrt(r*r-b.len));
            if(b.len<=b.r*b.r)lower=max(lower,b.z+sqrt(b.r*b.r-b.len));
          }
          if(z===-Infinity)continue;
          for(let step=0;step<26;step++){
            let distance=Infinity,nz=0;
            nx=ny=0;
            for(let i=0;i<count;i++){
              const b=hit[i],dz=z-b.z,r=sqrt(dz*dz+b.len)||.001;
              const field=r-b.r;
              const k=clamp(.5+.5*(distance-field)/blend,0,1);
              if(k===0)continue;
              distance=k===1?field:(1-k)*distance+k*field-blend*k*(1-k);
              nx=nx*(1-k)+b.dx*k/r;
              ny=ny*(1-k)+b.dy*k/r;
              nz=nz*(1-k)+dz*k/r;
            }
            if(distance<.08){
              const norm=sqrt(nx*nx+ny*ny+nz*nz)||1;
              nx/=norm;ny/=norm;found=true;break;
            }
            z=step===24&&lower!==-Infinity?lower:max(lower,z-distance*1.03);
            if(z < -1.6*scale)break;
          }
          if(!found)continue;
        }
        const m=4*((128+nx*127|0)+(128+ny*127|0)*256);
        pixels[idx]=mat[m];pixels[idx+1]=mat[m+1];pixels[idx+2]=mat[m+2];pixels[idx+3]=255;
      }
    }
  }

  function gasParticles(z) {
    const rand=random(127*z);
    const pair=[1,7,8,9,17,35,53].includes(z);
    const points=[];
    for(let i=0;i<(pair?25:38);i++) {
      const pos=unit([rand()-.5,rand()-.5,rand()-.5]).map(x=>x*.87*pow(rand(),.2));
      const speed=unit([rand()-.5,rand()-.5,rand()-.5]).map(x=>x*.38);
      points.push({pos,speed,a:rand()*tau,b:rand()*tau});
    }
    return {points,pair};
  }
  function gas(ctx,state,transform,cloud,dt,rgb) {
    const {scale,w,h}=state,spheres=[];
    const tone=(k,tint=0)=>'rgb('+rgb.map(x=>Math.round(x*k+tint)).join(',')+')';
    const light=tone(.58,119),base=tone(.92),dark=tone(.25),rim=tone(.7,66);
    // Упругие столкновения одинаковых по массе частиц.
    if(dt)for(let i=0;i<cloud.points.length;i++)for(let j=0;j<i;j++){
      const a=cloud.points[i],b=cloud.points[j];
      const delta=minus(a.pos,b.pos), length=hypot(...delta);
      const separation=cloud.pair?.17:.154;
      if(!length||length>=separation)continue;
      const relative=minus(a.speed,b.speed);
      const impulse=min(0,(relative[0]*delta[0]+relative[1]*delta[1]+relative[2]*delta[2])/length);
      for(let k=0;k<3;k++){
        const n=delta[k]/length;
        const overlap=.5*(separation-length)*n;
        a.pos[k]+=overlap;b.pos[k]-=overlap;
        a.speed[k]-=n*impulse;b.speed[k]+=n*impulse;
      }
    }
    for(const p of cloud.points) {
      for(let j=0;j<3;j++) p.pos[j]+=p.speed[j]*dt;
      if(hypot(...p.pos)>.86) {
        const n=unit(p.pos);
        const dot=p.speed[0]*n[0]+p.speed[1]*n[1]+p.speed[2]*n[2];
        for(let j=0;j<3;j++) {p.speed[j]-=2*max(0,dot)*n[j];p.pos[j]=n[j]*.86}
      }
      p.a+=dt*.68;p.b+=dt*1.24;
      const vector=[.044*cos(p.a)*sin(p.b),.044*sin(p.a)*sin(p.b),.044*cos(p.b)];
      const centers=cloud.pair?[sum(p.pos,vector),minus(p.pos,vector)]:[p.pos];
      for(const center of centers) spheres.push(transform(center));
    }
    spheres.sort((a,b)=>a[2]-b[2]);
    for(const [x,y,z] of spheres) {
      const k=scale/(1-z*.29);
      const X=w*.5+k*x,Y=h*.5-k*y,r=k*(cloud.pair?.062:.077);
      const g=ctx.createRadialGradient(X-r*.33,Y-r*.4,0,X,Y,r);
      g.addColorStop(0,'#fff');g.addColorStop(.14,light);g.addColorStop(.38,base);
      g.addColorStop(.82,dark);g.addColorStop(1,rim);
      ctx.globalAlpha=.78+z*.23;ctx.fillStyle=g;ctx.beginPath();ctx.arc(X,Y,r,0,tau);ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  
  window.createSample=function createSample(canvas,card,{color,phase}) {
    const ctx=canvas.getContext('2d'),rgb=tint(color);
    const events=new AbortController(),points=new Map();
    const listen=(name,fn,opts)=>canvas.addEventListener(name,fn,{...opts,signal:events.signal});
    const old=[canvas.style.touchAction,canvas.style.cursor,canvas.getAttribute('tabindex'),canvas.getAttribute('aria-label')];
    canvas.style.touchAction='none';canvas.style.cursor='grab';canvas.tabIndex=0;
    canvas.setAttribute('aria-label','Образец '+card.symbol+'. Для вращения используйте стрелки, для масштаба плюс и минус. Сброс по клавише 0.');
    const state={noise:surface(card.atomicNumber)};
    let model,rock,fluid,cloud=gasParticles(card.atomicNumber);
    let yaw=0,pitch=0,zoom=1,time=0,frame=0,last=0;
    let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,dead=false;
    function render(dt=0) {
      if(!state.w||!state.h||dead) return;
      const transform=turn(yaw,pitch);
      state.scale=min(state.w,state.h)*.445*zoom;
      if(phase==='gas') {
        ctx.clearRect(0,0,state.w,state.h);
        gas(ctx,state,transform,cloud,dt,rgb);
        return;
      }
      state.depth.fill(0);state.pixels.fill(0);
      if(phase==='liquid') {
        fluid ||= studio(rgb,true,false);
        drops(state,transform,time,fluid);
      } else {
        model ||= buildMesh(card);
        rock ||= studio(model.bi?[215,223,248]:rgb,false,model.gem);
        solid(state,model,transform,rock);
      }
      ctx.putImageData(state.image,0,0);
    }
    function resize() {
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if(!width||!height||dead) return;
      const ratio=min(1.7,max(1.34,window.devicePixelRatio||1),550/min(width,height),sqrt(500000/(width*height)));
      if(state.w===Math.round(width*ratio)&&state.h===Math.round(height*ratio))return;
      const w=canvas.width=state.w=Math.round(width*ratio);
      const h=canvas.height=state.h=Math.round(height*ratio);
      state.depth=new Float32Array(w*h);
      state.image=ctx.createImageData(w,h);
      state.pixels=state.image.data;
      render();
    }
    function tick(now) {
      frame=0;
      if(dead||!playing) return;
      if(!points.size&&now-last>30) {
        const dt=last?min(.08,(now-last)/1000):0;
        time+=dt;yaw+=dt*(phase==='solid'?.23:.12);render(dt);last=now;
      }
      frame=requestAnimationFrame(tick);
    }
    function reset() {
      yaw=pitch=time=0;zoom=1;cloud=gasParticles(card.atomicNumber);
      render();
    }
    function zoomBy(factor) {
      zoom=clamp(zoom*factor,.48,2.7);render();
    }
    function distance() {
      const [a,b]=points.values();
      return max(1,hypot(a[0]-b[0],a[1]-b[1]));
    }
    listen('pointerdown',e=>{
      if(e.button!==0) return;
      points.set(e.pointerId,[e.clientX,e.clientY]);canvas.style.cursor='grabbing';
      if(canvas.hasPointerCapture(e.pointerId)===false&&e.isTrusted)canvas.setPointerCapture(e.pointerId);
    });
    listen('pointermove',e=>{
      const prev=points.get(e.pointerId);
      if(!prev) return;
      const before=points.size>1?distance():0;
      points.set(e.pointerId,[e.clientX,e.clientY]);
      if(before) {zoomBy(distance()/before);return}
      const k=4/min(canvas.clientWidth,canvas.clientHeight);
      yaw+=(e.clientX-prev[0])*k;pitch+=(e.clientY-prev[1])*k;
      render();
    });
    for(const action of ['pointerup','pointercancel','lostpointercapture'])listen(action,e=>{
      points.delete(e.pointerId);if(!points.size)canvas.style.cursor='grab';
    });
    listen('wheel',e=>{e.preventDefault();zoomBy(exp(-clamp(e.deltaY,-165,165)*.0015))},{passive:false});
    listen('dblclick',reset);
    listen('keydown',e=>{
      switch(e.key) {
        case 'ArrowLeft':yaw-=.18;break;
        case 'ArrowRight':yaw+=.18;break;
        case 'ArrowUp':pitch-=.18;break;
        case 'ArrowDown':pitch+=.18;break;
        case '+':case '=':zoomBy(1.2);break;
        case '-':zoomBy(1/1.2);break;
        case '0':reset();break;
        default:return;
      }
      e.preventDefault();e.stopPropagation();
      if(e.key.startsWith('Arrow'))render();
    });
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);resize();if(playing)frame=requestAnimationFrame(tick);
    return {
      reset,zoomBy,get playing(){return playing},
      setPhase(next){if(!dead&&phase!==next){phase=next;render()}},
      toggle(){
        playing=!playing;
        if(playing&&!dead){last=0;frame=requestAnimationFrame(tick)}
        else cancelAnimationFrame(frame);
        return playing;
      },
      destroy(){
        dead=true;playing=false;cancelAnimationFrame(frame);events.abort();observer.disconnect();
        for(const id of points.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
        points.clear();canvas.style.touchAction=old[0];canvas.style.cursor=old[1];
        for(const [key,value] of [['tabindex',old[2]],['aria-label',old[3]]])
          value===null?canvas.removeAttribute(key):canvas.setAttribute(key,value);
        ctx.clearRect(0,0,canvas.width,canvas.height);
      }
    };
  };
})();
