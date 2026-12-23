'use strict';
(() => {
const $ = id => document.getElementById(id);
const canvas = $('sheep'), ctx = canvas.getContext('2d');
const title = $('title'), reset = $('reset');
const score = $('score');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const font = getComputedStyle(document.body).fontFamily;
const tau = Math.PI * 2;
const clamp = u => Math.min(1, Math.max(0, u));
const smooth = u => clamp(u) ** 2 * (3 - 2 * clamp(u));
const mix = (a, b, u) => a + (b - a) * u;
const random = (a,b) => mix(a, b, Math.random());
const white = '#fff';
// Every curl in a layer spells the same concern.
const worries=['stress','doubt','regret','guilt','fear'];
const passes=worries.length;
let textSize = 33.28, ground = 730;
let count = 0, phase = 'ready', pointer, peel, frameId = 0;
let startFinal = 0, lastStroke = -5000, blinkAt = -5000;
let knots = [], falling = [];
// Generate a clipper stroke and a bleat locally. No samples, permissions or network.
const samplingRate = 32000;
function resonator(hz, width) {
  const r = Math.exp(-Math.PI * width / samplingRate);
  const a = 2 * r * Math.cos(tau * hz / samplingRate);
  let prev = 0, prev2 = 0;
  return input => {
    const output = (1 - r) * input + a * prev - r * r * prev2;
    prev2 = prev;
    prev = output;
    return output;
  };
}
function makeSound(voice) {
  const length = voice ? .84 : .49;
  const data = new Float32Array(Math.round(samplingRate * length));
  const mouth = resonator(840, 260), nose = resonator(1440, 285);
  const throat = resonator(575, 300), air = resonator(2950, 640);
  const blade = resonator(1860, 1070), hiss = resonator(4970, 2750);
  let cycle = 0, peak = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / samplingRate, noise = Math.random() * 2 - 1;
    let v;
    if (voice) {
      const wobble = Math.sin(tau * (10.13*t + .18*Math.sin(10*t)) + .35*Math.cos(15*t));
      const vibrato = smooth((t-.06)*7) * (wobble*21 + Math.sin(128*t)*9);
      const pitch = 212+102*smooth(t/.08)-45*smooth((t-.15)/.35)+18*smooth((t-.41)/.14)-109*smooth((t-.57)/.23);
      cycle += (pitch+vibrato+noise*50)/samplingRate;
      const q = cycle % 1;
      const source = (q<.094 ? 1 : -.1) + noise*.062;
      const open=smooth((t-.054)/.034);
      const vowel=.25*throat(source)+open*(.62*mouth(source)+1.48*nose(source)+1.4*air(source));
      v=Math.tanh(vowel*1.3)*(.68+.32*wobble)*smooth(t/.06)*(1-smooth((t-.615)/.215));
    } else {
      const bite = Math.sin(Math.PI * t / length) ** .8;
      cycle += (128 + 44 * smooth(t / .055) - 25 * bite - 42 * smooth((t - .36) / .13)) / samplingRate;
      const motor = Math.sin(tau * cycle) + .48 * Math.sin(2 * tau * cycle + .3)
                    + .29 * Math.sin(4 * tau * cycle);
      const teeth = Math.pow(.5 + .5 * Math.cos(cycle * tau * 2), 4);
      const fiber = (blade(noise) + .65 * hiss(noise)) * (.24 + .76 * bite) * (.55 + teeth);
      v = (.125 * motor + .18 * (teeth - .27) + .69 * fiber)
          * smooth(t / .033) * (1 - smooth((t - .3) / .19));
    }
    data[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  return data.map(x => x * (voice ? .48 : .42) / peak);
}

let audio, master, clips, enabled = true, nextBleat = 0, lastBuzz = -1;
function wakeSound() {
  if (!enabled) return;
  try {
    if (!audio) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audio = new Audio();
      master = audio.createGain();
      master.connect(audio.destination);
      clips = [false, true].map(voice => {
        const wave = makeSound(voice);
        const buffer = audio.createBuffer(1, wave.length, samplingRate);
        buffer.getChannelData(0).set(wave);
        return buffer;
      });
    }
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch (_) { enabled = false; }
}
function playClip(index, rate, delay = 0) {
  if (!audio || !enabled || !clips) return;
  const source = audio.createBufferSource();
  source.buffer = clips[index];
  const time=audio.currentTime+delay;
  source.playbackRate.setValueAtTime(rate,time);
  if (index===0) {
    // The motor slows under pressure and runs free as the strand slips.
    source.playbackRate.linearRampToValueAtTime(rate*.81,time+.095);
    source.playbackRate.exponentialRampToValueAtTime(rate*1.15,time+.24);
    source.playbackRate.linearRampToValueAtTime(rate*.97,time+.39);
  }
  source.connect(master);
  source.start(time);
}
function shaveSound(force) {
  if (!audio || !enabled) return;
  if (audio.currentTime - lastBuzz > .115) {
    playClip(0, .86 + .38 * force);
    lastBuzz = audio.currentTime;
  }
}
function baa(last = false) {
  if (!audio || !enabled || audio.currentTime < nextBleat) return;
  playClip(1, last ? .92 : random(.99, 1.12), .33);
  nextBleat = audio.currentTime + 1.22;
}
// Static, seeded, full-bleed print. The hill passes just behind the feet.
function seeded(n) {
  return () => {
    n = (Math.imul(n,1664525)+1013904223)>>>0;
    return n/4294967296;
  };
}
function grain(c,rng,strength) {
  const w=c.canvas.width,h=c.canvas.height;
  const image=c.getImageData(0,0,w,h), pixels=image.data;
  // Two scales of paper tooth plus small variations along the warp and weft.
  const cols=Array.from({length:w},()=>rng()-.5);
  const bits=new Float32Array(Math.ceil(w/3));
  let row,shade;
  for(let y=0,k=0;y<h;y++) {
    row=rng()-.5;
    if(y%3===0) for(let x=0;x<bits.length;x++) bits[x]=rng()-.5;
    for(let x=0;x<w;x++,k+=4) {
      shade=strength*(rng()+rng()-.99+bits[Math.floor(x/3)]*.72+.24*(cols[x]+row));
      pixels[k]+=shade; pixels[k+1]+=shade; pixels[k+2]+=shade;
    }
  }
  c.putImageData(image,0,0);
}
let printKey='';
function meadow(box,card,scale) {
  const bg=$('meadow'), w=document.documentElement.clientWidth;
  const h=Math.max(innerHeight,card.height);
  const baseline=box.top+scrollY+651*unit;
  const key=[w,h,unit,baseline,scale].join();
  if(key===printKey) return;
  printKey=key;
  const rng=seeded(2027);
  const res=Math.min(scale,Math.sqrt(3850000/(w*h)));
  bg.width=Math.round(w*res); bg.height=Math.round(h*res);
  bg.style.height=h+'px';
  const c=bg.getContext('2d');
  c.scale(bg.width/w,bg.height/h);
  const sky=c.createLinearGradient(0,0,0,baseline);
  sky.addColorStop(0,'#091638'); sky.addColorStop(.47,'#102761'); sky.addColorStop(1,'#244785');
  c.fillStyle=sky;
  c.fillRect(0,0,w,h);
  const u=Math.min(w,h);
  const moonlight=c.createRadialGradient(.62*w,.67*baseline,0,.62*w,.67*baseline,u*.83);
  moonlight.addColorStop(0,'#416bb13d');moonlight.addColorStop(1,'#33529a00');
  c.fillStyle=moonlight;
  c.fillRect(0,0,w,baseline);
  const hills=[
    ['#213e78','#102351', x=>baseline-u*(.196+.058*Math.cos(5*x+.06)+.014*Math.sin(9*x))],
    ['#102a58','#0a2441', x=>baseline-u*(.102+.062*Math.sin(4.1*x-2.2))],
    ['#204e5b','#0a1b32', x=>baseline-u*(.034+.030*Math.sin(4.35*x-.72))]
  ];
  const view=Math.min(1.7,w/h);
  hills.forEach(([top,bottom,edge],i)=>{
    const hue=c.createLinearGradient(0,edge(.55),0,h);
    hue.addColorStop(0,top); hue.addColorStop(1,bottom);
    c.fillStyle=hue;
    c.beginPath();c.moveTo(0,h);
    for(let x=0;x<w+2;x+=1.2) c.lineTo(x,edge(x/w)+(rng()-.5)*1.3);
    c.lineTo(w,h);c.fill();
    // Clusters of bent grass, sparser in distant fields.
    const grassCount=w*(i===2?h-baseline:48)/Math.max(30,43*unit);
    for(let j=0;j<grassCount;j++) {
      const x=rng()*w, t=rng()**1.37;
      const y=mix(edge(x/w),i===2?h+4:baseline,t);
      const len=(1.8+rng()**2*10)*(i===2?.88+t*.42:.30)*Math.min(1.25,.53+unit*.67);
      const lean=.33*Math.cos(y*.09+5*x/w)+.34*Math.sin(x*.016)+.22;
      const light=rng()>.42;
      c.strokeStyle=light ? '#93c1b6' : '#060f23';
      c.globalAlpha=(i===2?.12:.052)*(.5+rng())*(light?1:1.7);
      c.lineWidth=.44+rng()*.78;
      c.beginPath();
      for(let blade=0;blade<3;blade++) {
        const l=len*(.55+rng()*.55), dx=l*(lean+(blade-1)*.49);
        c.moveTo(x+blade*.65,y);
        c.quadraticCurveTo(x+dx*.22+blade*.65,y-l*.68,x+dx+blade*.65,y-l);
      }
      c.stroke();
    }
    c.globalAlpha=1;
  });
  // A few longer grass tips show through the tooth of the paper.
  c.lineCap='round';
  for(let j=0;j<Math.ceil(w/7);j++) {
    const x=rng()*w, y=hills[2][2](x/w)+rng()**1.5*(h-baseline+28);
    const reach=(5+11*rng())*Math.min(1.38,unit+.34);
    c.lineWidth=.66+.63*rng();
    c.strokeStyle=j%4?'#a3cbc842':'#0614317a';
    for(let blade=0;blade<3;blade++) {
      const dx=reach*(.35*blade-.19+.18*Math.cos(.035*x)+rng()*.3);
      const l=reach*(.52+rng()*.52);
      c.beginPath();
      c.moveTo(x+blade*.84,y);
      c.quadraticCurveTo(x+dx*.2+blade*.84,y-l*.61,x+dx+blade,y-l);
      c.stroke();
    }
  }
  // Fine irregular fibres are printed over both sky and land.
  for(let j=0;j<w*h/25;j++){
    const x=rng()*w,y=rng()*h,angle=tau*rng()+.42*Math.sin(x/w*view);
    const l=1.2+6*rng()**2;
    c.beginPath(); c.moveTo(x,y);
    c.strokeStyle=j%3?'#d8d9fb12':'#00081938'; c.lineWidth=.35+rng()*.7;
    c.lineTo(x+l*Math.cos(angle),y+l*Math.sin(angle)); c.stroke();
  }
  grain(c,rng,12);
}
// This surface covers the sky, independent of the sheep's square drawing area.
// The radius check includes each star's soft halo at maximum brightness.
const sky=$('stars'), night=sky.getContext('2d');
let lights=[], skyFrame=0, skyStart=0, previousSkyFrame=0;
let skyWidth=0, skyHeight=0;
function stopLights() {
  cancelAnimationFrame(skyFrame);
  skyFrame=skyStart=previousSkyFrame=0;
  sky.hidden=true;
  lights=[];
}
function setLights(box,scale) {
  const rng=seeded(17291);
  const w=skyWidth=document.documentElement.clientWidth;
  const h=skyHeight=Math.ceil(box.top+scrollY+unit*556);
  const resolution=Math.min(2,scale,Math.sqrt(2400000/(w*h)));
  sky.width=Math.round(w*resolution);
  sky.height=Math.round(h*resolution);
  sky.style.height=h+'px';
  night.setTransform(sky.width/w,0,0,sky.height/h,0,0);
  const masks=[title,score].map(el=>el.getBoundingClientRect());
  const center=box.left+unit*403, top=box.top+scrollY+unit*358;
  const density=Math.min(310,Math.round(65+(w*h)/4800));
  const scaleStar=Math.min(1.38,Math.max(.90,Math.sqrt(unit*1.65)));
  lights=[];
  for(let n=0;n<density*6 && lights.length<density;n++) {
    const x=w*rng(),y=h*rng();
    const cross=lights.length<Math.round(density*.088);
    const size=scaleStar*(cross?3.8+5.8*rng()**1.4:.38+1.03*rng()**2);
    const edge=cross?size*1.9+4:6+size*3;
    if (x<edge||x>w-edge||y<edge+6||y>h-edge) continue;
    if(masks.some(m=>x>m.left-edge-11 && x<m.right+edge+11 &&
      y>m.top+scrollY-edge-7 && y<m.bottom+scrollY+edge+7)) continue;
    const dx=(x-center)/unit,dy=(y-top)/unit;
    if(Math.hypot(dx/266,dy/211)<1.04 ||
       Math.hypot((dx+195)/154,(dy+162)/112)<1.05) continue;
    const range=cross?Math.min(w*.20,108):7;
    if(lights.some(s=>Math.hypot(s.x-x,s.y-y)<range)) continue;
    lights.push({x,y,size,cross,angle:(rng()-.5)*.9,ratio:.49+rng()*.34,
      wait:.10+rng()*1.50+(y/h)*.22,
      phase:rng()*tau, speed:.56+rng()*1.45,
      glow:cross?.68+rng()*.24:.22+rng()*.48});
  }
  sky.hidden=false;
}
function paintLight(s,strength) {
  const {x,y,size,cross}=s;
  if(strength<.015) return;
  night.save();
  night.translate(x,y);
  night.globalAlpha=strength;
  if(cross) {
    night.rotate(s.angle);
    const r=size*(.45+.64*strength);
    const halo=night.createRadialGradient(0,0,0,0,0,r*1.86);
    halo.addColorStop(0,'rgba(248,250,255,.45)');
    halo.addColorStop(.26,'rgba(194,218,255,.12)');
    halo.addColorStop(1,'rgba(182,208,255,0)');
    night.fillStyle=halo;
    night.fillRect(-2*r,-2*r,4*r,4*r);
    night.fillStyle='#fffbee';
    night.beginPath();
    night.moveTo(0,-r);
    night.quadraticCurveTo(.09*r,-.085*r,r*s.ratio,0);
    night.quadraticCurveTo(.09*r,.075*r,0,r);
    night.quadraticCurveTo(-.08*r,.085*r,-r*s.ratio,0);
    night.quadraticCurveTo(-.09*r,-.075*r,0,-r);
    night.fill();
  }
  night.beginPath();
  night.fillStyle='#fffdf4';
  night.arc(0,0,cross?1.12:size,0,tau);
  night.fill();
  night.restore();
}
function shimmer(now) {
  skyFrame=0;
  if(phase!=='done'||document.hidden) return;
  if (!motion.matches) skyFrame=requestAnimationFrame(shimmer);
  if(now-previousSkyFrame<45 && previousSkyFrame && !motion.matches) return;
  previousSkyFrame=now;
  const t=Math.max(0,(now-skyStart)/1000);
  night.clearRect(0,0,skyWidth,skyHeight);
  for(const s of lights) {
    const age=t-s.wait;
    const flicker=.5+.5*Math.cos(s.speed*age+s.phase+.63*Math.sin(age*1.72+s.phase));
    const bloom=Math.exp(-(((age-.78)/.47)**2));
    const ambient=s.cross?.34+.49*flicker**3:.44+.54*flicker;
    const strength=motion.matches?.79:smooth(age/.68)*Math.min(1,ambient+.62*bloom);
    paintLight(s,s.glow*strength);
  }
}
function syncLights() {
  cancelAnimationFrame(skyFrame);
  skyFrame=previousSkyFrame=0;
  if(phase!=='done'||document.hidden) return;
  if(!skyStart) skyStart=performance.now();
  setLights(canvas.getBoundingClientRect(),window.devicePixelRatio||1);
  shimmer(performance.now());
}
document.addEventListener('visibilitychange',syncLights);

// The undercoat stays on the sheep. Make the fibre tile once, at print
// resolution, so it can follow the body through the rebound and both jumps.
function makeFelt(ink=false) {
  const tile=document.createElement('canvas');
  tile.width=tile.height=512;
  const c=tile.getContext('2d'), rng=seeded(71);
  c.fillStyle=ink?'#11101c':'#fa2a18'; c.fillRect(0,0,512,512);
  c.lineCap='round';
  for(let i=0;i<(ink?0:6700);i++){
    const x=rng()*512,y=rng()*512,r=(i<840?6:1.8)*(1+1.55*rng());
    const a=6*rng(), end=a+(.43+rng()*3.68);
    c.strokeStyle= i%2?'#8c0700':'#ffe4b9';
    c.globalAlpha=rng()*(i<840?.11:.20);
    c.lineWidth=i<840?2+rng()*4:.55+rng()*1.8;
    for(const dx of [0,x<24?512:-512]) for(const dy of [0,y<24?512:-512]){
      if((dx && x>24 && x<488)||(dy && y>24 && y<488)) continue;
      c.beginPath(); c.arc(x+dx,y+dy,r,a,end); c.stroke();
    }
  }
  c.globalAlpha=1;
  grain(c,rng,ink?12:22);
  const felt=ctx.createPattern(tile,'repeat');
  felt.setTransform(new DOMMatrix().scale(.61));
  return felt;
}
const felt=makeFelt(), ink=makeFelt(true);
const outline = [
  120,158,
  120,90, 186,49, 245,88,
  276,41, 346,42, 385,92,
  429,61, 496,78, 516,133,
  580,120, 628,176, 603,232,
  653,260, 647,345, 601,368,
  628,432, 574,491, 513,480,
  486,542, 418,547, 375,512,
  332,553, 258,544, 236,509,
  173,540, 106,494, 114,442,
  55,439, 24,363, 66,317,
  17,261, 57,173, 120,158
];
// A small three-quarter tilt, floppy ears and a curly forelock. The face
// stays in front of the moving type as the fleece springs back into shape.
const face=new Path2D('M66 133 C65 85 94 72 130 72 C174 72 198 96 196 139 C195 182 176 219 131 220 C92 221 67 183 66 133Z');
const ear=new Path2D('M0 -2 C-6 -23 -54 -20 -77 5 C-96 25 -82 41 -59 39 C-30 37 -1 18 0 -2Z');
const bangs=new Path2D('M62 94 C58 76 71 60 87 60 C91 38 119 31 134 46 C154 27 186 40 187 62 C215 64 222 102 199 114 C188 121 176 118 166 110 C153 125 129 126 116 112 C95 127 64 118 62 94Z');
// Follow the comb, not the centre of the fingertip. The eyes lead the head.
// The direction softens near the nose, so crossing the face never flips it.
function forward() {
  return {x:0,y:0,headX:0,headY:0,goalX:0,goalY:0,last:0,until:0};
}
const bladeOffset=41;
let gaze=forward();
function lookAtBlade(p,touch,active) {
  if(motion.matches || (count>=passes && !(active && phase==='finishing'))) return;
  const dx=p.x-(136+count*2.5);
  const dy=p.y-(148+count*2.8)-(touch ? bladeOffset/unit : 0);
  const distance=Math.hypot(dx,dy,92);
  gaze.goalX=dx/distance;
  gaze.goalY=dy/distance;
  gaze.until=active ? Infinity : performance.now()+780;
  draw();
}
function letGo() {
  if(gaze.until) {
    gaze.until=Math.min(gaze.until,performance.now()+425);
    draw();
  }
}
function followBlade(now) {
  if(motion.matches || startFinal) {
    gaze=forward();
    return;
  }
  const g=gaze;
  if(!g.until) return;
  const dt=Math.min(42,Math.max(1,now-g.last));
  g.last=now;
  const focused=now<g.until;
  if(!focused) g.goalX=g.goalY=0;
  const fast=1-Math.exp(-dt/(focused?68:118));
  const slow=1-Math.exp(-dt/145);
  g.x=mix(g.x,g.goalX,fast);
  g.y=mix(g.y,g.goalY,fast);
  g.headX=mix(g.headX,g.x,slow);
  g.headY=mix(g.headY,g.y,slow);
  const moving=Math.hypot(g.x-g.goalX,g.y-g.goalY,g.headX-g.x,g.headY-g.y)>.004;
  if(moving || (focused && Number.isFinite(g.until))) draw();
  else if(!focused) gaze=forward();
}
function eye(x,shut,angle) {
  // Invert the tilt of the face so both pupils point at the same blade.
  const dx=gaze.x*Math.cos(angle)+gaze.y*Math.sin(angle);
  const dy=gaze.y*Math.cos(angle)-gaze.x*Math.sin(angle);
  const px=x+1.25*dx+(x<130?1:-1), py=149+1.15*dy;
  const pupilX=px+4.4*dx, pupilY=py+4.4*dy;
  const lid=shape(px,py,11.4,Math.max(1.1,11.4*(1-shut)));
  stamp(lid,white);
  if(shut>.82) return;
  ctx.save();
  ctx.clip(lid);
  stamp(shape(pupilX,pupilY+.45,4.5,4.5),'#0e0e19');
  ctx.restore();
}

function portrait(now,field,jump,follow,tilt,shut) {
  const neck=shift(136,151,passes,field);
  // The two jumps settle into a small, lasting smile on the finished card.
  const happy=phase==='done' ? .9 : startFinal>0 ?
    (motion.matches ? .9 : smooth((now-startFinal+260)/140)) : 0;
  ctx.save();
  const angle=-.124+tilt+.085*jump.flutter+.058*happy+.055*gaze.headY+.026*gaze.headX;
  ctx.translate(mix(136,neck.x,.36)+7+follow*2.5+4*gaze.headX,
                mix(151,neck.y,.34)+follow*2.8+3.4*gaze.headY);
  ctx.rotate(angle);
  ctx.translate(-136,-151);
  for(const side of [-1,1]) {
    ctx.save();
    ctx.translate(131+side*47,115);
    ctx.scale(-side*.925,.96);
    ctx.rotate(.04+.285*jump.flutter+side*tilt*1.57-.18*happy);
    stamp(ear,ink,2);
    ctx.restore();
  }
  stamp(face,ink);
  stamp(bangs,felt,4);
  for(const x of [102,155]) {
    if(happy>.38) {
      ctx.beginPath();
      ctx.lineWidth=5.5;
      ctx.lineCap='round';
      ctx.strokeStyle=white;
      ctx.moveTo(x-10,150);
      ctx.quadraticCurveTo(x,150-16*happy,x+10,150);
      ctx.stroke();
    } else {
      eye(x,shut,angle);
    }
  }
  ctx.restore();
}
// Each leg is one tapered stroke with a soft, nearly flat end. The far
// legs sit slightly higher and closer together in perspective.
const feet=[
  {x:210,end:584,lean:-16,front:true},
  {x:445,end:581,lean:-24,front:false},
  {x:265,end:605,lean:-11,front:true},
  {x:501,end:601,lean:-21,front:false}
];
function drawFeet(elapsed,jump) {
  const {air,fold,tilt,up,travel}=jump;
  for (const [i,leg] of feet.entries()) {
    const pulse=i===(count+1)%4 && !motion.matches ?
      Math.sin(Math.PI*clamp((elapsed-.05)/.36)) : 0;
    const far=i<2, s=leg.front?-1:1;
    const x=leg.x+travel;
    const tip=x+leg.lean+s*(air*(far?7:24)+pulse*8)+tilt*65;
    const y=leg.end-up-air*(far?10:18)-pulse*12;
    const knee=x+leg.lean*.38+s*air*18+(leg.front?16:-23)*fold;
    const hip=394-up+fold*25+(leg.x-358)*tilt;
    const w=far?19:21;
    const shank=new Path2D();
    shank.moveTo(x-24,hip);
    shank.bezierCurveTo(x-25,hip+53,knee-19,y-83,tip-w,y-17);
    shank.bezierCurveTo(tip-w-3,y-3,tip-w+2,y,tip-6,y);
    shank.lineTo(tip+6,y);
    shank.quadraticCurveTo(tip+w-3,y,tip+w-2,y-11);
    shank.bezierCurveTo(knee+18,y-84,x+29,hip+53,x+25,hip);
    shank.closePath();
    stamp(shank,far?'#090916':ink);
  }
}
const still={air:0,fold:0,up:0,tilt:0,travel:0,flutter:0};
const hopTime=1380;
// Planted anticipation, a ballistic arc, then a quieter second bound.
// Hooves follow a separate arc to fold under the body in the air.
function hops(ms) {
  if(ms<0 || ms>=hopTime || motion.matches) return still;
  const t=ms/1000;
  const bell=(lo,peak,hi)=>smooth((t-lo)/(peak-lo))*(1-smooth((t-peak)/(hi-peak)));
  const arch=(lo,hi)=>{const f=clamp((t-lo)/(hi-lo));return 4*f*(1-f);};
  const one=arch(.18,.65), two=arch(.814,1.198);
  const spring=bell(0,.105,.2)+1.21*bell(.62,.723,.834)+.73*bell(1.172,1.25,1.38);
  const stretch=bell(.12,.225,.34)+.8*bell(.742,.85,.97);
  const flick=bell(.14,.28,.43)-bell(.45,.64,.76)
             +.82*bell(.77,.9,1.06)-.7*bell(1.06,1.195,1.31);
  return {air:one+.77*two,fold:spring-.35*stretch,up:one*78+two*50,
          travel:-11*one+6*two,tilt:.062*flick,flutter:flick};
}
function stamp(path, color, depth = 0) {
  ctx.save();
  if (depth) {
    const {a,b} = ctx.getTransform(), shadow = Math.hypot(a,b) * depth;
    ctx.shadowColor = 'rgba(64,0,0,.52)';
    ctx.shadowOffsetY = shadow;
    ctx.shadowBlur = shadow * 1.3;
  }
  ctx.fillStyle = color;
  ctx.fill(path);
  ctx.restore();
}
function shape(x,y,rx,ry) {
  const p = new Path2D();
  p.ellipse(x,y,rx,ry,0,0,tau);
  return p;
}
// Use one displacement field for the scallops and the type. The wool bunches
// ahead of the finger, then oscillates around its resting position on release.
function pressure(now) {
  if (motion.matches) return null;
  if (pointer && !pointer.used) {
    const length = Math.hypot(pointer.dx, pointer.dy);
    const tap = smooth((now-pointer.startTime)/110);
    return { origin:pointer.p, x:length ? pointer.dx/length : 0,
             y:length ? pointer.dy/length : 1, load:6*tap+length*.74, age:0 };
  }
  if (!peel) return null;
  const age = (now-peel.time)/1000;
  if (age>.72) return null;
  const squeeze = smooth(age/.09);
  const dt = Math.max(0, age-.09);
  const kick = (Math.cos(dt*29) + .25*Math.sin(dt*29))*Math.exp(-dt*6.9);
  const load = mix(peel.initial, 77+peel.force*23,squeeze)*kick;
  return {...peel,load,age};
}
function shift(x,y,layer,field) {
  if (!field) return {x,y};
  const dx=x-field.origin.x, dy=y-field.origin.y;
  const along=dx*field.x+dy*field.y;
  const side=dy*field.x-dx*field.y;
  const weight=Math.exp(-((along-18)**2/60000 + side**2/39500));
  // Ease the load near the shoulder and the two hip joints.
  const anchor=1-.55*smooth((y-300)/150)-.30*(1-smooth((x-110)/110))*(1-smooth((y-150)/135));
  const power=field.load*(1-.065*layer)*anchor;
  const ripple=Math.sin(139*field.age+side*.036)*Math.min(2.2,Math.abs(power)*.044);
  const press=(power+ripple)*(.155+.81*weight);
  const spread=(side/245)*power*weight*.8;
  return {x:x+press*field.x-spread*field.y, y:y+press*field.y+spread*field.x};
}
// Let a shorn sheep keep a full, scalloped undercoat.
function contour(layer,field) {
  const scale=1-layer*(.18/passes);
  const p=new Path2D(), coords=[];
  for (let i=0;i<outline.length;i+=2) {
    const x=349+(outline[i]-349)*scale;
    const y=308+(outline[i+1]-308)*scale;
    const pt=shift(x,y,layer,field);
    coords.push(pt.x,pt.y);
  }
  p.moveTo(coords[0],coords[1]);
  for (let i=2;i<coords.length;i+=6) p.bezierCurveTo(...coords.slice(i,i+6));
  p.closePath();
  return p;
}
const resting=Array.from({length:passes+1},(_,i)=>contour(i,null));
function fleece(path,edge) {
  ctx.save();
  stamp(path,felt);
  if (edge) {
    ctx.clip(path);
    ctx.strokeStyle='rgba(136,14,2,.20)';
    ctx.lineWidth=7;
    ctx.stroke(path);
  }
  ctx.restore();
}
function sheep(now,field,jump) {
  const elapsed=(now-lastStroke)/1000;
  const lift=motion.matches ? 1 : smooth((elapsed-.065)/.285);
  const tilt=motion.matches ? 0 : .084*Math.sin(elapsed*24)*Math.exp(-elapsed*5);
  const shut=motion.matches ? 0 : Math.max(clamp(1-Math.abs(now-blinkAt-88)/88),clamp(jump.fold*1.08));
  ctx.save();
  ctx.globalAlpha=.36-.22*jump.air;
  const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
  shadow.addColorStop(0,'#03091d');shadow.addColorStop(1,'rgba(0,6,34,0)');
  ctx.translate(348,594);ctx.scale(259-51*jump.air,25-6*jump.air);
  ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);
  ctx.restore();
  drawFeet(elapsed,jump);
  // Both the flock of letters and the undercoat share this transform.
  ctx.translate(349+jump.travel,308-jump.up+30*jump.fold);
  ctx.rotate(jump.tilt);
  ctx.scale(1+.045*jump.fold,1-.072*jump.fold);
  ctx.translate(-349,-308);
  const first=peel ? count-1 : count;
  for(let i=first;i<=passes;i++) {
    ctx.save();
    if (peel && i===first) {
      ctx.translate(349+peel.x*lift*11,308+peel.y*lift*10);
      ctx.scale(1-lift*.062,1-lift*.068);
      ctx.translate(-349,-308);
      ctx.globalAlpha=1-lift*lift;
    }
    const path=field?contour(i,field):resting[i];
    if (i===passes) {
      // Gentle shading at the boundary of the short coat.
      stamp(path,felt,first<passes?5:0);
    } else fleece(path,i!==first);
    ctx.restore();
  }
  const follow=count-(peel?1-lift:0);
  return {follow,tilt,shut};
}
function setType(size) {
  ctx.font = '400 ' + size + 'px ' + font;
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle=white;
}
function letter(ch, x, y, angle) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.fillText(ch,0,0);
  ctx.restore();
}

// Each group is woven into the others. No reserved place for a label.
// The first two passes remove the densest curls on the outside.
const locks=[
  [ [311,103,38,181],[444,126,-46,-173],[521,165,12,94],[574,231,59,114],
    [594,326,-68,-119],[551,412,24,129],[460,473,-4,-71],
    [350,475,9,144],[244,475,-23,-107],[160,444,53,139],
    [103,377,64,-136],[105,278,-49,-120],[197,248,4,-113],
    [259,152,-71,165],[552,304,88,173],
    [380,145,104,222],[325,146,86,-253],[530,192,-40,192],
    [582,291,30,-231],[560,385,100,198],[423,490,-37,-213],
    [303,494,-170,249],[217,445,100,-225],[100,381,12,236],
    [149,249,-39,212],[125,310,23,-202],[478,207,61,199],
    [89,257,101,-214],[506,428,-4,205],[329,498,12,-229] ],
  [ [346,148,-18,-117],[461,169,16,100],[509,223,43,-115],
    [521,320,-41,159],[486,397,19,-112],[394,446,-4,-130],
    [289,439,18,-81],[197,392,48,151],[154,326,-76,132],
    [257,219,-56,119],[380,208,-8,78],[321,204,28,169],
    [334,118,-28,-219],[458,153,68,188],[532,257,31,-211],
    [500,372,-55,207],[391,424,61,197],[282,453,90,-234],
    [177,402,38,-174],[189,288,19,-191],[323,178,66,176] ],
  [ [420,242,20,139],[473,290,-67,-140],[425,370,-15,-38],
    [324,394,21,141],[244,344,-50,-137],[236,285,13,-127],
    [382,272,54,133],[283,167,17,-132],[152,268,-20,128],
    [441,313,-24,-146],[223,226,59,184],[484,254,34,184],
    [447,390,76,-189],[255,397,83,221],[368,158,-50,201] ],
  [ [343,254,9,-136],[395,323,-18,121],[329,364,-23,-126],
    [254,310,21,146],[195,329,-31,100],[334,310,28,144],
    [434,208,13,135],[278,388,2,-93],[288,190,63,166],[375,408,53,211],
    [275,264,-35,-101],[394,223,-17,117] ],
  [ [419,287,63,119],
    [373,365,4,63],[268,356,19,135],[306,225,29,-130],
    [309,320,70,122],
    [340,244,-2,42],[246,302,-58,129],[345,372,-6,-94],
    [415,311,65,-128],[333,299,-17,151] ]
];
function tieWool() {
  setType(textSize);
  const strands=locks.map((group,layer)=>{
    const letters=[];
    const word=worries[layer];
    for (const [x,y,degrees,bend] of group) {
      const direction=degrees*tau/360, arc=bend*tau/360;
      const widths=[...word].map(ch=>ctx.measureText(ch).width+textSize*.055);
      const length=widths.reduce((a,b)=>a+b,0);
      const fit=Math.min(1,35/textSize);
      const r=length*fit/arc;
      let cursor=-.5*length;
      for (let j=0;j<word.length;j++){
        const p=arc*(cursor+widths[j]/2)/length;
        const dx=r*Math.sin(p), dy=r*(1-Math.min(.21,arc*arc/24)-Math.cos(p));
        const sx=x+dx*Math.cos(direction)-dy*Math.sin(direction);
        const sy=y+dx*Math.sin(direction)+dy*Math.cos(direction);
        letters.push({ch:word[j],sx,sy,angle:direction+p+.145*Math.sin(3*j+x),
                      weight:.78+.22*Math.cos(x+layer+j*3.71)});
        cursor+=widths[j];
      }
    }
    return letters;
  });
  // Shift just the tight overlaps. Preserve word spacing on each curved lock.
  const all=strands.flat();
  for (let pass=0;pass<3;pass++) {
    for (let i=0;i<all.length;i++) for (let j=0;j<i;j++) {
      const a=all[i],b=all[j],dx=b.sx-a.sx,dy=b.sy-a.sy;
      if (Math.abs(dx)>17||Math.abs(dy)>17) continue;
      const dist=Math.hypot(dx,dy);
      if (dist>0&&dist<17) {
        const push=.36*(17-dist)/dist;
        a.sx-=dx*push; a.sy-=dy*push;
        b.sx+=dx*push; b.sy+=dy*push;
      }
    }
  }
  return strands;
}

// Extend the drawing surface to the bottom edge so the actual glyphs can fall
// out of view. Pointer coordinates and type remain in the same 640-unit space.
let unit=1, viewHeight=925, leftBound=0, rightBound=640;
function resize() {
  const card=$('card').getBoundingClientRect();
  const box=canvas.getBoundingClientRect();
  unit=box.width/750;
  const height=card.bottom-box.top;
  const scale=Math.min(3,window.devicePixelRatio||1);
  canvas.style.height=height+'px';
  canvas.width=Math.round(box.width*scale);
  canvas.height=Math.round(height*scale);
  viewHeight=height/unit;
  textSize=parseFloat(getComputedStyle(score).fontSize)/unit;
  ground=viewHeight-50-Math.max(16,textSize*.48);
  leftBound=Math.max(-55,(card.left-box.left)/unit-55)+textSize*.4;
  rightBound=Math.min(695,(card.right-box.left)/unit-55)-textSize*.4;
  for(const g of falling) if (g.rest) g.y=ground-g.pad;
  meadow(box,card,scale);
  knots=tieWool();
  core=arrangeWishes(kept,textSize);
  measureGoodbye();
  if(phase==='done') syncLights();
  draw();
}
// Keep just the gift, never an identifier. Replay in this browser opens
// the same card, even if the reader closes it between visits.
const wishes=['JOY','HOPE','PEACE','BLISS','CHEER','GRACE','HEALTH','WEALTH',
              'WISDOM','HAPPINESS','PROSPERITY'];
function pickGift() {
  const key='shear-your-year.2027.wish';
  try {
    const previous=localStorage.getItem(key);
    if (wishes.includes(previous)) return previous;
  } catch { /* Storage can be disabled in embedded previews. */ }
  const gift=wishes[Math.floor(Math.random()*wishes.length)];
  try { localStorage.setItem(key,gift); } catch { /* Keep it for this visit. */ }
  return gift;
}
const kept=['LOVE',pickGift(),'LUCK'];
let core=[];
// Each word has its own axis of symmetry. Short words keep the same pitch,
// longer ones have tighter tracking and the same type size whenever possible.
function arrangeWishes(words,size) {
  const letters=[];
  for(const [row,word] of words.entries()) {
    const spacing=Math.min(57,302/Math.max(1,word.length-1));
    for(const [col,ch] of [...word].entries()) {
      const a=letters.length*2.4, radius=28+Math.sqrt(letters.length)*25;
      letters.push({ch,row,col,angle:a,
        size:Math.min(size,spacing*1.04),
        x:344+radius*Math.cos(a),y:312+.83*radius*Math.sin(a),
        endX:348+(col-(word.length-1)/2)*spacing,endY:308+(row-1)*56});
    }
  }
  return letters;
}
function keepLetters(now,field) {
  for (const g of core) {
    const {row,col}=g;
    const p=shift(g.x,g.y,passes,field);
    const step=count<passes ? 0 : motion.matches ? 1 :
      clamp((now-lastStroke-335-row*184-col*33)/650);
    const turn=smooth(step);
    const arc=Math.sin(turn*Math.PI);
    const a=(g.angle-Math.round(g.angle/tau)*tau)*(1-turn);
    if(g.size!==textSize && turn) setType(mix(textSize,g.size,turn));
    letter(g.ch,mix(p.x,g.endX,turn)+arc*(row-1)*23,
           mix(p.y,g.endY,turn)-arc*(9+col*3),a);
    if(g.size!==textSize && turn) setType(textSize);
  }
}
// Repeat the word from the current layer in the invitation's place.
// Even five rapid swipes get five goodbyes; the shearing itself never waits.
let goodbye=null, spoken=0, clearSpace=null;
function measureGoodbye() {
  if(!goodbye) return;
  const box=canvas.getBoundingClientRect(), r=score.getBoundingClientRect();
  clearSpace={x:(r.left+r.width/2-box.left)/unit-55, y:(r.top+r.height/2-box.top)/unit-50,
    half:r.width/(2*unit)};
}
function showGoodbye(now) {
  const word=worries[spoken++];
  const name=document.createElement('i');
  name.textContent=word+'.';
  goodbye={name,at:now};
  score.classList.remove('quiet');
  score.classList.add('farewell');
  score.replaceChildren('Goodbye, ',name);
  measureGoodbye();
}
function dropWord() {
  // Release the letters from their exact printed positions on the postcard.
  const {name}=goodbye;
  if (!motion.matches && name.animate) {
    const card=$('card'), bounds=card.getBoundingClientRect();
    const range=document.createRange();
    const pieces=Array.from(name.textContent.slice(0,-1),(ch,j)=>{
      range.setStart(name.firstChild,j);
      range.setEnd(name.firstChild,j+1);
      const r=range.getBoundingClientRect();
      const piece=document.createElement('i');
      piece.className='loose';
      piece.setAttribute('aria-hidden','true');
      piece.textContent=ch;
      piece.style.left=(r.left-bounds.left)+'px';
      piece.style.top=(r.top-bounds.top+r.height/2)+'px';
      return piece;
    });
    for(const [j,piece] of pieces.entries()) {
      card.append(piece);
      const drift=random(-26,26),turn=random(-139,139);
      const fall=piece.animate([
        {transform:'translateY(-50%)',offset:0,easing:'ease-in'},
        {transform:'translate('+drift*.22+'px,1.1em) rotate('+turn*.16+'deg)',offset:.235,easing:'cubic-bezier(.45,.1,.72,.53)'},
        {transform:'translate('+drift+'px,55vh) rotate('+turn+'deg)',offset:1}
      ],{duration:random(593,667),delay:j*9,fill:'both'});
      fall.onfinish=()=>piece.remove();
    }
  }
  goodbye=clearSpace=null;
  score.classList.remove('farewell');
  score.replaceChildren();
}
function advanceGoodbye(now) {
  const queued=spoken<count;
  if(goodbye && now-goodbye.at>=(queued ? 890 : 1800)) dropWord();
  if(!goodbye && queued) showGoodbye(now);
}
function resetGoodbyes() {
  goodbye=clearSpace=null;
  spoken=0;
  score.classList.remove('farewell');
  for(const part of document.querySelectorAll('.loose')) part.remove();
}

function update() {
  const done=phase==='done', relief=phase==='relief';
  if(done || relief || !count) {
    const accent=document.createElement('i');
    if(done) {
      accent.textContent='lighter';
      title.replaceChildren('Here’s to a ',accent,' 2027.');
    } else if(relief) {
      accent.textContent='much better.';
      title.replaceChildren('Ah, ',accent);
    } else {
      accent.textContent='wasn’t it?';
      title.replaceChildren('Quite a year, ',accent);
    }
    if ((done || relief) && !motion.matches && title.animate)
      title.animate([{opacity:0},{opacity:1}],{duration:420,easing:'ease-out'});
  }
  reset.hidden=!done;
  score.classList.toggle('quiet',relief);
  if (done) {
    const ending=document.createElement('i');
    ending.textContent='make the cut.';
    score.replaceChildren('May only the good things ',ending);
  } else if(!count) score.textContent='Swipe away the worries of 2026.';
  else if(relief) score.replaceChildren();
  canvas.tabIndex=count<passes ? 0 : -1;
  canvas.setAttribute('role',count<passes ? 'button' : 'img');
  const left=passes-count;
  canvas.setAttribute('aria-label',done ? kept.join(', ')+'.' :
    left>0 ? 'Swipe or press to shear away the worries. '+left+' of '+passes+' layers left.' :
    'Letting the last letters go.');
  if(count>=passes && !(pointer && phase==='finishing')) hideClipper();
  if(done) syncLights();
}

function again() {
  count=0; phase='ready';
  resetGoodbyes();
  stopLights();
  hideClipper();
  falling=[]; pointer=peel=null; lastStroke=-5000; nextBleat=0;
  startFinal=0;
  blinkAt=-5000;
  gaze=forward();
  update(); draw();
}
function release(at,dir,force) {
  if (count>=passes) return;
  const now=performance.now();
  const field=pressure(now);
  // A wave passes through the fleece. The part closest to the swipe snags
  // first. Once a glyph slips loose there is no preset path or landing slot.
  if (!motion.matches) for(const g of knots[count]) {
    const start=shift(g.sx,g.sy,count,field);
    const tight=shift(g.sx,g.sy,count,{...dir,origin:at,age:.085,load:77+force*23});
    const dx=g.sx-at.x, dy=g.sy-at.y;
    const distance=Math.hypot(dx,dy);
    const side=dx*dir.y-dy*dir.x;
    const along=dx*dir.x+dy*dir.y;
    const wave=clamp((distance+.32*along+Math.abs(side)*.16)/565);
    const speed=1-.33*wave;
    const drag=random(26,59)*(1+.36*force)*speed;
    falling.push({...g,x:start.x,y:start.y,startX:start.x,startY:start.y,
      catchX:tight.x,catchY:tight.y,
      tx:tight.x+dir.x*drag, ty:tight.y+dir.y*drag,
      spin:random(-4.7,4.7)+dir.x*.9, age:0, born:now,
      lag:.152+wave*.39+random(.005,.082)-.038*force,
      vx:dir.x*(90+force*125)*speed+random(-82,82),
      vy:dir.y*107-random(40,157), pull:random(1530,1940)*(.8+.26*g.weight),
      pad:random(0,textSize*.39),rest:false,free:false,hit:0,
      hang:random(.28,.69), slip:random(-40,43)});
  }
  count++;
  lastStroke=now;
  peel=motion.matches ? null : {...dir,time:now,origin:at,force,initial:field?.load||0};
  if (!pointer?.buzz || (audio && audio.currentTime-lastBuzz>.35)) shaveSound(force);
  if ([1,3].includes(count) || (count===passes && motion.matches)) baa(count===passes);
  if (count===passes) {
    phase='finishing';
    startFinal=0;
  } else phase='shearing';
  update(); draw();
}

function fall(g,dt) {
  g.age+=dt;
  if (g.age<g.lag) {
    const u=g.age/g.lag;
    const grip=smooth(u/.39);
    const slip=smooth((u-.48)/.52)-.16*Math.sin(Math.PI*clamp((u-.25)/.4));
    g.x=mix(g.startX,g.catchX,grip)+(g.tx-g.catchX)*slip;
    g.y=mix(g.startY,g.catchY,grip)+(g.ty-g.catchY)*slip;
    return;
  }
  if (g.hit && g.age-g.hit>g.hang && !g.free) {
    g.free=true; g.rest=false; g.vx+=g.slip; g.spin+=g.slip*.032;
  }
  if (g.rest) return;
  g.vy+=g.pull*dt;
  g.vx*=Math.exp(-.6*dt);
  g.x+=g.vx*dt; g.y+=g.vy*dt;
  g.angle+=g.spin*dt;
  if (g.x<leftBound || g.x>rightBound) {
    g.vx*=-.38;
    g.x=Math.min(rightBound,Math.max(leftBound,g.x));
  }
  if (g.free || g.y<ground-textSize*2.6 || g.vy<=0) return;
  if (!g.hit) {
    let pad = g.pad;
    for (const other of falling) {
      if (!other.free && other.hit && Math.abs(other.x-g.x)<textSize*.56) {
        pad=Math.max(pad,Math.min(textSize*2.25, other.pad+textSize*.56));
      }
    }
    if (g.y<ground-pad) return;
    g.pad=pad;
    g.hit=g.age;
  } else if (g.y<ground-g.pad) return;
  g.y=ground-g.pad;
  g.vx*=.57; g.spin*=.6;
  if(g.vy>160) g.vy*=-.21;
  else {g.vy=0; g.rest=true;}
}
function draw() {
  if (!frameId) frameId=requestAnimationFrame(paint);
}
function paint(now) {
  frameId=0;

  if (peel && (motion.matches || now-peel.time>=720)) peel=null;
  if (motion.matches) falling=[];
  advanceGoodbye(now);
  if (phase==='finishing' && !goodbye && spoken===passes) {
    phase='relief';
    // Wait for the last of the falling type to clear before the jumps.
    update();
  }
  if (phase==='relief' && !startFinal && (motion.matches ||
      (!falling.length && now-lastStroke>=1550))) {
    startFinal=now+(motion.matches?0:260);
    if(!motion.matches) baa(true);
  }
  if (startFinal && phase==='relief' && now-startFinal>=(motion.matches?1200:hopTime)) {
    phase='done';
    update();
  }
  ctx.setTransform(canvas.width/750,0,0,canvas.height/viewHeight,0,0);
  ctx.clearRect(0,0,750,viewHeight);
  ctx.translate(55,50);
  const field=pressure(now);
  ctx.save();
  const jump=startFinal ? hops(now-startFinal) : still;
  const {follow,tilt,shut}=sheep(now,field,jump);
  setType(textSize);
  keepLetters(now,field);
  for (let i=passes-1;i>=count;i--) {
    for (const g of knots[i]) {
      const point=shift(g.sx,g.sy,i,field);
      letter(g.ch,point.x,point.y,g.angle);
    }
  }
  followBlade(now);
  portrait(now,field,jump,follow,tilt,shut);
  ctx.restore();
  for (const g of falling) {
    // Substeps keep a slow frame from delaying the shower or skipping a bounce.
    const age=Math.max(0,(now-g.born)/1000);
    if (age>2.75) { g.y=ground+textSize*2; continue; }
    while (age-g.age>.00001) fall(g,Math.min(1/75,age-g.age));
    if (clearSpace) {
      const dx=Math.max(0,Math.abs(g.x-clearSpace.x)-clearSpace.half);
      const dy=g.y-clearSpace.y;
      ctx.globalAlpha=smooth((Math.hypot(dx,dy)/textSize-.87)/.82);
    }
    letter(g.ch,g.x,g.y,g.angle);
  }
  falling=falling.filter(g=>g.y<ground+textSize*1.75);
  ctx.globalAlpha=1;
  if (goodbye || spoken<count || falling.length || peel || phase==='finishing' || phase==='relief' || now-lastStroke<730 ||
      now-blinkAt<180 || (pointer && !pointer.used && now-pointer.startTime<120)) draw();
}

// Place the hot spot on the comb. A touch places the comb just above the
// fingertip so the hand doesn't cover the cut.
const clipper=$('clipper');
function hideClipper() {
  letGo();
  clipper.setAttribute('hidden','');
  clipper.classList.remove('on');
  canvas.classList.remove('trimming');
}
function inReach(p, touch) {
  const pad=touch ? 50 : 0;
  return p.x>=-pad && p.x<=640+pad && p.y>=-pad && p.y<=615+pad;
}
function moveClipper(e) {
  const touch=e.pointerType==='touch';
  const active=pointer && pointer.id===e.pointerId;
  if (count>=passes && !(active && phase==='finishing')) return hideClipper();
  if (touch && !active) return hideClipper();
  const b=point(e);
  if(!inReach(b,touch)) return hideClipper();
  lookAtBlade(b,touch,active);
  const turn=active && !motion.matches ? Math.max(-.29,Math.min(.29,(b.x-pointer.p.x)/280)) : 0;
  const angle=-.53+turn;
  clipper.style.transform='translate3d('+e.clientX+'px,'+(e.clientY-(touch?bladeOffset:0))+'px,0) rotate('+angle+'rad) scale('+(touch?1.22:1)+')';
  clipper.removeAttribute('hidden');
  canvas.classList.add('trimming');
  clipper.classList.toggle('on',!!active);
}
canvas.onpointerleave=hideClipper;
window.addEventListener('blur',hideClipper);

function point(e) {
  const r=canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)*750/r.width-55, y:(e.clientY-r.top)/unit-50};
}
function step() {
  if (count>=passes || pointer) return;
  wakeSound();
  release({x:321,y:272},{x:random(-.35,.35),y:.95},.5);
}
canvas.onpointerdown=e=>{
  if (e.button!==0 || pointer || count>=passes) return;
  const p=point(e);
  if (!inReach(p,e.pointerType==='touch')) return;
  e.preventDefault();
  wakeSound();
  canvas.setPointerCapture(e.pointerId);
  pointer={id:e.pointerId,p,dx:0,dy:0,start:e.timeStamp,startTime:performance.now(),used:false,buzz:false};
  moveClipper(e);
  draw();
};
canvas.onpointermove=e=>{
  if(!pointer || pointer.id===e.pointerId) moveClipper(e);
  const s=pointer;
  if (!s || s.id!==e.pointerId || s.used) return;
  const p=point(e);
  s.dx=p.x-s.p.x; s.dy=p.y-s.p.y;
  const len=Math.hypot(s.dx,s.dy);
  const force=clamp(len/Math.max(1,e.timeStamp-s.start)*.66);
  if (len>13 && !s.buzz) {
    s.buzz=true;
    shaveSound(force);
  }
  if (len>=94) {
    const dir={x:s.dx/len,y:s.dy/len};
    s.dx=dir.x*94; s.dy=dir.y*94;
    release(s.p,dir,force);
    s.used=true;
  }
  draw();
};
function stop(e) {
  if (!pointer || pointer.id!==e.pointerId) return;
  if (!pointer.used && e.type==='pointerup') {
    const len=Math.hypot(pointer.dx,pointer.dy);
    const dir=len>7 ? {x:pointer.dx/len,y:pointer.dy/len} : {x:.14,y:.99};
    release(pointer.p,dir,.4);
  }
  pointer=null;
  if(e.pointerType==='mouse' && e.type==='pointerup') moveClipper(e);
  else hideClipper();
  letGo();
  draw();
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=stop;
canvas.onkeydown=e=>{
  if (!e.repeat && ['Enter',' '].includes(e.key)) { e.preventDefault(); step(); }
};
canvas.onclick=e=>{ if (e.detail===0 && !e.pointerType) step(); };
reset.onclick=again;
resize();
again();
document.fonts.ready.then(resize);
window.addEventListener('resize',resize);
motion.addEventListener('change',()=>{syncLights();draw();});
// Blink in the pauses between strokes, never over a glance or a landing.
function blink() {
  const now=performance.now();
  if (!document.hidden && !motion.matches && !pointer && !gaze.until &&
      count<passes && now-lastStroke>950) {
    blinkAt=now;
    draw();
  }
  setTimeout(blink,random(3450,6250));
}
setTimeout(blink,random(3100,4900));
})();
