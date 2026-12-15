/* The headframe and the capsule use separate local coordinate systems.
   A capsule is 100 units long. The headframe's origin is the wellhead. */
(() => {
  'use strict';
  const ink = '#091524', steel = '#425565', edge = '#93a4aa';
  const yellow = '#ffb724', amber = '#bc5814', light = '#ffed9f';
  const tau = Math.PI * 2;

  function palette(c) {
    c.lineJoin = 'round';
    c.lineCap = 'round';
    function paint(fill, stroke, weight) {
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      if (stroke) {
        c.lineWidth = weight;
        c.strokeStyle = stroke;
        c.stroke();
      }
    }
    function path(points) {
      c.beginPath();
      c.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
    }
    function line(stroke, weight, ...p) {
      path(p);
      paint(null, stroke, weight);
    }
    function panel(fill, stroke, weight, ...p) {
      path(p);
      c.closePath();
      paint(fill, stroke, weight);
    }
    function box(x,y,w,h,fill,stroke,width=1,r=0) {
      c.beginPath();
      if (r) c.roundRect(x,y,w,h,r);
      else c.rect(x,y,w,h);
      paint(fill,stroke,width);
    }
    function disc(x,y,r,fill,stroke,width=1) {
      c.beginPath();
      c.arc(x,y,r,0,tau);
      paint(fill,stroke,width);
    }
    function shade(x,y,dx,dy,...colors) {
      const g = c.createLinearGradient(x,y,x+dx,y+dy);
      colors.forEach((v,i) => g.addColorStop(i / (colors.length - 1), v));
      return g;
    }
    function halo(x,y,r,color) {
      const g = c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0, color+'ed');
      g.addColorStop(0.3, color+'65');
      g.addColorStop(1, color+'00');
      disc(x,y,r,g);
    }
    function hazard(x,y,w,h) {
      box(x,y,w,h,'#eba322',ink,1.5);
      c.save();
      c.clip();
      for (let i=x-h; i<x+w; i+=10) line(ink,4,i,y+h,i+h*.7,y);
      c.restore();
    }

    return {line,panel,box,disc,shade,halo,hazard};
  }

  window.drawRig = function drawRig(c,x,y,size,angle=0,t=0,power=0,level=0) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.scale(size/100, size/100);
    const {line,panel,box,disc,shade,halo} = palette(c);
    const force = Math.max(0, Math.min(1, power));
    const maxed = level >= 5;
    const enamel = shade(0,-39,0,45,light,'#ffc131','#ef8210','#a6410e');
    const armor = maxed ? shade(0,-39,0,45,'#fff','#e6f0ee','#8799a6') : enamel;
    const metal = shade(-20,0,40,0,'#50617a','#b8d1d2','#ffffff','#698293','#1a2d4d');
    const diode = level >= 4 ? '#6dffff' : '#ffbd21';
    const thrum = Math.sin(t*37)*force;

    // Spiral flutes travelling along a tapered bit.
    c.save();
    c.translate(0,thrum*.8);
    panel(metal,ink,3,-22,19, 22,19, 15,33, 1,49,-1,49,-15,33);
    c.clip();
    for (let i = 0; i < 6; i++) {
      const v = 12 + 8*i + (t*force*41)%8;
      panel('#1e3046',null,0,-23,v-4,23,v+3,23,v+7,-23,v);
      line(level >= 1 ? '#fff29f' : '#e3ffff',1.8,-23,v,23,v+7);
      if (level >= 1) line(maxed ? '#37ecff' : '#d77914',2,-23,v-2,23,v+5);
    }
    c.restore();
    box(-25,10,50,12,'#29384c',ink,3,4);
    box(-21,19,42,5,metal,ink,2,2);
    for (let dx=-15; dx<=15; dx+=6) line(ink,2,dx,20,dx,23);

    // Suspension block, insulated coupling and beacon.
    box(-10,-48,20,15,metal,ink,3,3);
    box(-15,-43,30,11,'#29394d',ink,3,3);
    box(-9,-42,18,3,diode);
    for (const sign of [-1,1]) {
      c.save();
      c.scale(sign,1);
      panel('#334256',ink,3,13,-24,24,-33,34,-27,34,11,23,17,14,9);
      box(27,-24,13,39,'#435269',ink,3,5);
      // Belt shoes slide inside the track envelope.
      for (let i=0; i<5; i++) {
        const yy = -22 + i*7 + (t*force*40)%7;
        line(ink,3,33,yy-2,40,yy);
      }
      if (level >= 2) {
        panel(metal,ink,2,24,-26,25,-40,32,-40,35,-22);
        box(24,-39,9,5,diode,ink,2,1);
        if (force) {
          const h = (9 + 3*Math.sin(t*35 + sign))*force;
          panel('#9efbff',null,0,26,-40,28,-40-h,31,-40);
          halo(28,-41,10*force,'#1ad9ff');
        }
      }
      panel(armor,ink,2.7,20,-28,31,-27,38,-19,36,1,29,9,19,7);
      line('#fff0ad',1.6,22,-26,30,-25,36,-19);
      panel('#122438',null,0,29,-18,36,-13,36,-9,29,-13);
      panel('#122438',null,0,29,-10,36,-5,35,-1,29,-5);
      // Hardened reaming teeth; the later head adds a cooling jacket.
      if (level >= 1) {
        panel(metal,ink,2.4,20,13,33,13,30,26,17,37,22,25);
        line(diode,2.5,26,19,25,26);
      }
      if (level >= 4) {
        panel('#215172',ink,2,28,-27,38,-24,40,-15,29,-17);
        line(diode,3,31,-24,37,-21);
      }
      box(22,4,13,14,'#566878',ink,2.7,3);
      disc(28,11,3.8,diode,ink,1.8);
      if (level >= 4) {
        halo(28,11,10,'#38dfff');
        line('#beffff',2.7,36,-18,35,-4);
      }
      c.restore();
    }

    panel(armor,ink,3.5,-25,-21,-16,-36,16,-36,25,-21,23,7,15,17,-15,17,-23,7);
    line('#fff1b1',2,-22,-21,-15,-34,14,-34);
    box(-12,-32,24,4,'#482f21',null,0,2);
    box(-8,-32,16,2.5,yellow);
    const glass = shade(0,-23,0,21,'#123450','#126a99','#21c2dc','#87ffff');
    panel(glass,ink,4,-19,-15,-14,-23,14,-23,19,-15,16,-4,9,0,-9,0,-16,-4);
    c.save();
    c.clip();
    panel('#b5ffff85',null,0,-23,0,-9,-22,0,-22,-15,0);
    line('#e9ffff',2,-14,-18,-11,-20,7,-20);
    line('#bdffff',2.8,-8,0,5,-21);
    line('#103350',2,14,-23,8,-1);
    c.restore();
    // Front access cover and opposing work lights.
    panel('#273242',ink,2,-14,5,14,5,10,14,-10,14);
    for (let i=-7; i<=7; i+=4.5) line(maxed ? diode : '#84919c',2,i,8,i-1,12);
    for (const sign of [-1,1]) {
      disc(sign*18,6,5,'#f58925',ink,2.5);
      halo(sign*18,6,11,'#ffb11c');
      disc(sign*18,6,3.5,'#fffde3');
      if (level >= 3) {
        box(sign*17-6,-37,12,10,'#667286',ink,2,2);
        box(sign*17-4,-35,8,5,'#fff6bb');
        halo(sign*17,-33,10,'#ffda56');
      }
    }
    if (maxed) {
      halo(0,11,15,'#58ebff');
      panel('#efffff',ink,1.5,-6,9,0,4,6,9,0,15);
    }
    if (force > 0) {
      c.save();
      c.globalAlpha *= force;
      halo(0,47,19+3*thrum,maxed ? '#5dffff' : '#ff9625');
      for (let i=0; i<12; i++) {
        const age = (i*.618 + t*(2+i%4*.45))%1;
        const dx = (i%2 ? 1 : -1)*(5 + age*(19+i));
        const dy = 45 - age*(12 + (i*37)%28) + age*age*10;
        line(i%3 ? '#ffb12c' : '#ffffbe', 2.2*(1-age),dx,dy,dx*.79,dy+2);
      }
      c.restore();
    }
    c.restore();
  };
  function paintFrame(c) {
    const {line,panel,box,disc,shade,halo,hazard} = palette(c);
    const sunset = '#ffc074';
    const distant = '#26374a';
    function cable(x1,y1,x2,y2,slack,width=1,color=ink) {
      c.beginPath();
      c.moveTo(x1,y1);
      c.quadraticCurveTo((x1+x2)*.5,(y1+y2)*.5+2*slack,x2,y2);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    function rail(x,y,w,h,panels) {
      line(ink,1.5,x,y-h,x+w,y-h);
      line(steel,1,x,y-h*.45,x+w,y-h*.45);
      for (let i=0; i<=panels; i++) {
        const xx = x+i*w/panels;
        line(ink,1.8,xx,y,xx,y-h);
      }
    }
    function vent(x,y,w,n) {
      box(x-2,y-2,w+4,n*3+3,ink);
      for (let i=0; i<n; i++) line(steel,1.5,x,y+i*3,x+w,y+i*3);
    }
    function panes(x,y,w,h,n) {
      box(x-2,y-2,w+4,h+4,ink);
      box(x,y,w,h,shade(x,y,0,h,'#ff963f','#fff0ad'));
      for (let i=1; i<n; i++) box(x+i*w/n-1,y,2,h,ink);
      line('#78421f',1,x,y+h*.34,x+w,y+h*.34);
      c.save(); c.globalAlpha *= .36; halo(x+w*.6,y+h*.5,w*.65,'#ffad39'); c.restore();
    }
    // Utility lines recede behind the buildings.
    const poles = [[-309,64],[-167,91],[115,73],[273,87]];
    for (const [px,h] of poles) {
      panel(distant,null,0,px-3,0,px-1.6,-h,px+1.6,-h,px+3,0);
      line(distant,3,px-11,-h+6,px+11,-h+6);
      line(distant,1.5,px-10,-h+6,px,-h+14,px+10,-h+6);
      for (const dx of [-9,9]) box(px+dx-1.5,-h+1,3,5,ink);
    }
    for (const [x1,y1,x2,y2,sag] of [
      [-309,-62,-167,-89,20],[-167,-89,-43,-140,28],
      [44,-141,115,-71,9],[115,-71,273,-85,20]
    ]) {
      cable(x1-9,y1,x2-9,y2,sag,1.4,distant);
      cable(x1+9,y1,x2+9,y2,sag+5,1.1,distant);
    }
    rail(-317,-5,263,14,16);
    rail(58,-5,244,14,15);

    // Fuel tank, shed and smokestack.
    box(-298,-24,49,21,shade(0,-24,0,21,'#b3afa1',steel,'#1c2a3d'),ink,2,9);
    for (const dx of [-289,-264]) box(dx,-24,4,24,ink);
    line(ink,3,-284,-22,-284,-28,-274,-28,-274,-22);
    box(-247,-74,10,40,shade(-247,0,10,0,ink,'#766766',steel),ink,2);
    box(-248,-69,12,6,'#ad4c23');
    box(-249,-76,14,4,ink);
    box(-213,-57,20,20,distant,ink,1.5);
    vent(-210,-53,14,3);
    box(-254,-42,72,41,shade(0,-42,0,42,'#4e5861','#273144'),ink,2);
    for (let dx=-251;dx<-186;dx+=5) line('#172335',1,dx,-40,dx,-3);
    panel('#293547',ink,2,-182,-42,-161,-32,-161,-1,-182,-1);
    panel(steel,ink,2,-258,-39,-250,-47,-183,-47,-157,-34,-180,-40);
    line(sunset,1.2,-249,-47,-183,-47,-158,-34);
    box(-253,-37,69,4,'#a94e25');
    box(-210,-30,19,29,ink);
    box(-208,-28,15,26,'#334052');
    for(let i=0;i<5;i++) line('#162437',1,-208,-20+i*4,-194,-20+i*4);
    panes(-244,-27,26,10,3);
    panes(-207,-27,13,5,2);
    box(-184,-33,3,30,'#987456');
    vent(-178,-24,10,5);
    box(-258,-4,102,4,ink);

    // Communications and dispatch.
    line(distant,1,144,-26,182,-102,221,-21);
    line(ink,2,182,-43,182,-112);
    line(ink,2,170,-91,194,-91);
    line(ink,1.5,175,-99,189,-99);
    for (let i=0;i<4;i++) {
      const h=46+i*10;
      line(distant,2,176+i,-h,187-i,-h-10,177+i,-h-10);
    }
    line(ink,2,175,-42,181,-93,189,-42);
    box(145,-43,65,41,'#364354',ink,2);
    box(145,-41,18,40,'#1d293a');
    box(165,-42,44,13,amber);
    box(140,-47,73,6,'#1d293a',ink,2);
    line(sunset,1,141,-47,212,-47);
    rail(151,-47,46,9,4);
    panes(166,-35,36,11,4);
    box(149,-31,10,30,steel,ink);
    box(151,-28,6,10,'#cc8533');
    vent(168,-17,13,4);
    box(146,-6,68,6,ink);
    // Spare coils and field cases.
    for (const [px,py,w,h,color] of [
      [205,-23,41,22,'#ac4e1b'], [239,-15,21,14,'#525e63'],
      [219,-33,19,10,'#667579'],[-154,-17,19,16,'#a75525']
    ]) {
      box(px,py,w,h,color,ink,2);
      for (let dx=5;dx<w-3;dx+=5) box(px+dx,py+3,2,h-5,'#0d1b2b77');
      line('#f1b662',1.4,px,py,px+w,py);
      box(px+3,py+3,6,3,light);
    }
    // The hoist, its wire rope, and the supporting trusses.
    line(ink,3,-129,-28,-35,-172);
    line('#c0a184',1,-128,-27,-34,-171);
    box(-143,-8,57,8,ink);
    box(-133,-31,39,23,'#263143',ink,2,6);
    for(let i=0;i<8;i++) line('#7e736d',1.8,-116+3*i,-28,-116+3*i,-11);
    panel(amber,ink,2,-134,-8,-123,-26,-108,-25,-91,-8);
    for (const sign of [-1,1]) {
      c.save();
      c.scale(sign,1);
      const inner = h => 45-(h-6)*.163;
      const outer = h => 84-(h-6)*.313;
      for(let h=7;h<130;h+=25) {
        line(ink,5,outer(h),-h,inner(h+25),-h-25,outer(h+25),-h-25);
        line('#6e787a',1.35,outer(h)+1,-h-2,inner(h+25)+1,-h-27);
        line('#233347',3,inner(h),-h,outer(h+25),-h-25);
      }
      for(const leg of [inner,outer]) {
        const a = leg(7), b = leg(136);
        panel(ink,null,0,a-5,-4,a+6,-4,b+5,-137,b-4,-137);
        panel(steel,null,0,a-3,-4,a+3,-4,b+3,-134,b-2,-134);
        line(sign===1 ? '#c5945a' : '#6b7880',1.6,a+3,-8,b+3,-134);
        for(let i=0;i<4;i++) {
          const h=7+i*25;
          box(leg(h)-5,-h-5,10,6,'#29394c',ink,1);
          disc(leg(h)+1,-h-3,1,edge);
        }
      }
      panel('#304055',ink,2,inner(77),-78,inner(124),-123,9,-122);
      panel(ink,null,0,inner(85)-4,-92,inner(113)-4,-113,19,-113);
      box(36,-12,56,11,'#172538',ink,2);
      box(37,-12,53,4,'#58646e');
      hazard(52,-8,28,7);
      box(38,-26,11,14,amber,ink,2);
      box(38,-26,11,4,yellow);
      box(39,-18,8,7,'#40322f');
      c.restore();
    }

    // Upper deck. The sheave offset makes the rope tangent to the central axis.
    line(ink,3,0,-160,0,-110);
    line('#a09989',.75,.6,-160,.6,-110);
    box(7,-159,33,23,amber,ink,2);
    box(7,-159,9,23,'#622f23');
    panes(18,-154,19,10,2);
    box(4,-163,39,5,'#334156',ink,1.8);
    line(sunset,1.3,4,-163,43,-163);
    line(ink,2.1,34,-163,34,-187);
    rail(-45,-136,47,13,4);
    rail(2,-136,48,9,4);
    box(-52,-138,105,7,steel,ink,2);
    box(-45,-131,90,12,'#273243',ink,2);
    line('#cea56a',1.5,-50,-138,51,-138);
    hazard(-32,-130,64,8);
    for (const dx of [-41,41]) {
      box(dx-6,-134,12,16,steel,ink,2,2);
      disc(dx,-127,3,'#9dacaf',ink);
    }
    cable(-42,-119,-22,-119,9,2);
    cable(15,-119,39,-120,12,1.5);
    box(-9,-125,18,14,'#323f53',ink,2,2);
    // Suspended work lights, beams fade into the shaft.
    for(const sign of [-1,1]) {
      c.save();
      c.scale(sign,1);
      line(ink,3,30,-118,22,-110);
      const beam = shade(0,-107,0,108,'#fff5b89c','#ffc6552f','#ffb43c00');
      panel(beam,null,0,18,-110,27,-108,47,1,-45,1);
      c.translate(22,-109);
      c.rotate(.23);
      box(-7,-3,14,7,'#3b434e',ink,2);
      halo(0,4,21,'#ffc450');
      box(-6,1,12,4,'#fff8cd');
      c.restore();
    }
    box(-321,-3,280,4,ink);
    box(41,-3,260,4,ink);
  }

  // Cache only the fixed metalwork. Round resolution up so small changes
  // to the camera scale do not rebuild the texture each frame.
  let frame, resolution;
  function staticFrame(c) {
    if (!c.getTransform || !c.canvas?.ownerDocument) return paintFrame(c);
    const m = c.getTransform();
    const scale = Math.min(4, Math.max(1, Math.ceil(Math.hypot(m.a,m.b)*4)/4));
    if (!frame || resolution !== scale) {
      frame = c.canvas.ownerDocument.createElement('canvas');
      resolution = scale;
      frame.width = 648*scale;
      frame.height = 196*scale;
      const ctx = frame.getContext('2d');
      ctx.scale(scale,scale);
      ctx.translate(324,192);
      paintFrame(ctx);
    }
    c.drawImage(frame,-324,-192,648,196);
  }

  window.drawStation = function drawStation(c,x,y,s,t=0,active=false) {
    c.save();
    c.translate(x,y);
    c.scale(s,s);
    const {line,panel,box,disc,halo,hazard} = palette(c);
    const turning = active ? t*2.6 : 0;
    function signal(x,y,on) {
      box(x-3,y+1,6,3,ink);
      disc(x,y,2.4,on ? '#ff4a24' : '#9d3425');
      if (on) {
        halo(x,y,10,'#ff4321');
        disc(x,y,1.1,'#fff5b4');
      }
    }
    function sheave(x,y,r,rotation) {
      c.save();
      c.translate(x,y);
      c.rotate(rotation);
      c.scale(r/20,r/20);
      disc(0,0,18,'#24334889',ink,4);
      disc(0,0,18,null,'#8e6846',1.8);
      for (let i=0; i<8; i++) {
        line(ink,3.8,0,0,0,16);
        line('#6c5f50',1,1,1,1,16);
        c.rotate(tau/8);
      }
      disc(0,0,6,yellow,ink,2.5);
      disc(0,0,3.3,steel,ink);
      c.restore();
    }
    // Heat and steam from the generator. Smoke follows the windsock.
    c.save();
    const alpha = c.globalAlpha;
    for (let i=0; i<14; i++) {
      const age = (t*.24+i/14)%1;
      c.globalAlpha = alpha*.44*(1-age);
      halo(-242+age*48+Math.sin(age*12+t)*age*5,
           -75-age*53,8+age*23,'#c8d8df');
    }
    c.restore();

    staticFrame(c);
    sheave(-118,-22,17,turning);
    box(-143,-9,58,4,steel,ink);
    hazard(-132,-6,32,5);

    line(ink,3,0,-111,0,active ? 0 : -86);
    line('#a09989',.75,.6,-111,.6,active ? 0 : -86);
    sheave(-20,-161,20,turning);
    panel('#26354a',ink,2,-35,-135,-23,-161,-17,-161,-5,-135);
    disc(-20,-161,5,yellow,ink,2);
    disc(-20,-161,2,steel,ink);
    line(light,2.2,-25,-151,-20,-148,-15,-151);
    line(yellow,2.6,-26,-146,-20,-142,-14,-146);
    // Folds in a striped windsock.
    let top = -184, bottom = -173;
    for (let i=0;i<6;i++) {
      const px=34+5*i;
      const rise = Math.sin(i*1.14-t*4.2)*1.25;
      const next = -183 + i*.75 + rise;
      const end = next + 9-i;
      panel(i%2 ? '#ffebbd' : '#ee5e18','#7a442e',.6,px,top,px,bottom,px+5,end,px+5,next);
      top=next;
      bottom=end;
    }
    signal(-45,-152,Math.sin(t*3)>.32);
    signal(182,-112,Math.sin(t*3)>.32);
    box(-5,-121,10,6,active?'#51e4e6':'#ffb126',ink);
    halo(0,-118,11,active?'#53e4ec':'#ffb72b');

    for (const dx of [-65,65]) {
      line(ink,2,dx,-12,dx,-30);
      signal(dx,-31,active || Math.sin(t*3)<-.32);
    }
    c.restore();
  };
})();
