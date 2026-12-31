import Phaser from 'phaser';
import {afterDamage, hitPoints, isPassable, movementSpeed, pickEnemy, rageGain, spawnInterval, waveSize, type EnemyKind, type ObstacleKind} from './balance';

const W = 420, H = 740, CX = W / 2, HORIZON = 163, BOTTOM = 758, HERO_Z = .88;
const C = {sky:0x090e20,sky2:0x311c49, road:0x252b40,shoulder:0x10172b,edge:0xe459ca,cyan:0x43e7ef,
  pink:0xff58d5, white:0xf7f5ff, dim:0x9298b3, mint:0x9cddae, dark:0x0a0e19,red:0xff626d, gold:0xffc77b};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const rand=(min:number,max:number)=>min+Math.random()*(max-min);
const roadHalf=(z:number)=>53+200*Math.pow(clamp(z,0,1.2),1.17);
const proj=(x:number,z:number)=>({x:CX + x * roadHalf(z)*.84,y:HORIZON+(BOTTOM-HORIZON)*Math.pow(clamp(z,0,1.2),1.32),s:.3+1.67*Math.pow(Math.max(0,z),1.5)});

type Mode='survival'|'sprint';
type Hazard = {id:number; kind:'enemy'|'car'|'block'|'barrel'; enemy?:EnemyKind;x:number;z:number;hp:number;dead:boolean;anim:number};
type Spark = {x:number;y:number;vx:number;vy:number;time:number;max:number;color:number;size:number};
type Trace = {x1:number;y1:number;x2:number;y2:number;ttl:number;color:number};

