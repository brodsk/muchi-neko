import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Cat, Cookie } from 'lucide-react';

type Platform = { x:number; w:number; y:number };
type Treat = { x:number; y:number; taken:boolean };
type GameState = { running:boolean; over:boolean; weight:number; score:number; distance:number; catY:number; vy:number; grounded:boolean; platforms:Platform[]; treats:Treat[]; frame:number };

const W=460, H=900, FLOOR=760, PLAYER_X=110;
const initial=():GameState=>({running:false,over:false,weight:42,score:0,distance:0,catY:FLOOR-62,vy:0,grounded:true,platforms:[{x:0,w:270,y:FLOOR},{x:350,w:210,y:680},{x:640,w:240,y:FLOOR}],treats:[{x:205,y:675,taken:false},{x:430,y:590,taken:false},{x:730,y:675,taken:false}],frame:0});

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
    const step=layer===0?58:82, base=layer===0?700:790, shade=['#d7d4cb','#c2bfb6','#a6a49d'][layer];
    for(let i=-2;i<12;i++){
      const x=((i*step-(offset*(.12+layer*.13))%(step*16))+step*16)%(step*16)-step;
      const bh=70+((i*37+layer*19+900)%130);
      ctx.fillStyle=shade; ctx.fillRect(x,base-bh,step-9,bh);
      ctx.fillStyle='#f3f0e7';
      for(let wx=x+12;wx<x+step-17;wx+=18) for(let wy=base-bh+15;wy<base-12;wy+=22) ctx.fillRect(wx,wy,8,12);
    }
  }
  ctx.fillStyle='#8c8a83'; ctx.fillRect(340,280,46,420); ctx.fillRect(350,260,26,22);
  ctx.fillStyle='#c9c6bc'; ctx.beginPath();ctx.arc(363,260,27,Math.PI,0);ctx.fill();
  ctx.fillStyle='#1b1b1b';ctx.fillRect(0,FLOOR, W,H-FLOOR);
  ctx.fillStyle='#c7c3b9';ctx.fillRect(0,FLOOR, W,5);
}

