/* The light that falls on a place, worked out once: how open the air is over every point (the soft dark in
   corners and under things), and what the place's own lamps throw on it by night, shadows and all. The same
   for the floor, as a picture. Read and run by build_places.py:
     cc -O3 -march=native -fopenmp bake.c -lm -o bake && ./bake in.bin out.bin */
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct { float x, y, z; } V;
typedef struct { V lo, hi; int32_t left, first, count; } Node;
typedef struct { V at, color; float reach, skip, soft; V aim; float inner, outer; } Lamp;

static V *P, *N, *A, *E1, *E2, *C;
static int32_t *F, *order;
static Node *nodes;
static int used;
static int nv, nf, nl, gw, gh, aoRays, lampRays;
static float gx0, gz0, gx1, gz1, aoReach;
static Lamp *lamps;

static inline V sub(V a, V b) { return (V){a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V add(V a, V b) { return (V){a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V mul(V a, float k) { return (V){a.x * k, a.y * k, a.z * k}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return (V){a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline V unit(V a) { float k = 1.0f / sqrtf(fmaxf(dot(a, a), 1e-20f)); return mul(a, k); }
static inline V vmin(V a, V b) { return (V){fminf(a.x, b.x), fminf(a.y, b.y), fminf(a.z, b.z)}; }
static inline V vmax(V a, V b) { return (V){fmaxf(a.x, b.x), fmaxf(a.y, b.y), fmaxf(a.z, b.z)}; }

static int axisNow;
static int byAxis(const void *a, const void *b) {
  const float *p = (const float *)&C[*(const int32_t *)a], *q = (const float *)&C[*(const int32_t *)b];
  return (p[axisNow] > q[axisNow]) - (p[axisNow] < q[axisNow]);
}

static int build(int first, int count) {
  int me = used++;
  V lo = {1e9f, 1e9f, 1e9f}, hi = {-1e9f, -1e9f, -1e9f}, clo = lo, chi = hi;
  for (int i = first; i < first + count; i++) {
    int t = order[i];
    V a = A[t], b = add(a, E1[t]), c = add(a, E2[t]);
    lo = vmin(lo, vmin(a, vmin(b, c)));
    hi = vmax(hi, vmax(a, vmax(b, c)));
    clo = vmin(clo, C[t]);
    chi = vmax(chi, C[t]);
  }
  nodes[me].lo = lo;
  nodes[me].hi = hi;
  nodes[me].first = first;
  nodes[me].count = count;
  nodes[me].left = -1;
  if (count <= 4) return me;
  V d = sub(chi, clo);
  axisNow = d.x > d.y && d.x > d.z ? 0 : d.y > d.z ? 1 : 2;
  qsort(order + first, count, sizeof(int32_t), byAxis);
  int half = count / 2;
  nodes[me].count = 0;
  int left = build(first, half);
  build(first + half, count - half);
  nodes[me].left = left;
  return me;
}

static inline int slab(const Node *n, V o, V inv, float tmax) {
  float ax = (n->lo.x - o.x) * inv.x, bx = (n->hi.x - o.x) * inv.x;
  float ay = (n->lo.y - o.y) * inv.y, by = (n->hi.y - o.y) * inv.y;
  float az = (n->lo.z - o.z) * inv.z, bz = (n->hi.z - o.z) * inv.z;
  float t0 = fmaxf(fmaxf(fminf(ax, bx), fminf(ay, by)), fmaxf(fminf(az, bz), 0.0f));
  float t1 = fminf(fminf(fmaxf(ax, bx), fmaxf(ay, by)), fminf(fmaxf(az, bz), tmax));
  return t0 <= t1;
}

static int rightOf(int at) {
  /* (a node's right half comes right after everything in its left half) */
  int left = nodes[at].left, depth = 1, i = left;
  while (depth) { depth += nodes[i].left >= 0 ? 1 : -1; i++; }
  return i;
}
static int32_t *rights;

/* how far to the nearest thing along a ray (tmax: nothing); `any`: the first found will do */
static float hit(V o, V d, float tmax, int any) {
  V inv = {1.0f / (fabsf(d.x) < 1e-9f ? 1e-9f : d.x), 1.0f / (fabsf(d.y) < 1e-9f ? 1e-9f : d.y), 1.0f / (fabsf(d.z) < 1e-9f ? 1e-9f : d.z)};
  int stack[64], top = 0;
  stack[top++] = 0;
  float best = tmax;
  while (top) {
    int at = stack[--top];
    const Node *n = &nodes[at];
    if (!slab(n, o, inv, best)) continue;
    if (n->left >= 0) {
      stack[top++] = rights[at];
      stack[top++] = n->left;
      continue;
    }
    for (int i = n->first; i < n->first + n->count; i++) {
      int t = order[i];
      V p = cross(d, E2[t]);
      float det = dot(E1[t], p);
      if (fabsf(det) < 1e-10f) continue;
      float f = 1.0f / det;
      V s = sub(o, A[t]);
      float u = f * dot(s, p);
      if (u < 0 || u > 1) continue;
      V q = cross(s, E1[t]);
      float v = f * dot(d, q);
      if (v < 0 || u + v > 1) continue;
      float k = f * dot(E2[t], q);
      if (k > 1e-4f && k < best) {
        best = k;
        if (any) return best;
      }
    }
  }
  return best;
}

static inline uint32_t rnd(uint32_t *s) { *s ^= *s << 13; *s ^= *s >> 17; *s ^= *s << 5; return *s; }
static inline float r01(uint32_t *s) { return (rnd(s) >> 8) * (1.0f / 16777216.0f); }

/* (rays leave from a little off the surface: a point just under another thin thing laid over it is open too) */
#define OFF 0.04f
static float openness(V p, V n, uint32_t *s) {
  V t = unit(fabsf(n.y) < 0.9f ? cross(n, (V){0, 1, 0}) : cross(n, (V){1, 0, 0})), b = cross(n, t);
  V o = add(p, mul(n, OFF));
  float dark = 0, turn = r01(s);
  for (int i = 0; i < aoRays; i++) {
    /* (evenly over the half ball, more towards straight up: what a soft sky gives) */
    float u = (i + 0.5f) / aoRays, a = 6.2831853f * (i * 0.61803399f + turn), r = sqrtf(u), h = sqrtf(1 - u);
    V d = add(add(mul(t, r * cosf(a)), mul(b, r * sinf(a))), mul(n, h));
    float k = hit(o, d, aoReach, 0);
    if (k < aoReach) dark += 1 - k / aoReach;
  }
  return 1 - dark / aoRays;
}

static V lamplight(V p, V n, uint32_t *s) {
  V sum = {0, 0, 0}, o = add(p, mul(n, OFF));
  for (int l = 0; l < nl; l++) {
    const Lamp *lamp = &lamps[l];
    V to = sub(lamp->at, p);
    float far = sqrtf(dot(to, to));
    if (far > lamp->reach) continue;
    V d = mul(to, 1 / fmaxf(far, 1e-5f));
    /* (a soft lamp reaches a little round an edge) */
    float face = (dot(n, d) + 0.18f) / 1.18f;
    if (face <= 0) continue;
    float cone = 1;
    if (lamp->outer > -1) {
      float c = -dot(d, lamp->aim);
      cone = fminf(1, fmaxf(0, (c - lamp->outer) / fmaxf(lamp->inner - lamp->outer, 1e-4f)));
      cone = cone * cone * (3 - 2 * cone);
      if (cone <= 0) continue;
    }
    float x = far / lamp->reach, edge = 1 - x * x * x * x, fall = edge * edge / (1 + far * far * 0.55f);
    float seen = 0;
    for (int i = 0; i < lampRays; i++) {
      V jitter = {r01(s) - 0.5f, r01(s) - 0.5f, r01(s) - 0.5f};
      V aim = sub(add(lamp->at, mul(jitter, 2 * lamp->soft)), o);
      float away = sqrtf(dot(aim, aim));
      float clear = away - lamp->skip;
      if (clear <= 0.02f || hit(o, mul(aim, 1 / away), clear, 1) >= clear) seen += 1;
    }
    float k = face * cone * fall * seen / lampRays;
    sum = add(sum, mul(lamp->color, k));
  }
  /* (right under a lamp it flattens out instead of burning) */
  float most = fmaxf(sum.x, fmaxf(sum.y, sum.z));
  return mul(sum, 1 / (1 + 0.34f * most));
}

static void need(size_t got, size_t want) { if (got != want) { fprintf(stderr, "short file\n"); exit(1); } }

int main(int argc, char **argv) {
  if (argc < 3) return 1;
  FILE *in = fopen(argv[1], "rb");
  if (!in) return 1;
  int32_t head[8];
  float grid[5];
  need(fread(head, 4, 8, in), 8);
  need(fread(grid, 4, 5, in), 5);
  nv = head[0]; nf = head[1]; nl = head[2]; gw = head[3]; gh = head[4]; aoRays = head[5]; lampRays = head[6];
  gx0 = grid[0]; gz0 = grid[1]; gx1 = grid[2]; gz1 = grid[3]; aoReach = grid[4];
  P = malloc(sizeof(V) * nv); N = malloc(sizeof(V) * nv); F = malloc(12 * (size_t)nf); lamps = malloc(sizeof(Lamp) * (nl + 1));
  need(fread(P, 12, nv, in), nv); need(fread(N, 12, nv, in), nv); need(fread(F, 12, nf, in), nf);
  need(fread(lamps, sizeof(Lamp), nl, in), nl);
  fclose(in);
  A = malloc(sizeof(V) * nf); E1 = malloc(sizeof(V) * nf); E2 = malloc(sizeof(V) * nf); C = malloc(sizeof(V) * nf);
  order = malloc(4 * (size_t)nf); nodes = malloc(sizeof(Node) * 2 * nf); rights = malloc(4 * (size_t)2 * nf);
  for (int t = 0; t < nf; t++) {
    V a = P[F[3 * t]], b = P[F[3 * t + 1]], c = P[F[3 * t + 2]];
    A[t] = a; E1[t] = sub(b, a); E2[t] = sub(c, a); C[t] = mul(add(a, add(b, c)), 1 / 3.0f); order[t] = t;
  }
  build(0, nf);
  for (int i = 0; i < used; i++) rights[i] = nodes[i].left >= 0 ? rightOf(i) : -1;
  float *ao = malloc(4 * (size_t)nv);
  V *lit = malloc(sizeof(V) * nv);
#pragma omp parallel for schedule(dynamic, 256)
  for (int i = 0; i < nv; i++) {
    uint32_t s = 2654435769u * (uint32_t)(i + 1) | 1;
    ao[i] = openness(P[i], N[i], &s);
    lit[i] = lamplight(P[i], N[i], &s);
  }
  int cells = gw * gh;
  float *gao = malloc(4 * (size_t)cells);
  V *glit = malloc(sizeof(V) * cells);
#pragma omp parallel for schedule(dynamic, 64)
  for (int i = 0; i < cells; i++) {
    uint32_t s = 2246822519u * (uint32_t)(i + 7) | 1;
    float a = 0;
    V sum = {0, 0, 0};
    /* (four places in each cell) */
    for (int k = 0; k < 4; k++) {
      V p = {gx0 + (gx1 - gx0) * ((i % gw) + 0.25f + 0.5f * (k & 1)) / gw, 0.02f, gz0 + (gz1 - gz0) * ((i / gw) + 0.25f + 0.5f * (k >> 1)) / gh};
      V up = {0, 1, 0};
      a += openness(p, up, &s) / 4;
      sum = add(sum, mul(lamplight(p, up, &s), 0.25f));
    }
    gao[i] = a;
    glit[i] = sum;
  }
  FILE *out = fopen(argv[2], "wb");
  fwrite(ao, 4, nv, out); fwrite(lit, 12, nv, out); fwrite(gao, 4, cells, out); fwrite(glit, 12, cells, out);
  fclose(out);
  return 0;
}
