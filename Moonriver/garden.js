'use strict';
const screenArt=document.querySelector('canvas'),out=screenArt.getContext('2d',{alpha:false}),again=document.querySelector('button');
const {sin,cos,sqrt,abs,min,max,floor,ceil,PI,exp}=Math,TAU=2*PI;
let seed=9182;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function clamp(x){return max(0,min(1,x))}
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const noise=Float32Array.from({length:65536},rand),n=i=>noise[i&65535];
// Each cell stores one glyph, one ink colour and a camera-space depth.
const inks=('100d2b 1c1742 2b2258 493176 764688 a55b99 f190b5 ffbfcb '+
'0f162e 172846 234561 306885 56a69c 99dabe d5ffe3 ffffea '+
'3b103c 72154c ae165d e22670 ff4792 ff82b4 ffbbd4 ffe4ec '+
'351445 621c67 982983 d946a8 ff6ecd ff9cdf ffd0f5 fff1fa '+
'501c47 912558 d5416b f96986 ff939e ffbfb4 ffe0c7 fff7dc '+
'64344d a85054 e67751 ffa247 ffc967 ffe39c fff3cb fffdf3 '+
'17133e 252353 3d367a 6555a3 9686d4 c3b7ff eae1ff fffaff').split(' ');
const symbols=" .,:;~-+*oxv/\\|(){}[]#%@&=<>^'!iXMW$";
let W,H,S,F,A,B,atlas,grid,depth,cx,cy,cz,yaw,horizon,t=0,last=0,shots=[],mx=0,my=0,look=0;
function resize(){
 let w=innerWidth,h=innerHeight,step=w<h?max(h/260,w/116):max(h/164,w/265);
 W=floor(w/step);H=floor(h/step);S=min(W,H);F=min(H*.91,W*.94);
 grid=new Uint16Array(W*H);depth=new Float32Array(W*H);
 A=8;B=A;
 screenArt.width=W*A;screenArt.height=H*A;
 atlas=document.createElement('canvas');atlas.width=64*A;atlas.height=inks.length*A;
 let g=atlas.getContext('2d');g.font='bold 10px monospace';g.textAlign='center';g.textBaseline='middle';
 g.fillStyle='#060417';g.fillRect(0,0,atlas.width,atlas.height);
 for(let i=0;i<inks.length;i++){
  g.fillStyle='#'+inks[i];
  for(let j=1;j<symbols.length;j++)g.fillText(symbols[j],(j+.5)*A,(i+.54)*A)
 }
 let pixels=new Uint32Array(g.getImageData(0,0,atlas.width,atlas.height).data.buffer);
 tiles=new Uint32Array(inks.length*64*64);
 for(let p=0;p<inks.length*64;p++)for(let y=0;y<8;y++){
  let addr=(p>>6)*4096+(p&63)*8+y*512;
  tiles.set(pixels.subarray(addr,addr+8),p*64+y*8)
 }
 frameImage=out.createImageData(W*A,H*A);buffer=new Uint32Array(frameImage.data.buffer)
}
let tiles,frameImage,buffer;
function paintCells(){
 let dest=0;
 for(let y=0;y<H;y++)for(let row=0;row<8;row++){
  for(let x=0;x<W;x++){
   let p=grid[y*W+x]*64+row*8;
   buffer[dest++]=tiles[p];buffer[dest++]=tiles[p+1];buffer[dest++]=tiles[p+2];buffer[dest++]=tiles[p+3];
   buffer[dest++]=tiles[p+4];buffer[dest++]=tiles[p+5];buffer[dest++]=tiles[p+6];buffer[dest++]=tiles[p+7]
  }
 }
 out.putImageData(frameImage,0,0)
}
function put(x,y,ch,col,z=-1){
 x=(x+.5)|0;y=(y+.5)|0;if(x<0||y<0||x>=W||y>=H)return;
 let i=y*W+x;if(z>depth[i])return;
 depth[i]=z;grid[i]=ch===' '?0:col*64+symbols.indexOf(ch)
}
function path(z){return (1.95*sin(.164*z)+.92*sin(z*.30))*smooth((56-z)/14)}
function sky(){
 const X=W*.5-yaw*F*.85,R=S*.093,Y=max(R+5,horizon-H*.386);
 for(let x=0;x<W;x++){
  let a=(x-X)/H,b=abs(a),ridge=horizon-H*(.028+.115*min(1,b*2.7)+.024*sin(a*22)+.014*cos(a*48)+.008*sin(a*98)+.006*n(x+35));
  let tree=horizon-H*(.012+.06*min(1,b*3)+.011*cos(a*33)+.037*n(floor((x-X)*.42)));
  for(let y=0;y<horizon;y++){
   let i=y*W+x,v=n(i),r=(x-X)/R,s=(y-Y)/R,k=r*r+s*s;
   if(y>tree){put(x,y,v>.65?'^':'#',v>.6?8:0);continue}
   if(y>ridge){put(x,y,'/:+~'[i%4],y-ridge<1?4:v>.5?2:1);continue}
   if(k<1&&(r-.39)**2+(s+.29)**2>.79){
    put(x,y,'@#%MW&'[i%6],k>.9?47:44+floor(v*3));continue
   }
   let l=y/horizon,band=sin(x*.055+y*.079+t*.073)+.5*sin(y*.27-x*.038);
   if(v>.987){let bright=sin(t*1.9+i);put(x,y,bright>.77?'+':'.',bright>.6?46:52);continue}
   if(k>1&&k<3.6&&v<.55/k)put(x,y,'.',k<1.38?42:5);
   else if(v<l*l*.92+.08+band*.09)put(x,y,v<.19?'.':l>.8?'~':':',max(0,floor(l*l*5+band*.63)))
  }
 }
 for(let j=0;j<20;j++){
 let x=W*n(j*31)-yaw*F,y=horizon*n(j*79)*.77;
 if(abs(x-X)<R*1.15||sin(t*1.8+j)<.25)continue;
 put(x,y,'+',47);put(x-1,y,'-',53);put(x+1,y,'-',53);put(x,y-1,'|',53);put(x,y+1,'|',53)
 }
 // River surface, projected back onto the valley floor.
 for(let y=ceil(horizon);y<H;y++){
  let z=cy*F/(y-horizon+.01),center=W/2+F*((path(cz+z)-cx)/z-yaw),width=(1.34+.16*sin(.7*(z+cz)))*F/z;
  let ripple=sin(y*2.1+t*1.65)*2+sin(y*.47-t)*2;
  for(let x=0;x<W;x++){
   let i=y*W+x,v=n(i),side=abs(x-center)/width;
   if(side>1){put(x,y,'/|.:v'[i%5],v>.85?10:v>.5?8:0);continue}
   let q=abs(x-X-ripple)/(R*.47+width*.16),shimmer=.5+.5*sin(v*6+t*2+y*2);
   if(q<1&&shimmer>q*.6+.22)put(x,y,shimmer>.8?'=':'~',shimmer>.89?46:shimmer>.67?36:5);
   else if(v>.24)put(x,y,v>.78?'~':v>.5?'-':'.',side>.91?12:48+floor(shimmer*3))
  }
 }
}
const garden=[];
function plant(x,z,h,r,p,angle,tilt){garden.push({x,z,h,r,p,angle,tilt,id:rand()*100})}
for(let j=0;j<1900;j++){
 let z=rand()*97,d=1.48+rand()**1.65*12,side=rand()<.5?-1:1;
 if(z>53&&z<66&&d<4.2)continue;
 let h=.48+rand()**2*2.17;
 plant(path(z)+side*d,z,h,(.19+rand()*.28)*sqrt(h),[16,16,24,32][j%4],rand()*TAU,.13+rand()*.94)
}
for(let i=0;i<36;i++){
 let z=3+i*1.42,s=i%2?1:-1;plant(path(z)+s*1.82,z,1.42+rand()*1.28,.72+rand()*.39,[16,24,32][i%3],rand()*TAU,.34+rand()*.53)
}
garden.sort((a,b)=>a.z-b.z);
function line(x,y,z,X,Y,Z,ch,col){
 let steps=ceil(max(abs(X-x),abs(Y-y)))||1;
 for(let i=0;i<=steps;i++){let f=i/steps;put(x+(X-x)*f,y+(Y-y)*f,ch,col,z+(Z-z)*f)}
}
// Six curved surfaces around a tilted axis. Sample more densely close to the camera.
function lily(f,x,y,z,r,open){
 let {p,angle,tilt,id}=f;
 let high=r>10,ct=cos(tilt),st=sin(tilt),shade=z>20?2:z>11?1:0;
 if(r<4.2){put(x,y,r<1.2?'.':'*',p+5-shade,z);if(r>1.8){put(x-1,y,'<',p+3,z);put(x+1,y,'>',p+4,z);put(x,y-1,'v',p+6,z)}return}
 let L=ceil(r*1.26),spin=angle+.045*sin(t+id);
 for(let k=0;k<6;k++){
  let a=spin+k*PI/3,ca=cos(a),sa=sin(a),outer=k%2,stretch=outer?1:.88;
  for(let j=0;j<=L;j++){
   let u=j/L,bend=sin(PI*u),reach=(.16+.84*open)*u*stretch,wide=(.32+.68*open)*(.29+.039*outer)*bend**.76;
   let arch=(1-open)*u*.87+open*(.37*bend+.11*u-.12*outer*u*u);
   let N=ceil(wide*r*1.21);
   for(let b=-N;b<=N;b++){
    let v=b/(N||1),h=arch+wide*(.34*v*v+.065*sin(u*15+k)*v),q=wide*v+.085*bend*u;
    let dx=ca*reach-sa*q,dy=sa*reach+ca*q,dz=st*dy-ct*h;
    let zz=z+dz*f.r;if(zz<.45)continue;
    let sc=z/zz,X=W*.5+(x-W*.5+dx*r)*sc,Y=horizon+(y-horizon-(ct*dy+st*h)*r)*sc;
    let edge=abs(v)>.88,vein=abs(v)<.09,speck=u>.15&&u<.57&&!vein&&n(j*211+b*73+k*5)>.887;
    let color=floor(2.42+3.8*u+1.35*v*v+.59*sin(v*9+u*3)+.56*sa);
    let ch=edge?(ca*sa>0?'/':'\\'):vein?'+':speck?'o':'%#@x&'[abs(b+j*7)%5];
    put(X,Y,ch,p+max(0,min(7,(edge?7:speck?0:vein?6:color)-shade)),zz)
   }
  }
 }
 if(open>.45){
 for(let j=-2;j<=2;j++){
 let X=x+r*(j*.107+.058),Y=y-r*(.18+.23*st+.081*cos(j*2.6))*open;
 if(high)line(x,y,z-f.r*.2,X,Y,z-f.r*.71,j<0?'\\':j>0?'/':'|',45);
 put(X,Y,'o',43,z-f.r*.81);if(r>18)put(X+1,Y,'=',46,z-f.r*.81)
 }
 put(x,y,'@',46,z-f.r*.58)
 }
}
function project(f,open=1){
 let z=f.z-cz;if(z<.78||z>43)return;
 let a=F/z,r=f.r*a,base=W*.5+((f.x-cx)*a-yaw*F),x=base+r*.103*sin(f.id+t*.95),y=horizon+(cy-f.h)*a,ground=horizon+cy*a;
 if(x<-r*1.8||x>W+r*1.8||y>H+r*1.6)return;
 if(r>1.7){
 line(base,ground,z,x,y,z,'|',r<5?10:12);
 for(let j=1;j<=3;j++){
 let v=j*.24,s=j%2?1:-1,l=r*(.76+.18*j),X=x+(base-x)*v,Y=y+(ground-y)*v;
 for(let k=0;k<l;k++){
 let u=k/l,b=sin(u*PI),h=Y-l*(.71*u+.21*b),w=b*l*.115;
 for(let m=-floor(w);m<=w;m++)put(X+s*k,h+m,m===0?(s>0?'/':'\\'):m<0?'x':':',m===0?12:m<0?11:9,z+.08)
 }
 }
 }
 if(y>-r*1.75)lily(f,x,y,z,r,open)
}
const letters={
 I:['#####','..#..','..#..','..#..','..#..','..#..','#####'],
 l:['##.','.#.','.#.','.#.','.#.','.#.','###'],
 o:['.....','.....','.###.','#...#','#...#','#...#','.###.'],
 v:['.....','.....','#...#','#...#','#...#','.#.#.','..#..'],
 e:['.....','.....','.###.','#...#','#####','#....','.####'],
 y:['.....','.....','#...#','#...#','#...#','.####','....#','#...#','.###.'],
 u:['.....','.....','#...#','#...#','#...#','#...#','.####']
};
function love(){
 let scale=max(1,floor(min(W*.96/51,H*.019))),start=floor((W-51*scale)/2),top=floor(horizon-(W>H?.247:.215)*H),x=start;
 for(let ch of 'I love you'){
  if(ch===' '){x+=scale*3;continue}
  let rows=letters[ch];
  for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++)if(rows[j][i]==='#'){
   for(let b=0;b<scale;b++)for(let a=0;a<scale;a++){
    let X=x+i*scale+a,Y=top+j*scale+b,p=n(X+Y*197),v=smooth((t-16.2-(X-start)/(51*scale)*1.6)*.79);
    if(v<=0)continue;
    let dx=(1-v)**3*S;
    put(X+dx*(p-.5),Y+dx*(.18+n(X*37+Y)*.63),v<.85?'*':'@#MW'[(X+Y)%4],v<.92?21:sin(X*.12-t*2)>.86?47: j>4?22:39,-3)
   }
  }
  x+=scale*(rows[0].length+1)
 }
}
function burst(x,y,heart=false){shots.push({x,y,heart,time:t});if(shots.length>8)shots.shift()}
function fireworks(){
 shots=shots.filter(b=>t-b.time<3.35);
 for(let b of shots){
 let u=(t-b.time)/3.35,k=1-(1-u)**6;
 for(let j=0;j<112;j++){
 let a=j*TAU/112,d=(b.heart?.157:.08+.108*n(j))*S;
 let X=b.heart?sin(a)**3:cos(a),Y=b.heart?(-13*cos(a)+5*cos(2*a)+2*cos(3*a)+cos(4*a))/16:sin(a);
 if(u>.57+.42*n(j*33))continue;
 for(let h=0;h<3;h++){
 let r=d*k*(1-h*.068);
 put(b.x*W+X*r,b.y*H+Y*r+S*.12*u*u,h?'.':j%3?'*':'+',h?19:j%4?22:45)
 }
 }
 }
}
function draw(){
 depth.fill(1e6);grid.fill(0);
 let s=clamp(t/17),end=smooth((t-11)/6),flight=1-(1-s)**1.43;
 cz=56*flight;cx=path(cz)+.19*sin(t*.64)*(1-end)+.05*sin(t*.4);
 cy=1.44+.44*cos(t*.81)+.67*sin(t*.39)**4;
 cy=cy*(1-end)+(1.53+.05*cos(t*.63))*end;
 yaw=(path(cz+5)-cx)/5+.019*sin(t*.63)+look*.11;
 horizon=H*(.465+.055*cos(t*.77)*(1-end)+.116*end)+my*H*.048;
 sky();depth.fill(1e6);fireworks();
 for(let f of garden){if(f.z>62&&f.h>1.8)continue;project(f)}
 // Lilies at the mouth of the lake, framing the last shot.
 for(let j=0;j<6;j++){
 let side=j%2?1:-1,i=j>>1,z=([4.1,2.95,2.15][i]+side*.12)*min(1,1.81*F/H),dist=z/F;
 let r=S*[.14,.186,.142][i],x=W*[.435,.305,.116][i]*side;
 let f={x:x*dist,z:56+z,h:1.53-H*([.037,.205,.367][i]+.024*side)*dist,r:r*dist,p:[24,32,16,24,32,16][j],angle:j*.86,tilt:.45+.14*sin(j),id:j*7};
 f.h=max(.07,f.h);project(f,smooth((t-12.5-j*.48)/3.25))
 }
 for(let j=1;j<270;j++){
 let z=(n(j+45)*49-cz%49+49)%49;if(z<.55)continue;
 let x=(path(cz+z)-cx+9*(n(j)-.5)+.22*sin(t+j))/z;
 let y=(cy-3.4*n(j+300)-.25*cos(t*.72+j))/z;
 let X=W/2+(x-yaw)*F,Y=horizon+y*F;
 if(t>16&&Y<horizon)continue;
 put(X,Y,sin(j+t*2)>.8?'+':'.',sin(t*1.5+j)>.5?46:42,z)
 }
 if(t>16.2)love();
 paintCells();again.hidden=t<19
}
function frame(ms){
 let old=t;if(last)t+=min(.1,(ms-last)/1000);last=ms;
 look+=(mx-look)*.055;
 for(let [when,x,y,h] of [[4,.3,.22],[8.5,.75,.19],[14.5,.19,.28],[15.2,.81,.22],[18.7,.5,.172,true],[21,.18,.24],[21.5,.84,.19]])if(old<when&&when<=t)burst(x,y,h);
 draw();requestAnimationFrame(frame)
}
screenArt.onpointermove=e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5};
screenArt.onpointerleave=screenArt.onpointerup=()=>{mx=my=0};
screenArt.onpointerdown=e=>burst(e.clientX/innerWidth,e.clientY/innerHeight,true);
again.onclick=()=>{t=0;shots=[];mx=my=look=0};
document.onvisibilitychange=()=>last=0;
window.onresize=()=>{resize();draw()};resize();requestAnimationFrame(frame);
