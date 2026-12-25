// Inverse texture mapping in the camera's Poincare disk. No affine sprite approximation.
// The texture square is a local Klein square; its edges are geodesic segments.
const TILE_HALF=Math.sqrt((1+Math.sqrt(5))/2)*(3-Math.sqrt(5))/2;
function cameraVector(v, camera){const [a,b]=[camera.a,camera.b],A=mul(a,a),B=mul(b,b),AB=mul(a,b),D=mul(a,cj(b)),[t,x,y]=v;
 return [(abs(a)**2+abs(b)**2)*t+2*(D[0]*x-D[1]*y),(A[0]+B[0])*x+(-A[1]+B[1])*y+2*AB[0]*t,(A[1]+B[1])*x+(A[0]-B[0])*y+2*AB[1]*t];}
function frameRight(p,u){return [u[1]*p[2]-u[2]*p[1],p[2]*u[0]-p[0]*u[2],p[0]*u[1]-p[1]*u[0]];}
function localFrame(p,u){return {p,u,right:frameRight(p,u)};}
function tileFrame(cell){return {p:cell.c,u:cell.axes[1].map(x=>-x),right:cell.axes[0]};}
function twistFrame(frame,theta){const c=Math.cos(theta),s=Math.sin(theta),u=frame.u.map((x,i)=>c*x+s*frame.right[i]);return localFrame(frame.p,u);}
function inverseUV(frame,x,y,half=TILE_HALF){const t=1+x*x+y*y,X=2*x,Y=2*y,p=frame.p,r=frame.right,u=frame.u,d=t*p[0]-X*p[1]-Y*p[2];return [.5+(-t*r[0]+X*r[1]+Y*r[2])/(2*half*d),.5-(-t*u[0]+X*u[1]+Y*u[2])/(2*half*d)];}
function framePoint(f,U,V,half=TILE_HALF){
 const x=half*(2*U-1),y=half*(1-2*V),n=Math.sqrt(1-x*x-y*y);
 return point(f.p.map((p,i)=>(p+x*f.right[i]+y*f.u[i])/n));
}
function projectedFrame(frame,cam){return {p:cameraVector(frame.p,cam),u:cameraVector(frame.u,cam),right:cameraVector(frame.right,cam)};}
// Circumscribed hyperbolic disk gives a conservative bounding box, even for curved edges.
function diskBounds(p,half){let q=Math.tanh(Math.atanh(Math.SQRT2*half)/2),x=p[1]/(p[0]+1),y=p[2]/(p[0]+1),z2=x*x+y*y,den=1-q*q*z2,fac=(1-q*q)/den,r=(1-z2)*q/den;return [x*fac-r,y*fac-r,x*fac+r,y*fac+r];}
function visibleDistantCell(cell){
 if(cell.c[0]<4096)return true;
 const center=cameraVector(cell.c,view);
 if(!center.every(Number.isFinite))return false;
 const [x0,y0,x1,y1]=diskBounds(center,TILE_HALF);
 return Math.max(x1-x0,y1-y0)*R*zoom>=.6;
}
const textureData=new WeakMap(),patchCache=new Map();let patchView='',patchPixels=0,mappingStats={patches:0,pixels:0,cacheHits:0};
function texturePixels(im){let data=textureData.get(im);if(!data){data=im.getContext('2d').getImageData(0,0,im.width,im.height).data;textureData.set(im,data);}return data;}
function beginMapping(){let key=[renderAnchor,...view.a,...view.b,W,H,R,zoom,scale].join(',');if(key!==patchView){patchCache.clear();patchPixels=0;patchView=key;}mappingStats={patches:0,pixels:0,cacheHits:0};}
function mapTexture(im,frame,half=TILE_HALF,alpha=1,key=null){if(gpuActive&&im&&Number.isFinite(half)&&half>0&&half<Math.SQRT1_2){const F=projectedFrame(frame,view);if([...F.p,...F.right,...F.u].every(Number.isFinite)&&F.p[0]>=.999999&&gpuMapper.queue(im,F,half,alpha))return true;flushMapping();}if(!im||!Number.isFinite(half)||half<=0||half>=Math.SQRT1_2)return false;let k=key===null?null:key+'|'+half;let cached=k===null?null:patchCache.get(k);if(cached){mappingStats.cacheHits++;ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(cached.im,cached.x/scale,cached.y/scale,cached.im.width/scale,cached.im.height/scale);ctx.restore();return true;}
 const F=projectedFrame(frame,view),p=F.p,r=F.right,u=F.u;if(![...p,...r,...u].every(Number.isFinite)||p[0]<.999999)return false;
 const [a,b,c,d]=diskBounds(p,half),S=R*zoom*scale,cx=W*scale/2,cy=H*scale/2;
 let x0=Math.max(0,Math.floor(cx+a*S)-1),y0=Math.max(0,Math.floor(cy+b*S)-1),x1=Math.min(cv.width,Math.ceil(cx+c*S)+1),y1=Math.min(cv.height,Math.ceil(cy+d*S)+1),w=x1-x0,h=y1-y0;if(w<=0||h<=0)return true;
 let patch=document.createElement('canvas');patch.width=w;patch.height=h;let pc=patch.getContext('2d'),out=pc.createImageData(w,h),dest=out.data,src=texturePixels(im),iw=im.width,ih=im.height,inv=1/S,invHalf=1/(2*half);mappingStats.patches++;mappingStats.pixels+=w*h;
 for(let j=0;j<h;j++){let y=(y0+j+.5-cy)*inv,Y=2*y,base=1+y*y,dy=-Y*p[2],rx=Y*r[2],uy=Y*u[2];for(let i=0;i<w;i++){let x=(x0+i+.5-cx)*inv,tt=base+x*x,X=2*x;if(tt>=2)continue;let den=tt*p[0]-X*p[1]+dy;if(!(den>0))continue;let f=invHalf/den,U=.5+(-tt*r[0]+X*r[1]+rx)*f,V=.5-(-tt*u[0]+X*u[1]+uy)*f;if(U<0||V<0||U>=1||V>=1)continue;let si=((V*ih|0)*iw+(U*iw|0))*4;if(src[si+3]===0)continue;let di=(j*w+i)*4;dest[di]=src[si];dest[di+1]=src[si+1];dest[di+2]=src[si+2];dest[di+3]=src[si+3];}}
 pc.putImageData(out,0,0);ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(patch,x0/scale,y0/scale,w/scale,h/scale);ctx.restore();if(k!==null&&patchCache.size<400&&patchPixels+w*h<=8000000){patchCache.set(k,{im:patch,x:x0,y:y0});patchPixels+=w*h;}return true;}
