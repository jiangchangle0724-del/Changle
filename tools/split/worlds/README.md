# 两清的小世界

每个账本站在转盘上的一个小世界（`site/src/split/worlds.ts` 是名单，`worldname.ts` 看账本名挑哪一个，`World.tsx` 显示）。图是用 Blender 建模、打光、渲染的，背景透明，光跟着图走。这个文件夹是做图用的，网站和服务器都不会用到它。

- `kit.py`：舞台（主站那张转盘）、灯、材质、基本形状。颜色全是 `site/src/styles/tokens.css` 里的。
- `worlds.py`：十六个世界，每个一个函数。
- `render.py`：拍照。发光的东西有光晕，边上会淡出去，不会被切掉。
- `export.py`：存成网站用的三种大小（`<名字>.webp` 560，`-lg` 1000，`-sm` 280）。
- `spin.py`：绕着拍一圈，48 张，给手指转着看（`TurningWorld.tsx`）。灯、相机、太阳和月亮不动，只有转盘转。
- `turns.py`：把这 48 张拼成一张 `<名字>-turn.avif`（8 列 6 行，三百多 KB）。

```sh
python3 -m venv .venv && .venv/bin/pip install bpy OpenEXR opencv-python-headless pillow
.venv/bin/python render.py snow --size 560 --samples 28 --out /tmp/worlds   # 先看个大概，十几秒
.venv/bin/python render.py snow --size 1000 --samples 72 --out final        # 正式的，一两分钟
.venv/bin/python export.py final ../../../site/src/split/worlds snow
.venv/bin/python spin.py snow --out spins                                    # 48 张，五六分钟；拍过的会跳过，断了接着跑
.venv/bin/python turns.py spins ../../../site/src/split/worlds snow
```

加一个新世界：在 `worlds.py` 写一个函数，加进 `WORLDS`；名字加进 `site/src/split/worlds.ts`；它叫什么加进 `lines.ts` 的 `WORLD_WORD` 和 `words.ts`；哪些账本名会用它加进 `words.ts` 的 `WORLD_SAYS`；它的光加进 `split.css` 的 `.is-world-…`。`tests/split-worlds.test.ts` 会查有没有漏。服务器也认这个名单，要一起上线。
