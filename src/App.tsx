import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Cat, Cookie, Heart } from 'lucide-react';

type Platform = { x:number; w:number; y:number };
type Treat = { x:number; y:number; taken:boolean };
type GameState = { running:boolean; over:boolean; lives:number; weight:number; score:number; distance:number; catY:number; vy:number; grounded:boolean; platforms:Platform[]; treats:Treat[]; frame:number };

const W=460, H=900, FLOOR=760, PLAYER_X=110;
const initial=():GameState=>({running:false,over:false,lives:9,weight:0,score:0,distance:0,catY:FLOOR-62,vy:0,grounded:true,platforms:[{x:0,w:270,y:FLOOR},{x:350,w:210,y:680},{x:640,w:240,y:FLOOR}],treats:[{x:205,y:675,taken:false},{x:430,y:590,taken:false},{x:730,y:675,taken:false}],frame:0});

function drawCat(ctx:CanvasRenderingContext2D,x:number,y:number,weight:number,air:boolean) {
  const fat=Math.max(0,Math.min(1,weight/100));
  const size=0.82+fat*0.38;
  const bob=air?0:Math.sin(Date.now()/105)*1.3;
  const stride=air?0:Math.sin(Date.now()/75)*5;
  ctx.save();
  ctx.translate(x,y+bob);
  ctx.scale(size,size);

  // Хвост — плавный, поднятый, с округлым кончиком
  ctx.lineCap="round";
  ctx.lineJoin="round";
  ctx.strokeStyle="#171717";
  ctx.lineWidth=6;
  ctx.beginPath();
  ctx.moveTo(-20,5);
  ctx.bezierCurveTo(-39,2,-42,-18,-29,-23);
  ctx.bezierCurveTo(-20,-27,-17,-17,-24,-15);
  ctx.stroke();

  // Тело: от стройного силуэта к округлому по мере набора веса
  ctx.fillStyle="#fbfaf5";
  ctx.strokeStyle="#171717";
  ctx.lineWidth=2.8;
  ctx.beginPath();
  ctx.ellipse(-1,3,23+fat*17,14+fat*12,-0.05,0,Math.PI*2);
  ctx.fill();
  ctx.stroke();

  // Чёрная спинка и характерное пятно на боку
  ctx.fillStyle="#171717";
  ctx.beginPath();
  ctx.ellipse(-4,-7,18+fat*12,8,-0.08,Math.PI,Math.PI*2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-13,7,6+fat*2,5+fat*2,-0.2,0,Math.PI*2);
  ctx.fill();

  // Задние лапки
  ctx.strokeStyle="#171717";
  ctx.lineWidth=4.2;
  ctx.beginPath();
  ctx.moveTo(-14,12);ctx.lineTo(-17+stride,22);
  ctx.moveTo(-2,13);ctx.lineTo(-1-stride,22);
  ctx.stroke();

  // Голова и ушки, направленные вперёд
  ctx.fillStyle="#fbfaf5";
  ctx.beginPath();
  ctx.arc(20,-15,15+fat*1.5,0,Math.PI*2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle="#171717";
  ctx.beginPath();
  ctx.moveTo(8,-24);ctx.lineTo(7,-41);ctx.quadraticCurveTo(17,-37,21,-29);
  ctx.lineTo(29,-41);ctx.quadraticCurveTo(35,-32,33,-23);
  ctx.closePath();
  ctx.fill();

  // Тёмная маска на верхней части мордочки
  ctx.beginPath();
  ctx.moveTo(10,-20);
  ctx.quadraticCurveTo(16,-33,27,-28);
  ctx.quadraticCurveTo(37,-25,36,-15);
  ctx.quadraticCurveTo(25,-10,10,-20);
  ctx.fill();

  // Белая мордочка, глаза, нос и усы
  ctx.fillStyle="#fbfaf5";
  ctx.beginPath();
  ctx.ellipse(27,-11,8,6,-0.1,0,Math.PI*2);
  ctx.fill();
  ctx.fillStyle="#171717";
  ctx.beginPath();
  ctx.arc(17,-19,1.8,0,Math.PI*2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(33,-13);ctx.lineTo(36,-11);ctx.lineTo(33,-9);
  ctx.strokeStyle="#171717";ctx.lineWidth=1.5;ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(31,-10);ctx.lineTo(41,-12);
  ctx.moveTo(31,-8);ctx.lineTo(41,-6);
  ctx.stroke();

  // Передние лапки
  ctx.strokeStyle="#171717";
  ctx.lineWidth=4.2;
  ctx.beginPath();
  ctx.moveTo(13,10);ctx.lineTo(10-stride,22);
  ctx.moveTo(27,8);ctx.lineTo(29+stride,22);
  ctx.stroke();

  // Маленькие светлые кончики лап
  ctx.fillStyle="#fbfaf5";
  ctx.beginPath();
  ctx.ellipse(-17+stride,22,3.5,2,0,0,Math.PI*2);
  ctx.ellipse( -1-stride,22,3.5,2,0,0,Math.PI*2);
  ctx.ellipse(10-stride,22,3.5,2,0,0,Math.PI*2);
  ctx.ellipse(29+stride,22,3.5,2,0,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
}
function drawCity(ctx:CanvasRenderingContext2D, offset:number) {
  ctx.fillStyle="#e9e6dc";ctx.fillRect(0,0,W,H);
  // Дальний и средний планы: каждый дом отделён улицей/просветом
  for(let layer=0;layer<3;layer++){
    const step=layer===0?78:layer===1?94:112,base=layer===0?710:layer===1?770:820;
    const shades=["#d9d6cc","#bdbab1","#96948d"],shade=shades[layer];
    for(let i=-2;i<10;i++){
      const raw=i*step-offset*(.10+layer*.12);
      const x=((raw%(step*10))+step*10)%(step*10)-step;
      const bh=90+((i*47+layer*31+1200)%(layer===0?125:165));
      const w=step-(layer===0?15:19);
      ctx.fillStyle="#e9e6dc";ctx.fillRect(x-4,base-bh-3,w+8,bh+8);
      ctx.fillStyle=shade;ctx.fillRect(x,base-bh,w,bh);
      ctx.fillStyle=layer===2?"#77756e":"#efede5";ctx.fillRect(x+5,base-bh,w-10,4);
      // отдельные окна с отступами и вертикальными рядами
      for(let wx=x+12;wx<x+w-9;wx+=21){
        for(let wy=base-bh+17;wy<base-12;wy+=25){
          ctx.fillStyle=layer===2?"#e6e2d8":"#f5f2e9";ctx.fillRect(wx,wy,9,13);
          ctx.fillStyle=layer===2?"#77756e":"#cbc8bf";ctx.fillRect(wx+9,wy,1,13);
        }
      }
      ctx.fillStyle=layer===2?"#77756e":"#aaa79e";ctx.fillRect(x,base-bh,w,2);
    }
  }
  // Далёкая высокая башня
  ctx.fillStyle="#aaa79e";ctx.fillRect(340,300,46,405);ctx.fillRect(350,280,26,22);
  ctx.fillStyle="#cbc8be";ctx.beginPath();ctx.arc(363,280,27,Math.PI,0);ctx.fill();
  // Небо/улица под крышами остаётся светлой, не превращается в сплошную чёрную массу
  ctx.fillStyle="#d0cdc3";ctx.fillRect(0,FLOOR,W,4);
}
function App(){
  const canvas=useRef<HTMLCanvasElement>(null);
  const game=useRef<GameState>(initial());
  const [weight,setWeight]=useState(0),[score,setScore]=useState(0),[lives,setLives]=useState(9),[paused,setPaused]=useState(true),[,setOver]=useState(false),[menu,setMenu]=useState(true);
  const lastTap=useRef(0);
  const jump=useCallback((big=false)=>{const g=game.current;if(menu){setMenu(false);g.running=true;setPaused(false);return;}if(g.over){const fresh=initial();fresh.running=true;game.current=fresh;setWeight(0);setScore(0);setLives(9);setOver(false);setPaused(false);return;} if(g.running&&g.grounded){g.vy=-(9.2-(g.weight/100)*2.1)*(big?1.55:1);g.grounded=false;}else if(g.running&&big&&!g.grounded){g.vy=Math.min(g.vy,-12.8);g.grounded=false;}else if(!g.running){g.running=true;setPaused(false);}},[menu]);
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
        g.treats.forEach(t=>{t.x-=speed;if(!t.taken&&Math.abs(t.x-PLAYER_X)<36&&Math.abs(t.y-(g.catY-25))<55){t.taken=true;g.weight=Math.min(100,g.weight+2);g.score+=10;setWeight(g.weight);setScore(g.score);}});
        g.treats=g.treats.filter(t=>t.x>-40&&!t.taken);
        g.vy+=.38*dt;g.catY+=g.vy*dt;g.grounded=false;
        for(const p of g.platforms){if(PLAYER_X+24>p.x&&PLAYER_X-24<p.x+p.w&&g.catY+22>=p.y&&g.catY+22<=p.y+18&&g.vy>=0){g.catY=p.y-22;g.vy=0;g.grounded=true;}}
        if(g.catY>H+30){
          g.lives=Math.max(0,g.lives-1);setLives(g.lives);
          if(g.lives===0){g.over=true;g.running=false;setOver(true);}
          else{
            const safe= g.platforms.find(p=>p.x<PLAYER_X+50&&p.x+p.w>PLAYER_X-50);
            if(!safe){g.platforms.unshift({x:PLAYER_X-90,w:220,y:FLOOR});}
            g.catY=(safe?safe.y:FLOOR)-62;g.vy=0;g.grounded=true;
          }
        }
      }
      ctx.clearRect(0,0,W,H);drawCity(ctx,g.distance);
      g.platforms.forEach(p=>{ctx.fillStyle='#171717';ctx.fillRect(p.x,p.y,p.w,H-p.y);ctx.fillStyle='#d5d1c7';ctx.fillRect(p.x,p.y,p.w,5);ctx.fillStyle='#292927';ctx.fillRect(p.x+5,p.y+9,p.w-10,3);for(let x=p.x+18;x<p.x+p.w-12;x+=42){ctx.fillStyle='#3d3d38';ctx.fillRect(x,p.y+22,25,34);ctx.strokeStyle='#111';ctx.lineWidth=1;ctx.strokeRect(x,p.y+22,25,34);}ctx.fillStyle='#55534c';ctx.fillRect(p.x,p.y,3,H-p.y);ctx.fillRect(p.x+p.w-3,p.y,3,H-p.y);});
      g.treats.forEach(t=>{ctx.fillStyle='#77746c';ctx.beginPath();ctx.ellipse(t.x,t.y,11,8,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#222';ctx.lineWidth=2;ctx.stroke();});
      drawCat(ctx,PLAYER_X,g.catY,g.weight,!g.grounded);
      if(!g.running&&!g.over&&!menu){ctx.fillStyle='rgba(245,242,233,.62)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#1a1a1a';ctx.textAlign='center';ctx.font='500 17px "Roboto Mono"';ctx.fillText('ПАУЗА',W/2,H/2-2);ctx.font='14px "Roboto Mono"';ctx.fillText('НАЖМИТЕ, ЧТОБЫ ПРОДОЛЖИТЬ',W/2,H/2+28);}
      if(g.over){ctx.fillStyle='rgba(245,242,233,.86)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#171717';ctx.textAlign='center';ctx.font='500 30px "PT Sans"';ctx.fillText('УПС! КОТ УПАЛ',W/2,H/2-8);ctx.font='14px "Roboto Mono"';ctx.fillText('НАЖМИТЕ, ЧТОБЫ ИГРАТЬ СНОВА',W/2,H/2+28);}
      raf=requestAnimationFrame(loop);
    };
    raf=requestAnimationFrame(loop);return()=>cancelAnimationFrame(raf);
  },[]);
  const toggle=()=>{const g=game.current;if(menu){setMenu(false);g.running=true;setPaused(false);return;}if(g.over){jump();return;}if(g.running){g.running=false;setPaused(true);}else{g.running=true;setPaused(false);}};
  const reset=()=>{game.current=initial();setWeight(0);setScore(0);setLives(9);setOver(false);setPaused(true);setMenu(true);};
  return <main className="page">
    <header className="top"><div><div className="brand-jp">МУЧИ-НЭКО</div><div className="eyebrow brand-sub">КОТ И ПРИКЛЮЧЕНИЕ НА КРЫШАХ</div><p className="jp-line">Хочется есть. Но тогда не допрыгнешь.</p><span className="rule"/></div><div className="concept"><div className="eyebrow">ПРАВИЛА</div><p>• Чем больше ешь — тем тяжелее.</p><p>• Беги, прыгай и не падай.</p><p>• Найди баланс и продержись дольше.</p></div></header>
    <section className="device"><div className="screen-top"><div><span className="eyebrow">ВЕС КОТА</span><div className="meter"><i style={{width:weight+'%'}}/></div><b>{weight}%</b></div><div className="screen-actions"><span className="score"><Cat size={20}/><b>× {score/10}</b></span><span className="lives" aria-label={`Жизни: ${lives}`}><Heart size={17} fill="currentColor"/><b>{lives}</b></span><button aria-label={paused?'Продолжить игру':'Поставить игру на паузу'} title={paused?'Продолжить':'Пауза'} onClick={toggle}>{paused?<Play/>:<Pause/>}</button></div></div>
      <canvas ref={canvas} width={W} height={H} onPointerDown={()=>{if(menu)return;const now=performance.now();const big=now-lastTap.current<320;lastTap.current=now;const root=document.documentElement;if(!document.fullscreenElement&&root.requestFullscreen){void root.requestFullscreen().catch(()=>{});}const orientation=screen.orientation as ScreenOrientation & {lock?:(value:string)=>Promise<void>};if(orientation.lock){void orientation.lock("portrait").catch(()=>{});}jump(big);}} aria-label="Игра Мучи-нэко: прыгайте по крышам, собирайте еду и следите за весом кота."/>
      <div className="screen-bottom"><span>МУЧИ-НЭКО</span><span>КОТ НА КРЫШАХ · 001</span></div>{menu&&<div className="start-menu"><div className="menu-mark">むちねこ</div><div className="menu-cat">●</div><h1>КОТЕЙКА</h1><p>МАЛЕНЬКИЙ КОТ. БОЛЬШОЙ ГОРОД.</p><button onClick={()=>{const root=document.documentElement;if(!document.fullscreenElement&&root.requestFullscreen){void root.requestFullscreen().catch(()=>{});}const orientation=screen.orientation as ScreenOrientation & {lock?:(value:string)=>Promise<void>};if(orientation.lock){void orientation.lock("portrait").catch(()=>{});}jump();}}>ИГРАТЬ <span>→</span></button><small>ПРЫГАЙ ПО КРЫШАМ · СОБИРАЙ УГОЩЕНИЯ</small></div>}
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