function App(){
  const canvas=useRef<HTMLCanvasElement>(null);
  const game=useRef<GameState>(initial());
  const [weight,setWeight]=useState(42),[score,setScore]=useState(0),[paused,setPaused]=useState(true),[,setOver]=useState(false);
  const jump=useCallback(()=>{const g=game.current;if(g.over){const fresh=initial();fresh.running=true;game.current=fresh;setWeight(42);setScore(0);setOver(false);setPaused(false);return;} if(g.running&&g.grounded){g.vy=-(8.8-(g.weight/100)*2.1);g.grounded=false;}else if(!g.running){g.running=true;setPaused(false);}},[]);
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
        if(lastP.x+lastP.w<W+80){const gap=65+Math.random()*65;const y=650+Math.random()*100;g.platforms.push({x:lastP.x+lastP.w+gap,w:150+Math.random()*130,y});if(Math.random()>.25)g.treats.push({x:lastP.x+lastP.w+gap+65,y:y-70-Math.random()*35,taken:false});}
        g.platforms=g.platforms.filter(p=>p.x+p.w>-50);
        g.treats.forEach(t=>{t.x-=speed;if(!t.taken&&Math.abs(t.x-PLAYER_X)<36&&Math.abs(t.y-(g.catY-25))<55){t.taken=true;g.weight=Math.min(100,g.weight+8);g.score+=10;setWeight(g.weight);setScore(g.score);}});
        g.treats=g.treats.filter(t=>t.x>-40&&!t.taken);
        g.vy+=.38*dt;g.catY+=g.vy*dt;g.grounded=false;
        for(const p of g.platforms){if(PLAYER_X+24>p.x&&PLAYER_X-24<p.x+p.w&&g.catY+22>=p.y&&g.catY+22<=p.y+18&&g.vy>=0){g.catY=p.y-22;g.vy=0;g.grounded=true;}}
        if(g.catY>H+30){g.over=true;g.running=false;setOver(true);}
      }
      ctx.clearRect(0,0,W,H);drawCity(ctx,g.distance);
      g.platforms.forEach(p=>{ctx.fillStyle='#171717';ctx.fillRect(p.x,p.y,p.w,H-p.y);ctx.fillStyle='#d5d1c7';ctx.fillRect(p.x,p.y,p.w,5);ctx.fillStyle='#343431';for(let x=p.x+18;x<p.x+p.w-12;x+=42)ctx.fillRect(x,p.y+22,25,30);});
      g.treats.forEach(t=>{ctx.fillStyle='#77746c';ctx.beginPath();ctx.ellipse(t.x,t.y,11,8,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#222';ctx.lineWidth=2;ctx.stroke();});
      drawCat(ctx,PLAYER_X,g.catY,g.weight,!g.grounded);
      if(!g.running&&!g.over){ctx.fillStyle='rgba(245,242,233,.76)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#1a1a1a';ctx.textAlign='center';ctx.font='500 17px "Roboto Mono"';ctx.fillText(g.frame>0?'ПАУЗА — НАЖМИТЕ, ЧТОБЫ ПРОДОЛЖИТЬ':'НАЖМИТЕ, ЧТОБЫ НАЧАТЬ',W/2,H/2-2);ctx.font='14px "Roboto Mono"';ctx.fillText('КАСАНИЕ ЭКРАНА — ПРЫЖОК',W/2,H/2+28);}
      if(g.over){ctx.fillStyle='rgba(245,242,233,.86)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#171717';ctx.textAlign='center';ctx.font='500 30px "PT Sans"';ctx.fillText('УПС! КОТ УПАЛ',W/2,H/2-8);ctx.font='14px "Roboto Mono"';ctx.fillText('НАЖМИТЕ, ЧТОБЫ ИГРАТЬ СНОВА',W/2,H/2+28);}
      raf=requestAnimationFrame(loop);
    };
    raf=requestAnimationFrame(loop);return()=>cancelAnimationFrame(raf);
  },[]);
  const toggle=()=>{const g=game.current;if(g.over){jump();return;}if(g.running){g.running=false;setPaused(true);}else{g.running=true;setPaused(false);}};
  const reset=()=>{game.current=initial();setWeight(42);setScore(0);setOver(false);setPaused(true);};
  return <main className="page">
    <header className="top"><div><div className="brand-jp">МУЧИ-НЭКО</div><div className="eyebrow brand-sub">КОТ И ПРИКЛЮЧЕНИЕ НА КРЫШАХ</div><p className="jp-line">Хочется есть. Но тогда не допрыгнешь.</p><span className="rule"/></div><div className="concept"><div className="eyebrow">ПРАВИЛА</div><p>• Чем больше ешь — тем тяжелее.</p><p>• Беги, прыгай и не падай.</p><p>• Найди баланс и продержись дольше.</p></div></header>
    <section className="device"><div className="screen-top"><div><span className="eyebrow">ВЕС КОТА</span><div className="meter"><i style={{width:weight+'%'}}/></div><b>{weight}%</b></div><div className="screen-actions"><span className="score"><Cat size={20}/><b>× {score/10}</b></span><button aria-label={paused?'Продолжить игру':'Поставить игру на паузу'} title={paused?'Продолжить':'Пауза'} onClick={toggle}>{paused?<Play/>:<Pause/>}</button></div></div>
      <canvas ref={canvas} width={W} height={H} onPointerDown={()=>{const root=document.documentElement;if(!document.fullscreenElement&&root.requestFullscreen){void root.requestFullscreen().catch(()=>{});}const orientation=screen.orientation as ScreenOrientation & {lock?:(value:string)=>Promise<void>};if(orientation.lock){void orientation.lock("portrait").catch(()=>{});}jump();}} aria-label="Игра Мучи-нэко: прыгайте по крышам, собирайте еду и следите за весом кота."/>
      <div className="screen-bottom"><span>МУЧИ-НЭКО</span><span>КОТ НА КРЫШАХ · 001</span></div>
    </section>
    <section className="systems">
      <div className="system-block"><div className="eyebrow">ДЕЙСТВИЯ</div><div className="system-icons"><div><span className="mini-cat run"><Cat/></span><small>БЕГ</small></div><div><span className="mini-cat jump"><Cat/></span><small>ПРЫЖОК</small></div><div><span className="mini-cat fall"><Cat/></span><small>ПАДЕНИЕ</small></div></div></div>
      <div className="system-block states"><div className="eyebrow">СОСТОЯНИЕ КОТА</div><div className="state-row"><div><Cat/><small>ЛЁГКИЙ</small></div><b>→</b><div><Cat/><small>ОБЫЧНЫЙ</small></div><b>→</b><div className="fat"><Cat/><small>ТЯЖЁЛЫЙ</small></div></div></div>
      <div className="system-block items"><div className="eyebrow">ЕДА</div><div className="item-row"><div><Cookie/><small>СУХОЙ КОРМ</small></div><div><span className="can">К</span><small>КОНСЕРВА</small></div></div></div>
    </section>
    <section className="lower"><div className="weight-guide"><div className="eyebrow">ШКАЛА ВЕСА</div><div className="gauge-row"><div><i/><small>0%</small></div><b>→</b><div><i className="half"/><small>50%</small></div><b>→</b><div><i className="full"/><small>100%</small></div></div></div><div className="notes"><div className="eyebrow">ОСОБЕННОСТИ</div><div className="pills"><span>ВЕС</span><span>ПРЫЖКИ</span><span>ПЛАТФОРМЕР</span><span>МИНИМАЛИЗМ</span><span>ЯПОНСКИЙ СТИЛЬ</span></div><div className="eyebrow palette-title">ЦВЕТОВАЯ ПАЛИТРА</div><div className="palette">{['#171717','#393936','#777873','#c5c1b6','#e7e4da','#f5f2e9'].map(c=><i key={c} style={{background:c}}/>)}</div></div></section>
    <footer><span>МУЧИ-НЭКО</span><span>ПОЕШЬ — И СНОВА В ПУТЬ.</span><span className="footer-controls"><button onClick={reset}><RotateCcw size={14}/> ЗАНОВО</button></span></footer>
  </main>;
}
export default App;