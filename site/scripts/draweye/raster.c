// Draws packed quick drawings to small gray pictures: the same arithmetic as the phone's (site/src/party/draw/eye.ts).
// gcc -O3 -march=native -ffast-math -shared -fPIC -fopenmp raster.c -o raster.so -lm
#include <math.h>
#include <stdint.h>
#include <string.h>
#include <stdlib.h>
#define S 32
#define PAD 2.0f
#define R 0.85f
static inline float rnd(uint32_t *s){ *s ^= *s<<13; *s ^= *s>>17; *s ^= *s<<5; return (*s>>8) * (1.0f/16777216.0f); }
static void seg(float *im, float ax,float ay,float bx,float by){
  float r = R+0.5f;
  int x0=(int)floorf(fminf(ax,bx)-r), x1=(int)ceilf(fmaxf(ax,bx)+r), y0=(int)floorf(fminf(ay,by)-r), y1=(int)ceilf(fmaxf(ay,by)+r);
  if(x0<0)x0=0; if(y0<0)y0=0; if(x1>S-1)x1=S-1; if(y1>S-1)y1=S-1;
  float dx=bx-ax, dy=by-ay, l=dx*dx+dy*dy, il = l>1e-9f? 1.0f/l : 0.0f;
  for(int y=y0;y<=y1;y++) for(int x=x0;x<=x1;x++){
    float px=x+0.5f-ax, py=y+0.5f-ay, t=(px*dx+py*dy)*il; t = t<0?0:(t>1?1:t);
    float ex=px-t*dx, ey=py-t*dy, d=sqrtf(ex*ex+ey*ey), v=r-d; v = v<0?0:(v>1?1:v);
    float *q=im+y*S+x; if(v>*q)*q=v;
  }
}
// n drawings: pts (all, uint8 xy), send (stroke ends, in points), first/last stroke of each; frac: how much of each to show
// aug: 1 = turn, stretch, mirror, wobble a little
void draw_many(const uint8_t *pts,const int32_t *send,const int64_t *s0,const int64_t *s1,const float *frac,const uint32_t *seed,int aug,int n,float *out){
  #pragma omp parallel for schedule(static)
  for(int i=0;i<n;i++){
    uint32_t sd=seed[i]*2654435761u+12345u; if(!sd) sd=1; for(int k=0;k<4;k++) rnd(&sd);
    float *im=out+(size_t)i*S*S; memset(im,0,sizeof(float)*S*S);
    int64_t a=s0[i], b=s1[i]; int p0 = a? send[a-1]:0, pN=send[b-1]; int tot=pN-p0;
    int keep=(int)ceilf(frac[i]*tot); if(keep<2)keep= tot<2?tot:2;
    float th=0,sx=1,sy=1,sh=0; int fl=0;
    if(aug){ th=(rnd(&sd)-0.5f)*0.36f; sx=1+(rnd(&sd)-0.5f)*0.3f; sy=1+(rnd(&sd)-0.5f)*0.3f; sh=(rnd(&sd)-0.5f)*0.2f; fl=rnd(&sd)<0.5f; }
    float c=cosf(th), s=sinf(th);
    float X[420],Y[420]; int m=0; float lx=1e9,ly=1e9,hx=-1e9,hy=-1e9;
    for(int p=p0;p<p0+keep && m<420;p++,m++){
      float x=pts[2*p]-128.0f, y=pts[2*p+1]-128.0f; if(aug){ x+=(rnd(&sd)-0.5f)*6; y+=(rnd(&sd)-0.5f)*6; }
      if(fl)x=-x; x*=sx; y*=sy; x+=sh*y; float u=c*x-s*y, v=s*x+c*y; X[m]=u;Y[m]=v;
      if(u<lx)lx=u; if(u>hx)hx=u; if(v<ly)ly=v; if(v>hy)hy=v;
    }
    float w=hx-lx,h=hy-ly,big=w>h?w:h; if(big<1)big=1; float k=(S-2*PAD)/big, ox=S*0.5f-k*(lx+hx)*0.5f, oy=S*0.5f-k*(ly+hy)*0.5f;
    int p=p0, j=0; for(int64_t q=a;q<b && j<m;q++){ int e=send[q]; int st=p;
      if(e-st==1) seg(im,X[j]*k+ox,Y[j]*k+oy,X[j]*k+ox,Y[j]*k+oy);
      for(;p<e && j<m;p++,j++) if(p>st) seg(im,X[j-1]*k+ox,Y[j-1]*k+oy,X[j]*k+ox,Y[j]*k+oy);
      p=e; }
  }
}
