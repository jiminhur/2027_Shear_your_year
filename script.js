"use strict";
(() => {
const $=id=>document.getElementById(id);
const board=$('sheep'), ctx=board.getContext('2d');
const paper='#ffffff',ink='#080808',red='#ed1d14',font='"Times New Roman", Times, "Liberation Serif", NewsFallback, serif';
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const offsetX=55, offsetY=30, floor=706;
// Edit the English word banks here. Short words fit the mobile layout best.
const positive=['Love','Joy','Calm','Luck','Trust','Grace','Spark','Bliss','Hugs','Fun','Hope','Grit','Peace','Rest','Play','Ease','Light','Art','Focus','Magic'];
const negative=['Fear','Doubt','Guilt','Worry','Envy','Anger','Shame','Greed','Gloom','Rush','Panic','Dread','Spite','Haste','Blame','Rage','Bias','Scorn'];
// Word centers, slant, and measure inside the fleece. No tiles or contours.
const slots=[
  [290,64,-.39,132], [354,125,.24,123], [465,101,-.42,117],
  [301,196,-.65,125], [468,186,.42,150],
  [126,264,-.29,136], [277,260,.22,144], [429,258,-.61,131], [550,266,-1.05,139],
  [120,334,.48,140], [276,325,-.46,144], [430,333,.24,149],
  [170,392,-.58,142], [328,390,.34,147], [490,389,-.49,131],
  [250,449,-.42,126], [405,447,.29,131]
];
const pickCount=9;
const label=board.getAttribute('aria-label');
const sample=(items,n=items.length)=>{
  const a=items.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a.slice(0,n)
};
const rand=(lo,hi)=>lo+Math.random()*(hi-lo);
const mix=(a,b,t)=>a+(b-a)*t;
function linePath(c,d,col,width){
  c.strokeStyle=col;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.stroke(new Path2D(d))
}
function solid(c,d,col){c.fillStyle=col;c.fill(new Path2D(d))}
function oval(c,x,y,w,h,color,a=0){
  c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fillStyle=color;c.fill()
}
function type(c,s,x,y,size,color=ink,family=font,align='center'){
  c.fillStyle=color;c.font='400 '+size+'px '+family;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y)
}
// One continuous registration line separates the ink and the clipped edges.
// These four figures have independent axes, heights and baseline angles.
const numerals=[
 'M21 173 C-3 50 51 2 133 2 C217 2 228 68 202 122 C174 175 107 219 67 252 L191 267 L183 308 L6 284 L0 259 C78 194 164 123 158 74 C155 47 137 39 116 42 C77 46 63 91 78 166 Z',
 'M316 39 C402 29 421 95 393 212 C374 293 345 355 279 356 C212 357 194 287 222 172 C238 109 263 46 316 39 Z M319 78 C300 81 282 126 270 184 C253 254 251 314 280 314 C306 314 329 254 343 184 C358 109 349 73 319 78 Z',
 'M419 169 C395 78 431 0 511 0 C587 0 626 54 589 139 C563 197 520 232 463 277 C515 271 551 277 588 292 L568 335 C516 318 478 313 409 323 L396 292 C470 216 538 149 543 87 C546 55 534 38 511 40 C477 43 463 85 477 161 Z',
 'M616 58 L643 44 L799 54 L814 76 C748 169 708 270 706 367 L650 362 C652 273 703 147 747 93 L663 85 L654 174 L602 171 Z'
].map(p=>new Path2D(p));
function year(c,x,y,w,h,progress){
  const cut=Math.round(89*(1-progress));
  c.save();c.translate(x,y);c.scale(w/820,h/374);c.translate(3,3);
  c.fillStyle=ink;c.strokeStyle=ink;c.lineWidth=3.15;c.lineJoin='round';
  if(cut>0){
    c.save();c.beginPath();c.rect(-4,-4,830,cut+4);c.clip();
    c.setLineDash([9,7]);for(const path of numerals)c.stroke(path);c.restore()
  }
  c.beginPath();c.rect(-4,cut,830,380);c.clip();
  for(const path of numerals)c.fill(path,'evenodd');
  c.restore()
}
let printedProgress=-1;
function mast(){
  const cv=$('mast'),c=cv.getContext('2d');
  const p=complete?1:words.filter(w=>w.cut).length/(slots.length-3);
  const showProgress=complete?1:p*.965;
  if(printedProgress===showProgress)return;
  printedProgress=showProgress;
  $('headline').textContent=complete?'Happy New Year':'Shear Your Year';
  c.clearRect(0,0,cv.width,cv.height);year(c,0,0,cv.width,cv.height,showProgress)
}
function icon(cv,d){
  const c=cv.getContext('2d');c.setTransform(64/24,0,0,64/24,0,0);c.clearRect(0,0,24,24);
  linePath(c,d,ink,1.65)
}
function soundIcon(){
  const cv=$('sound').firstElementChild;
  icon(cv,enabled?'M15.5 8.3 Q19 12 15.5 15.7 M18.5 5.5 Q25 12 18.5 18.5':'M15 9 L21 15 M21 9 L15 15');
  solid(cv.getContext('2d'),'M2 9H6L12 4V20L6 15H2Z',ink)
}
function controls(){
  document.querySelectorAll('dialog .icon canvas').forEach(cv=>icon(cv,'M5.5 5.5L18.5 18.5M5.5 18.5L18.5 5.5'));
  icon($('undo').firstElementChild,'M8.5 3.5L3 9L8.5 14.5M3 9H15.5A5.25 5.25 0 1 1 15.5 19.5H9');
  icon($('reset').firstElementChild,'M4 4V10H10 M4.5 9.5 A8 8 0 1 1 5 17');
  soundIcon()
}
// Two resonant formants, a wavering vocal pitch, and a short motor buzz.
let audio,volume,enabled=true,bleat=-10,snip=-10;
function wake(){
  if(!enabled)return;
  try{
    if(!audio){
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return;
      audio=new AC();volume=audio.createGain();volume.connect(audio.destination);
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch(_){}
}
function sound(trimming=true){
  if(!audio||!enabled)return;
  let now=audio.currentTime;
  if(trimming&&now-snip>.085){
    snip=now;const o=audio.createOscillator(),gain=audio.createGain();
    o.type='sawtooth';o.frequency.setValueAtTime(127,now);o.frequency.linearRampToValueAtTime(92,now+.12);
    gain.gain.setValueAtTime(.001,now);gain.gain.linearRampToValueAtTime(.026,now+.01);gain.gain.exponentialRampToValueAtTime(.0001,now+.14);
    o.connect(gain).connect(volume);o.start(now);o.stop(now+.15)
  }
  if(now-bleat<1.18)return;
  bleat=now;
  const voice=audio.createOscillator(),vibrato=audio.createOscillator(),depth=audio.createGain(),gate=audio.createGain();
  voice.type='sawtooth';const pitch=.93+Math.random()*.14;
  voice.frequency.setValueAtTime(199*pitch,now);
  for(const [t,hz] of [[.07,305],[.16,311],[.35,258],[.49,270],[.64,180]])
    voice.frequency.linearRampToValueAtTime(hz*pitch,now+t);
  vibrato.frequency.value=10.6;depth.gain.value=22;vibrato.connect(depth).connect(voice.frequency);
  [[750,1090,3.4,.55],[1580,1740,4.5,.37],[2900,2650,6,.18]].forEach(([a,b,q,g])=>{
    const f=audio.createBiquadFilter(),mix=audio.createGain();
    f.type='bandpass';f.frequency.setValueAtTime(a,now);f.frequency.linearRampToValueAtTime(b,now+.12);f.frequency.linearRampToValueAtTime(a,now+.62);
    f.Q.value=q;mix.gain.value=g;voice.connect(f).connect(mix).connect(gate)
  });
  gate.gain.setValueAtTime(0,now);
  [[.06,.2],[.2,.27],[.28,.17],[.33,.24],[.45,.18],[.54,.2],[.65,0]].forEach(([t,g])=>gate.gain.linearRampToValueAtTime(g,now+t));
  gate.connect(volume);voice.start(now);vibrato.start(now);voice.stop(now+.66);vibrato.stop(now+.66);
}
$('sound').onclick=()=>{
  enabled=!enabled;if(enabled)wake();
  if(volume)volume.gain.value=enabled?1:0;
  $('sound').setAttribute('aria-pressed',String(enabled));
  $('sound').setAttribute('aria-label',enabled?'Mute sound':'Turn sound on');
  $("sound").title=$("sound").getAttribute("aria-label");soundIcon();if(enabled){bleat=-10;sound(false)}
};
// Each arrow ends exactly at the edge of an invisible fleece shape.
// Rays fan out slightly to suggest the way wool grows.
const fleece=new Path2D('M185 66 C230 -14 338 -1 377 61 C463 5 564 82 540 164 C633 160 669 285 598 342 C671 427 587 534 506 512 C494 606 392 653 311 581 C230 655 128 606 127 511 C40 531 -14 429 49 351 C-24 280 20 184 86 170 C37 98 109 19 185 66 Z');
const pattern=document.createElement('canvas');pattern.width=1500;pattern.height=1450;
function makePlate(){
  const p=pattern.getContext('2d');
  p.setTransform(2,0,0,2,110,60);p.clearRect(-55,-30,750,725);
  p.strokeStyle=red;p.lineWidth=2.95;p.lineCap='butt';p.lineJoin='miter';
  for(let i=-18;i<=18;i++){
    const shift=i*18.6;
    const a=.865-.00064*shift,dx=Math.cos(a),dy=Math.sin(a);
    const x=321+shift*.765,y=313-shift*.645;
    let head;
    for(let t=-400;t<=400;t+=1){
      const u=x+t*dx,v=y+t*dy;
      if(p.isPointInPath(fleece,2*u+110,2*v+60)){if(head===undefined)head=t;continue}
      if(head===undefined)continue;
      if(t-head>20){
        p.save();p.translate(x+head*dx,y+head*dy);p.rotate(a);
        p.beginPath();p.moveTo(t-head,0);p.lineTo(.7,0);p.moveTo(12,-9);p.lineTo(.5,0);p.lineTo(12,9);p.stroke();p.restore()
      }
      head=undefined
    }
  }
}
makePlate();
function sheep(c,blink=0,tilt=0){
  // Four slightly splayed hooves sit behind the lowest scallops of fleece.
  for(const shape of [
    'M153 468L181 479L160 631L125 627L134 616Z',
    'M202 492L224 499L232 617L200 617L209 604Z',
    'M410 495L435 490L419 618L388 616L396 604Z',
    'M454 474L480 465L504 630L470 633L476 617Z'
  ])solid(c,shape,ink);
  c.save();c.translate(0,5);c.scale(1,.83);c.fillStyle=paper;c.fill(fleece);
  c.drawImage(pattern,-55,-30,750,725);c.restore();
  c.save();c.translate(146,133);c.rotate(tilt);c.scale(.965,.9);c.translate(-148,-157);
  const face='M86 129 C63 111 13 134 9 166 C6 190 58 182 87 152 C84 211 104 251 150 251 C197 251 213 204 212 152 C239 180 288 188 288 167 C286 137 238 112 211 130 Q204 92 180 107 Q161 126 143 106 Q128 96 111 110 Q91 124 86 129Z';
  linePath(c,face,paper,9);solid(c,face,ink);
  for(const x of [126,173])oval(c,x,163,10.2,Math.max(1.2,10.2*(1-blink)),paper);
  c.restore()
}
let words=[],pieces=[],edits=[],held=[],touch=null,cursor=null,focus=-1,complete=false;
let requestId=0,lastFrame=0,lastShave=-4000,settle=0,startAgain=0,blinkAt=-2000,memoTimer=0;
const kept=()=>words.filter(w=>w.lock);
const left=()=>words.filter(w=>!w.cut);
const good=()=>words.filter(w=>w.good&&!w.cut);
const normal='Swipe to shear. Keep three words.';
function prompt(msg){
  clearTimeout(memoTimer);
  const n=kept().length;
  $('prompt').textContent=msg||(complete?'May they stay with you all year.':n===3?'Swipe away the rest.':normal);
  if(msg)memoTimer=setTimeout(()=>prompt(),1700)
}
function sync(){
  mast();
  $('card').classList.toggle('done',complete);
  $('select').hidden=$('release').hidden=complete;
  $('save').hidden=!complete;
  $('undo').hidden=complete||!edits.length;
  $('reset').hidden=!complete&&!edits.length;
  board.tabIndex=complete?-1:0;
  board.setAttribute('aria-label',complete?'For 2027: '+left().map(w=>w.text).join(', '):label);
  prompt();draw()
}
// Keep the native advance of narrow and broad letters even while tangled.
function compose(w){
  const [x,y,angle,measure]=slots[w.id],letters=[...w.text];
  ctx.font='400 100px '+font;
  const spans=letters.map(l=>ctx.measureText(l).width-2.4);
  const total=spans.reduce((a,b)=>a+b,0);
  const run=Math.min(measure*.98,total*.76),size=run*100/total;
  let pen=-total/2;
  w.glyphs=letters.map((ch,i)=>{
    const step=(pen+spans[i]/2)/total;
    pen+=spans[i];
    return {ch,id:w.id,i,size,step,span:spans[i]*size/100,
      baseX:x+step*run,baseY:y,
      x:x+step*run*Math.cos(angle)+rand(-4,4),
      y:y+step*run*Math.sin(angle)+rand(-8,8),
      a:angle+rand(-.5,.5)}
  });
  w.width=total;
}
function reset(){
  words=[];pieces=[];edits=[];held=[];touch=cursor=null;focus=-1;complete=false;settle=0;startAgain=0;
  lastShave=-4000;
  const deck=sample([...sample(positive,pickCount),...sample(negative,slots.length-pickCount)]);
  words=deck.map((text,id)=>{
    const w={id,text,good:positive.includes(text),lock:false,cut:false};
    compose(w);return w
  });
  sync()
}
function glyph(c,ch,x,y,a,color,size,sx=1,sy=1){
  c.save();c.translate(x,y);c.rotate(a);c.scale(sx,sy);
  c.font='400 '+size+'px '+font;c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=size*.097;c.lineJoin='round';c.strokeStyle=paper;c.strokeText(ch,0,0);
  c.fillStyle=color;c.fillText(ch,0,0);c.restore()
}
function cover(c,end=0){
  const final=left();
  for(const w of final){
    const tidy=w.id===focus||w.lock,idx=final.indexOf(w)-1;
    const incline=-.6,size=Math.min(94,26100/w.width);
    for(const g of w.glyphs){
      const u=g.step*w.width*size/100+idx*29,v=idx*82;
      const x=mix(tidy?g.baseX:g.x,350+u*Math.cos(incline)-v*Math.sin(incline),end);
      const y=mix(tidy?g.baseY:g.y,296+v*Math.cos(incline)+u*Math.sin(incline),end);
      glyph(c,g.ch,x,y,mix(tidy?0:g.a,incline,end),tidy&&!complete?red:ink,mix(g.size,size,end))
    }
  }
}
function stage(){
  const x=performance.now();
  if(complete)return 'end';
  if(settle&&x>=settle){complete=true;startAgain=x;settle=0;cursor=touch=null;focus=-1;sync();return 'end'}
  return 'start'
}
function snapshot(){
  edits.push({state:words.map(w=>[w.cut,w.lock]),pieces:pieces.map(p=>({...p}))});
  if(edits.length>40)edits.shift()
}
function undo(){
  const prev=edits.pop();if(!prev)return;
  words.forEach((w,i)=>{[w.cut,w.lock]=prev.state[i]});
  pieces=prev.pieces;settle=0;complete=false;focus=-1;cursor=touch=null;sync()
}
// A tuft clings to the blade before it slips. New pointer samples
// steer the attached letters. After release only inertia and gravity act.
function cut(w,stroke=touch,at=null){
  if(!w||w.cut||w.lock||complete||settle)return;
  if(w.good&&good().length<=3)return;
  if(!stroke||!stroke.changed){snapshot();if(stroke)stroke.changed=true}
  w.cut=true;
  const wasFocused=focus===w.id;
  focus=-1;lastShave=performance.now();sound();
  const direction=stroke?.dir||{x:.28,y:.96},speed=stroke?.speed||0;
  const hit=at||w.glyphs[0];
  const sorted=w.glyphs.slice().sort((a,b)=>Math.hypot(a.x-hit.x,a.y-hit.y)-Math.hypot(b.x-hit.x,b.y-hit.y));
  sorted.forEach((g,i)=>{
    const x=wasFocused?g.baseX:g.x,y=wasFocused?g.baseY:g.y,a=wasFocused?0:g.a;
    pieces.push({...g,x,y,a,x0:x,y0:y,a0:a,
      ux:direction.x,uy:direction.y,speed,stroke:stroke?.serial,
      bend:rand(.24,.49),delay:rand(.12,.18)+i*.031,
      vx:0,vy:0,spin:rand(-3,3),age:0,fall:0,rest:false,sx:1,sy:1})
  });
  if(left().length===3)settle=performance.now()+(calm.matches?120:1680);
  sync()
}
function advance(dt){
  let moving=false;
  for(const p of pieces){
    if(p.rest)continue;
    moving=true;p.age+=dt;
    if(calm.matches){p.rest=true;p.x=rand(34,606);p.y=rand(657,floor);continue}
    if(!p.fall){
      if(touch&&p.stroke===touch.serial&&touch.dir){
        p.ux=mix(p.ux,touch.dir.x,.42);p.uy=mix(p.uy,touch.dir.y,.42);
        p.speed=Math.max(p.speed,touch.speed)
      }
      const u=Math.min(1,p.age/(p.delay+.11-.106*p.speed));
      const flex=Math.sin(u*Math.PI),d=(26+26*p.speed)*(.31*u+.69*u*u*u);
      p.x=p.x0+p.ux*d;p.y=p.y0+p.uy*d+8*u;
      p.a=p.a0+p.bend*(p.ux<0?-1:1)*flex+p.ux*u*.25;
      p.sx=1+.18*flex;p.sy=1-.16*flex;
      if(u<1)continue;
      p.vx=p.ux*(190+265*p.speed)+rand(-64,64);
      p.vy=p.uy*(158+151*p.speed)+rand(-46,16);
      p.spin+=p.ux*2.5;p.sx=p.sy=1
    }
    p.fall+=dt;
    p.vx*=Math.exp(-1.86*dt);p.vy+=1790*dt;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.spin*dt;
    const rad=Math.max(14,p.size*.36);
    if(p.x<rad||p.x>640-rad){p.x=Math.max(rad,Math.min(640-rad,p.x));p.vx*=-.36}
    if(p.y<621)continue;
    let base=floor-rad*.29,side=0;
    for(const q of pieces){
      if(!q.rest||p===q)continue;
      const gap=Math.abs(p.x-q.x);
      if(gap<(p.span+q.span)*.39&&q.y-24<base){
        base=q.y-24;side=Math.sign(p.x-q.x)
      }
    }
    if(p.y>=base){
      p.y=Math.max(base,615);
      if(base<620&&p.fall<1.08){p.vx=p.x>320?135:-135;p.vy=55;continue}
      if(p.vy>130&&p.fall<1.24){p.vy*=-.2;p.vx=p.vx*.58+side*63;p.spin*=.6}
      else p.rest=true
    }
  }
  return moving
}
function draw(){
  if(!requestId)requestId=requestAnimationFrame(frame)
}
function frame(now){
  requestId=0;
  const dt=Math.min(.033,Math.max(0,(now-(lastFrame||now))/1000));lastFrame=now;
  const moving=advance(dt),finished=stage()==='end';
  const progress=finished?(calm.matches?1:Math.min(1,Math.max(0,(now-startAgain)/680))):0;
  const blink=calm.matches?0:Math.max(0,1-Math.abs(now-blinkAt-86)/86);
  const since=Math.max(0,now-lastShave);
  const tilt=calm.matches?0:Math.sin(since*.021)*.046*Math.max(0,1-since/390);
  ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,750,830);ctx.translate(offsetX,offsetY);
  sheep(ctx,blink,tilt);
  cover(ctx,1-Math.pow(1-progress,3));
  if(progress<1){
    ctx.globalAlpha=1-progress;
    for(const g of pieces)glyph(ctx,g.ch,g.x,g.y,g.a,g.y>604?red:ink,g.size,g.sx,g.sy);
    ctx.globalAlpha=1
  }
  if(cursor&&!finished&&!settle)clipper(ctx,cursor);
  if(moving||settle||finished&&progress<1||since<390||now-blinkAt<176)draw()
}
function clipper(c,p){
  c.save();c.translate(p.x,p.y);c.rotate(-.38);
  c.lineJoin='round';c.lineCap='round';
  const tool='M-15 2 H15 L15 13 L11 18 V53 Q10 63 0 63 Q-10 63 -11 53 V18 L-15 13Z';
  solid(c,tool,ink);linePath(c,tool,paper,2.4);
  for(let x=-12;x<14;x+=4)linePath(c,'M'+x+' 1v6',paper,2);
  linePath(c,'M-14 12h28',paper,2);oval(c,0,31,4,4,red);c.restore()
}
function position(e){
  const r=board.getBoundingClientRect();
  return {x:(e.clientX-r.left)*750/r.width-offsetX,y:(e.clientY-r.top)*830/r.height-offsetY}
}
function near(p){
  let hit=null,distance=34;
  const finalThree=good().length<=3;
  for(const w of words)if(!w.cut&&!w.lock&&(!w.good||!finalThree)){
    for(const g of w.glyphs){
      const d=Math.hypot(p.x-g.x,p.y-g.y);if(d<distance){hit=w;distance=d}
    }
  }return hit
}
let serial=0;
function move(e){
  if(complete||settle||(touch&&touch.id!==e.pointerId))return;
  const p=position(e);
  if(e.pointerType!=='touch')cursor=p;
  if(touch){
    const a=touch.last,dx=p.x-a.x,dy=p.y-a.y,len=Math.hypot(dx,dy);
    if(len>.5){
      const elapsed=Math.max(4,e.timeStamp-touch.stamp);
      touch.dir={x:dx/len,y:dy/len};touch.speed=Math.min(1,len/elapsed*.53);
    }
    const n=Math.max(1,Math.ceil(len/10));
    for(let i=1;i<=n;i++){
      const here={x:mix(a.x,p.x,i/n),y:mix(a.y,p.y,i/n)};
      cut(near(here),touch,here)
    }
    touch.last=p;touch.stamp=e.timeStamp
  }else focus=near(p)?.id??-1;
  draw()
}
board.onpointerdown=e=>{
  if(touch||complete||settle||e.button!==0)return;
  e.preventDefault();wake();
  const p=position(e);
  if(Math.hypot((p.x-146)/65,(p.y-151)/64)<1){
    lastShave=blinkAt=performance.now();sound(false)
  }
  board.setPointerCapture(e.pointerId);touch={id:e.pointerId,last:p,changed:false,serial:++serial,stamp:e.timeStamp,speed:0};move(e)
};
board.onpointermove=move;
function stop(e){
  if(touch&&touch.id!==e.pointerId)return;
  touch=null;cursor=e.type!=='pointerleave'&&e.pointerType==='mouse'?position(e):null;focus=-1;draw()
}
board.onpointerup=board.onpointercancel=board.onlostpointercapture=stop;
board.onpointerleave=e=>{if(!touch)stop(e)};
board.onkeydown=e=>{
  if(complete||settle||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Enter'].includes(e.key))return;
  e.preventDefault();cursor=null;
  const live=left().filter(w=>!w.lock&&(!w.good||good().length>3));
  if(!live.length)return;
  const n=live.findIndex(w=>w.id===focus);
  if(e.key===' '||e.key==='Enter'){wake();cut(live[n]||live[0]);return}
  focus=live[n<0?0:(n+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)+live.length)%live.length].id;
  board.setAttribute('aria-label','Shear '+words[focus].text);draw()
};
board.onblur=()=>{focus=-1;draw()};
let selectingGood=true;
function choose(keep){
  if(complete||settle)return;
  selectingGood=keep;
  held=keep?kept().map(w=>w.id):[];
  const options=words.filter(w=>w.good===keep);
  const panel=$('choices');panel.replaceChildren();
  $('picker').classList.toggle('release',!keep);
  $('pickText').textContent=keep?'Keep':'Let Go';
  function updateChoices(){
    $('number').textContent=keep?held.length+' / 3':'';
    $('apply').textContent=keep?'Done':held.length?'Let go':'Done';
    [...panel.children].forEach((el,i)=>{
      const chosen=held.includes(options[i].id);
      el.setAttribute('aria-pressed',String(chosen));
      el.disabled=keep?!chosen&&held.length>=3:options[i].cut
    })
  }
  options.forEach(w=>{
    const b=document.createElement('button');b.type='button';b.textContent=w.text;
    if(!keep&&w.cut)b.className='sent';
    b.onclick=()=>{
      if(held.includes(w.id))held=held.filter(id=>id!==w.id);
      else if(!keep||held.length<3)held.push(w.id);
      updateChoices()
    };
    panel.append(b)
  });
  updateChoices();$('picker').returnValue='cancel';$('picker').showModal()
}
$('apply').onclick=wake;
$('picker').onclose=()=>{
  if($('picker').returnValue!=='apply')return;
  if(!selectingGood){
    const batch={changed:false};
    held.forEach(i=>cut(words[i],batch));return
  }
  if(words.every(w=>w.lock===held.includes(w.id)))return;
  snapshot();
  for(const w of words){
    w.lock=held.includes(w.id);
    if(w.lock)w.cut=false
  }
  pieces=pieces.filter(g=>!held.includes(g.id));sync();
  if(held.length)prompt(held.map(i=>words[i].text).join(' · '))
};
$('select').onclick=()=>choose(true);
$('release').onclick=()=>choose(false);
$('undo').onclick=undo;
$('reset').onclick=reset;
for(const el of document.querySelectorAll('dialog'))el.onclick=e=>{if(e.target===el)el.close('cancel')};
$('close').onclick=()=>$('proof').close();
$('save').onclick=()=>{
  const out=document.createElement('canvas');out.width=2400;out.height=1600;
  const c=out.getContext('2d');c.scale(2,2);c.fillStyle=paper;c.fillRect(0,0,1200,800);
  type(c,'Happy New Year',44,38,27,ink,font,'left');
  type(c,'Year of the Red Sheep',1156,38,24,ink,font,'right');
  c.fillStyle=ink;c.fillRect(44,63,1112,1.4);
  year(c,383,83,434,165,0);
  c.save();c.translate(349,267);c.scale(.785,.785);sheep(c);cover(c,1);c.restore();
  const present=url=>{
    if(!complete||$('proof').open){URL.revokeObjectURL(url);return}
    if($('art').src.startsWith('blob:'))URL.revokeObjectURL($('art').src);
    $('art').src=url;$('download').href=url;$('proof').showModal()
  };
  out.toBlob(blob=>present(blob?URL.createObjectURL(blob):out.toDataURL('image/png')),'image/png')
};
controls();reset();
document.fonts.ready.then(()=>{
  if(!edits.length)words.forEach(compose);
  mast();draw()
});
if(!calm.matches)setInterval(()=>{if(!document.hidden&&!$('picker').open&&!$('proof').open){blinkAt=performance.now();draw()}},4600);
})();
