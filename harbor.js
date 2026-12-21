// Original illustration for the storefront. Only the moving lights need a redraw each frame.
(() => {
  const canvas=document.querySelector("canvas.harbor");
  if(!canvas || !canvas.getContext("2d")) return;
  const control=canvas.parentElement.querySelector(".motion-control");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const duration=4900;
  let frame, elapsed=0, last=0, paused=false, visible=false, ready=false;
  const ctx=canvas.getContext("2d");
  const still=document.createElement("canvas");
  const pen=still.getContext("2d");
  const white="#d5f7ff", ice="#72d7ff", blue="#398bbc", deep="#082d52";
  let seed;
  function random() {
    seed=(1664525*seed+1013904223)>>>0;
    return seed/4294967296;
  }
  function line(points,color=blue,width=.8,fill) {
    pen.beginPath();
    for(const [x,y] of points) pen.lineTo(x,y);
    if(fill) {pen.closePath();pen.fillStyle=fill;pen.fill();}
    if(width) {pen.strokeStyle=color;pen.lineWidth=width;pen.stroke();}
  }
  function glow(c,x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function beacon(x,y,r=1.2,color=white) {
    glow(pen,x,y,r*7,color+"65");
    pen.fillStyle=color;pen.beginPath();pen.arc(x,y,r,0,2*Math.PI);pen.fill();
  }
  function bay() {
    const sky=pen.createLinearGradient(0,-40,0,366);
    ["#031b37","#0b3a68","#176693","#073962","#031e40"].forEach((color,i)=>sky.addColorStop(i/4,color));
    pen.fillStyle=sky;pen.fillRect(-100,-300,900,1000);
    glow(pen,414,158,221,"#22b9ed55");
    for(let i=0;i<290;i++) {
      pen.fillStyle="#9ee6ff5c";pen.fillRect(random()*700,random()*148,random()*1.5,.9);
    }
    for(let j=0;j<3;j++) {
      const ridge=[[0,175]];
      for(let x=0;x<=700;x+=5) ridge.push([x,125+13*j+11*Math.sin(x*.029+j)+13*Math.cos(x*.013-j)+random()*4]);
      line([...ridge,[705,175]],"#53b5d960",.7,["#15507a","#0d436d","#0a355c"][j]);
    }
    for(let x=0;x<700;x+=3) {
      const h=random()*13;
      pen.fillStyle="#052f54";pen.fillRect(x,173-h,3,h);
      beacon(x,171-random()*h,.25+random()*.63,random()<.22?"#ffcb80":ice);
    }
    // Cable-stayed bridge on the distant shore.
    for(const [x,h] of [[136,62],[270,80]]) {
      line([[x-8,173],[x,173-h],[x+6,173]],"#60a7c6",1.7);
      for(let i=1;i<=9;i++) for(const side of [-1,1])
        line([[x,173-h+2*(9-i)],[x+i*7*side,155]],"#6bcaf18a",.65);
      beacon(x,173-h,.9);
    }
    line([[0,157],[137,155],[271,155],[401,158]],ice,1.1);
    for(let i=0;i<38;i++) beacon(10*i,154+Math.abs(i-20)*.09,.58,"#ffd990");
    pen.fillStyle="#072b50";pen.fillRect(0,174,700,180);
    glow(pen,352,179,213,"#1485bd5a");
    for(let x=-720;x<1420;x+=85) line([[294+(x-294)*.08,174],[x,360]],"#40baff48",.65);
    for(let y=175;y<362;y+=(y-170)*.2+1) line([[0,y],[700,y]],"#66d8ff45",.6);
    for(let i=0;i<1900;i++) {
      const x=random()*690,y=174+random()**1.85*176;
      pen.fillStyle=random()<.88?"#42a7e22d":"#a6f2ff50";
      pen.fillRect(x,y,1+random()*9,(y-120)*.005);
    }
    for(let i=0;i<18;i++) {
      const x=100+random()*580,y=175+random()*8;
      for(let j=0;j<20;j++) {
        pen.fillStyle=i%3?"#93ebff65":"#ffcb8480";
        pen.fillRect(x+(random()-.5)*7,y+random()*random()*66,2+random()*5,.9);
      }
    }
  }
  function crane(x,y,k) {
    pen.save();pen.translate(x,y);pen.scale(k,k);
    const edge="#68bfe8",light="#b7ebff";
    for(const d of [14,0]) {
      pen.save();pen.translate(d,-d*.32);
      for(const side of [-1,1]) {
        line([[side*31,0],[side*13,-96],[side*9,-96],[side*25,0]],edge,1.1,deep);
        line([[side*30,0],[-side*17,-68],[side*17,-68]],edge,.9);
      }
      line([[-18,-94],[-8,-146],[7,-146],[21,-94]],edge,1.8);
      line([[-8,-146],[-130,-81],[-2,-146],[-68,-86]],light,.9);
      line([[4,-146],[57,-101],[4,-141],[34,-98]],edge,1);
      line([[-143,-86],[64,-105],[64,-97],[-143,-78]],edge,1.2,deep);
      for(let i=-142;i<64;i+=10) line([[i,-91-i*.092],[i+4,-99-i*.092],[i+10,-92-i*.092]],edge,.7);
      line([[-140,-86],[-8,-146],[60,-105]],ice,.55);
      pen.restore();
    }
    for(let i=-5;i<7;i+=4) line([[-69+i,-86],[-69+i,-51]],white,.65);
    line([[-80,-50],[-58,-52]],white,2);
    line([[-15,-100],[12,-102],[12,-90],[-15,-88]],light,.9,"#16618b");
    for(const i of [-143,-65,60]) beacon(i,-91-i*.092,1.25);
    beacon(0,-148,1.45,"#ffc981");
    pen.restore();
  }
  function vessel() {
    // Oblique projection. Longitudinal stations narrow at both ends of the hull.
    const project=([u,v,h])=>[197+.96*u-.7*v,262-.145*u-.3*v-h];
    const path=(points,...args)=>line(points.map(project),...args);
    function box(u,v,h,w,d,z,face,top,stroke=ice) {
      const a=[u,v,h],b=[u+w,v,h],c=[u+w,v,h+z],e=[u,v,h+z],f=[u,v+d,h+z];
      path([a,[u,v+d,h],f,e],stroke,.65,"#092c50");
      path([a,b,c,e],stroke,.6,face);
      path([c,e,f,[u+w,v+d,h+z]],stroke,.6,top);
    }
    const stations=[[0,36,62],[12,26,57],[35,12,51],[69,3,48],[115,0,46],[335,0,46],[387,5,46],[413,11,47]];
    function hull(t) {
      return stations.map(([u,v,h])=>[u+Math.max(0,30-u)*t*.72,v+(36-v)*t*.14,h*(1-t)]);
    }
    const deck=hull(0);
    const water=hull(1);
    path([...deck,...deck.map(([u,v,h])=>[u,72-v,h]).reverse()],white,1.1,"#175685");
    path([...deck,...water.slice().reverse()],ice,1.3,"#062548");
    for(let i=1;i<=7;i++) path(hull(i/8),i===7?"#73daff":"#3179a1",i===7?1.4:.64);
    for(let i=1;i<deck.length;i++) {
      const count=Math.ceil((deck[i][0]-deck[i-1][0])/9);
      for(let j=0;j<count;j++) {
        const mix=curve=>curve[i].map((v,n)=>v+(curve[i-1][n]-v)*j/count);
        path([mix(deck),mix(water)],"#438cb0",.59);
      }
    }
    path(deck,white,1.6);
    for(let i=0;i<12;i++) {
      const [x,y]=project([i*27+76,0,39]);
      pen.fillStyle="#bdedff";pen.fillRect(x,y,4,1.45);
    }
    for(let i=0;i<6;i++) {
      const [x,y]=project([24+i*4,19-i*1.5,44-i*.8]);beacon(x,y,.78);
    }
    // Container stacks, individual ribs and corner castings.
    for(const [col,height] of [2,3,3,2,3,3,2,2,2,2].entries()) {
      if(col===8) continue;
      const u=66+col*34;
      for(let z=0;z<height;z++) {
        const h=48+z*13;
        const accent=(col+z*3)%7===2;
        box(u,7,h,32,54,12,accent?"#188cc1":"#0c4777","#236998","#75cdef");
        for(let r=1;r<10;r++) path([[u+r*3.2,7,h+1],[u+r*3.2,7,h+11]],"#77c4eb",.4);
        for(let r=1;r<5;r++) path([[u,7+10.8*r,h],[u,7+10.8*r,h+12],[u+32,7+10.8*r,h+12]],ice,.63);
      }
    }
    // Bridge, wheelhouse, rails and mast.
    box(338,10,48,28,52,54,"#367599","#7cc4e1",white);
    for(let h=63;h<=102;h+=10) {
      box(336,6,h,32,60,2,ice,ice,white);
      for(let j=0;j<4;j++) path([[340+j*6,10,h-4],[343+j*6,10,h-4]],deep,2.6);
    }
    box(333,0,104,38,72,10,"#16527c","#75c3e8",white);
    for(let j=0;j<12;j++) path([[333,j*6+1,110],[333,j*6+5,110]],white,2);
    for(let j=0;j<6;j++) path([[335+j*6,0,110],[339+j*6,0,110]],white,2);
    path([[351,33,114],[351,33,143]],white,1.8);
    path([[341,33,130],[360,33,130]],white,1);
    path([[342,13,114],[351,33,135],[342,59,114]],ice,.7);
    path([[19,36,57],[19,36,93]],white,1.1);
    path([[13,36,56],[19,36,80],[50,36,51]],ice,.74);
    for(const p of [[19,36,93],[351,33,143],[335,1,114],[0,36,62],[412,10,48],[74,3,48]])
      beacon(...project(p),1.6,"#ffe3aa");
    const [ax,ay]=project([35,12,29]);
    pen.beginPath();pen.arc(ax,ay,4,0,Math.PI*2);pen.strokeStyle=white;pen.lineWidth=1.4;pen.stroke();
    for(let i=0;i<530;i++) {
      const u=27+random()*385;
      const [x,y]=project([u,Math.max(0,31-u*.4),0]);
      pen.fillStyle=i%8?"#53b8f243":"#aff4ff93";
      pen.fillRect(x,y+random()**2*38,random()*10,.8);
    }
  }
  const routes=[
    [[-30,255],[88,234],[71,181],[185,208]],
    [[27,350],[208,263],[84,270],[188,232]],
    [[315,365],[373,293],[546,326],[573,231]],
    [[700,320],[589,287],[682,210],[598,196]]
  ];
  function trail([a,b,c,d],t) {
    const point=k=>a.map((v,i)=>v*(1-k)**3+3*b[i]*k*(1-k)**2+3*c[i]*k*k*(1-k)+d[i]*k**3);
    ctx.beginPath();ctx.moveTo(...a);ctx.bezierCurveTo(...b,...c,...d);
    ctx.strokeStyle="#55bcfc85";ctx.lineWidth=1.15;ctx.stroke();
    ctx.beginPath();
    for(let i=0;i<=60;i++) ctx.lineTo(...point(t*i/60));
    ctx.shadowBlur=8;ctx.shadowColor="#29d4ff";ctx.strokeStyle="#9eefff";ctx.lineWidth=1.7;ctx.stroke();
    ctx.shadowBlur=0;
    const [x,y]=point(t);
    glow(ctx,x,y,18,"#3ae5ffbf");glow(ctx,x,y,7,"#bbf6ff");
    ctx.beginPath();ctx.arc(x,y,2.6,0,2*Math.PI);ctx.fillStyle="#fff";ctx.fill();
    if(t===1) {ctx.beginPath();ctx.arc(x,y,6.8,0,2*Math.PI);ctx.strokeStyle="#c8f9ffb0";ctx.lineWidth=.9;ctx.stroke();}
  }
  function draw() {
    const progress=elapsed/duration;
    ctx.clearRect(-150,-600,1100,1600);
    ctx.drawImage(still,0,0,still.width,still.height,-80,-160,830,660);
    routes.forEach((curve,i)=>{
      const t=Math.max(0,Math.min(1,(progress-i*.085)/.74));
      trail(curve,t*t*(3-2*t));
    });
  }
  function resize() {
    const {clientWidth:w,clientHeight:h}=canvas;
    if(!w || !h) return;
    const dpi=Math.min(devicePixelRatio,2);
    canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);
    const scale=Math.min(canvas.width/618,canvas.height/317);
    ctx.setTransform(scale,0,0,scale,canvas.width/2-350*scale,canvas.height/2-164*scale);
    still.width=Math.ceil(830*scale);still.height=Math.ceil(660*scale);
    pen.setTransform(scale,0,0,scale,80*scale,160*scale);
    seed=302;
    bay();
    crane(340,175,.69);crane(429,180,.89);crane(522,184,1.03);crane(639,194,1.17);
    vessel();ready=true;
    if(reduced.matches || !control) elapsed=duration;
    draw();sync();
  }
  function tick(time) {
    if(last) elapsed=Math.min(duration,elapsed+Math.max(0,time-last));
    last=time;draw();
    if(elapsed<duration) frame=requestAnimationFrame(tick);
    else sync();
  }
  function sync() {
    cancelAnimationFrame(frame);last=0;
    if(!control || !ready) return;
    const done=elapsed>=duration;
    control.hidden=reduced.matches;
    control.dataset.mode=done?"replay":paused?"play":"pause";
    control.setAttribute("aria-label",(done?"Повторить":paused?"Продолжить":"Приостановить")+" анимацию порта");
    if(!done && !paused && visible && !document.hidden && !reduced.matches)
      frame=requestAnimationFrame(tick);
  }
  if(control) control.onclick=()=>{
    if(elapsed===duration) {elapsed=0;paused=false;}
    else paused=!paused;
    sync();
  };
  document.addEventListener("visibilitychange",sync);
  reduced.addEventListener("change",resize);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
})();
