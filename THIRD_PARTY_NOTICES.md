# Code and data from other projects

## three.js
The game runs on [three.js](https://github.com/mrdoob/three.js) (MIT), including `OutlineEffect` from its examples for the cartoon outlines. It is installed from npm and bundled into the build.

## MPFB2 body measurements
`src/femTable.json` and `src/maleTable.json` are cross-section tables (width and depth of the torso and limbs at regular steps along each bone, plus joint positions) measured from human models exported by [MPFB2](https://github.com/makehumancommunity/mpfb2), the MakeHuman plugin for Blender. The MakeHuman/MPFB2 base meshes and assets are released under CC0. Only the measured numbers are included, no meshes.

## Inigo Quilez — 2D distance functions
`src/sdf2d.js` ports formulas from [2D distance functions](https://iquilezles.org/articles/distfunctions2d/) (circle, ellipse, segment, arc, heart and others). The faces are drawn with them.

```
The MIT License
Copyright © Inigo Quilez

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## three-vrm — spring bones
The hair, ear and tail springs in `src/girl.js` (`makeSprings`) follow the approach of `VRMSpringBone` in [three-vrm](https://github.com/pixiv/three-vrm) (a tail point moved with Verlet integration, the bone turned to face it), reduced to what this game needs.

```
MIT License

Copyright (c) 2019 pixiv Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Cold Smoke
No code is taken from [Cold Smoke](https://github.com/huiskylabs/cold-smoke), but the idea of making games from code alone, without image or model files, started there (as it did for the sibling project, extreme).
