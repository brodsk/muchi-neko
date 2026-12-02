import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Cat, Cookie, Volume2, VolumeX } from 'lucide-react';

type Platform = { x:number; w:number; y:number };
type Treat = { x:number; y:number; taken:boolean };
type GameState = { running:boolean; over:boolean; weight:number; score:number; distance:number; catY:number; vy:number; grounded:boolean; platforms:Platform[]; treats:Treat[]; frame:number };

const W=1100, H=460, FLOOR=370;
const initial=():GameState=>({running:false,over:false,weight:42,score:0,distance:0,catY:FLOOR-62,vy:0,grounded:true,platforms:[{x:0,w:430,y:FLOOR},{x:500,w:310,y:325},{x:880,w:380,y:FLOOR}],treats:[{x:320,y:285,taken:false},{x:650,y:250,taken:false},{x:1010,y:300,taken:false}],frame:0});

function drawCat(ctx:CanvasRenderingContext2D,x:number,y:number,weight:number,air:boolean) {
  const fat=Math.max(0,Math.min(1,(weight-20)/80));
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle="#f7f5ed";ctx.strokeStyle="#171717";ctx.lineWidth=3;
  ctx.beginPath();ctx.ellipse(0,2,31+fat*9,19+fat*10,0,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.ellipse(-8,-7,12+fat*5,12+fat*3,0,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle="#171717";ctx.beginPath();ctx.moveTo(-19,-14);ctx.lineTo(-18,-29);ctx.lineTo(-6,-20);ctx.lineTo(-5,-19);ctx.lineTo(4,-30);ctx.lineTo(8,-13);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(-16,-9);ctx.quadraticCurveTo(-7,-19,0,-12);ctx.quadraticCurveTo(7,-7,2,0);ctx.quadraticCurveTo(-8,7,-17,0);ctx.closePath();ctx.fill();
  ctx.fillStyle="#f7f5ed";ctx.beginPath();ctx.ellipse(8,5,15+fat*5,11+fat*6,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#171717";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(23,7);ctx.quadraticCurveTo(39,4,35,-9);ctx.quadraticCurveTo(32,-17,26,-11);ctx.stroke();
  ctx.fillStyle="#171717";ctx.beginPath();ctx.arc(-8,-7,1.8,0,Math.PI*2);ctx.fill();
  ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-3,-3);ctx.lineTo(0,-1);ctx.lineTo(-3,1);ctx.stroke();
  ctx.lineWidth=3;ctx.beginPath();if(air){ctx.moveTo(-16,15);ctx.lineTo(-24,24);ctx.moveTo(8,16);ctx.lineTo(16,24);}else{ctx.moveTo(-15,17);ctx.lineTo(-20,22);ctx.moveTo(12,17);ctx.lineTo(18,22);}ctx.stroke();
  ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-28,1);ctx.lineTo(-36,2);ctx.moveTo(-28,5);ctx.lineTo(-36,8);ctx.stroke();
  ctx.restore();
}

function drawCity(ctx:CanvasRenderingContext2D, offset:number) {
  ctx.fillStyle='#e7e4da'; ctx.fillRect(0,0,W,H);
  for(let layer=0;layer<3;layer++){
    const step=layer===0?94:132, base=layer===0?350:390, shade=['#d7d4cb','#c2bfb6','#a6a49d'][layer];
    for(let i=-2;i<16;i++){
      const x=((i*step-(offset*(.12+layer*.13))%(step*16))+step*16)%(step*16)-step;
      const bh=70+((i*37+layer*19+900)%130);
      ctx.fillStyle=shade; ctx.fillRect(x,base-bh,step-9,bh);
      ctx.fillStyle='#f3f0e7';
      for(let wx=x+12;wx<x+step-17;wx+=18) for(let wy=base-bh+15;wy<base-12;wy+=22) ctx.fillRect(wx,wy,8,12);
    }
  }
  ctx.fillStyle='#8c8a83'; ctx.fillRect(760,130,46,220); ctx.fillRect(770,110,26,22);
  ctx.fillStyle='#c9c6bc'; ctx.beginPath();ctx.arc(783,110,27,Math.PI,0);ctx.fill();
  ctx.fillStyle='#1b1b1b';ctx.fillRect(0,FLOOR, W,H-FLOOR);
  ctx.fillStyle='#c7c3b9';ctx.fillRect(0,FLOOR, W,5);
}

function App(){
  const canvas=useRef<HTMLCanvasElement>(null);
  const game=useRef<GameState>(initial());
  const [weight,setWeight]=useState(42),[score,setScore]=useState(0),[paused,setPaused]=useState(true),[over,setOver]=useState(false),[sound,setSound]=useState(false);
  const jump=useCallback(()=>{const g=game.current;if(g.over){game.current=initial();setWeight(42);setScore(0);setOver(false);setPaused(false);return;} if(g.running&&g.grounded){g.vy=-(8.8-(g.weight/100)*2.1);g.grounded=false;}else if(!g.running){g.running=true;setPaused(false);}},[]);
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();jump();}if(e.code==='Escape'){game.current.running=false;setPaused(true);}};
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  },[jump]);
  useEffect(()=>{
    const el=canvas.current;if(!el)return;const ctx=el.getContext('2d');if(!ctx)return;
    let raf=0,last=0;
    const loop=(time:number)=>{
      const g=game.current,dt=Math.min((time-last)/16.67||1,2);last=time;
      if(g.running&&!g.over){
        g.frame+=dt;g.distance+=3.2*dt*(1+(g.weight/150));const speed=3.2*dt*(1+g.weight/150);
        g.platforms.forEach(p=>p.x-=speed);
        const lastP=g.platforms[g.platforms.length-1];
        if(lastP.x+lastP.w<W+80){const gap=65+Math.random()*65;const y=300+Math.random()*75;g.platforms.push({x:lastP.x+lastP.w+gap,w:220+Math.random()*180,y});if(Math.random()>.25)g.treats.push({x:lastP.x+lastP.w+gap+90,y:y-75-Math.random()*30,taken:false});}
        g.platforms=g.platforms.filter(p=>p.x+p.w>-50);
        g.treats.forEach(t=>{t.x-=speed;if(!t.taken&&Math.abs(t.x-190)<36&&Math.abs(t.y-(g.catY-25))<55){t.taken=true;g.weight=Math.min(100,g.weight+8);g.score+=10;setWeight(g.weight);setScore(g.score);}});
        g.treats=g.treats.filter(t=>t.x>-40&&!t.taken);
        g.vy+=.38*dt;g.catY+=g.vy*dt;g.grounded=false;
        for(const p of g.platforms){if(190+24>p.x&&190-24<p.x+p.w&&g.catY+22>=p.y&&g.catY+22<=p.y+18&&g.vy>=0){g.catY=p.y-22;g.vy=0;g.grounded=true;}}
        if(g.catY>H+30){g.over=true;g.running=false;setOver(true);}
      }
      ctx.clearRect(0,0,W,H);drawCity(ctx,g.distance);
      g.platforms.forEach(p=>{ctx.fillStyle='#171717';ctx.fillRect(p.x,p.y,p.w,H-p.y);ctx.fillStyle='#d5d1c7';ctx.fillRect(p.x,p.y,p.w,5);ctx.fillStyle='#343431';for(let x=p.x+18;x<p.x+p.w-12;x+=42)ctx.fillRect(x,p.y+22,25,30);});
      g.treats.forEach(t=>{ctx.fillStyle='#77746c';ctx.beginPath();ctx.ellipse(t.x,t.y,11,8,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#222';ctx.lineWidth=2;ctx.stroke();});
      drawCat(ctx,190,g.catY,g.weight,!g.grounded);
      if(!g.running&&!g.over){ctx.fillStyle='rgba(245,242,233,.76)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#1a1a1a';ctx.textAlign='center';ctx.font='500 18px "DM Mono"';ctx.fillText('TAP TO START / SPACE TO JUMP',W/2,H/2+7);}
      if(g.over){ctx.fillStyle='rgba(245,242,233,.86)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#171717';ctx.textAlign='center';ctx.font='500 28px "Zen Kaku Gothic New"';ctx.fillText('おつかれさま。',W/2,H/2-8);ctx.font='14px "DM Mono"';ctx.fillText('TAP TO TRY AGAIN',W/2,H/2+28);}
      raf=requestAnimationFrame(loop);
    };
    raf=requestAnimationFrame(loop);return()=>cancelAnimationFrame(raf);
  },[]);
  const toggle=()=>{const g=game.current;if(g.over){jump();return;}if(g.running){g.running=false;setPaused(true);}else{g.running=true;setPaused(false);}};
  const reset=()=>{game.current=initial();setWeight(42);setScore(0);setOver(false);setPaused(true);};
  return <main className="page">
    <header className="top"><div><div className="brand-jp">むちねこ</div><div className="eyebrow brand-sub">CONCEPT DESIGN</div><p className="jp-line">食べたい。でも、飛べなくなる。</p><span className="rule"/></div><div className="concept"><div className="eyebrow">CONCEPT</div><p>• 食べるほど、重くなる。</p><p>• 走る、跳ぶ、落ちる。</p><p>• むちむちでも、ゴールをめざす。</p></div></header>
    <section className="device"><div className="screen-top"><div><span className="eyebrow">WEIGHT</span><div className="meter"><i style={{width:weight+'%'}}/></div><b>{weight}%</b></div><div className="screen-actions"><span className="score"><Cat size={20}/><b>× {score/10}</b></span><button aria-label="Pause or resume" onClick={toggle}>{paused?<Play/>:<Pause/>}</button></div></div>
      <canvas ref={canvas} width={W} height={H} onPointerDown={jump} aria-label="Muchi Neko rooftop platform game. Tap to jump."/>
      <div className="screen-bottom"><span>むちねこ</span><span>ROOFTOP RUNNER · 001</span></div>
    </section>
    <section className="systems">
      <div className="system-block"><div className="eyebrow">SYSTEM</div><div className="system-icons"><div><span className="mini-cat run"><Cat/></span><small>走る</small></div><div><span className="mini-cat jump"><Cat/></span><small>跳ぶ</small></div><div><span className="mini-cat fall"><Cat/></span><small>落ちる</small></div></div></div>
      <div className="system-block states"><div className="eyebrow">CAT STATE</div><div className="state-row"><div><Cat/><small>軽い</small></div><b>→</b><div><Cat/><small>ふつう</small></div><b>→</b><div className="fat"><Cat/><small>重い</small></div></div></div>
      <div className="system-block items"><div className="eyebrow">ITEMS</div><div className="item-row"><div><Cookie/><small>カリカリ</small></div><div><span className="can">猫</span><small>ねこ缶</small></div></div></div>
    </section>
    <section className="lower"><div className="weight-guide"><div className="eyebrow">WEIGHT GAUGE</div><div className="gauge-row"><div><i/><small>0%</small></div><b>→</b><div><i className="half"/><small>50%</small></div><b>→</b><div><i className="full"/><small>100%</small></div></div></div><div className="notes"><div className="eyebrow">KEYWORDS</div><div className="pills"><span>肥満</span><span>ジャンプ</span><span>横スクロール</span><span>シンプル</span><span>Bauhaus</span></div><div className="eyebrow palette-title">COLOR PALETTE</div><div className="palette">{['#171717','#393936','#777873','#c5c1b6','#e7e4da','#f5f2e9'].map(c=><i key={c} style={{background:c}}/>)}</div></div></section>
    <footer><span>MUCHI NEKO / むちねこ</span><span>食べて、跳んで、また明日。</span><span className="footer-controls"><button onClick={reset}><RotateCcw size={14}/> RESET</button><button onClick={()=>setSound(!sound)}>{sound?<Volume2 size={14}/>:<VolumeX size={14}/>} SOUND</button></span></footer>
  </main>;
}
export default App;