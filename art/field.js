/* Atlas coordinates belong to the approved field art. World units are metres. */
(() => {
  'use strict';
  const {each, layers, zone, random, ores, clamp, END, LIMIT} = Mine;
  const crops = [
    [69,154,286,258], [355,149,355,246], [710,170,335,225], [1130,135,289,290], [1419,159,302,239],
    [68,517,264,239], [460,495,234,244], [790,508,219,229], [1113,513,306,224], [1419,489,273,283]
  ];
  const texture = (w,h) => {
    const tile=document.createElement('canvas');
    tile.width=w;
    tile.height=h;
    return tile;
  };
  function load(name) {
    const img = new Image();
    img.src='assets/field/depth-zero-'+name+'-runtime-atlas.png';
    return img;
  }
  const rock=load('terrain'), ore=load('ores'), vein=load('vein-connectors');
  const ready=Promise.all([rock.decode(),ore.decode(),vein.decode()]);
  function drawOre(ctx,id,x,y,size,rot=0) {
    const [sx,sy,w,h]=crops[id];
    const scale=size/Math.max(w,h);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(rot);
    ctx.drawImage(ore,sx,sy,w,h,-w*scale/2,-h*scale/2,w*scale,h*scale);
    ctx.restore();
  }
  function connect(c,id,x,y,xx,yy,scale) {
    const d=Math.hypot(xx-x,yy-y);
    c.save();
    c.translate(x,y);
    c.rotate(Math.atan2(yy-y,xx-x));
    // One arm from each end meets at a straight, matched port.
    for(let i=0;i<2;i++) {
      c.drawImage(vein,id%5*512+298,Math.floor(id/5)*512+169,214,174,
        0,-scale*.22,d*.5+.5,scale*.44);
      c.translate(d,0);
      c.scale(-1,1);
    }
    c.restore();
  }
  function rockPattern(c,id,width) {
    const img=texture(width*2,width*2), g=img.getContext('2d');
    for(let i=0;i<4;i++){
      g.setTransform(i&1?-1:1,0,0,i&2?-1:1,i&1?width*2:0,i&2?width*2:0);
      g.drawImage(rock,id%3*512,Math.floor(id/3)*512,512,512,0,0,width,width);
    }
    return c.createPattern(img,'repeat');
  }
  function glow(c,x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=g;
    c.fillRect(x-r,y-r,2*r,2*r);
  }
  function ridge(x) {
    const q=Math.max(0, Math.abs(x)-275);
    return Math.min(q*.13,1)*(4*Math.sin(q*.043)+5*Math.sin(q*.009)+1.4*Math.cos(x*.177));
  }
  function makeRim(w) {
    const rim=texture(w,60), g=rim.getContext('2d'), rand=random(176);
    g.translate(w/2,24);
    for(let j=0;j<3;j++){
      g.beginPath();
      g.moveTo(-w/2,12);
      for(let x=-w/2;x<=w/2+2;x+=2) {
        g.lineTo(x,ridge(x)+rand()*(j===0?10:4)+[6,1,-2][j]);
      }
      g.lineTo(w/2,12);
      g.fillStyle=['#311915','#502a1d','#191c1e'][j];
      g.fill();
    }
    for(let x=-w/2;x<w/2;x+=rand()*4+1) {
      if(Math.abs(x)<265) continue;
      const y=ridge(x);
      g.fillStyle=rand()>.6?'#715330':'#303127';
      g.beginPath();
      g.moveTo(x-3,y+1);
      g.lineTo(x+rand()*6-3,y-1-rand()*6);
      g.lineTo(x+2,y+2);
      g.fill();
    }
    return rim;
  }
  function field(canvas) {
    const c=canvas.getContext('2d',{alpha:false});
    let w,h,top,scale,ratio,sky,rim,station,patterns=[],mapX,mapY;
    let effects=[],points=[],hover=null,previous, t=0;
    const X=x=>mapX+x*scale, Y=y=>mapY+y*scale;
    function resize(detail) {
      w=canvas.clientWidth; h=canvas.clientHeight;
      ratio=detail?Math.min(window.devicePixelRatio || 1,2):1;
      canvas.width=Math.round(w*ratio);
      canvas.height=Math.round(h*ratio);
      c.setTransform(ratio,0,0,ratio,0,0);
      top=Math.round(h* (w<650 ? 0.43 : .45));
      station=clamp(Math.min(top/252,w/650),.56,1.52);
      scale=clamp(Math.min(w/82,h/79),5.65,11.8);
      sky=texture(Math.ceil(w*ratio),Math.ceil(top*ratio+16));
      const g=sky.getContext('2d');
      g.scale(ratio,ratio);
      drawValley(g,w,top+14,325);
      rim=makeRim(w+Math.ceil(LIMIT*scale)*2+4);
      patterns=[];
    }
    function pattern(i) {
      return patterns[i] ||= rockPattern(c,i,Math.round(scale*42));
    }
    function geology(r) {
      const low=-mapY/scale, high=(h-mapY)/scale;
      const a=Math.max(0,zone(low-12)), b=Math.min(5,zone(high+12));
      c.save();
      c.translate(mapX,mapY);
      const left=-mapX;
      for(let i=a;i<=b;i++){
        const edge=layers[i].from*scale;
        c.fillStyle=pattern(i);
        if(i===a && i!==5) {
          c.fillRect(left-1,-mapY-1,w+2,h+2);
          continue;
        }
        if(i===5) {
          const sz=Math.round(scale*42);
          c.save();
          c.translate(0,edge-sz*.5);
          c.fillRect(left-1,sz*.24,w+2,sz*.76);
          c.fillStyle='#10091b';
          c.fillRect(left-1,sz,w+2,h);
          c.restore();
          continue;
        }
        for(let band=0;band<4;band++) {
          c.beginPath();
          c.moveTo(left-1,edge+22*scale);
          for(let x=left-1;x<left+w+13;x+=12) {
            c.lineTo(x,edge+(band*1.6-2.4+1.6*Math.sin(x*.019+i)+.8*Math.sin(x*.043))*scale);
          }
          c.lineTo(left+w+12,edge+22*scale);
          c.globalAlpha=[.22,.37,.6,1][band];
          c.fill();
        }
        c.fillRect(left-1,edge+20*scale,w+2,h+2);
      }
      c.restore();
      c.fillStyle='#0c101c38';
      c.fillRect(0,0,w,h);
      if(r.from>0 && Y(r.from)>-5) {
        const y=Y(r.from);
        const tint=['','#ef9458','#75dfef','#c690ff','#ffba45'][zone(r.from)];
        const g=c.createLinearGradient(0,y-top,0,y);
        g.addColorStop(0,'#090f18');g.addColorStop(.65,'#212b36');g.addColorStop(1,'#0e1114');
        c.fillStyle=g;
        c.fillRect(0,0,w,y+4);
        c.save();
        c.globalAlpha=.35;
        c.translate(mapX,y);
        c.fillStyle=pattern(zone(r.from));
        c.fillRect(-mapX,-top,w,top);
        c.restore();
        glow(c,X(0),y-75,top,tint+'49');
        for(let side of [-1,1]){
          const x=X(0)+side*station*227;
          glow(c,x,y-top*.52,top*.46,tint+'32');
          c.fillStyle=tint+'53';
          c.font='700 '+Math.round(top*.30)+'px "Bahnschrift",sans-serif';
          c.textAlign='center';
          c.fillText('0'+(zone(r.from)+1),x,y-top*.47);
        }
        for(const k of [.83,.86,.92]){
          c.fillStyle='#0c131d';c.fillRect(0,y-top*k,w,k===.92?11:6);
          c.fillStyle='#607a883f';c.fillRect(0,y-top*k,w,1);
        }
        for(let x=X(0)%220-220;x<w+220;x+=220) {
          c.strokeStyle='#0e151d';c.lineWidth=3;
          c.beginPath();c.moveTo(x,y-top*.82);
          c.quadraticCurveTo(x+95,y-top*.56,x+220,y-top*.82);c.stroke();
          c.fillStyle=tint;c.fillRect(x-11,y-top*.83,22,3);
          glow(c,x,y-top*.81,39,tint+'54');
        }
        for(let x=X(0)%96-96;x<w+96;x+=96){
          c.strokeStyle='#11161ead'; c.lineWidth=7;
          c.strokeRect(x,y-130,96,132);
          c.beginPath(); c.moveTo(x,y-8);c.lineTo(x+96,y-138);c.stroke();
          glow(c,x,y-8,43,'#ffb03d48');
          c.fillStyle='#ffd470';c.fillRect(x-4,y-8,8,2);
        }
        glow(c,X(0),y-84,164,'#ffbe5b40');
      }
    }
    function surface(r,running) {
      const y=Y(r.from);
      if(y<-4) return;
      if(r.from===0){
        c.drawImage(sky,0,y-top,w,top+14);
        c.drawImage(rim,X(0)-rim.width/2,y-24);
      }
      drawStation(c,X(0),y,station,t,running);
    }
    function seam(r) {
      points=[];
      each(r,-mapY/scale-12,(h-mapY)/scale+8,p=>{
        const x=X(p.x), y=Y(p.y);
        if(x<-60||x>w+60) return;
        const size=p.size*(p.type<=1?4.7:4.15)*scale;
        points.push({p,x,y,size});
        glow(c,x,y,size*.92,p.type>=3?ores[p.type].color+'66':p.type===1?'#96beeb42':'#060712c0');
        if(p.prev && !p.prev.taken){
          connect(c,p.type,x,y,X(p.prev.x),Y(p.prev.y),size*(p.type===0 ? 0.85 : 1.13));
        }
      });
      for(const {p,x,y,size} of points) {
        const scatter=Math.sin(p.x*7+p.y)*.42;
        drawOre(c,p.type,x,y,size,(p.type===0?2.16-p.angle:0)+scatter);
        if(hover===p || (r.target===p && r.route!==1)) {
          c.beginPath();
          c.arc(x,y,size*.62,0,Math.PI*2);
          c.lineWidth=1.6;
          c.strokeStyle='#fff4cdb0';
          c.setLineDash([6,5]);c.stroke();c.setLineDash([]);
        }
      }
    }
    function shaft(r,px,py) {
      const trail=r.trail;
      c.beginPath();
      for(let i=trail.length-1;i>=0;i--){
        const p=trail[i];
        c.lineTo(X(p.x),Y(p.y));
        if(Y(p.y)<-55) break;
      }
      c.lineCap=c.lineJoin='round';
      for(const [width,color] of [[7.8,'#1a0e116e'],[7.25,'#4c352a'],[6.9,'#171315'],[5.6,'#090d14'],[.76,'#040a0f'],[.33,'#69747a']]){
        c.lineWidth=scale*width;c.strokeStyle=color;c.stroke();
      }
      for(let i=trail.length-1;i>=1;i--){
        const p=trail[i], last=trail[i-1];
        if(Y(p.y)<-30) break;
        if(Math.floor(p.y/11)!==Math.floor(last.y/11)) {
          const x=X(p.x), y=Y(p.y);
          c.save();
          c.translate(x,y);
          c.rotate(-Math.atan2(p.x-last.x,p.y-last.y));
          c.fillStyle='#323843';c.fillRect(-3.48*scale,-2,scale*6.96,5);
          for(const side of [-1,1]) {
            const bx=side*scale*3.1;
            c.fillStyle='#fdeaa1'; c.fillRect(bx-2,-2,4,3);
            glow(c,bx,0,14,'#ff9b334d');
          }
          c.restore();
        }
      }
      const reach=r.s.magnet*scale;
      c.strokeStyle='#ffeab96e';c.lineWidth=1;
      c.beginPath();
      c.arc(px,py,reach,0,Math.PI*2);
      c.setLineDash([2,5]);c.stroke();c.setLineDash([]);
      if(!r.cooldown && !r.ended) {
        const {combo}=Mine.scan(r);
        c.strokeStyle=combo?'#ffe383e8':'#85e8ff9d';
        c.lineWidth=combo?2:1;
        c.beginPath();
        c.arc(px,py,r.s.wave*scale,0,Math.PI*2);
        c.setLineDash([7,6]);c.stroke();c.setLineDash([]);
        c.fillStyle=combo?'#ffc94314':'#80ecff08'; c.fill();
      }
      glow(c,px,py+scale*3,scale*13,r.boost>0?'#62eaff8e':'#ffb23f79');
    }
    function ruler(r) {
      const narrow=w<650;
      c.save();
      c.font='600 '+(narrow?10:12)+'px "Bahnschrift",monospace';
      c.textBaseline='middle';
      const visibleTop=Math.max(0, -mapY/scale);
      for (let d=Math.max(r.from,Math.floor(visibleTop/2)*2);Y(d)<h && d<=END;d+=2){
        const y=Y(d), major=d%10===0;
        c.fillStyle=major?'#fff5d9bd':'#f1e9d76d';
        c.fillRect(0,y,major?16:6,major?1.5:1);
        if(major && (y>h*.25 || w>1800)) c.fillText(d+' м',21,y+1);
      }
      for(const l of layers.slice(1)) {
        const y=Y(l.from);
        if(l.from<=r.from || y<0 || y>h) continue;
        c.fillStyle='#ffc05480';c.fillRect(0,y,w,1);
        c.textAlign='right';
        c.fillStyle='#ffcf79';
        c.fillText(l.name.toUpperCase()+'   '+l.from+' М',w-18,y-13);
      }
      c.restore();
    }
    function fx(dt,reduce,numbers) {
      for (const e of effects) {
        e.age+=dt;
        const age=e.age/e.life;
        if(age>=1) continue;
        const x=X(e.x), y=Y(e.y);
        c.save();
        c.globalAlpha=1-age*age;
        if(e.kind==='pulse') {
          c.beginPath();
          c.arc(x,y,scale*e.radius*(reduce?1:1-(1-age)**3),0,Math.PI*2);
          c.lineWidth=2;
          c.strokeStyle=e.combo?'#ffcd53':'#89faff';c.stroke();
          c.fillStyle=e.combo?'#ffcd5322':'#aafaff20';c.fill();
        } else {
          if(!reduce) for(let j=0;j<8;j++){
            const a=j*2.39+e.x;
            c.fillStyle=j%2?ores[e.type].color:'#ffd59a';
            c.fillRect(x+Math.sin(a)*age*54,y+age*(Math.cos(a)*52-24)+age*age*60,4*(1-age),4*(1-age));
          }
          if(numbers && e.price) {
            const screenY=e.py-(reduce?0:age*34);
            c.font='bold 17px "Bahnschrift",Arial';c.lineWidth=3.5;
            c.strokeStyle='#191920';c.fillStyle='#ffdf88';c.textAlign='center';
            c.strokeText('+'+e.price,e.px,screenY);
            c.fillText('+'+e.price,e.px,screenY);
          }
        }
        c.restore();
      }
      effects=effects.filter(e=>e.age<e.life);
    }
    function breakthrough(x,y,time) {
      const rand=random(0xdada);
      const light=Math.sin(Math.PI*Math.min(time,1));
      c.save();
      c.globalCompositeOperation='lighter';
      glow(c,x,y,scale*(9+light*31),'#ff962183');
      c.globalAlpha=light;
      for(let j=0;j<20;j++){
        c.save();
        c.translate(x,y);
        c.rotate(rand()*Math.PI*2+time*.15);
        const length=scale*(12+rand()*39)*time;
        c.beginPath();
        c.moveTo(-scale*2,0);
        c.lineTo(0,length);
        c.lineTo(scale*2,0);
        c.fillStyle='#ffae372a';
        c.fill();
        c.restore();
      }
      for(let j=0;j<74;j++){
        const a=rand()*Math.PI*2,d=(8+rand()*26)*scale*time;
        const sz=rand()*3+1;
        c.fillStyle='#ffe993';
        c.fillRect(x+Math.cos(a)*d,y+Math.sin(a)*d+time*time*60,sz,sz);
      }
      c.restore();
    }
    function draw(r,dt,settings,level,finale=0) {
      const running=r.clock>0 || r.ended;
      if(r!==previous){effects=[];hover=null;previous=r;}
      t+=settings.reduce?0:dt;
      mapX=w/2-r.x*scale*(w>960 ? 0.84 : .99);
      mapY=top-r.y*scale;
      const px=X(r.x), py=Y(r.y);
      c.save();
      geology(r);
      seam(r);
      if(running) shaft(r,px,py);
      surface(r,running);
      const mix=clamp((r.y-r.from)/8,0,1);
      const size=(1-mix)*88*station+mix*(scale*6.8);
      drawRig(c,px,py-(1-mix)*44*station,size,-r.dx*.72,t,
        running&&!r.ended&&!settings.reduce ? (r.boost>0?1:.56) : 0,level);
      fx(dt,settings.reduce,settings.numbers);
      if(finale>0 && !settings.reduce) breakthrough(px,py,finale);
      const g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#010b2040'); g.addColorStop(.22,'#06101a00');
      g.addColorStop(.63,'#06091500');g.addColorStop(1,'#060b12ee');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      const v=c.createLinearGradient(0,0,w,0);
      v.addColorStop(0,'#05101d80');v.addColorStop(.26,'#08162200');
      v.addColorStop(.74,'#08162200');v.addColorStop(1,'#05101d80');
      c.fillStyle=v;c.fillRect(0,0,w,h);
      ruler(r);
      c.restore();
    }
    return {resize,draw,
      event(e){
        const pickup={...e,age:0,life:e.kind==='ore' ? 0.82 : .55};
        if(e.kind==='ore'){
          const side=e.x*scale+mapX<w/2?-1:1;
          const last=effects.find(v=>v.price && v.side===side && v.age<.26);
          if(last) {
            last.price+=e.price;
            pickup.price=0;
          } else {
            pickup.side=side;
            pickup.px=clamp(w/2+side*(scale*9+21),42,w-42);
            pickup.py=top-8;
            for(const v of effects) if(v.price && v.side===side) v.py-=22;
          }
        }
        effects.push(pickup);
      },
      point(x,y) {
        hover=points.find(q=>Math.hypot(q.x-x,q.y-y)<q.size*.65)?.p;
        return hover;
      },
      worldX:x=>(x-mapX)/scale
    };
  }
  window.FieldArt={ready,field,drawOre};
})();
