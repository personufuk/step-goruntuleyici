import {OcctKernel} from 'occt-wasm';import fs from 'fs';const k=await OcctKernel.init();
const cyl=(r,h,x,y,z)=>k.translate(k.makeCylinder(r,h),x,y,z), box=(a,b,c,x,y,z)=>k.translate(k.makeBox(a,b,c),x,y,z);
let plate=k.makeBox(160,100,14);
for(const x of[14,146])for(const y of[14,86]){plate=k.cut(plate,cyl(4.5,20,x,y,-2));plate=k.cut(plate,cyl(7.5,20,x,y,6))}
for(const x of[50,110])plate=k.cut(plate,cyl(4.25,20,x,24,-2));
let br=k.fuse(box(90,12,70,35,50,14),box(90,46,12,35,8,14));
br=k.cut(br,k.translate(k.rotate(k.makeCylinder(17,40),{point:{x:0,y:0,z:0},direction:{x:1,y:0,z:0}},-Math.PI/2),80,40,56));
for(const x of[50,110])br=k.cut(br,cyl(4.5,30,x,24,10));
let bush=k.cut(k.makeCylinder(17,20),k.translate(k.makeCylinder(11,30),0,0,-2)); bush=k.fuse(bush,k.cut(k.translate(k.makeCylinder(22,4),0,0,-4),k.translate(k.makeCylinder(11,30),0,0,-10)));
let bolt=k.fuse(k.makeCylinder(4,24),k.translate(k.makeCylinder(6.5,8),0,0,24)); bolt=k.cut(bolt,k.translate(k.makeCylinder(3.2,6),0,0,27));
const d=k.createXCAFDocument();const P=(s,n,c)=>d.addShape(s,{name:n,color:c});
const root=d.addShape(k.makeCompound([plate]),{name:'Örnek bağlama aparatı',assembly:true});
const c0=d.getChildren(root)[0];const p0=d.getReferredLabel(c0);d.setName(c0,'Taban plakası');d.setName(p0,'Taban plakası');d.setColor(p0,[.36,.42,.48]);
d.addChild(root,br,{name:'Köşebent',color:[.88,.36,.12]});
const pb=d.addShape(bush,{name:'Burç',color:[.80,.62,.25]});const po=d.addShape(bolt,{name:'M8 cıvata',color:[.72,.74,.77]});
d.addReference(root,pb,{name:'Burç',matrix:[1,0,0,80, 0,0,1,46, 0,-1,0,56]});
[50,110].forEach((x,i)=>d.addReference(root,po,{name:'M8 cıvata '+(i+1),matrix:[1,0,0,x,0,1,0,24,0,0,1,2]}));
const s=d.exportSTEP({schema:'AP242'});fs.writeFileSync('ornek-stp.txt',s);console.log(s.length);