class NeonRaveScene extends Phaser.Scene {
  private bg!:Phaser.GameObjects.Graphics;
  private road!:Phaser.GameObjects.Graphics;
  private world!:Phaser.GameObjects.Graphics;
  private fx!:Phaser.GameObjects.Graphics;
  private ui!:Phaser.GameObjects.Graphics;
  private hud!:Phaser.GameObjects.Text;
  private subHud!:Phaser.GameObjects.Text;
  private hud2!:Phaser.GameObjects.Text;
  private overlay!:Phaser.GameObjects.Container;
  private rageControl!:Phaser.GameObjects.Container;
  private rageButton!:Phaser.GameObjects.Rectangle;
  private rageLabel!:Phaser.GameObjects.Text;
  private cursors!:Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!:Record<string,Phaser.Input.Keyboard.Key>;
  private mode:Mode='survival';
  private phase:'menu'|'playing'|'ended'='menu';
  private hazards:Hazard[]=[];
  private sparks:Spark[]=[];
  private traces:Trace[]=[];
  private heroX=0;private targetX=0;private seconds=0;private spawnWait=0;private shootWait=0;
  private id=0;private points=0;private killed=0;private combo=0;private bestCombo=0;private hearts=3;
  private rage=0;private rageTime=0;private scoreAnim=0;private lastHurt=-10;
  private city:{x:number;w:number;h:number;shade:number;seed:number}[]=[];
  private particlesVisible=true;
  constructor(){super({key:'NeonRave'});}
  create():void {
    this.cameras.main.setBackgroundColor(C.sky);
    this.bg=this.add.graphics();this.road=this.add.graphics();this.world=this.add.graphics();this.fx=this.add.graphics();this.ui=this.add.graphics();
    this.hud=this.add.text(16,14,'',{fontFamily:'Arial,sans-serif',fontSize:'21px',fontStyle:'bold',color:'#fff'}).setDepth(30);
    this.subHud=this.add.text(16,42,'',{fontFamily:'Arial,sans-serif',fontSize:'12px',color:'#a9b2c9'}).setDepth(30);
    this.hud2=this.add.text(404,19,'',{fontFamily:'Arial,sans-serif',fontSize:'14px',fontStyle:'bold',color:'#f5f0ff'}).setOrigin(1,0).setDepth(30);
    this.makeRageButton();
    this.city=Array.from({length:36},(_,i)=>({x:i*18-80,w:rand(14,34),h:rand(27,116),shade:i%3,seed:i}));
    this.cursors=this.input.keyboard!.createCursorKeys();
    this.keys=this.input.keyboard!.addKeys('A,D,SPACE,ENTER') as Record<string,Phaser.Input.Keyboard.Key>;
    this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>this.pointerMove(p));
    this.input.on('pointermove',(p:Phaser.Input.Pointer)=>{if(p.isDown)this.pointerMove(p);});
    this.input.keyboard!.on('keydown-SPACE',()=>{if(this.phase==='playing')this.triggerRage();});
    this.createMenu();
    this.drawScene();
  }
  private pointerMove(p:Phaser.Input.Pointer):void {
    if(this.phase!=='playing' || p.y<110) return;
    this.targetX=clamp((p.x-CX)/195,-.86,.86);
  }
  private text(x:number,y:number,value:string,size:number,color='#fff',bold=false):Phaser.GameObjects.Text {
    return this.add.text(x,y,value,{fontFamily:'Arial,sans-serif',fontSize:`${size}px`,fontStyle:bold?'bold':'normal',color,align:'center'});
  }
  private menuButton(y:number,label:string,action:()=>void):void {
    const b=this.add.rectangle(0,y,292,54,0x21263e).setStrokeStyle(2,C.pink).setInteractive({useHandCursor:true});
    const txt=this.text(0,y,label,16,'#ffffff',true).setOrigin(.5);
    b.on('pointerover',()=>b.setFillStyle(0x402047));b.on('pointerout',()=>b.setFillStyle(0x21263e));
    b.on('pointerdown',(_p:Phaser.Input.Pointer,_localX:number,_localY:number,event:Phaser.Types.Input.EventData)=>{event.stopPropagation();action();});
    this.overlay.add([b,txt]);
  }
  private createMenu():void {
    this.phase='menu';this.rageControl.setVisible(false);
    this.overlay=this.add.container(CX,345).setDepth(55);
    const shade=this.add.rectangle(0,40,342,338,0x080b18,.94).setStrokeStyle(1,0x7f3d9c);
    this.overlay.add(shade);
    this.overlay.add(this.text(0,-111,'NEON / RAVE',31,'#f85fd8',true).setOrigin(.5));
    this.overlay.add(this.text(0,-69,'ZOMBIE RUN · FIRST PLAYABLE',11,'#a3b9c8',true).setOrigin(.5));
    this.menuButton(6,'∞  SURVIVAL',()=>this.begin('survival'));
    this.menuButton(76,'◷  120 SEC RUSH',()=>this.begin('sprint'));
    this.overlay.add(this.text(0,139,'DRAG TO DODGE · AUTO FIRE · RAGE = SPACE',10,'#aab1c6').setOrigin(.5));
  }
  private makeRageButton():void {
    this.rageControl=this.add.container(338,658).setDepth(40);
    this.rageButton=this.add.rectangle(0,0,134,61,0x2c2744).setStrokeStyle(2,C.pink);
    this.rageButton.setInteractive({useHandCursor:true});
    this.rageButton.on('pointerdown',(_p:Phaser.Input.Pointer,_localX:number,_localY:number,event:Phaser.Types.Input.EventData)=>{event.stopPropagation();this.triggerRage();});
    this.rageLabel=this.text(0,-6,'RAGE',18,'#ffb3ef',true).setOrigin(.5);
    const hint=this.text(0,17,'CHARGE FIRST',10,'#d2b5d2',true).setOrigin(.5);
    this.rageControl.add([this.rageButton,this.rageLabel,hint]);
    this.rageControl.setVisible(false);
  }
  private begin(mode:Mode):void {
    this.overlay?.destroy();this.phase='playing';this.mode=mode;this.rageControl.setVisible(true);
    this.hazards=[];this.sparks=[];this.traces=[];this.id=0;this.heroX=0;this.targetX=0;
    this.seconds=0;this.spawnWait=1;this.shootWait=.3;this.points=0;this.killed=0;
    this.combo=0;this.bestCombo=0;this.hearts=3;this.rage=0;this.rageTime=0;this.scoreAnim=0;this.lastHurt=-10;
    this.createWave(3);
  }
  private createWave(count:number):void {
    const slots=[-.84,-.64,-.43,-.21,0,.21,.43,.64,.84];
    // Always keep at least one continuous corridor around fixed barriers.
    const obstacleCount=Math.random()<.65?1:2;
    const blocked:number[]=[];
    for(let j=0;j<obstacleCount;j++){
      const available=slots.filter(x=>blocked.every(b=>Math.abs(b-x)>.31));
      const x=available[Math.floor(Math.random()*available.length)] ?? .84;
      if(isPassable([...blocked,x]))blocked.push(x);
    }
    for(const x of blocked){
      const kind:Hazard['kind']=Math.random()<.2?'barrel':Math.random()<.55?'car':'block';
      this.hazards.push({id:++this.id,kind,x,z:-.12-Math.random()*.03,hp:kind==='barrel'?1:99,dead:false,anim:rand(0,7)});
    }
    let positions=Array.from({length:count},()=>rand(-.86,.86)).sort((a,b)=>a-b);
    // Groups are dense visually, but never materialize an unpassable full-width wall.
    const hole=rand(-.75,.75);
    positions=positions.map(x=>Math.abs(x-hole)<.21?clamp(x+(x>hole?.27:-.27),-.89,.89):x);
    for(let i=0;i<positions.length;i++){
      const enemy=pickEnemy(this.seconds,Math.random());
      this.hazards.push({id:++this.id,kind:'enemy',enemy,x:positions[i],z:-.2-rand(0,.38)-(i%3)*.06,hp:hitPoints(enemy),dead:false,anim:rand(0,7)});
    }
    if(this.hazards.length>82)this.hazards=this.hazards.filter(o=>!o.dead).slice(-82);
  }
  private emit(x:number,y:number,color:number,n=6):void {
    for(let i=0;i<n;i++)this.sparks.push({x,y,vx:rand(-95,95),vy:rand(-135,35),time:rand(.19,.48),max:.5,size:rand(1.6,4.4),color});
    if(this.sparks.length>100)this.sparks.splice(0,this.sparks.length-100);
  }
  private damage():void {
    if(this.rageTime>0 || this.seconds-this.lastHurt<.85)return;
    this.lastHurt=this.seconds;this.hearts--;this.combo=0;this.rage=afterDamage(this.rage);
    this.cameras.main.shake(85,.0023);this.emit(proj(this.heroX,HERO_Z).x,613,C.red,12);
    if(this.hearts<=0)this.finish();
  }
  private impact(h:Hazard,damage=1):void {
    if(h.dead)return;h.hp-=damage;
    const p=proj(h.x,h.z);this.emit(p.x,p.y-24*p.s,h.enemy==='brute'?C.gold:C.mint,h.kind==='enemy'?4:2);
    if(h.hp>0)return;
    h.dead=true;
    if(h.kind==='barrel'){
      this.emit(p.x,p.y-15*p.s,C.gold,24);
      this.cameras.main.shake(90,.0015);
      for(const v of this.hazards)if(v!==h&&!v.dead&&Math.abs(v.z-h.z)<.15&&Math.abs(v.x-h.x)<.42){if(v.kind==='enemy')this.impact(v,10);}
      return;
    }
    if(h.kind==='enemy'){
      this.killed++;this.combo++;this.bestCombo=Math.max(this.bestCombo,this.combo);
      this.points+=10+Math.min(20,this.combo)*2+(this.rageTime>0?20:0);
      if(this.rageTime<=0)this.rage=clamp(this.rage+rageGain(h.enemy!,this.combo),0,100);
    }
  }
  private shoot():void {
    const rage=this.rageTime>0;
    const target=this.hazards.filter(h=>!h.dead&&(h.kind==='enemy'||h.kind==='barrel')&&h.z>0.08&&h.z<HERO_Z-.11&&(rage||Math.abs(h.x-this.heroX)<.25))
      .sort((a,b)=>b.z-a.z)[0];
    if(!target)return;
    const p=proj(target.x,target.z);const muzzle=proj(this.heroX,HERO_Z);
    this.traces.push({x1:muzzle.x+20,y1:muzzle.y-78,x2:p.x,y2:p.y-27*p.s,ttl:.105,color:rage?C.pink:C.gold});
    this.impact(target,rage?4:1);
    if(rage){
      for(const h of this.hazards){if(h!==target&&!h.dead&&h.kind==='enemy'&&h.z>.20&&h.z<HERO_Z-.1&&Math.random()<.45){this.impact(h,3);}}
    }
    if(this.traces.length>32)this.traces.splice(0,this.traces.length-32);
  }
  private triggerRage():void {
    if(this.phase!=='playing'||this.rage<100||this.rageTime>0)return;
    this.rage=0;this.rageTime=7;this.cameras.main.flash(160,230,55,215,false);
  }
  private finish():void {
    if(this.phase!=='playing')return;
    this.phase='ended';this.rageControl.setVisible(false);
    const key=`neon-rave-best-${this.mode}`;let best=this.points;
    try{best=Math.max(best,Number(localStorage.getItem(key))||0);localStorage.setItem(key,String(best));}catch{/* localStorage may be blocked */}
    this.overlay=this.add.container(CX,355).setDepth(55);
    this.overlay.add(this.add.rectangle(0,0,330,310,0x080c19,.96).setStrokeStyle(2,C.pink));
    this.overlay.add(this.text(0,-107,this.mode==='sprint'?'TIME UP':'RUN OVER',28,'#f984dd',true).setOrigin(.5));
    this.overlay.add(this.text(0,-53,`SCORE   ${this.points}`,22,'#ffffff',true).setOrigin(.5));
    this.overlay.add(this.text(0,-15,`BEST   ${best}  ·  KILLS  ${this.killed}`,13,'#b9cadd').setOrigin(.5));
    this.menuButton(69,'RUN AGAIN',()=>this.begin(this.mode));
  }
  update(_time:number,delta:number):void {
    const dt=Math.min(.04,delta/1000);
    if(this.phase==='playing'){
      this.seconds+=dt;
      if(this.mode==='sprint'&&this.seconds>=120){this.finish();}
      if(this.phase==='playing'){
        if(this.cursors.left.isDown||this.keys.A.isDown)this.targetX-=dt*1.4;
        if(this.cursors.right.isDown||this.keys.D.isDown)this.targetX+=dt*1.4;
        this.targetX=clamp(this.targetX,-.86,.86);
        this.heroX=Phaser.Math.Linear(this.heroX,this.targetX,Math.min(1,dt*12));
        this.spawnWait-=dt;this.shootWait-=dt;
        if(this.spawnWait<=0){this.spawnWait=spawnInterval(this.seconds);this.createWave(waveSize(this.seconds));}
        if(this.rageTime>0)this.rageTime=Math.max(0,this.rageTime-dt);
        if(this.shootWait<=0){this.shootWait=this.rageTime>0?.075:.16;this.shoot();}
        for(const h of this.hazards){
          if(h.dead)continue;
          h.z+=movementSpeed(this.seconds)*dt*(h.enemy==='runner'?1.3:1);
          if(h.z>=HERO_Z){
            if(Math.abs(h.x-this.heroX)<(h.kind==='enemy'?.16:h.kind==='barrel'?.13:.24))this.damage();
            h.dead=true;
          }
        }
        this.hazards=this.hazards.filter(h=>!h.dead&&h.z<1.08);
        this.points+=dt*.8;
      }
    }
    for(const s of this.sparks){s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=180*dt;s.time-=dt;}
    this.sparks=this.sparks.filter(s=>s.time>0);
    for(const t of this.traces)t.ttl-=dt;
    this.traces=this.traces.filter(t=>t.ttl>0);
    this.drawScene();
  }
  private drawScene():void {
    this.bg.clear();this.road.clear();this.world.clear();this.fx.clear();this.ui.clear();
    this.drawBackground();this.drawRoad();
    this.hazards.sort((a,b)=>a.z-b.z).forEach(h=>{if(h.z>0&&!h.dead)this.drawHazard(h);});
    if(this.rageTime>0)this.drawSpeakers();
    this.drawPlayer();this.drawEffects();this.drawHud();
  }
  private drawBackground():void {
    const g=this.bg;
    g.fillStyle(C.sky);g.fillRect(0,0,W,H);
    for(let i=0;i<22;i++){g.fillStyle(i%2?0x161b35:0x211a39,.45+i*.023);g.fillRect(0,Math.round(i*8),W,9);}
    g.fillStyle(0xae43ae,.12);g.fillEllipse(CX,HORIZON,340,100);
    // Geometry-only skyline; no heavy filters, shaders or texture downloads.
    for(const b of this.city){
      g.fillStyle(b.shade===0?0x131b2d:b.shade===1?0x192039:0x152335,.92);
      g.fillRect(b.x,HORIZON-b.h,b.w,b.h);
      for(let y=HORIZON-b.h+12;y<HORIZON-6;y+=13){
        if((Math.floor(y+b.seed*3)%5)!==0){g.fillStyle((b.seed+y)%3===0?C.pink:C.cyan,.3);g.fillRect(b.x+5,y,3,5);}
      }
      if(b.seed%6===0){g.lineStyle(2,C.pink,.36);g.lineBetween(b.x,HORIZON-b.h,b.x+b.w,HORIZON-b.h);}
    }
    g.fillStyle(0x111b2b);g.fillRect(0,HORIZON,W,H-HORIZON);
    const fog=this.rageTime>0?C.pink:C.cyan;
    g.fillStyle(fog,this.rageTime>0?.1:.035);g.fillRect(0,HORIZON-15,W,70);
  }
  private drawRoad():void {
    const g=this.road;
    const halfTop=roadHalf(0),halfBottom=roadHalf(1.04);
    g.fillStyle(0x0e1326);g.fillTriangle(CX-halfTop-15,HORIZON,CX-halfBottom-18,H,CX+halfBottom+18,H);
    g.fillTriangle(CX-halfTop-15,HORIZON,CX+halfTop+15,HORIZON,CX+halfBottom+18,H);
    g.fillStyle(C.road);g.fillTriangle(CX-halfTop,HORIZON,CX-halfBottom,H,CX+halfBottom,H);
    g.fillTriangle(CX-halfTop,HORIZON,CX+halfTop,HORIZON,CX+halfBottom,H);
    g.lineStyle(3,C.pink,.78);g.lineBetween(CX-halfTop,HORIZON,CX-halfBottom,H);g.lineBetween(CX+halfTop,HORIZON,CX+halfBottom,H);
    // Moving road markings and stylized wet-asphalt reflections.
    for(let k=0;k<12;k++){
      const z=((k/12)+(this.seconds*.20)%1)%1;
      const a=proj(0,z),b=proj(0,Math.min(1.03,z+.048));
      g.lineStyle(1+z*3,C.cyan,.26+z*.35);g.lineBetween(a.x-3-z*19,a.y,b.x-3-z*21,b.y);
      g.lineBetween(a.x+3+z*19,a.y,b.x+3+z*21,b.y);
    }
    for(let k=0;k<20;k++){
      const z=((k/20)+this.seconds*.10)%1;
      const p=proj(Math.sin(k*2.2)*.74,z);
      g.fillStyle(k%3===0?C.pink:C.cyan,.05+z*.10);g.fillRect(p.x,p.y,5+z*28,1+z*2);
    }
    // Perspective roadside posts.
    for(let i=0;i<9;i++)for(const side of [-1,1]){
      const z=((i/9)+this.seconds*.17)%1,p=proj(side*1.04,z);
      g.lineStyle(2+z*3,C.cyan,.37+z*.48);g.lineBetween(p.x,p.y,p.x,p.y-6-29*z);
      g.fillStyle(C.pink,.65);g.fillRect(p.x-2,p.y-9-30*z,4+z*3,3+z*3);
    }
  }
  private drawHazard(h:Hazard):void {
    const g=this.world,p=proj(h.x,h.z),s=p.s;
    if(p.y < HORIZON-20 || p.y>H+30)return;
    g.fillStyle(0x080c13,.48);g.fillEllipse(p.x,p.y,24*s,8*s);
    if(h.kind==='enemy')return this.drawZombie(h,g,p.x,p.y,s);
    if(h.kind==='barrel'){
      g.fillStyle(0x421f37);g.fillRoundedRect(p.x-12*s,p.y-32*s,24*s,32*s,3*s);
      g.fillStyle(C.red);g.fillRect(p.x-12*s,p.y-30*s,24*s,6*s);
      g.fillStyle(C.gold);g.fillRect(p.x-10*s,p.y-20*s,20*s,5*s);
      g.lineStyle(2*s,C.pink,.5);g.strokeRect(p.x-12*s,p.y-32*s,24*s,32*s);return;
    }
    if(h.kind==='block'){
      g.fillStyle(0x50576b);g.fillRoundedRect(p.x-25*s,p.y-27*s,50*s,28*s,3*s);
      g.fillStyle(0xaeb0b6);g.fillRect(p.x-23*s,p.y-25*s,46*s,5*s);
      for(let i=0;i<3;i++){g.fillStyle(C.gold);g.fillRect(p.x+(-18+i*16)*s,p.y-17*s,8*s,7*s);}return;
    }
    // Broken hatchback: readable even at a small 2.5D scale.
    g.fillStyle(0x10131f);g.fillRoundedRect(p.x-24*s,p.y-18*s,48*s,17*s,5*s);
    g.fillStyle(0x7f879b);g.fillRoundedRect(p.x-21*s,p.y-39*s,42*s,23*s,6*s);
    g.fillStyle(0x202c40);g.fillRoundedRect(p.x-16*s,p.y-35*s,32*s,15*s,2*s);
    g.fillStyle(C.red);g.fillRect(p.x-21*s,p.y-17*s,8*s,4*s);g.fillRect(p.x+13*s,p.y-17*s,8*s,4*s);
    g.fillStyle(0x0b0d15);g.fillRect(p.x-19*s,p.y-5*s,10*s,8*s);g.fillRect(p.x+9*s,p.y-5*s,10*s,8*s);
  }
  private drawZombie(h:Hazard,g:Phaser.GameObjects.Graphics,x:number,y:number,s:number):void {
    const brute=h.enemy==='brute',runner=h.enemy==='runner';
    const v=(brute?1.27:runner?.88:1)*s;
    const stride=Math.sin(this.seconds*(runner?15:10)+h.anim)*5;
    g.lineStyle(5*v,0x3a4650);g.lineBetween(x-6*v,y-20*v,x-8*v+stride*v,y);
    g.lineBetween(x+6*v,y-20*v,x+8*v-stride*v,y);
    g.fillStyle(brute?0x66495c:runner?0x4a4756:0x3b665e);
    g.fillRoundedRect(x-12*v,y-52*v,24*v,32*v,3*v);
    g.lineStyle(5*v,C.mint,.86);g.lineBetween(x-11*v,y-46*v,x-18*v,y-29*v+stride);
    g.lineBetween(x+11*v,y-46*v,x+18*v,y-29*v-stride);
    g.fillStyle(brute?0x9fb58c:runner?0xc4d1a0:C.mint);
    g.fillCircle(x,y-65*v,11*v);
    g.fillStyle(C.red);g.fillRect(x-6*v,y-67*v,4*v,2.5*v);g.fillRect(x+3*v,y-67*v,4*v,2.5*v);
    if(brute){g.lineStyle(3*v,C.gold,.6);g.strokeRoundedRect(x-13*v,y-53*v,26*v,35*v,5*v);}
  }
  private drawPlayer():void {
    const g=this.world,p=proj(this.heroX,HERO_Z),x=p.x,y=650;
    const run=Math.sin(this.seconds*15),s=1.22;
    g.fillStyle(0x05070e,.7);g.fillEllipse(x,y+16,54,14);
    // Slim athletic silhouette, dark high-waist jeans, boots, black top and ponytail.
    g.lineStyle(11,0x181c2b);g.lineBetween(x-10,y-31,x-11-run*7,y+10);
    g.lineBetween(x+10,y-31,x+12+run*7,y+10);
    g.lineStyle(8,0x343954);g.lineBetween(x-10,y-30,x-11-run*6,y+1);
    g.lineBetween(x+10,y-30,x+12+run*6,y+1);
    g.fillStyle(0x151821);g.fillRoundedRect(x-18,y-82,36,47,11);
    g.fillStyle(0x30334b);g.fillRoundedRect(x-14,y-43,28,21,9);
    g.fillStyle(0x252938);g.fillRoundedRect(x-17,y-83,34,36,9);
    g.lineStyle(6,0xd4a696);g.lineBetween(x-17,y-75,x-25,y-48-run*2);
    g.lineBetween(x+17,y-75,x+22,y-54+run*2);
    g.fillStyle(0xd6a898);g.fillEllipse(x,y-103,28,33);
    g.fillStyle(0x17121f);g.fillEllipse(x,y-115,34,18);
    g.lineStyle(8,0x1c1523);g.lineBetween(x+9,y-119,x+21+Math.sin(this.seconds*10)*7,y-90);
    g.fillStyle(C.pink,.7);g.fillRect(x-18,y-82,4,18);
    g.lineStyle(7,0x151a26);g.lineBetween(x+18,y-69,x+51,y-96);
    g.lineStyle(4,0x58647b);g.lineBetween(x+45,y-96,x+65,y-102);
    if(this.rageTime>0){g.lineStyle(3,C.pink,.35+.2*Math.sin(this.seconds*19));g.strokeEllipse(x,y-60,78,137);}
    if(this.seconds-this.lastHurt<.3){g.fillStyle(C.red,.15);g.fillEllipse(x,y-70,72,160);}
  }
  private drawSpeakers():void {
    const g=this.fx;
    for(let i=0;i<3;i++)for(const sign of [-1,1]){
      const z=.27+i*.27,p=proj(sign*1.23,z),s=.58+z*.75;
      g.fillStyle(0x110e22,.98);g.fillRoundedRect(p.x-20*s,p.y-75*s,40*s,76*s,4*s);
      g.lineStyle(2*s,C.pink,.9);g.strokeRoundedRect(p.x-20*s,p.y-75*s,40*s,76*s,4*s);
      const beat=1+Math.sin(this.seconds*18+i*2)*.16;
      g.fillStyle(0x341248);g.fillCircle(p.x,p.y-22*s,17*s*beat);
      g.lineStyle(3*s,C.pink,.9);g.strokeCircle(p.x,p.y-22*s,17*s*beat);
      g.fillStyle(C.cyan,.8);g.fillCircle(p.x,p.y-58*s,7*s);
    }
    g.fillStyle(C.pink,.045);g.fillRect(0,HORIZON,W,H-HORIZON);
  }
  private drawEffects():void {
    const g=this.fx;
    for(const t of this.traces){g.lineStyle(t.color===C.pink?3:2,t.color,Math.min(1,t.ttl*9));g.lineBetween(t.x1,t.y1,t.x2,t.y2);}
    for(const p of this.sparks){g.fillStyle(p.color,clamp(p.time/p.max,0,1));g.fillCircle(p.x,p.y,p.size);}
  }
  private drawHud():void {
    const g=this.ui;
    g.fillStyle(0x070b18,.91);g.fillRect(0,0,W,95);
    g.lineStyle(1,C.pink,.45);g.lineBetween(0,95,W,95);
    this.hud.setText(`${Math.floor(this.points).toLocaleString('en-US')}`);
    this.subHud.setText(`SCORE  ·  KILLS ${this.killed}  ·  COMBO ${this.combo}`);
    this.hud2.setText(this.mode==='sprint'?`${Math.max(0,120-this.seconds).toFixed(1)}s`:`${Math.floor(this.seconds)}s  ∞`);
    for(let i=0;i<3;i++){g.fillStyle(i<this.hearts?C.red:0x3c3e51);g.fillCircle(326+i*25,72,6.5);}
    g.fillStyle(0x293247);g.fillRoundedRect(16,76,180,8,4);
    g.fillStyle(this.rageTime>0?C.gold:C.pink,.95);g.fillRoundedRect(16,76,180*(this.rageTime>0?this.rageTime/7:this.rage/100),8,4);
    if(this.phase==='playing'){
      this.rageButton.setFillStyle(this.rage>=100||this.rageTime>0?0x7f277e:0x29283e);
      this.rageLabel.setText(this.rageTime>0?`RAGE ${this.rageTime.toFixed(1)}`:this.rage>=100?'RAGE READY':'RAGE');
    }
  }
}

const game=new Phaser.Game({
  type:Phaser.AUTO,
  parent:'game',
  backgroundColor:'#070b15',
  width:W,height:H,
  scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},
  render:{antialias:true,pixelArt:false},
  fps:{target:60,forceSetTimeOut:false},
  input:{activePointers:2},
  scene:[NeonRaveScene]
});
