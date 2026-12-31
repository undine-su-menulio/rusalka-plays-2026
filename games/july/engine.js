/* Deterministic fixed-step game model; no DOM, sound or external dependencies. */
(() => {
  'use strict';
  const W=1200,H=675,FLOOR=614,HIT=516,R=18;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  class Rally {
    constructor(random=Math.random) {
      this.random=random;
      this.elapsed=0;this.hits=0;this.streak=0;this.best=0;this.drops=0;
      this.left={x:235,pulse:0,moving:0};this.right={x:960,pulse:0,moving:0};
      this.ball={x:275,y:200,vx:0,vy:0,angle:0};
      this.expected='left';this.serveDelay=.9;this.done=false;this.event='serve';
    }
    get progress(){return this.elapsed/60;}
    get gravity(){return 620+170*this.progress;}
    get remaining(){return Math.max(0,60-this.elapsed);}
    get radius(){return R;}
    get hitRadius(){return 73-15*this.progress;}
    hand(side){return this[side].x+(side==='left' ? 34 : -34);}
    intercept(){
      const b=this.ball,g=this.gravity;
      const discriminant=b.vy*b.vy+2*g*(HIT-b.y);
      if(discriminant<0)return b.x;
      const t=(-b.vy+Math.sqrt(discriminant))/g;
      return b.x+b.vx*Math.max(0,t);
    }
    serve(){
      this.ball={x:this.hand('left'),y:200,vx:0,vy:0,angle:0};
      this.expected='left';this.serveDelay=.9;this.event='serve';
    }
    returnBall(side){
      const p=this.progress,other=side==='left' ? 'right' : 'left';
      const flight=1.65-.55*p;
      const spread=70+130*p;
      const target=side==='left' ? 770+this.random()*295
        : clamp(this.hand('left')+(this.random()*2-1)*spread,140,510);
      this.ball.y=HIT;
      this.ball.vx=(target-this.ball.x)/flight;
      this.ball.vy=-this.gravity*flight/2;
      this.expected=other;
      this[side].pulse=1;
      this.hits++;this.streak++;this.best=Math.max(this.best,this.streak);
      this.event='hit';
    }
    step(dt,input={}){
      if(this.done)return;
      dt=Math.min(dt,this.remaining);
      this.elapsed=Math.min(60,this.elapsed+dt);this.event=null;
      if(this.elapsed>=60){this.done=true;this.event='finish';return;}
      const player=this.left,oldX=player.x;
      if(input.direction)player.x+=Math.sign(input.direction)*590*dt;
      else if(Number.isFinite(input.target))player.x+=clamp(input.target-player.x,-590*dt,590*dt);
      player.x=clamp(player.x,80,520);player.moving=(player.x-oldX)/dt || 0;
      this.left.pulse=Math.max(0,this.left.pulse-dt*4);this.right.pulse=Math.max(0,this.right.pulse-dt*4);
      const aiTarget=this.expected==='right' ? clamp(this.intercept()+34,700,1120) : 945;
      const oldAI=this.right.x;
      this.right.x+=clamp(aiTarget-this.right.x,-680*dt,680*dt);
      this.right.moving=(this.right.x-oldAI)/dt || 0;
      if(this.serveDelay>0){
        this.serveDelay=Math.max(0,this.serveDelay-dt);
        this.ball.x=this.hand('left');return;
      }
      const b=this.ball,previousY=b.y,previousX=b.x;
      b.vy+=this.gravity*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.angle+=b.vx*dt/100;
      if(b.vy>0 && previousY<=HIT && b.y>=HIT){
        const x=previousX+(b.x-previousX)*(HIT-previousY)/(b.y-previousY);
        if(Math.abs(x-this.hand(this.expected))<=this.hitRadius){
          b.x=x;this.returnBall(this.expected);
        }
      }
      if(b.y+R>=FLOOR || b.x<-R || b.x>W+R){
        this.drops++;this.streak=0;this.serve();this.event='drop';
      }
    }
  }
  window.JulyEngine={Rally,W,H,FLOOR,HIT};
})();