const terrainTextures=new Map();
// The color-change floor is the original 16x16 tile, not an entire theme recolor.
const TRIGGER_ATLAS=/*TRIGGER_ATLAS*/;
function terrainTexture(theme,mask=null,rot=0,trigger=null){
 let shape=mask?mask.shape||wallShape(mask.edge,mask.corner):null;
 let key=mask?`${theme}:wall:${shape.id}:${shape.rotation}:${mask.rot}:${shape.id===null?shape.pixels:''}`:`${theme}:floor:${rot}:${trigger??'-'}`;
 if(terrainTextures.has(key))return terrainTextures.get(key);
 let im=document.createElement('canvas');im.width=im.height=16;let c=im.getContext('2d'),pal,pix;
 if(mask){pal=WALL_RGBA[theme]||WALL_RGBA[0];pix=rotateWall(shape.pixels,mask.rot);}
 else if(Object.hasOwn(TRIGGER_ATLAS,trigger)){[pal,pix]=TRIGGER_ATLAS[trigger];pix=rotateWall(pix,rot);}
 else{pal=FLOOR_PALETTES[trigger??theme]||FLOOR_PALETTES[0];pix=rotateWall(FLOOR_PIXELS.replaceAll('A','0').replaceAll('B','1'),rot);}
 let data=c.createImageData(16,16);for(let i=0;i<256;i++){let h=pal[Number(pix[i])];data.data[i*4]=parseInt(h.slice(1,3),16);data.data[i*4+1]=parseInt(h.slice(3,5),16);data.data[i*4+2]=parseInt(h.slice(5,7),16);data.data[i*4+3]=255;}c.putImageData(data,0,0);terrainTextures.set(key,im);return im;
}
const torchTextures=new Map();
function torchTexture(theme,phase){let k=theme+':'+phase;if(torchTextures.has(k))return torchTextures.get(k);let im=document.createElement('canvas');im.width=im.height=16;let c=im.getContext('2d'),b=spriteCanvases.get('torch'+theme+'b'),f=spriteCanvases.get('torch'+theme+'f');if(b)c.drawImage(b,0,0);if(f)c.drawImage(f,0,0,16,10,phase,0,16,10);torchTextures.set(k,im);return im;}
// CPU terrain is opaque and immutable for a given camera and theme. Rasterize into
// a reusable framebuffer, not a new canvas/ImageData per tile; composite once.
const terrainLayer=document.createElement('canvas'),terrainCtx=terrainLayer.getContext('2d');
let terrainImage=null,terrainWords=null,terrainKey='',terrainPending=false,terrainCached=false,screenX=null,screenY=null;
const wordTextures=new WeakMap();
function beginTerrain(board){terrainPending=false;terrainCached=false;if(gpuActive)return;let key=idx+'|'+board.theme+'|'+patchView;if(terrainImage&&terrainKey===key){terrainCached=true;mappingStats.terrainCacheHit=1;return;}terrainKey=key;if(!terrainImage||terrainLayer.width!==cv.width||terrainLayer.height!==cv.height){terrainLayer.width=cv.width;terrainLayer.height=cv.height;terrainImage=terrainCtx.createImageData(cv.width,cv.height);terrainWords=new Uint32Array(terrainImage.data.buffer);}else terrainWords.fill(0);let S=R*zoom*scale,cx=W*scale/2,cy=H*scale/2;screenX=new Float64Array(cv.width);screenY=new Float64Array(cv.height);for(let i=0;i<cv.width;i++)screenX[i]=(i+.5-cx)/S;for(let j=0;j<cv.height;j++)screenY[j]=(j+.5-cy)/S;terrainPending=true;}
function rasterTerrain(im,frame,half=TILE_HALF){if(terrainCached)return;if(!terrainPending){mapTexture(im,frame,half);return;}let F=projectedFrame(frame,view),p=F.p,r=F.right,u=F.u;if(![...p,...r,...u].every(Number.isFinite)||p[0]<.999999)return;let [a,b,c,d]=diskBounds(p,half),S=R*zoom*scale,cx=W*scale/2,cy=H*scale/2,x0=Math.max(0,Math.floor(cx+a*S)-1),y0=Math.max(0,Math.floor(cy+b*S)-1),x1=Math.min(cv.width,Math.ceil(cx+c*S)+1),y1=Math.min(cv.height,Math.ceil(cy+d*S)+1);if(x1<=x0||y1<=y0)return;let src=wordTextures.get(im);if(!src){let q=texturePixels(im);src=new Uint32Array(q.buffer,q.byteOffset,q.byteLength/4);wordTextures.set(im,src)}let width=cv.width,invHalf=1/(2*half),dst=terrainWords;mappingStats.patches++;mappingStats.pixels+=(x1-x0)*(y1-y0);
 for(let j=y0;j<y1;j++){let y=screenY[j],Y=2*y,base=1+y*y,dy=-Y*p[2],rx=Y*r[2],uy=Y*u[2],row=j*width;for(let i=x0;i<x1;i++){let x=screenX[i],tt=base+x*x,X=2*x;if(tt>=2)continue;let den=tt*p[0]-X*p[1]+dy;if(!(den>0))continue;let f=invHalf/den,U=.5+(-tt*r[0]+X*r[1]+rx)*f,V=.5-(-tt*u[0]+X*u[1]+uy)*f;if(U<0||V<0||U>=1||V>=1)continue;dst[row+i]=src[(V*16|0)*16+(U*16|0)];}}
}
function endTerrain(){if(terrainPending){terrainCtx.putImageData(terrainImage,0,0);terrainPending=false;}if(terrainCached||!gpuActive)ctx.drawImage(terrainLayer,0,0,cv.width/scale,cv.height/scale);flushMapping();}
