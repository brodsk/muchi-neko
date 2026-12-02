import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Cat, Cookie, Heart } from 'lucide-react';

type Platform = { x:number; w:number; y:number };
type Treat = { x:number; y:number; taken:boolean };
type GameState = { running:boolean; over:boolean; lives:number; weight:number; score:number; distance:number; catY:number; vy:number; grounded:boolean; platforms:Platform[]; treats:Treat[]; frame:number };

const W=460, H=900, FLOOR=760, PLAYER_X=110;
const initial=():GameState=>({running:false,over:false,lives:9,weight:0,score:0,distance:0,catY:FLOOR-62,vy:0,grounded:true,platforms:[{x:0,w:270,y:FLOOR},{x:350,w:210,y:680},{x:640,w:240,y:FLOOR}],treats:[{x:205,y:675,taken:false},{x:430,y:590,taken:false},{x:730,y:675,taken:false}],frame:0});

function drawCat(ctx:CanvasRenderingContext2D,x:number,y:number,weight:number,air:boolean) {
  // Пропорции по референсу: маленький вытянутый кот с крупной головой,
  // белой шерстью и чёрными пятнами; с ростом веса округляется всё тело.
  const fat=Math.max(0,Math.min(1,weight/100));
  const size=0.88+fat*0.28;
  const bob=air?0:Math.sin(Date.now()/105)*1.3;
  const run=air?0:Math.sin(Date.now()/72)*4.5;
  ctx.save();
  ctx.translate(x,y+bob);
  ctx.scale(size,size);
  ctx.lineCap="round";
  ctx.lineJoin="round";

  // Хвост, видимый позади тела
  ctx.strokeStyle="#171717";ctx.lineWidth=5.5;
  ctx.beginPath();
  ctx.moveTo(-20,1);
  ctx.bezierCurveTo(-36,-2,-39,-18,-29,-22);
  ctx.bezierCurveTo(-20,-26,-17,-17,-24,-14);
  ctx.stroke();

  // Тело — сначала тонкое, затем заметно округляется
  ctx.fillStyle="#faf9f4";ctx.strokeStyle="#171717";ctx.lineWidth=2.7;
  ctx.beginPath();
  ctx.ellipse(-2,2,25+fat*13,12+fat*12,-.06,0,Math.PI*2);
  ctx.fill();ctx.stroke();

  // Чёрная спинка и два пятна на боку
  ctx.fillStyle="#171717";
  ctx.beginPath();
  ctx.ellipse(-7,-7,17+fat*8,6,-.04,Math.PI,Math.PI*2);
  ctx.fill();
  ctx.beginPath();ctx.ellipse(-18,3,5,5,-.2,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.ellipse(4,7,5,4,.2,0,Math.PI*2);ctx.fill();

  // Голова и характерные треугольные ушки
  ctx.fillStyle="#faf9f4";
  ctx.beginPath();ctx.arc(20,-15,14,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle="#171717";
  ctx.beginPath();
  ctx.moveTo(9,-23);ctx.lineTo(7,-39);ctx.quadraticCurveTo(17,-35,20,-27);
  ctx.lineTo(29,-39);ctx.quadraticCurveTo(35,-30,32,-21);
  ctx.closePath();ctx.fill();
  // Чёрная шапочка на голове, как у кота с концепт-референса
  ctx.beginPath();
  ctx.moveTo(8,-18);ctx.quadraticCurveTo(8,-31,19,-29);
  ctx.quadraticCurveTo(28,-31,33,-22);ctx.lineTo(29,-15);
  ctx.quadraticCurveTo(19,-20,12,-12);ctx.closePath();ctx.fill();

  // Белая мордочка, глаз, нос и тонкие усы
  ctx.fillStyle="#faf9f4";
  ctx.beginPath();ctx.ellipse(26,-10,7,5,-.12,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#171717";
  ctx.beginPath();ctx.arc(25,-18,1.8,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(33,-11,1.6,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#171717";ctx.lineWidth=1.1;
  ctx.beginPath();ctx.moveTo(30,-8);ctx.lineTo(40,-11);ctx.moveTo(30,-6);ctx.lineTo(40,-5);ctx.stroke();

  // Четыре короткие лапки, двигаются при беге
  ctx.strokeStyle="#171717";ctx.lineWidth=3.5;
  ctx.beginPath();
  if(air){
    ctx.moveTo(-16,9);ctx.lineTo(-23,17);
    ctx.moveTo(-5,12);ctx.lineTo(-11,20);
    ctx.moveTo(10,11);ctx.lineTo(17,17);
    ctx.moveTo(22,9);ctx.lineTo(29,15);
  } else {
    ctx.moveTo(-16,9);ctx.lineTo(-20+run,19);
    ctx.moveTo(-5,11);ctx.lineTo(-8-run,20);
    ctx.moveTo(10,11);ctx.lineTo(12-run,20);
    ctx.moveTo(22,9);ctx.lineTo(27+run,18);
  }
  ctx.stroke();
  ctx.restore();
}
function drawCity(ctx:CanvasRenderingContext2D, offset:number) {
  // Тёплая бумажная основа и дальний туманный горизонт
  ctx.fillStyle="#eae8dc";ctx.fillRect(0,0,W,H);
  ctx.fillStyle="#f1efe6";ctx.fillRect(0,0,W,430);

  // Дальний план: маленькие светлые дома, как в исходном концепте
  const far=[{x:0,w:54,h:135},{x:58,w:42,h:190},{x:105,w:60,h:120},{x:172,w:43,h:225},{x:220,w:58,h:155},{x:284,w:44,h:205},{x:334,w:55,h:145},{x:394,w:66,h:235}];
  for(let i=0;i<far.length;i++){
    const b=far[i],x=((b.x-offset*.12+W+80)%(W+80))-40,y=770-b.h;
    ctx.fillStyle="#d8d6cd";ctx.fillRect(x,y,b.w,b.h);
    ctx.fillStyle="#eeece3";ctx.fillRect(x+5,y+5,b.w-10,3);
    for(let wx=x+9;wx<x+b.w-7;wx+=18)for(let wy=y+18;wy<760;wy+=27){
      ctx.fillStyle="#f5f3eb";ctx.fillRect(wx,wy,8,13);
    }
  }

  // Средний план: разная высота домов, видимые промежутки и плоские крыши
  const mid=[{x:-25,w:83,h:250},{x:70,w:70,h:330},{x:151,w:92,h:205},{x:254,w:72,h:285},{x:338,w:88,h:245},{x:438,w:70,h:340}];
  for(let i=0;i<mid.length;i++){
    const b=mid[i],x=((b.x-offset*.24+W+100)%(W+100))-50,y=820-b.h;
    ctx.fillStyle="#c4c1b7";ctx.fillRect(x,y,b.w,b.h);
    ctx.fillStyle="#f0eee6";ctx.fillRect(x+4,y+4,b.w-8,4);
    ctx.fillStyle="#aaa79e";ctx.fillRect(x,y,b.w,2);
    for(let wx=x+12;wx<x+b.w-8;wx+=22)for(let wy=y+23;wy<810;wy+=29){
      ctx.fillStyle="#f6f3e9";ctx.fillRect(wx,wy,10,15);
    }
    // Отдельные крыши и парапеты
    ctx.fillStyle="#b1aea5";ctx.fillRect(x-3,y-5,b.w+6,5);
  }

  // Дальний резервуар на крыше — характерная деталь референса
  const tankX=330-((offset*.08)%560);
  ctx.fillStyle="#aaa79e";
  ctx.fillRect(tankX+12,455,5,35);ctx.fillRect(tankX+48,455,5,35);
  ctx.fillRect(tankX+8,450,50,5);
  ctx.fillRect(tankX+8,430,50,24);
  ctx.beginPath();ctx.arc(tankX+33,430,25,Math.PI,0);ctx.fill();

  // Вертикальная вывеска с японскими знаками на одном из домов
  ctx.fillStyle="#f4f1e8";ctx.fillRect(tankX-72,555,25,112);
  ctx.strokeStyle="#77746c";ctx.lineWidth=2;ctx.strokeRect(tankX-72,555,25,112);
  ctx.fillStyle="#393936";ctx.textAlign="center";ctx.font='16px serif';
  ctx.fillText("む",tankX-59,580);ctx.fillText("ち",tankX-59,605);ctx.fillText("ね",tankX-59,630);ctx.fillText("こ",tankX-59,654);

  // Нижний дальний силуэт улицы
  ctx.fillStyle="#d0cdc3";ctx.fillRect(0,818,W,H-818);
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