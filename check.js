
(function(){
  "use strict";

  var PN = [
    [199,146,234],[130,170,255],[137,221,255],[195,232,141],
    [255,203,107],[247,140,108],[255,83,112],[199,146,234]
  ];
  var INK = [12,14,24];

  function smooth(n, zr, zi){
    var m = Math.sqrt(zr*zr + zi*zi);
    if (m < 1.0001) m = 1.0001;
    return n + 1 - Math.log(Math.log(m)) / Math.LN2;
  }
  function mandel(re, im){
    var zr = 0, zi = 0, zr2 = 0, zi2 = 0, n = 0, M = MAXIT;
    while (n < M && zr2 + zi2 < 64){
      zi = 2*zr*zi + im; zr = zr2 - zi2 + re;
      zr2 = zr*zr; zi2 = zi*zi; n++;
    }
    return n >= M ? -1 : smooth(n, zr, zi);
  }
  function julia(re, im, cx, cy){
    var zr = re, zi = im, zr2 = zr*zr, zi2 = zi*zi, n = 0, M = JMAX;
    while (n < M && zr2 + zi2 < 64){
      zi = 2*zr*zi + cy; zr = zr2 - zi2 + cx;
      zr2 = zr*zr; zi2 = zi*zi; n++;
    }
    return n >= M ? -1 : smooth(n, zr, zi);
  }
  function ship(re, im){
    var zr = 0, zi = 0, zr2 = 0, zi2 = 0, n = 0, M = SMAX;
    while (n < M && zr2 + zi2 < 64){
      var ar = zr < 0 ? -zr : zr, ai = zi < 0 ? -zi : zi;
      zi = 2*ar*ai - im; zr = zr2 - zi2 + re;
      zr2 = zr*zr; zi2 = zi*zi; n++;
    }
    return n >= M ? -1 : smooth(n, zr, zi);
  }
  function tricorn(re, im){
    var zr = 0, zi = 0, zr2 = 0, zi2 = 0, n = 0, M = TMAX;
    while (n < M && zr2 + zi2 < 64){
      zi = -2*zr*zi + im; zr = zr2 - zi2 + re;
      zr2 = zr*zr; zi2 = zi*zi; n++;
    }
    return n >= M ? -1 : smooth(n, zr, zi);
  }

  var MAXIT = 300, JMAX = 170, SMAX = 230, TMAX = 170;

  function palette(t, phase){
    t = t * 0.0075 + phase;
    var n = PN.length - 1;
    var f = t % n; if (f < 0) f += n;
    var i = Math.floor(f), k = f - i;
    k = k*k*(3-2*k);
    var a = PN[i], b = PN[i+1];
    return [a[0] + (b[0]-a[0])*k, a[1] + (b[1]-a[1])*k, a[2] + (b[2]-a[2])*k];
  }

  function Art(stageId, cfg){
    this.stage = document.getElementById(stageId);
    var cvs = this.stage.querySelectorAll("canvas");
    this.buf = [cvs[1], cvs[2]];
    this.ctx = [cvs[1].getContext("2d", {alpha:false}), cvs[2].getContext("2d", {alpha:false})];
    this.W = cvs[1].width; this.H = cvs[1].height;
    this.img = [this.ctx[0].createImageData(this.W, this.H), this.ctx[1].createImageData(this.W, this.H)];
    this.cfg = cfg;
    this.cur = 0; this.next = 1;
    this.step = 0;
    this.band = 0;
    this.state = "idle";
    this.timer = 0;
    this.depth = this.stage.querySelector(".depth");
    this.label = cfg.label;
  }

  Art.prototype.scaleFor = function(step){
    return this.cfg.baseScale / Math.pow(this.cfg.zoom, step);
  };

  Art.prototype.begin = function(){
    var cfg = this.cfg, step = this.step;
    var s = this.scaleFor(step);
    var wrap = cfg.cycle || 14;
    if (step > wrap){ this.step = 0; step = 0; s = this.scaleFor(0); }
    this.curStep = step;
    this.scale = s;
    this.band = 0;
    this.phase = cfg.phase + step * 0.55;
    this.cphase = 0;
    this.state = "drawing";
    if (this.depth) this.depth.textContent = "zoom ×" + Math.round(Math.pow(cfg.zoom, step)).toLocaleString("en-US");
  };

  Art.prototype.render = function(budgetMs){
    var cfg = this.cfg, buf = this.img[this.next], d = buf.data;
    var W = this.W, H = this.H, asp = W / H, s = this.scale;
    var cx = cfg.cx, cy = cfg.cy, ph = this.phase;
    var start = performance.now();
    var rowStep = 1;
    while (this.band < H && performance.now() - start < budgetMs){
      var y1 = Math.min(H, this.band + 3);
      for (var y = this.band; y < y1; y++){
        var im = cy + ((y + 0.5) / H - 0.5) * 2 * s;
        var base = y * W * 4;
        for (var x = 0; x < W; x++){
          var re = cx + ((x + 0.5) / W - 0.5) * 2 * s * asp;
          var it = cfg.fn(re, im, cfg.cxJ, cfg.cyJ);
          var k = base + x * 4;
          if (it < 0){ d[k] = INK[0]; d[k+1] = INK[1]; d[k+2] = INK[2]; }
          else {
            var c = palette(it, ph);
            d[k] = c[0]; d[k+1] = c[1]; d[k+2] = c[2];
          }
          d[k+3] = 255;
        }
      }
      this.band = y1;
    }
    if (this.band >= H){
      this.ctx[this.next].putImageData(buf, 0, 0);
      this.state = "fading";
      this.timer = performance.now();
      this.buf[this.next].classList.add("on");
      this.buf[this.cur].classList.remove("on");
    }
  };

  Art.prototype.tick = function(now, budgetMs){
    if (this.state === "idle"){ this.begin(); return; }
    if (this.state === "drawing"){ this.render(budgetMs); return; }
    if (this.state === "fading"){
      if (now - this.timer > 2200){
        var t = this.cur; this.cur = this.next; this.next = t;
        this.step++;
        if (this.cfg.orbit){
          var a = this.step * 0.21;
          this.cfg.cxJ = this.cfg.orbit[0] + Math.cos(a) * this.cfg.orbit[2];
          this.cfg.cyJ = this.cfg.orbit[1] + Math.sin(a * 1.37) * this.cfg.orbit[2] * 0.8;
        }
        this.begin();
      }
    }
  };

  var hero = new Art("stageHero", {
    fn: mandel, cx: -0.7436438870371587, cy: 0.13182590420531197,
    baseScale: 0.0064, zoom: 2.35, phase: 0.0, cycle: 15
  });
  var juliaArt = new Art("stageJulia", {
    fn: julia, cx: 0, cy: 0, baseScale: 1.5, zoom: 1.9, phase: 2.2, cycle: 12,
    cxJ: -0.8, cyJ: 0.156, orbit: [-0.8, 0.156, 0.09]
  });
  var shipArt = new Art("stageShip", {
    fn: ship, cx: -1.75488, cy: -0.028, baseScale: 0.38, zoom: 2.1, phase: 3.6, cycle: 11
  });
  var triArt = new Art("stageTri", {
    fn: tricorn, cx: -0.22, cy: 0, baseScale: 1.6, zoom: 2.0, phase: 5.1, cycle: 12
  });

  var arts = [hero, juliaArt, shipArt, triArt];

  function loop(now){
    for (var i = 0; i < arts.length; i++) arts[i].tick(now, i === 0 ? 9 : 6);
    requestAnimationFrame(loop);
  }

  // snow
  var sc = document.getElementById("snow"), sx = sc.getContext("2d"), flakes = [];
  function resize(){
    sc.width = window.innerWidth; sc.height = window.innerHeight;
    var n = Math.min(220, Math.round(sc.width * sc.height / 26000));
    flakes = [];
    for (var i = 0; i < n; i++){
      flakes.push({
        x: Math.random() * sc.width, y: Math.random() * sc.height,
        r: 0.6 + Math.random() * 2.0, s: 0.25 + Math.random() * 0.9,
        a: 0.16 + Math.random() * 0.5, w: Math.random() * 6.28,
        hue: Math.random() < 0.72 ? 0 : (Math.random() < 0.5 ? 1 : 2)
      });
    }
  }
  var COL = ["255,255,255", "195,232,141", "137,221,255"];
  function snow(t){
    sx.clearRect(0, 0, sc.width, sc.height);
    for (var i = 0; i < flakes.length; i++){
      var f = flakes[i];
      f.y += f.s; f.w += 0.01; f.x += Math.sin(f.w) * 0.45;
      if (f.y > sc.height + 4){ f.y = -6; f.x = Math.random() * sc.width; }
      if (f.x < -6) f.x = sc.width + 6;
      if (f.x > sc.width + 6) f.x = -6;
      sx.beginPath();
      sx.fillStyle = "rgba(" + COL[f.hue] + "," + f.a + ")";
      sx.arc(f.x, f.y, f.r, 0, 6.2832);
      sx.fill();
    }
    requestAnimationFrame(snow);
  }
  window.addEventListener("resize", resize);
  resize();
  arts[0].begin();
  requestAnimationFrame(loop);
  requestAnimationFrame(snow);
})();
