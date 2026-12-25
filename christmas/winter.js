'use strict';
const $=s=>document.querySelector(s),stage=$('main'),canvas=$('canvas'),ctx=canvas.getContext('2d'),photo=$('#photo'),audio=$('audio'),music=$('#music');
const PI=Math.PI,rand=Math.random,reduced=matchMedia('(prefers-reduced-motion: reduce)');
let W,H,left,topY,iw,ih,ratio,opened=false,muted=false,clock=0,start=-99,prev=0,frame=0,flakes=[],sparks=[],queue=[],msgTimer;
function project(x,y){return [left+iw*x/1000,topY+ih*y/667]}
function resize(){
 W=stage.clientWidth;H=stage.clientHeight;ratio=Math.min(2,devicePixelRatio,Math.sqrt(2900000/(W*H)));
 canvas.width=W*ratio;canvas.height=H*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
 iw=Math.max(W,Math.min(1.5*H,W*2.41));ih=iw/1.5;
 if(ih>H*1.32){ih=H*1.32}
 left=W*.5-iw*(iw>W? .505 : .5);topY=(H-ih)*(ih<H?.56:.54);
 Object.assign(photo.style,{width:iw+'px',height:ih+'px',left:left+'px',top:topY+'px'});
 flakes=Array.from({length:Math.min(340,W*H/3250)},()=>({x:rand()*W,y:rand()*H,z:Math.pow(rand(),2),phase:rand()*6.28}));
 draw(0);
}
function glow(color){
 const b=document.createElement('canvas');b.width=b.height=96;
 const c=b.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
 for(const [x,v] of [[0,1],[.08,.86],[.24,.32],[.5,.095],[1,0]])g.addColorStop(x,'rgba('+color+','+v+')');
 c.fillStyle=g;c.fillRect(0,0,96,96);return b;
}
const gold=glow('255,178,63'),silver=glow('200,227,255'),red=glow('255,24,17');
function halo(pic,x,y,r,a){ctx.globalAlpha=Math.min(1,Math.max(0,a));ctx.drawImage(pic,x-r,y-r,r*2,r*2)}
const lights=Array.from({length:102},(_,i)=>{
 let y=Math.sqrt(rand()),x=(rand()*2-1)*y;
 return [602+x*79,274+197*y,i*.9,rand()*6+3];
});
function tree(t){
 const [x,y]=project(602,252),s=Math.min(iw/1000,ih/667),power=opened?1:.54;
 ctx.globalCompositeOperation='lighter';
 for(const [a,b,k,r] of lights){
  const f=Math.pow(.5+.5*Math.sin(clock*2.1+k),4);
  if(f>.03)halo(gold,...project(a,b),r*s*(opened?1.6:1),f*power);
 }
 const pulse=.7+.24*Math.cos(clock*2.2);
 halo(gold,x,y,s*38,pulse*power);halo(red,...project(492,446),s*39,.21+.09*pulse);
 if(opened&&!reduced.matches&&t<2.4){
  for(let j=0;j<135;j++){
   let u=(t-j*.004)/1.7;if(u<0||u>1)continue;
   let a=u*PI*8,d=1-u;
   halo(gold,...project(602+Math.sin(a)*107*d+(rand()-.5)*7,252+231*d+Math.cos(a)*10*d+(rand()-.5)*6),s*(4+rand()*7),(1-j/135)*.86);
  }
  halo(gold,x,y,125*s,Math.exp(-Math.pow((t-1.73)*5,2)));
 }
 ctx.globalCompositeOperation='source-over';
}
const colors=['#ffdb89','#ffeecf','#a6d6ff','#fff9f0','#ffa474'];
function burst(x,y,size,color){
 if(sparks.length>1250)return;
 const n=W<650?100:165;
 for(let i=0;i<n;i++){
  let angle=2*PI*i/n,speed=size*(i%4===0?.55:1)*(.60+.58*rand()),vx=Math.cos(angle)*speed,vy=Math.sin(angle)*speed;
  sparks.push({x,y,vx,vy,life:1.3+rand()*1.65,born:clock,col:i%7===0?1:color,phase:rand()*PI*2});
 }
}
function show(t){
 while(queue.length&&t>=queue[0][0]){
  const [,x,y,r,c]=queue.shift();burst(W*x,H*y,Math.min(W,H)*r,c);
 }
 ctx.globalCompositeOperation='lighter';
 for(const f of sparks){
  const a=clock-f.born,p=a/f.life,dist=1-Math.exp(-2.18*a),tail=dist-(1-Math.exp(-2.18*Math.max(0,a-.125))),gravity=Math.min(W,H)*.046;
  const x=f.x+f.vx*dist,y=f.y+f.vy*dist+gravity*a*a;
  const opacity=(1-p)*(.8+.2*Math.cos(18*a+f.phase));
  ctx.globalAlpha=Math.max(0,opacity);ctx.strokeStyle=colors[f.col];ctx.lineWidth=W<600?1.25:1.65;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-f.vx*tail,y-f.vy*tail-gravity*a*.23);ctx.stroke();
  halo(f.col===2?silver:gold,x,y,6.2,opacity);
 }
 sparks=sparks.filter(f=>clock-f.born<f.life);
 ctx.globalCompositeOperation='source-over';
}
function draw(dt){
 ctx.clearRect(0,0,W,H);
 const t=clock-start;tree(t);
 if(!reduced.matches){
  show(t);
  ctx.fillStyle='#eff9ff';
  for(const f of flakes){
   f.y+=dt*(15+48*f.z);f.x+=dt*(9+14*f.z+Math.cos(clock+f.phase)*10);
   if(f.y>H+4)f.y=-4;if(f.x>W+4)f.x=-4;
   ctx.globalAlpha=(.27+.32*f.z)*(.8+.2*Math.sin(clock+f.phase));
   ctx.beginPath();ctx.arc(f.x,f.y,.48+f.z*1.45,0,2*PI);ctx.fill();
  }
 }
 ctx.globalAlpha=1;
}
function loop(now){
 if(now-prev>1000/(sparks.length||clock-start<2.4?60:35)-1){
  const dt=Math.min(.06,(now-prev)/1000);prev=now;clock+=dt;draw(dt);
 }
 frame=requestAnimationFrame(loop);
}
function run(){cancelAnimationFrame(frame);if(!document.hidden&&!reduced.matches)frame=requestAnimationFrame(loop);else draw(0)}
function message(txt,ms=2400){
 const out=$('output');out.textContent=txt;clearTimeout(msgTimer);msgTimer=setTimeout(()=>out.textContent='',ms);
}
function audioUI(){
 const on=!audio.paused;
 music.title=on?'暂停音乐':'播放音乐';music.setAttribute('aria-label',music.title);music.setAttribute('aria-pressed',String(on));
}
audio.volume=.6;audio.onplay=audio.onpause=audioUI;
function play(){audio.play().catch(e=>{if(e.name!=='AbortError')message('音乐暂时无法播放');audioUI()})}
music.onclick=()=>{muted=!audio.paused;if(muted)audio.pause();else play()};
function light(){
 opened=true;stage.classList.add('open');start=clock;
 $('#ignite span').textContent=reduced.matches?'返回封面':'再放一次烟花';
 if(reduced.matches){$('#reset').style.display='none';draw(0)}
 if(!muted&&audio.paused)play();
 queue=[[1.72,.23,.34,.155,0],[2.1,.81,.29,.165,2],[2.7,.1,.19,.09,1],[3.35,.64,.1,.16,0],[3.58,.37,.32,.12,2],[4.16,.88,.39,.13,4],[4.7,.13,.28,.16,0],[5.3,.76,.2,.2,0],[5.4,.25,.19,.19,1],[5.55,.51,.33,.13,0]];
}
function reset(){
 stage.classList.remove('open');opened=false;queue=[];sparks=[];$('#ignite span').textContent='点亮圣诞夜';$('#reset').style.display='';draw(0);
}
$('#ignite').onclick=()=>opened&&reduced.matches?reset():light();
$('#reset').onclick=()=>{reset();$('#ignite').focus()};
stage.addEventListener('click',e=>{
 if(e.target.closest('button,output,header')||reduced.matches)return;
 const [x,y]=project(602,252);
 if(!opened&&Math.abs(e.clientX-x)<iw*.11&&e.clientY>y-32&&e.clientY<y+ih*.38)light();
 else burst(e.clientX,e.clientY,Math.min(W,H)*.13,Math.floor(rand()*colors.length));
});
$('#share').onclick=async()=>{
 const url=location.href.split('#')[0];
 if(navigator.share)try{await navigator.share({title:'圣诞快乐 · 一路有光',text:'送你一场雪山下的烟花。',url});return}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(url);message('链接已复制，发给朋友吧')}catch{message(url,14000)}
};
addEventListener('resize',resize);document.addEventListener('visibilitychange',run);reduced.addEventListener?.('change',()=>{reset();run()});
resize();run();
